// Optional local-only transport for the shared News pitch demo.
const NewsDemoSync = (() => {
  const endpoint = '/api/news-demo';
  const configured = ['127.0.0.1', 'localhost'].includes(location.hostname) &&
    new URLSearchParams(location.search).get('news-demo') === '1';
  const routes = new Set(['home', 'news', 'news-article', 'news-compose']);
  const isShared = id => typeof id === 'string' && id.startsWith('demo-news-');

  let actor = null;
  let generation = 0;
  let snapshot = null;
  let attachedDb = null;
  let pendingRefresh = null;
  let redrawPending = false;
  let connectionFailed = false;
  let requestNumber = 0;
  let lastUsedRequest = 0;
  const retiredInstances = new Set();

  const active = () => configured && !state.kiosk && !!state.userId;
  const categories = () => active() && actor === state.userId ? snapshot?.categories ?? null : null;
  const phase = () => !active() ? 'disabled'
    : categories() ? 'ready'
    : connectionFailed && actor === state.userId ? 'unavailable' : 'loading';

  function detach() {
    if (Array.isArray(db?.news) && db.news.some(article => isShared(article?.id))) {
      db.news = db.news.filter(article => !isShared(article?.id));
    }
    actor = null;
    generation++;
    snapshot = null;
    attachedDb = null;
    pendingRefresh = null;
    redrawPending = false;
    connectionFailed = false;
    lastUsedRequest = 0;
    retiredInstances.clear();
  }

  function checkActor() {
    const id = active() ? state.userId : null;
    if (actor !== id) {
      detach();
      actor = id;
    }
    return id;
  }

  function needsProtectedForm() {
    if (state.modal || state.searchOpen) return true;
    if (state.route === 'news-compose' && document.getElementById('compose-news-form')) return true;
    const field = document.activeElement;
    return !!field?.matches('#news-search, #news-category-filter, input, textarea, select, [contenteditable="true"]');
  }

  function flushRender() {
    if (!redrawPending || !routes.has(state.route) || needsProtectedForm()) return;
    redrawPending = false;
    renderPage(true);
  }

  function localizeError(code) {
    if (code === 'unavailable') return tr('Chưa bật đồng bộ bản tin trên máy này.', 'News synchronization is not enabled on this computer.');
    if (code === 'session') return tr('Phiên bản tin chưa sẵn sàng. Vui lòng đăng nhập lại.', 'The news session is not ready. Please sign in again.');
    if (code === 'network') return tr('Không kết nối được với máy chủ bản tin.', 'Could not reach the news server.');
    return tr('Không lưu được thay đổi bản tin.', 'Could not save the news change.');
  }

  function demoError(code, message) {
    return Object.assign(new Error(message || localizeError(code)), { code });
  }

  async function request(action, data, expectedActor) {
    let response;
    try {
      response = await fetch(action ? endpoint + '/actions' : endpoint, action
        ? {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...data, action })
        }
        : { credentials: 'same-origin', cache: 'no-store' });
    } catch {
      throw demoError('network');
    }
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      if (!action && response.status === 404) throw demoError('unavailable');
      if (response.status === 401) throw demoError('session');
      throw demoError(payload?.code || 'rejected', payload?.error);
    }
    if (payload?.actorId !== expectedActor) throw demoError('session');
    if (typeof payload.instanceId !== 'string' || !Number.isSafeInteger(payload.version) ||
        !Array.isArray(payload.categories) || !Array.isArray(payload.news)) {
      throw demoError('invalid');
    }
    return payload;
  }

  function install(payload, sequence, options = {}) {
    if (!db || retiredInstances.has(payload.instanceId)) return;
    if (snapshot && payload.instanceId !== snapshot.instanceId) {
      if (sequence < lastUsedRequest) return;
      retiredInstances.add(snapshot.instanceId);
    } else if (snapshot && payload.version < snapshot.version) {
      return;
    }
    lastUsedRequest = Math.max(sequence, lastUsedRequest);
    connectionFailed = false;
    if (snapshot?.instanceId === payload.instanceId && snapshot.version === payload.version && attachedDb === db) {
      if (!options.localAction) flushRender();
      return;
    }

    const localArticles = Array.isArray(db.news) ? db.news.filter(article => !isShared(article?.id)) : [];
    // Shared records from the server are role-scoped; never remove locally seeded articles.
    db.news = [...payload.news.filter(article => isShared(article?.id)), ...localArticles];
    snapshot = payload;
    attachedDb = db;
    redrawPending = !options.localAction;
    if (!options.localAction) flushRender();
  }

  function refresh() {
    const id = checkActor();
    if (!id || !routes.has(state.route)) return Promise.resolve(null);
    if (pendingRefresh) return pendingRefresh;
    const capturedGeneration = generation;
    const sequence = ++requestNumber;
    const work = request(null, null, id).then(payload => {
      if (capturedGeneration !== generation || !active() || state.userId !== id) return null;
      install(payload, sequence);
      return payload;
    }).catch(err => {
      if (capturedGeneration === generation) {
        if (err.code === 'session' && snapshot) {
          detach();
          actor = id;
        }
        if (!snapshot && !connectionFailed) {
          connectionFailed = true;
          redrawPending = true;
          flushRender();
        }
      }
      return null;
    }).finally(() => {
      if (pendingRefresh === work) pendingRefresh = null;
    });
    pendingRefresh = work;
    return work;
  }

  async function action(kind, data = {}) {
    const id = checkActor();
    if (!id) throw demoError('session');
    const capturedGeneration = generation;
    const sequence = ++requestNumber;
    const payload = await request(kind, data, id);
    if (capturedGeneration !== generation || !active() || state.userId !== id) throw demoError('session');
    install(payload, sequence, { localAction: true });
    return payload;
  }

  if (configured) {
    const tick = () => {
      checkActor();
      if (!document.hidden && active() && routes.has(state.route)) void refresh();
    };
    document.addEventListener('ild-session-clear', detach);
    window.addEventListener('hashchange', () => setTimeout(tick, 0));
    document.addEventListener('visibilitychange', tick);
    // The timer is inert while signed out, in a background tab, or outside the affected routes.
    setInterval(tick, 2500);
  }

  return Object.freeze({ active, categories, phase, isShared, action, refresh });
})();
