(sel) => {
  const vw = innerWidth, vh = innerHeight;
  const visible = (e) => {
    const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false;
    const cs = getComputedStyle(e);
    if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return false;
    return true;
  };
  const desc = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + (e.dataset && e.dataset.action ? '[' + e.dataset.action + ']' : '');
  const out = { vw, vh, route: (document.body.dataset.route || location.hash) };
  const scroller = document.querySelector('#content-scroll');
  out.scroller = scroller ? { scrollHeight: scroller.scrollHeight, clientHeight: scroller.clientHeight, screens: +(scroller.scrollHeight / vh).toFixed(2) } : null;

  let first = null;
  for (const s of sel || []) {
    const els = [...document.querySelectorAll('#page ' + s)].filter(visible);
    if (els.length) { first = els.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0]; out.firstItemSel = s; break; }
  }
  if (first) {
    const r = first.getBoundingClientRect();
    out.firstItemY = Math.round(r.top);
    out.firstItemPct = +(r.top / vh * 100).toFixed(1);
    out.firstItemBottomVisible = r.bottom <= vh;
  } else {
    out.firstItemY = null;
  }

  const fx = [];
  for (const e of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(e);
    const isPinnedShell = e.matches('nav.tabbar, #topnav, .mobile-top-header, .crema-compose, .sticky-bar');
    if (cs.position !== 'fixed' && cs.position !== 'sticky' && !isPinnedShell) continue;
    if (!visible(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh) continue;
    fx.push({ el: desc(e), pos: cs.position, top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width), anchor: r.top < vh / 3 ? 'top' : (r.bottom > vh * 2 / 3 ? 'bottom' : 'mid') });
  }
  out.fixedSticky = fx;
  out.chromeTopPx = Math.max(0, ...fx.filter(f => f.anchor === 'top').map(f => f.top + f.h));
  out.chromeBottomPx = fx.filter(f => f.anchor === 'bottom' && f.w > vw * 0.5).reduce((a, f) => Math.max(a, vh - f.top), 0);
  out.chromeTotalPct = +((out.chromeTopPx + out.chromeBottomPx) / vh * 100).toFixed(1);

  const de = document.documentElement;
  out.docOverflowX = de.scrollWidth > de.clientWidth;
  const offenders = [];
  for (const e of document.querySelectorAll('#app *')) {
    if (!visible(e)) continue; const r = e.getBoundingClientRect();
    if (r.right > vw + 1 || r.left < -1) {
      let p = e.parentElement, scrolled = false;
      while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if ((o === 'auto' || o === 'scroll' || o === 'hidden') && p.getBoundingClientRect().right <= vw + 1) { scrolled = true; break; } p = p.parentElement; }
      if (!scrolled) offenders.push(desc(e) + ' l=' + Math.round(r.left) + ' r=' + Math.round(r.right));
    }
  }
  out.overflowOffenders = offenders.length; out.overflowSample = offenders.slice(0, 6);

  const sels = 'button,a[href],[role=button],[role=tab],input:not([type=hidden]),select,textarea,summary,label[for],tr.clickable,[data-action],[onclick]';
  const taps = [...document.querySelectorAll('#app ' + sels.split(',').join(',#app '))].filter(visible);
  const uniq = [...new Set(taps)].filter(e => !(e.tagName === 'LABEL' && e.querySelector('input')));
  const rects = uniq.map(e => ({ e, r: e.getBoundingClientRect() }));
  const small = rects.filter(x => x.r.width < 44 || x.r.height < 44).map(x => ({ el: desc(x.e), w: Math.round(x.r.width), h: Math.round(x.r.height), y: Math.round(x.r.top) }));
  out.tapTotal = uniq.length; out.tapSmall = small.length; out.tapSmallSample = small.slice(0, 10);
  let tight = 0; const tightS = [];
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i], b = rects[j];
    if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    const dx = Math.max(0, Math.max(a.r.left - b.r.right, b.r.left - a.r.right));
    const dy = Math.max(0, Math.max(a.r.top - b.r.bottom, b.r.top - a.r.bottom));
    const gap = Math.hypot(dx, dy);
    if (gap < 8 && (a.r.height < 64 && b.r.height < 64)) { tight++; if (tightS.length < 6) tightS.push(desc(a.e) + ' <-> ' + desc(b.e) + ' gap=' + gap.toFixed(1)); }
  }
  out.tapTightPairs = tight; out.tapTightSample = tightS;

  const topThirdBtns = rects.filter(x => x.r.top >= 0 && x.r.bottom <= vh / 3 && x.e.matches('button.btn.primary,button.primary,[data-action*="new"],[data-action*="compose"],[data-action*="create"]')).map(x => ({ el: desc(x.e), y: Math.round(x.r.top) }));
  out.primaryInTopThird = topThirdBtns;

  const smallText = []; const tw = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT);
  let n, minFont = 99, cnt11 = 0, textNodes = 0;
  while ((n = tw.nextNode())) {
    if (!n.textContent.trim()) continue; const el = n.parentElement; if (!el || !visible(el)) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize); textNodes++;
    if (fs < 12) { cnt11++; if (smallText.length < 8) smallText.push(desc(el) + ' ' + fs + 'px "' + n.textContent.trim().slice(0, 20) + '"'); }
    minFont = Math.min(minFont, fs);
  }
  out.textNodes = textNodes; out.textLt12 = cnt11; out.textLt12Sample = smallText; out.minFont = minFont;
  const inp = [...document.querySelectorAll('#app input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=range]):not([type=color]),#app select,#app textarea')].filter(visible);
  const inpSmall = inp.filter(e => parseFloat(getComputedStyle(e).fontSize) < 16);
  out.inputs = inp.length; out.inputsLt16 = inpSmall.length; out.inputsLt16Sample = inpSmall.slice(0, 5).map(e => desc(e) + ' ' + getComputedStyle(e).fontSize);
  const chk = [...document.querySelectorAll('#app input[type=checkbox],#app input[type=radio]')].filter(visible);
  out.checkboxes = chk.length; out.checkboxesSmall = chk.filter(e => { const r = e.getBoundingClientRect(); return r.width < 24 || r.height < 24; }).length;

  out.domNodes = document.querySelectorAll('*').length;
  let hidden = 0, hiddenRoots = 0, blurs = 0; const hs = [];
  for (const e of document.querySelectorAll('#app *')) {
    const cs = getComputedStyle(e);
    if (cs.backdropFilter && cs.backdropFilter !== 'none' && visible(e)) blurs++;
    if (cs.display === 'none' && !e.hidden) {
      if (e.parentElement && getComputedStyle(e.parentElement).display !== 'none') { hiddenRoots++; hidden += 1 + e.querySelectorAll('*').length; if (hs.length < 6) hs.push(desc(e)); }
    }
  }
  out.displayNoneRoots = hiddenRoots; out.displayNoneNodes = hidden; out.displayNoneSample = hs; out.backdropFilters = blurs;
  const ids = {}; document.querySelectorAll('[id]').forEach(e => ids[e.id] = (ids[e.id] || 0) + 1);
  out.dupIds = Object.entries(ids).filter(x => x[1] > 1).map(x => x[0]);
  const iconBtn = [...document.querySelectorAll('#app button,#app [role=button],#app a[href]')].filter(visible).filter(e => !e.textContent.trim() && !e.getAttribute('aria-label') && !e.getAttribute('title') && !e.getAttribute('aria-labelledby'));
  out.iconBtnNoLabel = iconBtn.length; out.iconBtnNoLabelSample = iconBtn.slice(0, 6).map(desc);
  const sc = [];
  for (const e of document.querySelectorAll('#app *')) {
    const cs = getComputedStyle(e);
    if ((/(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 2) || (/(auto|scroll)/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 2)) if (visible(e)) sc.push(desc(e) + (e.scrollWidth > e.clientWidth + 2 ? ' X' : '') + (e.scrollHeight > e.clientHeight + 2 ? ' Y' : ''));
  }
  out.scrollers = sc.length; out.scrollersSample = sc.slice(0, 6);
  const imgs = [...document.querySelectorAll('#app img')].filter(i => !i.getAttribute('width') && !i.getAttribute('height'));
  out.imgNoSize = imgs.length; out.imgTotal = document.querySelectorAll('#app img').length;

  if (first) {
    const fy = first.getBoundingClientRect().top; const layers = [];
    const page = document.querySelector('#page');
    const walk = (el, depth) => { for (const c of el.children) { if (!visible(c)) continue; const r = c.getBoundingClientRect(); if (r.top >= fy - 1) continue; if (r.bottom <= fy + 1 && r.height > 8) layers.push({ el: desc(c), h: Math.round(r.height), top: Math.round(r.top) }); else if (depth < 3) walk(c, depth + 1); } };
    walk(page, 0); out.layersAbove = layers.length; out.layersAboveSample = layers.slice(0, 10); out.layersAboveHeight = layers.reduce((a, l) => a + l.h, 0);
  }
  const navLike = [...document.querySelectorAll('#page .subpage-pill, #page .stage-filter-pill, #page .mode-tab, #page .wall-tab, #page .category-pill-btn, #page .crema-pill, #page [role=tab], .tabbar a, .tabbar button, #topnav a, #topnav button')].filter(visible);
  out.navLikeCount = navLike.length;
  return out;
}
