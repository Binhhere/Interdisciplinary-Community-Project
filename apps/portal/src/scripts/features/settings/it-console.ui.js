// === IT SYSTEM & DEV CONSOLE (WAVE 0 SCAFFOLD — EXPANDED TO 5 TABS IN WAVE 2) ===
(function () {
  const itConsoleState = {
    loading: false,
    fetchedForUser: null,
    approvals: null,
    decidingId: null,
    lastError: '',
    staleWarning: null
  };

  function isHttpOrigin() {
    return typeof window !== 'undefined' &&
      typeof fetch === 'function' &&
      typeof location !== 'undefined' &&
      (location.protocol === 'http:' || location.protocol === 'https:');
  }

  function str(key, fallback) {
    return (typeof S !== 'undefined' && S.itConsole && S.itConsole[key]) || fallback;
  }

  function formatTimestamp(iso) {
    if (!iso) return '—';
    const raw = String(iso);
    if (raw.length >= 16 && raw.includes('T')) {
      return `${raw.slice(0, 10)} ${raw.slice(11, 16)}`;
    }
    return raw;
  }

  function approvalStatusBadge(status) {
    if (status === 'APPROVED') {
      return `<span class="badge st-green">${icon('checkCircle', 'xs')} ${esc(str('statusApproved', 'Đã duyệt'))}</span>`;
    }
    if (status === 'REJECTED') {
      return `<span class="badge st-red">${icon('close', 'xs')} ${esc(str('statusRejected', 'Từ chối'))}</span>`;
    }
    return `<span class="badge st-amber">${icon('clock', 'xs')} ${esc(str('statusPending', 'Chờ duyệt'))}</span>`;
  }

  function outcomeBadge(outcome) {
    const upper = String(outcome || 'OK').toUpperCase();
    if (upper === 'DENIED' || upper === 'REJECTED') {
      return `<span class="badge st-red">${icon('alert', 'xs')} ${esc(upper)}</span>`;
    }
    if (upper === 'PENDING') {
      return `<span class="badge st-amber">${icon('clock', 'xs')} ${esc(upper)}</span>`;
    }
    return `<span class="badge st-green">${icon('check', 'xs')} ${esc(upper)}</span>`;
  }

  function loadItConsoleData(force = false) {
    const u = typeof currentUser === 'function' ? currentUser() : null;
    if (!u || !canAccessItConsole(u) || !isHttpOrigin() || !ENV?.portalApiBase) {
      return Promise.resolve(null);
    }
    if (itConsoleState.loading && !force) return Promise.resolve(null);

    if (itConsoleState.fetchedForUser && itConsoleState.fetchedForUser !== u.id) {
      itConsoleState.staleWarning = null;
    }
    itConsoleState.loading = true;
    itConsoleState.fetchedForUser = u.id;
    itConsoleState.lastError = '';

    const stateReq = typeof window.syncPortalServerState === 'function'
      ? window.syncPortalServerState(true)
      : fetch(`${ENV.portalApiBase}/state`, { credentials: 'same-origin' })
          .then(r => (r.ok ? r.json().catch(() => null) : null))
          .catch(() => null);

    const approvalsReq = fetch(`${ENV.portalApiBase}/admin/approvals`, {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' }
    })
      .then(r => (r.ok ? r.json().catch(() => null) : null))
      .catch(() => null);

    return Promise.all([stateReq, approvalsReq])
      .then(([srvState, approvalsRes]) => {
        if (srvState && typeof srvState === 'object') {
          state.serverState = { ...(state.serverState || {}), ...srvState };
        }
        if (Array.isArray(approvalsRes)) {
          itConsoleState.approvals = approvalsRes;
        } else if (approvalsRes && Array.isArray(approvalsRes.approvals)) {
          itConsoleState.approvals = approvalsRes.approvals;
        } else if (Array.isArray(state.serverState?.pendingApprovals)) {
          itConsoleState.approvals = state.serverState.pendingApprovals;
        }
        if (itConsoleState.staleWarning && Array.isArray(itConsoleState.approvals)) {
          const tracked = itConsoleState.approvals.find(a => a && a.id === itConsoleState.staleWarning.approvalId);
          if (!tracked || tracked.status !== 'PENDING_DUAL_APPROVAL') {
            itConsoleState.staleWarning = null;
          }
        }
      })
      .catch(() => {
        itConsoleState.lastError = S.common.error;
      })
      .finally(() => {
        itConsoleState.loading = false;
        if (state.route === 'it-console' && typeof renderPage === 'function') {
          renderPage(true);
        }
      });
  }

  function decideItApproval(approvalId, decision) {
    const u = typeof currentUser === 'function' ? currentUser() : null;
    if (!u || !canApproveDualControl(u)) {
      toast(S.common.denied, true);
      return Promise.resolve(false);
    }
    if (!isHttpOrigin() || !ENV?.portalApiBase) {
      toast(str('staticModeNotice', 'Cần máy chủ Portal để thực hiện phê duyệt Dual-Control.'), true);
      return Promise.resolve(false);
    }
    if (!approvalId || !['approve', 'reject'].includes(decision) || itConsoleState.decidingId) {
      return Promise.resolve(false);
    }

    itConsoleState.decidingId = approvalId;
    itConsoleState.staleWarning = null;
    if (state.route === 'it-console' && typeof renderPage === 'function') renderPage(true);

    return fetch(`${ENV.portalApiBase}/admin/approvals/${encodeURIComponent(approvalId)}/decide`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ decision })
    })
      .then(async res => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (res.status === 409 && body?.code === 'STALE_APPROVAL') {
            const staleMessage = tr(
              `Yêu cầu ${approvalId} đã cũ vì thông tin tài khoản đã thay đổi kể từ lúc tạo yêu cầu. Vui lòng từ chối yêu cầu này và đề nghị IT lập yêu cầu mới.`,
              `Request ${approvalId} is stale because the account changed since this request was created. Please reject this stale request and ask IT to submit a fresh one.`
            );
            itConsoleState.staleWarning = { approvalId, message: staleMessage };
            toast(body?.error || staleMessage, true);
            await loadItConsoleData(true);
            return false;
          }
          toast(body?.error || S.common.error, true);
          if (res.status === 409) {
            await loadItConsoleData(true);
          }
          return false;
        }
        itConsoleState.staleWarning = null;
        toast(decision === 'approve' ? str('approvedToast', 'Đã phê duyệt yêu cầu Dual-Control.') : str('rejectedToast', 'Đã từ chối yêu cầu Dual-Control.'));
        await loadItConsoleData(true);
        return true;
      })
      .catch(() => {
        toast(S.common.error, true);
        return false;
      })
      .finally(() => {
        itConsoleState.decidingId = null;
        if (state.route === 'it-console' && typeof renderPage === 'function') renderPage(true);
      });
  }

  function renderItConsolePage() {
    const u = typeof currentUser === 'function' ? currentUser() : null;
    const pageTitle = str('title', tr('Quản trị Hệ thống & Dev IT', 'IT System & Dev Console'));
    const isMob = typeof isMobileShell === 'function' && isMobileShell();

    if (!u || typeof canAccessItConsole !== 'function' || !canAccessItConsole(u)) {
      if (isMob) {
        return `<div class="m-page">${mSubpageHeader({ title: pageTitle, fallback: 'more' })}<div class="m-sub-body">${mEmptyState({ iconName: 'lock', title: S.common.denied, actionHtml: `<button type="button" class="btn primary" data-action="go-home">${icon('home', 'xs')} ${esc(S.nav.home)}</button>` })}</div></div>`;
      }
      return `<div class="subpage-container">${backRow(pageTitle, 'settings')}${empty(S.common.denied, btn(S.nav.home, 'go-home', 'home', 'primary'))}</div>`;
    }

    const httpActive = isHttpOrigin();
    if (httpActive && !itConsoleState.loading && itConsoleState.fetchedForUser !== u.id) {
      loadItConsoleData(false);
    }

    const srv = state.serverState || null;
    const cfg = srv?.systemConfig || db?.systemConfig || SYSTEM_CONFIG_DEFAULTS;
    const users = Array.isArray(srv?.users)
      ? srv.users
      : (db?.people || []).filter(p => p && p.username);
    const approvals = Array.isArray(itConsoleState.approvals)
      ? itConsoleState.approvals
      : (Array.isArray(srv?.pendingApprovals) ? srv.pendingApprovals : (db?.pendingApprovals || []));
    const pendingCount = approvals.filter(a => a && a.status === 'PENDING_DUAL_APPROVAL').length;
    const auditLogs = (Array.isArray(srv?.auditLogs) ? srv.auditLogs : (db?.auditLogs || [])).slice(0, 20);
    const canApprove = typeof canApproveDualControl === 'function' && canApproveDualControl(u);
    const canManage = typeof canManageItSystem === 'function' && canManageItSystem(u);
    const rbacNotice = cfg?.security?.threatModelNotice || str('rbacNotice', '');

    const refreshBtn = httpActive
      ? `<button type="button" class="btn ghost sm" data-action="it-console-refresh" ${itConsoleState.loading ? 'disabled' : ''}>${icon('shield', 'xs')}<span>${esc(itConsoleState.loading ? S.common.loading : str('refresh', 'Làm mới'))}</span></button>`
      : '';

    const bodyHtml = `
      <div class="itc-page">
        <section class="panel panel-pad itc-summary-bar">
          <div class="itc-summary-identity">
            ${avatar(u.id)}
            <div class="minw0">
              <div class="itc-summary-title">${esc(tx(u.name))} <span class="num muted">(${esc(u.id)})</span></div>
              <div class="itc-role-pills">
                <span class="badge st-blue">${icon('shield', 'xs')} ${esc(u.role)}</span>
                ${canManage ? `<span class="badge st-violet">${icon('tools', 'xs')} ${esc(tr('Quản trị cấu hình IT', 'IT System Admin'))}</span>` : ''}
                ${canApprove ? `<span class="badge st-green">${icon('checkCircle', 'xs')} ${esc(tr('Thẩm quyền duyệt Dual-Control', 'Dual-Control Approver'))}</span>` : ''}
                <span class="badge ${httpActive && srv ? 'st-green' : 'st-slate'}">${icon(httpActive && srv ? 'wifi' : 'database', 'xs')} ${esc(httpActive && srv ? tr('Đồng bộ máy chủ', 'Server synced') : tr('Chế độ tĩnh', 'Static mode'))}</span>
              </div>
            </div>
          </div>
          ${!isMob && refreshBtn ? `<div class="itc-summary-actions">${refreshBtn}</div>` : ''}
        </section>

        <div class="notice itc-rbac-notice" role="note">
          ${icon('shield', 'sm')}
          <span>${esc(rbacNotice)}</span>
        </div>

        ${!httpActive ? `<div class="notice itc-static-notice">${icon('info', 'sm')}<span>${esc(str('staticModeNotice', ''))}</span></div>` : ''}

        <section class="panel panel-pad itc-section">
          <div class="itc-section-head">
            <h3 class="itc-section-title">${icon('lock', 'sm')}<span>${esc(str('approvalsTitle', 'Yêu cầu chờ duyệt Dual-Control'))}</span></h3>
            <span class="badge ${pendingCount > 0 ? 'st-amber' : 'st-slate'} num">${pendingCount}</span>
          </div>
          ${itConsoleState.staleWarning ? `
            <div class="notice warning itc-static-notice itc-stale-warning" role="alert" data-stale-approval-id="${esc(itConsoleState.staleWarning.approvalId)}">
              ${icon('alert', 'sm')}
              <span>${esc(itConsoleState.staleWarning.message)}</span>
            </div>
          ` : ''}
          ${approvals.length ? `
            <div class="itc-approval-list">
              ${approvals.map(a => {
                const isPending = a.status === 'PENDING_DUAL_APPROVAL';
                const canDecideItem = isPending && canApprove && a.requestedBy !== u.id;
                const busy = itConsoleState.decidingId === a.id;
                const isStale = Boolean(itConsoleState.staleWarning && itConsoleState.staleWarning.approvalId === a.id && isPending);
                return `
                  <article class="itc-approval-card">
                    <div class="itc-approval-head">
                      <div class="row gap8 wrap items-center">
                        <strong class="num">${esc(a.id)}</strong>
                        <span class="badge st-slate">${esc(a.type)}</span>
                        ${approvalStatusBadge(a.status)}
                        ${isStale ? `<span class="badge st-amber">${icon('alert', 'xs')} ${esc(tr('Đã thay đổi · Cần từ chối', 'Stale · Reject required'))}</span>` : ''}
                      </div>
                      <span class="caption muted num">${esc(formatTimestamp(a.requestedAt))}</span>
                    </div>
                    <p class="itc-approval-summary">${esc(a.summary || '')}</p>
                    <div class="itc-approval-meta">
                      <span class="caption muted">${esc(tr('Người yêu cầu:', 'Requested by:'))} <strong class="num">${esc(a.requestedBy)}</strong> (${esc(a.requestedByRole || '')})</span>
                      ${a.decidedBy ? `<span class="caption muted">${esc(tr('Người xử lý:', 'Decided by:'))} <strong class="num">${esc(a.decidedBy)}</strong></span>` : ''}
                    </div>
                    ${canDecideItem ? `
                      <div class="itc-approval-actions">
                        <button type="button" class="btn primary sm" data-action="it-approval-decide" data-id="${esc(a.id)}" data-decision="approve" ${busy ? 'disabled' : ''}>${icon('check', 'xs')}<span>${esc(str('approve', 'Phê duyệt'))}</span></button>
                        <button type="button" class="btn ghost danger sm" data-action="it-approval-decide" data-id="${esc(a.id)}" data-decision="reject" ${busy ? 'disabled' : ''}>${icon('close', 'xs')}<span>${esc(str('reject', 'Từ chối'))}</span></button>
                      </div>
                    ` : (isPending ? `<div class="itc-approval-wait"><span class="badge st-amber">${icon('clock', 'xs')} ${esc(tr('Chờ Trưởng phòng HR hoặc Tổng Giám đốc phê duyệt', 'Awaiting HR Manager or General Director approval'))}</span></div>` : '')}
                  </article>
                `;
              }).join('')}
            </div>
          ` : empty(str('approvalsEmpty', 'Không có yêu cầu Dual-Control nào.'))}
        </section>

        <section class="panel panel-pad itc-section">
          <div class="itc-section-head">
            <h3 class="itc-section-title">${icon('users', 'sm')}<span>${esc(str('accountsTitle', 'Danh sách tài khoản (1 người = 1 email)'))}</span></h3>
            <span class="badge st-slate num">${users.length}</span>
          </div>
          <div class="table-wrap itc-table-wrap">
            <table class="data-table itc-table">
              <thead>
                <tr>
                  <th>${esc(str('colId', 'Mã NV'))}</th>
                  <th>${esc(str('colName', 'Họ tên'))}</th>
                  <th>${esc(str('colUsername', 'Tên đăng nhập'))}</th>
                  <th>${esc(str('colEmail', 'Email'))}</th>
                  <th>${esc(str('colRole', 'Vai trò'))}</th>
                  <th>${esc(str('colDept', 'Bộ phận'))}</th>
                  <th>${esc(str('colStatus', 'Trạng thái'))}</th>
                </tr>
              </thead>
              <tbody>
                ${users.map(p => `
                  <tr>
                    <td data-label="${esc(str('colId', 'Mã NV'))}" class="num">${esc(p.id)}</td>
                    <td data-label="${esc(str('colName', 'Họ tên'))}"><strong>${esc(tx(p.name))}</strong></td>
                    <td data-label="${esc(str('colUsername', 'Tên đăng nhập'))}" class="num">${esc(p.username || '—')}</td>
                    <td data-label="${esc(str('colEmail', 'Email'))}" class="num itc-email-cell">${esc(p.email || '—')}</td>
                    <td data-label="${esc(str('colRole', 'Vai trò'))}"><span class="badge st-blue">${esc(p.role || '—')}</span></td>
                    <td data-label="${esc(str('colDept', 'Bộ phận'))}">${esc(tx(p.department || '—'))}</td>
                    <td data-label="${esc(str('colStatus', 'Trạng thái'))}">
                      ${p.locked
                        ? `<span class="badge st-red">${icon('lock', 'xs')} ${esc(str('statusLocked', 'Đã khóa'))}</span>`
                        : `<span class="badge st-green">${icon('checkCircle', 'xs')} ${esc(str('statusActive', 'Hoạt động'))}</span>`}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </section>

        <section class="panel panel-pad itc-section">
          <div class="itc-section-head">
            <h3 class="itc-section-title">${icon('file', 'sm')}<span>${esc(str('auditTitle', 'Nhật ký kiểm toán bảo mật'))}</span></h3>
            <span class="badge st-slate num">${auditLogs.length}</span>
          </div>
          ${auditLogs.length ? `
            <div class="table-wrap itc-table-wrap">
              <table class="data-table itc-table">
                <thead>
                  <tr>
                    <th>${esc(str('colTime', 'Thời gian'))}</th>
                    <th>${esc(str('colActor', 'Người thực hiện'))}</th>
                    <th>${esc(str('colAction', 'Hành động'))}</th>
                    <th>${esc(str('colTarget', 'Đối tượng'))}</th>
                    <th>${esc(str('colOutcome', 'Kết quả'))}</th>
                    <th>${esc(str('colSummary', 'Tóm tắt'))}</th>
                  </tr>
                </thead>
                <tbody>
                  ${auditLogs.map(log => `
                    <tr>
                      <td data-label="${esc(str('colTime', 'Thời gian'))}" class="num">${esc(formatTimestamp(log.timestamp))}</td>
                      <td data-label="${esc(str('colActor', 'Người thực hiện'))}" class="num">${esc(log.actorId)} · ${esc(log.actorRole)}</td>
                      <td data-label="${esc(str('colAction', 'Hành động'))}" class="num">${esc(log.action)}</td>
                      <td data-label="${esc(str('colTarget', 'Đối tượng'))}" class="num">${esc(log.target || '—')}</td>
                      <td data-label="${esc(str('colOutcome', 'Kết quả'))}">${outcomeBadge(log.outcome)}</td>
                      <td data-label="${esc(str('colSummary', 'Tóm tắt'))}">${esc(log.summary || '—')}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : empty(str('auditEmpty', 'Chưa có bản ghi kiểm toán.'))}
        </section>

        <section class="panel panel-pad itc-section">
          <div class="itc-section-head">
            <h3 class="itc-section-title">${icon('settings', 'sm')}<span>${esc(tr('Cấu hình vận hành hiện hành', 'Active System Configuration'))}</span></h3>
          </div>
          <dl class="detail-facts itc-config-facts">
            <dt>${esc(tr('Mô hình AI chính', 'Primary AI Model'))}</dt>
            <dd class="num">${esc(cfg?.ai?.geminiModel || 'gemini-3.5-flash-lite')} · Azure ${esc(cfg?.ai?.azureDeployment || 'gpt-6-luna')} (${esc(cfg?.ai?.azureDataZone || 'EU Data Zone')})</dd>
            <dt>${esc(tr('Định mức SLA', 'SLA Policy'))}</dt>
            <dd class="num">${esc(String(cfg?.sla?.standardWorkDays ?? 7))}d · max ${esc(String(cfg?.sla?.maxCalendarDays ?? 15))}d · CSAT ${esc(String(cfg?.sla?.autoCloseDays ?? 3))}d</dd>
            <dt>${esc(tr('Cơ chế Dual-Control', 'Dual-Control Policy'))}</dt>
            <dd><span class="badge st-green">${icon('shield', 'xs')} ${esc(cfg?.security?.dualControlRequired !== false ? S.common.on : S.common.off)}</span></dd>
            <dt>${esc(tr('Banner bảo trì', 'Maintenance Banner'))}</dt>
            <dd>${esc(cfg?.company?.maintenanceBanner || S.common.none)}</dd>
          </dl>
        </section>
      </div>
    `;

    if (isMob) {
      return `
        <div class="m-page">
          ${mSubpageHeader({ title: pageTitle, fallback: 'more', rightHtml: refreshBtn })}
          <div class="m-sub-body">${bodyHtml}</div>
        </div>
      `;
    }

    return `
      <div class="subpage-container">
        ${backRow(pageTitle, 'settings')}
        ${bodyHtml}
      </div>
    `;
  }

  if (typeof window !== 'undefined') {
    window.renderItConsolePage = renderItConsolePage;
    window.loadItConsoleData = loadItConsoleData;
    window.decideItApproval = decideItApproval;
  }
})();
