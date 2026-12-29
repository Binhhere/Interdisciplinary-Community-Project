// === SHARED CC / BCC RECIPIENT PICKER, SERVER SYNC & PRIVACY PROJECTION ===
(function () {
  const VALID_KINDS = new Set(['news', 'cards', 'wishes']);

  const ccBccCache = {
    viewerId: null,
    byKind: { news: null, cards: null, wishes: null },
    inflight: { news: null, cards: null, wishes: null },
    staleOnNav: { news: true, cards: true, wishes: true },
    signatures: { news: '', cards: '', wishes: '' }
  };

  function getViewer(explicitViewer) {
    if (explicitViewer && explicitViewer.id) return explicitViewer;
    return typeof currentUser === 'function' ? currentUser() : null;
  }

  function resetCacheIfViewerChanged(viewer) {
    const uid = viewer?.id || null;
    if (ccBccCache.viewerId !== uid) {
      ccBccCache.viewerId = uid;
      ccBccCache.byKind = { news: null, cards: null, wishes: null };
      ccBccCache.inflight = { news: null, cards: null, wishes: null };
      ccBccCache.staleOnNav = { news: true, cards: true, wishes: true };
      ccBccCache.signatures = { news: '', cards: '', wishes: '' };
    }
  }

  function isCcBccHttpMode() {
    return (
      typeof window !== 'undefined' &&
      typeof fetch === 'function' &&
      typeof location !== 'undefined' &&
      (location.protocol === 'http:' || location.protocol === 'https:') &&
      Boolean(typeof ENV !== 'undefined' && ENV?.portalApiBase)
    );
  }

  function isCcBccFeatureEnabled(flagKey) {
    const key = String(flagKey || '');
    const srvFeat = typeof state !== 'undefined' ? state?.serverState?.systemConfig?.features : null;
    if (srvFeat && Object.hasOwn(srvFeat, key)) return srvFeat[key] !== false;
    const dbFeat = typeof db !== 'undefined' ? db?.systemConfig?.features : null;
    if (dbFeat && Object.hasOwn(dbFeat, key)) return dbFeat[key] !== false;
    const defFeat = typeof SYSTEM_CONFIG_DEFAULTS !== 'undefined' ? SYSTEM_CONFIG_DEFAULTS?.features : null;
    if (defFeat && Object.hasOwn(defFeat, key)) return defFeat[key] !== false;
    return true;
  }

  function isCcBccReviewer(viewer) {
    const u = getViewer(viewer);
    const role = u?.role || '';
    return role === 'HR_MANAGER' || role === 'GENERAL_DIRECTOR';
  }

  function uniqueIds(list, excludeSet) {
    const out = [];
    const seen = new Set(excludeSet || []);
    (Array.isArray(list) ? list : []).forEach(raw => {
      const id = String(raw || '').trim();
      if (!id || seen.has(id)) return;
      seen.add(id);
      out.push(id);
    });
    return out;
  }

  function normalizeMatchText(raw) {
    return String(raw || '').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function resolvePeople(opts) {
    if (Array.isArray(opts?.people)) return opts.people;
    const localPeople = typeof db !== 'undefined' && Array.isArray(db?.people) ? db.people : [];
    const localById = new Map(localPeople.filter(p => p && p.id).map(p => [String(p.id), p]));
    const serverUsers = typeof state !== 'undefined' && Array.isArray(state?.serverState?.users)
      ? state.serverState.users
      : null;

    if (serverUsers && serverUsers.length) {
      return serverUsers
        .filter(u => u && u.id && !u.locked)
        .map(u => {
          const local = localById.get(String(u.id));
          return local ? { ...u, name: u.name || local.name, department: u.department || local.department } : u;
        });
    }
    return localPeople;
  }

  function personDisplayName(userId) {
    const id = String(userId || '').trim();
    if (!id) return '';
    if (typeof person === 'function') {
      const p = person(id);
      if (p?.name) return typeof tx === 'function' ? tx(p.name) : p.name;
    }
    const srvUsers = typeof state !== 'undefined' && Array.isArray(state?.serverState?.users)
      ? state.serverState.users
      : [];
    const srvUser = srvUsers.find(u => u && String(u.id) === id);
    if (srvUser?.name) return typeof tx === 'function' ? tx(srvUser.name) : srvUser.name;
    if (typeof personName === 'function') {
      const fallback = personName(id);
      if (fallback) return fallback;
    }
    return id;
  }

  function personLabel(p) {
    const name = typeof tx === 'function' ? tx(p.name || p.id) : (p.name || p.id);
    const dept = p.department ? (typeof tx === 'function' ? tx(p.department) : p.department) : '';
    return dept ? `${name} · ${dept}` : name;
  }

  function getCachedCcBccItems(kind) {
    if (!VALID_KINDS.has(kind)) return [];
    const viewer = getViewer();
    resetCacheIfViewerChanged(viewer);
    if (Array.isArray(ccBccCache.byKind[kind])) return ccBccCache.byKind[kind];
    if (
      typeof state !== 'undefined' &&
      viewer &&
      state?.serverState?.me?.id === viewer.id &&
      Array.isArray(state?.serverState?.ccBccItems?.[kind])
    ) {
      return state.serverState.ccBccItems[kind];
    }
    return [];
  }

  function hasFetchedCcBccKind(kind) {
    if (!VALID_KINDS.has(kind)) return true;
    const viewer = getViewer();
    resetCacheIfViewerChanged(viewer);
    return Array.isArray(ccBccCache.byKind[kind]);
  }

  function needsCcBccFetch(kind) {
    if (!VALID_KINDS.has(kind)) return false;
    const viewer = getViewer();
    resetCacheIfViewerChanged(viewer);
    if (!viewer || !isCcBccHttpMode()) return false;
    if (ccBccCache.inflight[kind]) return false;
    return !Array.isArray(ccBccCache.byKind[kind]) || ccBccCache.staleOnNav[kind] === true;
  }

  function isCcBccLoading(kind) {
    if (!VALID_KINDS.has(kind)) return false;
    const viewer = getViewer();
    resetCacheIfViewerChanged(viewer);
    return Boolean(ccBccCache.inflight[kind]);
  }

  function invalidateCcBccCache(kind = null) {
    if (kind && VALID_KINDS.has(kind)) {
      ccBccCache.byKind[kind] = null;
      ccBccCache.inflight[kind] = null;
      ccBccCache.staleOnNav[kind] = true;
      ccBccCache.signatures[kind] = '';
      return;
    }
    ccBccCache.byKind = { news: null, cards: null, wishes: null };
    ccBccCache.inflight = { news: null, cards: null, wishes: null };
    ccBccCache.staleOnNav = { news: true, cards: true, wishes: true };
    ccBccCache.signatures = { news: '', cards: '', wishes: '' };
  }

  function syncCacheIntoServerState(kind, items, viewerId) {
    if (typeof state === 'undefined' || !state?.serverState) return;
    if (state.serverState.me?.id && state.serverState.me.id !== viewerId) return;
    state.serverState.ccBccItems = {
      ...(state.serverState.ccBccItems || {}),
      [kind]: items
    };
  }

  function isActivelyEditingForm() {
    if (typeof document === 'undefined') return false;
    const active = document.activeElement;
    if (!active || !active.closest?.('#page')) return false;
    return ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName);
  }

  function fetchCcBccItems(kind, opts = {}) {
    if (!VALID_KINDS.has(kind)) return Promise.resolve([]);
    const viewer = getViewer();
    resetCacheIfViewerChanged(viewer);
    if (!viewer || !isCcBccHttpMode()) {
      return Promise.resolve(getCachedCcBccItems(kind));
    }
    const force = Boolean(opts.force) || ccBccCache.staleOnNav[kind] === true;
    const rerenderRoutes = Array.isArray(opts.rerenderRoutes) ? opts.rerenderRoutes : [];
    const shouldRerenderCb = typeof opts.shouldRerender === 'function' ? opts.shouldRerender : null;
    if (!force && Array.isArray(ccBccCache.byKind[kind])) {
      return Promise.resolve(ccBccCache.byKind[kind]);
    }
    if (ccBccCache.inflight[kind] && !opts.force) {
      return ccBccCache.inflight[kind];
    }

    ccBccCache.staleOnNav[kind] = false;
    const reqViewerId = viewer.id;
    const hadCache = Array.isArray(ccBccCache.byKind[kind]);
    const prevList = getCachedCcBccItems(kind);
    const prevSig = hadCache ? ccBccCache.signatures[kind] : JSON.stringify(prevList);

    const maybeRerender = (shouldUpdate) => {
      const showingLoader = typeof document !== 'undefined' && Boolean(document.querySelector('#page [data-cc-bcc-loading="true"]'));
      if (
        (shouldUpdate || showingLoader) &&
        rerenderRoutes.length &&
        typeof state !== 'undefined' &&
        rerenderRoutes.includes(state.route) &&
        typeof renderPage === 'function' &&
        !isActivelyEditingForm()
      ) {
        renderPage(true);
      }
    };

    const req = fetch(`${ENV.portalApiBase}/cc-bcc/${encodeURIComponent(kind)}`, {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' }
    })
      .then(res => (res.ok ? res.json().catch(() => null) : null))
      .then(data => {
        const current = getViewer();
        if (!current || current.id !== reqViewerId) return [];
        if (ccBccCache.inflight[kind] === req) ccBccCache.inflight[kind] = null;
        const list = Array.isArray(data) ? data : (Array.isArray(data?.items) ? data.items : null);
        if (!list) {
          if (!Array.isArray(ccBccCache.byKind[kind])) {
            ccBccCache.byKind[kind] = [];
            ccBccCache.signatures[kind] = '[]';
          }
          maybeRerender(false);
          return ccBccCache.byKind[kind];
        }
        ccBccCache.byKind[kind] = list;
        syncCacheIntoServerState(kind, list, reqViewerId);
        const nextSig = JSON.stringify(list);
        const baseChanged = nextSig !== prevSig;
        ccBccCache.signatures[kind] = nextSig;
        const wantsRerender = shouldRerenderCb ? Boolean(shouldRerenderCb(list, prevList)) : baseChanged;
        maybeRerender(wantsRerender);
        return list;
      })
      .catch(() => {
        const current = getViewer();
        if (ccBccCache.inflight[kind] === req) ccBccCache.inflight[kind] = null;
        if (current && current.id === reqViewerId && !Array.isArray(ccBccCache.byKind[kind])) {
          ccBccCache.byKind[kind] = [];
          ccBccCache.signatures[kind] = '[]';
        }
        maybeRerender(false);
        return getCachedCcBccItems(kind);
      })
      .finally(() => {
        if (ccBccCache.inflight[kind] === req) ccBccCache.inflight[kind] = null;
      });

    ccBccCache.inflight[kind] = req;
    return req;
  }

  function submitCcBccItem(kind, payload = {}) {
    if (!VALID_KINDS.has(kind)) return Promise.resolve(null);
    const viewer = getViewer();
    resetCacheIfViewerChanged(viewer);
    if (!viewer || !isCcBccHttpMode()) return Promise.resolve(null);

    const secret = kind === 'wishes' && Boolean(payload.secret);
    const exclude = new Set([viewer.id]);
    if (payload.recipient) exclude.add(String(payload.recipient));
    const cc = secret ? [] : uniqueIds(payload.cc, exclude);
    const bcc = secret ? [] : uniqueIds(payload.bcc, new Set([...exclude, ...cc]));

    const body = {
      recipient: payload.recipient ? String(payload.recipient) : null,
      visibility: payload.visibility === 'public' ? 'public' : 'private',
      secret,
      ...(payload.title ? { title: String(payload.title).slice(0, 160) } : {}),
      ...(payload.message ? { message: String(payload.message).slice(0, 1000) } : {}),
      cc,
      bcc
    };

    const reqViewerId = viewer.id;
    return fetch(`${ENV.portalApiBase}/cc-bcc/${encodeURIComponent(kind)}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(body)
    })
      .then(res => (res.ok ? res.json().catch(() => null) : null))
      .then(item => {
        if (!item || typeof item !== 'object' || !item.id) return null;
        const current = getViewer();
        if (current && current.id === reqViewerId) {
          const existing = Array.isArray(ccBccCache.byKind[kind])
            ? ccBccCache.byKind[kind].filter(x => x && x.id !== item.id)
            : [];
          const updated = [item, ...existing];
          ccBccCache.byKind[kind] = updated;
          ccBccCache.signatures[kind] = JSON.stringify(updated);
          syncCacheIntoServerState(kind, updated, reqViewerId);
        }
        return item;
      })
      .catch(() => null);
  }

  function findServerCcBccMatch(kind, item, serverList) {
    if (!item || !VALID_KINDS.has(kind)) return null;
    const list = Array.isArray(serverList) ? serverList : getCachedCcBccItems(kind);
    if (!list.length) return null;

    if (item.ccBccId) {
      const byCcId = list.find(s => s && s.id === item.ccBccId);
      if (byCcId) return byCcId;
    }
    if (item.id) {
      const byId = list.find(s => s && s.id === item.id);
      if (byId) return byId;
    }

    if (kind === 'news') {
      const normTitle = normalizeMatchText(item.title);
      if (!normTitle) return null;
      const author = item.author || item.sender || null;
      return list.find(s =>
        s &&
        normalizeMatchText(s.title) === normTitle &&
        (!author || !s.sender || s.sender === author)
      ) || null;
    }

    if (item.secret) return null;
    const normMsg = normalizeMatchText(item.message);
    return list.find(s =>
      s &&
      !s.secret &&
      s.sender === item.sender &&
      s.recipient === item.recipient &&
      (!normMsg || !s.message || normalizeMatchText(s.message) === normMsg)
    ) || null;
  }

  function projectCcBccForViewer(item, viewer, kind = null, serverList = null) {
    const u = getViewer(viewer);
    if (!item || !u || item.secret) {
      return { cc: [], bcc: undefined, viewerIsBcc: false, canSeeFullBcc: false, isSecret: Boolean(item?.secret) };
    }

    const srv = kind ? findServerCcBccMatch(kind, item, serverList) : null;
    const source = srv || item;
    const senderId = source.sender || source.author || item.sender || item.author || null;
    const isSender = Boolean(senderId && senderId === u.id);
    const isReviewer = isCcBccReviewer(u);
    const canSeeFullBcc = isSender || isReviewer;

    const cc = uniqueIds(source.cc, new Set(senderId ? [senderId] : []));

    let bcc;
    let viewerIsBcc = false;

    if (srv) {
      // Strictly obey server projection
      viewerIsBcc = srv.viewerIsBcc === true;
      if (canSeeFullBcc && Array.isArray(srv.bcc)) {
        bcc = uniqueIds(srv.bcc, new Set([...(senderId ? [senderId] : []), ...cc]));
      }
    } else {
      // Offline / local fallback: enforce exact same privacy rules client-side
      const rawBcc = Array.isArray(item.bcc)
        ? uniqueIds(item.bcc, new Set([...(senderId ? [senderId] : []), ...cc]))
        : [];
      viewerIsBcc = item.viewerIsBcc === true || rawBcc.includes(u.id);
      if (canSeeFullBcc && rawBcc.length) {
        bcc = rawBcc;
      }
    }

    return {
      cc,
      bcc,
      viewerIsBcc,
      canSeeFullBcc,
      isSecret: false,
      senderId,
      matchedServerItem: srv
    };
  }

  function renderCcBccMeta(item, viewer, opts = {}) {
    const u = getViewer(viewer);
    if (!item || !u || item.secret) return '';

    const kind = opts.kind && VALID_KINDS.has(opts.kind) ? opts.kind : null;
    const proj = projectCcBccForViewer(item, u, kind, opts.serverItems);

    const isRecipient = Boolean(item.recipient && item.recipient === u.id);
    const isCc = proj.cc.includes(u.id);
    const isPrivate = item.visibility === 'private';

    if (isPrivate && !proj.canSeeFullBcc && !isRecipient && !isCc && !proj.viewerIsBcc) {
      return '';
    }

    const parts = [];

    if (proj.cc.length > 0) {
      const ccNames = proj.cc
        .map(id => `<span class="cc-bcc-meta-pill" data-user-id="${esc(id)}">${esc(personDisplayName(id))}</span>`)
        .join('');
      parts.push(`
        <span class="cc-bcc-meta-row cc-bcc-meta-cc" data-cc-meta="cc">
          <span class="cc-bcc-meta-label">${icon('users', 'xs')}<span>CC:</span></span>
          <span class="cc-bcc-meta-names">${ccNames}</span>
        </span>
      `);
    }

    if (proj.canSeeFullBcc && Array.isArray(proj.bcc) && proj.bcc.length > 0) {
      const bccNames = proj.bcc
        .map(id => `<span class="cc-bcc-meta-pill is-bcc" data-user-id="${esc(id)}">${esc(personDisplayName(id))}</span>`)
        .join('');
      parts.push(`
        <span class="cc-bcc-meta-row cc-bcc-meta-bcc" data-cc-meta="bcc-list">
          <span class="cc-bcc-meta-label">${icon('lock', 'xs')}<span>BCC:</span></span>
          <span class="cc-bcc-meta-names">${bccNames}</span>
        </span>
      `);
    } else if (!proj.canSeeFullBcc && proj.viewerIsBcc === true) {
      const badgeLabel = typeof tr === 'function'
        ? tr('Bản sao ẩn (BCC)', 'Hidden copy (BCC)')
        : 'Bản sao ẩn (BCC)';
      parts.push(`
        <span class="cc-bcc-viewer-badge" data-cc-meta="viewer-bcc" role="status">
          ${icon('lock', 'xs')}
          <span>${esc(badgeLabel)}</span>
        </span>
      `);
    }

    if (!parts.length) return '';

    const compactClass = opts.compact ? ' is-compact' : '';
    const extraClass = opts.className ? ` ${esc(opts.className)}` : '';
    return `<div class="cc-bcc-meta${compactClass}${extraClass}" data-cc-bcc-meta>${parts.join('')}</div>`;
  }

  function renderChipList(ids, peopleById, group) {
    if (!ids.length) {
      const emptyLabel = (typeof S !== 'undefined' && S.ccBcc?.empty) || 'Chưa chọn người nhận phụ.';
      return `<span class="cc-bcc-empty">${esc(emptyLabel)}</span>`;
    }
    const rmLabel = (typeof S !== 'undefined' && S.ccBcc?.remove) || 'Gỡ';
    return ids.map(id => {
      const p = peopleById.get(id);
      const label = p ? personLabel(p) : personDisplayName(id);
      return `
        <span class="cc-bcc-chip ${group === 'bcc' ? 'is-bcc' : ''}" data-user-id="${esc(id)}">
          <span class="cc-bcc-chip-text">${esc(label)}</span>
          <button type="button" class="cc-bcc-chip-remove" data-action="cc-bcc-remove" data-group="${esc(group)}" data-user-id="${esc(id)}" aria-label="${esc(rmLabel)} ${esc(label)}">${icon('close', 'xs')}</button>
        </span>
      `;
    }).join('');
  }

  function renderGroupMarkup({ idPrefix, group, label, inputName, selectedIds, availablePeople, peopleById, isBcc }) {
    const selectId = `${idPrefix}-${group}-select`;
    const placeholder = (typeof S !== 'undefined' && S.ccBcc?.addPlaceholder) || 'Chọn đồng nghiệp…';
    const addLabel = (typeof S !== 'undefined' && S.ccBcc?.addBtn) || 'Thêm';
    const options = availablePeople.map(p => `<option value="${esc(p.id)}">${esc(personLabel(p))}</option>`).join('');
    const csvValue = selectedIds.join(',');
    return `
      <div class="cc-bcc-group" data-cc-bcc-group="${esc(group)}">
        <div class="cc-bcc-head">
          <label for="${esc(selectId)}" class="cc-bcc-label">
            ${isBcc ? icon('lock', 'xs') : icon('users', 'xs')}
            <span>${esc(label)}</span>
          </label>
          <span class="cc-bcc-count num" data-cc-bcc-count="${esc(group)}">${selectedIds.length}</span>
        </div>
        <div class="cc-bcc-controls">
          <select id="${esc(selectId)}" class="cc-bcc-select" data-cc-bcc-select="${esc(group)}">
            <option value="">${esc(placeholder)}</option>
            ${options}
          </select>
          <button type="button" class="btn ghost sm cc-bcc-add-btn" data-action="cc-bcc-add" data-group="${esc(group)}">${icon('plus', 'xs')}<span>${esc(addLabel)}</span></button>
        </div>
        <div class="cc-bcc-chips" data-cc-bcc-chips="${esc(group)}">${renderChipList(selectedIds, peopleById, group)}</div>
        <input type="hidden" name="${esc(inputName)}" value="${esc(csvValue)}" data-original-cc-bcc="${esc(csvValue)}" data-cc-bcc-input="${esc(group)}">
      </div>
    `;
  }

  function renderCcBccPicker(opts = {}) {
    const idPrefix = String(opts.idPrefix || 'ccbcc').replace(/[^a-zA-Z0-9_-]/g, '');
    const fieldPrefix = String(opts.fieldPrefix || '');
    const ccName = `${fieldPrefix}cc`;
    const bccName = `${fieldPrefix}bcc`;
    const allowBcc = opts.allowBcc !== false;
    const disabled = Boolean(opts.disabled);
    const compact = Boolean(opts.compact);

    if (disabled) {
      const reason = opts.disabledReason || (typeof S !== 'undefined' && S.ccBcc?.disabledSecret) || 'Chế độ bí mật không áp dụng CC/BCC.';
      return `
        <div class="cc-bcc-picker is-disabled${compact ? ' is-compact' : ''}" data-cc-bcc-picker data-disabled="true" data-id-prefix="${esc(idPrefix)}" data-field-prefix="${esc(fieldPrefix)}">
          <div class="cc-bcc-disabled-note">${icon('lock', 'sm')}<span>${esc(reason)}</span></div>
          <input type="hidden" name="${esc(ccName)}" value="" data-original-cc-bcc="" data-cc-bcc-input="cc" disabled>
          ${allowBcc ? `<input type="hidden" name="${esc(bccName)}" value="" data-original-cc-bcc="" data-cc-bcc-input="bcc" disabled>` : ''}
        </div>
      `;
    }

    const me = getViewer();
    const excludeSet = new Set(Array.isArray(opts.excludeIds) ? opts.excludeIds.map(String).filter(Boolean) : (me?.id ? [me.id] : []));
    const allPeople = resolvePeople(opts).filter(p => p && p.id && !excludeSet.has(String(p.id)));
    const peopleById = new Map(allPeople.map(p => [String(p.id), p]));

    const ccIds = uniqueIds(opts.cc, excludeSet).filter(id => peopleById.has(id));
    const bccExclude = new Set([...excludeSet, ...ccIds]);
    const bccIds = allowBcc ? uniqueIds(opts.bcc, bccExclude).filter(id => peopleById.has(id)) : [];

    const selectedAll = new Set([...ccIds, ...bccIds]);
    const availablePeople = allPeople.filter(p => !selectedAll.has(String(p.id)));

    const ccLabel = opts.ccLabel || (typeof S !== 'undefined' && S.ccBcc?.ccLabel) || 'CC (Đồng nhận công khai)';
    const bccLabel = opts.bccLabel || (typeof S !== 'undefined' && S.ccBcc?.bccLabel) || 'BCC (Đồng nhận ẩn danh sách)';
    const bccNote = (typeof S !== 'undefined' && S.ccBcc?.bccHiddenNotice) || 'Danh sách BCC chỉ hiển thị với người gửi và quản lý có thẩm quyền.';

    return `
      <div class="cc-bcc-picker${compact ? ' is-compact' : ''}" data-cc-bcc-picker data-id-prefix="${esc(idPrefix)}" data-field-prefix="${esc(fieldPrefix)}" data-allow-bcc="${allowBcc ? 'true' : 'false'}" data-exclude-ids="${esc([...excludeSet].join(','))}">
        <div class="cc-bcc-grid${allowBcc ? '' : ' is-single'}">
          ${renderGroupMarkup({ idPrefix, group: 'cc', label: ccLabel, inputName: ccName, selectedIds: ccIds, availablePeople, peopleById, isBcc: false })}
          ${allowBcc ? renderGroupMarkup({ idPrefix, group: 'bcc', label: bccLabel, inputName: bccName, selectedIds: bccIds, availablePeople, peopleById, isBcc: true }) : ''}
        </div>
        ${allowBcc ? `<p class="cc-bcc-note">${icon('shield', 'xs')}<span>${esc(bccNote)}</span></p>` : ''}
      </div>
    `;
  }

  function renderCcBccTrayToggle(opts = {}) {
    const idPrefix = String(opts.idPrefix || 'ccbcc').replace(/[^a-zA-Z0-9_-]/g, '');
    const trayId = String(opts.trayId || `${idPrefix}-tray`);
    const count = Math.max(0, Number(opts.count) || 0);
    const expanded = Boolean(opts.expanded);
    const label = opts.label || 'CC / BCC';
    return `
      <button type="button" class="btn ghost sm cc-bcc-tray-toggle${expanded ? ' is-open' : ''}" data-cc-bcc-tray-toggle="${esc(trayId)}" data-id-prefix="${esc(idPrefix)}" aria-expanded="${expanded ? 'true' : 'false'}" aria-controls="${esc(trayId)}">
        ${icon('users', 'xs')}
        <span>${esc(label)} (<span class="num" data-cc-bcc-total="${esc(idPrefix)}">${count}</span>)</span>
      </button>
    `;
  }

  function parseCsvIds(raw) {
    return String(raw || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
  }

  function syncTotalCountersAndFormContext(root, ccIds, bccIds) {
    const idPrefix = root?.dataset?.idPrefix || '';
    const total = ccIds.length + bccIds.length;
    if (idPrefix && typeof document !== 'undefined') {
      document.querySelectorAll(`[data-cc-bcc-total="${idPrefix}"]`).forEach(el => {
        el.textContent = String(total);
      });
    }
    const form = root?.closest?.('form');
    if (form && (form.id === 'card-form' || form.id === 'birthday-form') && typeof state !== 'undefined') {
      state.formContext = { ...(state.formContext || {}), cc: ccIds, bcc: bccIds };
    }
    if (form && form.id === 'compose-news-form' && typeof updateNewsEditorStatus === 'function') {
      updateNewsEditorStatus(form);
    }
  }

  function refreshPickerDom(root, nextCc, nextBcc) {
    if (!root || root.dataset.disabled === 'true') return;
    const allowBcc = root.dataset.allowBcc !== 'false';
    const excludeSet = new Set(parseCsvIds(root.dataset.excludeIds));
    const allPeople = resolvePeople({}).filter(p => p && p.id && !excludeSet.has(String(p.id)));
    const peopleById = new Map(allPeople.map(p => [String(p.id), p]));

    const ccIds = uniqueIds(nextCc, excludeSet).filter(id => peopleById.has(id));
    const bccIds = allowBcc ? uniqueIds(nextBcc, new Set([...excludeSet, ...ccIds])).filter(id => peopleById.has(id)) : [];
    const selectedAll = new Set([...ccIds, ...bccIds]);
    const availablePeople = allPeople.filter(p => !selectedAll.has(String(p.id)));
    const placeholder = (typeof S !== 'undefined' && S.ccBcc?.addPlaceholder) || 'Chọn đồng nghiệp…';
    const optionsHtml = `<option value="">${esc(placeholder)}</option>` + availablePeople.map(p => `<option value="${esc(p.id)}">${esc(personLabel(p))}</option>`).join('');

    [['cc', ccIds], ...(allowBcc ? [['bcc', bccIds]] : [])].forEach(([grp, ids]) => {
      const inp = root.querySelector(`[data-cc-bcc-input="${grp}"]`);
      if (inp) inp.value = ids.join(',');
      const chips = root.querySelector(`[data-cc-bcc-chips="${grp}"]`);
      if (chips) chips.innerHTML = renderChipList(ids, peopleById, grp);
      const count = root.querySelector(`[data-cc-bcc-count="${grp}"]`);
      if (count) count.textContent = String(ids.length);
      const sel = root.querySelector(`[data-cc-bcc-select="${grp}"]`);
      if (sel) sel.innerHTML = optionsHtml;
    });

    syncTotalCountersAndFormContext(root, ccIds, bccIds);
  }

  function updateCcBccPickerExcludes(root, excludeIds) {
    if (!root || root.dataset.disabled === 'true') return;
    const clean = uniqueIds(excludeIds);
    root.dataset.excludeIds = clean.join(',');
    const curCc = parseCsvIds(root.querySelector('[data-cc-bcc-input="cc"]')?.value);
    const curBcc = parseCsvIds(root.querySelector('[data-cc-bcc-input="bcc"]')?.value);
    refreshPickerDom(root, curCc, curBcc);
  }

  function handleCcBccPickerAction(action, control) {
    const root = control?.closest?.('[data-cc-bcc-picker]');
    if (!root || root.dataset.disabled === 'true') return false;
    const group = control.dataset.group === 'bcc' ? 'bcc' : 'cc';
    const ccInput = root.querySelector('[data-cc-bcc-input="cc"]');
    const bccInput = root.querySelector('[data-cc-bcc-input="bcc"]');
    const curCc = parseCsvIds(ccInput?.value);
    const curBcc = parseCsvIds(bccInput?.value);

    if (action === 'cc-bcc-add') {
      const sel = root.querySelector(`[data-cc-bcc-select="${group}"]`);
      const picked = String(sel?.value || '').trim();
      if (!picked) return true;
      if (group === 'cc') {
        refreshPickerDom(root, [...curCc, picked], curBcc.filter(id => id !== picked));
      } else {
        refreshPickerDom(root, curCc.filter(id => id !== picked), [...curBcc, picked]);
      }
      return true;
    }

    if (action === 'cc-bcc-remove') {
      const targetId = String(control.dataset.userId || '').trim();
      if (!targetId) return true;
      if (group === 'cc') {
        refreshPickerDom(root, curCc.filter(id => id !== targetId), curBcc);
      } else {
        refreshPickerDom(root, curCc, curBcc.filter(id => id !== targetId));
      }
      return true;
    }

    return false;
  }

  function readCcBccFromForm(form, opts = {}) {
    if (!form) return { cc: [], bcc: [] };
    const picker = form.querySelector?.('[data-cc-bcc-picker]');
    if (picker && picker.dataset.disabled === 'true') {
      return { cc: [], bcc: [] };
    }
    const prefix = String(opts.fieldPrefix || '');
    const ccEl = form.querySelector?.('[data-cc-bcc-input="cc"]') || form.elements?.[`${prefix}cc`];
    const bccEl = form.querySelector?.('[data-cc-bcc-input="bcc"]') || form.elements?.[`${prefix}bcc`];
    if (ccEl?.disabled && bccEl?.disabled) return { cc: [], bcc: [] };
    const excludeSet = new Set(Array.isArray(opts.excludeIds) ? opts.excludeIds.map(String).filter(Boolean) : []);
    const cc = ccEl?.disabled ? [] : uniqueIds(parseCsvIds(ccEl?.value), excludeSet);
    const bcc = bccEl?.disabled ? [] : uniqueIds(parseCsvIds(bccEl?.value), new Set([...excludeSet, ...cc]));
    return { cc, bcc };
  }

  // Delegated inline tray toggle + recipient exclude sync (no modal/popup, no timers)
  if (typeof document !== 'undefined') {
    document.addEventListener('click', event => {
      const toggle = event.target.closest?.('[data-cc-bcc-tray-toggle]');
      if (!toggle || toggle.disabled) return;
      event.preventDefault();
      const trayId = toggle.dataset.ccBccTrayToggle;
      const tray = (trayId ? document.getElementById(trayId) : null) || toggle.closest('form')?.querySelector('[data-cc-bcc-tray]');
      if (!tray) return;
      const nextOpen = tray.hidden;
      tray.hidden = !nextOpen;
      toggle.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
      toggle.classList.toggle('is-open', nextOpen);
      const studio = toggle.closest('.studio-page-layout');
      if (studio) studio.classList.toggle('has-cc-bcc-open', nextOpen);
      const form = toggle.closest('form');
      if (form && (form.id === 'card-form' || form.id === 'birthday-form') && typeof state !== 'undefined') {
        state.formContext = { ...(state.formContext || {}), ccBccOpen: nextOpen };
      }
    });

    document.addEventListener('change', event => {
      const el = event.target;
      if (!el || (el.id !== 'card-recipient' && el.id !== 'wish-recipient')) return;
      const form = el.form || el.closest?.('form');
      const picker = form?.querySelector?.('[data-cc-bcc-picker]');
      if (!picker || picker.dataset.disabled === 'true') return;
      const me = getViewer();
      updateCcBccPickerExcludes(picker, [me?.id, el.value].filter(Boolean));
    });
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('hashchange', () => {
      ccBccCache.staleOnNav = { news: true, cards: true, wishes: true };
    });

    window.isCcBccHttpMode = isCcBccHttpMode;
    window.isCcBccFeatureEnabled = isCcBccFeatureEnabled;
    window.isCcBccReviewer = isCcBccReviewer;
    window.getCachedCcBccItems = getCachedCcBccItems;
    window.hasFetchedCcBccKind = hasFetchedCcBccKind;
    window.needsCcBccFetch = needsCcBccFetch;
    window.isCcBccLoading = isCcBccLoading;
    window.invalidateCcBccCache = invalidateCcBccCache;
    window.fetchCcBccItems = fetchCcBccItems;
    window.submitCcBccItem = submitCcBccItem;
    window.findServerCcBccMatch = findServerCcBccMatch;
    window.projectCcBccForViewer = projectCcBccForViewer;
    window.renderCcBccMeta = renderCcBccMeta;
    window.renderCcBccPicker = renderCcBccPicker;
    window.renderCcBccTrayToggle = renderCcBccTrayToggle;
    window.readCcBccFromForm = readCcBccFromForm;
    window.handleCcBccPickerAction = handleCcBccPickerAction;
    window.updateCcBccPickerExcludes = updateCcBccPickerExcludes;
  }
})();
