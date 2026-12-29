// === IT ADMIN & DEVOPS CONSOLE (WAVE 2 — FULL 5-TAB CONSOLE) ===
(function () {
  const VALID_TABS = ['users', 'ai', 'ops', 'security', 'system'];
  const ALL_ROLES = [
    'EMPLOYEE_FACTORY',
    'ENGINEER',
    'HR_HANDLER',
    'HR_MANAGER',
    'GENERAL_DIRECTOR',
    'DEPT_MANAGER',
    'DIGITAL_ADMIN',
    'SUPER_ADMIN'
  ];

  const itConsoleState = {
    loading: false,
    providerLoading: false,
    fetchedForUser: null,
    lastRenderedUser: null,
    activeTab: null,
    users: null,
    approvals: null,
    auditLogs: null,
    providerStatus: null,
    providerError: '',
    decidingId: null,
    busyAction: '',
    lastError: '',
    conflictNotice: null, // { approvalId, code: 'STALE_APPROVAL' | 'ALREADY_DECIDED', message }
    userSearch: '',
    userRoleFilter: 'all',
    userStatusFilter: 'all',
    editingUserId: null,
    createUserFeedback: null, // { tone: 'error'|'warning'|'success', text, approvalId? }
    editUserFeedback: null,
    userActionFeedback: null,
    aiConfigFeedback: null,
    opsConfigFeedback: null,
    securityConfigFeedback: null,
    companyFeedback: null,
    importFeedback: null,
    approvalFilter: 'all',
    auditSearch: '',
    auditOutcomeFilter: 'all',
    auditActionFilter: 'all',
    importDraftText: ''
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

  function t(vi, en) {
    return typeof tr === 'function' ? tr(vi, en) : vi;
  }

  function getActiveUser() {
    return typeof currentUser === 'function' ? currentUser() : null;
  }

  function defaultTabForUser(u) {
    if (u && typeof canManageItSystem === 'function' && canManageItSystem(u)) return 'users';
    return 'security';
  }

  function resolveActiveTab(u, tabParam) {
    if (tabParam && VALID_TABS.includes(tabParam)) {
      itConsoleState.activeTab = tabParam;
      return tabParam;
    }
    if (!itConsoleState.activeTab || !VALID_TABS.includes(itConsoleState.activeTab)) {
      itConsoleState.activeTab = defaultTabForUser(u);
    }
    return itConsoleState.activeTab;
  }

  function formatTimestamp(iso) {
    if (!iso) return '—';
    const raw = String(iso);
    if (raw.length >= 16 && raw.includes('T')) {
      return `${raw.slice(0, 10)} ${raw.slice(11, 16)}`;
    }
    return raw;
  }

  function roleLabel(role) {
    const map = {
      EMPLOYEE_FACTORY: t('Kỹ sư nhà máy', 'Plant Engineer'),
      ENGINEER: t('Kỹ sư kỹ thuật', 'Maintenance Engineer'),
      HR_HANDLER: t('Chuyên viên Nhân sự', 'HR Specialist'),
      HR_MANAGER: t('Trưởng phòng Nhân sự', 'HR Manager'),
      GENERAL_DIRECTOR: t('Tổng Giám đốc', 'General Director'),
      DEPT_MANAGER: t('Trưởng bộ phận', 'Dept Manager'),
      DIGITAL_ADMIN: t('Truyền thông nội bộ', 'Internal Comms'),
      SUPER_ADMIN: t('Quản trị IT', 'IT Admin')
    };
    return map[role] || role;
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

  function renderInlineFeedback(fb, idAttr = '') {
    if (!fb || !fb.text) return '';
    const toneClass = fb.tone === 'error'
      ? 'itc-feedback is-error'
      : (fb.tone === 'warning' ? 'itc-feedback is-warning' : 'itc-feedback is-success');
    const ico = fb.tone === 'error' ? 'alert' : (fb.tone === 'warning' ? 'clock' : 'checkCircle');
    const roleAttr = fb.tone === 'error' ? 'alert' : 'status';
    const extraAttr = fb.approvalId ? ` data-dual-approval-id="${esc(fb.approvalId)}"` : '';
    return `
      <div ${idAttr ? `id="${esc(idAttr)}"` : ''} class="${toneClass}" role="${roleAttr}"${extraAttr}>
        ${icon(ico, 'sm')}
        <div class="itc-feedback-body">
          <span>${esc(fb.text)}</span>
          ${fb.approvalId ? ` <strong class="num">(${esc(fb.approvalId)})</strong>` : ''}
        </div>
      </div>
    `;
  }

  function getMergedConfig() {
    const base = typeof SYSTEM_CONFIG_DEFAULTS !== 'undefined' ? SYSTEM_CONFIG_DEFAULTS : {};
    const srvCfg = state.serverState?.systemConfig || db?.systemConfig || {};
    return {
      features: { ...(base.features || {}), ...(srvCfg.features || {}) },
      sla: { ...(base.sla || {}), ...(srvCfg.sla || {}) },
      security: { ...(base.security || {}), ...(srvCfg.security || {}) },
      storage: { ...(base.storage || {}), ...(srvCfg.storage || {}) },
      company: { ...(base.company || {}), ...(srvCfg.company || {}) },
      ai: {
        ...(base.ai || {}),
        ...(srvCfg.ai || {}),
        roleDefaultStyles: {
          ...((base.ai && base.ai.roleDefaultStyles) || {}),
          ...((srvCfg.ai && srvCfg.ai.roleDefaultStyles) || {})
        }
      }
    };
  }

  function getUsersList() {
    if (Array.isArray(itConsoleState.users)) return itConsoleState.users;
    if (Array.isArray(state.serverState?.users)) return state.serverState.users;
    return (db?.people || []).filter(p => p && p.username);
  }

  function getApprovalsList() {
    if (Array.isArray(itConsoleState.approvals)) return itConsoleState.approvals;
    if (Array.isArray(state.serverState?.pendingApprovals)) return state.serverState.pendingApprovals;
    return db?.pendingApprovals || [];
  }

  function getAuditLogsList() {
    if (Array.isArray(itConsoleState.auditLogs)) return itConsoleState.auditLogs;
    if (Array.isArray(state.serverState?.auditLogs)) return state.serverState.auditLogs;
    return db?.auditLogs || [];
  }

  function applyServerConfigLocally(systemConfig) {
    if (!systemConfig || typeof systemConfig !== 'object') return;
    state.serverState = { ...(state.serverState || {}), systemConfig: clone(systemConfig) };
    if (db) db.systemConfig = clone(systemConfig);
    if (typeof renderMaintenanceBanner === 'function') renderMaintenanceBanner();
  }

  function fetchProviderStatus(force = false) {
    const u = getActiveUser();
    if (!u || !isHttpOrigin() || !ENV?.cremaApiBase) return Promise.resolve(null);
    if (!hasRole(u, 'SUPER_ADMIN', 'HR_MANAGER')) {
      itConsoleState.providerStatus = null;
      itConsoleState.providerError = '';
      return Promise.resolve(null);
    }
    if (itConsoleState.providerLoading && !force) return Promise.resolve(null);

    itConsoleState.providerLoading = true;
    return fetch(`${ENV.cremaApiBase}/provider/status`, {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' }
    })
      .then(async res => {
        const body = await res.json().catch(() => null);
        if (!res.ok || !body) {
          itConsoleState.providerStatus = null;
          itConsoleState.providerError = (body && (body.detail || body.error)) ||
            t('Máy chủ Crema AI hiện ngoại tuyến hoặc chưa cấu hình khóa kết nối.', 'Crema AI backend is currently offline or missing service key.');
          return null;
        }
        itConsoleState.providerStatus = body;
        itConsoleState.providerError = '';
        return body;
      })
      .catch(() => {
        itConsoleState.providerStatus = null;
        itConsoleState.providerError = t('Không thể kết nối tới máy chủ Crema AI (chế độ dự phòng từ cấu hình Portal).', 'Unable to reach Crema AI backend (showing saved Portal configuration).');
        return null;
      })
      .finally(() => {
        itConsoleState.providerLoading = false;
        if (state.route === 'it-console' && typeof renderPage === 'function') {
          renderPage(true);
        }
      });
  }

  function loadItConsoleData(force = false) {
    const u = getActiveUser();
    if (!u || typeof canAccessItConsole !== 'function' || !canAccessItConsole(u) || !isHttpOrigin() || !ENV?.portalApiBase) {
      return Promise.resolve(null);
    }
    if (itConsoleState.loading && !force) return Promise.resolve(null);

    if (itConsoleState.fetchedForUser && itConsoleState.fetchedForUser !== u.id) {
      itConsoleState.conflictNotice = null;
      itConsoleState.editingUserId = null;
      itConsoleState.createUserFeedback = null;
      itConsoleState.editUserFeedback = null;
      itConsoleState.userActionFeedback = null;
      itConsoleState.aiConfigFeedback = null;
      itConsoleState.opsConfigFeedback = null;
      itConsoleState.securityConfigFeedback = null;
      itConsoleState.companyFeedback = null;
      itConsoleState.importFeedback = null;
      itConsoleState.activeTab = defaultTabForUser(u);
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

    const usersReq = fetch(`${ENV.portalApiBase}/admin/users`, {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' }
    })
      .then(r => (r.ok ? r.json().catch(() => null) : null))
      .catch(() => null);

    const auditReq = fetch(`${ENV.portalApiBase}/admin/audit`, {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' }
    })
      .then(r => (r.ok ? r.json().catch(() => null) : null))
      .catch(() => null);

    const providerReq = hasRole(u, 'SUPER_ADMIN', 'HR_MANAGER')
      ? fetchProviderStatus(true)
      : Promise.resolve(null);

    return Promise.all([stateReq, approvalsReq, usersReq, auditReq, providerReq])
      .then(([srvState, approvalsRes, usersRes, auditRes]) => {
        if (srvState && typeof srvState === 'object') {
          state.serverState = { ...(state.serverState || {}), ...srvState };
          if (srvState.systemConfig) applyServerConfigLocally(srvState.systemConfig);
        }
        if (Array.isArray(usersRes)) {
          itConsoleState.users = usersRes;
          if (state.serverState) state.serverState.users = usersRes;
        } else if (Array.isArray(state.serverState?.users)) {
          itConsoleState.users = state.serverState.users;
        }
        if (Array.isArray(approvalsRes)) {
          itConsoleState.approvals = approvalsRes;
        } else if (approvalsRes && Array.isArray(approvalsRes.approvals)) {
          itConsoleState.approvals = approvalsRes.approvals;
        } else if (Array.isArray(state.serverState?.pendingApprovals)) {
          itConsoleState.approvals = state.serverState.pendingApprovals;
        }
        if (Array.isArray(auditRes)) {
          itConsoleState.auditLogs = auditRes;
        } else if (Array.isArray(state.serverState?.auditLogs)) {
          itConsoleState.auditLogs = state.serverState.auditLogs;
        }
        if (itConsoleState.conflictNotice && itConsoleState.conflictNotice.code === 'STALE_APPROVAL' && Array.isArray(itConsoleState.approvals)) {
          const tracked = itConsoleState.approvals.find(a => a && a.id === itConsoleState.conflictNotice.approvalId);
          if (!tracked || tracked.status !== 'PENDING_DUAL_APPROVAL') {
            itConsoleState.conflictNotice = null;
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
    const u = getActiveUser();
    if (!u || typeof canApproveDualControl !== 'function' || !canApproveDualControl(u)) {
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
    itConsoleState.conflictNotice = null;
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
            const staleMessage = t(
              `Yêu cầu ${approvalId} đã cũ vì thông tin tài khoản đã thay đổi kể từ lúc tạo yêu cầu. Vui lòng từ chối yêu cầu này và đề nghị IT lập yêu cầu mới.`,
              `Request ${approvalId} is stale because the account changed since this request was created. Please reject this stale request and ask IT to submit a fresh one.`
            );
            itConsoleState.conflictNotice = { approvalId, code: 'STALE_APPROVAL', message: staleMessage };
            toast(body?.error || staleMessage, true);
            await loadItConsoleData(true);
            return false;
          }
          if (res.status === 409 && body?.code === 'ALREADY_DECIDED') {
            const decidedMsg = t(
              `Yêu cầu ${approvalId} đã được người duyệt khác xử lý trước đó. Danh sách vừa được đồng bộ lại trạng thái mới nhất.`,
              `Request ${approvalId} was already decided by another approver. The queue has been refreshed with the latest status.`
            );
            itConsoleState.conflictNotice = { approvalId, code: 'ALREADY_DECIDED', message: decidedMsg };
            toast(body?.error || decidedMsg, true);
            await loadItConsoleData(true);
            return false;
          }
          toast(body?.error || S.common.error, true);
          if (res.status === 409) {
            await loadItConsoleData(true);
          }
          return false;
        }
        itConsoleState.conflictNotice = null;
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

  function patchSystemConfig(patch, feedbackKey, successMsg) {
    const u = getActiveUser();
    if (!u || typeof canManageItSystem !== 'function' || !canManageItSystem(u)) {
      toast(S.common.denied, true);
      return Promise.resolve(false);
    }
    if (!isHttpOrigin() || !ENV?.portalApiBase) {
      itConsoleState[feedbackKey] = { tone: 'warning', text: str('staticModeNotice', 'Cần máy chủ Portal để lưu cấu hình.') };
      if (state.route === 'it-console') renderPage(true);
      return Promise.resolve(false);
    }

    itConsoleState.busyAction = feedbackKey;
    itConsoleState[feedbackKey] = null;
    if (state.route === 'it-console') renderPage(true);

    return fetch(`${ENV.portalApiBase}/admin/config`, {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(patch)
    })
      .then(async res => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = body?.error || S.common.error;
          itConsoleState[feedbackKey] = { tone: 'error', text: msg };
          toast(msg, true);
          return false;
        }
        if (body?.systemConfig) {
          applyServerConfigLocally(body.systemConfig);
        }
        itConsoleState[feedbackKey] = { tone: 'success', text: successMsg };
        toast(successMsg);
        await loadItConsoleData(true);
        return true;
      })
      .catch(() => {
        itConsoleState[feedbackKey] = { tone: 'error', text: S.common.error };
        toast(S.common.error, true);
        return false;
      })
      .finally(() => {
        itConsoleState.busyAction = '';
        if (state.route === 'it-console') renderPage(true);
      });
  }

  function submitCreateUser(form) {
    const u = getActiveUser();
    if (!u || !canManageItSystem(u)) return toast(S.common.denied, true);
    if (!isHttpOrigin() || !ENV?.portalApiBase) {
      itConsoleState.createUserFeedback = { tone: 'warning', text: str('staticModeNotice', 'Cần máy chủ Portal để tạo tài khoản.') };
      renderPage(true);
      return;
    }

    const fd = new FormData(form);
    const payload = {
      name: String(fd.get('name') || '').trim(),
      username: String(fd.get('username') || '').trim().toLowerCase(),
      email: String(fd.get('email') || '').trim().toLowerCase(),
      role: String(fd.get('role') || 'EMPLOYEE_FACTORY').trim(),
      department: String(fd.get('department') || '').trim()
    };

    if (payload.name.length < 2 || !/^[a-z][a-z0-9.]{2,49}$/.test(payload.username)) {
      itConsoleState.createUserFeedback = {
        tone: 'error',
        text: t('Vui lòng nhập họ tên (≥ 2 ký tự) và tên đăng nhập hợp lệ (chữ thường, số, dấu chấm).', 'Please enter a valid full name (2+ chars) and lowercase username.')
      };
      renderPage(true);
      return;
    }

    itConsoleState.busyAction = 'create-user';
    itConsoleState.createUserFeedback = null;
    renderPage(true);

    fetch(`${ENV.portalApiBase}/admin/users`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(async res => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          const errText = body?.error || S.common.error;
          itConsoleState.createUserFeedback = { tone: 'error', text: errText };
          toast(errText, true);
          return;
        }
        if (res.status === 202 || body?.status === 'PENDING_DUAL_APPROVAL') {
          const aprId = body?.approval?.id || '';
          const msg = t(
            'Đã gửi yêu cầu tạo tài khoản vai trò nhạy cảm sang hàng chờ phê duyệt Dual-Control (Trưởng phòng HR / Tổng Giám đốc).',
            'Submitted sensitive role account creation to Dual-Control approval queue (HR Manager / General Director).'
          );
          itConsoleState.createUserFeedback = { tone: 'warning', text: msg, approvalId: aprId };
          toast(msg);
          await loadItConsoleData(true);
          return;
        }
        const okMsg = t(
          `Đã cấp tài khoản ${body?.user?.id || ''} (${payload.username}).`,
          `Created account ${body?.user?.id || ''} (${payload.username}).`
        );
        itConsoleState.createUserFeedback = { tone: 'success', text: okMsg };
        toast(okMsg);
        await loadItConsoleData(true);
      })
      .catch(() => {
        itConsoleState.createUserFeedback = { tone: 'error', text: S.common.error };
        toast(S.common.error, true);
      })
      .finally(() => {
        itConsoleState.busyAction = '';
        if (state.route === 'it-console') renderPage(true);
      });
  }

  function submitEditUser(form) {
    const u = getActiveUser();
    if (!u || !canManageItSystem(u)) return toast(S.common.denied, true);
    const targetId = form.dataset.userId;
    if (!targetId) return;
    if (!isHttpOrigin() || !ENV?.portalApiBase) {
      itConsoleState.editUserFeedback = { tone: 'warning', text: str('staticModeNotice', 'Cần máy chủ Portal để chỉnh sửa tài khoản.') };
      renderPage(true);
      return;
    }

    const fd = new FormData(form);
    const payload = {
      role: String(fd.get('role') || '').trim(),
      email: String(fd.get('email') || '').trim().toLowerCase(),
      department: String(fd.get('department') || '').trim(),
      locked: fd.get('locked') === 'on'
    };

    itConsoleState.busyAction = 'edit-user';
    itConsoleState.editUserFeedback = null;
    renderPage(true);

    fetch(`${ENV.portalApiBase}/admin/users/${encodeURIComponent(targetId)}`, {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(async res => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          const errText = body?.error || S.common.error;
          itConsoleState.editUserFeedback = { tone: 'error', text: errText };
          toast(errText, true);
          return;
        }
        if (res.status === 202 || body?.status === 'PENDING_DUAL_APPROVAL') {
          const aprId = body?.approval?.id || '';
          const msg = t(
            `Thay đổi trên tài khoản ${targetId} cần phê duyệt Dual-Control của Trưởng phòng HR hoặc Tổng Giám đốc.`,
            `Changes for ${targetId} require Dual-Control approval from HR Manager or General Director.`
          );
          itConsoleState.userActionFeedback = { tone: 'warning', text: msg, approvalId: aprId };
          itConsoleState.editUserFeedback = { tone: 'warning', text: msg, approvalId: aprId };
          toast(msg);
          await loadItConsoleData(true);
          return;
        }
        const okMsg = t(`Đã cập nhật tài khoản ${targetId}.`, `Updated account ${targetId}.`);
        itConsoleState.editingUserId = null;
        itConsoleState.editUserFeedback = null;
        itConsoleState.userActionFeedback = { tone: 'success', text: okMsg };
        toast(okMsg);
        await loadItConsoleData(true);
      })
      .catch(() => {
        itConsoleState.editUserFeedback = { tone: 'error', text: S.common.error };
        toast(S.common.error, true);
      })
      .finally(() => {
        itConsoleState.busyAction = '';
        if (state.route === 'it-console') renderPage(true);
      });
  }

  function triggerResetPassword(targetId) {
    const u = getActiveUser();
    if (!u || !canManageItSystem(u) || !targetId) return toast(S.common.denied, true);
    if (!isHttpOrigin() || !ENV?.portalApiBase) {
      itConsoleState.userActionFeedback = { tone: 'warning', text: str('staticModeNotice', 'Cần máy chủ Portal để đặt lại mật khẩu.') };
      renderPage(true);
      return;
    }

    itConsoleState.busyAction = `reset-${targetId}`;
    itConsoleState.userActionFeedback = null;
    renderPage(true);

    fetch(`${ENV.portalApiBase}/admin/users/${encodeURIComponent(targetId)}/reset-password`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' }
    })
      .then(async res => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = body?.error || S.common.error;
          itConsoleState.userActionFeedback = { tone: 'error', text: msg };
          toast(msg, true);
          return;
        }
        if (res.status === 202 || body?.status === 'PENDING_DUAL_APPROVAL') {
          const aprId = body?.approval?.id || '';
          const msg = t(
            `Yêu cầu đặt lại mật khẩu cho tài khoản nhạy cảm ${targetId} đã chuyển vào hàng chờ Dual-Control.`,
            `Password reset for sensitive account ${targetId} queued for Dual-Control approval.`
          );
          itConsoleState.userActionFeedback = { tone: 'warning', text: msg, approvalId: aprId };
          toast(msg);
          await loadItConsoleData(true);
          return;
        }
        const okMsg = t(`Đã thu hồi mật khẩu của ${targetId}. IT cần cấp lại mật khẩu.`, `Password revoked for ${targetId}. IT must reissue a password.`);
        itConsoleState.userActionFeedback = { tone: 'success', text: okMsg };
        toast(okMsg);
        await loadItConsoleData(true);
      })
      .catch(() => {
        itConsoleState.userActionFeedback = { tone: 'error', text: S.common.error };
        toast(S.common.error, true);
      })
      .finally(() => {
        itConsoleState.busyAction = '';
        if (state.route === 'it-console') renderPage(true);
      });
  }

  function toggleFeatureFlag(flagKey) {
    const u = getActiveUser();
    if (!u || !canManageItSystem(u)) return toast(S.common.denied, true);
    const cfg = getMergedConfig();
    const nextVal = !cfg.features[flagKey];
    patchSystemConfig(
      { features: { [flagKey]: nextVal } },
      'opsConfigFeedback',
      t(
        `Đã ${nextVal ? 'bật' : 'tắt'} cờ tính năng ${flagKey}.`,
        `${nextVal ? 'Enabled' : 'Disabled'} feature flag ${flagKey}.`
      )
    );
  }

  function submitAiConfig(form) {
    const fd = new FormData(form);
    const tau = Number(fd.get('tauCosineReject'));
    const rate = Number(fd.get('rateLimitPerMin'));
    if (!Number.isFinite(tau) || tau < 0.4 || tau > 0.95) {
      itConsoleState.aiConfigFeedback = { tone: 'error', text: t('Ngưỡng tauCosineReject phải nằm trong khoảng 0.40 đến 0.95.', 'tauCosineReject must be between 0.40 and 0.95.') };
      renderPage(true);
      return;
    }
    if (!Number.isInteger(rate) || rate < 5 || rate > 120) {
      itConsoleState.aiConfigFeedback = { tone: 'error', text: t('Giới hạn tốc độ phải là số nguyên từ 5 đến 120 lượt/phút.', 'Rate limit must be an integer between 5 and 120 req/min.') };
      renderPage(true);
      return;
    }

    const roleDefaultStyles = {};
    ALL_ROLES.forEach(role => {
      roleDefaultStyles[role] = {
        length: String(fd.get(`style_${role}_length`) || 'balanced'),
        tone: String(fd.get(`style_${role}_tone`) || 'friendly'),
        format: String(fd.get(`style_${role}_format`) || 'bullets')
      };
    });

    patchSystemConfig(
      {
        ai: {
          preferredProvider: String(fd.get('preferredProvider') || 'gemini'),
          azureDeployment: String(fd.get('azureDeployment') || 'gpt-6-luna').trim() || 'gpt-6-luna',
          azureDataZone: String(fd.get('azureDataZone') || 'EU Data Zone').trim() || 'EU Data Zone',
          geminiModel: String(fd.get('geminiModel') || 'gemini-3.5-flash-lite').trim() || 'gemini-3.5-flash-lite',
          tauCosineReject: Number(tau.toFixed(2)),
          rateLimitPerMin: rate,
          roleDefaultStyles
        }
      },
      'aiConfigFeedback',
      t('Đã lưu cấu hình AI và phong cách mặc định theo vai trò.', 'Saved AI configuration and role default styles.')
    );
  }

  function submitOpsConfig(form) {
    const fd = new FormData(form);
    const standardWorkDays = Number(fd.get('standardWorkDays'));
    const maxCalendarDays = Number(fd.get('maxCalendarDays'));
    const autoCloseDays = Number(fd.get('autoCloseDays'));
    const maxImageMb = Number(fd.get('maxImageMb'));
    const maxPdfMb = Number(fd.get('maxPdfMb'));
    const storageQuotaGb = Number(fd.get('storageQuotaGb'));
    const mode = String(fd.get('storageMode') || 'cloud_payg');

    if (standardWorkDays < 1 || maxCalendarDays < standardWorkDays || autoCloseDays < 1) {
      itConsoleState.opsConfigFeedback = {
        tone: 'error',
        text: t('Thông số SLA chưa hợp lệ (trần ngày dương lịch phải lớn hơn hoặc bằng SLA ngày làm việc).', 'Invalid SLA settings (max calendar days must be >= standard work days).')
      };
      renderPage(true);
      return;
    }

    patchSystemConfig(
      {
        sla: { standardWorkDays, maxCalendarDays, autoCloseDays },
        storage: { maxImageMb, maxPdfMb, storageQuotaGb, mode }
      },
      'opsConfigFeedback',
      t('Đã lưu định mức SLA và giới hạn tải tệp.', 'Saved SLA thresholds and upload governance limits.')
    );
  }

  function submitSecurityConfig(form) {
    const fd = new FormData(form);
    const minPasswordLength = Number(fd.get('minPasswordLength'));
    const requireComplexPassword = fd.get('requireComplexPassword') === 'on';
    const sessionTimeoutHours = Number(fd.get('sessionTimeoutHours'));
    const gdprRetentionMonths = Number(fd.get('gdprRetentionMonths'));

    if (minPasswordLength < 8 || minPasswordLength > 32 || sessionTimeoutHours < 1 || sessionTimeoutHours > 24 || gdprRetentionMonths < 6 || gdprRetentionMonths > 120) {
      itConsoleState.securityConfigFeedback = {
        tone: 'error',
        text: t('Thông số bảo mật ngoài phạm vi cho phép (mật khẩu 8–32 ký tự, phiên 1–24 giờ, lưu trữ 6–120 tháng).', 'Security parameters out of range (password 8-32 chars, session 1-24h, retention 6-120 months).')
      };
      renderPage(true);
      return;
    }

    patchSystemConfig(
      {
        security: {
          minPasswordLength,
          requireComplexPassword,
          sessionTimeoutHours,
          gdprRetentionMonths
        }
      },
      'securityConfigFeedback',
      t('Đã lưu chính sách bảo mật và thời hạn lưu giữ dữ liệu.', 'Saved security policy and retention parameters.')
    );
  }

  function submitCompanyConfig(form) {
    const fd = new FormData(form);
    patchSystemConfig(
      {
        company: {
          name: String(fd.get('companyName') || '').trim(),
          hrPhone: String(fd.get('hrPhone') || '').trim(),
          hrEmail: String(fd.get('hrEmail') || '').trim(),
          hrHours: String(fd.get('hrHours') || '').trim(),
          maintenanceBanner: String(fd.get('maintenanceBanner') || '').trim()
        }
      },
      'companyFeedback',
      t('Đã lưu thông tin doanh nghiệp và trạng thái banner bảo trì.', 'Saved company contact info and live maintenance banner.')
    );
  }

  function exportSystemConfigJson() {
    const cfg = getMergedConfig();
    const payload = {
      exportedAt: new Date().toISOString(),
      schemaVersion: 2,
      note: 'Sanitized iLD Together Portal configuration export (no API keys or secrets).',
      ...cfg
    };
    const stamp = new Date().toISOString().slice(0, 10);
    if (typeof downloadBlob === 'function') {
      downloadBlob(
        new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }),
        `iLD_System-Config_${stamp}.json`
      );
    }
    toast(t('Đã xuất tệp cấu hình JSON.', 'Exported JSON configuration file.'));
  }

  function submitImportConfig(form) {
    const u = getActiveUser();
    if (!u || !canManageItSystem(u)) return toast(S.common.denied, true);
    if (!isHttpOrigin() || !ENV?.portalApiBase) {
      itConsoleState.importFeedback = { tone: 'warning', text: str('staticModeNotice', 'Cần máy chủ Portal để nhập cấu hình JSON.') };
      renderPage(true);
      return;
    }

    const raw = String(new FormData(form).get('configJson') || '').trim();
    itConsoleState.importDraftText = raw;
    if (!raw) {
      itConsoleState.importFeedback = { tone: 'error', text: t('Vui lòng dán nội dung JSON hoặc chọn tệp cấu hình trước khi nhập.', 'Please paste JSON content or select a file before importing.') };
      renderPage(true);
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      itConsoleState.importFeedback = { tone: 'error', text: t('Cú pháp JSON không hợp lệ. Vui lòng kiểm tra dấu phẩy và ngoặc nhọn.', 'Invalid JSON syntax. Please check braces and commas.') };
      renderPage(true);
      return;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      itConsoleState.importFeedback = { tone: 'error', text: t('Nội dung JSON phải là một đối tượng cấu hình hợp lệ.', 'JSON payload must be a valid configuration object.') };
      renderPage(true);
      return;
    }

    itConsoleState.busyAction = 'import-config';
    itConsoleState.importFeedback = null;
    renderPage(true);

    fetch(`${ENV.portalApiBase}/admin/config/import`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(parsed)
    })
      .then(async res => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = body?.error || S.common.error;
          itConsoleState.importFeedback = { tone: 'error', text: msg };
          toast(msg, true);
          return;
        }
        if (res.status === 202 || body?.status === 'PENDING_DUAL_APPROVAL') {
          const aprId = body?.approval?.id || '';
          const msg = t(
            'Tệp JSON có tác động đến khóa bảo vệ (security/users/roles/dualControl) nên đã chuyển sang hàng chờ duyệt Dual-Control.',
            'JSON modifies protected keys (security/users/roles/dualControl) and was routed to Dual-Control approval.'
          );
          itConsoleState.importFeedback = { tone: 'warning', text: msg, approvalId: aprId };
          toast(msg);
          await loadItConsoleData(true);
          return;
        }
        if (body?.systemConfig) applyServerConfigLocally(body.systemConfig);
        const okMsg = t('Đã nhập và áp dụng cấu hình vận hành từ JSON.', 'Imported and applied operational configuration from JSON.');
        itConsoleState.importFeedback = { tone: 'success', text: okMsg };
        toast(okMsg);
        await loadItConsoleData(true);
      })
      .catch(() => {
        itConsoleState.importFeedback = { tone: 'error', text: S.common.error };
        toast(S.common.error, true);
      })
      .finally(() => {
        itConsoleState.busyAction = '';
        if (state.route === 'it-console') renderPage(true);
      });
  }

  function filterUsers(users) {
    const q = normalize(itConsoleState.userSearch || '');
    const roleFilter = itConsoleState.userRoleFilter || 'all';
    const statusFilter = itConsoleState.userStatusFilter || 'all';
    return users.filter(p => {
      if (roleFilter !== 'all' && p.role !== roleFilter) return false;
      if (statusFilter === 'active' && p.locked) return false;
      if (statusFilter === 'locked' && !p.locked) return false;
      if (!q) return true;
      const hay = normalize(`${p.id} ${p.name} ${p.username || ''} ${p.email || ''} ${p.department || ''} ${p.role || ''}`);
      return hay.includes(q);
    });
  }

  function filterAuditLogs(logs) {
    const q = normalize(itConsoleState.auditSearch || '');
    const outFilter = itConsoleState.auditOutcomeFilter || 'all';
    const actFilter = itConsoleState.auditActionFilter || 'all';
    return logs.filter(log => {
      if (outFilter !== 'all' && String(log.outcome || 'OK').toUpperCase() !== outFilter) return false;
      if (actFilter !== 'all' && String(log.action || '') !== actFilter) return false;
      if (!q) return true;
      const hay = normalize(`${log.id || ''} ${log.timestamp || ''} ${log.actorId || ''} ${log.actorRole || ''} ${log.action || ''} ${log.target || ''} ${log.summary || ''}`);
      return hay.includes(q);
    });
  }

  function exportFilteredAuditCsv() {
    const rows = filterAuditLogs(getAuditLogsList());
    const header = ['ID', 'Timestamp', 'Actor ID', 'Actor Role', 'Action', 'Target', 'Outcome', 'Summary'];
    const dataRows = rows.map(log => [
      log.id || '',
      log.timestamp || '',
      log.actorId || '',
      log.actorRole || '',
      log.action || '',
      log.target || '',
      log.outcome || 'OK',
      log.summary || ''
    ]);
    const stamp = new Date().toISOString().slice(0, 10);
    if (typeof downloadCsvRows === 'function') {
      downloadCsvRows(`iLD_Audit-Log_${stamp}.csv`, [header, ...dataRows]);
    }
    toast(t(`Đã xuất ${rows.length} bản ghi nhật ký kiểm toán ra CSV.`, `Exported ${rows.length} audit log records to CSV.`));
  }

  function renderUsersTableHtml(users, canManage) {
    const filtered = filterUsers(users);
    if (!filtered.length) {
      return empty(t('Không có tài khoản nào khớp bộ lọc hiện tại.', 'No accounts match the current filters.'));
    }
    return `
      <div class="table-wrap itc-table-wrap">
        <table id="itc-users-table" class="data-table itc-table">
          <thead>
            <tr>
              <th>${esc(str('colId', 'Mã NV'))}</th>
              <th>${esc(str('colName', 'Họ tên'))}</th>
              <th>${esc(str('colUsername', 'Tên đăng nhập'))}</th>
              <th>${esc(str('colEmail', 'Email'))}</th>
              <th>${esc(str('colRole', 'Vai trò'))}</th>
              <th>${esc(str('colDept', 'Bộ phận'))}</th>
              <th>${esc(str('colStatus', 'Trạng thái'))}</th>
              ${canManage ? `<th>${esc(S.common.actions)}</th>` : ''}
            </tr>
          </thead>
          <tbody>
            ${filtered.map(p => {
              const isEditing = itConsoleState.editingUserId === p.id;
              const isBusyReset = itConsoleState.busyAction === `reset-${p.id}`;
              return `
                <tr data-user-id="${esc(p.id)}" class="${isEditing ? 'is-editing-row' : ''}">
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
                    ${p.mustChange ? ` <span class="badge st-amber">${esc(t('Đổi MK', 'Reset MK'))}</span>` : ''}
                  </td>
                  ${canManage ? `
                    <td data-label="${esc(S.common.actions)}">
                      <div class="itc-row-actions">
                        <button type="button" class="btn ghost sm" data-itc-action="edit-user" data-id="${esc(p.id)}" aria-label="${esc(t(`Chỉnh sửa ${p.id}`, `Edit ${p.id}`))}">${icon('compose', 'xs')}<span>${esc(t('Sửa', 'Edit'))}</span></button>
                        <button type="button" class="btn ghost sm" data-itc-action="reset-user-pw" data-id="${esc(p.id)}" ${isBusyReset ? 'disabled' : ''} aria-label="${esc(t(`Đặt lại mật khẩu ${p.id}`, `Reset password ${p.id}`))}">${icon('lock', 'xs')}<span>${esc(t('Reset MK', 'Reset PW'))}</span></button>
                      </div>
                    </td>
                  ` : ''}
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderAuditTableHtml(logs) {
    const filtered = filterAuditLogs(logs);
    if (!filtered.length) {
      return empty(str('auditEmpty', 'Chưa có bản ghi kiểm toán khớp bộ lọc.'));
    }
    return `
      <div class="table-wrap itc-table-wrap">
        <table id="itc-audit-table" class="data-table itc-table">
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
            ${filtered.slice(0, 100).map(log => `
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
    `;
  }

  function renderTabUsers(u, users, canManage) {
    const editingUser = canManage && itConsoleState.editingUserId
      ? users.find(x => x.id === itConsoleState.editingUserId)
      : null;
    const filteredCount = filterUsers(users).length;

    return `
      <div class="itc-tab-stack">
        ${!canManage ? `
          <div class="notice itc-readonly-notice" role="note">
            ${icon('lock', 'sm')}
            <span>${esc(t('Chế độ chỉ đọc: Chỉ Quản trị IT (SUPER_ADMIN) được tạo, sửa hoặc đặt lại mật khẩu tài khoản.', 'Read-only view: Only IT Admin (SUPER_ADMIN) can create, edit, or reset accounts.'))}</span>
          </div>
        ` : ''}

        ${editingUser ? `
          <section class="panel panel-pad itc-section itc-highlight-card" id="itc-edit-user-panel">
            <div class="itc-section-head">
              <h3 class="itc-section-title">${icon('compose', 'sm')}<span>${esc(t(`Chỉnh sửa tài khoản ${editingUser.id}`, `Edit Account ${editingUser.id}`))}</span></h3>
              <button type="button" class="btn ghost sm" data-itc-action="cancel-edit-user">${icon('close', 'xs')}<span>${esc(S.common.cancel)}</span></button>
            </div>
            <div class="itc-inline-meta">
              <span><strong>${esc(tx(editingUser.name))}</strong></span>
              <span class="badge st-slate num">${esc(editingUser.username)}</span>
              ${editingUser.id === u.id ? `<span class="badge st-amber">${esc(t('Tài khoản đang đăng nhập · Chặn tự đổi vai trò/khóa', 'Active session · Self role/lock change blocked'))}</span>` : ''}
            </div>
            <form id="itc-edit-user-form" class="itc-form" data-user-id="${esc(editingUser.id)}" novalidate>
              <div class="itc-form-grid">
                <div class="field">
                  <label for="itc-edit-role">${esc(str('colRole', 'Vai trò'))}</label>
                  <select id="itc-edit-role" name="role" class="itc-select">
                    ${ALL_ROLES.map(r => `<option value="${esc(r)}" ${editingUser.role === r ? 'selected' : ''}>${esc(r)} (${esc(roleLabel(r))})</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="itc-edit-email">${esc(t('Email duy nhất (1 người = 1 email)', 'Unique Email (1 person = 1 email)'))}</label>
                  <input id="itc-edit-email" name="email" type="email" value="${esc(editingUser.email || '')}" placeholder="ten@ildcoffee.vn" maxlength="120">
                </div>
                <div class="field">
                  <label for="itc-edit-dept">${esc(str('colDept', 'Bộ phận'))}</label>
                  <input id="itc-edit-dept" name="department" type="text" value="${esc(editingUser.department || '')}" maxlength="60">
                </div>
                <div class="field itc-check-field">
                  <label class="itc-checkbox-row" for="itc-edit-locked">
                    <input id="itc-edit-locked" name="locked" type="checkbox" ${editingUser.locked ? 'checked' : ''}>
                    <span>${esc(t('Khóa tài khoản (chặn đăng nhập 403)', 'Lock account (reject login with 403)'))}</span>
                  </label>
                </div>
              </div>
              ${renderInlineFeedback(itConsoleState.editUserFeedback, 'itc-edit-user-feedback')}
              <div class="itc-form-actions">
                <button type="button" class="btn ghost" data-itc-action="cancel-edit-user">${esc(S.common.cancel)}</button>
                <button type="submit" id="itc-edit-user-submit" class="btn primary" ${itConsoleState.busyAction === 'edit-user' ? 'disabled' : ''}>${icon('check', 'xs')}<span>${esc(t('Lưu thay đổi tài khoản', 'Save account changes'))}</span></button>
              </div>
            </form>
          </section>
        ` : ''}

        <section class="panel panel-pad itc-section">
          <div class="itc-section-head">
            <h3 class="itc-section-title">${icon('users', 'sm')}<span>${esc(str('accountsTitle', 'Danh sách tài khoản (1 người = 1 email duy nhất)'))}</span></h3>
            <span id="itc-users-count" class="badge st-slate num">${filteredCount} / ${users.length}</span>
          </div>

          ${renderInlineFeedback(itConsoleState.userActionFeedback, 'itc-user-action-feedback')}

          <div class="itc-filter-bar">
            <input id="itc-user-search" class="itc-search-input" type="search" value="${esc(itConsoleState.userSearch)}" placeholder="${esc(t('Tìm mã NV, họ tên, username, email...', 'Search ID, name, username, email...'))}" aria-label="${esc(t('Tìm tài khoản', 'Search accounts'))}">
            <select id="itc-user-role-filter" class="itc-filter-select" aria-label="${esc(t('Lọc theo vai trò', 'Filter by role'))}">
              <option value="all">${esc(t('Mọi vai trò', 'All roles'))}</option>
              ${ALL_ROLES.map(r => `<option value="${esc(r)}" ${itConsoleState.userRoleFilter === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}
            </select>
            <select id="itc-user-status-filter" class="itc-filter-select" aria-label="${esc(t('Lọc trạng thái', 'Filter status'))}">
              <option value="all" ${itConsoleState.userStatusFilter === 'all' ? 'selected' : ''}>${esc(t('Mọi trạng thái', 'All statuses'))}</option>
              <option value="active" ${itConsoleState.userStatusFilter === 'active' ? 'selected' : ''}>${esc(str('statusActive', 'Hoạt động'))}</option>
              <option value="locked" ${itConsoleState.userStatusFilter === 'locked' ? 'selected' : ''}>${esc(str('statusLocked', 'Đã khóa'))}</option>
            </select>
          </div>

          <div id="itc-users-table-host">
            ${renderUsersTableHtml(users, canManage)}
          </div>
        </section>

        ${canManage ? `
          <section class="panel panel-pad itc-section" id="itc-create-user-section">
            <div class="itc-section-head">
              <h3 class="itc-section-title">${icon('plus', 'sm')}<span>${esc(t('Cấp tài khoản mới (1 người = 1 email)', 'Create Account (1 person = 1 email)'))}</span></h3>
              <span class="badge st-blue">${esc(t('HR_MANAGER / GD cần Dual-Control', 'HR_MANAGER / GD need Dual-Control'))}</span>
            </div>
            <form id="itc-create-user-form" class="itc-form" novalidate>
              <div class="itc-form-grid">
                <div class="field">
                  <label for="itc-new-name">${esc(S.account.fullName)} *</label>
                  <input id="itc-new-name" name="name" type="text" required maxlength="100" placeholder="${esc(t('Nguyễn Văn Nam', 'Nguyen Van Nam'))}">
                </div>
                <div class="field">
                  <label for="itc-new-username">${esc(S.account.newUsername)} *</label>
                  <input id="itc-new-username" name="username" type="text" required maxlength="50" autocomplete="off" placeholder="nam.nv">
                </div>
                <div class="field">
                  <label for="itc-new-email">${esc(t('Email công việc (duy nhất)', 'Work Email (unique)'))}</label>
                  <input id="itc-new-email" name="email" type="email" maxlength="120" autocomplete="off" placeholder="nam.nv@ildcoffee.vn">
                </div>
                <div class="field">
                  <label for="itc-new-role">${esc(str('colRole', 'Vai trò'))}</label>
                  <select id="itc-new-role" name="role" class="itc-select">
                    ${ALL_ROLES.map(r => `<option value="${esc(r)}">${esc(r)} (${esc(roleLabel(r))})</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="itc-new-dept">${esc(str('colDept', 'Bộ phận'))} *</label>
                  <input id="itc-new-dept" name="department" type="text" required maxlength="60" value="${esc(t('Sấy lạnh', 'Freeze Drying'))}">
                </div>
              </div>
              ${renderInlineFeedback(itConsoleState.createUserFeedback, 'itc-create-user-feedback')}
              <div class="itc-form-actions">
                <button type="submit" id="itc-create-user-submit" class="btn primary" ${itConsoleState.busyAction === 'create-user' ? 'disabled' : ''}>${icon('plus', 'xs')}<span>${esc(t('Tạo tài khoản', 'Create account'))}</span></button>
              </div>
            </form>
          </section>
        ` : ''}
      </div>
    `;
  }

  function renderTabAi(u, cfg, canManage) {
    const prov = itConsoleState.providerStatus;
    const activeProvider = prov?.active_provider || cfg.ai.preferredProvider || 'gemini';
    const geminiInfo = prov?.providers?.gemini || null;
    const azureInfo = prov?.providers?.azure_openai || null;
    const corpus = prov?.corpus || null;
    const disabledAttr = canManage ? '' : 'disabled';
    const roleStyles = cfg.ai.roleDefaultStyles || {};

    return `
      <div class="itc-tab-stack">
        <section class="panel panel-pad itc-section" id="itc-provider-status-panel">
          <div class="itc-section-head">
            <h3 class="itc-section-title">${icon('bean', 'sm')}<span>${esc(t('Trạng thái Nhà cung cấp AI (Live)', 'Live AI Provider Status'))}</span></h3>
            <div class="row gap8 items-center wrap">
              <span class="badge ${prov ? 'st-green' : 'st-amber'}">${icon(prov ? 'wifi' : 'alert', 'xs')} ${esc(prov ? t('Crema RAG trực tuyến', 'Crema RAG online') : t('Chế độ dự phòng ngoại tuyến', 'Offline fallback'))}</span>
              ${hasRole(u, 'SUPER_ADMIN', 'HR_MANAGER') ? `<button type="button" class="btn ghost sm" data-itc-action="refresh-provider" ${itConsoleState.providerLoading ? 'disabled' : ''}>${icon('clock', 'xs')}<span>${esc(t('Kiểm tra kết nối', 'Check status'))}</span></button>` : ''}
            </div>
          </div>

          ${itConsoleState.providerError ? `
            <div class="notice itc-static-notice" role="status">
              ${icon('info', 'sm')}
              <span>${esc(itConsoleState.providerError)}</span>
            </div>
          ` : ''}

          <div class="itc-provider-grid">
            <article class="itc-provider-card ${activeProvider === 'azure_openai' ? 'is-active' : ''}">
              <div class="itc-provider-head">
                <strong>Azure OpenAI / Microsoft Foundry</strong>
                <span class="badge ${azureInfo?.configured ? 'st-green' : 'st-slate'}">${esc(azureInfo ? (azureInfo.configured ? t('Đã cấu hình', 'Configured') : t('Chưa cấu hình khóa', 'Key not set')) : t('Phương án doanh nghiệp', 'Enterprise target'))}</span>
              </div>
              <dl class="itc-mini-facts">
                <dt>${esc(t('Deployment chuẩn', 'Chat Deployment'))}</dt>
                <dd class="num"><strong>${esc(azureInfo?.deployment || cfg.ai.azureDeployment || 'gpt-6-luna')}</strong></dd>
                <dt>${esc(t('Vùng lưu trữ', 'Data Residency'))}</dt>
                <dd class="num">${esc(azureInfo?.data_zone || cfg.ai.azureDataZone || 'EU Data Zone')}</dd>
                <dt>${esc(t('Vòng đời mô hình', 'Retirement Date'))}</dt>
                <dd class="num">2028-03-11</dd>
                <dt>${esc(t('Embedding', 'Embedding'))}</dt>
                <dd class="num">${esc(azureInfo?.embed_deployment || 'text-embedding-3-small')} (${esc(String(azureInfo?.embed_dim || 1536))}d)</dd>
              </dl>
              <p class="caption muted m0">${esc(t('Khuyến nghị triển khai chính thức trong tenant Microsoft của iLD Coffee kèm DPA doanh nghiệp. Không dùng các mô hình cũ đã ngừng hỗ trợ.', 'Recommended for production inside iLD tenant with enterprise DPA. Do not use retired legacy deployments.'))}</p>
            </article>

            <article class="itc-provider-card ${activeProvider === 'gemini' ? 'is-active' : ''}">
              <div class="itc-provider-head">
                <strong>Google Gemini</strong>
                <span class="badge ${geminiInfo?.configured ? 'st-green' : 'st-slate'}">${esc(geminiInfo ? (geminiInfo.configured ? t('Đã cấu hình', 'Configured') : t('Chưa cấu hình khóa', 'Key not set')) : t('Mặc định demo', 'Demo default'))}</span>
              </div>
              <dl class="itc-mini-facts">
                <dt>${esc(t('Mô hình hiện hành', 'Active Model'))}</dt>
                <dd class="num"><strong>${esc(geminiInfo?.model || cfg.ai.geminiModel || 'gemini-3.5-flash-lite')}</strong></dd>
                <dt>${esc(t('Embedding', 'Embedding'))}</dt>
                <dd class="num">${esc(geminiInfo?.embed_model || 'gemini-embedding-001')} (${esc(String(geminiInfo?.embed_dim || 768))}d)</dd>
                <dt>${esc(t('Trạng thái khóa API', 'API Key Exposure'))}</dt>
                <dd><span class="badge st-green">${icon('lock', 'xs')} ${esc(t('Ẩn tuyệt đối phía máy chủ', 'Server-side only (0 keys exposed)'))}</span></dd>
              </dl>
              <div class="itc-policy-callout" role="note">
                ${icon('alert', 'xs')}
                <span>${esc(geminiInfo?.free_tier_warning || cfg.ai.freeTierPolicyNotice)}</span>
              </div>
            </article>
          </div>

          ${corpus ? `
            <div class="itc-kpi-row">
              <div class="itc-kpi-tile"><span class="caption muted">${esc(t('Văn bản RAG', 'Indexed Docs'))}</span><strong class="num">${esc(String(corpus.total_documents ?? 0))}</strong></div>
              <div class="itc-kpi-tile"><span class="caption muted">${esc(t('Phân đoạn (Chunks)', 'Chunks'))}</span><strong class="num">${esc(String(corpus.total_chunks ?? 0))}</strong></div>
              <div class="itc-kpi-tile"><span class="caption muted">${esc(t('Dung lượng kho RAG', 'RAG Corpus Size'))}</span><strong class="num">${esc(String(corpus.disk_mb ?? 0))} MB</strong></div>
            </div>
          ` : ''}
        </section>

        <section class="panel panel-pad itc-section">
          <div class="itc-section-head">
            <h3 class="itc-section-title">${icon('settings', 'sm')}<span>${esc(t('Tham số RAG & Phong cách AI theo vai trò', 'RAG Thresholds & Per-Role Default AI Styles'))}</span></h3>
            ${!canManage ? `<span class="badge st-slate">${esc(t('Chỉ đọc', 'Read-only'))}</span>` : ''}
          </div>
          <form id="itc-ai-config-form" class="itc-form" novalidate>
            <div class="itc-form-grid">
              <div class="field">
                <label for="itc-ai-provider">${esc(t('Nhà cung cấp ưu tiên', 'Preferred Provider'))}</label>
                <select id="itc-ai-provider" name="preferredProvider" class="itc-select" ${disabledAttr}>
                  <option value="gemini" ${cfg.ai.preferredProvider === 'gemini' ? 'selected' : ''}>Google Gemini (gemini-3.5-flash-lite)</option>
                  <option value="azure_openai" ${cfg.ai.preferredProvider === 'azure_openai' ? 'selected' : ''}>Azure OpenAI / Foundry (gpt-6-luna · EU Data Zone)</option>
                </select>
              </div>
              <div class="field">
                <label for="itc-ai-tau">${esc(t('Ngưỡng từ chối Cosine (tauCosineReject)', 'Cosine Reject Threshold (tauCosineReject)'))}</label>
                <input id="itc-ai-tau" name="tauCosineReject" type="number" min="0.40" max="0.95" step="0.01" value="${esc(String(cfg.ai.tauCosineReject ?? 0.65))}" ${disabledAttr}>
              </div>
              <div class="field">
                <label for="itc-ai-ratelimit">${esc(t('Giới hạn tốc độ (lượt/phút)', 'Rate Limit (req/min)'))}</label>
                <input id="itc-ai-ratelimit" name="rateLimitPerMin" type="number" min="5" max="120" step="1" value="${esc(String(cfg.ai.rateLimitPerMin ?? 20))}" ${disabledAttr}>
              </div>
              <div class="field">
                <label for="itc-ai-azure-deployment">${esc(t('Azure Deployment', 'Azure Deployment'))}</label>
                <input id="itc-ai-azure-deployment" name="azureDeployment" type="text" value="${esc(cfg.ai.azureDeployment || 'gpt-6-luna')}" ${disabledAttr}>
              </div>
              <div class="field">
                <label for="itc-ai-azure-zone">${esc(t('Vùng dữ liệu Azure', 'Azure Data Zone'))}</label>
                <input id="itc-ai-azure-zone" name="azureDataZone" type="text" value="${esc(cfg.ai.azureDataZone || 'EU Data Zone')}" ${disabledAttr}>
              </div>
              <div class="field">
                <label for="itc-ai-gemini-model">${esc(t('Mô hình Gemini', 'Gemini Model'))}</label>
                <input id="itc-ai-gemini-model" name="geminiModel" type="text" value="${esc(cfg.ai.geminiModel || 'gemini-3.5-flash-lite')}" ${disabledAttr}>
              </div>
            </div>

            <div class="itc-subhead">${esc(t('Phong cách trả lời mặc định theo vai trò', 'Per-Role Default Response Styles'))}</div>
            <div class="table-wrap itc-table-wrap">
              <table class="data-table itc-table itc-style-table">
                <thead>
                  <tr>
                    <th>${esc(str('colRole', 'Vai trò'))}</th>
                    <th>${esc(t('Độ dài', 'Length'))}</th>
                    <th>${esc(t('Giọng điệu', 'Tone'))}</th>
                    <th>${esc(t('Định dạng', 'Format'))}</th>
                  </tr>
                </thead>
                <tbody>
                  ${ALL_ROLES.map(role => {
                    const st = roleStyles[role] || { length: 'balanced', tone: 'friendly', format: 'bullets' };
                    return `
                      <tr>
                        <td data-label="${esc(str('colRole', 'Vai trò'))}"><strong>${esc(role)}</strong><div class="caption muted">${esc(roleLabel(role))}</div></td>
                        <td data-label="${esc(t('Độ dài', 'Length'))}">
                          <select class="itc-filter-select" name="style_${esc(role)}_length" data-role-style-role="${esc(role)}" data-role-style-field="length" aria-label="${esc(role)} length" ${disabledAttr}>
                            <option value="short" ${st.length === 'short' ? 'selected' : ''}>${esc(t('Ngắn gọn', 'Short'))}</option>
                            <option value="balanced" ${st.length === 'balanced' ? 'selected' : ''}>${esc(t('Cân bằng', 'Balanced'))}</option>
                            <option value="detailed" ${st.length === 'detailed' ? 'selected' : ''}>${esc(t('Chi tiết', 'Detailed'))}</option>
                          </select>
                        </td>
                        <td data-label="${esc(t('Giọng điệu', 'Tone'))}">
                          <select class="itc-filter-select" name="style_${esc(role)}_tone" data-role-style-role="${esc(role)}" data-role-style-field="tone" aria-label="${esc(role)} tone" ${disabledAttr}>
                            <option value="direct" ${st.tone === 'direct' ? 'selected' : ''}>${esc(t('Trực diện', 'Direct'))}</option>
                            <option value="formal" ${st.tone === 'formal' ? 'selected' : ''}>${esc(t('Trang trọng', 'Formal'))}</option>
                            <option value="friendly" ${st.tone === 'friendly' ? 'selected' : ''}>${esc(t('Thân thiện', 'Friendly'))}</option>
                          </select>
                        </td>
                        <td data-label="${esc(t('Định dạng', 'Format'))}">
                          <select class="itc-filter-select" name="style_${esc(role)}_format" data-role-style-role="${esc(role)}" data-role-style-field="format" aria-label="${esc(role)} format" ${disabledAttr}>
                            <option value="bullets" ${st.format === 'bullets' ? 'selected' : ''}>${esc(t('Gạch đầu dòng', 'Bullets'))}</option>
                            <option value="table" ${st.format === 'table' ? 'selected' : ''}>${esc(t('Bảng', 'Table'))}</option>
                            <option value="paragraphs" ${st.format === 'paragraphs' ? 'selected' : ''}>${esc(t('Đoạn văn', 'Paragraphs'))}</option>
                          </select>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>

            ${renderInlineFeedback(itConsoleState.aiConfigFeedback, 'itc-ai-config-feedback')}

            ${canManage ? `
              <div class="itc-form-actions">
                <button type="submit" id="itc-save-ai-config" class="btn primary" ${itConsoleState.busyAction === 'aiConfigFeedback' ? 'disabled' : ''}>${icon('check', 'xs')}<span>${esc(t('Lưu cấu hình AI', 'Save AI settings'))}</span></button>
              </div>
            ` : ''}
          </form>
        </section>
      </div>
    `;
  }

  function renderTabOps(cfg, users, auditLogs, canManage) {
    const disabledAttr = canManage ? '' : 'disabled';
    const flags = [
      { key: 'enableLiveHrChat', label: t('Chat trực tiếp HR trong Crema', 'Live HR Chat in Crema'), desc: t('Cho phép nhân sự kết nối trực tiếp bộ phận Nhân sự từ khung hỏi đáp Crema.', 'Allow employees to escalate directly to live HR from Crema.') },
      { key: 'enableNewsCcBcc', label: t('CC / BCC cho Bản tin nội bộ', 'News CC / BCC'), desc: t('Bật bộ chọn đồng nhận công khai và ẩn danh sách khi soạn bản tin.', 'Enable inline CC/BCC picker in internal news composer.') },
      { key: 'enableCardCcBcc', label: t('CC / BCC cho Thiệp tri ân & Sinh nhật', 'Cards & Wishes CC / BCC'), desc: t('Bật đồng nhận phụ cho thiệp cảm ơn và lời chúc sinh nhật công khai (tự khóa ở chế độ bí mật).', 'Enable CC/BCC on appreciation cards and non-secret birthday wishes.') },
      { key: 'enableTicketCc', label: t('CC cho Phiếu HR có tên', 'Named HR Ticket CC'), desc: t('Cho phép thêm đồng nghiệp theo dõi phiếu HR có tên (luôn tắt với phiếu ẩn danh).', 'Allow CC watchers on named HR cases (always disabled for anonymous reports).') },
      { key: 'enableAiPersonalization', label: t('Cá nhân hóa trợ lý Crema AI', 'Crema AI Personalization'), desc: t('Cho phép người dùng tùy chỉnh độ dài, giọng điệu và tối đa 8 ghi nhớ ngữ cảnh.', 'Allow users to customize answer length, tone, and up to 8 context memories.') },
      { key: 'enableRestLock', label: t('Màn hình nghỉ ngơi trên máy tính', 'Desktop Rest Lock'), desc: t('Tự động kích hoạt màn hình nghỉ khi máy tính phân xưởng không thao tác.', 'Enable rest screen lock on idle desktop workstations.') }
    ];

    const stateBytes = JSON.stringify(state.serverState || db || {}).length;
    const stateKb = (stateBytes / 1024).toFixed(1);
    const ticketsCount = Array.isArray(state.serverState?.tickets) ? state.serverState.tickets.length : (db?.tickets?.length || 0);
    const hrSessionsCount = Array.isArray(state.serverState?.hrLiveSessions) ? state.serverState.hrLiveSessions.length : 0;

    return `
      <div class="itc-tab-stack">
        <section class="panel panel-pad itc-section" id="itc-feature-flags">
          <div class="itc-section-head">
            <h3 class="itc-section-title">${icon('tools', 'sm')}<span>${esc(t('Cờ tính năng vận hành (Feature Flags)', 'Live Feature Flags'))}</span></h3>
            <span class="badge ${canManage ? 'st-blue' : 'st-slate'}">${esc(canManage ? t('Lưu trực tiếp lên máy chủ', 'Instant server sync') : t('Chỉ đọc', 'Read-only'))}</span>
          </div>
          ${renderInlineFeedback(itConsoleState.opsConfigFeedback, 'itc-ops-config-feedback')}
          <div class="itc-flag-list">
            ${flags.map(f => {
              const checked = cfg.features[f.key] !== false && Boolean(cfg.features[f.key]);
              return `
                <div class="itc-flag-row">
                  <div class="minw0">
                    <div class="itc-flag-title">
                      <strong>${esc(f.label)}</strong>
                      <code class="itc-code-pill">${esc(f.key)}</code>
                    </div>
                    <p class="caption muted m0">${esc(f.desc)}</p>
                  </div>
                  <button
                    type="button"
                    class="itc-switch ${checked ? 'is-on' : ''}"
                    role="switch"
                    aria-checked="${checked ? 'true' : 'false'}"
                    aria-label="${esc(f.label)}"
                    data-itc-action="toggle-feature"
                    data-flag="${esc(f.key)}"
                    ${disabledAttr}
                  >
                    <span class="itc-switch-thumb" aria-hidden="true"></span>
                    <span class="itc-switch-text">${esc(checked ? S.common.on : S.common.off)}</span>
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </section>

        <section class="panel panel-pad itc-section">
          <div class="itc-section-head">
            <h3 class="itc-section-title">${icon('clock', 'sm')}<span>${esc(t('Định mức SLA & Giới hạn tải tệp', 'SLA Policy & Upload Limits'))}</span></h3>
          </div>
          <form id="itc-ops-config-form" class="itc-form" novalidate>
            <div class="itc-form-grid">
              <div class="field">
                <label for="itc-sla-standard">${esc(t('SLA chuẩn (ngày làm việc)', 'Standard SLA (work days)'))}</label>
                <input id="itc-sla-standard" name="standardWorkDays" type="number" min="1" max="30" value="${esc(String(cfg.sla.standardWorkDays ?? 7))}" ${disabledAttr}>
              </div>
              <div class="field">
                <label for="itc-sla-max">${esc(t('Trần tối đa (ngày dương lịch)', 'Hard Cap (calendar days)'))}</label>
                <input id="itc-sla-max" name="maxCalendarDays" type="number" min="3" max="60" value="${esc(String(cfg.sla.maxCalendarDays ?? 15))}" ${disabledAttr}>
              </div>
              <div class="field">
                <label for="itc-sla-autoclose">${esc(t('Tự động đóng chờ CSAT (ngày)', 'Auto-Close After CSAT Wait (days)'))}</label>
                <input id="itc-sla-autoclose" name="autoCloseDays" type="number" min="1" max="14" value="${esc(String(cfg.sla.autoCloseDays ?? 3))}" ${disabledAttr}>
              </div>
              <div class="field">
                <label for="itc-storage-img">${esc(t('Giới hạn ảnh đính kèm (MB)', 'Max Image Upload (MB)'))}</label>
                <input id="itc-storage-img" name="maxImageMb" type="number" min="1" max="50" value="${esc(String(cfg.storage.maxImageMb ?? 8))}" ${disabledAttr}>
              </div>
              <div class="field">
                <label for="itc-storage-pdf">${esc(t('Giới hạn tệp PDF (MB)', 'Max PDF Upload (MB)'))}</label>
                <input id="itc-storage-pdf" name="maxPdfMb" type="number" min="1" max="50" value="${esc(String(cfg.storage.maxPdfMb ?? 10))}" ${disabledAttr}>
              </div>
              <div class="field">
                <label for="itc-storage-quota">${esc(t('Hạn mức lưu trữ kế hoạch (GB)', 'Planned Storage Quota (GB)'))}</label>
                <input id="itc-storage-quota" name="storageQuotaGb" type="number" min="10" max="2000" value="${esc(String(cfg.storage.storageQuotaGb ?? 100))}" ${disabledAttr}>
              </div>
              <div class="field">
                <label for="itc-storage-mode">${esc(t('Mô hình lưu trữ', 'Storage Mode'))}</label>
                <select id="itc-storage-mode" name="storageMode" class="itc-select" ${disabledAttr}>
                  <option value="cloud_payg" ${cfg.storage.mode === 'cloud_payg' ? 'selected' : ''}>Cloud Pay-As-You-Go (Azure Blob / S3)</option>
                  <option value="enterprise_volume" ${cfg.storage.mode === 'enterprise_volume' ? 'selected' : ''}>Persistent Volume + Managed PostgreSQL</option>
                  <option value="hybrid_local" ${cfg.storage.mode === 'hybrid_local' ? 'selected' : ''}>On-Premise NAS + Cloud Backup</option>
                </select>
              </div>
            </div>
            ${canManage ? `
              <div class="itc-form-actions">
                <button type="submit" id="itc-save-ops-config" class="btn primary" ${itConsoleState.busyAction === 'opsConfigFeedback' ? 'disabled' : ''}>${icon('check', 'xs')}<span>${esc(t('Lưu SLA & Giới hạn tệp', 'Save SLA & upload limits'))}</span></button>
              </div>
            ` : ''}
          </form>
        </section>

        <section class="panel panel-pad itc-section" id="itc-storage-estimates">
          <div class="itc-section-head">
            <h3 class="itc-section-title">${icon('database', 'sm')}<span>${esc(t('Quản trị Lưu trữ & Ước tính Đám mây (50 / 200 / 500 GB)', 'Storage Governance & Cloud Estimates (50 / 200 / 500 GB)'))}</span></h3>
          </div>
          <div class="itc-kpi-row">
            <div class="itc-kpi-tile"><span class="caption muted">${esc(t('Trạng thái Portal JSON', 'Portal JSON Footprint'))}</span><strong class="num">${esc(stateKb)} KB</strong></div>
            <div class="itc-kpi-tile"><span class="caption muted">${esc(t('Tài khoản / Phiếu HR', 'Accounts / HR Tickets'))}</span><strong class="num">${users.length} / ${ticketsCount}</strong></div>
            <div class="itc-kpi-tile"><span class="caption muted">${esc(t('Phiên Chat HR / Nhật ký', 'HR Sessions / Audit Logs'))}</span><strong class="num">${hrSessionsCount} / ${auditLogs.length}</strong></div>
          </div>
          <div class="table-wrap itc-table-wrap">
            <table class="data-table itc-table">
              <thead>
                <tr>
                  <th>${esc(t('Mức dung lượng', 'Capacity Tier'))}</th>
                  <th>${esc(t('Phạm vi phù hợp (~110 nhân sự)', 'Fit for ~110 Personnel'))}</th>
                  <th>${esc(t('Object Storage (ước tính/tháng)', 'Object Storage (est./mo)'))}</th>
                  <th>${esc(t('CSDL + Sao lưu hằng ngày', 'Managed DB + Daily Backup'))}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td data-label="${esc(t('Mức dung lượng', 'Capacity Tier'))}"><strong class="num">50 GB</strong></td>
                  <td data-label="${esc(t('Phạm vi phù hợp', 'Fit'))}">${esc(t('Vận hành 1–2 năm: phiếu HR, PDF quy chế, CV tuyển dụng, ảnh nén', '1–2 years: HR cases, policy PDFs, CVs, compressed images'))}</td>
                  <td data-label="${esc(t('Object Storage', 'Object Storage'))}" class="num">~$1.2 – $2.0 / mo</td>
                  <td data-label="${esc(t('CSDL + Sao lưu', 'DB + Backup'))}">${esc(t('PostgreSQL cơ bản + snapshot mã hóa (~$15–$25/tháng)', 'Basic PostgreSQL + encrypted snapshots (~$15–$25/mo)'))}</td>
                </tr>
                <tr>
                  <td data-label="${esc(t('Mức dung lượng', 'Capacity Tier'))}"><strong class="num">200 GB</strong></td>
                  <td data-label="${esc(t('Phạm vi phù hợp', 'Fit'))}">${esc(t('Vận hành 3–5 năm: lưu trữ lịch sử bản tin, thiệp, hồ sơ HSE dài hạn', '3–5 years: news archive, cards, multi-year HSE dossiers'))}</td>
                  <td data-label="${esc(t('Object Storage', 'Object Storage'))}" class="num">~$4.5 – $6.5 / mo</td>
                  <td data-label="${esc(t('CSDL + Sao lưu', 'DB + Backup'))}">${esc(t('PostgreSQL tiêu chuẩn + sao lưu đa vùng (~$35–$60/tháng)', 'Standard PostgreSQL + geo-redundant backup (~$35–$60/mo)'))}</td>
                </tr>
                <tr>
                  <td data-label="${esc(t('Mức dung lượng', 'Capacity Tier'))}"><strong class="num">500 GB</strong></td>
                  <td data-label="${esc(t('Phạm vi phù hợp', 'Fit'))}">${esc(t('Mở rộng đa phân xưởng + lưu kho kiểm toán dài hạn (5–7 năm)', 'Multi-site expansion + 5–7 year audit archive retention'))}</td>
                  <td data-label="${esc(t('Object Storage', 'Object Storage'))}" class="num">~$11 – $15 / mo</td>
                  <td data-label="${esc(t('CSDL + Sao lưu', 'DB + Backup'))}">${esc(t('PostgreSQL HA + vòng đời cold-tier (~$75–$120/tháng)', 'HA PostgreSQL + cold-tier lifecycle (~$75–$120/mo)'))}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="caption muted m0">${esc(t('Chi phí trên là ước tính tham khảo theo bảng giá công khai của Azure/AWS/Railway, chưa bao gồm thuế và chi phí API LLM.', 'Estimates reference public Azure/AWS/Railway pricing and exclude taxes and LLM token usage.'))}</p>
        </section>
      </div>
    `;
  }

  function renderTabSecurity(u, cfg, approvals, auditLogs, canManage, canApprove) {
    const disabledAttr = canManage ? '' : 'disabled';
    const pendingCount = approvals.filter(a => a && a.status === 'PENDING_DUAL_APPROVAL').length;
    const decidedCount = approvals.length - pendingCount;
    const visibleApprovals = approvals.filter(a => {
      if (!a) return false;
      if (itConsoleState.approvalFilter === 'pending') return a.status === 'PENDING_DUAL_APPROVAL';
      if (itConsoleState.approvalFilter === 'decided') return a.status !== 'PENDING_DUAL_APPROVAL';
      return true;
    });

    const distinctActions = [...new Set(auditLogs.map(l => l.action).filter(Boolean))].sort();
    const filteredAuditCount = filterAuditLogs(auditLogs).length;
    const conflict = itConsoleState.conflictNotice;

    return `
      <div class="itc-tab-stack">
        <section class="panel panel-pad itc-section" id="itc-approvals-section">
          <div class="itc-section-head">
            <h3 class="itc-section-title">${icon('lock', 'sm')}<span>${esc(str('approvalsTitle', 'Hàng chờ phê duyệt Dual-Control'))}</span></h3>
            <span class="badge ${pendingCount > 0 ? 'st-amber' : 'st-slate'} num">${pendingCount} ${esc(t('chờ duyệt', 'pending'))}</span>
          </div>

          <div class="itc-pill-row" role="group" aria-label="${esc(t('Lọc yêu cầu Dual-Control', 'Filter Dual-Control requests'))}">
            <button type="button" class="itc-filter-pill ${itConsoleState.approvalFilter === 'all' ? 'is-active' : ''}" data-itc-action="filter-approvals" data-filter="all">${esc(S.common.all)} (${approvals.length})</button>
            <button type="button" class="itc-filter-pill ${itConsoleState.approvalFilter === 'pending' ? 'is-active' : ''}" data-itc-action="filter-approvals" data-filter="pending">${esc(str('statusPending', 'Chờ duyệt'))} (${pendingCount})</button>
            <button type="button" class="itc-filter-pill ${itConsoleState.approvalFilter === 'decided' ? 'is-active' : ''}" data-itc-action="filter-approvals" data-filter="decided">${esc(t('Đã xử lý', 'Decided'))} (${decidedCount})</button>
          </div>

          ${conflict && conflict.code === 'STALE_APPROVAL' ? `
            <div class="notice warning itc-static-notice itc-stale-warning" role="alert" data-stale-approval-id="${esc(conflict.approvalId)}" data-conflict-code="STALE_APPROVAL">
              ${icon('alert', 'sm')}
              <span>${esc(conflict.message)}</span>
            </div>
          ` : ''}

          ${conflict && conflict.code === 'ALREADY_DECIDED' ? `
            <div class="notice itc-static-notice itc-conflict-notice" role="alert" data-conflict-approval-id="${esc(conflict.approvalId)}" data-conflict-code="ALREADY_DECIDED">
              ${icon('info', 'sm')}
              <span>${esc(conflict.message)}</span>
            </div>
          ` : ''}

          ${visibleApprovals.length ? `
            <div class="itc-approval-list">
              ${visibleApprovals.map(a => {
                const isPending = a.status === 'PENDING_DUAL_APPROVAL';
                const canDecideItem = isPending && canApprove && a.requestedBy !== u.id;
                const busy = itConsoleState.decidingId === a.id;
                const isStale = Boolean(conflict && conflict.code === 'STALE_APPROVAL' && conflict.approvalId === a.id && isPending);
                return `
                  <article class="itc-approval-card" data-approval-id="${esc(a.id)}" data-approval-status="${esc(a.status)}">
                    <div class="itc-approval-head">
                      <div class="row gap8 wrap items-center">
                        <strong class="num">${esc(a.id)}</strong>
                        <span class="badge st-slate">${esc(a.type)}</span>
                        ${approvalStatusBadge(a.status)}
                        ${isStale ? `<span class="badge st-amber">${icon('alert', 'xs')} ${esc(t('Đã thay đổi · Cần từ chối', 'Stale · Reject required'))}</span>` : ''}
                      </div>
                      <span class="caption muted num">${esc(formatTimestamp(a.requestedAt))}</span>
                    </div>
                    <p class="itc-approval-summary">${esc(a.summary || '')}</p>
                    <div class="itc-approval-meta">
                      <span class="caption muted">${esc(t('Người yêu cầu:', 'Requested by:'))} <strong class="num">${esc(a.requestedBy)}</strong> (${esc(a.requestedByRole || '')})</span>
                      ${a.decidedBy ? `<span class="caption muted">${esc(t('Người xử lý:', 'Decided by:'))} <strong class="num">${esc(a.decidedBy)}</strong> (${esc(a.decidedByRole || '')}) · ${esc(formatTimestamp(a.decidedAt))}</span>` : ''}
                    </div>
                    ${canDecideItem ? `
                      <div class="itc-approval-actions">
                        <button type="button" class="btn primary sm" data-action="it-approval-decide" data-id="${esc(a.id)}" data-decision="approve" ${busy ? 'disabled' : ''}>${icon('check', 'xs')}<span>${esc(str('approve', 'Phê duyệt'))}</span></button>
                        <button type="button" class="btn ghost danger sm" data-action="it-approval-decide" data-id="${esc(a.id)}" data-decision="reject" ${busy ? 'disabled' : ''}>${icon('close', 'xs')}<span>${esc(str('reject', 'Từ chối'))}</span></button>
                      </div>
                    ` : (isPending ? `<div class="itc-approval-wait"><span class="badge st-amber">${icon('clock', 'xs')} ${esc(t('Chờ Trưởng phòng HR hoặc Tổng Giám đốc phê duyệt', 'Awaiting HR Manager or General Director approval'))}</span></div>` : '')}
                  </article>
                `;
              }).join('')}
            </div>
          ` : empty(str('approvalsEmpty', 'Không có yêu cầu Dual-Control nào.'))}
        </section>

        <section class="panel panel-pad itc-section">
          <div class="itc-section-head">
            <h3 class="itc-section-title">${icon('shield', 'sm')}<span>${esc(t('Thông số Bảo mật & Lưu giữ dữ liệu', 'Security & Retention Parameters'))}</span></h3>
            <span class="badge st-green">${icon('lock', 'xs')} Dual-Control: ${esc(S.common.on)}</span>
          </div>
          <form id="itc-security-config-form" class="itc-form" novalidate>
            <div class="itc-form-grid">
              <div class="field">
                <label for="itc-sec-minpw">${esc(t('Độ dài mật khẩu tối thiểu', 'Minimum Password Length'))}</label>
                <input id="itc-sec-minpw" name="minPasswordLength" type="number" min="8" max="32" value="${esc(String(cfg.security.minPasswordLength ?? 8))}" ${disabledAttr}>
              </div>
              <div class="field">
                <label for="itc-sec-timeout">${esc(t('Thời hạn phiên đăng nhập (giờ)', 'Session Timeout (hours)'))}</label>
                <input id="itc-sec-timeout" name="sessionTimeoutHours" type="number" min="1" max="24" value="${esc(String(cfg.security.sessionTimeoutHours ?? 8))}" ${disabledAttr}>
              </div>
              <div class="field">
                <label for="itc-sec-retention">${esc(t('Thời hạn lưu giữ dữ liệu GDPR/VN (tháng)', 'Data Retention Window (months)'))}</label>
                <input id="itc-sec-retention" name="gdprRetentionMonths" type="number" min="6" max="120" value="${esc(String(cfg.security.gdprRetentionMonths ?? 24))}" ${disabledAttr}>
              </div>
              <div class="field itc-check-field">
                <label class="itc-checkbox-row" for="itc-sec-complex">
                  <input id="itc-sec-complex" name="requireComplexPassword" type="checkbox" ${cfg.security.requireComplexPassword !== false ? 'checked' : ''} ${disabledAttr}>
                  <span>${esc(t('Yêu cầu mật khẩu phức tạp (chữ hoa, số, ký tự đặc biệt)', 'Require complex passwords'))}</span>
                </label>
              </div>
            </div>
            <div class="notice itc-static-notice" role="note">
              ${icon('lock', 'sm')}
              <span>${esc(t('Cơ chế Dual-Control luôn bắt buộc bật ở máy chủ (không thể tắt bằng thao tác đơn lẻ của IT; máy chủ từ chối với mã 403 DUAL_CONTROL_IMMUTABLE).', 'Dual-Control is permanently enforced on the server (cannot be disabled by a single IT action; rejected with 403 DUAL_CONTROL_IMMUTABLE).'))}</span>
            </div>
            ${renderInlineFeedback(itConsoleState.securityConfigFeedback, 'itc-security-config-feedback')}
            ${canManage ? `
              <div class="itc-form-actions">
                <button type="submit" id="itc-save-security-config" class="btn primary" ${itConsoleState.busyAction === 'securityConfigFeedback' ? 'disabled' : ''}>${icon('check', 'xs')}<span>${esc(t('Lưu thông số bảo mật', 'Save security settings'))}</span></button>
              </div>
            ` : ''}
          </form>
        </section>

        <section class="panel panel-pad itc-section" id="itc-compliance-matrix">
          <div class="itc-section-head">
            <h3 class="itc-section-title">${icon('book', 'sm')}<span>${esc(t('Tham chiếu kiểm soát kỹ thuật (EU / Việt Nam)', 'Technical Control Reference Matrix (EU / Vietnam)'))}</span></h3>
            <span class="badge st-amber">${esc(t('Tham chiếu kỹ thuật · Chưa chứng nhận', 'Reference only · Not certified'))}</span>
          </div>
          <p class="small muted m0">${esc(t('Bảng dưới đây đối chiếu các biện pháp kỹ thuật đã triển khai ở tầng ứng dụng. Đây không phải chứng nhận tuân thủ chính thức; triển khai vận hành thực tế cần đánh giá pháp chế và kiểm toán độc lập.', 'This matrix maps application-layer controls to reference frameworks. It is not a formal compliance certification; production rollout requires legal and independent audit review.'))}</p>
          <div class="table-wrap itc-table-wrap">
            <table class="data-table itc-table">
              <thead>
                <tr>
                  <th>${esc(t('Khung tham chiếu', 'Reference Framework'))}</th>
                  <th>${esc(t('Kiểm soát ở tầng ứng dụng', 'Implemented App Controls'))}</th>
                  <th>${esc(t('Lưu ý triển khai doanh nghiệp', 'Enterprise Rollout Caveat'))}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td data-label="${esc(t('Khung tham chiếu', 'Framework'))}"><strong>ISO/IEC 27001</strong></td>
                  <td data-label="${esc(t('Kiểm soát ứng dụng', 'App Controls'))}">${esc(t('Phân quyền RBAC 8 vai trò, Dual-Control 4 luồng nhạy cảm, nhật ký kiểm toán nối tiếp.', '8-role RBAC, 4-path Dual-Control, append-only audit trail.'))}</td>
                  <td data-label="${esc(t('Lưu ý doanh nghiệp', 'Caveat'))}">${esc(t('Tham chiếu kỹ thuật; chưa có chứng nhận ISMS. Cần bổ sung mã hóa đĩa, KMS và tách quyền OS.', 'Technical reference only, not certified. Add disk encryption, KMS, and OS separation.'))}</td>
                </tr>
                <tr>
                  <td data-label="${esc(t('Khung tham chiếu', 'Framework'))}"><strong>GDPR (EU)</strong></td>
                  <td data-label="${esc(t('Kiểm soát ứng dụng', 'App Controls'))}">${esc(t('Tự xuất dữ liệu cá nhân JSON (Điều 15), tự xóa lịch sử Crema/hồ sơ AI, giới hạn phạm vi BCC/ẩn danh.', 'Self-service JSON export (Art. 15), Crema history erasure, strict BCC/anonymous isolation.'))}</td>
                  <td data-label="${esc(t('Lưu ý doanh nghiệp', 'Caveat'))}">${esc(t('Cần ký DPA chính thức với nhà cung cấp đám mây/LLM (Azure EU Data Zone) trước khi nạp dữ liệu thật.', 'Requires signed DPA with cloud/LLM vendor (Azure EU Data Zone) before real employee data.'))}</td>
                </tr>
                <tr>
                  <td data-label="${esc(t('Khung tham chiếu', 'Framework'))}"><strong>OWASP ASVS</strong></td>
                  <td data-label="${esc(t('Kiểm soát ứng dụng', 'App Controls'))}">${esc(t('Cookie HttpOnly + SameSite=Lax ký HMAC, rate limit theo IP, CSP, X-Frame-Options, nosniff, xác thực trạng thái máy chủ.', 'HMAC HttpOnly SameSite=Lax cookie, per-IP rate limiting, CSP/security headers, server-side state validation.'))}</td>
                  <td data-label="${esc(t('Lưu ý doanh nghiệp', 'Caveat'))}">${esc(t('Cần bổ sung SSO doanh nghiệp (Entra ID), quét lỗ hổng định kỳ và kiểm thử xâm nhập.', 'Add enterprise SSO (Entra ID), dependency scanning, and periodic pentesting.'))}</td>
                </tr>
                <tr>
                  <td data-label="${esc(t('Khung tham chiếu', 'Framework'))}"><strong>EU AI Act</strong></td>
                  <td data-label="${esc(t('Kiểm soát ứng dụng', 'App Controls'))}">${esc(t('Minh bạch trích dẫn văn bản, từ chối ngoài phạm vi (tauCosineReject), lọc PII trước LLM, không tự ra quyết định nhân sự.', 'Verbatim policy citations, out-of-scope abstention, pre-LLM PII scrubbing, human-in-the-loop HR escalation.'))}</td>
                  <td data-label="${esc(t('Lưu ý doanh nghiệp', 'Caveat'))}">${esc(t('Bộ lọc PII bằng regex mang tính heuristic, không đảm bảo che kín 100% văn bản tự do.', 'Regex PII scrubbing is heuristic and does not guarantee 100% redaction on free text.'))}</td>
                </tr>
                <tr>
                  <td data-label="${esc(t('Khung tham chiếu', 'Framework'))}"><strong>${esc(t('Luật 91/2025/QH15 & NĐ 356/2025/NĐ-CP', 'VN Law 91/2025/QH15 & Decree 356/2025'))}</strong></td>
                  <td data-label="${esc(t('Kiểm soát ứng dụng', 'App Controls'))}">${esc(t('Ghi nhận cấu hình vùng dữ liệu, tối thiểu hóa dữ liệu cá nhân gửi AI, hỗ trợ xuất/xóa dữ liệu theo yêu cầu.', 'Tracks data-zone config, minimizes personal data sent to AI, supports user export/deletion.'))}</td>
                  <td data-label="${esc(t('Lưu ý doanh nghiệp', 'Caveat'))}">${esc(t('Phải lập Hồ sơ đánh giá tác động chuyển dữ liệu ra nước ngoài trong 60 ngày. Ngoại lệ lưu trữ nhân sự trên đám mây cần pháp chế thẩm định riêng khi gửi prompt sang LLM nước ngoài.', 'Requires 60-day cross-border transfer impact dossier. Employee-cloud exception still requires legal review for overseas LLM prompts.'))}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="itc-policy-callout" role="note">
            ${icon('shield', 'sm')}
            <span>${esc(cfg.security.threatModelNotice)}</span>
          </div>
        </section>

        <section class="panel panel-pad itc-section" id="itc-audit-section">
          <div class="itc-section-head">
            <h3 class="itc-section-title">${icon('file', 'sm')}<span>${esc(str('auditTitle', 'Nhật ký kiểm toán bảo mật'))}</span></h3>
            <div class="row gap8 items-center wrap">
              <span id="itc-audit-count" class="badge st-slate num">${filteredAuditCount} / ${auditLogs.length}</span>
              <button type="button" id="itc-export-audit-csv" class="btn ghost sm" data-itc-action="export-audit-csv">${icon('download', 'xs')}<span>${esc(t('Xuất CSV', 'Export CSV'))}</span></button>
            </div>
          </div>

          <div class="itc-filter-bar">
            <input id="itc-audit-search" class="itc-search-input" type="search" value="${esc(itConsoleState.auditSearch)}" placeholder="${esc(t('Tìm người thực hiện, hành động, đối tượng...', 'Search actor, action, target, summary...'))}" aria-label="${esc(t('Tìm nhật ký kiểm toán', 'Search audit log'))}">
            <select id="itc-audit-outcome" class="itc-filter-select" aria-label="${esc(t('Lọc kết quả', 'Filter outcome'))}">
              <option value="all" ${itConsoleState.auditOutcomeFilter === 'all' ? 'selected' : ''}>${esc(t('Mọi kết quả', 'All outcomes'))}</option>
              <option value="OK" ${itConsoleState.auditOutcomeFilter === 'OK' ? 'selected' : ''}>OK</option>
              <option value="PENDING" ${itConsoleState.auditOutcomeFilter === 'PENDING' ? 'selected' : ''}>PENDING</option>
              <option value="DENIED" ${itConsoleState.auditOutcomeFilter === 'DENIED' ? 'selected' : ''}>DENIED</option>
              <option value="REJECTED" ${itConsoleState.auditOutcomeFilter === 'REJECTED' ? 'selected' : ''}>REJECTED</option>
            </select>
            <select id="itc-audit-action-filter" class="itc-filter-select" aria-label="${esc(t('Lọc loại hành động', 'Filter action'))}">
              <option value="all">${esc(t('Mọi hành động', 'All actions'))}</option>
              ${distinctActions.map(act => `<option value="${esc(act)}" ${itConsoleState.auditActionFilter === act ? 'selected' : ''}>${esc(act)}</option>`).join('')}
            </select>
          </div>

          <div id="itc-audit-table-host">
            ${renderAuditTableHtml(auditLogs)}
          </div>
        </section>
      </div>
    `;
  }

  function renderTabSystem(u, cfg, users, approvals, auditLogs, canManage) {
    const disabledAttr = canManage ? '' : 'disabled';
    const httpActive = isHttpOrigin();
    const lockedCount = users.filter(x => x.locked).length;
    const pendingCount = approvals.filter(a => a && a.status === 'PENDING_DUAL_APPROVAL').length;
    const ticketsCount = Array.isArray(state.serverState?.tickets) ? state.serverState.tickets.length : (db?.tickets?.length || 0);
    const hrChatCount = Array.isArray(state.serverState?.hrLiveSessions) ? state.serverState.hrLiveSessions.length : 0;

    return `
      <div class="itc-tab-stack">
        <section class="panel panel-pad itc-section">
          <div class="itc-section-head">
            <h3 class="itc-section-title">${icon('factory', 'sm')}<span>${esc(t('Thông tin doanh nghiệp & Banner bảo trì', 'Company Branding & Live Maintenance Banner'))}</span></h3>
          </div>
          <form id="itc-company-form" class="itc-form" novalidate>
            <div class="itc-form-grid">
              <div class="field">
                <label for="itc-co-name">${esc(t('Tên doanh nghiệp', 'Company Name'))}</label>
                <input id="itc-co-name" name="companyName" type="text" value="${esc(cfg.company.name || '')}" ${disabledAttr}>
              </div>
              <div class="field">
                <label for="itc-co-phone">${esc(t('Điện thoại phòng Nhân sự', 'HR Phone'))}</label>
                <input id="itc-co-phone" name="hrPhone" type="text" value="${esc(cfg.company.hrPhone || '')}" ${disabledAttr}>
              </div>
              <div class="field">
                <label for="itc-co-email">${esc(t('Email phòng Nhân sự', 'HR Email'))}</label>
                <input id="itc-co-email" name="hrEmail" type="email" value="${esc(cfg.company.hrEmail || '')}" ${disabledAttr}>
              </div>
              <div class="field">
                <label for="itc-co-hours">${esc(t('Giờ làm việc phòng Nhân sự', 'HR Support Hours'))}</label>
                <input id="itc-co-hours" name="hrHours" type="text" value="${esc(cfg.company.hrHours || '')}" ${disabledAttr}>
              </div>
              <div class="field itc-field-span">
                <label for="itc-co-banner">${esc(t('Banner bảo trì toàn cổng (để trống để tắt)', 'Global Maintenance Banner (leave blank to hide)'))}</label>
                <input id="itc-co-banner" name="maintenanceBanner" type="text" maxlength="200" value="${esc(cfg.company.maintenanceBanner || '')}" placeholder="${esc(t('VD: Hệ thống bảo trì định kỳ từ 22:00 đến 22:30 hôm nay.', 'e.g. Scheduled maintenance tonight from 22:00 to 22:30.'))}" ${disabledAttr}>
              </div>
            </div>
            ${renderInlineFeedback(itConsoleState.companyFeedback, 'itc-company-feedback')}
            ${canManage ? `
              <div class="itc-form-actions">
                <button type="submit" id="itc-save-company-config" class="btn primary" ${itConsoleState.busyAction === 'companyFeedback' ? 'disabled' : ''}>${icon('check', 'xs')}<span>${esc(t('Lưu thông tin & Banner', 'Save company info & banner'))}</span></button>
              </div>
            ` : ''}
          </form>
        </section>

        <section class="panel panel-pad itc-section">
          <div class="itc-section-head">
            <h3 class="itc-section-title">${icon('download', 'sm')}<span>${esc(t('Sao lưu & Nhập cấu hình JSON', 'Backup Export & Inline JSON Config Import'))}</span></h3>
            <button type="button" id="itc-export-config-json" class="btn ghost sm" data-itc-action="export-config-json">${icon('download', 'xs')}<span>${esc(t('Xuất JSON cấu hình', 'Export Config JSON'))}</span></button>
          </div>

          ${canManage ? `
            <form id="itc-import-config-form" class="itc-form" novalidate>
              <div class="field">
                <label for="itc-import-config-file">${esc(t('Chọn tệp JSON cấu hình (tùy chọn)', 'Load from JSON file (optional)'))}</label>
                <input id="itc-import-config-file" type="file" accept=".json,application/json">
              </div>
              <div class="field">
                <label for="itc-import-config-text">${esc(t('Nội dung JSON cấu hình nhập trực tiếp', 'Inline Configuration JSON'))}</label>
                <textarea id="itc-import-config-text" name="configJson" rows="5" placeholder='{"company":{"maintenanceBanner":""}}'>${esc(itConsoleState.importDraftText)}</textarea>
              </div>
              <p class="caption muted m0">${esc(t('Lưu ý Dual-Control: JSON chứa khóa bảo vệ (security, users, roles, dualControl) sẽ tự động tạo yêu cầu chờ duyệt 202 thay vì áp dụng ngay.', 'Dual-Control note: JSON modifying protected keys (security, users, roles, dualControl) returns 202 PENDING_DUAL_APPROVAL instead of applying immediately.'))}</p>
              ${renderInlineFeedback(itConsoleState.importFeedback, 'itc-import-config-feedback')}
              <div class="itc-form-actions">
                <button type="submit" id="itc-import-config-submit" class="btn primary" ${itConsoleState.busyAction === 'import-config' ? 'disabled' : ''}>${icon('upload', 'xs')}<span>${esc(t('Nhập cấu hình JSON', 'Import JSON config'))}</span></button>
              </div>
            </form>
          ` : `<p class="small muted m0">${esc(t('Chỉ Quản trị IT (SUPER_ADMIN) có quyền nhập cấu hình JSON. Bạn vẫn có thể tải bản sao cấu hình hiện hành.', 'Only IT Admin (SUPER_ADMIN) can import JSON config. You can still export the active configuration snapshot.'))}</p>`}
        </section>

        <section class="panel panel-pad itc-section" id="itc-diagnostics-section">
          <div class="itc-section-head">
            <h3 class="itc-section-title">${icon('chart', 'sm')}<span>${esc(t('Chẩn đoán hệ thống & Lưu trữ máy chủ', 'System Diagnostics & Server Persistence'))}</span></h3>
          </div>
          <dl class="detail-facts itc-config-facts">
            <dt>${esc(t('Chế độ vận hành', 'Runtime Mode'))}</dt>
            <dd class="num">${esc(httpActive ? t('Máy chủ HTTP/API đồng bộ', 'HTTP Server-Synced') : t('Tệp tĩnh cục bộ', 'Static Local File'))}</dd>
            <dt>${esc(t('Phiên bản Schema / Ngày nghiệp vụ', 'Schema / Business Date'))}</dt>
            <dd class="num">v${esc(String(ENV.version))} · ${esc(ENV.businessDate)}</dd>
            <dt>${esc(t('Đồng bộ gần nhất', 'Last Server Sync'))}</dt>
            <dd class="num">${esc(formatTimestamp(state.serverState?.syncedAt))}</dd>
            <dt>${esc(t('Tài khoản (Hoạt động / Khóa)', 'Accounts (Active / Locked)'))}</dt>
            <dd class="num">${users.length - lockedCount} / ${lockedCount}</dd>
            <dt>${esc(t('Phiếu HR / Phiên Chat HR / Chờ duyệt', 'Tickets / HR Chats / Pending'))}</dt>
            <dd class="num">${ticketsCount} / ${hrChatCount} / ${pendingCount}</dd>
            <dt>${esc(t('Bản ghi kiểm toán', 'Audit Entries'))}</dt>
            <dd class="num">${auditLogs.length}</dd>
            <dt>${esc(t('Kết nối Crema RAG', 'Crema RAG Link'))}</dt>
            <dd>${itConsoleState.providerStatus ? `<span class="badge st-green">${esc(itConsoleState.providerStatus.active_provider)}</span>` : `<span class="badge st-slate">${esc(t('Ngoại tuyến / Chưa kết nối', 'Offline / Unreachable'))}</span>`}</dd>
          </dl>
          <div class="itc-policy-callout" role="note">
            ${icon('alert', 'sm')}
            <span>${esc(t('Cảnh báo triển khai Railway / Docker: Gắn Persistent Volume cho biến PORTAL_DATA_DIR (ví dụ /data) hoặc chuyển sang PostgreSQL. Nếu chạy không gắn ổ lưu trữ bền vững, dữ liệu JSON sẽ bị đặt lại sau mỗi lần deploy.', 'Railway / Docker warning: Mount a Persistent Volume for PORTAL_DATA_DIR (e.g. /data) or switch to PostgreSQL. Ephemeral JSON files reset on every redeploy without persistent storage.'))}</span>
          </div>
        </section>
      </div>
    `;
  }

  function renderItConsolePage(tabParam = null) {
    const u = getActiveUser();
    const pageTitle = str('title', t('Quản trị Hệ thống & Dev IT', 'IT System & Dev Console'));
    const isMob = typeof isMobileShell === 'function' && isMobileShell();

    if (!u || typeof canAccessItConsole !== 'function' || !canAccessItConsole(u)) {
      if (isMob) {
        return `<div class="m-page">${mSubpageHeader({ title: pageTitle, fallback: 'more' })}<div class="m-sub-body">${mEmptyState({ iconName: 'lock', title: S.common.denied, actionHtml: `<button type="button" class="btn primary" data-action="go-home">${icon('home', 'xs')} ${esc(S.nav.home)}</button>` })}</div></div>`;
      }
      return `<div class="subpage-container">${backRow(pageTitle, 'settings')}${empty(S.common.denied, btn(S.nav.home, 'go-home', 'home', 'primary'))}</div>`;
    }

    const httpActive = isHttpOrigin();
    if (itConsoleState.lastRenderedUser !== u.id) {
      itConsoleState.lastRenderedUser = u.id;
      itConsoleState.activeTab = defaultTabForUser(u);
      itConsoleState.editingUserId = null;
      itConsoleState.conflictNotice = null;
      itConsoleState.createUserFeedback = null;
      itConsoleState.editUserFeedback = null;
      itConsoleState.userActionFeedback = null;
      itConsoleState.aiConfigFeedback = null;
      itConsoleState.opsConfigFeedback = null;
      itConsoleState.securityConfigFeedback = null;
      itConsoleState.companyFeedback = null;
      itConsoleState.importFeedback = null;
    }
    if (httpActive && !itConsoleState.loading && itConsoleState.fetchedForUser !== u.id) {
      loadItConsoleData(false);
    }

    const activeTab = resolveActiveTab(u, tabParam);
    const srv = state.serverState || null;
    const cfg = getMergedConfig();
    const users = getUsersList();
    const approvals = getApprovalsList();
    const auditLogs = getAuditLogsList();
    const pendingCount = approvals.filter(a => a && a.status === 'PENDING_DUAL_APPROVAL').length;
    const canApprove = typeof canApproveDualControl === 'function' && canApproveDualControl(u);
    const canManage = typeof canManageItSystem === 'function' && canManageItSystem(u);

    const tabs = [
      { id: 'users', icon: 'users', label: t('Tài khoản & Vai trò', 'Accounts & Roles') },
      { id: 'ai', icon: 'bean', label: t('AI & Nhà cung cấp', 'AI & Providers') },
      { id: 'ops', icon: 'settings', label: t('Tính năng & Vận hành', 'Features & Ops') },
      { id: 'security', icon: 'shield', label: t('Bảo mật EU/VN & Kiểm toán', 'Security & Audit'), badge: pendingCount },
      { id: 'system', icon: 'database', label: t('Hệ thống & Sao lưu', 'System & Backup') }
    ];

    let panelHtml = '';
    if (activeTab === 'users') panelHtml = renderTabUsers(u, users, canManage);
    else if (activeTab === 'ai') panelHtml = renderTabAi(u, cfg, canManage);
    else if (activeTab === 'ops') panelHtml = renderTabOps(cfg, users, auditLogs, canManage);
    else if (activeTab === 'security') panelHtml = renderTabSecurity(u, cfg, approvals, auditLogs, canManage, canApprove);
    else panelHtml = renderTabSystem(u, cfg, users, approvals, auditLogs, canManage);

    const refreshBtn = httpActive
      ? `<button type="button" class="btn ghost sm" data-action="it-console-refresh" ${itConsoleState.loading ? 'disabled' : ''}>${icon('shield', 'xs')}<span>${esc(itConsoleState.loading ? S.common.loading : str('refresh', 'Làm mới'))}</span></button>`
      : '';

    const bodyHtml = `
      <div class="itc-page" data-itc-role="${esc(u.role)}" data-itc-active-tab="${esc(activeTab)}">
        <section class="panel panel-pad itc-summary-bar">
          <div class="itc-summary-identity">
            ${avatar(u.id)}
            <div class="minw0">
              <div class="itc-summary-title">${esc(tx(u.name))} <span class="num muted">(${esc(u.id)})</span></div>
              <div class="itc-role-pills">
                <span class="badge st-blue">${icon('shield', 'xs')} ${esc(u.role)}</span>
                ${canManage ? `<span class="badge st-violet">${icon('tools', 'xs')} ${esc(t('Quản trị cấu hình IT', 'IT System Admin'))}</span>` : ''}
                ${canApprove ? `<span class="badge st-green">${icon('checkCircle', 'xs')} ${esc(t('Thẩm quyền duyệt Dual-Control', 'Dual-Control Approver'))}</span>` : ''}
                <span class="badge ${httpActive && srv ? 'st-green' : 'st-slate'}">${icon(httpActive && srv ? 'wifi' : 'database', 'xs')} ${esc(httpActive && srv ? t('Đồng bộ máy chủ', 'Server synced') : t('Chế độ tĩnh', 'Static mode'))}</span>
              </div>
            </div>
          </div>
          ${!isMob && refreshBtn ? `<div class="itc-summary-actions">${refreshBtn}</div>` : ''}
        </section>

        ${!httpActive ? `<div class="notice itc-static-notice">${icon('info', 'sm')}<span>${esc(str('staticModeNotice', ''))}</span></div>` : ''}

        <div class="itc-tabs" role="tablist" aria-label="${esc(t('Phân mục Bảng điều khiển IT', 'IT Console Sections'))}">
          ${tabs.map(tab => {
            const selected = activeTab === tab.id;
            return `
              <button
                type="button"
                id="itc-tab-${esc(tab.id)}"
                class="itc-tab ${selected ? 'active' : ''}"
                role="tab"
                aria-selected="${selected ? 'true' : 'false'}"
                aria-controls="itc-panel-${esc(tab.id)}"
                tabindex="${selected ? '0' : '-1'}"
                data-itc-action="switch-tab"
                data-itc-tab="${esc(tab.id)}"
              >
                ${icon(tab.icon, 'xs')}
                <span>${esc(tab.label)}</span>
                ${tab.badge > 0 ? `<span class="itc-tab-badge num">${tab.badge}</span>` : ''}
              </button>
            `;
          }).join('')}
        </div>

        <div
          id="itc-panel-${esc(activeTab)}"
          class="itc-tabpanel"
          role="tabpanel"
          aria-labelledby="itc-tab-${esc(activeTab)}"
          data-itc-panel="${esc(activeTab)}"
        >
          ${panelHtml}
        </div>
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

  function updateUsersTableInPlace() {
    const host = $('#itc-users-table-host');
    if (!host) return;
    const u = getActiveUser();
    const canManage = typeof canManageItSystem === 'function' && canManageItSystem(u);
    const users = getUsersList();
    host.innerHTML = renderUsersTableHtml(users, canManage);
    const badge = $('#itc-users-count');
    if (badge) badge.textContent = `${filterUsers(users).length} / ${users.length}`;
  }

  function updateAuditTableInPlace() {
    const host = $('#itc-audit-table-host');
    if (!host) return;
    const logs = getAuditLogsList();
    host.innerHTML = renderAuditTableHtml(logs);
    const badge = $('#itc-audit-count');
    if (badge) badge.textContent = `${filterAuditLogs(logs).length} / ${logs.length}`;
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('click', event => {
      const btnEl = event.target.closest?.('[data-itc-action]');
      if (!btnEl || btnEl.disabled) return;
      const act = btnEl.dataset.itcAction;
      if (act === 'switch-tab') {
        const nextTab = btnEl.dataset.itcTab;
        if (VALID_TABS.includes(nextTab)) {
          itConsoleState.activeTab = nextTab;
          if (typeof renderPage === 'function') renderPage(true);
          const tabNode = document.getElementById(`itc-tab-${nextTab}`);
          if (tabNode) tabNode.focus({ preventScroll: true });
        }
        return;
      }
      if (act === 'edit-user') {
        itConsoleState.editingUserId = btnEl.dataset.id || null;
        itConsoleState.editUserFeedback = null;
        if (typeof renderPage === 'function') renderPage(true);
        return;
      }
      if (act === 'cancel-edit-user') {
        itConsoleState.editingUserId = null;
        itConsoleState.editUserFeedback = null;
        if (typeof renderPage === 'function') renderPage(true);
        return;
      }
      if (act === 'reset-user-pw') {
        triggerResetPassword(btnEl.dataset.id);
        return;
      }
      if (act === 'refresh-provider') {
        fetchProviderStatus(true);
        return;
      }
      if (act === 'toggle-feature') {
        toggleFeatureFlag(btnEl.dataset.flag);
        return;
      }
      if (act === 'filter-approvals') {
        itConsoleState.approvalFilter = btnEl.dataset.filter || 'all';
        if (typeof renderPage === 'function') renderPage(true);
        return;
      }
      if (act === 'export-audit-csv') {
        exportFilteredAuditCsv();
        return;
      }
      if (act === 'export-config-json') {
        exportSystemConfigJson();
      }
    });

    document.addEventListener('submit', event => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      if (form.id === 'itc-create-user-form') {
        event.preventDefault();
        submitCreateUser(form);
      } else if (form.id === 'itc-edit-user-form') {
        event.preventDefault();
        submitEditUser(form);
      } else if (form.id === 'itc-ai-config-form') {
        event.preventDefault();
        submitAiConfig(form);
      } else if (form.id === 'itc-ops-config-form') {
        event.preventDefault();
        submitOpsConfig(form);
      } else if (form.id === 'itc-security-config-form') {
        event.preventDefault();
        submitSecurityConfig(form);
      } else if (form.id === 'itc-company-form') {
        event.preventDefault();
        submitCompanyConfig(form);
      } else if (form.id === 'itc-import-config-form') {
        event.preventDefault();
        submitImportConfig(form);
      }
    });

    document.addEventListener('input', event => {
      const el = event.target;
      if (!el || !el.id) return;
      if (el.id === 'itc-user-search') {
        itConsoleState.userSearch = el.value;
        updateUsersTableInPlace();
      } else if (el.id === 'itc-audit-search') {
        itConsoleState.auditSearch = el.value;
        updateAuditTableInPlace();
      } else if (el.id === 'itc-import-config-text') {
        itConsoleState.importDraftText = el.value;
      }
    });

    document.addEventListener('change', event => {
      const el = event.target;
      if (!el || !el.id) return;
      if (el.id === 'itc-user-role-filter') {
        itConsoleState.userRoleFilter = el.value;
        updateUsersTableInPlace();
      } else if (el.id === 'itc-user-status-filter') {
        itConsoleState.userStatusFilter = el.value;
        updateUsersTableInPlace();
      } else if (el.id === 'itc-audit-outcome') {
        itConsoleState.auditOutcomeFilter = el.value;
        updateAuditTableInPlace();
      } else if (el.id === 'itc-audit-action-filter') {
        itConsoleState.auditActionFilter = el.value;
        updateAuditTableInPlace();
      } else if (el.id === 'itc-import-config-file') {
        const file = el.files && el.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const text = String(reader.result || '');
          itConsoleState.importDraftText = text;
          const area = $('#itc-import-config-text');
          if (area) area.value = text;
        };
        reader.onerror = () => {
          itConsoleState.importFeedback = { tone: 'error', text: S.common.fileError };
          if (state.route === 'it-console') renderPage(true);
        };
        reader.readAsText(file, 'utf-8');
      }
    });

    document.addEventListener('keydown', event => {
      const tabEl = event.target.closest?.('.itc-tabs [role="tab"]');
      if (!tabEl) return;
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      const allTabs = Array.from(tabEl.closest('[role="tablist"]').querySelectorAll('[role="tab"]'));
      const idx = allTabs.indexOf(tabEl);
      if (idx < 0) return;
      event.preventDefault();
      let nextIdx = idx;
      if (event.key === 'Home') nextIdx = 0;
      else if (event.key === 'End') nextIdx = allTabs.length - 1;
      else if (event.key === 'ArrowRight') nextIdx = (idx + 1) % allTabs.length;
      else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + allTabs.length) % allTabs.length;
      allTabs[nextIdx]?.click();
    });
  }

  if (typeof window !== 'undefined') {
    window.renderItConsolePage = renderItConsolePage;
    window.loadItConsoleData = loadItConsoleData;
    window.decideItApproval = decideItApproval;
    window.fetchItProviderStatus = fetchProviderStatus;
  }
})();
