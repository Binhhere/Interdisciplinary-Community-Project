// Audience rule `canReadBirthdayWish` is defined in 07_permissions.js.

function isWishCcBccEnabled() {
  if (typeof window !== 'undefined' && typeof window.isCcBccFeatureEnabled === 'function') {
    return window.isCcBccFeatureEnabled('enableCardCcBcc');
  }
  const srvVal = typeof state !== 'undefined' ? state?.serverState?.systemConfig?.features?.enableCardCcBcc : undefined;
  if (srvVal !== undefined) return srvVal !== false;
  const dbVal = typeof db !== 'undefined' ? db?.systemConfig?.features?.enableCardCcBcc : undefined;
  if (dbVal !== undefined) return dbVal !== false;
  return true;
}

function synthesizeServerBirthdayWish(srv) {
  const dateStr = String(srv.createdAt || ENV.businessDate).slice(0, 10);
  const msg = String(srv.message || '');
  return {
    id: srv.id,
    ccBccId: srv.id,
    sender: srv.sender,
    recipient: srv.recipient,
    gift: 0,
    message: msg,
    secret: false,
    senderHidden: false,
    design: {
      mode: 'template',
      templateId: 'birthday-warmth',
      recipientName: personName(srv.recipient),
      wishMessage: msg,
      message: msg,
      senderName: personName(srv.sender),
      date: dateStr
    },
    date: dateStr,
    cc: Array.isArray(srv.cc) ? srv.cc : [],
    ...(Object.hasOwn(srv, 'bcc') ? { bcc: srv.bcc } : {}),
    viewerIsBcc: srv.viewerIsBcc === true,
    _fromServerCcBcc: true
  };
}

function getMergedBirthdayWishes(u = currentUser()) {
  if (!u) return [];
  const serverItems = typeof window !== 'undefined' && typeof window.getCachedCcBccItems === 'function'
    ? window.getCachedCcBccItems('wishes')
    : [];
  const matchedServerIds = new Set();
  const isReviewer = typeof window !== 'undefined' && typeof window.isCcBccReviewer === 'function' && window.isCcBccReviewer(u);

  const localProjected = (db.wishes || [])
    .filter(wish => canReadBirthdayWish(wish, u))
    .map(wish => {
      if (wish.secret || typeof window === 'undefined' || typeof window.projectCcBccForViewer !== 'function') {
        return wish.secret ? { ...wish, cc: [], viewerIsBcc: false } : wish;
      }
      const proj = window.projectCcBccForViewer(wish, u, 'wishes', serverItems);
      if (proj.matchedServerItem?.id) matchedServerIds.add(proj.matchedServerItem.id);
      const copy = { ...wish, cc: proj.cc, viewerIsBcc: proj.viewerIsBcc };
      if (proj.canSeeFullBcc && Array.isArray(proj.bcc)) copy.bcc = proj.bcc;
      else delete copy.bcc;
      return copy;
    });

  const serverExtras = [];
  for (const srv of serverItems) {
    if (!srv || !srv.id || srv.secret || matchedServerIds.has(srv.id)) continue;
    if (localProjected.some(w => w.id === srv.id || w.ccBccId === srv.id)) continue;
    const synth = synthesizeServerBirthdayWish(srv);
    if (canReadBirthdayWish(synth, u) || isReviewer) {
      serverExtras.push(synth);
    }
  }

  return [...serverExtras, ...localProjected];
}

if (typeof window !== 'undefined') window.getMergedBirthdayWishes = getMergedBirthdayWishes;

function renderBirthday() {
    const u=currentUser();
    if (typeof window !== 'undefined' && typeof window.fetchCcBccItems === 'function' && window.needsCcBccFetch?.('wishes')) {
      window.fetchCcBccItems('wishes', { rerenderRoutes: ['birthday', 'wish'] });
    }
    const year=state.calendarYear,month=state.calendarMonth,days=new Date(Date.UTC(year,month+1,0)).getUTCDate(),start=(new Date(Date.UTC(year,month,1)).getUTCDay()+6)%7;
    const selected=state.calendarDay;
    const people=selected?db.people.filter(p=>p.birthday===selected.slice(5)&&(p.birthdayVisibility==='public'||p.id===u?.id)):weekBirthdays(u);
    let cells='';for(let i=0;i<start;i++)cells+='<div class="calendar-day"></div>';
    for(let day=1;day<=days;day++){
      const date=`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
      const isToday = date === ENV.businessDate;
      const birthdays=db.people.filter(p=>p.birthday===date.slice(5)&&(p.birthdayVisibility==='public'||p.id===u?.id));
      const hasSecretToday = isToday && db.people.some(p => p.birthday === date.slice(5) && p.birthdayVisibility === 'secret');
      const active = selected === date;
      const todayClass = isToday ? ' today' : '';
      const todayAttr = isToday ? ' aria-current="date"' : '';

      if (hasSecretToday) {
        cells += `<div class="calendar-day has-birthday${todayClass}"${todayAttr} style="position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px">
          <span class="num">${day}</span>
          <button type="button" class="secret-cake-btn" data-action="birthday-secret" aria-label="${esc(tr('Hôm nay có sinh nhật bí mật', 'Secret birthday today'))}" title="${esc(tr('Hôm nay có sinh nhật bí mật', 'Secret birthday today'))}">${icon('cake','sm')}</button>
        </div>`;
      } else if (birthdays.length) {
        cells += `<button type="button" class="calendar-day has-birthday${todayClass}${active ? ' is-selected' : ''}" data-action="birthday-day" data-date="${date}"${todayAttr} aria-pressed="${active}" aria-label="${esc(fmt(S.birthday.onDate,{date:shortDate(date)}))}"><span class="num">${day}</span><span class="calendar-dot"></span></button>`;
      } else {
        cells += `<div class="calendar-day${todayClass}"${todayAttr}><span class="num">${day}</span></div>`;
      }
    }
    for(let i=(start+days)%7;i>0&&i<7;i++)cells+='<div class="calendar-day"></div>';
    const calendarKey = `
      <ul class="calendar-key">
        <li><span class="calendar-key-today" aria-hidden="true"></span>${esc(tr('Hôm nay', 'Today'))}</li>
        <li><span class="calendar-dot" aria-hidden="true"></span>${esc(tr('Có sinh nhật', 'Birthday'))}</li>
        ${selected ? `<li><span class="calendar-key-selected" aria-hidden="true"></span>${esc(tr('Đang xem', 'Selected day'))}</li>` : ''}
      </ul>
    `;
    const wishes = getMergedBirthdayWishes(u);

    const countWall = db.cards.filter(c => c.visibility === 'public').length;
    const countMine = db.cards.filter(c => c.recipient === u.id).length;
    const countSent = db.cards.filter(c => c.sender === u.id).length;
    const bdayCount = db.people.filter(p => p.birthday && (p.birthdayVisibility === 'public' || p.id === u.id)).length;

    if (typeof isMobileShell === 'function' && isMobileShell()) {
      const mQuickRec = db.people.find(p => p.id !== u.id)?.id;
      return `
        <div class="m-page m-has-fab">
          ${mSubpageHeader({
            title: tr('Sinh nhật đồng nghiệp', 'Colleague Birthdays'),
            fallback: 'recognition',
            rightHtml: `<button type="button" class="m-icon-btn" data-action="birthday-secret" aria-label="${esc(tr('Chúc sinh nhật bí mật', 'Secret birthday wish'))}">${icon('lock', 'sm')}</button>`
          })}
          <div class="m-section-head">
            <h3>${esc(selected ? fmt(S.birthday.onDate, { date: shortDate(selected) }) : S.birthday.week)} (${people.length})</h3>
            ${selected ? `<button type="button" class="text-link" data-action="birthday-week">${tr('Xem tuần này', 'This week')}</button>` : ''}
          </div>
          <div class="m-pad stack gap10">
            ${people.length ? people.map(p => `
              <div class="panel panel-pad row gap12 items-center">
                ${avatar(p.id, 'lg')}
                <div class="grow minw0">
                  <strong style="display:block;font-size:15px">${esc(tx(p.name))}</strong>
                  <span class="small muted">${esc(generalRoleTitle(p))} · ${shortDate('2026-' + p.birthday)}</span>
                </div>
                <button type="button" class="btn primary sm" data-action="birthday-wish" data-id="${esc(p.id)}" ${p.id === state.userId ? 'disabled' : ''}>${icon('send', 'xs')} ${tr('Chúc', 'Wish')}</button>
              </div>
            `).join('') : mEmptyState({ iconName: 'cake', title: tr('Chưa có sinh nhật trong mục này', 'No birthdays in this selection') })}
          </div>
          <div class="m-section-gap"></div>
          <div class="m-pad">
            <section class="calendar">
              <div class="calendar-head">
                ${ibtn(S.birthday.prev, 'birthday-prev', 'left')}
                <h3>${fmt(S.birthday.month, { month: month + 1, year })}</h3>
                ${ibtn(S.birthday.next, 'birthday-next', 'right')}
              </div>
              <div class="calendar-grid">
                ${S.birthday.weekdays.map(d => `<div class="day-name">${d}</div>`).join('')}
                ${cells}
              </div>
              ${calendarKey}
            </section>
          </div>
          <div class="m-section-gap"></div>
          <div class="m-section-head"><h3>${esc(S.birthday.history)} (${wishes.length})</h3></div>
          <div class="m-flat-list">
            ${wishes.length ? wishes.map(w => {
              const recText = w.secret ? tr('Đồng nghiệp bí mật', 'Secret Colleague') : personName(w.recipient);
              const sendText = w.senderHidden ? tr('Đồng nghiệp ẩn danh', 'Anonymous Colleague') : personName(w.sender);
              return mFlatRow({
                iconLeft: ['coffee', 'sprout', 'book'][w.gift] || 'cake',
                code: `${sendText} → ${recText}`,
                title: tx(w.message),
                metaRight: shortDate(w.date),
                action: 'wish-detail',
                id: w.id
              });
            }).join('') : mEmptyState({ iconName: 'mail', title: tr('Chưa có lời chúc nào', 'No birthday wishes yet') })}
          </div>
          ${mQuickRec ? mFab({ label: tr('Gửi lời chúc', 'Send Wish'), iconName: 'cake', action: 'birthday-wish', extraAttr: `data-id="${esc(mQuickRec)}"` }) : ''}
        </div>
      `;
    }

    return `
      <div class="recognition-top between wrap gap16 mb20">
        <div>
          <div class="mb8">${btn(tr('Quay lại Gắn kết', 'Back to Recognition'), 'navigate', 'left', 'ghost', 'data-route="recognition"')}</div>
          <h1 style="margin:0">${tr('Lịch &amp; Sinh nhật đồng nghiệp', 'Birthday Calendar &amp; Wishes')}</h1>
        </div>
        <div class="row gap12 items-center wrap">
          ${renderSendCardDropdown()}
        </div>
      </div>

      <div class="birthday-layout">
        <section class="calendar">
          <div class="calendar-head">
            ${ibtn(S.birthday.prev,'birthday-prev','left')}
            <h3>${fmt(S.birthday.month,{month:month+1,year})}</h3>
            ${ibtn(S.birthday.next,'birthday-next','right')}
          </div>
          <div class="calendar-grid">
            ${S.birthday.weekdays.map(d=>`<div class="day-name">${d}</div>`).join('')}
            ${cells}
          </div>
          ${calendarKey}
        </section>
        <section>
          <div class="section-heading">
            <h2>${selected?fmt(S.birthday.onDate,{date:shortDate(selected)}):S.birthday.week}</h2>
            <span class="badge neutral num">${people.length}</span>
          </div>
          <p class="caption muted">${selected?dateLabel(selected):S.birthday.weekRange}</p>
          ${people.length?people.map(p=>`
            <div class="birthday-row">
              ${avatar(p.id,'lg')}
              <div class="grow">
                <h3 style="font-size:14px">${esc(tx(p.name))}</h3>
                <small class="muted">${esc(generalRoleTitle(p))}</small>
                <div class="caption mt8">${shortDate('2026-'+p.birthday)}${'2026-'+p.birthday===ENV.businessDate?S.common.dot+S.common.today:''}</div>
              </div>
              ${ibtn(S.birthday.send,'birthday-wish','send','',`data-id="${p.id}" ${p.id===state.userId?'disabled':''}`)}
            </div>
          `).join(''):empty(tr('Không có sinh nhật nào trong thời gian này.', 'No birthdays during this period.'))}
          ${selected?btn(S.birthday.week,'birthday-week','left','ghost mt16'):''}
        </section>
      </div>

      <section class="mt48">
        <div class="section-heading">
          <h2>${S.birthday.history}</h2>
        </div>
        ${wishes.length?`
          <div class="wall-grid">
            ${wishes.map(w=>{
              const recText=w.secret?tr('Đồng nghiệp bí mật', 'Secret Colleague'):personName(w.recipient);
              const sendText=w.senderHidden?tr('Đồng nghiệp ẩn danh', 'Anonymous Colleague'):personName(w.sender);
              const giftLabel = S.birthday.gifts[w.gift] || S.birthday.gifts[0];
              return `
                <article class="thank-card" style="cursor:pointer" data-action="wish-detail" data-id="${w.id}">
                  <div class="wall-note-meta">
                    <span class="wall-value">${icon(['coffee','sprout','book'][w.gift]||'cake','sm')}${esc(giftLabel)}</span>
                    <span class="wall-note-status"><time datetime="${esc(w.date)}">${shortDate(w.date)}</time></span>
                  </div>
                  <div class="wall-note-recipient">
                    ${avatar(w.senderHidden && w.sender !== state.userId ? null : (w.sender === state.userId && !w.secret ? w.recipient : w.sender))}
                    <span><small>${esc(sendText)} →</small><strong>${esc(recText)}</strong></span>
                  </div>
                  <div class="wall-note-art">
                    ${renderCardArtwork(w.design, w.message, recText, sendText, 0)}
                  </div>
                  ${!w.secret && typeof window.renderCcBccMeta === 'function' ? window.renderCcBccMeta(w, u, { kind: 'wishes', compact: true }) : ''}
                </article>
              `;
            }).join('')}
          </div>
        `:empty(tr('Chưa có lời chúc nào được gửi hoặc nhận.', 'No birthday wishes sent or received yet.'))}
      </section>
    `;
  }

  function openBirthdayWish(recipient) {
    const u = currentUser(); if (!u) return;
    const targetId = recipient || (db.people.find(p => p.id !== u.id)?.id);
    const recPerson = person(targetId);
    state.formContext = { recipient: targetId, gift: 0, visibility: 'private', cc: [], bcc: [], ccBccOpen: true };
    cardDesignState.currentKind = 'birthday';
    cardDesignState.mode = cardDesignState.mode || 'template';
    cardDesignState.recipientName = recPerson ? recPerson.name : '';
    cardDesignState.wishMessage = getArtisanTemplate(cardDesignState.templateId, 'birthday').defaultWish;
    if (!cardDesignState.texts || !cardDesignState.texts.length) {
      cardDesignState.texts = [{ id: 'tx_init_1', text: tr('Chúc mừng sinh nhật!', 'Happy Birthday!'), x: 50, y: 22, color: '#4A2E18' }];
    }
    go('birthday-new');
  }

  function birthdayEditorMode() {
    return isMobileCardViewport() ? 'fast' : (cardDesignState.editorMode || 'canva');
  }

  function renderBirthdayWishPage() {
    const u = currentUser(); if (!u) return empty();
    const recipient = state.formContext?.recipient || db.people.find(p => p.id !== u.id)?.id;
    const selectedGift = state.formContext?.gift ?? 0;
    const recPerson = person(recipient);
    if (!cardDesignState.recipientName && recPerson) {
      cardDesignState.recipientName = recPerson.name;
    }
    const recName = tx(recPerson ? recPerson.name : tr('Kỹ sư đồng nghiệp', 'Fellow Engineer'));
    const recDept = tx(recPerson ? recPerson.department : tr('Phân xưởng sản xuất', 'Production Plant'));
    const wishMsg = tr('Chúc bạn tuổi mới luôn ngập tràn nhiệt huyết, sức khỏe dồi dào và gặt hái nhiều thắng lợi rực rỡ cùng đại gia đình iLD Coffee!', 'Wishing you a new year full of passion, great health, and bright achievements with the iLD Coffee family!');
    const ccBccEnabled = isWishCcBccEnabled();
    const draftCc = Array.isArray(state.formContext?.cc) ? state.formContext.cc : [];
    const draftBcc = Array.isArray(state.formContext?.bcc) ? state.formContext.bcc : [];
    const ccBccOpen = state.formContext?.ccBccOpen !== false;
    const ccBccTotal = draftCc.length + draftBcc.length;
    const wishCcBccToggle = (ccBccEnabled && typeof window.renderCcBccTrayToggle === 'function')
      ? window.renderCcBccTrayToggle({ idPrefix: 'birthday-ccbcc', trayId: 'birthday-ccbcc-tray', count: ccBccTotal, expanded: ccBccOpen })
      : '';
    const wishCcBccPickerHtml = (ccBccEnabled && typeof window.renderCcBccPicker === 'function')
      ? window.renderCcBccPicker({ context: 'wishes', idPrefix: 'birthday-ccbcc', compact: true, allowBcc: true, cc: draftCc, bcc: draftBcc, excludeIds: [u.id, recipient].filter(Boolean) })
      : '';
    if (typeof isMobileShell === 'function' && isMobileShell() && !state.mobileFullStudio) {
      return `
        <div class="m-page m-has-sticky-footer">
          ${mSubpageHeader({ title: tr('Gửi lời chúc sinh nhật', 'Send Birthday Wish'), fallback: 'birthday' })}
          <div class="m-sub-body">
            <form id="birthday-form" data-mobile-quick="1" class="stack gap14" novalidate>
              <div class="field">
                <label for="wish-recipient">${tr('Người nhận *', 'Recipient *')}</label>
                <select id="wish-recipient" name="recipient">
                  ${db.people.filter(p => p.id !== u.id).map(p => `<option value="${p.id}" ${p.id === recipient ? 'selected' : ''}>${esc(tx(p.name) + S.common.dot + generalRoleTitle(p))}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="wish-gift">${tr('Quà tặng kèm', 'Gift')}</label>
                <select id="wish-gift" name="gift">
                  ${S.birthday.gifts.map((gift, i) => `<option value="${i}" ${i === selectedGift ? 'selected' : ''}>${esc(gift)}</option>`).join('')}
                </select>
              </div>
              ${wishCcBccPickerHtml ? `<div id="birthday-cc-bcc-section">${wishCcBccPickerHtml}</div>` : ''}
              <div class="field">
                <label for="wish-quick-message">${tr('Lời chúc *', 'Birthday Message *')}</label>
                <textarea id="wish-quick-message" name="message" rows="4" maxlength="500" required>${esc(tx(cardDesignState.wishMessage) || wishMsg)}</textarea>
              </div>
              <button type="button" class="btn ghost" data-action="m-open-card-studio">🎨 ${tr('Mở iLD Studio thiết kế thiệp', 'Open iLD Studio Card Designer')}</button>
            </form>
          </div>
          ${mStickyFooter(`
            <button type="button" class="btn ghost" data-action="back-to-birthday">${esc(S.common.cancel)}</button>
            <button type="submit" form="birthday-form" class="btn primary grow">${icon('send', 'sm')} ${tr('Gửi Lời Chúc', 'Send Wish')}</button>
          `)}
        </div>
      `;
    }
    const mobileOnlyFast = isMobileCardViewport();
    const editorMode = birthdayEditorMode();
    let editorSrc = `./editor/index.html?kind=birthday&recipient=${encodeURIComponent(recName)}&department=${encodeURIComponent(recDept)}&message=${encodeURIComponent(wishMsg)}`;
    if (editorMode === 'fast') {
      editorSrc = `./cards/kudos_fast.html?kind=birthday&to=${encodeURIComponent(recName)}&from=${encodeURIComponent(tx(u.name))}&role=${encodeURIComponent(generalRoleTitle(u))}&date=${encodeURIComponent(dateLabel(ENV.businessDate))}&occasion=anniversary`;
    } else {
      editorSrc = interactiveCardUrl(editorMode, recName, 'birthday') || editorSrc;
    }

    return `
      <div class="studio-page-layout${ccBccEnabled && ccBccOpen ? ' has-cc-bcc-open' : ''}" style="display:flex; flex-direction:column; width:100%; height:100%; flex:1 1 0%; min-height:0; overflow:hidden; gap:8px;">
        <!-- TOP STUDIO COMMAND BAR -->
        <form id="birthday-form" novalidate style="margin:0; display:flex; flex-direction:column; flex:1 1 0%; height:100%; min-height:0; overflow:hidden; gap:8px;">
          <div class="studio-header-card">
            ${mobileOnlyFast ? '' : `
            <!-- STUDIO MODE SELECTOR (DESKTOP ONLY) -->
            <div class="studio-mode-pills" role="tablist">
              <button type="button" role="tab" aria-selected="${editorMode === 'canva'}" class="studio-mode-btn desktop-card-mode${editorMode === 'canva' ? ' is-active' : ''}" data-action="switch-card-editor-mode" data-mode="canva">
                ${tr('Thiết kế thiệp', 'Designer')}
              </button>
              <button type="button" role="tab" aria-selected="${editorMode === 'fast'}" class="studio-mode-btn${editorMode === 'fast' ? ' is-active' : ''}" data-action="switch-card-editor-mode" data-mode="fast">
                ${tr('Soạn nhanh', 'Quick Card')}
              </button>
              <button type="button" role="tab" aria-selected="${editorMode === 'interactive_zodiac'}" class="studio-mode-btn desktop-card-mode${editorMode === 'interactive_zodiac' ? ' is-active' : ''}" data-action="switch-card-editor-mode" data-mode="interactive_zodiac">
                ${tr('Bản đồ sao', 'Star Map')}
              </button>
              <button type="button" role="tab" aria-selected="${editorMode === 'interactive_cartoon'}" class="studio-mode-btn desktop-card-mode${editorMode === 'interactive_cartoon' ? ' is-active' : ''}" data-action="switch-card-editor-mode" data-mode="interactive_cartoon">
                ${tr('Pháo giấy', 'Confetti')}
              </button>
            </div>
            `}

            <!-- CONTROLS: RECIPIENT & GIFT & SUBMIT CTA -->
            <div class="studio-controls-row">
              <div class="studio-field">
                <label for="wish-recipient" class="studio-label">${tr('Người nhận:', 'To:')}</label>
                <select id="wish-recipient" name="recipient" data-action="sync-wish-recipient-select" class="studio-select">
                  ${db.people.filter(p => p.id !== u.id).map(p => `
                    <option value="${p.id}" ${p.id === recipient ? 'selected' : ''}>
                      ${esc(tx(p.name) + S.common.dot + generalRoleTitle(p))}
                    </option>
                  `).join('')}
                </select>
              </div>

              <div class="studio-field">
                <label class="studio-label">${tr('Món quà:', 'Gift:')}</label>
                <select name="gift" class="studio-select">
                  ${S.birthday.gifts.map((gift, i) => `
                    <option value="${i}" ${i === selectedGift ? 'selected' : ''}>${esc(gift)}</option>
                  `).join('')}
                </select>
              </div>

              ${wishCcBccToggle}

              <button type="submit" class="btn primary studio-send">
                ${icon('send','sm')} ${tr('Gửi Lời Chúc', 'Send Wish')}
              </button>
            </div>
          </div>

          ${wishCcBccPickerHtml ? `<div id="birthday-ccbcc-tray" class="cc-bcc-inline-tray" data-cc-bcc-tray${ccBccOpen ? '' : ' hidden'}>${wishCcBccPickerHtml}</div>` : ''}

          <!-- FULL-WIDTH CANVA CANVAS FRAME -->
          <div id="canva-editor-frame-container" style="flex:1 1 0%; height:100%; min-height:0; width:100%; border-radius:10px; overflow:hidden; border:1px solid var(--line); box-shadow:0 4px 16px rgba(0,0,0,0.06); background:#f8f9fb; position:relative;">
            <iframe 
              id="ild-canva-iframe" 
              src="${editorSrc}" 
              style="width:100%; height:100%; border:none; display:block;"
              title="${esc(tr('Trình thiết kế đồ họa iLD Studio', 'iLD Studio Card Designer'))}"
              allow="clipboard-write"
            ></iframe>
          </div>
        </form>
      </div>
    `;
  }

  // The demo saves the entire database in localStorage. Keep the delivered artwork
  // legible without storing a multi-megabyte editor export in every wish.
  async function compactBirthdayArtwork(source) {
    const maxChars = 256 * 1024;
    if (!/^data:image\/(?:png|jpeg|webp);base64,/i.test(source)) throw new Error('Invalid card artwork');
    if (source.length <= maxChars) return source;
    const img = new Image();
    img.src = source;
    await img.decode();
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Cannot prepare card artwork');
    for (const limit of [1440, 1080, 800]) {
      const scale = Math.min(1, limit / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      context.drawImage(img, 0, 0, canvas.width, canvas.height);
      const preview = canvas.toDataURL('image/webp', 0.86);
      if (preview.startsWith('data:image/') && preview.length <= maxChars) return preview;
    }
    throw new Error('Card preview exceeds its storage budget');
  }

  async function saveBirthdayDelivery(form, wish, notifyRecipients) {
    if (form.dataset.deliveryState) return false;
    form.dataset.deliveryState = 'saving';
    form.setAttribute('aria-busy', 'true');
    let saved = false;
    try {
      try {
        if (wish.design.dataUrl) wish.design.dataUrl = await compactBirthdayArtwork(wish.design.dataUrl);
      } catch {
        formError(form, tr('Chưa thể chuẩn bị ảnh thiệp. Vui lòng thử gửi lại.', 'Could not prepare the card image. Please try again.'));
        return false;
      }
      if (!form.isConnected || currentUser()?.id !== wish.sender) return false;

      // Wish and notifications are one delivery; a failed write leaves the form retryable.
      const previousNotices = db.notifications.slice();
      db.wishes.unshift(wish);
      try {
        notifyRecipients();
        saved = persist();
      } catch {
        saved = false;
      }
      if (!saved) {
        db.wishes.splice(db.wishes.indexOf(wish), 1);
        db.notifications.splice(0, db.notifications.length, ...previousNotices);
        formError(form, tr('Chưa lưu được lời chúc. Hãy kiểm tra bộ nhớ trình duyệt rồi gửi lại.', 'Wish not saved. Check browser storage and try again.'));
      }
      return saved;
    } finally {
      if (saved) form.dataset.deliveryState = 'sent';
      else delete form.dataset.deliveryState;
      form.removeAttribute('aria-busy');
    }
  }

  async function submitBirthdayWish(form) {
    if (form.dataset.deliveryState) return;
    const u = currentUser();
    const fd = new FormData(form);
    const recipient = String(fd.get('recipient'));
    const gift = Number(fd.get('gift'));
    clearError(form);

    if (!u || !person(recipient) || recipient === u.id) return formError(form, S.recognition.invalidRecipient);
    if (!Number.isInteger(gift) || gift < 0 || gift > 2) return formError(form, S.common.required);

    const recPerson = person(recipient);
    const recipientName = cardDesignState.recipientName || recPerson?.name || tr('Kỹ sư đồng nghiệp', 'Fellow Engineer');
    const quickMsg = form.dataset.mobileQuick === '1' ? String(fd.get('message') || '').trim() : '';
    if (form.dataset.mobileQuick === '1' && !validText(quickMsg, 5, 500)) {
      return formError(form, S.common.required);
    }
    const wishMessage = quickMsg || cardDesignState.wishMessage || tr('Chúc bạn tuổi mới luôn ngập tràn nhiệt huyết, sức khỏe dồi dào và gặt hái nhiều thắng lợi rực rỡ cùng đại gia đình iLD Coffee!', 'Wishing you a new year full of passion, great health, and bright achievements with the iLD Coffee family!');

    const editorMode = birthdayEditorMode();
    // Interactive cards are opened by the recipient, not exported as an image.
    const isInteractive = form.dataset.mobileQuick !== '1' &&
      Boolean(interactiveCardUrl(editorMode, recipientName, 'birthday'));
    if (!isInteractive && form.dataset.mobileQuick !== '1' && !cardDesignState.exportedDataUrl) {
      const iframe = document.getElementById('ild-canva-iframe');
      if (iframe && iframe.contentWindow) {
        toast(tr('Đang kết xuất thiệp độ nét cao...', 'Rendering high-resolution card...'));
        iframe.contentWindow.postMessage({ action: 'ILD_REQUEST_EXPORT' }, cardEditorOrigin());
        return;
      }
    }

    const design = isInteractive ? {
      mode: 'interactive',
      kind: 'birthday',
      templateId: editorMode,
      recipientName,
      message: wishMessage,
      senderName: u.name,
      date: ENV.businessDate
    } : (form.dataset.mobileQuick !== '1' && cardDesignState.exportedDataUrl) ? {
      mode: 'canva',
      dataUrl: cardDesignState.exportedDataUrl,
      recipientName,
      message: wishMessage,
      senderName: u.name,
      date: ENV.businessDate
    } : {
      mode: 'template',
      templateId: cardDesignState.templateId || 'HP_1',
      recipientName,
      wishMessage,
      message: wishMessage,
      senderName: u.name,
      date: ENV.businessDate
    };

    const ccBccEnabled = isWishCcBccEnabled();
    const pickedCcBcc = (ccBccEnabled && typeof window.readCcBccFromForm === 'function')
      ? window.readCcBccFromForm(form, { excludeIds: [u.id, recipient] })
      : { cc: [], bcc: [] };

    const w = {
      id: uid('W'),
      sender: u.id,
      recipient,
      message: wishMessage,
      gift,
      design,
      date: ENV.businessDate,
      secret: false,
      cc: pickedCcBcc.cc,
      bcc: pickedCcBcc.bcc,
      ccBccId: null
    };
    cardDesignState.exportedDataUrl = null;
    const saved = await saveBirthdayDelivery(form, w, () =>
      notify(recipient, fmt(S.birthday.notification, { sender: u.name, gift: S.birthday.gifts[gift].toLowerCase() }), 'birthday', w.id, 'wish'));
    if (!saved) return;
    if (ccBccEnabled && typeof window.submitCcBccItem === 'function') {
      const srvWish = await window.submitCcBccItem('wishes', {
        recipient,
        visibility: 'private',
        secret: false,
        message: wishMessage,
        cc: pickedCcBcc.cc,
        bcc: pickedCcBcc.bcc
      });
      if (srvWish?.id) {
        const oldWishId = w.id;
        w.id = srvWish.id;
        w.ccBccId = srvWish.id;
        (db.notifications || []).forEach(nt => {
          if (nt && nt.ref === oldWishId && nt.route === 'birthday') nt.ref = srvWish.id;
        });
        persist();
      }
    }
    state.formContext = { recipient, gift, visibility: 'private', cc: [], bcc: [], ccBccOpen: true };
    go('birthday');
    renderHeader();
    toast(S.birthday.sent);
    playSound();
  }

  function openWishDetail(id) {
    go('wish', id);
  }

async function submitBirthdaySecretWish(form) {
    if (form.dataset.deliveryState) return;
    clearError(form);
    const u = currentUser();
    if (!u) return;
    const fd = new FormData(form);
    const senderHidden = fd.has('senderHidden');
    const today = ENV.businessDate;
    const mmdd = today.slice(5);
    const secretPeople = (db.people || []).filter(p => p.birthdayVisibility === 'secret' && (p.birthday || p.birthdate || '').slice(-5) === mmdd);

    const wishText = String(fd.get('designerWish') || cardDesignState.wishMessage || tr('Chúc mừng sinh nhật bạn đồng nghiệp bí mật! Chúc bạn luôn an toàn và ngập tràn niềm vui!', 'Happy Birthday to our secret colleague! Wishing you safety and joy always!')).trim();
    const recipientText = String(fd.get('designerRecipient') || tr('Bạn đồng nghiệp bí mật', 'Secret Colleague')).trim();

    if (form.dataset.mobileQuick !== '1') {
      const iframe = document.getElementById('ild-canva-iframe');
      if (iframe && iframe.contentWindow && !cardDesignState.exportedDataUrl) {
        toast(tr('Đang kết xuất thiệp độ nét cao...', 'Rendering high-resolution card...'));
        iframe.contentWindow.postMessage({ action: 'ILD_REQUEST_EXPORT' }, cardEditorOrigin());
        return;
      }
    }

    const design = (form.dataset.mobileQuick !== '1' && cardDesignState.exportedDataUrl) ? {
      mode: 'canva',
      dataUrl: cardDesignState.exportedDataUrl,
      recipientName: recipientText,
      message: wishText,
      senderName: senderHidden ? tr('Đồng nghiệp ẩn danh', 'Anonymous Colleague') : u.name,
      date: today
    } : {
      mode: 'template',
      templateId: cardDesignState.templateId,
      recipientName: recipientText,
      wishMessage: wishText,
      message: wishText,
      senderName: senderHidden ? tr('Đồng nghiệp ẩn danh', 'Anonymous Colleague') : u.name
    };

    const w = {
      id: uid('W'),
      sender: u.id,
      recipient: 'SECRET_SLOT',
      recipientSlot: today,
      date: today,
      message: wishText,
      design,
      secret: true,
      senderHidden,
      cc: [],
      bcc: []
    };
    cardDesignState.exportedDataUrl = null;
    const saved = await saveBirthdayDelivery(form, w, () => {
      for (const p of secretPeople) {
        const noticeText = senderHidden
          ? tr('Một đồng nghiệp đã gửi lời chúc sinh nhật đến bạn.', 'A colleague sent you a secret birthday wish.')
          : tr(fmt('{sender} đã gửi lời chúc sinh nhật đến bạn.', { sender: u.name }), `${personName(u.id)} sent you a birthday wish.`);
        notify(p.id, noticeText, 'birthday', w.id, 'wish');
      }
    });
    if (!saved) return;
    if (typeof window.submitCcBccItem === 'function') {
      await window.submitCcBccItem('wishes', {
        recipient: 'SECRET_SLOT',
        visibility: 'private',
        secret: true,
        message: wishText,
        cc: [],
        bcc: []
      });
    }
    toast(tr('Đã gửi lời chúc sinh nhật thành công!', 'Birthday wish sent!'));
    playSound('success');
    go('birthday');
  }

