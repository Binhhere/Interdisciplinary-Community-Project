function anonymousLookupKeyMarkup(t) {
  const showKey = Boolean(state.ticketLookupKey && (state.justCreatedTicket === t.id || state.ticketLookupNoticeId === t.id || state.ticketLookupNoticeId === t.code));
  if (!t?.anonymous || (!showKey && t.viewerScope !== 'owner')) return '';
  return `<section class="notice success stack-sm" id="ticket-lookup-receipt" role="status">
    <strong>${esc(tr('Khóa tra cứu', 'Private lookup key'))}</strong>
    ${showKey ? `<input id="ticket-lookup-key-value" class="num" type="text" value="${esc(state.ticketLookupKey)}" aria-label="${esc(tr('Khóa tra cứu', 'Private lookup key'))}" readonly autocomplete="off"><button type="button" class="btn ghost" data-action="copy-ticket-lookup-key">${icon('copy','sm')}${esc(tr('Sao chép khóa', 'Copy key'))}</button>` : ''}
    ${t.viewerScope === 'owner' ? `<button type="button" class="btn ghost" id="ticket-lookup-renew" data-action="ticket-lookup-renew" data-id="${esc(t.id)}">${esc(tr('Cấp lại khóa tra cứu', 'Reissue lookup key'))}</button>` : ''}
    ${showKey ? `<span class="small">${esc(tr('Lưu mã phiếu và khóa tra cứu ở nơi an toàn. Khóa cũ hết hiệu lực khi cấp khóa mới.', 'Keep the ticket ID and lookup key somewhere safe. Issuing a new key disables the previous one.'))}</span>` : ''}
  </section>`;
}

function openTicketTimelineSheet(id) {
    const t = db?.tickets.find(x => x.id === id);
    const u = currentUser();
    if (!t) return;
    const visibleHistory = (t.history || []).filter(h => canViewPriority(u) || h.event !== 'eventPriority');
    openBottomSheet({
      id: 'ticket-timeline',
      title: tr(`Tiến trình ${t.code}`, `Timeline ${t.code}`),
      bodyHtml: `
        <div class="mb16">${ticketStepperMarkup(t)}</div>
        <div class="m-flat-list">
          ${visibleHistory.length ? visibleHistory.map(h => `
            <div class="m-flat-row" style="cursor:default">
              <span class="m-flat-ico">${icon('clock', 'sm')}</span>
              <span class="m-flat-body">
                <span class="m-flat-top"><span class="m-flat-code num">${dateLabel(h.date)}</span></span>
                <strong class="m-flat-title">${esc(tx(h.note) || S.tickets[h.event] || h.event)}</strong>
                <span class="m-flat-meta"><span>${h.actor ? esc(personName(h.actor)) : tr('Hệ thống', 'System')}</span></span>
              </span>
            </div>
          `).join('') : `<p class="small muted">${tr('Chưa có lịch sử cập nhật.', 'No history updates yet.')}</p>`}
        </div>
      `
    });
  }

  function renderTicketDetailMobile(t, u, token) {
    const canSeeInternal = canViewInternalNotes(t, u);
    const canAddInternal = canAddInternalNote(t, u);
    if (!canSeeInternal) state.ticketDetailTab = 'public';
    const activeTab = canSeeInternal && state.ticketDetailTab === 'internal' ? 'internal' : 'public';
    const internalList = visibleInternalNotes(t, u);
    const s = ticketSla(t), sender = isTicketSender(t, u, token), handler = canProcessTicket(t, u), canReply = canMutateTicket(t, u, 'reply', token);
    const canRateAsOwner = sender && !(t.anonymous && confidential(u)) && !(hrStaff(u) && t.creator !== u.id);
    const showRatingForm = canRateAsOwner && ((t.pendingClosure && t.status !== 'done') || (t.status === 'done' && !t.csat && !t.autoClosed && typeof isServerBackedTicket === 'function' && isServerBackedTicket(t)));
    const pDept = S.tickets.depts[t.primaryDept] || S.tickets.depts.HR;
    const isReq = (t.ticketType || 'request') === 'request';
    const showPrio = isReq && canViewPriority(u);
    const showDeptReceive = canDeptReceiveTicket(t, u);
    const cw = ticketClosureWindow(t);
    const escInfo = ticketEscalationInfo(t);
    const rightHtml = `
      <button type="button" class="m-icon-btn" data-action="copy-code" data-code="${esc(t.code)}" aria-label="${esc(tr(`Sao chép mã ${t.code}`, `Copy code ${t.code}`))}">${icon('copy', 'sm')}</button>
    `;

    return `
      <div class="m-detail-page">
        ${mSubpageHeader({ title: t.code, fallback: 'tickets', rightHtml })}
        ${state.justCreatedTicket === t.id ? `
          <div class="m-pad" style="background:var(--st-green-bg);color:var(--st-green-fg);border-bottom:1px solid var(--st-green-bd)">
            <strong>${esc(fmt(S.tickets.sent, { code: t.code }))}</strong>
            ${t.anonymous && !state.ticketLookupKey ? `<div class="small mt4">${esc(S.tickets.keepCode)}</div>` : ''}
          </div>
        ` : ''}
        ${anonymousLookupKeyMarkup(t)}
        <div class="m-pad" style="background:var(--surface);border-bottom:1px solid var(--line)">
          <div class="row gap8 wrap items-center mb8">
            ${ticketStatusCellBadge(t)}
            ${ticketTypeBadge(t)}
            ${t.anonymous ? `<span class="badge st-violet">${icon('lock', 'xs')}${esc(S.tickets.anonymous)}</span>` : ''}
          </div>
          <h2 style="margin:0 0 8px;font-size:var(--fs-h3);line-height:var(--lh-snug)">${esc(tx(t.title))}</h2>
          <p style="margin:0;font-size:var(--fs-body);line-height:var(--lh-relaxed);color:var(--ink);white-space:pre-line">${esc(tx(t.body))}</p>
          ${renderServiceMetaBox(t)}
          ${t.attachments?.length ? `
            <div class="file-list mt12">
              ${t.attachments.map((f, i) => `
                <button type="button" class="file-item" data-action="ticket-attachment" data-id="${t.id}" data-index="${i}">
                  ${icon('file', 'sm')}<span class="grow">${esc(f.name)}</span>${icon('download', 'sm')}
                </button>
              `).join('')}
            </div>
          ` : ''}
        </div>

        <div class="ticket-mobile-progress">${ticketStepperMarkup(t)}</div>
        <button type="button" class="m-flat-row" data-action="m-open-ticket-timeline" data-id="${esc(t.id)}">
          <span class="m-flat-ico">${icon('clock', 'sm')}</span>
          <span class="m-flat-body">
            <span class="m-flat-meta"><span>${esc(slaInlineMarkup(t, s).replace(/<[^>]+>/g, ''))}</span><strong>${tr('Xem lịch sử', 'View history')}</strong></span>
          </span>
        </button>

        ${escInfo && escInfo.level >= 2 ? `<div class="m-pad" style="background:var(--st-red-bg);color:var(--st-red-fg);border-bottom:1px solid var(--st-red-bd)"><strong>${esc(escInfo.label)}:</strong> ${esc(escInfo.detail)}</div>` : ''}
        ${s.frozen ? `<div class="m-pad" style="background:var(--soft);border-bottom:1px solid var(--line)">${icon('snow', 'xs')} <span>${esc(S.tickets.frozen)}${t.pauseReason ? ` — ${esc(t.pauseReason)}` : ''}</span></div>` : ''}

        <div class="m-section-gap"></div>
        <div class="m-section-head"><h3>${tr('Thông tin xử lý', 'Processing Details')}</h3></div>
        <div class="m-flat-list">
          <div class="m-flat-row" style="min-height:46px;cursor:default">
            <span class="m-flat-body"><span class="m-flat-meta"><span>${tr('Người gửi', 'Requester')}</span><strong style="color:var(--ink)">${esc(t.anonymous ? S.tickets.anonymousSender : personName(t.creator))}</strong></span></span>
          </div>
          <div class="m-flat-row" style="min-height:46px;cursor:default">
            <span class="m-flat-body"><span class="m-flat-meta"><span>${tr('Phân loại · Chủ trì', 'Category · Lead Dept')}</span><strong style="color:var(--ink)">${esc(serviceTypeLabel(t))} · ${esc(pDept)}</strong></span></span>
          </div>
          <div class="m-flat-row" style="min-height:46px;cursor:default">
            <span class="m-flat-body"><span class="m-flat-meta"><span>${tr('Phụ trách', 'Assignee')}</span><strong style="color:var(--ink)">${esc(t.assignee ? personName(t.assignee) : tr('Chờ phân công', 'Unassigned'))}</strong></span></span>
          </div>
          ${showPrio ? `
            <div class="m-flat-row" style="min-height:46px;cursor:default">
              <span class="m-flat-body"><span class="m-flat-meta"><span>${tr('Mức ưu tiên', 'Priority')}</span><strong style="color:var(--ink)">${esc(S.tickets.priorities[t.priority === 'high' ? 'high' : 'normal'])}</strong></span></span>
            </div>
          ` : ''}
          ${(!t.anonymous && Array.isArray(t.cc) && t.cc.length > 0) ? `
            <div class="m-flat-row" style="min-height:46px;cursor:default">
              <span class="m-flat-body"><span class="m-flat-meta"><span>${tr('CC đồng nhận', 'CC Recipients')}</span><strong style="color:var(--ink)">${esc(t.cc.map(cid => personName(cid)).join(', '))}</strong></span></span>
            </div>
          ` : ''}
          ${t.linkedChatId ? `
            <div class="m-flat-row" style="min-height:46px;cursor:default">
              <span class="m-flat-body"><span class="m-flat-meta"><span>${tr('Nguồn tạo phiếu', 'Source')}</span><strong style="color:var(--ink)" class="num">${esc(tr(`Chat HR (${t.linkedChatId})`, `HR Chat (${t.linkedChatId})`))}</strong></span></span>
            </div>
          ` : ''}
        </div>

        ${(handler && t.status !== 'done') || showDeptReceive ? `
          <div class="m-section-gap"></div>
          <div class="m-section-head"><h3>${tr('Thao tác &amp; Điều phối', 'Actions &amp; Routing')}</h3></div>
          <div class="m-pad stack gap10" style="background:var(--surface)">
            ${showDeptReceive ? `<button type="button" class="btn primary w100" data-action="dept-receive-ticket" data-id="${t.id}">${icon('checkCircle', 'sm')}<span>${esc(S.tickets.deptReceiveBtn)}</span></button>` : ''}
            ${handler && t.status !== 'done' ? `
              ${(!t.received || t.status === 'new') ? `
                <div class="triage-box">
                  <div class="field mb10"><label for="triage-primary-dept">${S.tickets.primaryDept}</label><select id="triage-primary-dept" ${t.anonymous ? 'disabled' : ''}>${Object.entries(S.tickets.depts).map(([k, lbl]) => `<option value="${k}" ${(t.primaryDept || 'HR') === k ? 'selected' : ''}>${esc(lbl)}</option>`).join('')}</select></div>
                  <div class="field mb12"><label for="triage-assignee">${S.tickets.handler}</label><select id="triage-assignee">${db.people.filter(p => canAssignTicket(t, p.id)).map(p => `<option value="${p.id}" ${(t.assignee || u.id) === p.id ? 'selected' : ''}>${esc(tx(p.name))} (${esc(generalRoleTitle(p))})</option>`).join('')}</select></div>
                  <button type="button" class="btn primary w100" data-action="complete-triage" data-id="${t.id}">${icon('checkCircle', 'sm')}<span>${tr('Tiếp nhận &amp; Phân loại', 'Intake &amp; Triage')}</span></button>
                </div>
              ` : ''}
              ${canAssignTicket(t, u.id) && t.assignee !== u.id ? btn(tr('⚡ Nhận thụ lý phiếu', '⚡ Claim ticket'), 'claim-ticket', 'bolt', 'ghost w100', `data-id="${t.id}"`) : ''}
              ${showPrio ? `
                <div class="priority-toggle-group" role="group" aria-label="${S.tickets.priority}">
                  ${['normal', 'high'].map(k => {
                    const active = (t.priority === 'high' ? 'high' : 'normal') === k;
                    return `<button type="button" class="priority-toggle-opt ${active ? `active is-${k}` : ''}" data-action="set-ticket-priority" data-id="${t.id}" data-priority="${k}" aria-pressed="${active}"><span>${esc(S.tickets.priorities[k])}</span></button>`;
                  }).join('')}
                </div>
              ` : ''}
              <div class="row gap8">
                <select id="assign-person" class="grow">${db.people.filter(p => canAssignTicket(t, p.id)).map(p => `<option value="${p.id}" ${p.id === t.assignee ? 'selected' : ''}>${esc(tx(p.name))}</option>`).join('')}</select>
                ${btn(tr('Giao', 'Assign'), 'assign-ticket', 'user', '', `data-id="${t.id}"`)}
              </div>
              <button type="button" class="btn ghost w100" data-action="toggle-assign-dept" data-id="${t.id}">${icon('user', 'sm')}<span>${state.deptCoordOpen ? tr('Thu gọn điều phối', 'Hide routing') : S.tickets.assignDeptBtn}</span></button>
              ${state.deptCoordOpen ? renderAssignDeptInline(t) : ''}
              <div class="stack-sm">
                ${['new', 'assigned'].includes(t.status) ? btn(tr('Bắt đầu xử lý', 'Start processing'), 'ticket-state', 'clock', 'primary w100', `data-id="${t.id}" data-status="progress"`) : ''}
                ${t.status === 'progress' && !t.slaPaused ? btn(S.tickets.pauseSlaBtn, 'pause-sla', 'snow', 'ghost w100', `data-id="${t.id}"`) : ''}
                ${(t.status === 'waiting' || t.slaPaused) ? btn(S.tickets.resumeSlaBtn, 'resume-sla', 'play', 'ghost w100', `data-id="${t.id}"`) : ''}
                ${t.status !== 'waiting' && !t.pendingClosure ? btn(S.tickets.completeBtn, 'request-close-ticket', 'checkCircle', 'primary w100', `data-id="${t.id}"`) : ''}
              </div>
            ` : ''}
          </div>
        ` : ''}

        ${t.status === 'done' || t.pendingClosure ? `
          <div class="m-section-gap"></div>
          <div class="m-section-head"><h3>${tr('Đánh giá dịch vụ (CSAT)', 'Service Rating (CSAT)')}</h3></div>
          <div class="m-pad" style="background:var(--surface)">
            ${t.status === 'done' && !showRatingForm ? `
              ${t.autoClosed && !t.csat ? `<div class="notice">${icon('clock', 'sm')}<span>${esc(S.tickets.closureAutoDoneNotice)}</span></div>` : `
                <div class="row gap8 items-center">${[1, 2, 3, 4, 5].map(n => `<span class="${n <= (t.csat || 0) ? 'csat-star-filled' : 'csat-star-empty'}">${icon('star', 'md')}</span>`).join('')}<strong>${t.csat ? fmt(S.tickets.star, { n: t.csat }) : S.common.none}</strong></div>
                ${t.csatComment ? `<p class="small muted mt8">${esc(t.csatComment)}</p>` : ''}
              `}
            ` : `
              ${t.status !== 'done' ? `<div class="notice warning mb12">${cw ? esc(fmt(S.tickets.closureAutoNote, { from: dateLabel(cw.requestedAt), deadline: dateLabel(cw.deadline) })) : esc(S.tickets.pendingClose)}</div>` : ''}
              ${showRatingForm ? `
                <form id="rating-form" data-id="${t.id}" novalidate>
                  <input name="rating" type="hidden" value="0">
                  <div class="stars mb12">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="star" data-action="select-rating" data-rating="${n}" aria-label="${fmt(S.tickets.star, { n })}" aria-pressed="false">${icon('star', 'lg')}</button>`).join('')}</div>
                  <div class="field mb12"><textarea id="csat-comment" name="comment" rows="2" maxlength="500" placeholder="${esc(tr('Nhận xét về hỗ trợ...', 'Feedback on support...'))}"></textarea></div>
                  <button type="submit" class="btn primary w100">${icon('checkCircle', 'sm')}${esc(S.tickets.rate)}</button>
                </form>
              ` : ''}
            `}
          </div>
        ` : ''}

        <div class="m-section-gap"></div>
        <div class="m-section-head"><h3>${tr(`Trao đổi (${(t.messages || []).length})`, `Discussion (${(t.messages || []).length})`)}</h3></div>
        ${canSeeInternal ? `
          <div class="m-pad" style="background:var(--surface);padding-bottom:6px">
            <div class="m-seg-wrap" role="tablist">
              <button type="button" role="tab" aria-selected="${activeTab === 'public'}" class="m-seg-btn ${activeTab === 'public' ? 'is-active' : ''}" data-action="ticket-detail-tab" data-tab="public">${esc(S.tickets.publicRepliesTab)} (${(t.messages || []).length})</button>
              <button type="button" role="tab" aria-selected="${activeTab === 'internal'}" class="m-seg-btn ${activeTab === 'internal' ? 'is-active' : ''}" data-action="ticket-detail-tab" data-tab="internal">${esc(S.tickets.internalNotesTab)} (${internalList.length})</button>
            </div>
          </div>
        ` : ''}
        <div class="m-pad stack gap10" style="background:var(--surface)">
          ${activeTab === 'internal' && canSeeInternal ? `
            ${internalList.length ? internalList.map(n => `<div class="message internal-note"><div class="message-head"><strong>${esc(personName(n.author))} · ${tr('Nội bộ', 'Internal')}</strong><span class="muted num">${dateLabel(n.date)}</span></div><p>${esc(tx(n.text))}</p></div>`).join('') : `<p class="small muted text-center">${esc(S.tickets.internalNotesEmpty)}</p>`}
            ${canAddInternal ? `<form id="internal-note-form" data-id="${t.id}" class="stack gap8" novalidate><textarea id="internal-note-input" name="note" rows="2" maxlength="4000" placeholder="${esc(S.tickets.internalNotePlaceholder)}"></textarea><button type="submit" class="btn primary w100">${icon('lock', 'sm')}${esc(S.tickets.internalNoteAdd)}</button></form>` : ''}
          ` : `
            ${(t.messages || []).length ? t.messages.map(m => ticketMessageMarkup(m, t)).join('') : `<p class="small muted text-center">${tr('Chưa có phản hồi trao đổi nào.', 'No replies yet.')}</p>`}
            ${canReply && !t.pendingClosure && t.status !== 'done' ? `
              <form id="ticket-reply-form" data-id="${t.id}" class="stack gap8 mt8" novalidate>
                <textarea id="ticket-reply" name="message" rows="2" maxlength="4000" enterkeyhint="send" placeholder="${esc(S.tickets.replyPlaceholder)}"></textarea>
                <button type="submit" class="btn primary w100">${icon('send', 'sm')}${esc(S.tickets.reply)}</button>
              </form>
            ` : ''}
          `}
        </div>
      </div>
    `;
  }

function renderTicketDetailPage(id) {
    const idUpper = String(id || '').trim().toUpperCase();
    const t = db?.tickets.find(x => x.id === id || x.code === idUpper);
    const u = currentUser();
    const token = state.ticketToken;
    if (!t) {
      const hasHttpOrigin = typeof hasHttpPortalOrigin === 'function' ? hasHttpPortalOrigin() : (typeof isTicketPortalHttpMode === 'function' && isTicketPortalHttpMode());
      if (u && id && hasHttpOrigin && typeof hydrateTicketDetailFromServer === 'function') {
        const key = `${u.id}:${id}:${token ? String(token).trim().toUpperCase() : ''}`;
        if (typeof ticketSyncState !== 'undefined' && ticketSyncState.failedDetailKey !== key && ticketSyncState.apiAvailable !== false) {
          hydrateTicketDetailFromServer(id, token);
          return `
            <div class="subpage-container">
              ${backRow(tr('Chi tiết phiếu', 'Ticket Details'), 'tickets')}
              <div class="panel panel-pad"><p class="muted">${esc(tr('Đang tải thông tin phiếu…', 'Loading ticket details…'))}</p></div>
            </div>
          `;
        }
      }
      toast(S.common.notFound, true);
      go('tickets');
      return '';
    }
    if (!canReadTicket(t, u, token)) {
      toast(S.common.denied, true);
      go('tickets');
      return '';
    }
    if (typeof hydrateTicketDetailIfStale === 'function') hydrateTicketDetailIfStale(t);
    if (state.currentTicket !== t.id) {
      state.deptCoordOpen = false;
      state.ticketDetailTab = 'public';
      if (state.justCreatedTicket !== t.id) state.justCreatedTicket = null;
    }
    state.currentTicket = t.id;
    if (typeof isMobileShell === 'function' && isMobileShell()) {
      return renderTicketDetailMobile(t, u, token);
    }
    const canSeeInternal = canViewInternalNotes(t, u);
    const canAddInternal = canAddInternalNote(t, u);
    if (!canSeeInternal) state.ticketDetailTab = 'public';
    const activeTab = canSeeInternal && state.ticketDetailTab === 'internal' ? 'internal' : 'public';
    const internalList = visibleInternalNotes(t, u);
    const s = ticketSla(t), sender = isTicketSender(t, u, token), handler = canProcessTicket(t, u), canReply = canMutateTicket(t, u, 'reply', token);
    const canRateAsOwner = sender && !(t.anonymous && confidential(u)) && !(hrStaff(u) && t.creator !== u.id);
    const showRatingForm = canRateAsOwner && ((t.pendingClosure && t.status !== 'done') || (t.status === 'done' && !t.csat && !t.autoClosed && typeof isServerBackedTicket === 'function' && isServerBackedTicket(t)));
    const pDept = S.tickets.depts[t.primaryDept] || S.tickets.depts.HR;
    const suppDepts = (t.supportingDepts || []).map(d => S.tickets.depts[d] || d);
    const tType = ['request', 'complaint', 'report'].includes(t.ticketType) ? t.ticketType : 'request';
    const isReq = tType === 'request';
    const showPrio = isReq && canViewPriority(u);
    const showDeptReceive = canDeptReceiveTicket(t, u);
    const visibleHistory = (t.history || []).filter(h => canViewPriority(u) || h.event !== 'eventPriority');
    const cw = ticketClosureWindow(t);
    const escInfo = ticketEscalationInfo(t);

    return `
      <div class="subpage-container">
        ${backRow(tr(`Chi tiết ${t.code}`, `Ticket ${t.code}`), 'tickets')}

        <!-- Compact Header & Lifecycle Stepper -->
        <div class="panel panel-pad mb20">
          ${state.justCreatedTicket === t.id ? `
            <div class="notice success between wrap gap12 mb16" role="status">
              <div class="stack-sm">
                <strong>${esc(fmt(S.tickets.sent, { code: t.code }))}</strong>
                ${t.anonymous && !state.ticketLookupKey ? `<span class="small">${esc(S.tickets.keepCode)}</span>` : ''}
              </div>
              ${btn(S.common.copy, 'copy-code', 'copy', 'ghost', `data-code="${t.code}"`)}
            </div>
          ` : ''}
          ${anonymousLookupKeyMarkup(t)}
          <div class="ticket-header-strip mb12">
            <div class="between wrap gap12 items-center mb10">
              <div class="row gap8 items-center wrap">
                ${statusBadge(t)}
                ${ticketTypeBadge(t)}
                ${priorityBadge(t, u)}
                <strong class="ticket-code num">${esc(t.code)}</strong>
                <span class="badge st-slate">${esc(serviceTypeLabel(t))}</span>
                ${t.anonymous ? `<span class="badge st-slate">${icon('lock','sm')}${S.tickets.anonymous} (${t.anonymousRecipient==='HR_MANAGER'?tr('Trưởng phòng HR','HR Manager'):'HR Pool'})</span>` : ''}
              </div>
              ${t.csat ? `<span class="small muted">${S.tickets.csatLabel}: <strong>${fmt(S.tickets.star, { n: t.csat })}</strong></span>` : ''}
            </div>
            <h2 class="ticket-detail-title">${esc(tx(t.title))}</h2>
          </div>
          ${ticketStepperMarkup(t)}
        </div>

        <!-- 2-Column Layout: Dossier Left (65%) + Feedback & HR Actions Right (35%) -->
        <div class="detail-layout">
          <div class="detail-main">
            <!-- Dossier Card 1: Metadata + Body + Service Meta + Attachments -->
            <div class="dossier-card">
              <div class="dossier-card-head">
                <span>${tr('Nội dung phiếu', 'Ticket Details')}</span>
                <span class="ticket-code num">${esc(t.code)}</span>
              </div>
              <div class="dossier-meta-grid">
                <div class="dossier-meta-row">
                  <span class="dossier-meta-label">${tr('Người gửi:', 'Requester:')}</span>
                  <span class="dossier-meta-value">${esc(t.anonymous ? S.tickets.anonymousSender : personName(t.creator))}</span>
                </div>
                <div class="dossier-meta-row">
                  <span class="dossier-meta-label">${S.tickets.primaryDept}:</span>
                  <span class="dossier-meta-value"><strong>${esc(pDept)}</strong></span>
                </div>
                <div class="dossier-meta-row">
                  <span class="dossier-meta-label">${S.tickets.created}:</span>
                  <span class="dossier-meta-value num">${dateLabel(t.created)}</span>
                </div>
                <div class="dossier-meta-row">
                  <span class="dossier-meta-label">${S.tickets.sla}:</span>
                  <span class="dossier-meta-value">${slaMarkup(t)}</span>
                </div>
                ${showPrio ? `
                  <div class="dossier-meta-row">
                    <span class="dossier-meta-label">${S.tickets.priority}:</span>
                    <span class="dossier-meta-value"><strong>${esc(S.tickets.priorities[t.priority === 'high' ? 'high' : 'normal'])}</strong></span>
                  </div>
                ` : ''}
                ${t.pendingClosure && cw ? `
                  <div class="dossier-meta-row">
                    <span class="dossier-meta-label">${S.tickets.closureLimitLabel}:</span>
                    <span class="dossier-meta-value"><span class="num">${dateLabel(cw.deadline)}</span> <span class="badge ${cw.remaining <= 1 ? 'st-red' : 'st-amber'}">${cw.remaining <= 0 ? tr('Hôm nay', 'Today') : tr(`Còn ${cw.remaining}/${cw.limit} ngày`, `${cw.remaining}/${cw.limit}d left`)}</span></span>
                  </div>
                ` : ''}
                ${t.status === 'done' && t.autoClosed ? `
                  <div class="dossier-meta-row">
                    <span class="dossier-meta-label">${tr('Đóng phiếu:', 'Closure:')}</span>
                    <span class="dossier-meta-value"><span class="badge st-slate">${S.tickets.closureAutoBadge}</span></span>
                  </div>
                ` : ''}
                ${t.lockedAt ? `
                  <div class="dossier-meta-row">
                    <span class="dossier-meta-label">${tr('Hoàn thành:', 'Completed:')}</span>
                    <span class="dossier-meta-value num">${dateLabel(t.lockedAt)}</span>
                  </div>
                ` : ''}
                ${(!t.anonymous && Array.isArray(t.cc) && t.cc.length > 0) ? `
                  <div class="dossier-meta-row">
                    <span class="dossier-meta-label">${tr('CC đồng nhận:', 'CC Recipients:')}</span>
                    <span class="dossier-meta-value">${t.cc.map(cid => `<span class="badge st-slate mr4">${esc(personName(cid))}</span>`).join('')}</span>
                  </div>
                ` : ''}
                ${t.linkedChatId ? `
                  <div class="dossier-meta-row">
                    <span class="dossier-meta-label">${tr('Nguồn tạo phiếu:', 'Origin:')}</span>
                    <span class="dossier-meta-value"><span class="badge st-blue num">${icon('users', 'xs')} ${esc(tr(`Chat trực tiếp HR (${t.linkedChatId})`, `Live HR Chat (${t.linkedChatId})`))}</span></span>
                  </div>
                ` : ''}
              </div>
              ${escInfo && escInfo.level >= 2 ? `<div class="notice warning mb12" style="background:var(--st-red-bg);border-color:var(--st-red-bd);color:var(--st-red-fg)"><strong>${esc(escInfo.label)}:</strong> ${esc(escInfo.detail)}</div>` : ''}
              ${s.frozen ? `<div class="freeze-note mb12">${icon('snow')}<span>${esc(S.tickets.frozen)}${t.pauseReason ? ` — ${esc(t.pauseReason)}` : ''}</span></div>` : ''}
              ${s.soon && s.remaining > 0 ? `<div class="notice mb12">${esc(fmt(S.tickets.soonMessage, { n: s.remaining }))}</div>` : ''}
              ${s.soon && s.remaining === 0 ? `<div class="notice warning mb12">${S.tickets.dueToday}</div>` : ''}

              <div class="dossier-body">
                <p class="dossier-body-text">${esc(tx(t.body))}</p>
              </div>

              ${renderServiceMetaBox(t)}

              ${t.attachments?.length ? `
                <div class="file-list mt16">
                  ${t.attachments.map((f, i) => `
                    <button type="button" class="file-item" data-action="ticket-attachment" data-id="${t.id}" data-index="${i}">
                      ${icon('file', 'sm')}<span class="grow">${esc(f.name)}</span>${icon('download', 'sm')}
                    </button>
                  `).join('')}
                </div>
              ` : ''}
            </div>

            <!-- Dossier Card 2: Processing & Dept Coordination -->
            <div class="dossier-card">
              <div class="dossier-card-head">
                <span>${S.tickets.routingTitle}</span>
                <span class="badge ${t.received ? 'st-green' : 'st-amber'}">${t.received ? S.tickets.received : S.tickets.waitingReceive}</span>
              </div>
              <div class="dossier-meta-grid">
                <div class="dossier-meta-row">
                  <span class="dossier-meta-label">${tr('Người xử lý:', 'Handler:')}</span>
                  <span class="dossier-meta-value"><strong>${esc(t.assignee ? personName(t.assignee) : tr('Đang chờ phân công', 'Unassigned'))}</strong></span>
                </div>
                <div class="dossier-meta-row">
                  <span class="dossier-meta-label">${S.tickets.supportingDepts}:</span>
                  <span class="dossier-meta-value">${suppDepts.length ? suppDepts.map(d => `<span class="badge st-slate mr4">${esc(d)}</span>`).join('') : `<span class="muted">${tr('Không có', 'None')}</span>`}</span>
                </div>
                ${t.receivedAt ? `
                  <div class="dossier-meta-row">
                    <span class="dossier-meta-label">${tr('HR tiếp nhận:', 'HR Received:')}</span>
                    <span class="dossier-meta-value num">${dateLabel(t.receivedAt)} (${esc(personName(t.receivedBy))})</span>
                  </div>
                ` : ''}
                ${t.primaryDept !== 'HR' ? `
                  <div class="dossier-meta-row">
                    <span class="dossier-meta-label">${tr('Tiếp nhận đơn vị:', 'Dept Intake:')}</span>
                    <span class="dossier-meta-value">${t.deptReceived ? `<span class="badge st-green">${S.tickets.deptReceived}</span>` : `<span class="badge st-amber">${S.tickets.deptWaitingReceive}</span>`}</span>
                  </div>
                ` : ''}
                <div class="dossier-meta-row">
                  <span class="dossier-meta-label">${tr('Cam kết SLA:', 'SLA Commitment:')}</span>
                  <span class="dossier-meta-value small" style="color:var(--${s.hard < 0 ? 'danger' : 'muted'})">${s.hard < 0 ? S.tickets.hardLate : fmt(S.tickets.hardCap, { n: s.hard })}</span>
                </div>
                ${canSeeInternal && t.routingNote ? `
                  <div class="dossier-meta-row">
                    <span class="dossier-meta-label">${tr('Ghi chú điều phối:', 'Routing Note:')}</span>
                    <span class="dossier-meta-value small">${esc(t.routingNote)}</span>
                  </div>
                ` : ''}
              </div>
              ${visibleHistory.length ? `
                <div class="audit-history mt12">
                  ${visibleHistory.map(h => `
                    <div class="audit-item row gap8 items-center small muted mb6">
                      ${icon('clock', 'xs')}
                      <span class="num">${dateLabel(h.date)}</span>
                      <span>—</span>
                      <strong>${h.actor ? esc(personName(h.actor)) : tr('Hệ thống', 'System')}:</strong>
                      <span>${esc(tx(h.note) || S.tickets[h.event] || h.event)}</span>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
            </div>

            <!-- Dossier Card 3: CSAT Rating Form or Read-Only Result -->
            ${t.status === 'done' || t.pendingClosure ? `
              <div class="dossier-card">
                <div class="dossier-card-head">
                  <span>${tr('Đánh giá dịch vụ (CSAT)', 'Service Rating (CSAT)')}</span>
                  ${t.status === 'done'
                    ? `<span class="badge ${t.autoClosed ? 'st-slate' : 'st-green'}">${t.autoClosed ? S.tickets.closureAutoBadge : tr('Đã đóng', 'Closed')}</span>`
                    : `<span class="badge ${cw && cw.remaining <= 1 ? 'st-red' : 'st-amber'}">${cw ? (cw.remaining <= 0 ? tr('Hạn hôm nay', 'Due today') : tr(`Còn ${cw.remaining}/${cw.limit} ngày · ${dateLabel(cw.deadline)}`, `${cw.remaining}/${cw.limit}d left · ${dateLabel(cw.deadline)}`)) : tr('Chờ đánh giá', 'Pending rating')}</span>`
                  }
                </div>
                ${t.status === 'done' && !showRatingForm ? `
                  ${t.autoClosed && !t.csat ? `
                    <div class="notice">${icon('clock', 'sm')}<span>${S.tickets.closureAutoDoneNotice}</span></div>
                  ` : `
                    <div class="row gap12 items-center wrap">
                      <div class="csat-display-stars" aria-label="${t.csat ? fmt(S.tickets.star, { n: t.csat }) : S.common.none}">
                        ${[1, 2, 3, 4, 5].map(n => `<span class="${n <= (t.csat || 0) ? 'csat-star-filled' : 'csat-star-empty'}">${icon('star', 'md')}</span>`).join('')}
                      </div>
                      <strong>${t.csat ? fmt(S.tickets.star, { n: t.csat }) : S.common.none}</strong>
                      <span class="caption muted">${S.tickets.locked}</span>
                    </div>
                    ${t.csatComment ? `<div class="csat-comment-box">${esc(t.csatComment)}</div>` : ''}
                  `}
                ` : `
                  ${t.status !== 'done' ? `<div class="notice warning mb12">${cw ? esc(fmt(S.tickets.closureAutoNote, { from: dateLabel(cw.requestedAt), deadline: dateLabel(cw.deadline) })) : S.tickets.pendingClose}</div>` : ''}
                  ${showRatingForm ? `
                    <form id="rating-form" data-id="${t.id}" novalidate>
                      <p class="small muted">${S.tickets.rateHelp}</p>
                      <input name="rating" type="hidden" value="0">
                      <div class="stars mt10 mb12">
                        ${[1, 2, 3, 4, 5].map(n => `
                          <button type="button" class="star" data-action="select-rating" data-rating="${n}" aria-label="${fmt(S.tickets.star, { n })}" aria-pressed="false">${icon('star', 'lg')}</button>
                        `).join('')}
                      </div>
                      <div class="field mb12">
                        <label for="csat-comment">${tr('Nhận xét (tùy chọn)', 'Comment (optional)')}</label>
                        <textarea id="csat-comment" name="comment" rows="2" maxlength="500" placeholder="${esc(tr('Nhận xét về hỗ trợ...', 'Feedback on support...'))}"></textarea>
                      </div>
                      <button type="submit" class="btn primary">${icon('checkCircle', 'sm')}${S.tickets.rate}</button>
                    </form>
                  ` : ''}
                `}
              </div>
            ` : ''}
          </div>

          <!-- Right Column: Feedback & HR Actions -->
          <aside class="detail-aside">
            <!-- Card 1: Phản hồi & Trao đổi -->
            <div class="context-card">
              <div class="context-card-title">
                <span>${tr('Trao đổi', 'Discussion')}</span>
                <span class="badge st-slate">${(t.messages||[]).length}</span>
              </div>
              ${canSeeInternal ? `
                <div class="detail-stream-tabs mb12" role="tablist">
                  <button type="button" role="tab" aria-selected="${activeTab === 'public'}" class="detail-stream-tab ${activeTab === 'public' ? 'active' : ''}" data-action="ticket-detail-tab" data-tab="public">
                    ${icon('send', 'sm')}<span>${S.tickets.publicRepliesTab}</span><span class="badge st-slate">${(t.messages||[]).length}</span>
                  </button>
                  <button type="button" role="tab" aria-selected="${activeTab === 'internal'}" class="detail-stream-tab ${activeTab === 'internal' ? 'active' : ''}" data-action="ticket-detail-tab" data-tab="internal">
                    ${icon('lock', 'sm')}<span>${S.tickets.internalNotesTab}</span><span class="badge st-amber">${internalList.length}</span>
                  </button>
                </div>
              ` : ''}

              ${activeTab === 'internal' && canSeeInternal ? `
                <div class="internal-banner mb12">
                  ${icon('lock', 'sm')}
                  <span>${esc(S.tickets.internalNotesBadge)}</span>
                </div>
                ${canAddInternal ? `
                  <form id="internal-note-form" data-id="${t.id}" class="aside-compose-box" novalidate>
                    <div class="field">
                      <textarea id="internal-note-input" name="note" rows="3" maxlength="4000" placeholder="${S.tickets.internalNotePlaceholder}"></textarea>
                      <div class="char-counter" id="internal-note-count">(0 / 4000 ${tr('ký tự', 'chars')})</div>
                    </div>
                    <div class="row gap8 mt8" style="justify-content:flex-end">
                      <button type="submit" class="btn primary">${icon('lock', 'sm')}${S.tickets.internalNoteAdd}</button>
                    </div>
                  </form>
                ` : ''}
                <div class="aside-stream-list">
                  ${internalList.length ? internalList.map(n => `
                    <div class="message internal-note">
                      <div class="message-head">
                        <strong>${esc(personName(n.author))} · ${tr('Nội bộ HR', 'HR Internal')}</strong>
                        <span class="muted num">${dateLabel(n.date)}</span>
                      </div>
                      <p>${esc(tx(n.text))}</p>
                    </div>
                  `).join('') : `<p class="small muted text-center" style="padding:12px 0">${esc(S.tickets.internalNotesEmpty)}</p>`}
                </div>
              ` : `
                ${canReply && !t.pendingClosure && t.status !== 'done' ? `
                  <form id="ticket-reply-form" data-id="${t.id}" class="aside-compose-box" novalidate>
                    <div class="field">
                      <textarea id="ticket-reply" name="message" rows="3" maxlength="4000" placeholder="${S.tickets.replyPlaceholder}"></textarea>
                      <div class="char-counter" id="ticket-reply-count">(0 / 4000 ${tr('ký tự', 'chars')})</div>
                    </div>
                    <div class="row gap8 mt8" style="justify-content:flex-end">
                      <button type="submit" class="btn primary">${icon('send', 'sm')}${S.tickets.reply}</button>
                    </div>
                  </form>
                ` : ''}
                <div class="aside-stream-list">
                  ${(t.messages || []).length ? t.messages.map(m => ticketMessageMarkup(m, t)).join('') : `<p class="small muted text-center" style="padding:16px 0">${tr('Chưa có phản hồi trao đổi nào.', 'No replies yet.')}</p>`}
                </div>
              `}
            </div>

            <!-- Card 2: Thao tác & Điều phối HR / Phòng ban -->
            ${(handler && t.status !== 'done') || showDeptReceive ? `
              <div class="context-card">
                <div class="context-card-title">
                  <span>${tr('Thao tác &amp; Điều phối', 'Actions &amp; Routing')}</span>
                </div>
                ${showDeptReceive ? `
                  <div class="mb12">
                    <button type="button" class="btn primary w100" data-action="dept-receive-ticket" data-id="${t.id}">
                      ${icon('checkCircle','sm')}<span>${S.tickets.deptReceiveBtn}</span>
                    </button>
                  </div>
                ` : ''}
                ${handler && t.status !== 'done' ? `
                  ${(!t.received || t.status === 'new') ? `
                    <div class="triage-box mb16">
                      <div class="triage-box-head mb12">
                        <span class="badge st-blue">${icon('filter','xs')} ${tr('Chờ tiếp nhận &amp; phân loại', 'Awaiting intake &amp; triage')}</span>
                      </div>
                      <div class="field mb10">
                        <label for="triage-primary-dept">${S.tickets.primaryDept}</label>
                        <select id="triage-primary-dept" ${t.anonymous ? 'disabled' : ''}>
                          ${Object.entries(S.tickets.depts).map(([k, lbl]) => `<option value="${k}" ${(t.primaryDept || 'HR') === k ? 'selected' : ''}>${esc(lbl)}</option>`).join('')}
                        </select>
                      </div>
                      <div class="field mb12">
                        <label for="triage-assignee">${S.tickets.handler}</label>
                        <select id="triage-assignee">
                          ${db.people.filter(p => canAssignTicket(t, p.id)).map(p => `<option value="${p.id}" ${(t.assignee || u.id) === p.id ? 'selected' : ''}>${esc(tx(p.name))} (${esc(generalRoleTitle(p))})</option>`).join('')}
                        </select>
                      </div>
                      <button type="button" class="btn primary w100" data-action="complete-triage" data-id="${t.id}">
                        ${icon('checkCircle','sm')}<span>${tr('Tiếp nhận &amp; Hoàn tất phân loại', 'Receive &amp; Complete Triage')}</span>
                      </button>
                    </div>
                  ` : ''}
                  ${canAssignTicket(t, u.id) && t.assignee !== u.id ? `
                    <div class="mb12">${btn(tr('⚡ Nhận thụ lý phiếu này', '⚡ Claim this ticket'), 'claim-ticket', 'bolt', 'ghost w100', `data-id="${t.id}"`)}</div>
                  ` : ''}
                  ${showPrio ? `
                    <div class="field mt8">
                      <label>${S.tickets.priority}</label>
                      <div class="priority-toggle-group" role="group" aria-label="${S.tickets.priority}">
                        ${['normal', 'high'].map(k => {
                          const active = (t.priority === 'high' ? 'high' : 'normal') === k;
                          return `
                            <button type="button" class="priority-toggle-opt ${active ? `active is-${k}` : ''}" data-action="set-ticket-priority" data-id="${t.id}" data-priority="${k}" aria-pressed="${active}">
                              <span class="prio-tick">${active ? icon('check', 'xs') : ''}</span>
                              <span>${esc(S.tickets.priorities[k])}</span>
                            </button>
                          `;
                        }).join('')}
                      </div>
                    </div>
                  ` : ''}
                  <div class="field ${showPrio ? 'mt12' : 'mt8'}">
                    <label for="assign-person">${S.tickets.handler}</label>
                    <select id="assign-person">
                      ${db.people.filter(p => canAssignTicket(t, p.id)).map(p => `
                        <option value="${p.id}" ${p.id === t.assignee ? 'selected' : ''}>${esc(tx(p.name))} (${esc(generalRoleTitle(p))})</option>
                      `).join('')}
                    </select>
                  </div>
                  <div class="mt8">${btn(S.tickets.assign, 'assign-ticket', 'user', 'w100', `data-id="${t.id}"`)}</div>
                  <div class="mt12">
                    <button type="button" class="btn ghost w100" data-action="toggle-assign-dept" data-id="${t.id}">
                      ${icon('user','sm')}<span>${state.deptCoordOpen ? tr('Thu gọn điều phối', 'Hide routing') : S.tickets.assignDeptBtn}</span>
                    </button>
                  </div>
                  ${state.deptCoordOpen ? renderAssignDeptInline(t) : ''}
                  ${t.pendingClosure && cw ? `
                    <div class="closure-timer-box ${cw.remaining <= 1 ? 'is-urgent' : ''} mt14">
                      <div class="closure-timer-head">
                        <span>${esc(tr(`Thời hạn đóng phiếu (${cw.limit} ngày)`, `Auto-closure window (${cw.limit}d)`))}</span>
                        <span class="badge ${cw.remaining <= 1 ? 'st-red' : 'st-amber'}">${cw.remaining <= 0 ? tr('Hôm nay', 'Today') : tr(`Còn ${Math.max(0, cw.remaining)}/${cw.limit} ngày`, `${Math.max(0, cw.remaining)}/${cw.limit}d left`)}</span>
                      </div>
                      <div class="closure-timer-bar">
                        <span class="closure-timer-fill" style="width:${Math.max(10, Math.min(100, Math.round(cw.elapsed / cw.limit * 100)))}%"></span>
                      </div>
                      <p class="caption muted">${tr(`Đề nghị: ${dateLabel(cw.requestedAt)} · Tự động đóng: ${dateLabel(cw.deadline)}`, `Requested: ${dateLabel(cw.requestedAt)} · Auto-closes: ${dateLabel(cw.deadline)}`)}</p>
                    </div>
                  ` : ''}
                  <div class="stack-sm mt14">
                    ${['new', 'assigned'].includes(t.status) ? btn(tr('Bắt đầu xử lý', 'Start processing'), 'ticket-state', 'clock', 'primary', `data-id="${t.id}" data-status="progress"`) : ''}
                    ${t.status === 'progress' && !t.slaPaused ? btn(S.tickets.pauseSlaBtn, 'pause-sla', 'snow', 'ghost', `data-id="${t.id}"`) : ''}
                    ${(t.status === 'waiting' || t.slaPaused) ? btn(S.tickets.resumeSlaBtn, 'resume-sla', 'play', 'ghost', `data-id="${t.id}"`) : ''}
                    ${t.status !== 'waiting' && !t.pendingClosure ? btn(S.tickets.completeBtn, 'request-close-ticket', 'checkCircle', 'primary', `data-id="${t.id}"`) : ''}
                  </div>
                ` : ''}
              </div>
            ` : ''}

            <!-- Card 3: Mã tra cứu & QR BYOD -->
            <div class="context-card">
              <div class="context-card-title">
                <span>${S.tickets.lookup}</span>
                <strong class="ticket-code num">${esc(t.code)}</strong>
              </div>
              <div class="qr-wrap mt8 text-center">
                ${qrSvg(t.code, 88)}
              </div>
              <div class="mt12">
                ${btn(S.common.copy, 'copy-code', 'copy', 'w100 ghost', `data-code="${t.code}"`)}
              </div>
            </div>
          </aside>
        </div>
      </div>
    `;
  }

  /* === TICKET LOOKUP PAGE

  /* === TICKET LOOKUP & SCANNER PAGE (UNIFIED ON MOBILE) === */
