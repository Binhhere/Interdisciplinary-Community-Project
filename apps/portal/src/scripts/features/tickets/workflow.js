  function openLookup() { go('ticket-lookup'); }
  function lookupTicket(code,form=null) {const normalized=String(code).trim().toUpperCase();const t=/^HR-\d{4}$/.test(normalized)?db?.tickets.find(t=>t.code===normalized):null;if(!t||!canReadTicket(t,currentUser(),normalized)){if(form)formError(form,S.tickets.invalidCode);else toast(S.tickets.invalidCode,true);return false;}openTicket(t.id,normalized);return true;}
  function ticketMessageMarkup(m,t) {const own=(m.sender===state.userId)||(m.sender===null&&isTicketSender(t));return `<div class="message ${own?'own':''}"><div class="message-head"><strong>${esc(m.sender?personName(m.sender):S.tickets.anonymousSender)}</strong><span class="muted">${dateLabel(m.date)}</span></div><p>${esc(tx(m.text))}</p></div>`;}
  function openTicket(id,token=null) { if(token) state.ticketToken=token; go("ticket", id); }
  function refreshTicket(t,message='') {const token=state.ticketToken;persist();renderSidebar();if(!updateTicketDesk(t)){renderPage(true);openTicket(t.id,token);}if(message)toast(message);}
  function transitionTicket(id,status) {const t=db.tickets.find(t=>t.id===id),u=currentUser();const transitions={new:['progress','assigned'],assigned:['progress'],progress:['waiting'],waiting:['progress']};if(!canMutateTicket(t,u,'status')||!transitions[t.status]?.includes(status)||t.pendingClosure)return toast(S.common.denied,true);let event='eventStarted';if(status==='waiting'){t.pauses.push({from:ENV.businessDate,to:null});event='eventPaused';}else if(t.status==='waiting'){t.pauses.filter(p=>!p.to).forEach(p=>p.to=ENV.businessDate);event='eventResumed';}t.status=status;t.history.push({date:ENV.businessDate,event,actor:u.id});refreshTicket(t,S.tickets.changed);}
  function assignTicket(id) {const t=db.tickets.find(t=>t.id===id),assignee=$('#assign-person')?.value;if(!canMutateTicket(t,currentUser(),'assign')||!canAssignTicket(t,assignee))return toast(S.common.denied,true);t.assignee=assignee;if(t.status==='new')t.status='assigned';t.history.push({date:ENV.businessDate,event:'eventAssigned',actor:state.userId});refreshTicket(t,S.tickets.reassigned);}
  function updateTicketPriority(id, priority) {
    const t = db?.tickets.find(x => x.id === id);
    const u = currentUser();
    if (!t || (t.ticketType || 'request') !== 'request' || !canMutateTicket(t, u, 'priority') || !['normal', 'high'].includes(priority)) return toast(S.common.denied, true);
    if (t.priority === priority) return;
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
  function submitReply(form) {const t=db.tickets.find(t=>t.id===form.dataset.id),u=currentUser(),text=String(new FormData(form).get('message')||'').trim();if(!canMutateTicket(t,u,'reply',state.ticketToken))return toast(S.common.denied,true);if(!validText(text,1,4000))return formError(form,S.common.required);const sender=isTicketSender(t,u,state.ticketToken);t.messages.push({id:uid('M'),sender:t.anonymous&&sender?null:u.id,text,date:ENV.businessDate});notify(sender?t.assignee:t.creator,fmt(S.notifications.reply,{code:t.code}),'tickets',t.id,'ticket');refreshTicket(t,S.tickets.replied);playSound();}
  function requestClose(id) {const t=db.tickets.find(t=>t.id===id);if(!canMutateTicket(t,currentUser(),'close')||t.pendingClosure)return toast(S.common.denied,true);if(t.status==='waiting')t.pauses.filter(p=>!p.to).forEach(p=>p.to=ENV.businessDate);t.status='progress';t.pendingClosure=true;t.closureRequestedAt=ENV.businessDate;t.autoClosed=false;const cw=ticketClosureWindow(t);t.history.push({date:ENV.businessDate,event:'eventClosure',actor:state.userId});notify(t.creator,fmt(S.notifications.closure,{code:t.code})+(cw?` (${tr('Hạn', 'Due')}: ${dateLabel(cw.deadline)})`:''),'tickets',t.id,'closure');refreshTicket(t,S.tickets.closureRequested);}
  function completeWithRating(t,u,rating,token=null,comment='') {if(!Number.isInteger(rating)||rating<1||rating>5||!canMutateTicket(t,u,'rate',token))return false;t.csat=rating;t.csatComment=String(comment||'').trim().slice(0,500);t.status='done';t.pendingClosure=false;t.autoClosed=false;t.lockedAt=ENV.businessDate;t.pauses.filter(p=>!p.to).forEach(p=>p.to=ENV.businessDate);t.history.push({date:ENV.businessDate,event:'eventClosed',actor:t.anonymous?null:u.id});return true;}
  function submitRating(form) {const fd=new FormData(form),t=db.tickets.find(t=>t.id===form.dataset.id),rating=Number(fd.get('rating')),comment=String(fd.get('comment')||'').trim();if(!completeWithRating(t,currentUser(),rating,state.ticketToken,comment))return formError(form,S.tickets.selectStar);refreshTicket(t,S.tickets.rated);playSound('ting');}
  function downloadTicketAttachment(id,index) {const t=db.tickets.find(t=>t.id===id);if(!canReadTicket(t,currentUser(),state.ticketToken))return toast(S.common.denied,true);const f=t.attachments[Number(index)];if(!f||!allowedFileType(f.type)||!f.data?.startsWith('data:'))return toast(S.common.unavailable,true);downloadDataFile(f);}
  function downloadDataFile(f) {try{const raw=atob(f.data.split(',')[1]),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));downloadBlob(new Blob([bytes],{type:f.type}),f.name);}catch{toast(S.common.fileError,true);}}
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
