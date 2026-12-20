// === SLA REPORT: DISPLAY AND CSV FROM A SHARED CLOSED-TICKET METRIC ===
  function reportMetrics(data = db, u = currentUser()) {
    const tickets = visibleTickets(u, data);
    const closed = tickets.filter(ticket => ticket.status === 'done');
    const rated = closed.filter(ticket => ticket.csat);
    const onTime = closed.filter(ticket => {
      const sla = ticketSla(ticket);
      return sla.remaining >= 0 && sla.hard >= 0;
    }).length;
    return {
      tickets,
      closed,
      percent: closed.length ? Math.round(onTime / closed.length * 100) : null,
      average: rated.length ? (rated.reduce((sum, ticket) => sum + ticket.csat, 0) / rated.length).toFixed(1) : null,
      responses: rated.length,
      pending: tickets.filter(ticket => ticket.pendingClosure).length
    };
  }
  function openReport() {
    if (!confidential(currentUser())) return toast(S.common.denied, true);
    go('sla-report');
  }
  function exportSla() {
    if(!confidential(currentUser()))return toast(S.common.denied,true);const m=reportMetrics(),rows=[[tr('# iLD Coffee Vietnam - Bao cao SLA & CSAT', '# iLD Coffee Vietnam - SLA & CSAT Report')],[S.tickets.reportTitle,dateLabel(ENV.businessDate)],[S.tickets.inTime,m.percent===null?S.common.none:m.percent+'%'],[S.tickets.csat,m.average||S.common.none],[S.tickets.csatLabel,m.responses],[S.tickets.waitingRating,m.pending],[],[S.tickets.code,S.tickets.title,S.tickets.ticketType,S.tickets.serviceType,S.tickets.priority,S.tickets.creator,S.tickets.handler,S.common.status,S.tickets.secure,S.tickets.sla,S.tickets.csatLabel]];
    sortTickets(m.tickets).forEach(t=>rows.push([t.code,tx(t.title),S.tickets.ticketTypes[t.ticketType||'request'],serviceTypeLabel(t),(t.ticketType||'request')==='request'?S.tickets.priorities[t.priority||'normal']:tr('Không áp dụng', 'N/A'),t.anonymous?S.common.anonymous:personName(t.creator),personName(t.assignee),S.tickets.states[t.status],t.anonymous?S.common.yes:S.common.no,ticketSla(t).remaining,t.csat||(t.autoClosed?S.tickets.closureAutoBadge:'')]));
    rows.push([],[S.common.status,S.tickets.normal,S.tickets.secure,S.tickets.total]);Object.entries(S.tickets.states).forEach(([k,v])=>{const list=m.tickets.filter(t=>t.status===k);rows.push([v,list.filter(t=>!t.anonymous).length,list.filter(t=>t.anonymous).length,list.length]);});
    downloadCsvRows(S.tickets.csvFile, rows);
    toast(S.tickets.exported);
  }

  /* === SLA REPORT PAGE === */
  function renderSlaReportPage() {
    const u = currentUser();
    if (!confidential(u)) {
      toast(S.common.denied, true);
      go('tickets');
      return '';
    }
    const list = visibleTickets(u);
    const sorted = sortTickets(list);
    const escalated = sorted.filter(t => ticketEscalationInfo(t)?.level >= 2);
    const mobile = typeof isMobileShell === 'function' && isMobileShell();
    const m = reportMetrics();
    const openList = list.filter(t => t.status !== 'done');
    const openOnTime = openList.filter(t => !ticketSla(t).overdue).length;
    const openNote = openList.length ? tr(
      `${openOnTime}/${openList.length} phiếu đang mở còn hạn`,
      `${openOnTime}/${openList.length} open tickets on time`
    ) : tr('Không có phiếu đang mở', 'No open tickets');
    const metrics = [
      { id: 'sla', value: m.percent === null ? S.common.none : m.percent + '%',
        label: tr('Phiếu đã đóng đúng hạn', 'Closed tickets on time'), note: openNote },
      { id: 'csat', value: m.average ?? S.common.none, unit: m.average ? '/5' : '',
        label: S.tickets.csat, note: fmt(S.tickets.responses, { n: m.responses }) },
      { id: 'pending', value: m.pending, label: S.tickets.waitingRating }
    ];
    const exportLabel = esc(S.tickets.export);
    const backLabel = esc(S.common.back);
    const reportTitle = tr('Báo cáo SLA & CSAT', 'SLA & CSAT Report');
    const dueLabel = tr('Hạn SLA', 'SLA due');
    const dueTitle = tr('Phiếu theo hạn SLA', 'Tickets by SLA deadline');
    const noTickets = tr('Không có phiếu', 'No tickets');
    const statusTitle = tr('Phiếu theo trạng thái', 'Tickets by status');
    const escalationTitle = tr('Phiếu chuyển cấp', 'Escalated tickets');
    const statusRows = Object.entries(S.tickets.states).map(([key]) => {
      const group = m.tickets.filter(t => t.status === key);
      return `<tr><th scope="row">${statusBadge({status:key})}</th><td class="num">${group.filter(t => !t.anonymous).length}</td>
        <td class="num">${group.filter(t => t.anonymous).length}</td><td class="num sla-status-total">${group.length}</td></tr>`;
    }).join('');
    const escalationRows = escalated.map(t => {
      const info = ticketEscalationInfo(t);
      return `<li><button class="sla-ticket-button" type="button" data-action="open-ticket" data-id="${esc(t.id)}">
        <span class="sla-ticket-intro"><span class="ticket-code num">${esc(t.code)}</span><strong>${esc(tx(t.title))}</strong>${mobile ? `<span class="sla-mobile-meta">${esc(serviceTypeLabel(t))}</span>` : ''}</span>
        <span class="sla-row-badge"><span class="badge ${esc(info.cls)}">${esc(info.label)}</span></span>
      </button></li>`;
    }).join('');
    const deadlines = sorted.slice(0, mobile ? 12 : 10);
    const dueTable = !deadlines.length ? `<p class="sla-empty">${noTickets}</p>` : mobile ? `
      <ul class="sla-ticket-list">
        ${deadlines.map(t => `<li><button class="sla-ticket-button sla-deadline-button" type="button" data-action="open-ticket" data-id="${esc(t.id)}">
          <span class="sla-ticket-intro"><span class="ticket-code num">${esc(t.code)}</span><strong>${esc(tx(t.title))}</strong><span class="sla-mobile-meta">${esc(serviceTypeLabel(t))}</span></span>
          <span class="sla-deadline-badges">${ticketStatusCellBadge(t)}${slaInlineMarkup(t)}</span>
        </button></li>`).join('')}
      </ul>` : `
      <table class="sla-table sla-deadline-table" aria-labelledby="sla-deadline-heading">
        <thead><tr><th scope="col">${S.tickets.code}</th><th scope="col">${S.tickets.title}</th>
          <th scope="col">${S.common.status}</th><th scope="col">${dueLabel}</th></tr></thead>
        <tbody>${deadlines.map(t => `<tr data-action="open-ticket" data-id="${esc(t.id)}">
          <th scope="row"><span class="ticket-code num">${esc(t.code)}</span></th>
          <td><button class="sla-table-link" type="button" data-action="open-ticket" data-id="${esc(t.id)}">${esc(tx(t.title))}</button></td>
          <td>${ticketStatusCellBadge(t)}</td><td class="sla-deadline-due">${slaInlineMarkup(t)}</td>
        </tr>`).join('')}</tbody>
      </table>`;
    return `
      <div class="sla-report-page">
        <header class="sla-header">
          <button type="button" class="btn ghost sla-back" data-action="go-back" data-fallback="tickets" aria-label="${backLabel}" title="${backLabel}">${icon('left','sm')}<span>${backLabel}</span></button>
          <h1>${reportTitle}</h1>
          <button type="button" class="btn primary sla-export" data-action="export-sla" aria-label="${exportLabel}" title="${exportLabel}">${icon('download','sm')}<span>${exportLabel}</span></button>
        </header>
        <dl class="sla-measure-strip">
          ${metrics.map(kpi => `<div class="sla-measure" data-sla-kpi="${kpi.id}">
            <dt>${kpi.label}</dt><dd class="sla-measure-value num${kpi.value === S.common.none ? ' is-empty' : ''}">${kpi.value}${kpi.unit ? `<span class="sla-measure-unit">${kpi.unit}</span>` : ''}</dd>
            ${kpi.note ? `<dd class="sla-measure-note">${kpi.note}</dd>` : ''}
          </div>`).join('')}
        </dl>
        <section class="sla-section" aria-labelledby="sla-status-heading">
          <h2 id="sla-status-heading">${statusTitle}</h2>
          <table class="sla-table sla-status-table" aria-labelledby="sla-status-heading">
            <thead><tr><th scope="col">${S.common.status}</th><th scope="col">${S.tickets.normal}</th><th scope="col">${S.tickets.secure}</th><th scope="col">${S.tickets.total}</th></tr></thead>
            <tbody>${statusRows}</tbody>
          </table>
        </section>
        <section class="sla-section" aria-labelledby="sla-escalation-heading">
          <h2 id="sla-escalation-heading">${escalationTitle}<span class="sla-tally num">${escalated.length}</span></h2>
          ${escalationRows ? `<ul class="sla-ticket-list">${escalationRows}</ul>` : `<p class="sla-empty">${tr('Không có phiếu chuyển cấp', 'No escalated tickets')}</p>`}
        </section>
        <section class="sla-section" aria-labelledby="sla-deadline-heading">
          <h2 id="sla-deadline-heading">${dueTitle}</h2>
          ${dueTable}
        </section>
        <details class="sla-policy">
          <summary>${tr('Ngưỡng chuyển cấp', 'Escalation thresholds')}</summary>
          <dl>
            <div><dt>${tr('Cấp 1 · Cảnh báo sớm', 'Tier 1 · Early warning')}</dt><dd>${tr('Còn ≤ 1 ngày trước một trong hai hạn', '≤ 1 day to either deadline')}</dd></div>
            <div><dt>${tr('Cấp 2 · Trưởng phòng HR', 'Tier 2 · HR Manager')}</dt><dd>${tr('Vượt 7 ngày làm việc chuẩn', 'Over 7 standard working days')}</dd></div>
            <div><dt>${tr('Cấp 3 · Tổng Giám đốc', 'Tier 3 · General Director')}</dt><dd>${tr('Vượt 15 ngày dương lịch, kể cả khi tạm dừng', 'Over 15 calendar days, including pauses')}</dd></div>
          </dl>
          <p>${S.tickets.standard}</p>
        </details>
      </div>
    `;
  }
