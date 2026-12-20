  function openApplication(id) { go("application", id); }

  function openRecruitChangeStatusModal(id) {
    const a=db.applications.find(x=>x.id===id);if(!a||!recruiter(currentUser()))return toast(S.common.denied,true);
    setModal('Chuyển trạng thái hồ sơ', `
      <form id="recruit-change-status-form" data-id="${id}" novalidate>
        <p class="small muted mb16">Ứng viên: <strong>${esc(a.candidate)}</strong> · Vị trí: ${esc(S.jobs[a.job].title)}</p>
        <div class="field">
          <label for="change-status-select">Chọn trạng thái tiếp theo</label>
          <select id="change-status-select" name="status">
            ${RECRUIT_STATUSES.filter(s=>s.type!=='success'&&s.type!=='fail').map(s=>`
              <option value="${s.id}" ${s.id===(a.status||'received')?'selected':''}>${s.label}</option>
            `).join('')}
          </select>
        </div>
        <div class="field mt16">
          <label for="change-status-note">Ghi chú xử lý (tùy chọn)</label>
          <textarea id="change-status-note" name="note" rows="3" placeholder="Nhập ghi chú hoặc kết quả thẩm định..."></textarea>
        </div>
        <div class="modal-actions mt24">
          ${btn(S.common.cancel, 'close-submodal')}
          <button class="btn primary" type="submit">${icon('arrow')} Cập nhật trạng thái</button>
        </div>
      </form>
    `, { type:'recruit-change-status', id, wide:false });
  }

  function submitRecruitChangeStatus(form) {
    const id=form.dataset.id, a=db.applications.find(x=>x.id===id);
    if(!a||!recruiter(currentUser())||!recruitIsOpen(a))return toast(S.common.denied,true);
    const newStatus=String(new FormData(form).get('status')||''), note=String(new FormData(form).get('note')||'').trim();
    const from=a.status||getRecruitStatus(a).id;
    if (newStatus === from || !RECRUIT_STATUSES.some(status => status.id === newStatus && ['start','active','waiting'].includes(status.type))) {
      return formError(form, tr('Chọn một trạng thái khác.', 'Select a different status.'));
    }
    a.status=newStatus;
    const statusToStep={received:0,screening:1,waiting:1,interview:2,probation:3,hired:3,rejected:1};
    if(statusToStep[newStatus]!==undefined) a.step=statusToStep[newStatus];
    a.history=a.history||[];
    a.history.push({at:ENV.businessDate, by:state.userId, action:'change_status', from, to:newStatus, note});
    const targetSt=getRecruitStatus(newStatus);
    notify(a.owner, tr(`Hồ sơ ${a.candidate} đã chuyển sang: ${targetSt.label}`, `Application ${tx(a.candidate)} moved to: ${targetSt.label}`), 'recruitment', a.id, 'application');
    persist(); renderPage(true); openApplication(id); toast(tr(`Đã chuyển trạng thái: ${targetSt.label}`, `Status updated: ${targetSt.label}`)); playSound();
  }

  function openRecruitRequestInfoModal(id) {
    const a=db.applications.find(x=>x.id===id);if(!a||!recruiter(currentUser()))return toast(S.common.denied,true);
    setModal(tr('Yêu cầu bổ sung hồ sơ', 'Request Additional Info'), `
      <form id="recruit-req-info-form" data-id="${id}" novalidate>
        <p class="small muted mb16">${tr(`Hồ sơ: <strong>${esc(a.candidate)}</strong> sẽ được chuyển sang trạng thái <strong>Chờ bổ sung</strong>.`, `Application: <strong>${esc(tx(a.candidate))}</strong> will move to <strong>Awaiting info</strong>.`)}</p>
        <div class="field">
          <label for="req-info-note">${tr('Nội dung cần bổ sung', 'Required details')} <span class="danger">*</span></label>
          <textarea id="req-info-note" name="note" rows="3" placeholder="${esc(tr('Ví dụ: Vui lòng bổ sung CV định dạng PDF hoặc giấy khám sức khỏe...', 'e.g. Please upload PDF CV or health certificate...'))}" required></textarea>
        </div>
        <div class="modal-actions mt24">
          ${btn(S.common.cancel, 'close-submodal')}
          <button class="btn primary" type="submit">${icon('send')} ${tr('Gửi yêu cầu', 'Send Request')}</button>
        </div>
      </form>
    `, { type:'recruit-req-info', id, wide:false });
  }

  function submitRecruitRequestInfo(form) {
    const id=form.dataset.id, a=db.applications.find(x=>x.id===id);
    if(!a||!recruiter(currentUser())||!recruitIsOpen(a))return toast(S.common.denied,true);
    const note=String(new FormData(form).get('note')||'').trim();
    if(!note) return formError(form, S.common.required);
    const from=a.status||getRecruitStatus(a).id;
    a.status='waiting'; a.step=1;
    a.missingDocNote=note;
    a.history=a.history||[];
    a.history.push({at:ENV.businessDate, by:state.userId, action:'request_info', from, to:'waiting', note});
    notify(a.owner, tr(`Hồ sơ ${a.candidate} cần bổ sung: ${note}`, `Application ${tx(a.candidate)} requires info: ${note}`), 'recruitment', a.id, 'application');
    persist(); renderPage(true); openApplication(id); toast(tr('Đã gửi yêu cầu bổ sung hồ sơ', 'Requested additional info')); playSound();
  }

  function openRecruitRejectModal(id) {
    const a=db.applications.find(x=>x.id===id);if(!a||!recruiter(currentUser()))return toast(S.common.denied,true);
    setModal(tr('Từ chối hồ sơ ứng tuyển', 'Reject Application'), `
      <form id="recruit-reject-form" data-id="${id}" novalidate>
        <p class="small muted mb16">${tr(`Hồ sơ: <strong>${esc(a.candidate)}</strong> sẽ kết thúc và bị khóa.`, `Application: <strong>${esc(tx(a.candidate))}</strong> will be closed and locked.`)}</p>
        <div class="field">
          <label for="reject-reason">${tr('Lý do từ chối (bắt buộc)', 'Rejection reason (required)')} <span class="danger">*</span></label>
          <textarea id="reject-reason" name="reason" rows="3" placeholder="${esc(tr('Nhập lý do từ chối hồ sơ này...', 'Enter reason for rejecting this application...'))}" required></textarea>
        </div>
        <div class="modal-actions mt24">
          ${btn(S.common.cancel, 'close-submodal')}
          <button class="btn danger" type="submit">${icon('close')} ${tr('Xác nhận từ chối', 'Confirm Rejection')}</button>
        </div>
      </form>
    `, { type:'recruit-reject', id, wide:false });
  }

  function submitRecruitReject(form) {
    const id=form.dataset.id, a=db.applications.find(x=>x.id===id);
    if(!a||!recruiter(currentUser())||!recruitIsOpen(a))return toast(S.common.denied,true);
    const reason=String(new FormData(form).get('reason')||'').trim();
    if(!reason) return formError(form, tr('Vui lòng nhập lý do từ chối', 'Please enter a rejection reason'));
    const from=a.status||getRecruitStatus(a).id;
    a.status='rejected'; a.rejected=true; a.rejectionReason=reason;
    a.history=a.history||[];
    a.history.push({at:ENV.businessDate, by:state.userId, action:'reject', from, to:'rejected', note:reason});
    notify(a.owner, tr(`Hồ sơ ${a.candidate} đã bị từ chối: ${reason}`, `Application ${tx(a.candidate)} rejected: ${reason}`), 'recruitment', a.id, 'application');
    persist(); renderPage(true); openApplication(id); toast(tr('Đã từ chối hồ sơ tuyển dụng', 'Application rejected')); playSound();
  }

  function advanceCandidateStatus(id, nextStatus) {
    const a = db.applications.find(x => x.id === id);
    const u = currentUser();
    if (!a || !recruiter(u)) return toast(S.common.denied, true);
    const from = a.status || getRecruitStatus(a).id;
    if (getNextRecruitStageId(a) !== nextStatus || from === nextStatus ||
        ['hired', 'rejected'].includes(from)) return toast(S.common.denied, true);
    const targetSt = getRecruitStatus(nextStatus);

    const statusToStep = { received: 0, screening: 1, waiting: 1, interview: 2, probation: 3, hired: 4, rejected: 1 };
    a.status = nextStatus;
    if (statusToStep[nextStatus] !== undefined) a.step = statusToStep[nextStatus];

    if (nextStatus === 'hired') {
      a.trialConfirmed = true;
      a.trialConfirmedBy = u.id;
      a.trialConfirmedOn = ENV.businessDate;
    }

    a.history = a.history || [];
    a.history.push({
      at: ENV.businessDate,
      by: u.id,
      action: 'change_status',
      from,
      to: nextStatus
    });

    notify(a.owner, tr(`Hồ sơ ${a.candidate} đã chuyển sang: ${targetSt.label}`, `Application ${tx(a.candidate)} moved to: ${targetSt.label}`), 'recruitment', a.id, 'application');
    persist();
    renderPage(true);
    toast(tr(`Đã chuyển trạng thái: ${targetSt.label}`, `Status updated: ${targetSt.label}`));
    playSound();
  }

  function confirmTrial(id) {
    const a = db.applications.find(a => a.id === id);
    if (!canConfirmTrial(a)) return toast(S.common.denied, true);
    advanceCandidateStatus(id, 'hired');
  }

  function downloadCV(id) {const a=visibleApplications().find(a=>a.id===id);if(!a||a.type!=='external')return toast(S.common.denied,true);if(a.cv?.data)return downloadDataFile(a.cv);const name=fmt(S.files.cvName,{name:normalize(a.candidate).replace(/ /g,'-')});downloadBlob(makeTextPdf([{title:S.recruitment.cv,lines:[a.candidate,S.jobs[a.job].title,a.phone,S.recruitment.consent]}]),name);}

  function renderStageInfoCard(a, st) {
    const statusId = st.id;
    if (statusId === 'interview' || statusId === 'probation') {
      const interview = statusId === 'interview';
      const facts = interview ? [
        [tr('Thời gian', 'Time'), a.interviewDate],
        [tr('Địa điểm', 'Location'), a.interviewLocation],
        [tr('Hội đồng đánh giá', 'Panel'), a.interviewPanel],
        [tr('Hình thức', 'Format'), a.interviewFormat],
      ] : [
        [tr('Thời hạn', 'Period'), a.probationPeriod],
        [tr('Phân xưởng tiếp nhận', 'Assigned unit'), a.probationDept],
        [tr('Người hướng dẫn', 'Mentor'), a.probationMentor],
        [tr('Mục tiêu đánh giá', 'Evaluation target'), a.probationTarget],
      ];
      const recorded = facts.filter(([, value]) => value);
      if (!recorded.length) return '';
      return `<section class="stage-info-banner ${interview ? 'stage-banner-interview' : 'stage-banner-probation'}">
        <div class="stage-banner-header">
          <span class="stage-banner-icon">${icon(interview ? 'users' : 'briefcase','sm')}</span>
          <h4>${interview ? tr('Thông tin phỏng vấn', 'Interview Details') : tr('Thông tin thử việc', 'Probation Details')}</h4>
        </div>
        <dl class="stage-info-grid">
          ${recorded.map(([label, value]) => `<div class="stage-info-item">
            <dt class="info-label">${esc(label)}</dt>
            <dd class="info-val">${esc(tx(value))}</dd>
          </div>`).join('')}
        </dl>
      </section>`;
    }
    if (statusId === 'waiting') {
      return `
        <div class="stage-info-banner stage-banner-waiting">
          <div class="stage-banner-header">
            <span class="stage-banner-icon">${icon('clock','sm')}</span>
            <h4>${tr('Hồ sơ Chờ bổ sung tài liệu', 'Awaiting Additional Documents')}</h4>
            <span class="badge st-amber">${tr('Cần hoàn thiện', 'Action needed')}</span>
          </div>
          <p class="stage-waiting-note">
            ${esc(tx(a.missingDocNote || (a.type === 'external' && !a.cv ? 'Chưa có CV định dạng PDF.' : 'Hồ sơ cần bổ sung tài liệu.')))}
          </p>
        </div>
      `;
    }
    return '';
  }

  function renderApplicationDetailPage(id) {
    const a = (visibleApplications() || []).find(app => app.id === id);
    const u = currentUser();
    if (!a) {
      toast(S.common.notFound, true);
      go('recruitment');
      return '';
    }
    const st = getRecruitStatus(a);
    const isRec = recruiter(u);
    const isTerminal = ['hired', 'rejected'].includes(st.id);
    const inlineMode = state.recruitInlineAction || null; // 'status' | 'info' | 'reject'

    // 1 Nút Chính (Primary CTA) cho bước chuyển tiếp hợp lý nhất
    let primaryCta = '';
    if (!isTerminal && isRec) {
      if (st.id === 'received') {
        primaryCta = `<button type="button" class="btn primary" data-action="quick-advance-status" data-id="${a.id}" data-target="screening">${icon('filter','sm')} ${tr('Bắt đầu thẩm định', 'Start Screening')}</button>`;
      } else if (st.id === 'screening') {
        primaryCta = `<button type="button" class="btn primary" data-action="quick-advance-status" data-id="${a.id}" data-target="interview">${icon('users','sm')} ${tr('Chuyển sang phỏng vấn', 'Move to Interview')}</button>`;
      } else if (st.id === 'waiting') {
        primaryCta = `<button type="button" class="btn primary" data-action="quick-advance-status" data-id="${a.id}" data-target="screening">${icon('checkCircle','sm')} ${tr('Tiếp nhận bổ sung', 'Accept Updated Docs')}</button>`;
      } else if (st.id === 'interview') {
        primaryCta = `<button type="button" class="btn primary" data-action="quick-advance-status" data-id="${a.id}" data-target="probation">${icon('briefcase','sm')} ${tr('Chuyển sang thử việc', 'Move to Probation')}</button>`;
      } else if (st.id === 'probation') {
        primaryCta = `<button type="button" class="btn primary" data-action="confirm-trial" data-id="${a.id}">${icon('check','sm')} ${tr('Xác nhận đạt thử việc', 'Confirm Passed Probation')}</button>`;
      }
    }

    const candDisp = tx(a.candidate);
    const jobTitleDisp = tx(S.jobs[a.job]?.title || '');

    const historyMarkup = () => {
      const history = a.history || [];
      if (!history.length) return '';
      return `<ol class="application-history" role="list">
        ${history.map(h => {
          const status = RECRUIT_STATUSES.find(s => s.id === (h.to || h.step)) || { label: h.to || h.step || '', cls: 'st-slate', icon: 'clock' };
          return `<li class="application-history-entry">
            <span class="application-history-marker badge ${status.cls}" aria-hidden="true">${icon(status.icon)}</span>
            <div class="application-history-card">
              <div class="application-history-header">
                <div class="application-history-who">
                  <span class="badge ${status.cls}">${esc(status.label)}</span>
                  <span class="application-history-actor">${esc(h.by ? personName(h.by) : tr('Hệ thống', 'System'))}</span>
                </div>
                <span class="application-history-date num">${esc(dateLabel(h.at || h.date))}</span>
              </div>
              ${h.note ? `<p class="application-history-note">${esc(tx(h.note))}</p>` : ''}
            </div>
          </li>`;
        }).join('')}
      </ol>`;
    };
    if (typeof isMobileShell === 'function' && isMobileShell()) {
      const fb = (isRec || hrStaff(u)) ? ('job-detail/' + a.job) : 'recruitment';
      return `
        <div class="m-page application-detail${primaryCta ? ' m-has-sticky-footer' : ''}">
          ${mSubpageHeader({ title: S.recruitment.applicationTitle, fallback: fb })}
          <div class="m-sub-body">
            <div class="m-detail-meta">
              <div class="between items-center gap8 mb8">
                ${applicationStatusBadge(a)}
                <span class="caption muted num">#${esc(a.id)}</span>
              </div>
              <h2 style="font-size:18px;margin:0 0 4px">${esc(candDisp)}</h2>
              <p class="small muted m0">${esc(jobTitleDisp)} · ${a.type==='internal'?S.recruitment.internal:S.recruitment.external}</p>
            </div>
            <dl class="m-kv-list mb14" style="border-radius:12px;border:1px solid var(--line)">
              <div class="m-kv-row"><dt>${S.recruitment.referrer}</dt><dd>${esc(personName(a.owner))}</dd></div>
              <div class="m-kv-row"><dt>${S.common.date}</dt><dd class="num">${dateLabel(a.date)}</dd></div>
              ${a.type==='external' ? `<div class="m-kv-row"><dt>${S.recruitment.phone}</dt><dd class="num">${esc(a.phone)}</dd></div>` : ''}
              ${a.type==='external' ? `<div class="m-kv-row"><dt>${esc(S.recruitment.cv)}</dt><dd>${a.cv?`<button type="button" class="btn ghost sm" data-action="download-cv" data-id="${a.id}">${icon('download','xs')} ${tr('Tải CV', 'Download CV')}</button>`:`<span class="badge st-red">${tr('Chưa có', 'Missing')}</span>`}</dd></div>` : ''}
            </dl>
            ${renderStageInfoCard(a, st)}
            ${renderFitScoreSection(a, getJobs()[a.job], hrStaff(u), isTerminal)}
            ${isRec ? `
              <div class="m-section-head" style="padding:12px 0 6px;background:transparent"><h3>${tr('Lịch sử xử lý', 'Processing History')}</h3></div>
              ${historyMarkup()}
              ${!isTerminal ? `
                <div class="row gap8 wrap mt14">
                  <button type="button" class="btn ghost ${inlineMode==='info'?'active':''}" data-action="toggle-recruit-inline" data-mode="info">${icon('clock','xs')} ${tr('Bổ sung', 'Request Info')}</button>
                  <button type="button" class="btn ghost ${inlineMode==='status'?'active':''}" data-action="toggle-recruit-inline" data-mode="status">${icon('arrow','xs')} ${tr('Chuyển bước', 'Change Stage')}</button>
                  <button type="button" class="btn danger ghost ${inlineMode==='reject'?'active':''}" data-action="toggle-recruit-inline" data-mode="reject">${icon('close','xs')} ${tr('Từ chối', 'Reject')}</button>
                </div>
                ${inlineMode === 'status' ? `
                  <form id="recruit-change-status-form" data-id="${a.id}" class="panel panel-pad stack gap10 mt12" novalidate>
                    <div class="field"><label for="recruit-new-status">${tr('Trạng thái mới', 'New status')}</label><select name="status" id="recruit-new-status">${RECRUIT_STATUSES.filter(s => ['start','active','waiting'].includes(s.type)).map(s => `<option value="${s.id}" ${s.id===st.id?'selected':''}>${s.label}</option>`).join('')}</select></div>
                    <div class="field"><label for="recruit-status-note">${tr('Ghi chú', 'Note')}</label><input name="note" id="recruit-status-note" placeholder="${esc(tr('Lịch hẹn...', 'Schedule...'))}"></div>
                    <button type="submit" class="btn primary">${tr('Lưu cập nhật', 'Save Update')}</button>
                  </form>
                ` : ''}
                ${inlineMode === 'info' ? `
                  <form id="recruit-req-info-form" data-id="${a.id}" class="panel panel-pad stack gap10 mt12" novalidate>
                    <div class="field"><label for="recruit-info-note">${tr('Thông tin cần bổ sung', 'Information needed')}</label><textarea name="note" id="recruit-info-note" rows="3" required></textarea></div>
                    <button type="submit" class="btn primary">${tr('Gửi yêu cầu', 'Send Request')}</button>
                  </form>
                ` : ''}
                ${inlineMode === 'reject' ? `
                  <form id="recruit-reject-form" data-id="${a.id}" class="panel panel-pad stack gap10 mt12" novalidate>
                    <div class="field"><label for="recruit-reject-reason">${tr('Lý do từ chối *', 'Rejection reason *')}</label><textarea name="reason" id="recruit-reject-reason" rows="3" required></textarea></div>
                    <button type="submit" class="btn danger">${tr('Xác nhận Từ chối', 'Confirm Rejection')}</button>
                  </form>
                ` : ''}
              ` : ''}
            ` : ''}
          </div>
          ${primaryCta ? mStickyFooter(primaryCta.replace('class="btn primary"', 'class="btn primary grow"')) : ''}
        </div>
      `;
    }
    return `
      <div class="subpage-container application-detail">
        ${backRow(S.recruitment.applicationTitle, (isRec || hrStaff(u)) ? ('job-detail/' + a.job) : 'recruitment')}
        <div class="panel panel-pad mb20 application-sheet">
          <div class="between wrap mb20 application-identity">
            <div>
              <h2 style="margin:0 0 6px 0">${esc(candDisp)}</h2>
              <p class="small muted">${esc(jobTitleDisp)} · ${a.type==='internal'?S.recruitment.internal:S.recruitment.external}</p>
            </div>
            ${applicationStatusBadge(a)}
          </div>

          <dl class="detail-facts mb24 application-facts">
            <dt>${S.recruitment.referrer}</dt><dd>${esc(personName(a.owner))}</dd>
            <dt>${S.common.date}</dt><dd class="num">${dateLabel(a.date)}</dd>
            ${a.type==='external'?`
              <dt>${S.recruitment.phone}</dt><dd class="num">${esc(a.phone)}</dd>
              <dt>${S.recruitment.cv}</dt><dd>${a.cv?btn(S.common.download,'download-cv','download','ghost',`data-id="${a.id}"`):`<span class="badge st-red">${tr('Chưa có CV', 'Missing CV')}</span>`}</dd>
            `:''}
          </dl>

          ${renderStageInfoCard(a, st)}
          ${renderFitScoreSection(a, getJobs()[a.job], hrStaff(u), isTerminal)}

          ${isRec ? `
            <div class="section-heading">
              <h4>${tr('Lịch sử xử lý', 'Processing History')}</h4>
            </div>
            ${historyMarkup()}

            ${!isTerminal ? `
              <div class="row gap8 wrap mt20">
                ${primaryCta}
                <button type="button" class="btn ghost ${inlineMode==='info'?'active':''}" data-action="toggle-recruit-inline" data-mode="info">
                  ${icon('clock','sm')} ${tr('Yêu cầu bổ sung', 'Request Info')}
                </button>
                <button type="button" class="btn danger ghost ${inlineMode==='reject'?'active':''}" data-action="toggle-recruit-inline" data-mode="reject">
                  ${icon('close','sm')} ${tr('Từ chối hồ sơ', 'Reject Application')}
                </button>
                <button type="button" class="btn ghost ${inlineMode==='status'?'active':''}" data-action="toggle-recruit-inline" data-mode="status">
                  ${icon('arrow','sm')} ${tr('Chuyển trạng thái khác...', 'Change Status...')}
                </button>
              </div>

              ${inlineMode === 'status' ? `
                <div class="inline-panel mt16">
                  <h4>${tr('Chuyển trạng thái linh hoạt', 'Flexible Stage Transition')}</h4>
                  <form id="recruit-change-status-form" data-id="${a.id}" class="mt12" novalidate>
                    <div class="field">
                      <label for="recruit-new-status">${tr('Chọn trạng thái tiếp theo', 'Choose next status')}</label>
                      <select name="status" id="recruit-new-status">
                        ${RECRUIT_STATUSES.filter(s => ['start','active','waiting'].includes(s.type)).map(s => `
                          <option value="${s.id}" ${s.id===st.id?'selected':''}>${esc(s.label)}</option>
                        `).join('')}
                      </select>
                    </div>
                    <div class="field mt12">
                      <label for="recruit-status-note">${tr('Ghi chú tiến trình', 'Progress note')}</label>
                      <input name="note" id="recruit-status-note" placeholder="${esc(tr('Nhập tóm tắt đánh giá hoặc lịch hẹn...', 'Enter summary or schedule...'))}">
                    </div>
                    <div class="row gap8 mt16" style="justify-content:flex-end">
                      <button type="button" class="btn ghost" data-action="toggle-recruit-inline" data-mode="">${S.common.cancel}</button>
                      <button type="submit" class="btn primary">${tr('Lưu cập nhật', 'Save Update')}</button>
                    </div>
                  </form>
                </div>
              ` : ''}

              ${inlineMode === 'info' ? `
                <div class="inline-panel mt16">
                  <h4>${tr('Yêu cầu ứng viên bổ sung thông tin', 'Request Additional Information')}</h4>
                  <form id="recruit-req-info-form" data-id="${a.id}" class="mt12" novalidate>
                    <div class="field">
                      <label for="recruit-info-note">${tr('Tài liệu hoặc thông tin cần bổ sung', 'Required documents or details')}</label>
                      <textarea name="note" id="recruit-info-note" rows="3" placeholder="${esc(tr('Ví dụ: Bổ sung CCCD công chứng, giấy khám sức khỏe đạt chuẩn...', 'e.g. Certified ID copy or health certificate...'))}" required></textarea>
                    </div>
                    <div class="row gap8 mt16" style="justify-content:flex-end">
                      <button type="button" class="btn ghost" data-action="toggle-recruit-inline" data-mode="">${S.common.cancel}</button>
                      <button type="submit" class="btn primary">${tr('Gửi yêu cầu & Chuyển Chờ bổ sung', 'Send Request & Mark Awaiting')}</button>
                    </div>
                  </form>
                </div>
              ` : ''}

              ${inlineMode === 'reject' ? `
                <div class="inline-panel mt16" style="border-color:var(--danger)">
                  <h4 style="color:var(--danger)">${tr('Từ chối hồ sơ ứng viên', 'Reject Application')}</h4>
                  <form id="recruit-reject-form" data-id="${a.id}" class="mt12" novalidate>
                    <div class="field">
                      <label for="recruit-reject-reason">${tr('Lý do từ chối (bắt buộc)', 'Rejection reason (required)')}</label>
                      <textarea name="reason" id="recruit-reject-reason" rows="3" placeholder="${esc(tr('Ví dụ: Chưa phù hợp kinh nghiệm vận hành tủ điện phân xưởng...', 'e.g. Experience does not match plant electrical cabinet operations...'))}" required></textarea>
                    </div>
                    <div class="row gap8 mt16" style="justify-content:flex-end">
                      <button type="button" class="btn ghost" data-action="toggle-recruit-inline" data-mode="">${S.common.cancel}</button>
                      <button type="submit" class="btn danger">${tr('Xác nhận Từ chối hồ sơ', 'Confirm Rejection')}</button>
                    </div>
                  </form>
                </div>
              ` : ''}
            ` : ''}
          ` : ''}
        </div>
      </div>
    `;
  }

  function renderFitScoreSection(a, job, isHr, isTerminal) {
    if (!isHr) return '';
    const canRate = !isTerminal;
    const fit = a?.fitScore || {};
    const avg = calcFitAverage(fit);
    const scoreOpts = (sel) => '<option value="">' + esc(tr('Chọn điểm', 'Select score')) + '</option>' + [1, 2, 3, 4, 5].map(n => `<option value="${n}" ${Number(sel) === n ? 'selected' : ''}>${n} ${tr('điểm', 'pts')}</option>`).join('');
    return `
      <section class="panel panel-pad mb16 fit-score-card">
        <div class="between wrap gap8 items-center mb12">
          <div>
            <strong style="font-size:14px">${esc(S.recruitment.fitScoreTitle)}</strong>
            ${job ? `<div class="caption muted mt4">${esc([tx(job.field), tx(job.workLocation), tx(job.educationReq)].filter(Boolean).join(' · '))}</div>` : ''}
          </div>
          ${avg ? `<span class="badge st-green num">${esc(S.recruitment.fitAvg)}: ${avg}/5</span>` : `<span class="badge st-slate">${tr('Chưa có điểm đánh giá', 'No assessment recorded')}</span>`}
        </div>
        ${canRate ? `
          <form id="app-fit-score-form" data-id="${esc(a.id)}" class="fit-score-grid" novalidate>
            <div class="field">
              <label for="fit-field">${esc(S.recruitment.fitField)}</label>
              <select name="fitField" id="fit-field" class="jb-filter-select">${scoreOpts(fit.field)}</select>
            </div>
            <div class="field">
              <label for="fit-location">${esc(S.recruitment.fitLocation)}</label>
              <select name="fitLocation" id="fit-location" class="jb-filter-select">${scoreOpts(fit.location)}</select>
            </div>
            <div class="field">
              <label for="fit-edu">${esc(S.recruitment.fitEducation)}</label>
              <select name="fitEducation" id="fit-edu" class="jb-filter-select">${scoreOpts(fit.education)}</select>
            </div>
            <div class="fit-score-submit">
              <button type="submit" class="btn primary sm">${icon('check', 'xs')} ${tr('Lưu điểm', 'Save Score')}</button>
            </div>
          </form>
        ` : avg ? `
          <div class="row gap12 wrap small">
            <span>${esc(S.recruitment.fitField)}: <strong class="num">${fit.field || '—'}/5</strong></span>
            <span>${esc(S.recruitment.fitLocation)}: <strong class="num">${fit.location || '—'}/5</strong></span>
            <span>${esc(S.recruitment.fitEducation)}: <strong class="num">${fit.education || '—'}/5</strong></span>
          </div>
        ` : ''}
      </section>
    `;
  }

  function submitFitScore(form) {
    const u = currentUser();
    if (!u || !hrStaff(u)) return toast(S.common.denied, true);
    const id = form.dataset.id;
    const a = (db?.applications || []).find(x => x.id === id);
    if (!a) return toast(S.common.notFound, true);
    if (['hired', 'rejected'].includes(getRecruitStatus(a).id)) {
      return toast(tr('Hồ sơ đã kết thúc. Không thể sửa điểm.', 'This application is closed. Scores cannot be edited.'), true);
    }
    clearError(form);
    const fd = new FormData(form);
    const [f, l, e] = ['fitField', 'fitLocation', 'fitEducation'].map(key => Number(fd.get(key)));
    if (![f, l, e].every(n => Number.isInteger(n) && n >= 1 && n <= 5)) {
      return formError(form, tr('Chọn điểm từ 1 đến 5 cho cả ba tiêu chí.', 'Select a score from 1 to 5 for all three criteria.'));
    }
    a.fitScore = { field: f, location: l, education: e, ratedBy: u.id, ratedAt: ENV.businessDate };
    persist();
    renderPage(true);
    toast(S.recruitment.fitSaved);
  }
