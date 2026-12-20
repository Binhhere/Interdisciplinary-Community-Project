function ticketStepperMarkup(t) {
    // Assignment alone does not confirm intake. A pending closure still needs sign-off.
    const completed = t.status === 'done' ? S.tickets.stepper.length
      : t.pendingClosure ? 3
      : t.received || ['progress', 'waiting'].includes(t.status) ? 2 : 1;
    return `
      <ol class="ticket-stepper" role="list" aria-label="${tr('Tiến trình phiếu', 'Ticket progress')}">
        ${S.tickets.stepper.map((label, i) => {
          const done = i < completed;
          const status = done ? tr('Đã xử lý', 'Completed') : tr('Chưa xử lý', 'Pending');
          return `
            <li class="ticket-stage${done ? ' is-complete' : ''}" title="${esc(status)}">
              <span class="ticket-stage-mark" aria-hidden="true">${done ? icon('check', 'xs') : ''}</span>
              <span>${esc(label)}<span class="sr-only"> · ${esc(status)}</span></span>
            </li>`;
        }).join('')}
      </ol>`;
  }
// === TICKET MODULE: LISTS, DETAILS, WORKFLOW & SLA ===
function statusBadge(t) {
    const cfg = {
      new:      { cls:'st-blue',   ico:'plus' },
      assigned: { cls:'st-violet', ico:'user' },
      progress: { cls:'st-amber',  ico:'clock' },
      waiting:  { cls:'st-slate',  ico:'snow' },
      done:     { cls:'st-green',  ico:'checkCircle' }
    };
    const c = cfg[t.status] || { cls:'st-slate', ico:'help' };
    return `<span class="badge ${c.cls} status-${t.status}">${icon(c.ico,'sm')}${S.tickets.states[t.status]}</span>`;
  }
  function priorityBadge(t, u = currentUser()) {
    if (!canViewPriority(u) || (t?.ticketType || 'request') !== 'request' || !t?.priority) return '';
    const p = t.priority === 'high' ? 'high' : 'normal';
    const cls = p === 'high' ? 'st-red' : 'st-slate';
    return `<span class="badge ${cls} prio-badge">${esc(S.tickets.priorities[p])}</span>`;
  }
  function ticketTypeBadge(t) {
    const tt = ['request', 'complaint', 'report'].includes(t?.ticketType) ? t.ticketType : (t?.category === 'complaint' ? 'complaint' : 'request');
    const cls = tt === 'report' ? 'st-red' : tt === 'complaint' ? 'st-amber' : 'st-blue';
    return `<span class="badge ${cls}">${esc(S.tickets.ticketTypes[tt] || tt)}</span>`;
  }
  function serviceTypeLabel(t) {
    return S.tickets.serviceTypes?.[t?.serviceType] || S.tickets.categories?.[t?.category] || tr('Yêu cầu HR', 'HR Request');
  }
  function ticketEscalationInfo(t, asOf = ENV.businessDate) {
    if (!t || t.status === 'done') return null;
    const s = ticketSla(t, asOf);
    if (s.hard < 0) {
      return {
        level: 3,
        cls: 'st-red',
        shortLabel: tr('Cấp 3 · Báo cáo TGĐ', 'Tier 3 · Exec Report'),
        label: tr('Cấp 3 · Vượt trần 15 ngày · Báo cáo Tổng Giám đốc', 'Tier 3 · Over 15-day cap · Escalated to General Director'),
        detail: tr('Phiếu đã vượt trần cứng 15 ngày dương lịch — hệ thống tự động chuyển cấp Tổng Giám đốc giám sát.', 'Ticket exceeded the 15-calendar-day hard cap and has been escalated to the General Director.')
      };
    }
    if (s.remaining < 0) {
      return {
        level: 2,
        cls: 'st-red',
        shortLabel: tr('Chuyển cấp HRM', 'HRM Escalation'),
        label: tr('Cấp 2 · Quá hạn 7 ngày làm việc · Chuyển cấp Trưởng phòng HR', 'Tier 2 · Over 7 working days · Escalated to HR Manager'),
        detail: tr('Phiếu đã vượt SLA chuẩn 7 ngày làm việc — tự động chuyển cấp Trưởng phòng Nhân sự đôn đốc.', 'Ticket exceeded the 7-working-day SLA and has been escalated to the HR Manager.')
      };
    }
    if (s.soon) {
      return {
        level: 1,
        cls: 'st-amber',
        shortLabel: tr('Cảnh báo sớm SLA', 'Early SLA Warning'),
        label: tr('Cấp 1 · Cảnh báo sớm (≤ 1 ngày làm việc)', 'Tier 1 · Early warning (≤ 1 working day)'),
        detail: tr('Sắp chạm hạn cam kết — nhắc nhở người thụ lý ưu tiên phản hồi.', 'Approaching SLA deadline — handler reminded to prioritize response.')
      };
    }
    return null;
  }
  function slaMarkup(t) {
    const s = ticketSla(t);
    if (t.status === 'done') {
      return `<div class="sla sla-completed row gap8 items-center" style="color:var(--success)"><span class="sla-done-icon">${icon('lock','sm')}</span><span class="sla-label font-medium">${S.tickets.completed}</span></div>`;
    }
    const remaining = Math.min(s.remaining, s.hard);
    const label = s.overdue 
      ? fmt(S.tickets.late, { n: Math.abs(remaining) }) 
      : remaining === 0 
        ? S.tickets.dueToday 
        : fmt(S.tickets.remaining, { n: remaining });
    const pct = Math.max(4, Math.min(100, Math.round(s.used / 7 * 100)));
    const progressDesc = tr(`Đã sử dụng ${pct}% thời hạn SLA (còn ${remaining > 0 ? remaining : 0} ngày)`, `${pct}% of SLA elapsed (${remaining > 0 ? remaining : 0}d left)`);
    
    let stateCls = 'normal';
    if (s.overdue) stateCls = 'overdue';
    else if (s.frozen) stateCls = 'frozen';
    else if (s.soon) stateCls = 'soon';

    return `
      <div class="sla ${stateCls}" title="${esc(progressDesc)}" aria-label="${esc(progressDesc)}">
        <div class="sla-head row gap8 items-center">
          ${s.frozen ? `<span class="sla-state-icon text-muted">${icon('snow','sm')}</span>` : s.overdue ? `<span class="sla-state-icon text-danger">${icon('alert','sm')}</span>` : ''}
          <span class="sla-label num">${label}</span>
        </div>
        <div class="sla-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(progressDesc)}">
          <span class="sla-fill" style="width:${pct}%"></span>
        </div>
      </div>
    `;
  }
  function ticketStats(list) {
    const overdueCount = list.filter(t => ticketSla(t).overdue).length;
    const soonCount = list.filter(t => ticketSla(t).soon).length;
    const waitingCount = list.filter(t => t.status === 'waiting').length;
    const openCount = list.filter(t => t.status !== 'done').length;

    const stats = [
      {
        label: S.tickets.overdue,
        n: overdueCount,
        cls: overdueCount > 0 ? 'danger' : 'neutral',
        ico: overdueCount > 0 ? 'alert' : 'checkCircle'
      },
      {
        label: S.tickets.soon,
        n: soonCount,
        cls: soonCount > 0 ? 'warning' : 'neutral',
        ico: 'clock'
      },
      {
        label: S.tickets.waiting,
        n: waitingCount,
        cls: 'neutral',
        ico: 'snow'
      },
      {
        label: S.tickets.open,
        n: openCount,
        cls: 'neutral',
        ico: 'ticket'
      }
    ];

    return `
      <div class="stats ticket-kpi-grid mb20">
        ${stats.map(s => `
          <div class="stat ticket-kpi-card ${s.cls}">
            <div class="kpi-info">
              <span class="kpi-label">${s.label}</span>
              <span class="kpi-value num">${s.n}</span>
            </div>
            <div class="kpi-icon-wrap ${s.cls}" aria-hidden="true">
              ${icon(s.ico, 'md')}
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }
  function slaInlineMarkup(t, s = ticketSla(t)) {
    if (t.status === 'done') {
      return `<span class="sla-inline is-done num">${icon('checkCircle', 'xs')}<span>${S.tickets.completed}</span></span>`;
    }
    const remaining = Math.min(s.remaining, s.hard);
    const label = s.overdue
      ? fmt(S.tickets.late, { n: Math.abs(remaining) })
      : remaining === 0
        ? S.tickets.dueToday
        : fmt(S.tickets.remaining, { n: remaining });
    const cls = s.overdue ? 'is-overdue' : (s.frozen ? 'is-frozen' : (s.soon ? 'is-soon' : 'is-normal'));
    const ico = s.overdue ? icon('alert', 'xs') : s.frozen ? icon('snow', 'xs') : s.soon ? icon('clock', 'xs') : '';
    const progressDesc = tr(`Đã sử dụng ${Math.max(4, Math.min(100, Math.round(s.used / 7 * 100)))}% thời hạn SLA`, `${Math.max(4, Math.min(100, Math.round(s.used / 7 * 100)))}% of SLA elapsed`);
    return `<span class="sla-inline ${cls} num" title="${esc(progressDesc)}">${ico}<span>${s.frozen && !s.overdue ? tr('Tạm dừng', 'Paused') : esc(label)}</span></span>`;
  }
  function priorityCellMarkup(t, u = currentUser()) {
    if (!canViewPriority(u) || (t?.ticketType || 'request') !== 'request' || !t?.priority) {
      return `<span class="prio-inline is-muted">—</span>`;
    }
    const isHigh = t.priority === 'high';
    return `<span class="prio-inline ${isHigh ? 'is-high' : 'is-normal'}"><span class="prio-arrow" aria-hidden="true">${isHigh ? '↑' : '→'}</span><span>${esc(S.tickets.priorities[isHigh ? 'high' : 'normal'])}</span></span>`;
  }
  function ticketStatusCellBadge(t) {
    if (t.pendingClosure && t.status !== 'done') {
      return `<span class="badge st-violet status-closing">${icon('clock', 'xs')}<span>${S.tickets.waitingRating}</span></span>`;
    }
    return statusBadge(t);
  }
  function ticketTable(list, u) {
    const showPrio = canViewPriority(u);
    const curSort = state.ticketSort || 'sla';
    const isSlaSort = curSort === 'sla' || curSort === 'sla-desc';
    const isDateSort = curSort === 'date-desc' || curSort === 'date-asc';
    const isPrioSort = showPrio && (curSort === 'priority-asc' || curSort === 'priority-desc');
    const sortHeaderBtn = (col, label, active, arrow, numAlign = false) => `
      <button type="button" class="th-sort-btn ${active ? 'is-sorted' : ''} ${numAlign ? 'is-num' : ''}" data-action="sort-tickets-col" data-col="${col}" title="${esc(tr(`Sắp xếp theo ${label}`, `Sort by ${label}`))}">
        ${active && numAlign ? `<span class="th-sort-arrow" aria-hidden="true">${arrow}</span>` : ''}
        <span>${esc(label)}</span>
        ${active && !numAlign ? `<span class="th-sort-arrow" aria-hidden="true">${arrow}</span>` : ''}
      </button>
    `;
    if (!list.length) return empty(tr('Không có phiếu phù hợp với bộ lọc.', 'No tickets match your current filters.'));
    return `
      <div class="table-wrap ticket-table-wrap">
        <table class="ticket-table senior-table ${showPrio ? 'has-prio' : 'no-prio'}">
          <thead>
            <tr>
              <th class="col-code">${S.tickets.code}</th>
              <th class="col-title">${S.common.content}</th>
              <th class="col-cat">${tr('Phân loại', 'Category')}</th>
              <th class="col-status">${S.common.status}</th>
              ${showPrio ? `<th class="col-prio" aria-sort="${isPrioSort ? (curSort === 'priority-asc' ? 'ascending' : 'descending') : 'none'}">${sortHeaderBtn('priority', S.tickets.priority, isPrioSort, curSort === 'priority-asc' ? '↑' : '↓', false)}</th>` : ''}
              <th class="col-date is-num" aria-sort="${isDateSort ? (curSort === 'date-asc' ? 'ascending' : 'descending') : 'none'}">${sortHeaderBtn('date', S.tickets.created, isDateSort, curSort === 'date-asc' ? '↑' : '↓', true)}</th>
              <th class="col-sla is-num" aria-sort="${isSlaSort ? (curSort === 'sla-desc' ? 'descending' : 'ascending') : 'none'}">${sortHeaderBtn('sla', tr('Hạn SLA', 'SLA Due'), isSlaSort, curSort === 'sla-desc' ? '↑' : '↓', true)}</th>
            </tr>
          </thead>
          <tbody>
            ${sortTickets(list).map(t => {
              const sla = ticketSla(t);
              const isUrgent = sla.overdue || (showPrio && t.status !== 'done' && (t.ticketType || 'request') === 'request' && t.priority === 'high');
              const attention = [
                t.anonymous ? { key: 'secure', icon: 'lock', text: S.tickets.secure } : null,
                isUrgent ? { key: 'urgent', icon: 'alert', text: sla.overdue ? S.tickets.overdue : tr('Ưu tiên cao', 'High priority') } : null
              ].filter(Boolean);
              const catLabel = serviceTypeLabel(t);
              const dispTitle = tx(t.title);
              return `
              <tr class="clickable${t.anonymous ? ' ticket-row-secure' : ''}${isUrgent ? ' ticket-row-urgent' : ''}" data-action="open-ticket" data-id="${t.id}" tabindex="0" aria-label="${esc([t.code, dispTitle, ...attention.map(flag => flag.text)].join(S.common.dot))}">
                <td class="col-code" data-label="${S.tickets.code}">
                  <span class="ticket-code num">${esc(t.code)}</span>
                </td>
                <td class="col-title" data-label="${S.common.content}">
                  <div class="ticket-cell-title" title="${esc(dispTitle)}">${esc(dispTitle)}</div>
                </td>
                <td class="col-cat" data-label="${tr('Phân loại', 'Category')}">
                  <div class="ticket-cell-classification">
                    <span class="ticket-cell-cat" title="${esc(catLabel)}">${esc(catLabel)}</span>
                    ${attention.map(flag => `<span class="ticket-attention is-${flag.key}">${icon(flag.icon, 'xs')}${esc(flag.text)}</span>`).join('')}
                  </div>
                </td>
                <td class="col-status" data-label="${S.common.status}">
                  ${ticketStatusCellBadge(t)}
                </td>
                ${showPrio ? `<td class="col-prio" data-label="${S.tickets.priority}">${priorityCellMarkup(t, u)}</td>` : ''}
                <td class="col-date is-num" data-label="${S.tickets.created}">
                  <span class="num" title="${dateLabel(t.created)}">${shortDate(t.created)}</span>
                </td>
                <td class="col-sla is-num" data-label="${S.tickets.sla}">
                  ${slaInlineMarkup(t, sla)}
                </td>
              </tr>
            `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }
  function usesTicketQueue(u) {
    return hrStaff(u) || hasRole(u, 'DEPT_MANAGER');
  }
  function ticketHeader(u, activeRoute) {
    const routes = [
      { key: 'tickets', label: usesTicketQueue(u) ? tr('Danh sách phiếu', 'Ticket Queue') : S.tickets.my, icon: 'ticket' },
      { key: 'hr', label: tr('Dịch vụ Nhân sự', 'HR Services'), icon: 'briefcase' }
    ];
    return `
      <div class="tickets-page-header mb20">
        <nav class="subpage-nav-pills tickets-subnav" aria-label="${esc(tr('Phiếu và dịch vụ Nhân sự', 'Tickets & HR Services'))}">
          ${routes.map(route => `<button type="button" class="subpage-pill${activeRoute === route.key ? ' active' : ''}" data-action="navigate" data-route="${route.key}"${activeRoute === route.key ? ' aria-current="page"' : ''}>${icon(route.icon, 'sm')}${esc(route.label)}</button>`).join('')}
        </nav>
        <div class="tickets-header-actions row gap8 items-center">
          ${confidential(u) ? btn(S.tickets.report, 'sla-report', 'chart') : ''}
          ${hrStaff(u) ? btn(S.tickets.exportAll, 'export-all-tickets', 'download', 'ghost') : ''}
          ${btn(tr('Tra cứu', 'Lookup'), 'lookup-ticket', 'search')}
          ${btn(S.tickets.create, 'new-ticket', 'plus', 'primary')}
        </div>
      </div>
    `;
  }
  function ticketStageFilters(stages, active, source) {
    return `
      <div class="ticket-stage-pills mb16" role="group" aria-label="${esc(tr('Lọc theo trạng thái', 'Filter by status'))}">
        ${stages.map(stage => `
          <button type="button" class="stage-filter-pill${active === stage.key ? ' active' : ''}" data-action="set-ticket-stage" data-stage="${stage.key}" aria-pressed="${active === stage.key}">
            ${icon(stage.icon, 'sm')}
            <span>${esc(stage.label)}</span>
            <span class="stage-count num">${source.filter(stage.matches).length}</span>
          </button>
        `).join('')}
      </div>
    `;
  }
  function renderPersonalTickets(source) {
    const stages = [
      { key: 'all', label: S.common.all, icon: 'ticket', matches: () => true },
      { key: 'open', label: S.tickets.open, icon: 'clock', matches: t => t.status !== 'done' && !t.pendingClosure },
      { key: 'waiting', label: S.tickets.states.waiting, icon: 'snow', matches: t => t.status === 'waiting' && !t.pendingClosure },
      { key: 'closing', label: S.tickets.waitingRating, icon: 'star', matches: t => t.pendingClosure && t.status !== 'done' },
      { key: 'done', label: S.tickets.states.done, icon: 'checkCircle', matches: t => t.status === 'done' }
    ];
    const active = stages.find(stage => stage.key === state.ticketFilter) || stages[0];
    const list = sortTickets(source.filter(active.matches), 'date-desc');
    if (active.key === 'all' || active.key === 'open') {
      const needsAction = t => t.status !== 'done' && (t.pendingClosure || t.status === 'waiting');
      list.sort((a, b) => Number(needsAction(b)) - Number(needsAction(a)));
    }
    return `
      ${source.length ? ticketStageFilters(stages, active.key, source) : ''}
      ${list.length ? `<ul class="personal-ticket-list">
        ${list.map(t => `<li>
          <button type="button" class="personal-ticket-row" data-action="open-ticket" data-id="${esc(t.id)}">
            <span class="personal-ticket-details">
              <span class="personal-ticket-meta"><span class="ticket-code num">${esc(t.code)}</span><span>${esc(serviceTypeLabel(t))}</span></span>
              <strong>${esc(tx(t.title))}</strong>
            </span>
            <span class="personal-ticket-progress">
              ${ticketStatusCellBadge(t)}
              <time class="num" datetime="${esc(t.created)}">${dateLabel(t.created)}</time>
            </span>
          </button>
        </li>`).join('')}
      </ul>` : empty(source.length ? tr('Không có phiếu ở trạng thái này.', 'No tickets in this status.') : tr('Bạn chưa gửi phiếu nào.', 'You have not submitted any tickets yet.'))}
    `;
  }
  function renderTicketQueue(baseVisible, u) {
    const showPrio = canViewPriority(u);
    const stages = [
      { key: 'all', label: S.common.all, icon: 'ticket', matches: () => true },
      { key: 'triage', label: S.tickets.states.new, icon: 'plus', matches: t => !t.pendingClosure && (t.status === 'new' || (!t.received && ['assigned', 'progress'].includes(t.status))) },
      { key: 'active', label: S.tickets.states.progress, icon: 'clock', matches: t => ['assigned', 'progress'].includes(t.status) && t.received && !t.pendingClosure },
      { key: 'waiting', label: S.tickets.states.waiting, icon: 'snow', matches: t => t.status === 'waiting' && !t.pendingClosure },
      { key: 'closing', label: S.tickets.waitingRating, icon: 'star', matches: t => t.pendingClosure && t.status !== 'done' },
      { key: 'done', label: S.tickets.states.done, icon: 'checkCircle', matches: t => t.status === 'done' }
    ];
    const active = stages.find(stage => stage.key === state.ticketFilter) || stages[0];
    const stageSource = state.ticketMine ? baseVisible.filter(t => t.creator === u.id) : baseVisible;
    let list = stageSource.filter(active.matches);
    if (state.ticketTypeFilter && state.ticketTypeFilter !== 'all') list = list.filter(t => (t.ticketType || 'request') === state.ticketTypeFilter);
    if (showPrio && state.ticketPriorityFilter && state.ticketPriorityFilter !== 'all') list = list.filter(t => (t.ticketType || 'request') === 'request' && (t.priority === 'high' ? 'high' : 'normal') === state.ticketPriorityFilter);
    const typeField = `<select id="ticket-type-filter" class="ticket-filter-select" aria-label="${S.tickets.ticketType}">
                <option value="all">${S.tickets.ticketTypeFilterAll}</option>
                ${Object.entries(S.tickets.ticketTypes).map(([k,v]) => `<option value="${k}" ${state.ticketTypeFilter === k ? 'selected' : ''}>${v}</option>`).join('')}
              </select>`;
    const priorityField = showPrio ? `<select id="ticket-priority-filter" class="ticket-filter-select" aria-label="${S.tickets.priority}">
                  <option value="all">${S.tickets.priorityFilterAll}</option>
                  ${Object.entries(S.tickets.priorities).map(([k,v]) => `<option value="${k}" ${state.ticketPriorityFilter === k ? 'selected' : ''}>${v}</option>`).join('')}
                </select>` : '';
    const mineField = `<label class="check ticket-mine-check" for="ticket-mine">
              <input id="ticket-mine" type="checkbox" ${state.ticketMine ? 'checked' : ''}>
              <span>${S.tickets.my}</span>
            </label>`;
    const sortField = `<select id="ticket-sort" class="ticket-filter-select" aria-label="${esc(tr('Sắp xếp phiếu', 'Sort tickets'))}">
                ${Object.entries(S.tickets.sortOptions)
                  .filter(([k]) => showPrio || !k.startsWith('priority-'))
                  .map(([k, v]) => `<option value="${k}" ${(state.ticketSort || 'sla') === k ? 'selected' : ''}>${esc(v)}</option>`)
                  .join('')}
              </select>`;
    if (isTicketDeskUser(u)) {
      const fields = `<div class="ticket-desk-options">
        ${typeField}${priorityField}${sortField}${mineField}
      </div>`;
      return renderTicketDesk(baseVisible, u, stages, active, list, fields);
    }
    const toolbar = `<div class="toolbar tickets-toolbar mb16">
      <div class="toolbar-left row gap12 items-center wrap">
        <div class="filter-select-wrap">${typeField}</div>
        ${priorityField ? `<div class="filter-select-wrap">${priorityField}</div>` : ''}
        ${mineField}
      </div>
      <div class="toolbar-right row gap12 items-center wrap"><div class="filter-select-wrap">${sortField}</div></div>
    </div>`;
    return `${ticketStats(baseVisible)}${ticketStageFilters(stages, active.key, stageSource)}${toolbar}${ticketTable(list, u)}`;
  }

  function isTicketDeskUser(u = currentUser()) {
    return hrStaff(u) && getShellMode() === 'desktop';
  }

  function deskTicketState(t) {
    if (t.pendingClosure && t.status !== 'done') return ['review', S.tickets.waitingRating];
    const tone = { new:'new', assigned:'assigned', progress:'active', waiting:'waiting', done:'done' };
    return [tone[t.status] || 'neutral', S.tickets.states[t.status] || S.common.status];
  }

  function deskTicketSla(t) {
    if (t.status === 'done' || t.pendingClosure) return '';
    const sla = ticketSla(t);
    const remaining = Math.min(sla.remaining, sla.hard);
    if (!sla.overdue && (sla.frozen || !sla.soon)) return '';
    const label = sla.overdue ? fmt(S.tickets.late, { n: Math.abs(remaining) })
      : remaining === 0 ? S.tickets.dueToday : S.tickets.soon;
    return `<span class="ticket-desk-attention num" data-urgency="${sla.overdue ? 'overdue' : 'soon'}">${icon(sla.overdue ? 'alert' : 'clock', 'xs')}<span>${esc(label)}</span></span>`;
  }

  function ticketDeskBadge(t) {
    const [status, label] = deskTicketState(t);
    return `<span class="ticket-desk-status" data-state="${status}"><i aria-hidden="true"></i>${esc(label)}</span>`;
  }

  function renderTicketDesk(base, u, stages, active, list, toolbar) {
    if (state.ticketDeskUser !== u.id) {
      state.ticketDeskUser = u.id;
      state.ticketDeskSelected = null;
      state.ticketDeskQuery = '';
      state.ticketDeskScroll = 0;
      state.ticketDeskTriage = null;
    }
    const query = state.ticketDeskQuery || '';
    const key = normalize(query.trim());
    const visible = sortTickets(list.filter(t => !key || normalize(`${t.code} ${tx(t.title)}`).includes(key)), state.ticketSort, u);
    const retained = base.find(t => t.id === state.ticketDeskSelected && canReadTicket(t, u));
    const selected = retained || visible[0] || null;
    if (selected) state.ticketDeskSelected = selected.id;
    const filtersOn = !!key || state.ticketMine || (state.ticketTypeFilter && state.ticketTypeFilter !== 'all') ||
      (canViewPriority(u) && state.ticketPriorityFilter && state.ticketPriorityFilter !== 'all');
    const deskEmpty = !base.length ? tr('Chưa có phiếu nào.', 'No tickets yet.')
      : filtersOn ? tr('Không tìm thấy phiếu phù hợp.', 'No matching tickets.')
      : tr('Không có phiếu ở trạng thái này.', 'No tickets in this status.');
    const extraFilters = Number(!!state.ticketMine) + Number(!!state.ticketTypeFilter && state.ticketTypeFilter !== 'all') +
      Number(canViewPriority(u) && !!state.ticketPriorityFilter && state.ticketPriorityFilter !== 'all') +
      Number(!!state.ticketSort && state.ticketSort !== 'sla');
    const labels = {all:tr('Mọi trạng thái','All statuses'), triage:tr('Mới','New'), active:tr('Đang xử lý','In progress'), waiting:tr('Chờ bổ sung','Awaiting info'), closing:tr('Chờ đánh giá','Awaiting rating'), done:tr('Đã đóng','Closed')};
    return `
      <div class="ticket-desk">
        <aside class="ticket-desk-rail" aria-label="${esc(tr('Hàng đợi','Ticket queue'))}">
          <div class="ticket-desk-tools">
            <div class="ticket-desk-heading"><h2>${tr('Hàng đợi','Ticket queue')}</h2><span class="ticket-desk-count num" role="status">${visible.length} ${tr('phiếu','tickets')}</span></div>
            <label class="ticket-desk-search">${icon('search','sm')}<input type="search" id="ticket-desk-search" value="${esc(query)}" placeholder="${esc(tr('Tìm theo tiêu đề hoặc mã phiếu','Search by title or reference'))}" aria-label="${esc(tr('Tìm phiếu','Search tickets'))}"></label>
            <div class="ticket-desk-stage">
              <label class="sr-only" for="ticket-desk-stage-filter">${tr('Trạng thái','Status')}</label>
              <select id="ticket-desk-stage-filter" class="ticket-filter-select" aria-controls="ticket-desk-list">
                ${stages.map(stage => `<option value="${stage.key}"${active.key === stage.key ? ' selected' : ''}>${esc(labels[stage.key] || stage.label)}</option>`).join('')}
              </select>
              <details class="ticket-desk-filters"${state.ticketDeskFiltersOpen ? ' open' : ''}>
                <summary>${icon('filter','xs')}<span class="ticket-desk-filter-caption">${esc(tr('Bộ lọc', 'Filters'))}${extraFilters ? ` <span class="num">· ${extraFilters}</span>` : ''}</span></summary>
                ${toolbar}
              </details>
            </div>
          </div>
          <ul class="ticket-desk-list" id="ticket-desk-list">
            ${visible.length ? visible.map(t => `<li><button type="button" class="ticket-desk-row" data-action="select-ticket-desk" data-id="${esc(t.id)}" aria-current="${t.id === selected?.id}" title="${esc(tx(t.title))}">
              <span class="ticket-desk-name"><strong>${esc(tx(t.title))}</strong>
                <span class="ticket-desk-meta"><span class="num">${esc(t.code)}</span>${ticketDeskBadge(t)}</span>
              </span>
              ${deskTicketSla(t)}
            </button></li>`).join('')  : `<li class="ticket-desk-empty">
              ${esc(deskEmpty)}
              ${base.length && filtersOn ? `<button type="button" class="btn ghost ticket-desk-empty-action" data-action="reset-ticket-filters">${tr('Xóa bộ lọc','Clear filters')}</button>` : ''}
            </li>`}
          </ul>
        </aside>
        <section class="ticket-desk-detail" aria-label="${esc(tr('Chi tiết phiếu','Ticket details'))}" tabindex="0">
          ${selected ? renderTicketDeskDetail(selected, u) : ''}
        </section>
      </div>`;
  }

  function renderTicketDeskTimeline(t, u) {
    const recent = (t.history || []).filter(h => canViewPriority(u) || h.event !== 'eventPriority').slice(-3);
    if (!recent.length) return '';
    const groups = new Map();
    for (const entry of recent) {
      const label = dateLabel(entry.date);
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(entry);
    }
    return `<section class="ticket-desk-section ticket-desk-history">
      <h3>${tr('Lịch sử gần đây','Recent activity')}</h3>
      <ol class="ticket-desk-timeline">
        ${Array.from(groups, ([date, entries]) => {
          const iso = String(entries[0].date ?? '').slice(0, 10);
          const dateAttr = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? ` datetime="${iso}"` : '';
          return `<li class="ticket-desk-day">
            <time class="ticket-desk-day-label num"${dateAttr}>${esc(date)}</time>
            <ol class="ticket-desk-events">
              ${entries.map(h => {
                const label = S.tickets[h.event] || '';
                const note = tx(h.note) || '';
                const actor = h.actor && (!t.anonymous || (h.actor !== t.creator && h.event !== 'eventCreated' && h.event !== 'eventClosed'))
                  ? person(h.actor)?.name : '';
                return `<li class="ticket-desk-event${h === recent.at(-1) ? ' is-latest' : ''}">
                  <span class="ticket-desk-event-label">${esc(label || note || tr('Cập nhật phiếu', 'Ticket updated'))}</span>
                  ${actor ? `<span class="ticket-desk-event-actor">${esc(actor)}</span>` : ''}
                  ${label && note && note !== label ? `<p class="ticket-desk-event-note">${esc(note)}</p>` : ''}
                </li>`;
              }).join('')}
            </ol>
          </li>`;
        }).join('')}
      </ol>
    </section>`;
  }

  function renderTicketDeskDetail(t, u) {
    const canProcess = canProcessTicket(t, u);
    const triage = canProcess && !t.pendingClosure && (!t.received || t.status === 'new');
    const showTriage = triage && state.ticketDeskTriage === t.id;
    const id = `data-id="${esc(t.id)}"`;
    const cw = ticketClosureWindow(t);
    const action = showTriage
      ? btn(tr('Xác nhận tiếp nhận','Confirm intake'), 'complete-triage', 'checkCircle', 'primary', id)
      : triage ? btn(tr('Tiếp nhận phiếu','Receive ticket'), 'open-ticket-desk-triage', 'checkCircle', 'primary', id)
      : canProcess && t.status === 'waiting' && !t.pendingClosure ? btn(S.tickets.resumeSlaBtn, 'resume-sla', 'play', 'primary', id)
      : canProcess && t.status !== 'done' && !t.pendingClosure ? btn(S.tickets.completeBtn, 'request-close-ticket', 'checkCircle', 'primary', id)
      : '';
    return `
      <div class="ticket-desk-detail-head">
        <span class="ticket-desk-reference num">${esc(t.code)}</span>
        ${ticketDeskBadge(t)}
      </div>
      <h2 class="ticket-desk-title">${esc(tx(t.title))}</h2>
      <dl class="ticket-desk-facts">
        <div><dt>${tr('Người gửi','Requester')}</dt><dd>${esc(t.anonymous ? S.tickets.anonymousSender : personName(t.creator))}</dd></div>
        <div><dt>${esc(S.tickets.created)}</dt><dd class="num">${esc(dateLabel(t.created))}</dd></div>
        <div><dt>${esc(cw ? S.tickets.closureLimitLabel : S.tickets.sla)}</dt><dd>${cw ? esc(dateLabel(cw.deadline)) : slaInlineMarkup(t)}</dd></div>
      </dl>
      <section class="ticket-desk-section"><h3>${tr('Nội dung yêu cầu','Request')}</h3><p class="ticket-desk-body">${esc(tx(t.body))}</p></section>
      ${renderTicketDeskTimeline(t, u)}
      ${showTriage ? `<div class="ticket-desk-section ticket-desk-triage">
        <div class="field"><label for="triage-primary-dept">${esc(S.tickets.primaryDept)}</label><select id="triage-primary-dept" ${t.anonymous ? 'disabled' : ''}>${Object.entries(S.tickets.depts).map(([k,v])=>`<option value="${esc(k)}"${(t.primaryDept || 'HR') === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></div>
        <div class="field"><label for="triage-assignee">${esc(S.tickets.handler)}</label><select id="triage-assignee">${db.people.filter(p=>canAssignTicket(t,p.id)).map(p=>`<option value="${esc(p.id)}"${(t.assignee || u.id) === p.id ? ' selected' : ''}>${esc(personName(p.id))}</option>`).join('')}</select></div>
      </div>` : ''}
      <div class="ticket-desk-actions">${btn(tr('Toàn bộ phiếu','Full ticket'), 'open-ticket', 'file', 'ghost', id)}${action}</div>
    `;
  }

  function updateTicketDesk(t) {
    if (state.route !== 'tickets' || !isTicketDeskUser() || !t || state.ticketDeskSelected !== t.id) return false;
    state.ticketDeskTriage = null;
    rerenderTicketDesk();
    return true;
  }

  function rerenderTicketDesk(focusId = '', { resetList = false, resetDetail = false } = {}) {
    const desk = $('.ticket-desk');
    const list = $('#ticket-desk-list');
    const detail = $('.ticket-desk-detail', desk || document);
    if (!desk || !list || !detail) return renderPage(true);
    const listTop = resetList ? 0 : list.scrollTop;
    const detailTop = resetDetail || focusId ? 0 : detail.scrollTop;
    const oldFocus = document.activeElement;
    const detailAction = detail.contains(oldFocus) ? oldFocus.dataset.action : '';
    const detailControl = detail.contains(oldFocus) ? oldFocus.id : '';
    const filters = $('.ticket-desk-filters', desk);
    state.ticketDeskFiltersOpen = !!filters?.open;

    // Keep the live filter controls in place so native selection and IME/focus survive.
    const template = document.createElement('template');
    const u = currentUser();
    template.innerHTML = renderTicketQueue(visibleTickets(u), u);
    const next = template.content;
    const counter = $('.ticket-desk-count', desk);
    const nextCounter = $('.ticket-desk-count', next);
    if (counter.textContent !== nextCounter.textContent) counter.textContent = nextCounter.textContent;
    const caption = $('.ticket-desk-filter-caption', desk);
    const nextCaption = $('.ticket-desk-filter-caption', next);
    if (caption.textContent !== nextCaption.textContent) caption.replaceChildren(...nextCaption.childNodes);
    for (const control of $$('input, select', $('.ticket-desk-tools', desk))) {
      const updated = next.getElementById(control.id);
      if (!updated) continue;
      if (control.type === 'checkbox') control.checked = updated.checked;
      else if (control.value !== updated.value) control.value = updated.value;
    }
    list.replaceChildren(...$('#ticket-desk-list', next).childNodes);
    detail.replaceChildren(...$('.ticket-desk-detail', next).childNodes);
    list.scrollTop = listTop;
    detail.scrollTop = detailTop;

    if (focusId) {
      $(`#ticket-desk-list [data-id="${CSS.escape(focusId)}"]`)?.focus({ preventScroll: true });
    } else if (detailAction || detailControl) {
      const same = detailAction ? $(`[data-action="${CSS.escape(detailAction)}"]`, detail)
        : $(`#${CSS.escape(detailControl)}`, detail);
      (same || $('[data-action="open-ticket"]', detail) || $('#ticket-desk-stage-filter'))?.focus({ preventScroll: true });
    }
  }
  function openTicketFilterSheet() {
    const u = currentUser();
    const showPrio = canViewPriority(u);
    openBottomSheet({
      id: 'ticket-filter',
      title: tr('Bộ lọc phiếu', 'Ticket Filters'),
      bodyHtml: `
        <div class="stack gap16">
          <div>
            <div class="caption muted mb8">${tr('Phạm vi', 'Scope')}</div>
            <button type="button" class="m-option-btn ${state.ticketMine ? 'is-active' : ''}" data-action="m-toggle-ticket-mine">
              <span>${esc(S.tickets.my)}</span>
              <span>${state.ticketMine ? icon('check', 'sm') : ''}</span>
            </button>
          </div>
          <div>
            <div class="caption muted mb8">${esc(S.tickets.ticketType)}</div>
            <div class="m-option-list">
              <button type="button" class="m-option-btn ${(state.ticketTypeFilter || 'all') === 'all' ? 'is-active' : ''}" data-action="m-set-ticket-type" data-value="all">
                <span>${esc(S.tickets.ticketTypeFilterAll)}</span>
                <span>${(state.ticketTypeFilter || 'all') === 'all' ? icon('check', 'sm') : ''}</span>
              </button>
              ${Object.entries(S.tickets.ticketTypes).map(([k, v]) => `
                <button type="button" class="m-option-btn ${state.ticketTypeFilter === k ? 'is-active' : ''}" data-action="m-set-ticket-type" data-value="${esc(k)}">
                  <span>${esc(v)}</span>
                  <span>${state.ticketTypeFilter === k ? icon('check', 'sm') : ''}</span>
                </button>
              `).join('')}
            </div>
          </div>
          ${showPrio ? `
            <div>
              <div class="caption muted mb8">${esc(S.tickets.priority)}</div>
              <div class="m-option-list">
                <button type="button" class="m-option-btn ${(state.ticketPriorityFilter || 'all') === 'all' ? 'is-active' : ''}" data-action="m-set-ticket-prio" data-value="all">
                  <span>${esc(S.tickets.priorityFilterAll)}</span>
                  <span>${(state.ticketPriorityFilter || 'all') === 'all' ? icon('check', 'sm') : ''}</span>
                </button>
                ${Object.entries(S.tickets.priorities).map(([k, v]) => `
                  <button type="button" class="m-option-btn ${state.ticketPriorityFilter === k ? 'is-active' : ''}" data-action="m-set-ticket-prio" data-value="${esc(k)}">
                    <span>${esc(v)}</span>
                    <span>${state.ticketPriorityFilter === k ? icon('check', 'sm') : ''}</span>
                  </button>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn ghost grow" data-action="reset-ticket-filters">${tr('Đặt lại', 'Reset')}</button>
        <button type="button" class="btn primary grow" data-action="close-bottom-sheet">${tr('Xong', 'Done')}</button>
      `
    });
  }

  function openTicketSortSheet() {
    const u = currentUser();
    const showPrio = canViewPriority(u);
    const cur = state.ticketSort || 'sla';
    openBottomSheet({
      id: 'ticket-sort',
      title: tr('Sắp xếp danh sách', 'Sort Tickets'),
      bodyHtml: `
        <div class="m-option-list">
          ${Object.entries(S.tickets.sortOptions)
            .filter(([k]) => showPrio || !k.startsWith('priority-'))
            .map(([k, v]) => `
              <button type="button" class="m-option-btn ${cur === k ? 'is-active' : ''}" data-action="m-set-ticket-sort" data-value="${esc(k)}">
                <span>${esc(v)}</span>
                <span>${cur === k ? icon('check', 'sm') : ''}</span>
              </button>
            `).join('')}
        </div>
      `
    });
  }

  function renderTicketsMobile(baseVisible, u) {
    const isQueue = usesTicketQueue(u);
    const showPrio = canViewPriority(u);
    const stages = isQueue ? [
      { key: 'all', label: S.common.all, matches: () => true },
      { key: 'overdue', label: S.tickets.overdue, tone: 'danger', matches: t => ticketSla(t).overdue },
      { key: 'triage', label: S.tickets.states.new, matches: t => !t.pendingClosure && (t.status === 'new' || (!t.received && ['assigned', 'progress'].includes(t.status))) },
      { key: 'active', label: S.tickets.states.progress, matches: t => ['assigned', 'progress'].includes(t.status) && t.received && !t.pendingClosure },
      { key: 'waiting', label: S.tickets.states.waiting, matches: t => t.status === 'waiting' && !t.pendingClosure },
      { key: 'closing', label: S.tickets.waitingRating, matches: t => t.pendingClosure && t.status !== 'done' },
      { key: 'done', label: S.tickets.states.done, matches: t => t.status === 'done' }
    ] : [
      { key: 'all', label: S.common.all, matches: () => true },
      { key: 'open', label: S.tickets.open, matches: t => t.status !== 'done' && !t.pendingClosure },
      { key: 'waiting', label: S.tickets.states.waiting, matches: t => t.status === 'waiting' && !t.pendingClosure },
      { key: 'closing', label: S.tickets.waitingRating, matches: t => t.pendingClosure && t.status !== 'done' },
      { key: 'done', label: S.tickets.states.done, matches: t => t.status === 'done' }
    ];
    const active = stages.find(s => s.key === state.ticketFilter) || stages[0];
    const stageSource = (isQueue && state.ticketMine) ? baseVisible.filter(t => t.creator === u.id) : baseVisible;
    let list = stageSource.filter(active.matches);
    if (isQueue) {
      if (state.ticketTypeFilter && state.ticketTypeFilter !== 'all') list = list.filter(t => (t.ticketType || 'request') === state.ticketTypeFilter);
      if (showPrio && state.ticketPriorityFilter && state.ticketPriorityFilter !== 'all') list = list.filter(t => (t.ticketType || 'request') === 'request' && (t.priority === 'high' ? 'high' : 'normal') === state.ticketPriorityFilter);
      list = sortTickets(list);
    } else {
      list = sortTickets(list, 'date-desc');
      if (active.key === 'all' || active.key === 'open') {
        const needsAction = t => t.status !== 'done' && (t.pendingClosure || t.status === 'waiting');
        list.sort((a, b) => Number(needsAction(b)) - Number(needsAction(a)));
      }
    }
    const chipItems = stages.map(s => ({
      key: s.key, label: s.label, tone: s.tone, count: stageSource.filter(s.matches).length
    }));
    const activeFilters = (state.ticketTypeFilter && state.ticketTypeFilter !== 'all' ? 1 : 0)
      + (showPrio && state.ticketPriorityFilter && state.ticketPriorityFilter !== 'all' ? 1 : 0)
      + (state.ticketMine ? 1 : 0);
    const hasFilter = activeFilters > 0 || active.key !== 'all';
    const curSortLabel = S.tickets.sortOptions[state.ticketSort || 'sla'] || tr('SLA gần nhất', 'Closest SLA');
    const segHtml = `
      <div class="m-seg-wrap" role="tablist" aria-label="${esc(tr('Phiếu và dịch vụ Nhân sự', 'Tickets & HR Services'))}">
        <button type="button" class="m-seg-btn is-active" data-action="navigate" data-route="tickets" aria-current="page">${esc(isQueue ? tr('Danh sách phiếu', 'Ticket Queue') : S.tickets.my)}</button>
        <button type="button" class="m-seg-btn" data-action="navigate" data-route="hr">${tr('Dịch vụ Nhân sự', 'HR Services')}</button>
      </div>
    `;
    const topActions = `
      ${hrStaff(u) ? `<button type="button" class="m-icon-btn" data-action="export-all-tickets" aria-label="${esc(S.tickets.exportAll)}">${icon('download', 'sm')}</button>` : ''}
      ${confidential(u) ? `<button type="button" class="m-icon-btn" data-action="sla-report" aria-label="${esc(S.tickets.report)}">${icon('chart', 'sm')}</button>` : ''}
      <button type="button" class="m-icon-btn" data-action="lookup-ticket" aria-label="${esc(tr('Tra cứu mã phiếu', 'Lookup ticket code'))}">${icon('qr', 'sm')}</button>
    `;
    const rowsHtml = list.length ? `
      <div class="m-flat-list">
        ${list.map(t => {
          const sla = ticketSla(t);
          const isUrgent = sla.overdue || (showPrio && t.status !== 'done' && (t.ticketType || 'request') === 'request' && t.priority === 'high');
          const catStr = `${serviceTypeLabel(t)}${t.anonymous ? tr(' · Ẩn danh', ' · Anonymous') : ''}`;
          const rightStr = t.status === 'done'
            ? dateLabel(t.lockedAt || t.created)
            : (t.status === 'waiting' && !sla.overdue ? dateLabel(t.created) : (sla.overdue ? tr(`Trễ ${Math.abs(Math.min(sla.remaining, sla.hard))} ngày`, `${Math.abs(Math.min(sla.remaining, sla.hard))}d late`) : (Math.min(sla.remaining, sla.hard) === 0 ? tr('Hạn hôm nay', 'Due today') : tr(`Còn ${Math.min(sla.remaining, sla.hard)} ngày`, `${Math.min(sla.remaining, sla.hard)}d left`))));
          return mFlatRow({
            code: t.code,
            title: tx(t.title),
            badgeHtml: ticketStatusCellBadge(t),
            metaLeft: catStr,
            metaRight: `<span style="color:${sla.overdue ? 'var(--danger)' : (sla.soon ? '#B45309' : 'inherit')}">${esc(rightStr)}</span>`,
            urgent: isUrgent,
            secure: !!t.anonymous,
            action: 'open-ticket',
            id: t.id
          });
        }).join('')}
      </div>
    ` : mEmptyState({
      iconName: 'ticket',
      title: stageSource.length || baseVisible.length ? tr('Không có phiếu phù hợp', 'No matching tickets') : tr('Chưa có phiếu nào', 'No tickets yet'),
      subtitle: hasFilter ? tr('Thử đặt lại bộ lọc để xem toàn bộ phiếu hiện có.', 'Try resetting your filters to see all available tickets.') : tr('Nhấn "Gửi phiếu" ở góc dưới khi cần hỗ trợ HR.', 'Tap "Submit Ticket" below when you need HR support.'),
      actionLabel: hasFilter ? tr('Xóa bộ lọc', 'Clear filters') : tr('Gửi phiếu mới', 'New ticket'),
      action: hasFilter ? 'reset-ticket-filters' : 'new-ticket'
    });
    return `
      <div class="m-has-fab">
        ${mTopbar({ title: tr('Phiếu liên hệ', 'Tickets'), actionsHtml: topActions, subRowHtml: segHtml })}
        ${mChipStrip(chipItems, active.key, 'set-ticket-stage', 'data-stage')}
        ${isQueue ? `
          <div class="m-filter-bar">
            <div class="m-filter-left">
              <button type="button" class="m-filter-pill ${activeFilters ? 'is-on' : ''}" data-action="open-ticket-filter-sheet">
                ${icon('filter', 'xs')}
                <span>${tr('Lọc', 'Filter')}</span>
                ${activeFilters ? `<span class="m-filter-count num">${activeFilters}</span>` : ''}
              </button>
              <button type="button" class="m-filter-pill ${state.ticketMine ? 'is-on' : ''}" data-action="m-toggle-ticket-mine">
                <span>${tr('Của tôi', 'Mine')}</span>
              </button>
            </div>
            <button type="button" class="m-filter-pill" data-action="open-ticket-sort-sheet">
              <span>${esc(curSortLabel)}</span>
              ${icon('chevron', 'xs')}
            </button>
          </div>
        ` : ''}
        ${rowsHtml}
        ${mFab({ label: S.tickets.create, iconName: 'plus', action: 'new-ticket' })}
      </div>
    `;
  }

  function renderTickets() {
    const u = currentUser();
    const source = visibleTickets(u);
    const isQueue = usesTicketQueue(u);
    if (typeof isMobileShell === 'function' && isMobileShell()) {
      return renderTicketsMobile(source, u);
    }
    return `<div class="tickets-page-container ${isQueue ? 'staff-ticket-page' : 'personal-ticket-page'}">
      ${ticketHeader(u, 'tickets')}
      ${isQueue ? renderTicketQueue(source, u) : renderPersonalTickets(source)}
    </div>`;
  }
  function mapMarkup(selected) {const rooms=[{x:12,y:12,w:124,h:100},{x:148,y:12,w:260,h:100},{x:12,y:128,w:244,h:140},{x:272,y:128,w:136,h:64},{x:272,y:204,w:136,h:64}];return `<svg class="map" viewBox="0 0 420 280" role="group" aria-label="${S.tickets.location}">${rooms.map((r,i)=>`<g tabindex="0" role="button" data-action="map-room" data-index="${i}" aria-label="${esc(S.tickets.locations[i])}" aria-pressed="${i===selected}"><rect class="map-room ${i===selected?'selected':''}" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="4"/><text x="${r.x+r.w/2}" y="${r.y+r.h/2+6}" text-anchor="middle" style="font-size:16px">${esc(S.tickets.locations[i])}</text></g>`).join('')}<path class="map-line" d="M12 120h396M264 128v140"/></svg>`;}
  function getDraft() {if(state.draft?.userId===state.userId)return state.draft;if(state.kiosk)return null;const drafts=readStored(STORAGE.draft,{});return drafts[state.userId]||null;}
  function openTicketForm(anonymous=null, serviceType=null, ticketType=null) {
    if(!currentUser())return;
    state.formContext={anonymous, serviceType, ticketType};
    go('ticket-new');
  }
  
  /* === SETTINGS PAGE (10 GROUPS) === */

  function renderServiceMetaBox(t) {
    const m = t?.serviceMeta;
    const rows = [];
    if (t?.topic) {
      rows.push([t.ticketType === 'report' ? tr('Nhóm báo cáo', 'Report Category') : tr('Chủ đề khiếu nại', 'Complaint Topic'), tx(t.topic)]);
    }
    if (t?.serviceType === 'insurance' && m?.insuranceType) {
      rows.push([tr('Nghiệp vụ bảo hiểm', 'Insurance Matter'), tx(m.insuranceType)]);
    }
    if (t?.serviceType === 'interdept' && m?.suggestedDept) {
      rows.push([tr('Đơn vị đề xuất phối hợp', 'Suggested Dept'), S.tickets.depts[m.suggestedDept] || m.suggestedDept]);
    }
    if (t?.serviceType === 'document' && m) {
      if (m.docType) rows.push([tr('Loại giấy tờ', 'Document Type'), tx(m.docType)]);
      if (m.purpose) rows.push([tr('Mục đích sử dụng', 'Purpose'), tx(m.purpose)]);
      if (m.language) rows.push([tr('Ngôn ngữ', 'Language'), S.tickets.documentLanguages[m.language] || m.language]);
      if (m.delivery) rows.push([tr('Hình thức nhận', 'Delivery'), S.tickets.documentDeliveries[m.delivery] || m.delivery]);
    }
    if (!rows.length) return '';
    return `
      <div class="service-meta-box mb20">
        ${rows.map(([k, v]) => `
          <div class="service-meta-item">
            <span class="caption muted">${esc(k)}</span>
            <strong>${esc(v)}</strong>
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderAssignDeptInline(t) {
    const depts = [
      { key: 'HR', label: S.tickets.depts.HR },
      { key: 'ADMIN', label: S.tickets.depts.ADMIN },
      { key: 'FINANCE', label: S.tickets.depts.FINANCE },
      { key: 'TECHNICAL', label: S.tickets.depts.TECHNICAL },
      { key: 'HSE', label: S.tickets.depts.HSE },
      { key: 'PRODUCTION', label: S.tickets.depts.PRODUCTION }
    ];
    const primary = t.primaryDept || 'HR';
    const supporting = t.supportingDepts || [];
    return `
      <form id="assign-dept-form" data-id="${t.id}" class="inline-coord-form mt12" novalidate>
        <div class="field mb12">
          <label for="primary-dept"><strong>${S.tickets.primaryDept}</strong></label>
          <select id="primary-dept" name="primaryDept" required>
            ${depts.map(d => `<option value="${d.key}" ${primary === d.key ? 'selected' : ''}>${esc(d.label)}</option>`).join('')}
          </select>
        </div>
        <div class="field mb12">
          <label><strong>${S.tickets.supportingDepts}</strong></label>
          <div class="coord-dept-checks mt4">
            ${depts.map(d => `
              <label class="check">
                <input type="checkbox" name="supportingDepts" value="${d.key}" ${supporting.includes(d.key) ? 'checked' : ''}>
                <span>${esc(d.label)}</span>
              </label>
            `).join('')}
          </div>
        </div>
        <div class="field mb12">
          <label for="dept-note">${tr('Ghi chú điều phối nội bộ (chỉ HR thấy)', 'Internal coordination note (HR only)')}</label>
          <textarea id="dept-note" name="deptNote" rows="2" placeholder="${esc(tr('Ghi chú phân công cho các đơn vị...', 'Assignment notes for supporting departments...'))}"></textarea>
        </div>
        <div class="row gap8" style="justify-content:flex-end">
          <button type="button" class="btn ghost" data-action="cancel-assign-dept">${S.common.cancel}</button>
          <button type="submit" class="btn primary">${icon('checkCircle','sm')}${tr('Lưu điều phối', 'Save Routing')}</button>
        </div>
      </form>
    `;
  }

