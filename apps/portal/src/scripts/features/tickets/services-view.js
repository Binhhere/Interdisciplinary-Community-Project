  function renderHR() {
    const u = currentUser();
    if (typeof isMobileShell === 'function' && isMobileShell()) {
      const segHtml = `
        <div class="m-seg-wrap" role="tablist" aria-label="${esc(tr('Phiếu và dịch vụ Nhân sự', 'Tickets & HR Services'))}">
          <button type="button" class="m-seg-btn" data-action="navigate" data-route="tickets">${esc(usesTicketQueue(u) ? tr('Danh sách phiếu', 'Ticket Queue') : S.tickets.my)}</button>
          <button type="button" class="m-seg-btn is-active" data-action="navigate" data-route="hr" aria-current="page">${tr('Dịch vụ Nhân sự', 'HR Services')}</button>
        </div>
      `;
      const topActions = `
        ${confidential(u) ? `<button type="button" class="m-icon-btn" data-action="sla-report" aria-label="${esc(S.tickets.report)}">${icon('chart', 'sm')}</button>` : ''}
        <button type="button" class="m-icon-btn" data-action="lookup-ticket" aria-label="${esc(tr('Tra cứu mã phiếu', 'Lookup ticket code'))}">${icon('qr', 'sm')}</button>
      `;
      const renderServiceRows = (items) => items.map(s => mFlatRow({
        iconLeft: s.icon,
        title: s.title,
        badgeHtml: s.anonymous ? `<span class="badge st-violet">${icon('lock', 'xs')}${esc(S.common.anonymous)}</span>` : '',
        action: 'new-service-ticket',
        extraAttr: `data-ticket-type="${esc(s.ticketType || 'request')}" data-service="${esc(s.key)}" data-anonymous="${s.anonymous ? 'true' : 'false'}"`
      })).join('');
      return `
        <div class="m-has-fab">
          ${mTopbar({ title: tr('Nhân sự', 'HR'), actionsHtml: topActions, subRowHtml: segHtml })}
          <div class="m-section-head"><h3>${tr('Yêu cầu hỗ trợ', 'Support Requests')}</h3></div>
          <div class="m-flat-list">${renderServiceRows(S.hr.services || [])}</div>
          <div class="m-section-gap"></div>
          <div class="m-section-head"><h3>${tr('Khiếu nại &amp; Báo cáo', 'Complaints &amp; Reports')}</h3></div>
          <div class="m-flat-list">${renderServiceRows(S.hr.channels || [])}</div>
          <div class="m-pad"><div class="notice row gap12">${icon('alert', 'sm')}<span>${tr('Khẩn cấp tại xưởng báo ngay quản lý hoặc HSE.', 'For urgent plant incidents, notify your manager or HSE immediately.')}</span></div></div>
          ${mFab({ label: S.tickets.create, iconName: 'plus', action: 'new-ticket' })}
        </div>
      `;
    }
    const renderCards = (items) => items.map(s => `
      <button type="button" class="hr-service-card ${s.sensitive ? 'is-sensitive' : ''}" data-action="new-service-ticket" data-ticket-type="${s.ticketType || 'request'}" data-service="${s.key}" data-anonymous="${s.anonymous ? 'true' : 'false'}">
        <div class="hr-service-top">
          <span class="hr-service-icon">${icon(s.icon, 'lg')}</span>
          ${s.anonymous ? `<span class="badge st-violet">${icon('lock', 'xs')}${S.common.anonymous}</span>` : ''}
        </div>
        <h3>${esc(s.title)}</h3>
      </button>
    `).join('');
    return `
      <div class="tickets-page-container ticket-services-page">
        ${ticketHeader(u, 'hr')}
        <div class="hr-section-label">${tr('Yêu cầu hỗ trợ', 'Support Requests')}</div>
        <div class="hr-service-grid">${renderCards(S.hr.services || [])}</div>
        <div class="hr-section-label mt24">${tr('Khiếu nại &amp; Báo cáo', 'Complaints &amp; Reports')}</div>
        <div class="hr-service-grid">${renderCards(S.hr.channels || [])}</div>
        <div class="notice mt20 row gap12">${icon('alert')}<span>${tr('Khẩn cấp tại xưởng báo ngay quản lý hoặc HSE.', 'For urgent plant incidents, notify your manager or HSE immediately.')}</span></div>
      </div>
    `;
  }

function claimTicket(id) {
    const t = db?.tickets.find(x => x.id === id);
    const u = currentUser();
    if (!t || !u || !canAssignTicket(t, u.id)) return toast(S.common.denied, true);
    t.assignee = u.id;
    if (t.status === 'new') t.status = 'assigned';
    t.history = t.history || [];
    t.history.push({ date: ENV.businessDate, event: 'eventAssigned', actor: u.id, note: `${u.name} tự nhận thụ lý phiếu.` });
    persist();
    renderPage(true);
    toast(tr(`Đã nhận xử lý phiếu ${t.code}`, `Claimed ticket ${t.code}`));
  }

  function openApplicationForm(jobIndex,type) {
    const u=currentUser(),job=S.jobs[jobIndex];
    if(!u||!job||!['internal','external'].includes(type))return;
    if(isJobExpired(job))return toast(S.recruitment.expiredBlocked,true);
    state.formContext={jobIndex,type};
    go('application-new');
  }

  function openAssignDept(ticketId) {
    const t = db?.tickets.find(x => x.id === ticketId);
    const u = currentUser();
    if (!t || !canProcessTicket(t, u)) return toast(S.common.denied, true);
    state.deptCoordOpen = true;
    renderPage(true);
  }

  function submitAssignDept(form, ticketId) {
    const t = db?.tickets.find(x => x.id === ticketId);
    const u = currentUser();
    if (!t || !canProcessTicket(t, u)) return toast(S.common.denied, true);
    const fd = new FormData(form);
    const primaryDept = fd.get('primaryDept') || 'HR';
    const supportingDepts = fd.getAll('supportingDepts').filter(d => d !== primaryDept);
    const note = String(fd.get('deptNote') || '').trim();

    const prevPrimary = t.primaryDept || 'HR';
    t.primaryDept = primaryDept;
    t.supportingDepts = supportingDepts;
    if (primaryDept === 'HR') {
      t.deptReceived = !!t.received;
      t.deptReceivedAt = t.received ? t.receivedAt : null;
      t.deptReceivedBy = t.received ? t.receivedBy : null;
    } else if (prevPrimary !== primaryDept) {
      t.deptReceived = false;
      t.deptReceivedAt = null;
      t.deptReceivedBy = null;
    }
    if (t.status === 'new') t.status = 'assigned';
    t.history = t.history || [];
    t.history.push({
      date: ENV.businessDate,
      event: 'eventDeptAssigned',
      actor: u.id,
      note: `Điều phối: Chủ trì [${S.tickets.depts[primaryDept]}], Phối hợp [${supportingDepts.map(d => S.tickets.depts[d] || d).join(', ') || 'Không'}]`
    });
    if (note) {
      t.internalNotes = t.internalNotes || [];
      t.internalNotes.push({
        id: uid('IN'),
        author: u.id,
        text: `[Điều phối: ${S.tickets.depts[primaryDept]}] ${note}`,
        date: ENV.businessDate
      });
    }
    state.deptCoordOpen = false;
    persist();
    toast(S.tickets.deptCoordSaved);
    renderPage(true);
  }
