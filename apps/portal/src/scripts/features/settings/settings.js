// === SETTINGS, ACCOUNT & SYSTEM CONFIGURATION ===
const Settings = {
    data: { ...PREFS_DEFAULTS },
    init() {
      try {
        const stored = localStorage.getItem(STORAGE.prefs);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed.night !== undefined) {
            parsed.theme = parsed.night ? 'dark' : 'light';
            delete parsed.night;
          }
          if (typeof parsed.sound === 'boolean') {
            parsed.sound = { ...PREFS_DEFAULTS.sound, enabled: parsed.sound };
          }
          this.data = { ...PREFS_DEFAULTS, ...parsed, navStyle: 'top', sound: { ...PREFS_DEFAULTS.sound, ...(parsed.sound || {}) } };
        }
      } catch (e) {
        console.warn('Could not read prefs:', e);
      }
      this.data.navStyle = 'top';
      this.data.concept = 'espresso';
      this.data.fontScale = 2;
      this.data.density = 'compact';
      this.data.motion = 'full';
      this.save();
      if (typeof applyLocale === 'function') applyLocale(this.get('lang'));
      this.applyTheme();
      if (window.matchMedia) {
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
          if (this.data.theme === 'system') this.applyTheme();
        });
      }
    },
    get(key) {
      if (key.includes('.')) {
        const parts = key.split('.');
        return parts.reduce((o, p) => (o && o[p] !== undefined ? o[p] : undefined), this.data);
      }
      return this.data[key] !== undefined ? this.data[key] : PREFS_DEFAULTS[key];
    },
    set(key, val) {
      if (key.includes('.')) {
        const parts = key.split('.');
        let obj = this.data;
        for (let i = 0; i < parts.length - 1; i++) {
          if (!obj[parts[i]]) obj[parts[i]] = {};
          obj = obj[parts[i]];
        }
        obj[parts[parts.length - 1]] = val;
      } else {
        this.data[key] = val;
      }
      this.save();
      if (typeof applyLocale === 'function') applyLocale(this.get('lang'));
      this.applyTheme();
      clearTimeout(window.__settingsDebounce);
      if (key === 'lang') {
        const toastRoot = typeof $ === 'function' ? $('#toast-root') : null;
        if (toastRoot) toastRoot.innerHTML = '';
        toast(tr('Đã lưu cài đặt', 'Settings saved'));
        return;
      }
      window.__settingsDebounce = setTimeout(() => { toast(tr('Đã lưu cài đặt', 'Settings saved')); }, 800);
    },
    save() {
      if (state.kiosk) return;
      try {
        localStorage.setItem(STORAGE.prefs, JSON.stringify(this.data));
      } catch (e) {}
    },
    reset(group) {
      if (group === 'appearance') {
        this.data.theme = PREFS_DEFAULTS.theme;
        this.data.concept = PREFS_DEFAULTS.concept;
        this.data.fontScale = PREFS_DEFAULTS.fontScale;
        this.data.density = PREFS_DEFAULTS.density;
        this.data.motion = PREFS_DEFAULTS.motion;
      } else if (group === 'device') {
        this.data.deviceMode = PREFS_DEFAULTS.deviceMode;
        this.data.navStyle = PREFS_DEFAULTS.navStyle;
      } else if (group === 'sound') {
        this.data.sound = { ...PREFS_DEFAULTS.sound };
      } else {
        this.data = { ...PREFS_DEFAULTS };
      }
      this.save();
      if (typeof applyLocale === 'function') applyLocale(this.get('lang'));
      this.applyTheme();
      toast(tr('Đã khôi phục cài đặt mặc định', 'Default settings restored'));
    },
    isDark() {
      if (this.data.theme === 'dark') return true;
      if (this.data.theme === 'light') return false;
      return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    },
    applyTheme() {
      const dark = this.isDark();
      const shellMode = typeof getShellMode === 'function' ? getShellMode() : 'desktop';
      const mobileActive = shellMode === 'mobile-portrait' || shellMode === 'mobile-landscape';
      document.documentElement.setAttribute('data-night', dark ? 'true' : 'false');
      document.documentElement.setAttribute('data-concept', 'espresso');
      document.documentElement.setAttribute('data-shell', shellMode);
      document.documentElement.setAttribute('data-mobile', mobileActive ? 'true' : 'false');
      document.documentElement.setAttribute('data-density', mobileActive ? 'comfortable' : this.data.density);
      document.documentElement.setAttribute('data-motion', this.data.motion);
      const fontSizes = ['15px', '16px', '18px'];
      const chosenFs = mobileActive ? '16px' : (fontSizes[this.data.fontScale] || '16px');
      document.documentElement.style.setProperty('--root-fs', chosenFs);
      document.documentElement.style.fontSize = chosenFs;
      document.documentElement.setAttribute('data-nav', 'top');

      const meta = $('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute('content', dark ? '#0F172A' : '#0F172A');
      }
      const device = $('#device');
      if (device) {
        const isPhone = this.data.deviceMode === 'phone' && window.innerWidth >= 900;
        device.classList.toggle('is-phone', isPhone);
      }
      if (this._lastShellMode && this._lastShellMode !== shellMode && typeof currentUser === 'function' && currentUser() && typeof renderShell === 'function') {
        this._lastShellMode = shellMode;
        renderShell();
        return;
      }
      this._lastShellMode = shellMode;
    }
  };

  /* Helper kiểm tra hiệu lực quy chế */

let portalDemoAuth = false;
let portalLoginPending = false;
let portalLogoutPending = null;

function isPortalStaticDemo() {
  if (typeof location === 'undefined' || typeof document === 'undefined') return false;
  if (document.documentElement.dataset.portalRuntime === 'server') return false;
  if (location.protocol === 'file:') return true;
  return ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname) &&
    new URLSearchParams(location.search).get('demo') === '1';
}

async function portalAuthRequest(path, method, body) {
  if (isPortalStaticDemo()) return null;
  try {
    const response = await fetch(ENV.portalAuthBase + path, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      keepalive: method === 'DELETE',
      signal: AbortSignal.timeout(10000),
      headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    const data = response.headers.get('content-type')?.includes('application/json')
      ? await response.json()
      : null;
    return { ok: response.ok, status: response.status, data };
  } catch {
    return null;
  }
}

async function syncPortalAuthSession(user) {
  if (!portalDemoAuth || !user?.id) return null;
  const result = await portalAuthRequest('/session', 'POST', { userId: user.id, sharedDevice: state.kiosk });
  return result?.ok && result.data?.authenticated === true ? result.data : null;
}

function clearPortalAuthSession() {
  return portalAuthRequest('/session', 'DELETE');
}

function completeLogin(session) {
  if (!session?.userId) return false;
  if (!db) db = makeSeed();
  let user = person(session.userId);
  if (!isPortalStaticDemo()) {
    if (!session.role || !session.username) return false;
    const identity = session.user || {};
    if (!user) {
      user = { id: session.userId, name: identity.name || session.username, settings: {} };
      db.people.push(user);
    }
    Object.assign(user, identity, {
      id: session.userId, role: session.role, username: session.username, mustChange: false
    });
    clearSession();
  }
  if (!user?.username) return false;
  epoch++;
  state.loginAccount = user.id;
  state.userId = user.id;
  state.pendingUserId = null;
  state.standby = false;
  state.chatBusy = false;
  const route = parseRoute(location.hash);
  state.route = ALL_ROUTES.includes(route.route) ? route.route : 'home';
  state.routeParam = route.param;
  if (isPortalStaticDemo() && !state.kiosk) writeSession({ userId: user.id }, state);
  renderShell();
  resetKioskTimer();
  resetRestLockTimer();
  if (!isPortalStaticDemo()) syncPortalServerState(true);
  return true;
}

function switchDemo(id) {
  if (!ENV.showDemo || !isPortalStaticDemo()) return;
  completeLogin({ userId: id });
}

async function authenticate(form) {
  if (portalLoginPending || portalLogoutPending) return;
  clearError(form);
  const fd = new FormData(form);
  const identifier = String(fd.get('username') || '').trim();
  const password = String(fd.get('password') || '');
  const invalid = tr('Tên đăng nhập hoặc mật khẩu chưa đúng.', 'Incorrect username or password.');
  if (!identifier || (!portalDemoAuth && !isPortalStaticDemo() && !password)) {
    formError(form, invalid);
    return;
  }
  if (isPortalStaticDemo()) {
    if (!db) db = makeSeed();
    const user = person(identifier);
    if (!user) return formError(form, invalid);
    completeLogin({ userId: user.id });
    return;
  }
  portalLoginPending = true;
  const submit = form.querySelector('button[type="submit"]');
  if (submit) submit.disabled = true;
  try {
    const result = await portalAuthRequest('/session', 'POST', { userId: identifier, password, sharedDevice: state.kiosk });
    if (!form.isConnected) return;
    if (result?.ok && result.data?.authenticated === true && completeLogin(result.data)) return;
    const passwordInput = form.elements.namedItem('password');
    if (passwordInput) passwordInput.value = '';
    const message = result?.status === 429
      ? tr('Bạn đã thử quá nhiều lần. Hãy thử lại sau.', 'Too many attempts. Try again later.')
      : result?.status === 401 || result?.status === 403
        ? invalid
        : tr('Không thể kết nối dịch vụ đăng nhập. Hãy thử lại.', 'Sign-in is unavailable. Please try again.');
    formError(form, message);
  } finally {
    portalLoginPending = false;
    if (submit) submit.disabled = false;
  }
}

function openPassword() {
  go('password');
}

async function submitPassword(form) {
  const fd = new FormData(form);
  const next = String(fd.get('password') || '');
  const repeat = String(fd.get('repeat') || '');
  const current = String(fd.get('currentPassword') || '');
  clearError(form);
  if (!currentUser()) return;
  if (isPortalStaticDemo() || portalDemoAuth) return;
  if (!current || [...next].length < 15 || next !== repeat) {
    formError(form, tr('Nhập mật khẩu hiện tại. Mật khẩu mới cần ít nhất 15 ký tự và phải khớp ở hai ô.',
      'Enter your current password and a matching new password of at least 15 characters.'));
    return;
  }
  const submit = form.querySelector('button[type="submit"]');
  if (submit?.disabled) return;
  if (submit) submit.disabled = true;
  try {
    const result = await portalAuthRequest('/password', 'POST', { currentPassword: current, newPassword: next });
    if (!form.isConnected) return;
    if (!result?.ok) {
      formError(form, result?.data?.error || tr('Không đổi được mật khẩu. Hãy thử lại.', 'Password change failed. Try again.'));
      return;
    }
    form.reset();
    await finishLogout();
    toast(tr('Đã đổi mật khẩu. Hãy đăng nhập lại.', 'Password changed. Sign in again.'));
  } finally {
    if (submit) submit.disabled = false;
  }
}
  function startLogout() {
    if(isReducedMotion()){finishLogout();return;}
    const el=document.createElement('div');el.className='airlock-overlay';el.setAttribute('aria-hidden','true');
    el.innerHTML=`<div class="door left"></div><div class="door right"></div><div class="door-mark">${wordmark()}<span class="brand-vn">${S.brand.vn}</span></div>`;
    $('#device').append(el);requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.add('closed')));
    later(()=>{el.remove();finishLogout();},680);
  }
  async function finishLogout() {
    if (portalLogoutPending) return portalLogoutPending;
    cremaUiRequest = null; cremaArrivalId = null;
    const kiosk=state.kiosk;epoch++;timers.forEach(clearTimeout);timers.clear();frostTimers.forEach(clearTimeout);frostTimers.clear();blobUrls.forEach(url=>URL.revokeObjectURL(url));blobUrls.clear();clearTimeout(kioskTimer);clearTimeout(restLockTimer);isRestLocked=false;$('#rest-lock-curtain')?.remove();stopCamera();cancelAnimationFrame(particleFrame);state.sendingTicket=false;
    if(typeof clearSession==='function')clearSession();else try{sessionStorage.removeItem(STORAGE.session);localStorage.removeItem(STORAGE.session);}catch{}
    if (!isPortalStaticDemo()) portalLogoutPending = clearPortalAuthSession();
    if (db?.tickets) db.tickets = db.tickets.filter(ticket => !isCachedServerTicket(ticket));
    state.ticketLookupNoticeId = null;
    state.ticketLookupCode = null;
    state.justCreatedTicket = null;
    state._leavingRouteSnapshot = null;
    closeModal(true);state.userId=null;state.pendingUserId=null;state.rememberAfterChange=false;state.popover=false;state.drawer=false;state.ticketToken=null;state.ticketLookupKey=null;state.currentTicket=null;state.ticketFiles=[];state.chatBusy=false;state.draft=null;state.tests=null;state.loginAccount=null;state.calendarDay=null;state.calendarMonth=10;state.calendarYear=2026;state.route='home';state.ticketFilter='all';state.ticketMine=false;state.newsTab='current';state.recognitionTab='wall';
    $('#toast-root').innerHTML='';if(audioContext){audioContext.close().catch(()=>{});audioContext=null;}state.sound=false;
    if(kiosk){clearAppStorage();db=null;state.night=false;state.concept='espresso';applyTheme();}
    state.standby=false;
    renderLogin();
    if (!isPortalStaticDemo()) {
      const result = await portalLogoutPending;
      portalLogoutPending = null;
      if (!result?.ok) toast(tr('Chưa thể xác nhận đã kết thúc phiên trên máy chủ.', 'Could not confirm sign-out on the server.'), true);
    }
  }
  function openSearch() {
    const compact = typeof isCompactOrTouch === 'function' && isCompactOrTouch();
    setModal(S.common.search, `
      <div class="spotlight-palette">
        <div class="spotlight-header">
          <span class="spotlight-icon">${icon('search', 'sm')}</span>
          <input id="global-search" type="search" placeholder="${esc(tr('Tìm phiếu, quy chế HSE, bản tin...', 'Search cases, HSE rules, news...'))}" aria-label="${S.header.search}" autocomplete="off" autofocus>
          ${compact ? '' : '<div class="spotlight-kbd-hints"><span class="spotlight-kbd">ESC</span></div>'}
        </div>
        <div id="search-results" class="spotlight-results"></div>
        ${compact ? '' : `
          <div class="spotlight-footer">
            <div class="row gap8 items-center"><span class="spotlight-kbd">↑</span><span class="spotlight-kbd">↓</span> <span>${esc(tr('Di chuyển', 'Navigate'))}</span></div>
            <div class="row gap8 items-center"><span class="spotlight-kbd">↵</span> <span>${esc(tr('Chọn', 'Select'))}</span></div>
            <div class="row gap8 items-center"><span class="spotlight-kbd">ESC</span> <span>${esc(tr('Thoát', 'Close'))}</span></div>
          </div>
        `}
      </div>
    `, { type: 'search', wide: false });
    updateSearch('');
    setTimeout(() => {
      const input = $('#global-search');
      if (input) {
        input.focus();
        input.addEventListener('keydown', handleSpotlightKeys);
      }
    }, 50);
  }

  function handleSpotlightKeys(e) {
    const list = $$('#search-results .spotlight-item');
    if (!list.length) return;
    let currIdx = Array.from(list).findIndex(el => el.classList.contains('active'));
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (currIdx >= 0) list[currIdx].classList.remove('active');
      currIdx = (currIdx + 1) % list.length;
      list[currIdx].classList.add('active');
      list[currIdx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (currIdx >= 0) list[currIdx].classList.remove('active');
      currIdx = (currIdx - 1 + list.length) % list.length;
      list[currIdx].classList.add('active');
      list[currIdx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = currIdx >= 0 ? list[currIdx] : list[0];
      if (target) target.click();
    }
  }

  function updateSearch(query) {
    const root = $('#search-results');
    if(!root) return;
    const results = searchData(query);
    if (!results.length) {
      root.innerHTML = `<div class="empty-state" style="padding:28px 16px;text-align:center"><div class="muted" style="margin-bottom:6px">${icon('search', 'lg')}</div><p class="muted small">${tr('Không tìm thấy kết quả phù hợp với', 'No matching results for')} "<strong>${esc(query)}</strong>"</p></div>`;
      return;
    }

    const kindLabels = {
      action: tr('⚡ Thao tác nhanh', '⚡ Quick Actions'),
      module: tr('🧭 Module hệ thống', '🧭 Portal Modules'),
      ticket: tr('🎫 Phiếu sự vụ & Đơn từ', '🎫 HR Cases'),
      doc: tr('📑 Văn bản quy chế HSE', '📑 HSE Policy Documents'),
      news: tr('📰 Bản tin & Thông báo', '📰 News & Announcements')
    };

    const groups = {};
    results.forEach(r => {
      const k = r.kind || 'other';
      if (!groups[k]) groups[k] = [];
      groups[k].push(r);
    });

    let html = '';
    for (const [k, items] of Object.entries(groups)) {
      html += `<div class="spotlight-group"><div class="spotlight-group-title">${kindLabels[k] || k} (${items.length})</div>`;
      items.forEach((r, idx) => {
        html += `
          <button type="button" class="search-result spotlight-item ${k==='action' && idx===0 && !query ? 'active' : ''}" data-action="search-result" data-kind="${r.kind}" data-id="${r.id}">
            <span class="spotlight-item-icon ${r.kind}">${icon(r.icon || 'star', 'sm')}</span>
            <span class="spotlight-item-text">
              <strong class="spotlight-item-title">${esc(r.title)}</strong>
              <small class="spotlight-item-sub muted">${esc(r.subtitle)}</small>
            </span>
            <span class="spotlight-item-action muted">${icon('arrow', 'sm')}</span>
          </button>
        `;
      });
      html += `</div>`;
    }
    root.innerHTML = html;
  }
  function setting(label,detail,action,checked) {return `<button type="button" class="setting" data-action="${action}" role="switch" aria-checked="${checked}"><span><span class="small ink">${esc(label)}</span>${detail?`<small class="muted" style="display:block">${esc(detail)}</small>`:''}</span><span class="switch" aria-hidden="true"></span></button>`;}

  // QR Code Generator (V1/V2 - EC Level L)
  function makeQR(text) {
    const len = text.length;
    const version = len <= 14 ? 1 : 2;
    const size = version === 1 ? 21 : 25;
    const totalDataBytes = version === 1 ? 19 : 34;
    const ecBytes = version === 1 ? 7 : 10;
    const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
    for (let i = 0, x = 1; i < 255; i++) {
      EXP[i] = x; EXP[i + 255] = x; LOG[x] = i;
      x = (x << 1) ^ (x >= 128 ? 0x11d : 0);
    }
    const mul = (a, b) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);
    let gen = [1];
    for (let i = 0; i < ecBytes; i++) {
      const next = new Array(gen.length + 1).fill(0);
      for (let j = 0; j < gen.length; j++) {
        next[j] ^= mul(gen[j], EXP[i]);
        next[j + 1] ^= gen[j];
      }
      gen = next;
    }
    const bits = [];
    const pushBits = (val, count) => {
      for (let i = count - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(4, 4);
    pushBits(len, 8);
    for (let i = 0; i < len; i++) pushBits(text.charCodeAt(i), 8);
    const maxBits = totalDataBytes * 8;
    const termLen = Math.min(4, maxBits - bits.length);
    pushBits(0, termLen);
    while (bits.length % 8 !== 0) bits.push(0);
    const pad = [0xec, 0x11];
    let pIdx = 0;
    while (bits.length < maxBits) {
      pushBits(pad[pIdx % 2], 8);
      pIdx++;
    }
    const data = new Uint8Array(totalDataBytes);
    for (let i = 0; i < totalDataBytes; i++) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
      data[i] = b;
    }
    const ec = new Uint8Array(ecBytes);
    for (let i = 0; i < totalDataBytes; i++) {
      const factor = data[i] ^ ec[0];
      for (let j = 0; j < ecBytes - 1; j++) {
        ec[j] = ec[j + 1] ^ mul(factor, gen[gen.length - 2 - j]);
      }
      ec[ecBytes - 1] = mul(factor, gen[0]);
    }
    const allCodewords = [...data, ...ec];
    const grid = Array.from({length: size}, () => new Int8Array(size).fill(-1));
    const isFunc = Array.from({length: size}, () => new Uint8Array(size).fill(0));
    const setFinder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const row = r0 + r, col = c0 + c;
          if (row < 0 || row >= size || col < 0 || col >= size) continue;
          isFunc[row][col] = 1;
          if (r >= 0 && r <= 6 && c >= 0 && c <= 6) {
            grid[row][col] = (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4)) ? 1 : 0;
          } else {
            grid[row][col] = 0;
          }
        }
      }
    };
    setFinder(0, 0); setFinder(0, size - 7); setFinder(size - 7, 0);
    if (version === 2) {
      const ar = 18, ac = 18;
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) {
          isFunc[ar + r][ac + c] = 1;
          grid[ar + r][ac + c] = (Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0)) ? 1 : 0;
        }
      }
    }
    for (let i = 8; i < size - 8; i++) {
      if (!isFunc[6][i]) { isFunc[6][i] = 1; grid[6][i] = i % 2 === 0 ? 1 : 0; }
      if (!isFunc[i][6]) { isFunc[i][6] = 1; grid[i][6] = i % 2 === 0 ? 1 : 0; }
    }
    grid[4 * version + 9][8] = 1; isFunc[4 * version + 9][8] = 1;
    for (let i = 0; i < 9; i++) {
      if (i !== 6) { isFunc[8][i] = 1; isFunc[i][8] = 1; }
      isFunc[8][size - 1 - i] = 1;
      isFunc[size - 1 - i][8] = 1;
    }
    isFunc[8][8] = 1;
    let bitIdx = 0;
    const totalCodewordBits = allCodewords.length * 8;
    let dir = -1;
    let row = size - 1, col = size - 1;
    while (col > 0) {
      if (col === 6) col--;
      for (let i = 0; i < size; i++) {
        const r = row + dir * i;
        for (let c = col; c >= col - 1; c--) {
          if (!isFunc[r][c]) {
            let bit = 0;
            if (bitIdx < totalCodewordBits) {
              const byte = allCodewords[Math.floor(bitIdx / 8)];
              bit = (byte >> (7 - (bitIdx % 8))) & 1;
              bitIdx++;
            }
            grid[r][c] = bit;
          }
        }
      }
      dir = -dir;
      row = dir === -1 ? size - 1 : 0;
      col -= 2;
    }
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!isFunc[r][c] && ((r + c) % 2 === 0)) {
          grid[r][c] ^= 1;
        }
      }
    }
    const fmtBits = '111010001001001'.split('').map(Number);
    const fmtCoords1 = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
    for (let i = 0; i < 15; i++) {
      const [r, c] = fmtCoords1[i];
      grid[r][c] = fmtBits[i];
    }
    const fmtCoords2 = [
      [size - 1, 8],[size - 2, 8],[size - 3, 8],[size - 4, 8],[size - 5, 8],[size - 6, 8],[size - 7, 8],
      [8, size - 8],[8, size - 7],[8, size - 6],[8, size - 5],[8, size - 4],[8, size - 3],[8, size - 2],[8, size - 1]
    ];
    for (let i = 0; i < 15; i++) {
      const [r, c] = fmtCoords2[i];
      grid[r][c] = fmtBits[i];
    }
    return { version, size, grid };
  }

  function qrSvg(text, size = 120) {
    try {
      const qr = makeQR(String(text));
      const pad = 2, total = qr.size + pad * 2;
      let d = '';
      for (let r = 0; r < qr.size; r++) {
        for (let c = 0; c < qr.size; c++) {
          if (qr.grid[r][c] === 1) d += `M${c + pad},${r + pad}h1v1h-1z `;
        }
      }
      return `<svg class="qr-code-svg" width="${size}" height="${size}" viewBox="0 0 ${total} ${total}" aria-label="Mã QR ${esc(text)}"><rect width="${total}" height="${total}" fill="#fff" rx="2"/><path d="${d}" fill="#000"/></svg>`;
    } catch(e) {
      return `<div class="muted small">${esc(text)}</div>`;
    }
  }

  // Card Design Templates & Backgrounds
  const CARD_TEMPLATES = [
    { id:'t1', get name(){ return tr('Espresso Di Sản','Heritage Espresso'); }, bg:'linear-gradient(135deg, #2B1B13 0%, #5D4037 100%)', border:'#C9AF8D', accent:'bean', textColor:'#FFFFFF', get subtitle(){ return tr('Bản sắc iLD · Đậm đà bản lĩnh','iLD Spirit · Bold Craft'); } },
    { id:'t2', get name(){ return tr('Kaizen Vàng Kim','Kaizen Gold'); }, bg:'linear-gradient(135deg, #5D4037 0%, #C5A059 100%)', border:'#E8D3A2', accent:'award', textColor:'#FFFFFF', get subtitle(){ return tr('Cải tiến liên tục · Tối ưu hiệu quả','Continuous Improvement · Kaizen'); } },
    { id:'t3', get name(){ return tr('Thảo Mộc Xanh','Emerald Herbal'); }, bg:'linear-gradient(135deg, #12281F 0%, #1E3A2F 50%, #2E7D32 100%)', border:'#B4BFAE', accent:'sprout', textColor:'#FFFFFF', get subtitle(){ return tr('An toàn số 1 · Phát triển bền vững','Safety First · Sustainability'); } },
    { id:'t4', get name(){ return tr('Nhiệt Huyết Đỏ','Passion Crimson'); }, bg:'linear-gradient(135deg, #6B0F1A 0%, #C62828 50%, #E05548 100%)', border:'#FFD1D1', accent:'star', textColor:'#FFFFFF', get subtitle(){ return tr('Tận tâm tương trợ · Đồng lòng kề vai','Dedicated Support · One Team'); } },
    { id:'t5', get name(){ return tr('Latte Ấm Áp','Warm Latte'); }, bg:'linear-gradient(135deg, #F4EDE5 0%, #E6E4DC 100%)', border:'#5D4037', accent:'coffee', textColor:'#1E293B', get subtitle(){ return tr('Ấm áp sẻ chia · Tình nghĩa đồng đội','Warmth · Team Appreciation'); } }
  ];

  const MANUAL_BACKGROUNDS = [
    { id:'bg1', get name(){ return tr('Mocha Đậm','Deep Mocha'); }, css:'linear-gradient(135deg, #2B1B13 0%, #4A3525 100%)', textColor:'#FFFFFF' },
    { id:'bg2', get name(){ return tr('Ánh Kim','Golden Roast'); }, css:'linear-gradient(135deg, #C5A059 0%, #5D4037 100%)', textColor:'#FFFFFF' },
    { id:'bg3', get name(){ return tr('Rừng Xanh','Forest Green'); }, css:'linear-gradient(135deg, #1E3A2F 0%, #2E7D32 100%)', textColor:'#FFFFFF' },
    { id:'bg4', get name(){ return tr('Sữa Kem','Crema Ivory'); }, css:'linear-gradient(135deg, #FCFBF7 0%, #EFE8DE 100%)', textColor:'#1E293B' }
  ];

function openAccount() { go("account"); }
  function openProvision() {
    if(!hasRole(currentUser(),'SUPER_ADMIN'))return toast(S.common.denied,true);
    closeModal(true);
    go('provision-new');
  }
  function renderProvisionPage() {
    if (!hasRole(currentUser(), 'SUPER_ADMIN')) {
      if (typeof isMobileShell === 'function' && isMobileShell()) {
        return `<div class="m-page">${mSubpageHeader({ title: S.account.provision, fallback: 'home' })}<div class="m-sub-body">${mEmptyState({ iconName: 'lock', title: S.common.denied, actionHtml: `<button type="button" class="btn primary" data-action="go-home">${icon('home', 'xs')} ${esc(S.nav.home)}</button>` })}</div></div>`;
      }
      return heading(S.account.provision) + empty(S.common.denied, btn(S.nav.home, 'go-home', 'home', 'primary'));
    }
    return `<div class="form-page-wrap">
      <div class="nav-back-row">
        <div><h1>${S.account.provision}</h1></div>
        ${btn(S.common.back,'back-to-home','left')}
      </div>
      <div class="form-page-panel">
        <form id="provision-form" novalidate>
          <div class="form-grid">
            <div class="field"><label for="provision-name">${S.account.fullName}</label><input id="provision-name" name="name" maxlength="100" placeholder="${esc(tr('Nguyễn Văn A', 'Nguyen Van A'))}" required></div>
            <div class="field"><label for="provision-user">${S.account.newUsername}</label><input id="provision-user" name="username" maxlength="50" autocomplete="off" placeholder="a.nv" required></div>
            <div class="field"><label for="provision-email">${esc(tr('Email công việc (tùy chọn, duy nhất 1 người = 1 email)', 'Work email (optional, unique 1-to-1)'))}</label><input id="provision-email" name="email" type="email" maxlength="120" autocomplete="off" placeholder="a.nv@ildcoffee.vn"></div>
            <div class="field"><label for="provision-role">${S.account.role}</label><select id="provision-role" name="role">${S.people.slice(0,8).map(p=>`<option value="${p.role}">${p.role}</option>`).join('')}</select></div>
            <div class="field"><label for="provision-department">${S.account.department}</label><input id="provision-department" name="department" maxlength="60" placeholder="${esc(tr('Sấy lạnh', 'Freeze Drying'))}" required></div>
          </div>
          <p class="notice mt24">${S.login.newHint}${S.common.dot}${S.login.passwordRule}</p>
          <div class="row gap12 mt24" style="justify-content:flex-end">
            ${btn(S.common.cancel,'back-to-home')}
            <button class="btn primary" type="submit">${icon('plus')}${S.account.provision}</button>
          </div>
        </form>
      </div>
    </div>`;
  }
  function submitProvision(form) {
    if(!hasRole(currentUser(),'SUPER_ADMIN'))return toast(S.common.denied,true);
    const fd=new FormData(form),name=String(fd.get('name')).trim(),username=String(fd.get('username')).trim().toLowerCase(),email=String(fd.get('email')||'').trim().toLowerCase(),department=String(fd.get('department')).trim(),role=fd.get('role'),model=S.people.find(p=>p.role===role);
    clearError(form);
    if(!validText(name,2,100)||!validText(department,1,60)||!model)return formError(form,S.common.required);
    if(!/^[a-z][a-z0-9.]{2,49}$/.test(username)||db.people.some(p=>p.username===username))return formError(form,S.account.duplicate);
    if(email){
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return formError(form,tr('Định dạng email không hợp lệ.','Invalid email format.'));
      const knownUsers=[...(db.people||[]),...(Array.isArray(state.serverState?.users)?state.serverState.users:[])];
      if(knownUsers.some(p=>p&&p.email&&String(p.email).toLowerCase()===email)){
        return formError(form,tr('Email này đã được gán cho một tài khoản khác (1 người = 1 email).','This email is already assigned to another account (1 person = 1 email).'));
      }
    }
    const isHttp = !isPortalStaticDemo() && isPortalHttpMode() && ENV.portalApiBase;
    if(isHttp){
      fetch(`${ENV.portalApiBase}/admin/users`,{
        method:'POST',
        credentials:'same-origin',
        headers:{'Content-Type':'application/json',Accept:'application/json'},
        body:JSON.stringify({name,username,email,role,department})
      }).then(async res=>{
        const body=await res.json().catch(()=>({}));
        if(!res.ok){formError(form,body?.error||S.common.error);return;}
        if(res.status===202||body?.status==='PENDING_DUAL_APPROVAL'){
          toast(tr('Yêu cầu tạo tài khoản vai trò nhạy cảm đã chuyển sang hàng chờ Dual-Control.','Sensitive role account creation queued for Dual-Control approval.'));
          if(typeof window.syncPortalServerState==='function')window.syncPortalServerState(true);
          go('it-console');
          return;
        }
        if(body?.user&&!person(body.user.id)){
          db.people.push({id:body.user.id,username,email,name,job:model.job,role,department,shift:model.shift,locked:false,mustChange:true,passwordChanged:false,showBirthday:true});
          persist();
        }
        if(typeof window.syncPortalServerState==='function')window.syncPortalServerState(true);
        go('home');
        toast(S.account.created);
      }).catch(()=>{formError(form,S.common.error);});
      return;
    }
    if (!isPortalStaticDemo()) return formError(form, S.common.error);
    let n=db.people.length+1;while(person(`ILD-${String(n).padStart(3,'0')}`))n++;db.people.push({id:`ILD-${String(n).padStart(3,'0')}`,username,email,name,job:model.job,role,department,shift:model.shift,locked:false,mustChange:true,passwordChanged:false,showBirthday:true});persist();go('home');toast(S.account.created);
  }
  function openMore() { go("more"); return; }
  function openPrivacy() { go("privacy"); return; }
  function openNotification(id) {const u=currentUser(),n=db.notifications.find(n=>n.id===id&&n.to===u?.id);if(!n)return;n.read=true;persist();state.popover=false;if(typeof closeBottomSheet==='function'&&state.bottomSheet)closeBottomSheet(true);renderHeader();if(n.type==='wish')return openWishDetail(n.target);if(n.type==='ticket'||n.type==='closure')return openTicket(n.target);if(n.type==='news')return openNewsArticle(n.target);if(n.type==='application')return openApplication(n.target);if(n.type==='card'){const c=db.cards.find(c=>c.id===n.target&&canReadCard(c,u));state.recognitionTab=c?.sender===u.id?'sent':canModerateCard(c,u)?'pending':c?.recipient===u.id?'mine':'wall';go('recognition');}else go(n.route);}

function renderSettingsPage(tabParam) {
    const u = currentUser();
    const isGuest = !u;
    const tabAliases = { appearance:'account-set', device:'account-set', 'birthday-privacy':'privacy-set' };
    const requestedTab = tabParam || state.settingsTab || 'account-set';
    const tab = tabAliases[requestedTab] || requestedTab;
    state.settingsTab = tab;

    const navItems = [
      { id:'account-set', label:tr('Tài khoản và bảo mật','Account & Security'), icon:'user', guest:false },
      { id:'privacy-set', label:tr('Quyền riêng tư','Privacy'), icon:'lock', guest:false },
      { id:'sound', label:tr('Thông báo','Sound & Notifications'), icon:'bell', guest:true },
      { id:'rbac', label:'RBAC', icon:'shield', guest:false },
      { id:'demo-data', label:tr('Dữ liệu trên máy','Local Data'), icon:'database', guest:true },
      ...(hasRole(u, 'SUPER_ADMIN') ? [{ id:'admin', label:tr('Quản trị hệ thống','System Admin'), icon:'tools', guest:false }] : []),
      { id:'about', label:tr('Thông tin về hệ thống','System Information'), icon:'info', guest:true }
    ];

    const currentTabObj = navItems.find(n => n.id === tab) || navItems[0];
    const settingsDesignClass = ['account-set', 'privacy-set', 'sound', 'rbac', 'demo-data', 'about'].includes(currentTabObj.id) ? ' settings-selected-design' : '';
    const isMob = typeof isMobileShell === 'function' && isMobileShell();

    const renderGroupContent = (groupId) => {
      switch(groupId) {
        case 'sound': {
          const snd = Settings.get('sound') || {};
          const enabled = !!snd.enabled;
          const vol = Math.round((snd.volume ?? 0.6) * 100);
          const ev = snd.events || { notify:true, success:true, reveal:true };

          return `
            <div class="settings-group">
              <div class="settings-group-title">${icon('volume','sm')}<span>${tr('Hiệu ứng Âm thanh','Audio Feedback')}</span></div>
              <p class="settings-group-desc">${tr('Âm thanh phản hồi xúc giác khi tương tác gửi phiếu, nhận thông báo và mở thiệp.','Subtle audio cues when submitting cases, receiving alerts, or opening cards.')}</p>

              <div class="setting-row">
                <div>
                  <div class="setting-label">${tr('Bật âm thanh hệ thống','Enable system sounds')}</div>
                  <div class="setting-desc">${tr('Phát âm thanh web audio khi có sự kiện (lưu bền vào trình duyệt).','Play lightweight Web Audio cues on portal events.')}</div>
                </div>
                <div class="setting-control">
                  <button type="button" class="setting-switch ${enabled?'active':''}" role="switch" aria-checked="${enabled}" data-action="toggle-sound-master">
                    <span class="switch-dot"></span>
                  </button>
                </div>
              </div>

              <div class="setting-row">
                <div>
                  <div class="setting-label">${tr('Âm lượng','Volume')} (${vol}%)</div>
                  <div class="setting-desc">${tr('Độ lớn âm thanh phát ra.','Playback volume level.')}</div>
                </div>
                <div class="setting-control" style="width:200px">
                  <input type="range" min="0" max="100" value="${vol}" data-action="set-sound-vol" class="w100" ${!enabled?'disabled':''}>
                </div>
              </div>

              <div class="setting-row">
                <div>
                  <div class="setting-label">${tr('Thông báo mới','New notifications')}</div>
                  <div class="setting-desc">${tr('Phát tiếng khi có thông báo mới.','Chime when a new notification arrives.')}</div>
                </div>
                <div class="setting-control">
                  <label class="check"><input type="checkbox" ${ev.notify?'checked':''} ${!enabled?'disabled':''} data-action="set-sound-ev" data-event="notify"></label>
                </div>
              </div>

              <div class="setting-row">
                <div>
                  <div class="setting-label">${tr('Thao tác thành công','Action completed')}</div>
                  <div class="setting-desc">${tr('Phát tiếng khi gửi phiếu HR, nộp hồ sơ, gửi thiệp thành công.','Chime upon submitting HR cases, applications, or cards.')}</div>
                </div>
                <div class="setting-control">
                  <label class="check"><input type="checkbox" ${ev.success?'checked':''} ${!enabled?'disabled':''} data-action="set-sound-ev" data-event="success"></label>
                </div>
              </div>

              <div class="setting-row">
                <div>
                  <div class="setting-label">${tr('Mở thiệp cảm ơn','Open appreciation card')}</div>
                  <div class="setting-desc">${tr('Phát tiếng cọ xát/mở quà khi giải phóng lớp phủ thiệp tri ân.','Play reveal cue when unsealing a frosted appreciation card.')}</div>
                </div>
                <div class="setting-control">
                  <label class="check"><input type="checkbox" ${ev.reveal?'checked':''} ${!enabled?'disabled':''} data-action="set-sound-ev" data-event="reveal"></label>
                </div>
              </div>

              <div class="row gap12 wrap mt24">
                <button type="button" class="btn primary" data-action="test-sound">${icon('play','sm')}<span>${tr('Nghe thử âm thanh','Test sound')}</span></button>
                <button type="button" class="btn ghost danger" data-action="reset-settings-group" data-group="sound">${icon('close','sm')}<span>${tr('Khôi phục âm thanh mặc định','Reset audio defaults')}</span></button>
              </div>
            </div>
            ${u ? renderGroupContent('notification-preferences') : ''}
          `;
        }

        case 'notification-preferences': {
          const userSet = u?.settings?.notify || { ticket:true, news:true, social:true, recruit:true, approval:true };
          return `
            <div class="settings-group">
              <div class="settings-group-title">${icon('bell','sm')}<span>${tr('Cấu hình Thông báo','Notification Preferences')}</span></div>
              <p class="settings-group-desc">${tr('Chọn lọc các danh mục thông báo bạn muốn nhận tại chuông điều hướng.','Choose which categories appear in your notification inbox.')}</p>

              <div class="setting-row">
                <div>
                  <div class="setting-label">${tr('Phiếu HR & Khiếu nại cá nhân','HR Cases & Personal Requests')}</div>
                  <div class="setting-desc">${tr('Thông báo khi phiếu được tiếp nhận, phân công hoặc có phản hồi mới.','Alerts when a case is acknowledged, assigned, or updated.')}</div>
                </div>
                <div class="setting-control">
                  <label class="check"><input type="checkbox" ${userSet.ticket?'checked':''} data-action="toggle-notify-pref" data-type="ticket"></label>
                </div>
              </div>

              <div class="setting-row">
                <div>
                  <div class="setting-label">${tr('Tin tức & An toàn lao động','News & Workplace Safety')}</div>
                  <div class="setting-desc">${tr('Tin tức công ty, quyết định và hướng dẫn mới từ ban giám đốc.','Company announcements, policies, and directives.')}</div>
                </div>
                <div class="setting-control">
                  <label class="check"><input type="checkbox" ${userSet.news?'checked':''} data-action="toggle-notify-pref" data-type="news"></label>
                </div>
              </div>

              <div class="notice mb16">
                <strong>${tr('Lưu ý:','Note:')}</strong> ${tr('Thông báo khẩn cấp từ Tổng Giám đốc luôn luôn được chuyển phát trực tiếp tới toàn bộ nhân sự và không thể tắt.','Urgent safety notices signed by the General Director are always delivered plant-wide and cannot be muted.')}
              </div>

              <div class="setting-row">
                <div>
                  <div class="setting-label">${tr('Thiệp cảm ơn & Lời chúc sinh nhật','Appreciation Cards & Birthday Wishes')}</div>
                  <div class="setting-desc">${tr('Nhận thông báo khi có đồng nghiệp gửi thiệp tri ân hoặc lời chúc.','Get alerted when colleagues send cards or wishes.')}</div>
                </div>
                <div class="setting-control">
                  <label class="check"><input type="checkbox" ${userSet.social?'checked':''} data-action="toggle-notify-pref" data-type="social"></label>
                </div>
              </div>

              <div class="setting-row">
                <div>
                  <div class="setting-label">${tr('Hồ sơ tuyển dụng giới thiệu','Recruitment & Referrals')}</div>
                  <div class="setting-desc">${tr('Cập nhật tiến độ hồ sơ ứng tuyển nội bộ và ứng viên bạn đã giới thiệu.','Status updates on your internal applications and referred candidates.')}</div>
                </div>
                <div class="setting-control">
                  <label class="check"><input type="checkbox" ${userSet.recruit?'checked':''} data-action="toggle-notify-pref" data-type="recruit"></label>
                </div>
              </div>
            </div>
          `;
        }

        case 'privacy-set': {
          if (!u) return `<div class="settings-group">
            <p class="settings-group-desc">${tr('Đăng nhập để chỉnh quyền riêng tư ngày sinh nhật.', 'Sign in to change birthday privacy.')}</p>
            <button type="button" class="btn ghost" data-action="privacy">${icon('file','sm')}<span>${tr('Xem chính sách quyền riêng tư', 'View privacy policy')}</span></button>
          </div>`;
          const vis = u?.birthdayVisibility || 'public';
          return `
            <div class="settings-group">
              <div class="settings-group-title">${icon('lock','sm')}<span>${tr('Quyền riêng tư ngày sinh nhật', 'Birthday privacy')}</span></div>
              <p class="settings-group-desc">${tr('Kiểm soát phạm vi hiển thị thông tin ngày sinh nhật của bạn trên lịch chung.', 'Choose how your birthday appears on the shared calendar.')}</p>

              <div class="stack gap12 mb20">
                <label class="theme-preview-card ${vis==='public'?'active':''}" style="display:flex;align-items:flex-start;gap:12px;text-align:left;cursor:pointer">
                  <input type="radio" name="bvis" value="public" ${vis==='public'?'checked':''} data-action="set-birthday-visibility" style="margin-top:4px">
                  <div>
                    <strong>${tr('Công khai', 'Public')}</strong>
                    <p class="small muted mt4">${tr('Hiển thị tên và ngày/tháng sinh trên lịch công ty để đồng nghiệp cùng chúc mừng.', 'Your name and birthday appear on the company calendar so colleagues can send wishes.')}</p>
                  </div>
                </label>

                <label class="theme-preview-card ${vis==='secret'?'active':''}" style="display:flex;align-items:flex-start;gap:12px;text-align:left;cursor:pointer">
                  <input type="radio" name="bvis" value="secret" ${vis==='secret'?'checked':''} data-action="set-birthday-visibility" style="margin-top:4px">
                  <div>
                    <strong>${tr('Bí mật, vẫn nhận lời chúc', 'Private, with anonymous wishes')}</strong>
                    <p class="small muted mt4">${tr('Đúng ngày sinh, lịch hiển thị biểu tượng bánh sinh nhật ẩn danh để đồng nghiệp gửi lời chúc mà không thấy thông tin của bạn.', 'On your birthday, the calendar shows an anonymous cake icon so colleagues can send wishes without seeing your details.')}</p>
                  </div>
                </label>

                <label class="theme-preview-card ${vis==='hidden'?'active':''}" style="display:flex;align-items:flex-start;gap:12px;text-align:left;cursor:pointer">
                  <input type="radio" name="bvis" value="hidden" ${vis==='hidden'?'checked':''} data-action="set-birthday-visibility" style="margin-top:4px">
                  <div>
                    <strong>${tr('Ẩn hoàn toàn', 'Hidden')}</strong>
                    <p class="small muted mt4">${tr('Không hiển thị trên lịch và không nhận thiệp chúc mừng sinh nhật từ hệ thống.', 'Your birthday does not appear on the calendar, and the portal does not accept wishes for it.')}</p>
                  </div>
                </label>
              </div>

              <div class="notice">
                ${icon('shield','sm')} <span>${tr('Cài đặt này không thay đổi quyền riêng tư của phiếu HR ẩn danh.', 'This setting does not change the privacy rules for anonymous HR cases.')}</span>
              </div>
              <div class="mt16">
                <button type="button" class="btn ghost" data-action="privacy">${icon('file','sm')}<span>${tr('Xem chính sách quyền riêng tư', 'View privacy policy')}</span></button>
              </div>

              <section class="settings-gdpr-card" id="gdpr-self-service-section" aria-label="${esc(tr('Quyền dữ liệu cá nhân (GDPR & Luật 91/2025)', 'Personal Data Self-Service (GDPR & VN Law 91/2025)'))}">
                <div class="settings-itc-card-head">
                  <div class="row gap8 items-center">
                    ${icon('shield', 'sm')}
                    <strong>${esc(tr('Quyền tự quản dữ liệu cá nhân (GDPR / Luật 91/2025)', 'Personal Data Self-Service (GDPR / Law 91/2025)'))}</strong>
                  </div>
                  <span class="badge st-blue">${esc(tr('Điều 15 & Xóa lịch sử AI', 'Art. 15 & AI Erasure'))}</span>
                </div>
                <p class="small muted m0">${esc(tr('Tải bản sao JSON dữ liệu tài khoản, phiếu HR có tên, phiên chat HR và hồ sơ AI của bạn, hoặc xóa sạch lịch sử trò chuyện Crema và ghi nhớ AI cá nhân.', 'Download a JSON copy of your account, named HR cases, live HR sessions, and AI profile, or erase your Crema chat history and AI memories.'))}</p>
                <div class="row gap12 wrap">
                  <button type="button" id="gdpr-export-btn" class="btn ghost" data-action="gdpr-export">${icon('download', 'sm')}<span>${esc(tr('Tải bản sao dữ liệu của tôi (JSON)', 'Export my data (JSON)'))}</span></button>
                  <button type="button" id="gdpr-delete-crema-btn" class="btn ghost danger" data-action="gdpr-delete-crema">${icon('trash', 'sm')}<span>${esc(tr('Xóa lịch sử Crema & hồ sơ AI', 'Delete my Crema history'))}</span></button>
                </div>
                ${state.gdprFeedback ? `<div id="gdpr-selfservice-status" class="notice" role="status">${icon('checkCircle', 'sm')}<span>${esc(state.gdprFeedback)}</span></div>` : '<div id="gdpr-selfservice-status" hidden></div>'}
              </section>
            </div>
          `;
        }

        case 'account-set': {
          if (!u) return `<p class="muted">${esc(tr('Vui lòng đăng nhập để xem thông tin tài khoản.', 'Please sign in to view account details.'))}</p>`;
          return `
            <div class="settings-group">
              ${isMob ? '' : `
                <div class="settings-group-title">${icon('user','sm')}<span>${tr('Tài khoản và bảo mật', 'Account & Security')}</span></div>
                <p class="settings-group-desc">${tr('Thông tin định danh và quản lý phiên làm việc hiện tại.', 'Identity profile and active session controls.')}</p>
              `}

              <section class="settings-subsection">
                <div class="setting-label">${tr('Chế độ hiển thị', 'Appearance')}</div>
                <div class="mode-segmented">
                  <button type="button" class="mode-tab ${Settings.get('theme')==='light'?'active':''}" data-action="set-pref" data-key="theme" data-val="light">${tr('Sáng', 'Light')}</button>
                  <button type="button" class="mode-tab ${Settings.get('theme')==='dark'?'active':''}" data-action="set-pref" data-key="theme" data-val="dark">${tr('Tối', 'Dark')}</button>
                  <button type="button" class="mode-tab ${Settings.get('theme')==='system'?'active':''}" data-action="set-pref" data-key="theme" data-val="system">${tr('Hệ thống', 'System')}</button>
                </div>
              </section>

              <section class="settings-subsection">
                <div class="setting-label">${tr('Ngôn ngữ', 'Language')}</div>
                <div class="mode-segmented">
                  <button type="button" class="mode-tab ${Settings.get('lang')!=='en'?'active':''}" data-action="set-pref" data-key="lang" data-val="vi">Tiếng Việt</button>
                  <button type="button" class="mode-tab ${Settings.get('lang')==='en'?'active':''}" data-action="set-pref" data-key="lang" data-val="en">English</button>
                </div>
              </section>

              <dl class="detail-facts mb24">
                <dt>${tr('Họ và tên', 'Full name')}</dt><dd><strong>${esc(tx(u.name))}</strong></dd>
                <dt>${tr('Mã nhân viên', 'Employee ID')}</dt><dd class="num">${esc(u.id)}</dd>
                <dt>${tr('Chức danh', 'Role title')}</dt><dd>${esc(generalRoleTitle(u))}</dd>
                ${isMob ? '' : `<dt>${tr('Phân quyền', 'Access role')}</dt><dd><span class="badge st-blue">${esc(u.role)}</span></dd>`}
                <dt>${tr('Phiên đăng nhập', 'Session date')}</dt><dd class="small muted">${dateLabel(ENV.businessDate)}</dd>
              </dl>

              <div class="row gap12 wrap">
                <button type="button" class="btn primary" data-action="change-password">${icon('lock','sm')}<span>${tr('Đổi mật khẩu', 'Change password')}</span></button>
                <button type="button" class="btn ghost danger" data-action="logout">${icon('door','sm')}<span>${tr('Đăng xuất tài khoản', 'Sign out')}</span></button>
              </div>

              ${typeof canAccessItConsole === 'function' && canAccessItConsole(u) ? `
                <section class="settings-itc-card" id="settings-it-console-card">
                  <div class="settings-itc-card-head">
                    <div class="row gap8 items-center">
                      ${icon(hasRole(u, 'SUPER_ADMIN') ? 'tools' : 'shield', 'sm')}
                      <strong>${esc(hasRole(u, 'SUPER_ADMIN') ? tr('Bảng điều khiển Quản trị IT & DevOps', 'IT Admin & DevOps Console') : tr('Kiểm toán Bảo mật & Phê duyệt Dual-Control', 'Security Audit & Dual-Control Console'))}</strong>
                    </div>
                    <span class="badge st-violet">${esc(u.role)}</span>
                  </div>
                  <p class="small muted m0">${esc(hasRole(u, 'SUPER_ADMIN') ? tr('Quản lý tài khoản (1 người = 1 email), cấu hình nhà cung cấp AI, cờ tính năng, bảo mật EU/VN và sao lưu JSON.', 'Manage accounts (1-to-1 unique emails), AI providers, feature flags, EU/VN security, and JSON backups.') : tr('Xem hàng chờ phê duyệt Dual-Control, xử lý yêu cầu nhạy cảm và xuất nhật ký kiểm toán bảo mật.', 'Review Dual-Control approvals, decide sensitive requests, and export security audit logs.'))}</p>
                  <div class="row gap12 wrap">
                    <button type="button" id="settings-open-it-console" class="btn primary" data-action="open-it-console">${icon(hasRole(u, 'SUPER_ADMIN') ? 'tools' : 'shield', 'sm')}<span>${esc(hasRole(u, 'SUPER_ADMIN') ? tr('Mở Bảng điều khiển IT', 'Open IT Console') : tr('Mở Kiểm toán & Dual-Control', 'Open Audit & Dual-Control'))}</span></button>
                  </div>
                </section>
              ` : ''}
            </div>
          `;
        }


        case 'rbac': {
          if (!u) return `<p class="muted">${esc(tr('Vui lòng đăng nhập để xem ma trận phân quyền.', 'Please sign in to inspect role permissions.'))}</p>`;
          const roleRows = isEn() ? [
            { role: 'EMPLOYEE_FACTORY', label: 'Plant Engineer', tickets: 'Create & view own cases', anon: 'Submit & track via #HR-XXXX', news: 'Read published news', recruit: 'Apply & refer', crema: 'Q&A & view Library', social: 'Send cards & wishes' },
            { role: 'HR_HANDLER', label: 'HR Specialist', tickets: 'Process, triage & route', anon: 'Strictly isolated', news: 'Draft (await approval)', recruit: 'Manage all applications', crema: 'Upload docs & FAQ Backlog', social: 'Send cards & wishes' },
            { role: 'HR_MANAGER', label: 'HR Manager', tickets: 'Full access & SLA Reports', anon: 'Handle & confidential audit', news: 'Draft + Approve HR/All news', recruit: 'Manage & post openings', crema: 'Upload docs & FAQ Backlog', social: 'Moderate Recognition Wall' },
            { role: 'GENERAL_DIRECTOR', label: 'General Director', tickets: 'Oversight & SLA Reports', anon: 'Oversight & handle reports', news: 'Approve all + Sign urgent', recruit: 'View overview & stats', crema: 'Upload docs & FAQ Backlog', social: 'Moderate & Reports' },
            { role: 'DEPT_MANAGER', label: 'Dept Manager (Prod / HSE / Eng / QA)', tickets: 'View & receive routed dept cases', anon: 'Strictly isolated', news: 'Draft + Approve dept news', recruit: 'View referred candidates', crema: 'Q&A & view Library', social: 'Moderate & Dept reports' },
            { role: 'DIGITAL_ADMIN', label: 'Digital Admin (Comms)', tickets: 'Create & view own cases', anon: 'Submit & track via #HR-XXXX', news: 'Draft only (no self-approval)', recruit: 'Apply & refer', crema: 'Q&A & view Library', social: 'Send cards & wishes' },
            { role: 'SUPER_ADMIN', label: 'IT System Administrator', tickets: 'Create & view own cases', anon: 'Strictly isolated', news: 'Read published news', recruit: 'Apply & refer', crema: 'Q&A & view Library', social: 'Provision accounts & Reset flags' }
          ] : [
            { role: 'EMPLOYEE_FACTORY', label: 'Kỹ sư nhà máy', tickets: 'Tạo & xem phiếu của mình', anon: 'Chỉ gửi & tra mã #HR-XXXX', news: 'Xem tin đã xuất bản', recruit: 'Ứng tuyển & giới thiệu', crema: 'Hỏi đáp & xem Thư viện', social: 'Gửi thiệp & chúc sinh nhật' },
            { role: 'HR_HANDLER', label: 'Chuyên viên HR', tickets: 'Thụ lý, phân loại & điều phối', anon: 'Bị chặn cô lập hoàn toàn', news: 'Soạn thảo (chờ duyệt)', recruit: 'Quản lý toàn bộ hồ sơ', crema: 'Nạp tài liệu & FAQ Backlog', social: 'Gửi thiệp & chúc sinh nhật' },
            { role: 'HR_MANAGER', label: 'Trưởng phòng HR', tickets: 'Toàn quyền & Báo cáo SLA', anon: 'Thụ lý & Báo cáo bảo mật', news: 'Soạn + Duyệt tin HR / Toàn NM', recruit: 'Quản lý & mở vị trí tuyển', crema: 'Nạp tài liệu & FAQ Backlog', social: 'Kiểm duyệt Tường tri ân' },
            { role: 'GENERAL_DIRECTOR', label: 'Tổng Giám đốc', tickets: 'Giám sát & Báo cáo SLA/Cấp 3', anon: 'Giám sát & xử lý bảo mật', news: 'Duyệt mọi tin + Ký tin Khẩn', recruit: 'Xem tổng quan & thống kê', crema: 'Nạp tài liệu & FAQ Backlog', social: 'Kiểm duyệt & Báo cáo' },
            { role: 'DEPT_MANAGER', label: 'Trưởng bộ phận (SX / HSE / KT / QA)', tickets: 'Xem & nhận phiếu điều phối phòng', anon: 'Bị chặn cô lập hoàn toàn', news: 'Soạn + Duyệt tin chuyên môn', recruit: 'Xem hồ sơ đã giới thiệu', crema: 'Hỏi đáp & xem Thư viện', social: 'Kiểm duyệt & Báo cáo bộ phận' },
            { role: 'DIGITAL_ADMIN', label: 'Digital Admin (Truyền thông)', tickets: 'Tạo & xem phiếu của mình', anon: 'Chỉ gửi & tra mã #HR-XXXX', news: 'Soạn thảo (không tự duyệt)', recruit: 'Ứng tuyển & giới thiệu', crema: 'Hỏi đáp & xem Thư viện', social: 'Gửi thiệp & chúc sinh nhật' },
            { role: 'SUPER_ADMIN', label: 'Quản trị hệ thống IT', tickets: 'Tạo & xem phiếu của mình', anon: 'Bị chặn cô lập bảo mật', news: 'Xem tin đã xuất bản', recruit: 'Ứng tuyển & giới thiệu', crema: 'Hỏi đáp & xem Thư viện', social: 'Cấp tài khoản & Reset cờ MK' }
          ];
          const badgeTone = (txt) => {
            if (txt.includes('chặn cô lập') || txt.includes('blocked')) return 'st-red';
            if (txt.includes('Toàn quyền') || txt.includes('Duyệt') || txt.includes('Kiểm duyệt') || txt.includes('Nạp tài liệu') || txt.includes('Giám sát') || txt.includes('Full access') || txt.includes('Approve') || txt.includes('Moderate') || txt.includes('Upload') || txt.includes('Oversight')) return 'st-green';
            if (txt.includes('Thụ lý') || txt.includes('Soạn') || txt.includes('điều phối') || txt.includes('Quản lý') || txt.includes('Process') || txt.includes('Draft') || txt.includes('routed') || txt.includes('Manage')) return 'st-blue';
            return 'neutral';
          };
          return `
            <div class="settings-group">
              <div class="settings-group-title">${icon('shield','sm')}<span>${tr('Ma trận Phân quyền Vai trò (RBAC)', 'Role-Based Access Control (RBAC) Matrix')}</span></div>
              <p class="settings-group-desc">${tr('Vai trò hiện tại của bạn:', 'Your active role:')} <span class="badge st-blue">${esc(u.role)}</span> · ${esc(generalRoleTitle(u))}</p>

              <div class="notice mb20" style="background:var(--st-red-bg);border-color:var(--st-red-bd);color:var(--st-red-fg)">
                <strong>${tr('Cô lập bảo mật cấp cao:', 'Strict Whistleblower Isolation:')}</strong> ${tr('Phiếu sự vụ ẩn danh & tố cáo đạo đức được cô lập hoàn toàn khỏi Chuyên viên HR (HR Handler), Trưởng bộ phận và Quản trị IT. Chỉ Trưởng phòng HR và Tổng Giám đốc được quyền giải mã tiếp nhận và xử lý.', 'Anonymous cases & ethics reports are strictly isolated from HR Specialists, Department Managers, and IT Admins. Only the HR Manager and General Director can access and handle them.')}
              </div>

              <div class="rbac-role-list stack gap12">
                ${roleRows.map(r => {
                  const isCur = r.role.split(' / ').includes(u.role);
                  const modules = [
                    { name: tr('Phiếu HR định danh','Named HR Cases'), val: r.tickets },
                    { name: tr('Phiếu Ẩn danh','Anonymous Cases'), val: r.anon },
                    { name: tr('Bản tin & Quy chế','News & Policies'), val: r.news },
                    { name: tr('Tuyển dụng nội bộ','Internal Recruitment'), val: r.recruit },
                    { name: tr('Crema AI & Tri thức','Crema AI & Knowledge'), val: r.crema },
                    { name: tr('Gắn kết & Thiệp','Recognition & Cards'), val: r.social }
                  ];
                  return `
                    <article class="rbac-role-card ${isCur ? 'is-current-role' : ''}">
                      <div class="between wrap gap8 items-center mb10">
                        <div>
                          <strong style="font-size:14.5px;color:var(--ink)">${esc(r.label)}</strong>
                          <div class="caption muted num">${esc(r.role)}</div>
                        </div>
                        ${isCur ? `<span class="badge st-amber">${tr('Vai trò hiện tại (Bạn)','Current role (You)')}</span>` : ''}
                      </div>
                      <div class="rbac-perm-grid">
                        ${modules.map(m => `
                          <div class="rbac-perm-cell">
                            <span class="rbac-perm-module">${esc(m.name)}</span>
                            <span class="badge ${badgeTone(m.val)}">${esc(m.val)}</span>
                          </div>
                        `).join('')}
                      </div>
                    </article>
                  `;
                }).join('')}
              </div>
            </div>
          `;
        }

        case 'demo-data': {
          return `
            <div class="settings-group">
              <div class="settings-group-title">${icon('database','sm')}<span>${tr('Dữ liệu trên máy','Local Storage Data')}</span></div>
              <p class="settings-group-desc">${tr('Quản lý bộ nhớ đệm và phiên bản dữ liệu hệ thống.','Manage browser cache and demo dataset schema version.')}</p>

              <dl class="detail-facts mb24">
                <dt>${tr('Phiên bản dữ liệu (Schema)','Schema version')}</dt><dd class="num">v${ENV.version}</dd>
                <dt>${tr('Ngày nghiệp vụ hệ thống','Business date')}</dt><dd class="num">${ENV.businessDate}</dd>
                <dt>${tr('Ước tính dung lượng lưu trữ','Estimated storage size')}</dt><dd class="num">${(JSON.stringify(db||{}).length / 1024).toFixed(1)} KB / 5 MB</dd>
              </dl>

              <div class="row gap12 wrap">
                <button type="button" class="btn ghost" data-action="clear-drafts">${icon('close','sm')}<span>${tr('Xóa bản nháp phiếu sự vụ','Clear saved case drafts')}</span></button>
                <button type="button" class="btn danger" data-action="reset-demo-data">${icon('alert','sm')}<span>${tr('Khôi phục dữ liệu mặc định','Reset default demo data')}</span></button>
              </div>
            </div>
          `;
        }

        case 'admin': {
          if (!hasRole(u, 'SUPER_ADMIN')) return `<p class="muted">${esc(S.common.denied)}</p>`;
          const accounts = state.serverState?.users || db.people;
          const needsChange = accounts.filter(p => p.mustChange);
          return `
            <div class="settings-group">
              <div class="settings-group-title">${icon('tools','sm')}<span>${tr('Quản trị Hệ thống (Super Admin)','System Administration (Super Admin)')}</span></div>
              <p class="settings-group-desc">${tr('Cấp tài khoản và quản lý quyền truy cập.','Provision accounts and manage access.')}</p>

              <div class="row gap12 wrap mb20">
                <button type="button" class="btn primary" data-action="open-it-console">${icon('tools','sm')}<span>${esc(tr('Mở Bảng điều khiển IT (5 phân mục)', 'Open IT Admin Console (5 tabs)'))}</span></button>
                <button type="button" class="btn ghost" data-action="provision">${icon('plus','sm')}<span>${tr('Cấp tài khoản mới','Provision new account')}</span></button>
              </div>

              <div class="section-heading mt24">
                <h4>${tr('Tài khoản cần đổi mật khẩu','Accounts requiring password update')} (${needsChange.length})</h4>
              </div>
              <div class="table-wrap">
                <table class="data-table senior-table">
                  <thead><tr><th>${tr('Họ tên','Full name')}</th><th>${tr('Mã NV','Emp ID')}</th><th>${tr('Vai trò','Role')}</th><th>${tr('Phòng ban','Department')}</th></tr></thead>
                  <tbody>
                    ${needsChange.map(p => `<tr><td data-label="${tr('Họ tên','Full name')}"><strong>${esc(tx(p.name))}</strong></td><td data-label="${tr('Mã NV','Emp ID')}" class="num">${esc(p.id)}</td><td data-label="${tr('Vai trò','Role')}">${esc(p.role)}</td><td data-label="${tr('Phòng ban','Department')}">${esc(tx(p.department))}</td></tr>`).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          `;
        }

        case 'about': {
          return `
            <div class="settings-group">
              <div class="settings-group-title">${icon('info','sm')}<span>${tr('Thông tin hệ thống','System Information')}</span></div>
              <p class="settings-group-desc">${tr('Cổng thông tin nội bộ iLD Together — Công ty TNHH iLD Coffee Việt Nam.','iLD Together Internal Employee Portal — iLD Coffee Vietnam Ltd.')}</p>

              <div class="stack gap12 mb20">
                <p><strong>${tr('Đơn vị vận hành:','Operating unit:')}</strong> ${tr('Nhà máy Chế biến Cà phê Hòa tan iLD Coffee Việt Nam · KCN Quốc tế Protrade, An Tây, Bến Cát, Bình Dương.','iLD Coffee Vietnam Freeze-Dried Coffee Plant · Protrade International IP, An Tay, Ben Cat, Binh Duong.')}</p>
                <p><strong>${tr('Phiên bản hệ thống:','Version:')}</strong> 1.0</p>
              </div>

              <div class="row gap12 wrap">
                <button type="button" class="btn ghost" data-action="privacy">${icon('shield','sm')}<span>${tr('Chính sách quyền riêng tư','Privacy Policy')}</span></button>
                <button type="button" class="btn ghost" data-action="forgot">${icon('phone','sm')}<span>${tr('Liên hệ IT Helpdesk','Contact IT Helpdesk')}</span></button>
              </div>
            </div>
          `;
        }

        default: return `<p>${esc(tr('Mục cài đặt không tồn tại.','Settings section not found.'))}</p>`;
      }
    };

    if (isMob) {
      return `
        <div class="m-page${settingsDesignClass}">
          ${mSubpageHeader({ title: currentTabObj.label, fallback: 'more' })}
          <div class="m-sub-body">
            ${renderGroupContent(currentTabObj.id)}
          </div>
        </div>
      `;
    }
    return `
      <div class="subpage-container${settingsDesignClass}">
        ${backRow(tr('Cài đặt hệ thống', 'System Settings'), 'home')}
        <div class="settings-layout">
          <nav class="settings-nav" aria-label="${esc(tr('Nhóm cài đặt', 'Settings categories'))}">
            ${navItems.filter(n => !isGuest || n.guest).map(n => `
              <button type="button" class="settings-nav-item ${tab===n.id?'active':''}" data-action="switch-settings-tab" data-tab="${n.id}">
                ${icon(n.icon,'sm')}<span>${n.label}</span>
              </button>
            `).join('')}
            ${u && typeof canAccessItConsole === 'function' && canAccessItConsole(u) ? `
              <button type="button" class="settings-nav-item" data-action="open-it-console">
                ${icon(hasRole(u, 'SUPER_ADMIN') ? 'tools' : 'shield','sm')}<span>${esc(hasRole(u, 'SUPER_ADMIN') ? tr('Quản trị IT & DevOps','IT & DevOps Console') : tr('Kiểm toán & Dual-Control','Audit & Dual-Control'))}</span>
              </button>
            ` : ''}
          </nav>
          <div class="settings-content">
            ${renderGroupContent(currentTabObj.id)}
          </div>
        </div>
      </div>
    `;
  }


  /* === PRIVACY PAGE === */
  function renderPrivacyPage() {
    if (typeof isMobileShell === 'function' && isMobileShell()) {
      return `
        <div class="m-page">
          ${mSubpageHeader({ title: S.help.privacyTitle, fallback: 'more' })}
          <div class="m-sub-body"><div class="panel panel-pad stack gap14"><p>${S.help.privacyBody}</p><div class="notice"><strong>${tr('Bảo vệ ẩn danh:','Whistleblower protection:')}</strong> ${S.help.privacyAnon}</div><p class="m0">${S.help.privacyKiosk}</p></div></div>
        </div>
      `;
    }
    return `
      <div class="subpage-container">
        ${backRow(S.help.privacyTitle, 'home')}
        <div class="panel panel-pad stack gap16">
          <p>${S.help.privacyBody}</p>
          <div class="notice">
            <strong>${tr('Bảo vệ ẩn danh tuyệt đối:','Strict anonymity safeguard:')}</strong> ${S.help.privacyAnon}
          </div>
          <p>${S.help.privacyKiosk}</p>
        </div>
      </div>
    `;
  }

  /* === FORGOT PASSWORD / IT HELPDESK === */
  function renderForgotPage() {
    if (typeof isMobileShell === 'function' && isMobileShell()) {
      return `
        <div class="m-page">
          ${mSubpageHeader({ title: S.login.forgotTitle, fallback: 'home' })}
          <div class="m-sub-body"><div class="panel panel-pad stack gap14"><p>${S.login.forgotBody}</p><div class="notice"><strong>${tr('IT & An ninh Thông tin:','IT & InfoSec Office:')}</strong> ${tr('Tòa nhà văn phòng iLD Coffee Việt Nam, KCN VSIP II-A, Bình Dương.','iLD Coffee Vietnam Office Building, VSIP II-A IP, Binh Duong.')}</div></div></div>
        </div>
      `;
    }
    return `
      <div class="subpage-container">
        ${backRow(S.login.forgotTitle, 'home')}
        <div class="panel panel-pad stack gap16">
          <p>${S.login.forgotBody}</p>
          <div class="notice">
            <strong>${tr('Bộ phận IT & An ninh Thông tin:','IT & InfoSec Department:')}</strong> ${tr('Tòa nhà văn phòng iLD Coffee Việt Nam, Đường số 6, KCN VSIP II-A, Bình Dương.','iLD Coffee Vietnam Office Building, Road 6, VSIP II-A IP, Binh Duong.')}
          </div>
        </div>
      </div>
    `;
  }

  /* === ACCOUNT PAGE === */
  function renderAccountPage() {
    const u = currentUser();
    if (!u) { go('home'); return ''; }
    if (typeof isMobileShell === 'function' && isMobileShell()) {
      return `
        <div class="m-page">
          ${mSubpageHeader({ title: S.common.account, fallback: 'more' })}
          <div class="m-sub-body stack gap14">
            <div class="panel panel-pad row gap14 items-center">
              ${avatar(u.id, 'lg')}
              <div>
                <strong style="font-size:17px;display:block">${esc(tx(u.name))}</strong>
                <span class="small muted">${esc(generalRoleTitle(u))}</span>
              </div>
            </div>
            <dl class="m-kv-list" style="border-radius:12px;border:1px solid var(--line)">
              <div class="m-kv-row"><dt>${tr('Mã nhân viên','Employee ID')}</dt><dd class="num">${esc(u.id)}</dd></div>
              <div class="m-kv-row"><dt>${tr('Tài khoản','Username')}</dt><dd class="num">${esc(u.username)}</dd></div>
              <div class="m-kv-row"><dt>${tr('Ngày sinh','Birthday')}</dt><dd><span class="badge ${u.birthdayVisibility==='secret'?'st-amber':(u.birthdayVisibility==='hidden'?'st-slate':'st-green')}">${u.birthdayVisibility==='secret'?tr('Bí mật','Secret'):(u.birthdayVisibility==='hidden'?tr('Ẩn hoàn toàn','Hidden'):tr('Công khai','Public'))}</span></dd></div>
              <div class="m-kv-row"><dt>${tr('Mật khẩu','Password')}</dt><dd>${u.mustChange?`<span class="badge st-red">${tr('Cần đổi MK','Reset due')}</span>`:`<span class="badge st-green">${tr('An toàn','Secured')}</span>`}</dd></div>
            </dl>
            <div class="stack gap10">
              <button type="button" class="btn primary" data-action="change-password">${icon('lock','sm')} ${S.login.change}</button>
              <button type="button" class="btn ghost" data-action="settings" data-tab="privacy-set">${icon('settings','sm')} ${tr('Cài đặt quyền riêng tư','Privacy settings')}</button>
              <button type="button" class="btn ghost danger" data-action="logout">${icon('door','sm')} ${S.common.logout}</button>
            </div>
          </div>
        </div>
      `;
    }
    return `
      <div class="subpage-container">
        ${backRow(S.common.account, 'home')}
        <div class="panel panel-pad">
          <div class="row gap24 wrap mb24">
            ${avatar(u.id, 'lg')}
            <div>
              <h2 style="margin:0 0 6px 0">${esc(tx(u.name))}</h2>
              <p class="small muted">${esc(generalRoleTitle(u))}</p>
              <div class="mt8"><span class="badge st-blue">${esc(u.role)}</span></div>
            </div>
          </div>
          <dl class="detail-facts mb24">
            <dt>${tr('Mã nhân viên','Employee ID')}</dt><dd class="num">${esc(u.id)}</dd>
            <dt>${tr('Tên tài khoản','Username')}</dt><dd class="num">${esc(u.username)}</dd>
            <dt>${tr('Chế độ ngày sinh','Birthday visibility')}</dt><dd><span class="badge ${u.birthdayVisibility==='secret'?'st-amber':(u.birthdayVisibility==='hidden'?'st-slate':'st-green')}">${u.birthdayVisibility==='secret'?tr('Bí mật','Secret'):(u.birthdayVisibility==='hidden'?tr('Ẩn hoàn toàn','Hidden'):tr('Công khai','Public'))}</span></dd>
            <dt>${tr('Mật khẩu','Password')}</dt><dd>${u.mustChange?`<span class="badge st-red">${tr('Cần IT cấp mật khẩu','IT must provision a password')}</span>`:`<span class="badge st-green">${tr('Đã cập nhật an toàn','Updated securely')}</span>`}</dd>
          </dl>
          <div class="row gap12 wrap">
            <button type="button" class="btn primary" data-action="change-password">${icon('lock','sm')}<span>${S.login.change}</span></button>
            <button type="button" class="btn ghost" data-action="settings" data-tab="privacy-set">${icon('settings','sm')}<span>${tr('Cài đặt quyền riêng tư','Privacy settings')}</span></button>
            <button type="button" class="btn ghost" data-action="settings" data-tab="rbac">${icon('shield','sm')}<span>${tr('Ma trận phân quyền RBAC','RBAC Matrix')}</span></button>
            <button type="button" class="btn ghost danger" data-action="logout">${icon('door','sm')}<span>${S.common.logout}</span></button>
          </div>
        </div>
      </div>
    `;
  }

  /* === PASSWORD CHANGE PAGE === */
  function renderPasswordPage() {
    const u = currentUser();
    if (!u) { go('home'); return ''; }
    if (isPortalStaticDemo() || portalDemoAuth) {
      return heading(S.login.change) + empty(tr('Bản demo không dùng mật khẩu cá nhân.', 'Demo mode uses no personal password.'));
    }
    return `
      <div class="subpage-container">
        ${backRow(S.login.change, 'account')}
        <div class="panel panel-pad" style="max-width:560px;margin:0 auto">
          <h2>${S.login.change}</h2>
          <p class="small muted mt8 mb20">${esc(tr('Mật khẩu mới cần ít nhất 15 ký tự.', 'Use at least 15 characters.'))}</p>
          <form id="password-form" novalidate>
            <div class="stack gap16">
              <div class="field">
                <label for="current-password">${esc(tr('Mật khẩu hiện tại', 'Current password'))}</label>
                <input id="current-password" name="currentPassword" type="password" autocomplete="current-password" required>
              </div>
              <div class="field">
                <label for="new-password">${S.login.newPassword}</label>
                <input id="new-password" name="password" type="password" minlength="15" autocomplete="new-password" required>
              </div>
              <div class="field">
                <label for="repeat-password">${S.login.repeatPassword}</label>
                <input id="repeat-password" name="repeat" type="password" minlength="15" autocomplete="new-password" required>
              </div>
            </div>
            <div class="row gap12 mt24" style="justify-content:flex-end">
              <button type="button" class="btn ghost" data-action="go-back" data-fallback="account">${S.common.cancel}</button>
              <button type="submit" class="btn primary">${S.login.change}${icon('arrow','sm')}</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  /* === MORE PAGE (MOBILE) === */
  function renderMorePage() {
    const u = currentUser();
    if (typeof isMobileShell === 'function' && isMobileShell()) {
      return `
        <div class="m-page">
          <section class="mobile-more" aria-labelledby="mobile-more-title">
            <header class="mobile-profile-hero" id="mobile-more-title" ${u ? 'data-action="account"' : ''}>
              <img class="mobile-profile-cover" src="ild.png" alt="" onerror="this.onerror=null;this.src='04_Assets/images/ild.png';">
              <div class="mobile-profile-shade"></div>
              ${u ? `
                ${avatar(u.id, 'lg')}
                <div class="m-more-identity">
                  <strong class="mobile-profile-name">${esc(tx(u.name))}</strong>
                  <span class="m-more-role">${esc(generalRoleTitle(u))} · ${esc(u.id)}</span>
                </div>
              ` : `<strong class="mobile-profile-name">${S.mobile.more}</strong>`}
            </header>
            <div class="mobile-more-group">
              ${btn(S.nav.birthday, 'navigate', 'cake', 'mobile-more-action', 'data-route="birthday"')}
              ${btn(S.nav.recognition, 'navigate', 'heart', 'mobile-more-action', 'data-route="recognition"')}
              ${btn(S.nav.recruitment, 'navigate', 'users', 'mobile-more-action', 'data-route="recruitment"')}
              ${btn(tr('Thư viện quy chế','Policy Library'), 'navigate', 'file', 'mobile-more-action', 'data-route="library"')}
            </div>
            <div class="mobile-more-group">
              ${btn(tr('Tài khoản và bảo mật','Account & Security'), 'settings', 'user', 'mobile-more-action', 'data-tab="account-set"')}
              ${btn(tr('Quyền riêng tư','Privacy'), 'settings', 'lock', 'mobile-more-action', 'data-tab="privacy-set"')}
              ${btn(tr('Thông báo','Sound & Notifications'), 'settings', 'bell', 'mobile-more-action', 'data-tab="sound"')}
            </div>
            <div class="mobile-more-group">
              ${u && typeof canAccessItConsole === 'function' && canAccessItConsole(u) ? btn(hasRole(u, 'SUPER_ADMIN') ? tr('Quản trị IT & DevOps','IT & DevOps Console') : tr('Kiểm toán & Dual-Control','Audit & Dual-Control'), 'open-it-console', hasRole(u, 'SUPER_ADMIN') ? 'tools' : 'shield', 'mobile-more-action') : ''}
              ${btn(tr('Phân quyền','RBAC Permissions'), 'settings', 'shield', 'mobile-more-action', 'data-tab="rbac"')}
              ${btn(tr('Dữ liệu trên máy','Local Data'), 'settings', 'database', 'mobile-more-action', 'data-tab="demo-data"')}
              ${btn(tr('Thông tin về hệ thống','System Information'), 'settings', 'info', 'mobile-more-action', 'data-tab="about"')}
            </div>
            <div class="mobile-more-group">
              <div class="panel panel-pad stack gap6" style="margin:8px 12px">
                <strong style="font-size:14px">${esc(S.company.title)}</strong>
                <div class="small"><strong>${esc(S.company.name)}</strong></div>
                <div class="caption muted">${esc(S.company.address)}</div>
                <div class="caption muted">${esc(S.company.scale)}</div>
                <div class="caption">HR: <span class="num">${esc(S.company.hrPhone)}</span> · ${esc(S.company.hrEmail)}</div>
                <div class="caption muted">${esc(S.company.hrHours)}</div>
              </div>
            </div>
            <div class="mobile-more-group mobile-more-logout">
              ${btn(S.common.logout, 'logout', 'door', 'mobile-more-action')}
            </div>
          </section>
        </div>
      `;
    }
    return `
      <div class="subpage-container">
        <section class="mobile-more" aria-labelledby="mobile-more-title">
          <header class="mobile-profile-hero" id="mobile-more-title" ${u ? 'data-action="account"' : ''}>
            <img class="mobile-profile-cover" src="ild.png" alt="" onerror="this.onerror=null;this.src='04_Assets/images/ild.png';">
            <div class="mobile-profile-shade"></div>
            ${u ? `${avatar(u.id,'lg')}<strong class="mobile-profile-name">${esc(tx(u.name))}</strong>` : `<strong class="mobile-profile-name">${S.mobile.more}</strong>`}
          </header>
          <div class="mobile-more-group">
            ${btn(S.nav.birthday, 'navigate', 'cake', 'mobile-more-action', 'data-route="birthday"')}
            ${btn(S.nav.recognition, 'navigate', 'heart', 'mobile-more-action', 'data-route="recognition"')}
            ${btn(S.nav.recruitment, 'navigate', 'users', 'mobile-more-action', 'data-route="recruitment"')}
            ${btn(tr('Thư viện quy chế','Policy Library'), 'navigate', 'file', 'mobile-more-action', 'data-route="library"')}
          </div>
          <div class="mobile-more-group">
            ${btn(tr('Tài khoản và bảo mật','Account & Security'), 'settings', 'user', 'mobile-more-action', 'data-tab="account-set"')}
            ${btn(tr('Quyền riêng tư','Privacy'), 'settings', 'lock', 'mobile-more-action', 'data-tab="privacy-set"')}
            ${btn(tr('Thông báo','Sound & Notifications'), 'settings', 'bell', 'mobile-more-action', 'data-tab="sound"')}
          </div>
          <div class="mobile-more-group">
            ${btn('RBAC', 'settings', 'shield', 'mobile-more-action', 'data-tab="rbac"')}
            ${btn(tr('Dữ liệu trên máy','Local Data'), 'settings', 'database', 'mobile-more-action', 'data-tab="demo-data"')}
            ${btn(tr('Thông tin về hệ thống','System Information'), 'settings', 'info', 'mobile-more-action', 'data-tab="about"')}
          </div>
          <div class="mobile-more-group mobile-more-logout">
            ${btn(S.common.logout, 'logout', 'door', 'mobile-more-action')}
          </div>
        </section>
        <div class="desktop-more">
        ${backRow(tr('Khám phá & Tiện ích','Utilities & Modules'), 'home')}
        ${u ? `
          <div class="panel panel-pad mb20 row gap16 items-center" style="cursor:pointer" data-action="account">
            ${avatar(u.id,'lg')}
            <div class="grow">
              <h3 style="margin:0 0 4px 0">${esc(tx(u.name))}</h3>
              <p class="small muted">${esc(generalRoleTitle(u))}</p>
            </div>
          </div>
        ` : ''}
        <div class="doc-library-grid">
          <div class="doc-card" data-action="navigate" data-route="recruitment">
            <div class="row between items-center"><span class="badge st-violet">${icon('users','sm')} ${S.nav.recruitment}</span></div>
            <h4 class="doc-card-title">${tr('Cơ hội việc làm & Giới thiệu','Careers & Candidate Pool')}</h4>
            <p class="small muted">${tr('Xem các vị trí đang tuyển dụng, tự ứng tuyển hoặc giới thiệu ứng viên.','Browse open roles, apply internally, or submit candidates to the pool.')}</p>
          </div>
          <div class="doc-card" data-action="navigate" data-route="birthday">
            <div class="row between items-center"><span class="badge st-amber">${icon('cake','sm')} ${S.nav.birthday}</span></div>
            <h4 class="doc-card-title">${tr('Lịch sinh nhật đồng nghiệp','Colleague Birthdays')}</h4>
            <p class="small muted">${tr('Gửi lời chúc ấm áp và chúc mừng sinh nhật bí mật trong ngày.','Send birthday wishes and celebrate private colleague milestones.')}</p>
          </div>
          <div class="doc-card" data-action="navigate" data-route="recognition">
            <div class="row between items-center"><span class="badge st-green">${icon('award','sm')} ${S.nav.recognition}</span></div>
            <h4 class="doc-card-title">${tr('Tường tri ân & Gửi thiệp cảm ơn','Appreciation Wall & Kudos Cards')}</h4>
            <p class="small muted">${tr('Vinh danh hành vi đóng góp, Kaizen, hỗ trợ an toàn đồng đội.','Recognize safety leadership, Kaizen improvements, and teamwork.')}</p>
          </div>
          <div class="doc-card" data-action="navigate" data-route="library">
            <div class="row between items-center"><span class="badge st-blue">${icon('book','sm')} ${tr('Thư viện','Library')}</span></div>
            <h4 class="doc-card-title">${tr('Thư viện quy chế & chính sách','Policy & HSE Library')}</h4>
            <p class="small muted">${tr('Tra cứu nội quy, an toàn lao động, văn bản quy chuẩn đang hiệu lực.','Look up effective plant policies and occupational safety procedures.')}</p>
          </div>
          <div class="doc-card" data-action="settings">
            <div class="row between items-center"><span class="badge st-slate">${icon('settings','sm')} ${tr('Cài đặt','Settings')}</span></div>
            <h4 class="doc-card-title">${tr('Cài đặt hệ thống','System Settings')}</h4>
            <p class="small muted">${tr('Giao diện, ngôn ngữ, âm thanh, thông báo và dữ liệu.','Theme, language, sound, notifications, and local storage.')}</p>
          </div>
        </div>
        <section class="panel panel-pad mt24 company-hr-card">
          <div class="between wrap gap12 items-start">
            <div class="stack gap4">
              <h3 style="margin:0;font-size:16px">${esc(S.company.title)}</h3>
              <strong>${esc(S.company.name)}</strong>
              <p class="small muted m0">${esc(S.company.address)} · ${esc(S.company.scale)}</p>
              <p class="small m0">${tr('Liên hệ Nhân sự:','HR Contact:')} <strong class="num">${esc(S.company.hrPhone)}</strong> · ${esc(S.company.hrEmail)} (${esc(S.company.hrHours)})</p>
              <p class="caption muted m0">${esc(S.company.note)}</p>
            </div>
            ${btn(tr('Gửi phiếu Nhân sự','Submit HR Case'), 'navigate', 'send', 'ghost', 'data-route="hr"')}
          </div>
        </section>
        </div>
      </div>
    `;
  }

  /* === GDPR SELF-SERVICE ACTIONS (SETTINGS > PRIVACY) === */
  function isSettingsHttpMode() {
    return typeof fetch === 'function' &&
      typeof location !== 'undefined' &&
      (location.protocol === 'http:' || location.protocol === 'https:') &&
      Boolean(ENV?.portalApiBase);
  }

  async function handleGdprExport() {
    const u = currentUser();
    if (!u) return toast(S.common.denied, true);
    const stamp = new Date().toISOString().slice(0, 10);
    const filename = `iLD_GDPR-Data_${u.id}_${stamp}.json`;
    try {
      let data;
      if (isSettingsHttpMode()) {
        const res = await fetch(`${ENV.portalApiBase}/gdpr/export`, {
          method: 'GET',
          credentials: 'same-origin',
          headers: { Accept: 'application/json' }
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          return toast(err?.error || S.common.error, true);
        }
        data = await res.json();
      } else {
        data = {
          exportedAt: new Date().toISOString(),
          legalNotice: 'Bản sao dữ liệu cá nhân (chế độ tĩnh cục bộ) theo GDPR Điều 15 & Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15.',
          account: { id: u.id, username: u.username, email: u.email || '', name: u.name, role: u.role, department: u.department || '' },
          namedTickets: (db?.tickets || []).filter(t => t && !t.anonymous && t.creator === u.id),
          cremaConversations: (db?.cremaConversations || []).filter(c => c && c.owner === u.id)
        };
      }
      if (typeof downloadBlob === 'function') {
        downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' }), filename);
      }
      state.gdprFeedback = tr(`Đã tải bản sao dữ liệu cá nhân (${filename}).`, `Downloaded personal data export (${filename}).`);
      toast(state.gdprFeedback);
      if (state.route === 'settings') renderPage(true);
    } catch {
      toast(S.common.error, true);
    }
  }

  async function handleGdprDeleteCremaHistory() {
    const u = currentUser();
    if (!u) return toast(S.common.denied, true);
    const confirmed = await confirmDialog({
      title: tr('Xóa lịch sử Crema & hồ sơ AI?', 'Delete Crema history & AI profile?'),
      message: tr('Thao tác này sẽ xóa toàn bộ lịch sử trò chuyện Crema, các phiên chat HR của bạn và thiết lập cá nhân hóa AI trên máy chủ. Không thể hoàn tác.', 'This permanently deletes your Crema conversations, personal live HR chat sessions, and AI personalization profile. This cannot be undone.'),
      confirmText: tr('Xóa vĩnh viễn', 'Delete permanently'),
      cancelText: S.common.cancel,
      danger: true
    });
    if (!confirmed) return;

    try {
      let deletedSessions = 0;
      if (isSettingsHttpMode()) {
        await cremaAiProfileState.saveQueue;
        if (currentUser()?.id !== u.id) return;
        const res = await fetch(`${ENV.portalApiBase}/gdpr/crema-history`, {
          method: 'DELETE',
          credentials: 'same-origin',
          headers: { Accept: 'application/json' }
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          return toast(body?.error || S.common.error, true);
        }
        deletedSessions = Number(body?.deletedSessions || 0);
      }
      if (db && Array.isArray(db.cremaConversations)) {
        db.cremaConversations = db.cremaConversations.filter(c => c && c.owner !== u.id);
      }
      if (db && db.aiProfiles && db.aiProfiles[u.id]) {
        delete db.aiProfiles[u.id];
      }
      delete cremaAiProfileState.byUser[u.id];
      cremaAiProfileState.fetchedForUser = null;
      state.cremaActiveConvId = null;
      if (state.serverState) {
        if (Array.isArray(state.serverState.hrLiveSessions)) {
          state.serverState.hrLiveSessions = state.serverState.hrLiveSessions.filter(s => s && s.userId !== u.id);
        }
        state.serverState.aiProfile = null;
      }
      persist();
      if (typeof window.syncPortalServerState === 'function' && isSettingsHttpMode()) {
        await window.syncPortalServerState(true);
      }
      state.gdprFeedback = tr(
        `Đã xóa lịch sử Crema, hồ sơ AI và ${deletedSessions} phiên hỗ trợ HR cá nhân.`,
        `Deleted Crema history, AI profile, and ${deletedSessions} personal HR chat session(s).`
      );
      toast(state.gdprFeedback);
      if (state.route === 'settings') renderPage(true);
    } catch {
      toast(S.common.error, true);
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('click', event => {
      const btnEl = event.target.closest?.('[data-action="gdpr-export"], [data-action="gdpr-delete-crema"]');
      if (!btnEl || btnEl.disabled) return;
      if (btnEl.dataset.action === 'gdpr-export') {
        handleGdprExport();
      } else if (btnEl.dataset.action === 'gdpr-delete-crema') {
        handleGdprDeleteCremaHistory();
      }
    });
  }

  /* === TICKET DETAIL PAGE === */
