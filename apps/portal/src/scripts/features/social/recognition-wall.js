function renderSendCardDropdown() {
    const open = !!state.recognitionSendMenuOpen;
    return `
      <div class="dropdown-action-wrap">
        <button type="button" class="btn primary" data-action="toggle-send-card-menu" aria-expanded="${open}">
          ${icon('plus','sm')}<span>${tr('Gửi thiệp', 'Send Card')}</span>${icon('chevron','sm')}
        </button>
        ${open ? `
          <div class="action-dropdown-menu">
            <button type="button" class="action-dropdown-item" data-action="new-card">
              ${icon('award','sm')}
              <strong>${tr('Gửi thiệp tri ân', 'Send Recognition Card')}</strong>
            </button>
            <button type="button" class="action-dropdown-item" data-action="go-birthday-from-menu">
              ${icon('cake','sm')}
              <strong>${tr('Gửi thiệp sinh nhật', 'Send Birthday Card')}</strong>
            </button>
          </div>
        ` : ''}
      </div>
    `;
  }
function jarMarkup(count) {const beans=Math.min(40,count);return `<svg viewBox="0 0 76 96" fill="none" aria-hidden="true"><rect x="12" y="5" width="52" height="9" rx="4" stroke="currentColor" stroke-width="1.4"/><path d="M16 14c0 9-6 8-6 15v54a6 6 0 0 0 6 6h44a6 6 0 0 0 6-6V29c0-7-6-6-6-15" stroke="currentColor" stroke-width="1.4"/><path d="M16 34v46m44-46v46" stroke="currentColor" opacity=".15"/>${Array.from({length:beans},(_,i)=>{const x=17+(i%5)*10+(Math.floor(i/5)%2?1:0),y=80-Math.floor(i/5)*8;return `<g transform="translate(${x} ${y}) rotate(${i%2?25:-25})"><ellipse rx="3" ry="4" fill="var(--soft)" stroke="currentColor" stroke-width=".8"/><path d="M0-3C-2-1 2 1 0 3" stroke="currentColor" stroke-width=".7"/></g>`;}).join('')}</svg>`;}
  function wallJarMarkup(count) {
    const beans = Array.from({ length: count }, (_, i) => {
      const row = Math.floor(i / 5);
      const x = 27 + (i % 5) * 10 + (row % 2);
      const y = 91 - row * 8;
      return `<g class="wall-jar-bean" transform="translate(${x} ${y}) rotate(${i % 2 ? 28 : -28})">
        <ellipse rx="3.4" ry="4.2" />
        <path d="M0-3C-2-1 2 1 0 3" />
      </g>`;
    }).join('');
    return `<svg class="wall-jar-art" viewBox="0 0 96 112" fill="none" aria-hidden="true">
      <ellipse cx="48" cy="104" rx="36" ry="3" fill="currentColor" opacity=".11" />
      <path class="wall-jar-glass" d="M26 20c0 8-8 9-8 18v54a9 9 0 0 0 9 9h42a9 9 0 0 0 9-9V38c0-9-8-10-8-18Z" />
      <path d="M24 41v43m48-43v30M34 96h28" stroke="currentColor" stroke-linecap="round" opacity=".32" />
      ${beans}
      <rect class="wall-jar-lid" x="22" y="10" width="52" height="12" rx="4" />
      <path d="M29 16h38" stroke="currentColor" stroke-linecap="round" opacity=".42" />
    </svg>`;
  }
  function recognitionDepartmentBeans(department) {
    return Math.min(40, (db.cards || []).filter(card =>
      (card.status || 'approved') === 'approved' && person(card.sender)?.department === department
    ).length);
  }
  function isCardCcOrBccParticipant(c, u) {
    if (!c || !u || c.secret) return false;
    if (Array.isArray(c.cc) && c.cc.includes(u.id)) return true;
    return c.viewerIsBcc === true;
  }

  function synthesizeServerRecognitionCard(srv) {
    const dateStr = String(srv.createdAt || ENV.businessDate).slice(0, 10);
    const msg = String(srv.message || '');
    return {
      id: srv.id,
      ccBccId: srv.id,
      sender: srv.sender,
      recipient: srv.recipient,
      value: 0,
      visibility: srv.visibility === 'public' ? 'public' : 'private',
      status: 'approved',
      message: msg,
      design: {
        mode: 'template',
        templateId: 'crema-gold',
        recipientName: personName(srv.recipient),
        wishMessage: msg,
        message: msg,
        senderName: personName(srv.sender),
        date: dateStr
      },
      date: dateStr,
      opened: srv.recipient ? [srv.recipient] : [],
      hearts: [],
      claps: [],
      moderator: null,
      cc: Array.isArray(srv.cc) ? srv.cc : [],
      ...(Object.hasOwn(srv, 'bcc') ? { bcc: srv.bcc } : {}),
      viewerIsBcc: srv.viewerIsBcc === true,
      _fromServerCcBcc: true
    };
  }

  function allVisibleRecognitionCards(u = currentUser()) {
    if (!u) return [];
    const serverItems = typeof window !== 'undefined' && typeof window.getCachedCcBccItems === 'function'
      ? window.getCachedCcBccItems('cards')
      : [];
    const matchedServerIds = new Set();
    const isReviewer = typeof window !== 'undefined' && typeof window.isCcBccReviewer === 'function' && window.isCcBccReviewer(u);

    const localProjected = visibleCards(u).map(c => {
      if (typeof window === 'undefined' || typeof window.projectCcBccForViewer !== 'function') return c;
      const proj = window.projectCcBccForViewer(c, u, 'cards', serverItems);
      if (proj.matchedServerItem?.id) matchedServerIds.add(proj.matchedServerItem.id);
      const copy = { ...c, cc: proj.cc, viewerIsBcc: proj.viewerIsBcc };
      if (proj.canSeeFullBcc && Array.isArray(proj.bcc)) copy.bcc = proj.bcc;
      else delete copy.bcc;
      return copy;
    });

    const serverExtras = [];
    for (const srv of serverItems) {
      if (!srv || !srv.id || matchedServerIds.has(srv.id)) continue;
      if (localProjected.some(c => c.id === srv.id || c.ccBccId === srv.id)) continue;
      const synth = synthesizeServerRecognitionCard(srv);
      if (canReadCard(synth, u) || isReviewer) {
        serverExtras.push(synth);
      }
    }

    return [...serverExtras, ...localProjected];
  }

  function recognitionList(tab, cards = null) {
    const u = currentUser();
    const pool = Array.isArray(cards) ? cards : allVisibleRecognitionCards(u);
    const isReviewer = typeof window !== 'undefined' && typeof window.isCcBccReviewer === 'function' && window.isCcBccReviewer(u);
    return pool.filter(c => {
      const st = c.status || 'approved';
      if (tab === 'wall') return c.visibility === 'public' && st === 'approved';
      if (tab === 'mine') {
        const readableStage = c.visibility === 'private' || st === 'approved';
        if (!readableStage) return false;
        return c.recipient === u.id || isCardCcOrBccParticipant(c, u) || (c._fromServerCcBcc && isReviewer && c.sender !== u.id);
      }
      if (tab === 'pending') return moderator(u) && c.visibility === 'public' && st === 'pending';
      return c.sender === u.id;
    });
  }
  function renderRecognitionMasthead(u, count, mobile = false) {
    const department = fmt(S.recognition.jar, { department: tx(u.department) });
    const beans = fmt(S.recognition.beans, { n: count });
    return `
      <header class="wall-masthead${mobile ? ' wall-masthead--mobile' : ''}">
        <div class="wall-heading">
          <h1 id="wall-title">${tr('Tường tri ân', 'Recognition Wall')}</h1>
          ${mobile ? '' : renderSendCardDropdown()}
        </div>
        <figure class="wall-jar">
          ${wallJarMarkup(count)}
          <figcaption class="wall-jar-summary">
            <span id="wall-jar-label">${esc(mobile ? tx(u.department) : department)}</span>
            <strong class="num" aria-hidden="true">${esc(beans)}</strong>
            <progress class="wall-jar-progress" max="40" value="${count}" ${mobile ? `aria-label="${esc(department)}"` : 'aria-labelledby="wall-jar-label"'} aria-valuetext="${esc(beans)}">${esc(beans)}</progress>
          </figcaption>
        </figure>
        ${mobile ? btn(tr('Gửi thiệp', 'Send Card'), 'new-card', 'plus', 'wall-mobile-send') : ''}
      </header>`;
  }
  function renderRecognition() {
    const u = currentUser();
    if (typeof window !== 'undefined' && typeof window.fetchCcBccItems === 'function' && window.needsCcBccFetch?.('cards')) {
      window.fetchCcBccItems('cards', { rerenderRoutes: ['recognition'] });
    }
    const canMod = moderator(u);
    const allowedTabs = canMod ? ['wall', 'mine', 'sent', 'pending'] : ['wall', 'mine', 'sent'];
    if (!allowedTabs.includes(state.recognitionTab)) state.recognitionTab = 'wall';
    const count = recognitionDepartmentBeans(u.department);
    const pool = allVisibleRecognitionCards(u);
    const list = recognitionList(state.recognitionTab, pool);
    const countWall = recognitionList('wall', pool).length;
    const countMine = recognitionList('mine', pool).length;
    const countSent = recognitionList('sent', pool).length;
    const countPending = canMod ? recognitionList('pending', pool).length : 0;

    const leadActions = isLeadOrHead(u)
      ? `<div class="wall-lead-actions">${btn(tr('Báo cáo', 'Report'),'recognition-report','chart')}${btn(tr('Xuất CSV', 'Export CSV'),'export-recognition-csv','download')}</div>`
      : '';
    const tabs = [
      ['wall', 'heartHand', S.recognition.wall, countWall],
      ['mine', 'user', S.recognition.mine, countMine],
      ['sent', 'send', S.recognition.sentTab, countSent]
    ];
    if (canMod) tabs.push(['pending', 'shield', tr('Chờ duyệt', 'Pending'), countPending]);

    if (typeof isMobileShell === 'function' && isMobileShell()) {
      const chipItems = tabs.map(([key, ico, lbl, total]) => ({ key, icon: ico, label: lbl, count: total }));
      const recTopActions = [
        isLeadOrHead(u) ? `<button type="button" class="m-icon-btn" data-action="recognition-report" aria-label="${esc(tr('Báo cáo tri ân', 'Recognition Report'))}">${icon('chart', 'sm')}</button>` : '',
        `<button type="button" class="m-icon-btn" data-action="navigate" data-route="birthday" aria-label="${esc(tr('Lịch sinh nhật', 'Birthday Calendar'))}">${icon('cake', 'sm')}</button>`
      ].filter(Boolean).join('');
      return `
        <div class="m-page">
          ${mTopbar({ title: tr('Gắn kết', 'Wall'), actionsHtml: recTopActions })}
          ${renderRecognitionMasthead(u, count, true)}
          ${mChipStrip(chipItems, state.recognitionTab, 'recognition-tab', 'data-tab', canMod ? 'recognition-approval-tabs' : '')}
          <div class="m-pad" id="wall-cards">
            ${list.length ? `<div class="wall-grid">${list.map(thankCard).join('')}</div>` : mEmptyState({
              iconName: 'heart',
              title: state.recognitionTab === 'pending' ? tr('Không có thiệp chờ duyệt', 'No pending cards') : tr('Chưa có thiệp trong mục này', 'No cards in this section'),
              actionLabel: tr('Gửi thiệp ngay', 'Send a Card'),
              action: 'new-card'
            })}
          </div>
        </div>
      `;
    }

    return `
      <section class="engagement-wall" aria-labelledby="wall-title">
        ${renderRecognitionMasthead(u, count)}
        <div class="wall-toolbar">
          <div class="wall-tabs" role="tablist" aria-label="${esc(tr('Thiệp tri ân', 'Recognition Cards'))}">
            ${tabs.map(([tab, tabIcon, label, total]) => `
              <button class="wall-tab" type="button" role="tab" aria-selected="${state.recognitionTab === tab}" tabindex="${state.recognitionTab === tab ? '0' : '-1'}" aria-controls="wall-cards" id="wall-tab-${tab}" data-action="recognition-tab" data-tab="${tab}">
                ${icon(tabIcon,'sm')}<span>${esc(label)}</span><span class="wall-tab-count num">${total}</span>
              </button>
            `).join('')}
          </div>
          ${leadActions}
        </div>
        <div id="wall-cards" role="tabpanel" aria-labelledby="wall-tab-${state.recognitionTab}">
          ${list.length ? `<div class="wall-grid">${list.map(thankCard).join('')}</div>` : empty(state.recognitionTab === 'pending' ? tr('Không có thiệp công khai nào đang chờ kiểm duyệt.', 'No public cards pending approval.') : tr('Chưa có thiệp tri ân nào trong mục này.', 'No cards in this view yet.'))}
        </div>
      </section>
    `;
  }
  function thankCard(c) {
    const u = currentUser();
    const st = c.status || 'approved';
    const isPublic = c.visibility === 'public';
    const frost = c.recipient === u.id && c.sender !== u.id && !c.opened.includes(u.id) && st === 'approved';
    const canMod = canModerateCard(c, u);
    const recipient = personName(c.recipient);
    const sender = personName(c.sender);
    const [statusIcon, statusLabel] = st === 'pending'
      ? ['clock', tr('Chờ duyệt tường công khai', 'Pending public review')]
      : st === 'rejected'
        ? ['close', tr('Từ chối đăng tường', 'Rejected for public wall')]
        : isPublic ? ['eye', S.common.public] : ['lock', S.common.private];
    const reactions = [
      ['hearts', 'heart', S.recognition.heart],
      ['claps', 'clap', S.recognition.clap]
    ];
    const ccBccMetaHtml = typeof window !== 'undefined' && typeof window.renderCcBccMeta === 'function'
      ? window.renderCcBccMeta(c, u, { kind: 'cards', compact: true })
      : '';

    return `<article id="card-${c.id}" class="thank-card ${frost ? 'frosted' : ''}" data-card="${c.id}" data-value="${Number(c.value)}">
      <div class="frost-content" ${frost ? 'aria-hidden="true" inert' : ''}>
        <div class="wall-note-meta">
          <span class="wall-value">${icon(['users','shield','sprout','heartHand'][c.value], 'sm')}${esc(S.recognition.values[c.value])}</span>
          <span class="wall-note-status" data-status="${st}">${icon(statusIcon, 'sm')}${esc(statusLabel)}</span>
        </div>
        <div class="wall-note-recipient">
          ${avatar(c.recipient)}
          <span><small>${esc(S.common.to)}</small><strong>${esc(recipient)}</strong></span>
        </div>
        <div class="wall-note-art">
          ${renderCardArtwork(c.design, c.message, recipient, sender, c.value)}
        </div>
        ${ccBccMetaHtml}
        <footer class="wall-note-footer">
          <div class="wall-note-sender">
            ${avatar(c.sender, 'sm')}
            <span><strong>${esc(sender)}</strong><time datetime="${esc(c.date)}">${shortDate(c.date)}</time></span>
          </div>
          ${isPublic && st === 'approved' ? `<div class="wall-reactions">
            ${reactions.map(([kind, reactionIcon, label]) => {
              const active = c[kind].includes(u.id);
              return `<button type="button" class="reaction ${active ? 'active' : ''}" data-action="react-card" data-id="${c.id}" data-kind="${kind}" aria-label="${esc(label)}, ${c[kind].length}" aria-pressed="${active}">
                ${icon(reactionIcon, 'sm')}<span class="num">${c[kind].length}</span>
              </button>`;
            }).join('')}
          </div>` : ''}
        </footer>
        ${canMod ? `
          <div class="wall-mod-actions">
            <button type="button" class="btn danger" data-action="reject-card" data-id="${c.id}">${icon('close','sm')} ${tr('Từ chối', 'Reject')}</button>
            <button type="button" class="btn primary" data-action="approve-card" data-id="${c.id}">${icon('checkCircle','sm')} ${tr('Duyệt lên tường', 'Approve to Wall')}</button>
          </div>
        ` : ''}
      </div>
      ${frost ? `<button type="button" class="frost-overlay" data-action="reveal-card" data-id="${c.id}">
        <span class="wall-envelope" aria-hidden="true">${icon('heartHand', 'lg')}</span>
        <strong>${esc(S.recognition.open)}</strong>
      </button>` : ''}
    </article>`;
  }
