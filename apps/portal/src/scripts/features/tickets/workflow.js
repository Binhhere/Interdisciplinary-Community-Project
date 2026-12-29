  const SERVER_TICKET_ID_RE = /^T-(?:SRV-\d+|[A-F0-9]{8})$/i;
  const ticketSyncState = {
    apiAvailable: null,
    fetchedForUser: null,
    needsRefresh: true,
    loadingList: false,
    detailSyncedKey: null,
    detailLoadingKey: null,
    failedDetailKey: null,
    mutatingId: null
  };

  function hasHttpPortalOrigin() {
    return typeof window !== 'undefined' &&
      typeof fetch === 'function' &&
      typeof location !== 'undefined' &&
      (location.protocol === 'http:' || location.protocol === 'https:') &&
      Boolean(ENV?.portalApiBase);
  }

  function isTicketPortalHttpMode() {
    return hasHttpPortalOrigin() &&
      ticketSyncState.apiAvailable !== false &&
      (ticketSyncState.apiAvailable === true || Boolean(state?.serverState));
  }

  function isServerBackedTicket(t) {
    if (!t || !hasHttpPortalOrigin()) return false;
    if (ticketSyncState.apiAvailable === false) return false;
    if (t.serverBacked === true) return true;
    return SERVER_TICKET_ID_RE.test(String(t.id || ''));
  }

  async function ticketApiRequest(subPath, { method = 'GET', body = undefined } = {}, retried = false) {
    if (!hasHttpPortalOrigin()) return { unavailable: true };
    try {
      const headers = { Accept: 'application/json' };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      const resp = await fetch(`${ENV.portalApiBase}${subPath}`, {
        method,
        credentials: 'same-origin',
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined
      });
      const ct = String(resp.headers.get('content-type') || '').toLowerCase();
      const isJson = ct.includes('application/json');
      const data = isJson ? await resp.json().catch(() => null) : null;
      if (!isJson && (resp.status === 404 || resp.status === 405 || resp.status === 501)) {
        ticketSyncState.apiAvailable = false;
        return { unavailable: true, status: resp.status };
      }
      if (resp.status === 401 && !retried && currentUser() && typeof syncPortalAuthSession === 'function') {
        const synced = await syncPortalAuthSession(currentUser()).catch(() => null);
        if (synced && synced.authenticated) {
          return ticketApiRequest(subPath, { method, body }, true);
        }
      }
      if (isJson) ticketSyncState.apiAvailable = true;
      return {
        unavailable: false,
        ok: resp.ok,
        status: resp.status,
        data,
        code: data?.code || null,
        error: data?.error || null
      };
    } catch {
      ticketSyncState.apiAvailable = false;
      return { unavailable: true };
    }
  }

  function mergeServerTicketIntoDb(srvTicket) {
    if (!srvTicket || !db) return null;
    db.tickets = db.tickets || [];
    const existing = db.tickets.find(x => (srvTicket.id && x.id === srvTicket.id) || (srvTicket.code && x.code === srvTicket.code));
    const createdIso = String(srvTicket.created || srvTicket.createdAt || ENV.businessDate).slice(0, 10);
    const updatedIso = String(srvTicket.updatedAt || createdIso).slice(0, 10);
    const mappedMessages = Array.isArray(srvTicket.messages) ? srvTicket.messages.map(m => ({
      id: m.id || uid('M'),
      sender: m.sender !== undefined ? m.sender : (m.senderId ?? null),
      text: m.text || '',
      date: String(m.date || m.createdAt || createdIso).slice(0, 10)
    })) : [];
    const mappedPauses = Array.isArray(srvTicket.pauses) && srvTicket.pauses.length
      ? srvTicket.pauses.map(p => ({
        from: String(p.from || createdIso).slice(0, 10),
        to: p.to ? String(p.to).slice(0, 10) : null
      }))
      : (srvTicket.slaPaused ? [{ from: updatedIso, to: null }] : []);
    const isAnon = Boolean(srvTicket.anonymous);
    const status = srvTicket.status || existing?.status || (isAnon ? 'assigned' : 'new');
    const closeRequested = Boolean(srvTicket.closeRequested);
    const slaPaused = Boolean(srvTicket.slaPaused) || status === 'waiting';
    const pauseReason = typeof srvTicket.pauseReason === 'string' ? srvTicket.pauseReason : '';
    const routingNote = typeof srvTicket.routingNote === 'string' ? srvTicket.routingNote : '';
    const ratingVal = srvTicket.rating !== undefined && srvTicket.rating !== null ? Number(srvTicket.rating) : null;
    const ratingComment = typeof srvTicket.ratingComment === 'string' ? srvTicket.ratingComment : '';
    const closureRequestedAt = srvTicket.closureRequestedAt ? String(srvTicket.closureRequestedAt).slice(0, 10) : (closeRequested ? updatedIso : null);
    const lockedAt = srvTicket.closedAt
      ? String(srvTicket.closedAt).slice(0, 10)
      : (status === 'done' ? updatedIso : null);
    const primaryDept = srvTicket.primaryDept || existing?.primaryDept || 'HR';
    const supportingDepts = Array.isArray(srvTicket.supportingDepts) ? [...srvTicket.supportingDepts] : (existing?.supportingDepts || []);
    const received = srvTicket.received !== undefined ? Boolean(srvTicket.received) : (status !== 'new');
    const receivedAt = srvTicket.receivedAt ? String(srvTicket.receivedAt).slice(0, 10) : (received ? (existing?.receivedAt || createdIso) : null);
    const receivedBy = srvTicket.receivedBy || (received ? (existing?.receivedBy || srvTicket.assignee || null) : null);

    if (existing) {
      const prevStatus = existing.status;
      existing.id = srvTicket.id || existing.id;
      existing.code = srvTicket.code || existing.code;
      existing.title = srvTicket.title || existing.title;
      existing.body = srvTicket.body !== undefined ? srvTicket.body : existing.body;
      existing.anonymous = isAnon;
      existing.viewerScope = srvTicket.viewerScope || existing.viewerScope || null;
      existing.creator = isAnon ? null : (srvTicket.creator !== undefined ? srvTicket.creator : existing.creator);
      existing.ticketType = ['request', 'complaint', 'report'].includes(srvTicket.ticketType) ? srvTicket.ticketType : existing.ticketType;
      existing.serviceType = ['payroll', 'insurance', 'document', 'interdept', 'complaint', 'report'].includes(srvTicket.serviceType) ? srvTicket.serviceType : existing.serviceType;
      existing.priority = isAnon ? null : (srvTicket.priority !== undefined ? srvTicket.priority : existing.priority);
      existing.status = status;
      existing.assignee = srvTicket.assignee !== undefined ? srvTicket.assignee : existing.assignee;
      existing.primaryDept = primaryDept;
      existing.supportingDepts = supportingDepts;
      existing.routingNote = routingNote;
      existing.slaPaused = slaPaused;
      existing.pauseReason = pauseReason;
      existing.pauses = mappedPauses;
      existing.closeRequested = closeRequested;
      existing.pendingClosure = closeRequested && status !== 'done';
      existing.closureRequestedAt = closureRequestedAt;
      existing.csat = ratingVal;
      existing.rating = ratingVal;
      existing.csatComment = ratingComment;
      existing.lockedAt = lockedAt;
      existing.received = received;
      existing.receivedAt = receivedAt;
      existing.receivedBy = receivedBy;
      existing.deptReceived = primaryDept === 'HR' ? received : Boolean(existing.deptReceived);
      existing.cc = isAnon ? [] : (Array.isArray(srvTicket.cc) ? [...srvTicket.cc] : (existing.cc || []));
      if (srvTicket.linkedChatId) existing.linkedChatId = srvTicket.linkedChatId;
      if (srvTicket.source) existing.source = srvTicket.source;
      existing.messages = mappedMessages;
      existing.serverBacked = true;
      existing.history = Array.isArray(existing.history) && existing.history.length ? existing.history : [{
        date: createdIso,
        event: 'eventCreated',
        actor: isAnon ? null : (srvTicket.creator || srvTicket.assignee || null),
        note: srvTicket.linkedChatId
          ? tr(`Chuyển tiếp từ phiên Chat trực tiếp HR (${srvTicket.linkedChatId})`, `Escalated from Live HR Chat (${srvTicket.linkedChatId})`)
          : ''
      }];
      if (prevStatus !== status) {
        const evtMap = { assigned: 'eventAssigned', progress: 'eventStarted', waiting: 'eventPaused', done: 'eventClosed' };
        const evt = evtMap[status];
        if (evt && existing.history.at(-1)?.event !== evt) {
          existing.history.push({ date: updatedIso, event: evt, actor: isAnon ? null : (existing.assignee || null) });
        }
      }
      return existing;
    }

    const createdTicket = {
      id: srvTicket.id || uid('T'),
      code: srvTicket.code || ticketCode(),
      title: srvTicket.title || tr('Yêu cầu HR', 'HR Request'),
      body: srvTicket.body || '',
      ticketType: ['request', 'complaint', 'report'].includes(srvTicket.ticketType) ? srvTicket.ticketType : (isAnon ? 'report' : 'request'),
      category: isAnon ? 'complaint' : 'question',
      serviceType: ['payroll', 'insurance', 'document', 'interdept', 'complaint', 'report'].includes(srvTicket.serviceType) ? srvTicket.serviceType : (isAnon ? 'report' : 'payroll'),
      priority: isAnon ? null : (srvTicket.priority === 'high' ? 'high' : 'normal'),
      topic: srvTicket.topic || null,
      serviceMeta: srvTicket.serviceMeta || null,
      creator: isAnon ? null : (srvTicket.creator || null),
      anonymous: isAnon,
      viewerScope: srvTicket.viewerScope || null,
      anonymousRecipient: isAnon ? (srvTicket.anonymousRecipient || 'HR_MANAGER') : null,
      primaryDept,
      supportingDepts,
      routingNote,
      cc: isAnon ? [] : (Array.isArray(srvTicket.cc) ? [...srvTicket.cc] : []),
      source: srvTicket.source || 'portal',
      linkedChatId: srvTicket.linkedChatId || null,
      received,
      receivedAt,
      receivedBy,
      deptReceived: primaryDept === 'HR' ? received : false,
      deptReceivedAt: primaryDept === 'HR' && received ? receivedAt : null,
      deptReceivedBy: primaryDept === 'HR' && received ? receivedBy : null,
      created: createdIso,
      status,
      assignee: srvTicket.assignee !== undefined ? srvTicket.assignee : (isAnon ? 'ILD-003' : null),
      slaPaused,
      pauseReason,
      pauses: mappedPauses,
      csat: ratingVal,
      rating: ratingVal,
      csatComment: ratingComment,
      lockedAt,
      closeRequested,
      pendingClosure: closeRequested && status !== 'done',
      closureRequestedAt,
      autoClosed: false,
      attachments: [],
      messages: mappedMessages,
      internalNotes: [],
      serverBacked: true,
      history: [{
        date: createdIso,
        event: 'eventCreated',
        actor: isAnon ? null : (srvTicket.creator || srvTicket.assignee || null),
        note: srvTicket.linkedChatId
          ? tr(`Chuyển tiếp từ phiên Chat trực tiếp HR (${srvTicket.linkedChatId})`, `Escalated from Live HR Chat (${srvTicket.linkedChatId})`)
          : ''
      }]
    };
    db.tickets.unshift(createdTicket);
    return createdTicket;
  }

  function isUserTypingInPage() {
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    return Boolean(active && active.closest?.('#page') && ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName));
  }

  function syncTicketsFromServer(force = false) {
    const u = currentUser();
    if (!u || !hasHttpPortalOrigin()) return Promise.resolve(null);
    if (!force && ticketSyncState.apiAvailable === false) return Promise.resolve(null);
    if (ticketSyncState.loadingList) return Promise.resolve(null);

    ticketSyncState.loadingList = true;
    ticketSyncState.fetchedForUser = u.id;
    ticketSyncState.needsRefresh = false;

    return ticketApiRequest('/tickets', { method: 'GET' })
      .then(res => {
        if (state.userId !== u.id) return null;
        if (res.unavailable || !res.ok || !Array.isArray(res.data)) return null;

        const returnedIds = new Set();
        for (const st of res.data) {
          const merged = mergeServerTicketIntoDb(st);
          if (merged?.id) returnedIds.add(merged.id);
        }
        // Remove stale server-backed tickets that this user is no longer authorized to see
        if (Array.isArray(db?.tickets)) {
          db.tickets = db.tickets.filter(t => {
            if (!t) return false;
            const looksServer = t.serverBacked === true || SERVER_TICKET_ID_RE.test(String(t.id || ''));
            if (!looksServer) return true;
            if (returnedIds.has(t.id)) return true;
            if (state.route === 'ticket' && state.routeParam === t.id &&
              (t.viewerScope === 'owner' || hasTicketLookupProof(t))) return true;
            return false;
          });
        }
        persist();
        renderHeader();
        if (state.route === 'tickets' && state.ticketsWorkspaceTab !== 'hr-chat') {
          if (isTicketDeskUser(u) && $('.ticket-desk')) {
            rerenderTicketDesk();
          } else if (!isUserTypingInPage()) {
            renderPage(true);
          }
        }
        return res.data;
      })
      .finally(() => {
        ticketSyncState.loadingList = false;
      });
  }

  function ensureTicketsSynced(u = currentUser()) {
    if (!u || !hasHttpPortalOrigin()) return;
    if (Array.isArray(state.serverState?.tickets) && ticketSyncState.fetchedForUser !== u.id) {
      state.serverState.tickets.forEach(st => mergeServerTicketIntoDb(st));
    }
    if (ticketSyncState.apiAvailable === false && ticketSyncState.fetchedForUser === u.id) return;
    if ((ticketSyncState.needsRefresh || ticketSyncState.fetchedForUser !== u.id) && !ticketSyncState.loadingList) {
      syncTicketsFromServer(false);
    }
  }

  function hydrateTicketDetailFromServer(idOrCode, token = state.ticketToken) {
    const u = currentUser();
    if (!u || !idOrCode || !hasHttpPortalOrigin()) return Promise.resolve(null);
    const normToken = token ? String(token).trim().toUpperCase() : '';
    const key = `${u.id}:${idOrCode}:${normToken}`;
    if (ticketSyncState.detailLoadingKey === key) return Promise.resolve(null);
    ticketSyncState.detailLoadingKey = key;

    const requestEpoch = epoch;
    const lookupKey = state.ticketLookupCode === normToken ? state.ticketLookupKey : null;
    const request = lookupKey
      ? ticketApiRequest(`/tickets/${encodeURIComponent(idOrCode)}/lookup`, { method: 'POST', body: { lookupKey } })
      : ticketApiRequest(`/tickets/${encodeURIComponent(idOrCode)}`, { method: 'GET' });
    return request
      .then(res => {
        if (epoch !== requestEpoch || state.userId !== u.id ||
            (lookupKey && (state.ticketLookupCode !== normToken || state.ticketLookupKey !== lookupKey))) return null;
        if (res.unavailable) {
          ticketSyncState.failedDetailKey = key;
          const localExists = db?.tickets?.some(x => x.id === idOrCode || x.code === String(idOrCode).toUpperCase());
          if (!localExists && state.route === 'ticket' && state.routeParam === idOrCode) {
            toast(S.common.notFound, true);
            go('tickets');
          }
          return null;
        }
        if (!res.ok || !res.data) {
          ticketSyncState.failedDetailKey = key;
          const local = db?.tickets?.find(x => x.id === idOrCode || x.code === String(idOrCode).toUpperCase());
          if (!local && state.route === 'ticket' && state.routeParam === idOrCode) {
            toast(res.status === 403 ? (res.error || S.common.denied) : (res.error || S.common.notFound), true);
            go('tickets');
          }
          return null;
        }
        const merged = mergeServerTicketIntoDb(res.data);
        ticketSyncState.detailSyncedKey = `${u.id}:${merged?.id || idOrCode}:${normToken}`;
        ticketSyncState.failedDetailKey = null;
        persist();
        renderHeader();
        if (state.route === 'ticket' && (state.routeParam === idOrCode || state.routeParam === merged?.id) && !isUserTypingInPage()) {
          if (merged && state.routeParam !== merged.id) state.routeParam = merged.id;
          renderPage(true);
        }
        return merged;
      })
      .finally(() => {
        if (ticketSyncState.detailLoadingKey === key) ticketSyncState.detailLoadingKey = null;
      });
  }

  function hydrateTicketDetailIfStale(t) {
    const u = currentUser();
    if (!u || !t || !hasHttpPortalOrigin()) return;
    if (!isServerBackedTicket(t)) return;
    const normToken = t.anonymous && state.ticketToken ? String(state.ticketToken).trim().toUpperCase() : '';
    const key = `${u.id}:${t.id}:${normToken}`;
    if (ticketSyncState.detailSyncedKey === key || ticketSyncState.detailLoadingKey === key) return;
    hydrateTicketDetailFromServer(t.id, normToken || null);
  }

  async function patchServerTicket(t, patchBody, { onSuccess = null, successToast = '', form = null } = {}) {
    if (!t || !isServerBackedTicket(t)) return { ok: false, unavailable: true };
    if (ticketSyncState.mutatingId === t.id) return { busy: true };
    ticketSyncState.mutatingId = t.id;
    try {
      const res = await ticketApiRequest(`/tickets/${encodeURIComponent(t.id)}`, {
        method: 'PATCH',
        body: patchBody
      });
      if (res.unavailable) {
        if (form) formError(form, S.common.error);
        toast(S.common.error, true);
        return { ok: false, unavailable: true };
      }
      if (!res.ok || !res.data) {
        const msg = res.error || (res.status === 403 ? S.common.denied : S.common.error);
        if (form) formError(form, msg);
        toast(msg, true);
        if (res.status === 409) hydrateTicketDetailFromServer(t.id);
        return { ok: false, res };
      }
      const merged = mergeServerTicketIntoDb(res.data);
      const u = currentUser();
      if (u && merged) {
        const normToken = merged.anonymous && state.ticketToken ? String(state.ticketToken).trim().toUpperCase() : '';
        ticketSyncState.detailSyncedKey = `${u.id}:${merged.id}:${normToken}`;
        ticketSyncState.needsRefresh = true;
      }
      if (typeof onSuccess === 'function') onSuccess(merged, res.data);
      if (successToast) toast(successToast);
      return { ok: true, ticket: merged, data: res.data };
    } finally {
      if (ticketSyncState.mutatingId === t.id) ticketSyncState.mutatingId = null;
    }
  }

  function openLinkedTicketByCode(code) {
    const normalized = String(code || '').trim().toUpperCase();
    if (!/^HR-\d{4}$/.test(normalized)) {
      toast(S.tickets.invalidCode, true);
      return Promise.resolve(false);
    }
    const local = db?.tickets?.find(t => t.code === normalized);
    if (typeof isPortalStaticDemo === 'function' && isPortalStaticDemo() && local && !isServerBackedTicket(local)) {
      if (local && canReadTicket(local, currentUser(), normalized)) {
        openTicket(local.id);
        return Promise.resolve(true);
      }
      toast(S.tickets.invalidCode, true);
      return Promise.resolve(false);
    }
    return ticketApiRequest(`/tickets/${encodeURIComponent(normalized)}`, { method: 'GET' })
      .then(res => {
        if (res.unavailable) {
          if (typeof isPortalStaticDemo === 'function' && isPortalStaticDemo() && local && canReadTicket(local, currentUser(), normalized)) {
            openTicket(local.id, local.anonymous ? normalized : null);
            return true;
          }
          toast(S.tickets.invalidCode, true);
          return false;
        }
        if (!res.ok || !res.data) {
          if (res.status === 403 && currentUser()) {
            state.lookupPrefillCode = normalized;
            go('ticket-lookup');
            toast(tr('Nhập khóa tra cứu bảo mật để mở phiếu.', 'Enter the private lookup key to open this ticket.'));
            return false;
          }
          if (res.status === 404 && typeof isPortalStaticDemo === 'function' && isPortalStaticDemo() && local && !isServerBackedTicket(local) && canReadTicket(local, currentUser(), normalized)) {
            openTicket(local.id, local.anonymous ? normalized : null);
            return true;
          }
          toast(res.error || S.tickets.invalidCode, true);
          return false;
        }
        const merged = mergeServerTicketIntoDb(res.data);
        if (!merged) {
          toast(S.tickets.invalidCode, true);
          return false;
        }
        persist();
        openTicket(merged.id);
        return true;
      });
  }

  function openLookup(code = null) {
    state.lookupPrefillCode = code ? String(code).trim().toUpperCase() : null;
    go('ticket-lookup');
  }

  function lookupTicket(code, form = null) {
    const normalized = String(code).trim().toUpperCase();
    if (!/^HR-\d{4}$/.test(normalized)) {
      if (form) formError(form, S.tickets.invalidCode); else toast(S.tickets.invalidCode, true);
      return false;
    }
    const local = db?.tickets.find(t => t.code === normalized) || null;
    if (typeof isPortalStaticDemo === 'function' && isPortalStaticDemo() && local && !isServerBackedTicket(local)) {
      if (canReadTicket(local, currentUser(), normalized)) {
        openTicket(local.id, normalized);
        return true;
      }
      if (form) formError(form, S.tickets.invalidCode); else toast(S.tickets.invalidCode, true);
      return false;
    }
    if (hasHttpPortalOrigin() && ticketSyncState.apiAvailable !== false) {
      const lookupKey = String(form?.querySelector('#lookup-key')?.value || '').trim();
      const requestEpoch = epoch;
      const requestUserId = state.userId;
      const requestRoute = state.route;
      const request = lookupKey
        ? ticketApiRequest(`/tickets/${encodeURIComponent(normalized)}/lookup`, { method: 'POST', body: { lookupKey } })
        : ticketApiRequest(`/tickets/${encodeURIComponent(normalized)}`, { method: 'GET' });
      return request
        .then(res => {
          if (requestEpoch !== epoch || state.userId !== requestUserId || state.route !== requestRoute || (form && !form.isConnected)) return false;
          if (!res.ok || !res.data) {
            const message = res.error || S.tickets.invalidCode;
            if (form) formError(form, message); else toast(message, true);
            return false;
          }
          const merged = mergeServerTicketIntoDb(res.data);
          if (!merged) {
            if (form) formError(form, S.tickets.invalidCode); else toast(S.tickets.invalidCode, true);
            return false;
          }
          state.ticketToken = lookupKey ? normalized : null;
          state.ticketLookupKey = lookupKey || null;
          state.ticketLookupCode = lookupKey ? normalized : null;
          state.ticketDetailTab = 'public';
          openTicket(merged.id, normalized);
          return true;
        });
    }
    if (typeof isPortalStaticDemo === 'function' && isPortalStaticDemo() && local && canReadTicket(local, currentUser(), normalized)) {
      openTicket(local.id, normalized);
      return true;
    }
    if (form) formError(form, S.tickets.invalidCode); else toast(S.tickets.invalidCode, true);
    return false;
  }

  function ticketMessageMarkup(m, t) {
    const own = (m.sender === state.userId) || (m.sender === null && isTicketSender(t));
    return `<div class="message ${own ? 'own' : ''}"><div class="message-head"><strong>${esc(m.sender ? personName(m.sender) : S.tickets.anonymousSender)}</strong><span class="muted">${dateLabel(m.date)}</span></div><p>${esc(tx(m.text))}</p></div>`;
  }

  function openTicket(id, token = null) {
    if (token) state.ticketToken = token;
    ticketSyncState.detailSyncedKey = null;
    go('ticket', id);
  }

  function refreshTicket(t, message = '') {
    const token = state.ticketToken;
    const syncedKey = ticketSyncState.detailSyncedKey;
    persist();
    renderSidebar();
    if (!updateTicketDesk(t)) {
      if (state.route === 'ticket' && state.routeParam === t.id) {
        if (token) state.ticketToken = token;
        renderPage(true);
      } else {
        openTicket(t.id, token);
      }
      ticketSyncState.detailSyncedKey = syncedKey;
    }
    if (message) toast(message);
  }

  function transitionTicket(id, status) {
    const t = db.tickets.find(x => x.id === id), u = currentUser();
    const transitions = { new: ['progress', 'assigned'], assigned: ['progress', 'waiting', 'done'], progress: ['waiting', 'done'], waiting: ['progress', 'done'] };
    if (!canMutateTicket(t, u, 'status') || !transitions[t.status]?.includes(status) || t.pendingClosure) return toast(S.common.denied, true);
    const prevStatus = t.status;
    if (isServerBackedTicket(t)) {
      const body = { status };
      if (status === 'waiting') body.slaPaused = true;
      else if (prevStatus === 'waiting') { body.slaPaused = false; body.pauseReason = ''; }
      patchServerTicket(t, body, {
        onSuccess: merged => {
          const event = status === 'waiting' ? 'eventPaused' : (prevStatus === 'waiting' ? 'eventResumed' : (status === 'done' ? 'eventClosed' : 'eventStarted'));
          if (merged && merged.history?.at(-1)?.event !== event) {
            merged.history = merged.history || [];
            merged.history.push({ date: ENV.businessDate, event, actor: u.id });
          }
          refreshTicket(merged || t, S.tickets.changed);
        }
      }).then(res => {
        if (res?.localFallback) {
          let event = 'eventStarted';
          if (status === 'waiting') { t.pauses.push({ from: ENV.businessDate, to: null }); event = 'eventPaused'; }
          else if (prevStatus === 'waiting') { t.pauses.filter(p => !p.to).forEach(p => { p.to = ENV.businessDate; }); event = 'eventResumed'; }
          t.status = status;
          t.history.push({ date: ENV.businessDate, event, actor: u.id });
          refreshTicket(t, S.tickets.changed);
        }
      });
      return;
    }
    let event = 'eventStarted';
    if (status === 'waiting') { t.pauses.push({ from: ENV.businessDate, to: null }); event = 'eventPaused'; }
    else if (prevStatus === 'waiting') { t.pauses.filter(p => !p.to).forEach(p => { p.to = ENV.businessDate; }); event = 'eventResumed'; }
    t.status = status;
    t.history.push({ date: ENV.businessDate, event, actor: u.id });
    refreshTicket(t, S.tickets.changed);
  }

  function assignTicket(id) {
    const t = db.tickets.find(x => x.id === id), assignee = $('#assign-person')?.value;
    if (!canMutateTicket(t, currentUser(), 'assign') || !canAssignTicket(t, assignee)) return toast(S.common.denied, true);
    if (isServerBackedTicket(t)) {
      const body = { assignee };
      if (t.status === 'new') body.status = 'assigned';
      patchServerTicket(t, body, {
        onSuccess: merged => {
          merged.history = merged.history || [];
          merged.history.push({ date: ENV.businessDate, event: 'eventAssigned', actor: state.userId });
          refreshTicket(merged, S.tickets.reassigned);
        }
      }).then(res => {
        if (res?.localFallback) {
          t.assignee = assignee;
          if (t.status === 'new') t.status = 'assigned';
          t.history.push({ date: ENV.businessDate, event: 'eventAssigned', actor: state.userId });
          refreshTicket(t, S.tickets.reassigned);
        }
      });
      return;
    }
    t.assignee = assignee;
    if (t.status === 'new') t.status = 'assigned';
    t.history.push({ date: ENV.businessDate, event: 'eventAssigned', actor: state.userId });
    refreshTicket(t, S.tickets.reassigned);
  }

  function updateTicketPriority(id, priority) {
    const t = db?.tickets.find(x => x.id === id);
    const u = currentUser();
    if (!t || (t.ticketType || 'request') !== 'request' || !canMutateTicket(t, u, 'priority') || !['normal', 'high'].includes(priority)) return toast(S.common.denied, true);
    if (t.priority === priority) return;
    if (isServerBackedTicket(t)) {
      patchServerTicket(t, { priority }, {
        onSuccess: merged => {
          merged.history = merged.history || [];
          merged.history.push({ date: ENV.businessDate, event: 'eventPriority', actor: u.id, note: `Cập nhật mức ưu tiên: ${S.tickets.priorities[priority]}` });
          refreshTicket(merged, S.tickets.priorityChanged);
        }
      }).then(res => {
        if (res?.localFallback) {
          t.priority = priority;
          t.history = t.history || [];
          t.history.push({ date: ENV.businessDate, event: 'eventPriority', actor: u.id, note: `Cập nhật mức ưu tiên: ${S.tickets.priorities[priority]}` });
          refreshTicket(t, S.tickets.priorityChanged);
        }
      });
      return;
    }
    t.priority = priority;
    t.history = t.history || [];
    t.history.push({ date: ENV.businessDate, event: 'eventPriority', actor: u.id, note: `Cập nhật mức ưu tiên: ${S.tickets.priorities[priority]}` });
    refreshTicket(t, S.tickets.priorityChanged);
  }

  function submitInternalNote(form) {
    const t = db?.tickets.find(x => x.id === form.dataset.id);
    const u = currentUser();
    const text = String(new FormData(form).get('note') || '').trim();
    if (!canAddInternalNote(t, u)) return toast(S.common.denied, true);
    if (!validText(text, 1, 4000)) return formError(form, S.common.required);
    t.internalNotes = t.internalNotes || [];
    t.internalNotes.push({ id: uid('IN'), author: u.id, text, date: ENV.businessDate });
    state.ticketDetailTab = 'internal';
    persist();
    renderPage(true);
    toast(S.tickets.internalNoteAdded);
  }

  function submitReply(form) {
    const t = db.tickets.find(x => x.id === form.dataset.id), u = currentUser(), text = String(new FormData(form).get('message') || '').trim();
    if (!canMutateTicket(t, u, 'reply', state.ticketToken)) return toast(S.common.denied, true);
    if (!validText(text, 1, 4000)) return formError(form, S.common.required);
    const sender = isTicketSender(t, u, state.ticketToken);
    if (isServerBackedTicket(t)) {
      const requestEpoch = epoch;
      const lookupKey = t.anonymous && t.viewerScope === 'lookup' ? state.ticketLookupKey : undefined;
      const payload = lookupKey ? { text, lookupKey } : { text };
      ticketApiRequest(`/tickets/${encodeURIComponent(t.id)}/reply`, { method: 'POST', body: payload })
        .then(res => {
          if (epoch !== requestEpoch || !form.isConnected) return;
          if (res.unavailable) {
            formError(form, S.common.error);
            toast(S.common.error, true);
            return;
          }
          if (!res.ok || !res.data) {
            const msg = res.error || (res.status === 403 ? S.common.denied : S.common.error);
            formError(form, msg);
            toast(msg, true);
            return;
          }
          const createdMsg = {
            id: res.data.id || uid('M'),
            sender: res.data.senderId !== undefined ? res.data.senderId : (t.anonymous && sender ? null : u.id),
            text: res.data.text || text,
            date: String(res.data.createdAt || ENV.businessDate).slice(0, 10)
          };
          t.messages = t.messages || [];
          if (!t.messages.some(m => m.id === createdMsg.id)) t.messages.push(createdMsg);
          ticketSyncState.needsRefresh = true;
          notify(sender ? t.assignee : t.creator, fmt(S.notifications.reply, { code: t.code }), 'tickets', t.id, 'ticket');
          refreshTicket(t, S.tickets.replied);
          playSound();
        });
      return;
    }
    t.messages.push({ id: uid('M'), sender: t.anonymous && sender ? null : u.id, text, date: ENV.businessDate });
    notify(sender ? t.assignee : t.creator, fmt(S.notifications.reply, { code: t.code }), 'tickets', t.id, 'ticket');
    refreshTicket(t, S.tickets.replied);
    playSound();
  }

  function requestClose(id) {
    const t = db.tickets.find(x => x.id === id);
    if (!canMutateTicket(t, currentUser(), 'close') || t.pendingClosure) return toast(S.common.denied, true);
    if (isServerBackedTicket(t)) {
      const body = { closeRequested: true, requestClose: true };
      if (t.status !== 'progress') {
        body.status = 'progress';
        if (t.status === 'waiting' || t.slaPaused) {
          body.slaPaused = false;
          body.pauseReason = '';
        }
      }
      patchServerTicket(t, body, {
        onSuccess: merged => {
          merged.history = merged.history || [];
          merged.history.push({ date: ENV.businessDate, event: 'eventClosure', actor: state.userId });
          const cw = ticketClosureWindow(merged);
          notify(merged.creator, fmt(S.notifications.closure, { code: merged.code }) + (cw ? ` (${tr('Hạn', 'Due')}: ${dateLabel(cw.deadline)})` : ''), 'tickets', merged.id, 'closure');
          refreshTicket(merged, S.tickets.closureRequested);
        }
      }).then(res => {
        if (res?.localFallback) {
          if (t.status === 'waiting') t.pauses.filter(p => !p.to).forEach(p => { p.to = ENV.businessDate; });
          t.status = 'progress';
          t.pendingClosure = true;
          t.closureRequestedAt = ENV.businessDate;
          t.autoClosed = false;
          const cw = ticketClosureWindow(t);
          t.history.push({ date: ENV.businessDate, event: 'eventClosure', actor: state.userId });
          notify(t.creator, fmt(S.notifications.closure, { code: t.code }) + (cw ? ` (${tr('Hạn', 'Due')}: ${dateLabel(cw.deadline)})` : ''), 'tickets', t.id, 'closure');
          refreshTicket(t, S.tickets.closureRequested);
        }
      });
      return;
    }
    if (t.status === 'waiting') t.pauses.filter(p => !p.to).forEach(p => { p.to = ENV.businessDate; });
    t.status = 'progress';
    t.pendingClosure = true;
    t.closureRequestedAt = ENV.businessDate;
    t.autoClosed = false;
    const cw = ticketClosureWindow(t);
    t.history.push({ date: ENV.businessDate, event: 'eventClosure', actor: state.userId });
    notify(t.creator, fmt(S.notifications.closure, { code: t.code }) + (cw ? ` (${tr('Hạn', 'Due')}: ${dateLabel(cw.deadline)})` : ''), 'tickets', t.id, 'closure');
    refreshTicket(t, S.tickets.closureRequested);
  }

  function completeWithRating(t, u, rating, token = null, comment = '') {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !canMutateTicket(t, u, 'rate', token)) return false;
    t.csat = rating;
    t.rating = rating;
    t.csatComment = String(comment || '').trim().slice(0, 500);
    t.status = 'done';
    t.pendingClosure = false;
    t.closeRequested = false;
    t.autoClosed = false;
    t.lockedAt = ENV.businessDate;
    t.pauses.filter(p => !p.to).forEach(p => { p.to = ENV.businessDate; });
    t.history.push({ date: ENV.businessDate, event: 'eventClosed', actor: t.anonymous ? null : u.id });
    return true;
  }

  function submitRating(form) {
    const fd = new FormData(form), t = db.tickets.find(x => x.id === form.dataset.id), rating = Number(fd.get('rating')), comment = String(fd.get('comment') || '').trim();
    const u = currentUser();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return formError(form, S.tickets.selectStar);
    if (isServerBackedTicket(t)) {
      const sender = isTicketSender(t, u, state.ticketToken);
      const canRateOwner = sender && !(t.anonymous && confidential(u)) && !(hrStaff(u) && t.creator !== u.id);
      if (!canRateOwner) {
        formError(form, S.common.denied);
        toast(S.common.denied, true);
        return;
      }
      patchServerTicket(t, { rating, ratingComment: comment }, {
        form,
        onSuccess: merged => {
          if (merged.status === 'done' && merged.history?.at(-1)?.event !== 'eventClosed') {
            merged.history = merged.history || [];
            merged.history.push({ date: ENV.businessDate, event: 'eventClosed', actor: merged.anonymous ? null : u.id });
          }
          refreshTicket(merged, S.tickets.rated);
          playSound('ting');
        }
      }).then(res => {
        if (res?.localFallback) {
          if (!completeWithRating(t, u, rating, state.ticketToken, comment)) return formError(form, S.tickets.selectStar);
          refreshTicket(t, S.tickets.rated);
          playSound('ting');
        }
      });
      return;
    }
    if (!completeWithRating(t, u, rating, state.ticketToken, comment)) return formError(form, S.tickets.selectStar);
    refreshTicket(t, S.tickets.rated);
    playSound('ting');
  }

  // === DELEGATED SERVER-SYNC INTERCEPTORS FOR SERVER-BACKED TICKET ACTIONS ===
  if (typeof window !== 'undefined' && !window.__ticketSyncWatchersInstalled) {
    window.__ticketSyncWatchersInstalled = true;
    window.addEventListener('hashchange', () => {
      const h = String(location.hash || '');
      if (h.startsWith('#tickets') || h.startsWith('#ticket/')) {
        ticketSyncState.needsRefresh = true;
        ticketSyncState.detailSyncedKey = null;
        ticketSyncState.failedDetailKey = null;
      } else if (h.startsWith('#ticket-new') && ticketSyncState.apiAvailable === null && !state?.serverState) {
        ensureTicketsSynced();
      }
    });
  }

  document.addEventListener('click', event => {
    const control = event.target.closest?.('[data-action]');
    if (!control || control.disabled) return;
    const action = control.dataset.action;
    if (action === 'copy-ticket-lookup-key') {
      if (state.ticketLookupKey && navigator.clipboard?.writeText) navigator.clipboard.writeText(state.ticketLookupKey).then(() => toast(S.common.copied)).catch(() => toast(S.common.error, true));
      else toast(S.common.error, true);
      return;
    }
    if (action === 'ticket-lookup-renew') {
      const lookupForm = control.closest('#lookup-form');
      const code = String(lookupForm?.querySelector('#lookup-code')?.value || '').trim().toUpperCase();
      const targetId = lookupForm ? code : control.dataset.id;
      if (!targetId || (lookupForm && !/^HR-\d{4}$/.test(targetId))) return toast(S.tickets.invalidCode, true);
      const detailTicket = lookupForm ? null : db?.tickets.find(ticket => ticket.id === targetId);
      const proofCode = lookupForm ? code : detailTicket?.code;
      const requestEpoch = epoch;
      const requestUserId = state.userId;
      const requestRoute = state.route;
      const requestRouteParam = state.routeParam;
      control.disabled = true;
      ticketApiRequest(`/tickets/${encodeURIComponent(targetId)}/lookup-key`, { method: 'POST', body: {} }).then(res => {
        if (requestEpoch !== epoch || state.userId !== requestUserId || state.route !== requestRoute || state.routeParam !== requestRouteParam || !control.isConnected) return;
        if (!res.ok || !res.data?.lookupKey || !proofCode) return toast(res.error || S.common.error, true);
        state.ticketLookupKey = res.data.lookupKey;
        state.ticketLookupCode = proofCode;
        state.ticketLookupNoticeId = targetId;
        if (lookupForm) {
          const result = document.createElement('div');
          result.id = 'ticket-lookup-receipt';
          result.className = 'notice success stack-sm mt12';
          result.setAttribute('role', 'status');
          result.innerHTML = `<strong>${esc(tr('Mã tra cứu mới', 'New lookup key'))}</strong><input id="ticket-lookup-key-value" class="num" type="text" value="${esc(state.ticketLookupKey)}" aria-label="${esc(tr('Mã tra cứu bảo mật', 'Private lookup key'))}" readonly autocomplete="off"><button type="button" class="btn ghost" data-action="copy-ticket-lookup-key">${icon('copy','sm')}${esc(S.common.copy)}</button>`;
          lookupForm.after(result);
          lookupForm.querySelector('#lookup-key').value = state.ticketLookupKey;
          lookupTicket(targetId, lookupForm);
          return;
        }
        toast(tr('Đã cấp mã tra cứu mới. Mã cũ không còn hiệu lực.', 'A new lookup key was issued. The previous key is no longer valid.'));
        renderPage(true);
      }).catch(() => {
        if (requestEpoch === epoch && state.userId === requestUserId && control.isConnected) toast(S.common.error, true);
      }).finally(() => {
        if (control.isConnected) control.disabled = false;
      });
      return;
    }
    if (!['complete-triage', 'receive-ticket', 'pause-sla', 'resume-sla', 'claim-ticket', 'dept-receive-ticket'].includes(action)) return;
    const id = control.dataset.id;
    const t = db?.tickets?.find(x => x.id === id);
    if (!t || !isServerBackedTicket(t)) return;
    const u = currentUser();
    if (!u) return;

    if (action === 'dept-receive-ticket' && !hrStaff(u)) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    if (action === 'complete-triage') {
      if (!canProcessTicket(t, u)) return toast(S.common.denied, true);
      const chosenAssignee = $('#triage-assignee')?.value || u.id;
      const chosenDept = t.anonymous ? 'HR' : ($('#triage-primary-dept')?.value || t.primaryDept || 'HR');
      if (!canAssignTicket(t, chosenAssignee)) return toast(S.common.denied, true);
      const targetStatus = chosenDept === 'HR' ? 'progress' : 'assigned';
      const body = { assignee: chosenAssignee, primaryDept: chosenDept, received: true };
      if (targetStatus !== t.status) body.status = targetStatus;
      patchServerTicket(t, body, {
        onSuccess: merged => {
          merged.deptReceived = chosenDept === 'HR';
          merged.history = merged.history || [];
          merged.history.push({
            date: ENV.businessDate,
            event: 'eventReceived',
            actor: u.id,
            note: tr(`${u.name} tiếp nhận & phân loại: Chủ trì [${S.tickets.depts[chosenDept] || chosenDept}], Phụ trách [${personName(chosenAssignee)}]`, `${tx(u.name)} triaged & assigned: Lead [${S.tickets.depts[chosenDept] || chosenDept}], Assignee [${tx(personName(chosenAssignee))}]`)
          });
          if (merged.creator) notify(merged.creator, tr(`Phiếu ${merged.code} đã được tiếp nhận và phân loại xử lý.`, `Case ${merged.code} has been acknowledged and assigned.`), 'tickets', merged.id, 'ticket');
          persist();
          renderHeader();
          toast(tr(`Đã tiếp nhận & phân loại phiếu ${merged.code}`, `Acknowledged & triaged case ${merged.code}`));
          if (!updateTicketDesk(merged)) go('ticket', merged.id);
        }
      });
      return;
    }

    if (action === 'receive-ticket') {
      if (!canProcessTicket(t, u)) return toast(S.common.denied, true);
      const body = { received: true };
      if (t.status === 'new') {
        body.status = 'assigned';
        body.assignee = t.assignee || u.id;
      }
      patchServerTicket(t, body, {
        onSuccess: merged => {
          merged.history = merged.history || [];
          merged.history.push({ date: ENV.businessDate, event: 'eventReceived', actor: u.id, note: tr(`Đơn vị tiếp nhận bởi ${u.name}`, `Unit intake recorded by ${tx(u.name)}`) });
          persist();
          toast(tr('Đã tiếp nhận xử lý phiếu.', 'Case acknowledged.'));
          go('ticket', merged.id);
        }
      });
      return;
    }

    if (action === 'pause-sla') {
      if (!canProcessTicket(t, u)) return toast(S.common.denied, true);
      const reason = tr('Chờ kỹ sư bổ sung thông tin', 'Awaiting additional details from engineer');
      const body = { slaPaused: true, pauseReason: reason };
      if (t.status !== 'waiting' && ['assigned', 'progress'].includes(t.status)) body.status = 'waiting';
      patchServerTicket(t, body, {
        onSuccess: merged => {
          merged.history = merged.history || [];
          merged.history.push({ date: ENV.businessDate, event: 'eventWaiting', actor: u.id, note: tr('Tạm dừng SLA chờ kỹ sư bổ sung thông tin', 'SLA paused awaiting engineer details') });
          persist();
          toast(tr('Đã tạm dừng SLA.', 'SLA paused.'));
          if (!updateTicketDesk(merged)) go('ticket', merged.id);
        }
      });
      return;
    }

    if (action === 'resume-sla') {
      if (!canProcessTicket(t, u)) return toast(S.common.denied, true);
      const body = { slaPaused: false, pauseReason: '' };
      if (t.status === 'waiting') body.status = 'progress';
      patchServerTicket(t, body, {
        onSuccess: merged => {
          merged.history = merged.history || [];
          merged.history.push({ date: ENV.businessDate, event: 'eventProgress', actor: u.id, note: tr('Tiếp tục xử lý sau khi nhận đủ thông tin, kích hoạt lại đồng hồ SLA', 'Resumed processing after receiving info; SLA clock restarted') });
          persist();
          toast(tr('Đã kích hoạt lại đồng hồ SLA.', 'SLA clock resumed.'));
          if (!updateTicketDesk(merged)) go('ticket', merged.id);
        }
      });
      return;
    }

    if (action === 'claim-ticket') {
      if (!canAssignTicket(t, u.id)) return toast(S.common.denied, true);
      const body = { assignee: u.id };
      if (t.status === 'new') body.status = 'assigned';
      patchServerTicket(t, body, {
        onSuccess: merged => {
          merged.history = merged.history || [];
          merged.history.push({ date: ENV.businessDate, event: 'eventAssigned', actor: u.id, note: `${u.name} tự nhận thụ lý phiếu.` });
          persist();
          renderPage(true);
          toast(tr(`Đã nhận xử lý phiếu ${merged.code}`, `Claimed ticket ${merged.code}`));
        }
      });
      return;
    }

    if (action === 'dept-receive-ticket') {
      if (!canDeptReceiveTicket(t, u)) return toast(S.common.denied, true);
      const body = { received: true };
      if (['new', 'assigned'].includes(t.status)) body.status = 'progress';
      patchServerTicket(t, body, {
        onSuccess: merged => {
          merged.deptReceived = true;
          merged.deptReceivedAt = ENV.businessDate;
          merged.deptReceivedBy = u.id;
          merged.history = merged.history || [];
          merged.history.push({
            date: ENV.businessDate,
            event: 'eventDeptReceived',
            actor: u.id,
            note: tr(`${S.tickets.depts[merged.primaryDept] || merged.primaryDept} tiếp nhận xử lý (${u.name})`, `${S.tickets.depts[merged.primaryDept] || merged.primaryDept} acknowledged case (${tx(u.name)})`)
          });
          persist();
          toast(S.tickets.deptReceivedToast);
          renderPage(true);
        }
      });
    }
  });

  document.addEventListener('submit', event => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || form.id !== 'assign-dept-form') return;
    const ticketId = form.dataset.id;
    const t = db?.tickets?.find(x => x.id === ticketId);
    if (!t || !isServerBackedTicket(t)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const u = currentUser();
    if (!canProcessTicket(t, u)) return toast(S.common.denied, true);
    const fd = new FormData(form);
    const primaryDept = String(fd.get('primaryDept') || 'HR');
    const supportingDepts = fd.getAll('supportingDepts').map(String).filter(d => d !== primaryDept);
    const note = String(fd.get('deptNote') || '').trim();
    const prevPrimary = t.primaryDept || 'HR';
    const body = { primaryDept, supportingDepts };
    if (note) body.routingNote = note;
    if (t.status === 'new') body.status = 'assigned';
    patchServerTicket(t, body, {
      form,
      onSuccess: merged => {
        if (primaryDept === 'HR') {
          merged.deptReceived = !!merged.received;
          merged.deptReceivedAt = merged.received ? merged.receivedAt : null;
          merged.deptReceivedBy = merged.received ? merged.receivedBy : null;
        } else if (prevPrimary !== primaryDept) {
          merged.deptReceived = false;
          merged.deptReceivedAt = null;
          merged.deptReceivedBy = null;
        }
        merged.history = merged.history || [];
        merged.history.push({
          date: ENV.businessDate,
          event: 'eventDeptAssigned',
          actor: u.id,
          note: `Điều phối: Chủ trì [${S.tickets.depts[primaryDept] || primaryDept}], Phối hợp [${supportingDepts.map(d => S.tickets.depts[d] || d).join(', ') || 'Không'}]`
        });
        if (note) {
          merged.internalNotes = merged.internalNotes || [];
          merged.internalNotes.push({
            id: uid('IN'),
            author: u.id,
            text: `[Điều phối: ${S.tickets.depts[primaryDept] || primaryDept}] ${note}`,
            date: ENV.businessDate
          });
        }
        state.deptCoordOpen = false;
        persist();
        toast(S.tickets.deptCoordSaved);
        renderPage(true);
      }
    });
  });

  function downloadTicketAttachment(id, index) {
    const t = db.tickets.find(x => x.id === id);
    if (!canReadTicket(t, currentUser(), state.ticketToken)) return toast(S.common.denied, true);
    const f = t.attachments[Number(index)];
    if (!f || !allowedFileType(f.type) || !f.data?.startsWith('data:')) return toast(S.common.unavailable, true);
    downloadDataFile(f);
  }
  function downloadDataFile(f) {
    try {
      const raw = atob(f.data.split(',')[1]), bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
      downloadBlob(new Blob([bytes], { type: f.type }), f.name);
    } catch {
      toast(S.common.fileError, true);
    }
  }
  function exportAllTickets() {
    const u = currentUser();
    if (!u || !hrStaff(u)) return toast(S.common.denied, true);
    const list = sortTickets(visibleTickets(u, db), state.ticketSort || 'sla', u);
    const showPrio = canViewPriority(u);
    const rows = [
      [S.tickets.code, S.tickets.title, S.tickets.ticketType, S.tickets.serviceType, tr('Đơn vị chủ trì', 'Lead Dept'), tr('Phối hợp', 'Supporting'), ...(showPrio ? [S.tickets.priority] : []), S.tickets.creator, S.tickets.handler, S.common.status, S.tickets.secure, S.tickets.sla, S.tickets.created, S.tickets.csatLabel]
    ];
    list.forEach(t => {
      const sla = ticketSla(t);
      const prio = (t.ticketType || 'request') === 'request' ? (S.tickets.priorities[t.priority || 'normal'] || tr('Thường', 'Normal')) : tr('Không áp dụng', 'N/A');
      const sup = (t.supportingDepts || []).map(d => S.tickets.depts[d] || d).join('; ');
      rows.push([
        t.code,
        tx(t.title),
        S.tickets.ticketTypes[t.ticketType || 'request'] || '',
        serviceTypeLabel(t),
        S.tickets.depts[t.primaryDept || 'HR'] || t.primaryDept || 'HR',
        sup,
        ...(showPrio ? [prio] : []),
        t.anonymous ? S.common.anonymous : personName(t.creator),
        personName(t.assignee),
        S.tickets.states[t.status] || t.status,
        t.anonymous ? S.common.yes : S.common.no,
        t.status === 'done' ? S.tickets.completed : (sla.overdue ? tr(`Quá ${Math.abs(sla.remaining)} ngày`, `${Math.abs(sla.remaining)}d overdue`) : tr(`Còn ${sla.remaining} ngày`, `${sla.remaining}d left`)),
        t.created || '',
        t.csat || (t.autoClosed ? S.tickets.closureAutoBadge : '')
      ]);
    });
    downloadCsvRows(S.tickets.allCsvFile, rows);
    toast(S.tickets.allExported);
  }
