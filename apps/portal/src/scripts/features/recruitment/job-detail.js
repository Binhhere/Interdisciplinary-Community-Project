  function renderJobDetailPage(jobIdxParam) {
    const u = currentUser();
    const jobs = getJobs();
    const isManager = u && (recruiter(u) || hrStaff(u) || ['HR_MANAGER','GENERAL_DIRECTOR'].includes(u.role));
    if (!isManager) {
      go('recruitment');
      return '';
    }
    let idx = Number(jobIdxParam);
    if (isNaN(idx) || idx < 0 || idx >= jobs.length) idx = state.selectedJob || 0;
    if (idx < 0 || idx >= jobs.length) idx = 0;
    state.selectedJob = idx;
    const job = jobs[idx];
    if (!job) return empty(tr('Chưa có vị trí tuyển dụng.', 'No job opening found.'));

    const isRec = recruiter(u);
    const allApps = visibleApplications().filter(a => a.job === idx);
    const stageFilter = state.jobStageFilter || 'all';
    const typeFilter = state.recruitFilter?.type || 'all';
    const rawSearch = state.recruitFilter?.search || '';
    const searchQ = normalize(rawSearch);
    const sortMode = state.recruitFilter?.sort || 'date-desc';
    const viewMode = state.recruitViewMode || 'list';
    const tab = state.jobDetailTab || 'pipeline';

    let apps = allApps.slice();
    if (stageFilter !== 'all') apps = apps.filter(a => getRecruitStatus(a).id === stageFilter);
    if (typeFilter !== 'all') apps = apps.filter(a => a.type === typeFilter);
    if (searchQ) {
      apps = apps.filter(a => normalize(
        [a.candidate, tx(a.candidate), personName(a.owner), a.specialty || '', tx(a.specialty || ''), a.id || ''].join(' ')
      ).includes(searchQ));
    }
    if (sortMode === 'name-asc') {
      apps.sort((a, b) => String(a.candidate || '').localeCompare(String(b.candidate || ''), 'vi'));
    } else {
      apps.sort((a, b) => String(b.date || b.created || '').localeCompare(String(a.date || a.created || '')));
    }

    const allPortalApps = visibleApplications().filter(recruitIsOpen);
    const rawDecisions = state.appDecisions && typeof state.appDecisions === 'object' ? state.appDecisions : {};
    const cleanDecisions = {};
    Object.keys(rawDecisions).forEach(appId => {
      const act = rawDecisions[appId];
      if ((act === 'advance' || act === 'reject') && allPortalApps.some(a => a.id === appId)) {
        cleanDecisions[appId] = act;
      }
    });
    state.appDecisions = cleanDecisions;
    state.selectedApps = Object.keys(cleanDecisions);
    const getDecision = appId => cleanDecisions[appId] || '';

    const activeUnfinished = allApps.filter(a => !['hired', 'rejected'].includes(getRecruitStatus(a).id));
    const unselectedActive = activeUnfinished.filter(a => !getDecision(a.id));
    const selectableApps = apps.filter(recruitIsOpen);
    const allVisibleSelected = selectableApps.length > 0 && selectableApps.every(a => getDecision(a.id) === 'advance');

    const queuedEntries = Object.entries(cleanDecisions)
      .map(([appId, dec]) => ({ app: allPortalApps.find(a => a.id === appId), dec }))
      .filter(x => !!x.app);
    const advanceItems = queuedEntries.filter(x => x.dec === 'advance');
    const rejectItems = queuedEntries.filter(x => x.dec === 'reject');
    const queuedJobIds = [...new Set(queuedEntries.map(x => x.app.job))];

    const renderTriCheck = (appId, candName, dec, extraCls = '', isMaster = false) => {
      if (isMaster) {
        if (!selectableApps.length) return '';
        const cls = allVisibleSelected ? 'is-advance' : '';
        const lbl = allVisibleSelected ? tr('Bỏ chọn trang hiện tại', 'Deselect current page') : tr(`Chọn duyệt đi tiếp tất cả (${selectableApps.length})`, `Select all to advance (${selectableApps.length})`);
        return `<button type="button" class="jb-tri-check ${cls} ${extraCls}" data-action="toggle-select-all-visible" data-index="${idx}" title="${esc(lbl)}" aria-label="${esc(lbl)}" aria-pressed="${allVisibleSelected ? 'true' : 'false'}">${allVisibleSelected ? '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 8.4l3.1 3.1 6.5-6.8"/></svg>' : ''}</button>`;
      }
      if (!allPortalApps.some(a => a.id === appId)) return '';
      const dispCand = tx(candName);
      const cls = dec === 'advance' ? 'is-advance' : (dec === 'reject' ? 'is-reject' : '');
      const tip = dec === 'advance'
        ? tr(`${dispCand}: Duyệt đi tiếp (nhấn lần nữa để chuyển sang Từ chối)`, `${dispCand}: Selected to advance (click again to Reject)`)
        : (dec === 'reject'
          ? tr(`${dispCand}: Từ chối lịch sự (nhấn lần nữa để bỏ chọn)`, `${dispCand}: Selected to reject (click again to clear)`)
          : tr(`${dispCand}: Nhấn 1 lần để duyệt đi tiếp, nhấn 2 lần để từ chối`, `${dispCand}: Click once to advance, twice to reject`));
      const glyph = dec === 'advance'
        ? '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 8.4l3.1 3.1 6.5-6.8"/></svg>'
        : (dec === 'reject'
          ? '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6"/></svg>'
          : '');
      return `<button type="button" class="jb-tri-check app-select-check ${cls} ${extraCls}" data-action="toggle-app-select" data-id="${appId}" title="${esc(tip)}" aria-label="${esc(tip)}" aria-pressed="${dec ? 'true' : 'false'}">${glyph}</button>`;
    };

    const hiredCount = allApps.filter(a => getRecruitStatus(a).id === 'hired' || a.trialConfirmed).length;
    const openings = Math.max(1, Number(job.openings) || 1);
    const quotaPct = Math.min(100, Math.round((hiredCount / openings) * 100));

    let deadlineDaysLeft = null;
    const dlRaw = String(job.deadline || '31/12/2026').trim();
    const dmy = dlRaw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    const dlIso = dmy ? `${dmy[3]}-${dmy[2].padStart(2,'0')}-${dmy[1].padStart(2,'0')}` : (/^\d{4}-\d{2}-\d{2}$/.test(dlRaw) ? dlRaw : null);
    if (dlIso) {
      deadlineDaysLeft = Math.floor((dateObj(dlIso) - dateObj(ENV.businessDate)) / DAY);
    }
    const isDeadlineUrgent = deadlineDaysLeft !== null && deadlineDaysLeft <= 7;
    const deadlineHint = deadlineDaysLeft !== null
      ? (deadlineDaysLeft < 0 ? tr('Đã quá hạn nộp hồ sơ', 'Application deadline passed') : tr(`Còn ${deadlineDaysLeft} ngày so với ngày hệ thống (${dateLabel(ENV.businessDate)})`, `${deadlineDaysLeft} days remaining (${dateLabel(ENV.businessDate)})`))
      : tr('Hạn nộp hồ sơ', 'Application deadline');

    if (typeof isMobileShell === 'function' && isMobileShell()) {
      const mFilterCount = typeFilter !== 'all' ? 1 : 0;
      const stageItems = [
        { key: 'all', label: S.common.all, count: allApps.length },
        ...RECRUIT_STATUSES.map(st => ({ key: st.id, label: st.label, count: allApps.filter(a => getRecruitStatus(a).id === st.id).length }))
      ];
      return `
        <div class="m-page">
          ${mSubpageHeader({
            title: tx(job.title),
            fallback: 'recruitment',
            rightHtml: (recruiter(u) && !isJobExpired(job)) ? `<button type="button" class="m-icon-btn" data-action="refer-job" data-index="${idx}" aria-label="${esc(tr('Thêm ứng viên', 'Add applicant'))}">${icon('plus', 'sm')}</button>` : ''
          })}
          <div class="m-seg-wrap" role="tablist">
            <button type="button" class="m-seg-btn ${tab === 'pipeline' ? 'is-active' : ''}" data-action="set-job-detail-tab" data-tab="pipeline">${tr('Hồ sơ', 'Pipeline')} (${allApps.length})</button>
            <button type="button" class="m-seg-btn ${tab === 'info' ? 'is-active' : ''}" data-action="set-job-detail-tab" data-tab="info">${tr('Chi tiết vị trí', 'Job Info')}</button>
          </div>
          ${tab === 'info' ? `
            <div class="m-sub-body">
              <div class="m-detail-meta">
                <h2 style="font-size:17px;margin:0 0 6px">${esc(tx(job.title))}</h2>
                <p class="small muted m0">${esc(tx(job.description))}</p>
              </div>
              <dl class="m-kv-list" style="border-radius:12px;border:1px solid var(--line)">
                <div class="m-kv-row"><dt>${tr('Phân xưởng', 'Department')}</dt><dd>${esc(tx(job.department))}</dd></div>
                <div class="m-kv-row"><dt>${tr('Thời gian', 'Schedule')}</dt><dd>${esc(tx(job.schedule))}</dd></div>
                <div class="m-kv-row"><dt>${esc(S.recruitment.field)}</dt><dd>${esc(tx(job.field || tr('Vận hành & Kỹ thuật nhà máy', 'Plant Operations & Engineering')))}</dd></div>
                <div class="m-kv-row"><dt>${esc(S.recruitment.workLocation)}</dt><dd>${esc(tx(job.workLocation || 'KCN Protrade, Bến Cát'))}</dd></div>
                <div class="m-kv-row"><dt>${esc(S.recruitment.educationReq)}</dt><dd>${esc(tx(job.educationReq || tr('Trung cấp / Cao đẳng trở lên', 'Vocational / College degree or higher')))}</dd></div>
                <div class="m-kv-row"><dt>${tr('Hạn nộp', 'Deadline')}</dt><dd class="num">${esc(job.deadline || '31/12/2026')}</dd></div>
                <div class="m-kv-row"><dt>${tr('Chỉ tiêu', 'Headcount')}</dt><dd class="num">${tr(`Đã tuyển ${hiredCount}/${openings}`, `Hired ${hiredCount}/${openings}`)}</dd></div>
              </dl>
            </div>
          ` : `
            ${mChipStrip(stageItems, stageFilter, 'set-job-stage-filter', 'data-stage')}
            <div class="m-filter-bar">
              <div class="m-filter-left">
                <button type="button" class="m-filter-pill ${mFilterCount ? 'is-on' : ''}" data-action="open-recruit-filter-sheet">
                  ${icon('filter', 'xs')} <span>${tr('Lọc', 'Filter')}</span>
                  ${mFilterCount ? `<span class="m-filter-count num">${mFilterCount}</span>` : ''}
                </button>
                <span class="caption muted num">${apps.length}/${allApps.length} ${tr('hồ sơ', 'apps')}</span>
              </div>
              <button type="button" class="m-filter-pill" data-action="cycle-job-sort">
                <span>${sortMode === 'name-asc' ? tr('Tên A–Z', 'Name A–Z') : tr('Mới nhất', 'Newest')}</span>
              </button>
            </div>
            <div class="m-flat-list">
              ${apps.length ? apps.map(a => {
                const st = getRecruitStatus(a);
                const ownerName = personName(a.owner);
                const lastDate = (a.history && a.history.length ? a.history[a.history.length - 1].at : null) || a.date || a.created;
                return mFlatRow({
                  code: `#${a.id} · ${a.type === 'internal' ? tr('Nội bộ', 'Internal') : tr('Giới thiệu', 'Referral')}`,
                  title: tx(a.candidate),
                  badgeHtml: `<span class="badge ${esc(st.cls)} nowrap">${esc(st.label)}</span>`,
                  metaLeft: `${tr('GT:', 'Ref:')} ${ownerName}`,
                  metaRight: shortDate(lastDate),
                  action: 'open-application',
                  id: a.id
                });
              }).join('') : mEmptyState({
                iconName: 'users',
                title: tr('Không có hồ sơ phù hợp', 'No matching applications'),
                actionLabel: allApps.length ? tr('Xóa bộ lọc', 'Clear filters') : '',
                action: allApps.length ? 'reset-job-filters' : ''
              })}
            </div>
          `}
        </div>
      `;
    }

    const stageClass = stId => 'jb-st-' + (stId || 'received');
    const getLastDate = a => (a.history && a.history.length ? a.history[a.history.length - 1].at : null) || a.date || a.created;
    const getLastActionInfo = a => {
      const lastHist = a.history && a.history.length ? a.history[a.history.length - 1] : null;
      const actLabel = lastHist ? actionLabel(lastHist.action) : tr('Nộp hồ sơ', 'Submitted');
      const noteText = tx(a.lastNotice || (lastHist && lastHist.note) || '');
      return { actLabel, noteText };
    };

    const canBulkHire = advanceItems.length > 0 && advanceItems.every(x => canConfirmTrial(x.app, u));
    const bulkTarget = state.bulkTargetStatus === 'hired' && !canBulkHire ? 'next' : (state.bulkTargetStatus || 'next');
    const advJobIds = [...new Set(advanceItems.map(x => x.app.job))];
    const rejJobIds = [...new Set(rejectItems.map(x => x.app.job))];
    const advJobTitle = advJobIds.length === 1 && jobs[advJobIds[0]] ? tx(jobs[advJobIds[0]].title) : tr('{Vị trí}', '{Position}');
    const rejJobTitle = rejJobIds.length === 1 && jobs[rejJobIds[0]] ? tx(jobs[rejJobIds[0]].title) : tr('{Vị trí}', '{Position}');

    const bulkHtml = isRec && queuedEntries.length > 0 ? `
      <div class="bulk-recruit-panel mb16" id="bulk-recruit-panel">
        <div class="jb-bulk-head">
          <div class="row gap8 items-center wrap">
            ${advanceItems.length > 0 ? `<span class="jb-bulk-stat is-advance">✓ ${tr('Duyệt đi tiếp:', 'Advance:')} <strong class="num">${advanceItems.length}</strong></span>` : ''}
            ${rejectItems.length > 0 ? `<span class="jb-bulk-stat is-reject">✕ ${tr('Từ chối:', 'Reject:')} <strong class="num">${rejectItems.length}</strong></span>` : ''}
            ${queuedJobIds.length > 1 ? `<span class="jb-bulk-stat is-jobs">${tr('Trên', 'Across')} <strong class="num">${queuedJobIds.length}</strong> ${tr('vị trí', 'positions')}</span>` : ''}
          </div>
          <div class="row gap10 items-center wrap">
            <button type="button" class="text-link" data-action="toggle-select-all-visible" data-index="${idx}">${allVisibleSelected ? tr('Bỏ chọn trang này', 'Deselect visible') : tr(`Duyệt tất cả đang hiển thị (${selectableApps.length})`, `Select all visible (${selectableApps.length})`)}</button>
            <button type="button" class="text-link" data-action="select-all-job-apps" data-index="${idx}">${tr(`Duyệt đang xử lý (${activeUnfinished.length})`, `Select active (${activeUnfinished.length})`)}</button>
            <button type="button" class="text-link muted" data-action="clear-selected-apps">${tr('Bỏ chọn tất cả', 'Clear all')}</button>
          </div>
        </div>
        <div class="jb-queue-chips" aria-label="${esc(tr('Danh sách ứng viên đang lưu xử lý', 'Selected candidate queue'))}">
          ${queuedEntries.map(x => {
            const jObj = jobs[x.app.job];
            const jTitle = jObj ? tx(jObj.title) : '';
            const candDisp = tx(x.app.candidate);
            const isCurJob = x.app.job === idx;
            const curSt = getRecruitStatus(x.app);
            let stepTag = '';
            if (x.dec === 'advance') {
              if (bulkTarget === 'next') {
                if (curSt.id === 'hired') {
                  stepTag = `<span class="jb-chip-step is-done">${tr('Đã tuyển · Giữ nguyên', 'Hired · Unchanged')}</span>`;
                } else {
                  const nextSt = getRecruitStatus(getNextRecruitStageId(x.app));
                  stepTag = `<span class="jb-chip-step">${esc(curSt.label)} → ${esc(nextSt.label)}</span>`;
                }
              } else {
                const fixedSt = getRecruitStatus(bulkTarget);
                stepTag = `<span class="jb-chip-step">${esc(curSt.label)} → ${esc(fixedSt.label)}</span>`;
              }
            }
            return `
              <div class="jb-decision-chip ${x.dec==='advance'?'is-advance':'is-reject'} ${isCurJob?'is-current-job':''}">
                <span class="jb-chip-mark" aria-hidden="true">${x.dec==='advance'?'✓':'✕'}</span>
                <button type="button" class="jb-chip-jump" data-action="open-job-detail" data-index="${x.app.job}" title="${esc(tr(`Mở vị trí ${jTitle}`, `Open ${jTitle}`))}">
                  <strong>${esc(candDisp)}</strong>
                  ${jTitle ? `<span class="jb-chip-job">· ${esc(jTitle)}</span>` : ''}
                  ${stepTag}
                </button>
                <button type="button" class="jb-chip-del" data-action="remove-app-decision" data-id="${x.app.id}" aria-label="${esc(tr(`Gỡ ${candDisp} khỏi danh sách xử lý`, `Remove ${candDisp} from queue`))}" title="${esc(tr('Gỡ khỏi danh sách', 'Remove from queue'))}">×</button>
              </div>
            `;
          }).join('')}
        </div>
        <form id="bulk-recruit-form" data-job="${idx}" novalidate>
          ${advanceItems.length > 0 ? `
            <div class="jb-bulk-section is-advance">
              <div class="jb-bulk-section-head">
                <span class="jb-bulk-sec-title">✓ ${tr(`Duyệt &amp; Chuyển giai đoạn (${advanceItems.length} hồ sơ)`, `Approve &amp; Move Stage (${advanceItems.length})`)}</span>
              </div>
              <div class="field mb12">
                <label for="bulk-target-stage">${tr('Cách chuyển giai đoạn cho các hồ sơ đã duyệt', 'Target stage transition')}</label>
                <select id="bulk-target-stage" name="targetStage">
                  <option value="next" ${bulkTarget==='next'?'selected':''}>${tr('Tiến +1 bước kế tiếp theo lộ trình từng hồ sơ (Mặc định)', 'Advance +1 step per application (Default)')}</option>
                  <option value="screening" ${bulkTarget==='screening'?'selected':''}>${tr('Đưa tất cả về mốc: Thẩm định', 'Move all to: Screening')}</option>
                  <option value="interview" ${bulkTarget==='interview'?'selected':''}>${tr('Đưa tất cả về mốc: Hẹn phỏng vấn', 'Move all to: Interview')}</option>
                  <option value="probation" ${bulkTarget==='probation'?'selected':''}>${tr('Đưa tất cả về mốc: Thử việc', 'Move all to: Probation')}</option>
                  <option value="hired" ${!canBulkHire?'disabled':''} ${bulkTarget==='hired'?'selected':''}>${tr('Đưa tất cả về mốc: Đã tuyển chính thức', 'Move all to: Hired')}</option>
                </select>
              </div>
              <div class="field mb12">
                <label for="bulk-approved-msg">${tr(`Nội dung thông báo gửi tới ${advanceItems.length} ứng viên được duyệt`, `Notification message for ${advanceItems.length} approved candidates`)}</label>
                <textarea id="bulk-approved-msg" name="approvedMessage" rows="3">${esc(defaultBulkApprovedMsg(bulkTarget, advJobTitle))}</textarea>
              </div>
              ${unselectedActive.length > 0 ? `
                <div class="bulk-unselected-box">
                  <label class="check">
                    <input type="checkbox" id="bulk-notify-unselected" name="notifyUnselected">
                    <span>${tr(`<strong>Từ chối ${unselectedActive.length} hồ sơ chưa chọn</strong> ở vị trí này và gửi thông báo cho từng người`, `<strong>Reject ${unselectedActive.length} unselected applications</strong> for this position and notify each person`)}</span>
                  </label>
                  <div id="bulk-unselected-msg-wrap" class="mt8 hidden">
                    <textarea id="bulk-unselected-msg" name="unselectedMessage" rows="2">${esc(defaultBulkRejectedMsg(tx(job.title)))}</textarea>
                  </div>
                </div>
              ` : ''}
            </div>
          ` : ''}
          ${rejectItems.length > 0 ? `
            <div class="jb-bulk-section is-reject">
              <div class="jb-bulk-section-head">
                <span class="jb-bulk-sec-title">✕ ${tr(`Từ chối lịch sự (${rejectItems.length} hồ sơ)`, `Polite Rejection (${rejectItems.length})`)}</span>
              </div>
              <div class="field">
                <label for="bulk-reject-msg">${tr(`Lời nhắn từ chối lịch sự gửi tới ${rejectItems.length} ứng viên bị từ chối`, `Rejection message for ${rejectItems.length} candidates`)}</label>
                <textarea id="bulk-reject-msg" name="rejectedMessage" rows="3">${esc(defaultBulkRejectedMsg(rejJobTitle))}</textarea>
              </div>
            </div>
          ` : ''}
          <div class="row gap8 mt12" style="justify-content:flex-end">
            <button type="submit" class="btn ${advanceItems.length === 0 ? 'danger' : 'primary'}">
              ${icon('send','sm')}
              ${advanceItems.length > 0 && rejectItems.length > 0
                ? tr(`Thực hiện xử lý (${advanceItems.length} duyệt · ${rejectItems.length} từ chối)`, `Apply Actions (${advanceItems.length} advance · ${rejectItems.length} reject)`)
                : (advanceItems.length > 0
                  ? tr(`Thực hiện duyệt &amp; Gửi thông báo (${advanceItems.length})`, `Approve &amp; Notify (${advanceItems.length})`)
                  : tr(`Xác nhận từ chối &amp; Gửi phản hồi (${rejectItems.length})`, `Confirm Rejection &amp; Notify (${rejectItems.length})`))}
            </button>
          </div>
        </form>
      </div>
    ` : '';

    const filteredEmptyHtml = allApps.length > 0
      ? `<div class="jb-empty-state" role="status">
           <div class="jb-empty-ico">${icon('search','md')}</div>
           <h3>${tr('Không tìm thấy ứng viên phù hợp', 'No matching candidates found')}</h3>
           <p>${tr('Chưa có hồ sơ nào khớp với từ khóa hoặc bộ lọc giai đoạn đang chọn.', 'No applications match your current search or stage filter.')}</p>
           <button type="button" class="jb-outline-btn" data-action="reset-job-filters">${tr('Xóa bộ lọc', 'Clear filters')}</button>
         </div>`
      : empty(tr('Chưa có hồ sơ nào cho vị trí này.', 'No applications for this position yet.'));

    const renderCvBadge = a => {
      if (a.type === 'internal') {
        return `<span class="jb-doc-pill jb-doc-internal" title="${esc(tr('Ứng viên nội bộ sử dụng hồ sơ nhân sự sẵn có', 'Internal candidate uses existing HR record'))}">${icon('user','xs')}<span>${tr('Hồ sơ nội bộ', 'Internal Profile')}</span></span>`;
      }
      if (a.cv) {
        return `<span class="jb-doc-pill jb-doc-submitted" title="${esc(tr('Đã đính kèm tệp CV PDF', 'CV file attached'))}">${icon('checkCircle','xs')}<span>${tr('Đã nộp CV', 'CV Attached')}</span></span>`;
      }
      return `<span class="jb-doc-pill jb-doc-missing" title="${esc(tr('Ứng viên chưa nộp tệp CV', 'Missing CV attachment'))}">${icon('alert','xs')}<span>${tr('Thiếu CV', 'Missing CV')}</span></span>`;
    };

    const listHtml = apps.length ? `<div class="jb-table-wrap">
      <table class="jb-table">
        <thead>
          <tr>
            ${isRec ? `<th class="jb-th-check"><div class="jb-check-hit">${renderTriCheck('', '', '', '', true)}</div></th>` : ''}
            <th aria-sort="${sortMode==='name-asc'?'ascending':'none'}">
              <button type="button" class="jb-th-sort ${sortMode==='name-asc'?'is-sorted':''}" data-action="set-job-sort" data-sort="name-asc" title="${esc(tr('Sắp xếp theo tên ứng viên A–Z', 'Sort by candidate name A–Z'))}">
                <span>${tr('Ứng viên', 'Candidate')}</span>
                <span class="jb-th-sort-ind" aria-hidden="true">${sortMode==='name-asc'?'↑':'↕'}</span>
              </button>
            </th>
            <th>${tr('Giới thiệu bởi', 'Submitted by')}</th>
            <th>${tr('Giai đoạn', 'Stage')}</th>
            <th>${tr('Hồ sơ CV', 'CV File')}</th>
            <th aria-sort="${sortMode==='date-desc'?'descending':'none'}">
              <button type="button" class="jb-th-sort ${sortMode==='date-desc'?'is-sorted':''}" data-action="set-job-sort" data-sort="date-desc" title="${esc(tr('Sắp xếp theo ngày cập nhật mới nhất', 'Sort by newest update'))}">
                <span>${tr('Cập nhật', 'Updated')}</span>
                <span class="jb-th-sort-ind" aria-hidden="true">${sortMode==='date-desc'?'↓':'↕'}</span>
              </button>
            </th>
            <th class="jb-th-arrow"><span class="sr-only">${tr('Chi tiết', 'Details')}</span></th>
          </tr>
        </thead>
        <tbody>
          ${apps.map(a => {
            const dec = getDecision(a.id);
            const rowDecCls = dec === 'advance' ? 'jb-row-selected' : (dec === 'reject' ? 'jb-row-reject' : '');
            const st = getRecruitStatus(a);
            const stCls = stageClass(st.id);
            const ownerLabel = personName(a.owner);
            const candDisp = tx(a.candidate);
            const isActiveCand = !['hired', 'rejected'].includes(st.id);
            const lastDate = getLastDate(a);
            const { actLabel, noteText } = getLastActionInfo(a);
            const dateTip = `${actLabel} (${dateLabel(lastDate)})${noteText ? ' — ' + noteText : ''}`;
            return `
              <tr class="jb-row ${rowDecCls}" data-action="open-application" data-id="${a.id}" tabindex="0" aria-label="${esc(tr(`Mở hồ sơ ứng viên ${candDisp}`, `Open application for ${candDisp}`))}">
                ${isRec ? `
                  <td class="jb-td-check" data-label="${tr('Chọn', 'Select')}">
                    <div class="jb-check-hit">
                      ${renderTriCheck(a.id, a.candidate, dec)}
                    </div>
                  </td>
                ` : ''}
                <td class="jb-td-name" data-label="${tr('Ứng viên', 'Candidate')}">
                  <div class="jb-user-cell">
                    <span class="jb-avatar">
                      ${esc(initials(candDisp) || 'UV')}
                      ${isActiveCand ? `<span class="jb-online-dot" title="${esc(tr('Đang trong quy trình tuyển dụng', 'Active in pipeline'))}" aria-label="${esc(tr('Đang trong quy trình tuyển dụng', 'Active in pipeline'))}"></span>` : ''}
                    </span>
                    <div class="jb-user-meta">
                      <span class="jb-user-title">${esc(candDisp)}</span>
                      <span class="jb-user-sub num">#${esc(a.id)}</span>
                    </div>
                  </div>
                </td>
                <td class="jb-td-source" data-label="${tr('Giới thiệu bởi', 'Submitted by')}">
                  <span class="jb-source-owner">${esc(ownerLabel)}</span>
                </td>
                <td data-label="${tr('Giai đoạn', 'Stage')}">
                  <span class="jb-stage-pill ${stCls}">
                    <span class="jb-dot" aria-hidden="true"></span>
                    <span>${esc(st.label)}</span>
                  </span>
                </td>
                <td data-label="${tr('Hồ sơ CV', 'CV File')}">${renderCvBadge(a)}</td>
                <td class="jb-td-date" data-label="${tr('Cập nhật', 'Updated')}">
                  <div class="jb-date-cell">
                    <time class="jb-date-val num" datetime="${esc(lastDate || '')}" title="${esc(dateTip)}">${esc(dateLabel(lastDate))}</time>
                    ${canConfirmTrial(a) ? `<button type="button" class="jb-trial-btn" data-action="confirm-trial" data-id="${a.id}">${icon('check','xs')} ${tr('Qua thử việc', 'Pass Probation')}</button>` : ''}
                  </div>
                </td>
                <td class="jb-td-arrow" aria-hidden="true"></td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>` : filteredEmptyHtml;

    const hasAnyVisibleSelection = apps.some(a => !!getDecision(a.id));
    const cardHtml = apps.length ? `<div class="jb-card-grid ${hasAnyVisibleSelection ? 'has-selection' : ''}">
      ${apps.map(a => {
        const dec = getDecision(a.id);
        const cardDecCls = dec === 'advance' ? 'is-selected' : (dec === 'reject' ? 'is-selected-reject' : '');
        const st = getRecruitStatus(a);
        const stCls = stageClass(st.id);
        const ownerLabel = personName(a.owner);
        const candDisp = tx(a.candidate);
        const isActiveCand = !['hired', 'rejected'].includes(st.id);
        const specLabel = tx(a.specialty || job.department || job.title);
        const lastDate = getLastDate(a);
        const { actLabel, noteText } = getLastActionInfo(a);
        const fullActionNote = noteText ? `${actLabel}: ${noteText}` : actLabel;
        return `
          <article class="jb-cand-card ${cardDecCls}" data-action="open-application" data-id="${a.id}" tabindex="0" aria-label="${esc(tr(`Mở hồ sơ ứng viên ${candDisp}`, `Open application for ${candDisp}`))}">
            <div class="jb-card-top">
              <div class="jb-card-person">
                <span class="jb-avatar jb-avatar-lg">
                  ${esc(initials(candDisp) || 'UV')}
                  ${isActiveCand ? `<span class="jb-online-dot" title="${esc(tr('Đang trong quy trình tuyển dụng', 'Active in pipeline'))}" aria-label="${esc(tr('Đang trong quy trình tuyển dụng', 'Active in pipeline'))}"></span>` : ''}
                </span>
                <div class="jb-card-idblock">
                  <h3 class="jb-card-name">${esc(candDisp)}</h3>
                  <div class="jb-card-spec" title="${esc(specLabel)}">${esc(specLabel)}</div>
                  <div class="jb-card-sub num" title="${esc(tr('Cập nhật:', 'Updated:'))} ${esc(dateLabel(lastDate))}">#${esc(a.id)} · ${esc(dateLabel(lastDate))}</div>
                </div>
              </div>
              ${isRec ? `
                <div class="jb-card-check-wrap">
                  ${renderTriCheck(a.id, a.candidate, dec, 'jb-card-check')}
                </div>
              ` : ''}
            </div>
            <div class="jb-card-badges">
              <span class="jb-stage-pill ${stCls}">
                <span class="jb-dot" aria-hidden="true"></span>
                <span>${esc(st.label)}</span>
              </span>
              ${renderCvBadge(a)}
            </div>
            <div class="jb-card-source-row">
              <div class="jb-card-source">
                <span class="jb-source-by">${tr('Giới thiệu bởi:', 'Submitted by:')} <strong>${esc(ownerLabel)}</strong></span>
              </div>
              ${canConfirmTrial(a) ? `<button type="button" class="jb-trial-btn" data-action="confirm-trial" data-id="${a.id}">${icon('check','xs')} ${tr('Duyệt thử việc', 'Approve Probation')}</button>` : ''}
            </div>
            <div class="jb-card-note" title="${esc(fullActionNote)}">
              <span class="jb-note-act">${esc(actLabel)}:</span>
              <span class="jb-note-txt">${esc(noteText || tr('Đã tiếp nhận thông tin hồ sơ.', 'Application profile received.'))}</span>
            </div>
          </article>
        `;
      }).join('')}
    </div>` : filteredEmptyHtml;

    const allKanbanCols = RECRUIT_STATUSES.map(st => ({ id: st.id, label: st.label }));
    const auxColIds = new Set(['waiting', 'rejected']);
    const emptyAuxCols = allKanbanCols.filter(col => auxColIds.has(col.id) && !apps.some(a => getRecruitStatus(a).id === col.id));
    const visibleKanbanCols = state.kanbanHideEmptyAux
      ? allKanbanCols.filter(col => !(auxColIds.has(col.id) && !apps.some(a => getRecruitStatus(a).id === col.id)))
      : allKanbanCols;
    const nextTargetMap = { received: 'screening', screening: 'interview', waiting: 'screening', interview: 'probation', probation: 'hired' };
    const nextShortLabel = {
      screening: tr('Thẩm định', 'Screening'),
      interview: tr('Hẹn phỏng vấn', 'Interview'),
      probation: tr('Thử việc', 'Probation'),
      hired: tr('Đã tuyển', 'Hired')
    };

    const kanbanHtml = apps.length || stageFilter === 'all' ? `
      <div class="jb-kanban-wrap">
        ${emptyAuxCols.length > 0 ? `
          <div class="jb-kanban-bar">
            <span class="jb-kanban-summary">${tr(`Đang hiển thị <strong>${visibleKanbanCols.length}/${allKanbanCols.length}</strong> cột giai đoạn`, `Showing <strong>${visibleKanbanCols.length}/${allKanbanCols.length}</strong> stage columns`)}</span>
            <button type="button" class="jb-ctrl-btn" data-action="toggle-kanban-aux-cols">
              ${state.kanbanHideEmptyAux
                ? tr(`Hiện cột đã ẩn (${emptyAuxCols.length}: ${emptyAuxCols.map(c => c.label).join(', ')})`, `Show hidden (${emptyAuxCols.length}: ${emptyAuxCols.map(c => c.label).join(', ')})`)
                : tr(`Ẩn cột phụ trống (${emptyAuxCols.length})`, `Hide empty columns (${emptyAuxCols.length})`)}
            </button>
          </div>
        ` : ''}
        <div class="jobin-kanban" style="--jb-kanban-cols:${visibleKanbanCols.length}">
          ${visibleKanbanCols.map(col => {
            const colApps = apps.filter(a => getRecruitStatus(a).id === col.id);
            const colCls = stageClass(col.id);
            return `
              <section class="jobin-kanban-col ${colCls}" aria-label="${esc(tr(`Cột ${col.label} (${colApps.length} ứng viên)`, `Column ${col.label} (${colApps.length})` ))}">
                <header class="jobin-kanban-head">
                  <div class="row gap8 items-center minw0">
                    <span class="jb-dot" aria-hidden="true"></span>
                    <strong class="jobin-kanban-title">${esc(col.label)}</strong>
                  </div>
                  <span class="jb-tab-count num">${colApps.length}</span>
                </header>
                <div class="jobin-kanban-cards">
                  ${colApps.length ? colApps.map(a => {
                    const dec = getDecision(a.id);
                    const kDecCls = dec === 'advance' ? 'is-selected' : (dec === 'reject' ? 'is-selected-reject' : '');
                    const nextSt = nextTargetMap[col.id];
                    const nextLabel = nextSt ? (nextShortLabel[nextSt] || getRecruitStatus(nextSt).label) : '';
                    const isLoading = state.advancingAppId === a.id;
                    const ownerLabel = personName(a.owner);
                    const candDisp = tx(a.candidate);
                    const specLabel = tx(a.specialty || job.department || job.title);
                    const { actLabel, noteText } = getLastActionInfo(a);
                    const fullActionNote = noteText ? `${actLabel}: ${noteText}` : actLabel;
                    return `
                      <div class="jobin-k-card ${kDecCls}" data-action="open-application" data-id="${a.id}" tabindex="0" title="${esc(fullActionNote)}" aria-label="${esc(tr(`Mở hồ sơ ${candDisp}`, `Open application ${candDisp}`))}">
                        <div class="jobin-k-top">
                          <span class="jobin-k-source">${esc(ownerLabel)}</span>
                          ${isRec ? `
                            <div class="jb-k-check-wrap">
                              ${renderTriCheck(a.id, a.candidate, dec)}
                            </div>
                          ` : ''}
                        </div>
                        <div class="jobin-k-name">${esc(candDisp)}</div>
                        <div class="jobin-k-dept" title="${esc(specLabel)}">${esc(specLabel)}</div>
                        <div class="jobin-k-source" title="${a.type==='internal' ? tr('Ứng tuyển nội bộ', 'Internal Apply') : tr('Giới thiệu bởi: ', 'Referred by: ') + esc(ownerLabel)}">
                          ${a.type==='internal' ? tr('Ứng tuyển nội bộ', 'Internal Apply') : `${tr('Giới thiệu bởi:', 'Referred by:')} <strong>${esc(ownerLabel)}</strong>`}
                        </div>
                        ${isRec && nextSt ? `
                          <div class="jobin-k-actions">
                            <button type="button" class="jb-k-advance-btn ${isLoading?'is-loading':''}" data-action="quick-advance-status" data-id="${a.id}" data-target="${nextSt}" ${isLoading?'disabled':''} title="${esc(tr(`Chuyển sang giai đoạn: ${nextLabel}`, `Move to: ${nextLabel}`))}" aria-label="${esc(tr(`Chuyển ${candDisp} sang giai đoạn ${nextLabel}`, `Move ${candDisp} to ${nextLabel}`))}">
                              ${isLoading
                                ? `<span class="jb-spinner" aria-hidden="true"></span><span>${tr('Đang chuyển…', 'Moving…')}</span>`
                                : `<span>${tr('Chuyển', 'Move')}</span><span aria-hidden="true">→</span><strong>${esc(nextLabel)}</strong>`}
                            </button>
                          </div>
                        ` : ''}
                      </div>
                    `;
                  }).join('') : `
                    <div class="jb-k-empty">
                      ${icon('inbox','sm')}
                      <span>${tr('Chưa có ứng viên', 'No candidates')}</span>
                    </div>
                  `}
                </div>
              </section>
            `;
          }).join('')}
        </div>
      </div>
    ` : filteredEmptyHtml;

    const activeChips = [];
    if (stageFilter !== 'all') activeChips.push({ key: 'stage', label: tr('Giai đoạn: ', 'Stage: ') + getRecruitStatus(stageFilter).label });
    if (typeFilter !== 'all') activeChips.push({ key: 'type', label: tr('Nguồn: ', 'Source: ') + (typeFilter === 'internal' ? tr('Nội bộ', 'Internal') : tr('Giới thiệu ngoài', 'External Referral')) });
    if (searchQ) activeChips.push({ key: 'search', label: tr('Từ khóa: ', 'Keyword: ') + rawSearch });
    if (sortMode !== 'date-desc') activeChips.push({ key: 'sort', label: tr('Sắp xếp: Tên A–Z', 'Sort: Name A–Z') });
    const hasAnyFilter = activeChips.length > 0;

    return `
      <div class="subpage-container jb-shell${tab === 'info' ? ' jb-shell-info' : ''}">
        <!-- Header Row -->
        <header class="jb-row-header">
          <div class="jb-header-left">
            <button type="button" class="jb-icon-btn" data-action="navigate" data-route="recruitment" title="${esc(tr('Quay lại danh sách vị trí', 'Back to openings'))}" aria-label="${esc(tr('Quay lại danh sách vị trí', 'Back to openings'))}">${icon('left','sm')}</button>
            <div class="jb-title-switch-wrap">
              <h1 class="jb-job-title">
                <button type="button" class="jb-title-trigger" data-action="toggle-job-switcher" aria-haspopup="listbox" aria-expanded="${state.jobSwitcherOpen?'true':'false'}" title="${esc(tr('Bấm để chuyển nhanh vị trí tuyển dụng', 'Click to switch job opening'))}">
                  <span>${esc(tx(job.title))}</span>
                  <span class="jb-title-caret" aria-hidden="true">${icon('chevron','xs')}</span>
                </button>
              </h1>
              ${state.jobSwitcherOpen ? `
                <div class="jb-title-menu" role="listbox" aria-label="${esc(tr('Chọn vị trí tuyển dụng', 'Choose job opening'))}">
                  ${jobs.map((j, i) => {
                    const cnt = i === idx ? allApps.length : visibleApplications().filter(a => a.job === i).length;
                    const isCur = i === idx;
                    return `
                      <button type="button" class="jb-title-option ${isCur?'is-active':''}" role="option" aria-selected="${isCur?'true':'false'}" data-action="pick-job-switcher" data-index="${i}">
                        <span class="jb-title-opt-main">
                          <strong>${esc(tx(j.title))}</strong>
                          <small>${esc(tx(j.department))} · ${j.status==='closed'?tr('Đã đóng','Closed'):tr('Đang tuyển','Hiring')}</small>
                        </span>
                        <span class="jb-tab-count num">${cnt} ${tr('ứng viên', 'apps')}</span>
                      </button>
                    `;
                  }).join('')}
                </div>
              ` : ''}
            </div>
            <span class="jb-count-pill num" title="${esc(tr(`Tổng cộng ${allApps.length} hồ sơ ứng tuyển vào vị trí ${tx(job.title)}`, `${allApps.length} applications for ${tx(job.title)}`))}">${allApps.length} ${tr('ứng viên', 'apps')}</span>
            <span class="jb-status-tag ${job.status==='closed'?'is-closed':'is-open'}">
              <span class="jb-status-dot" aria-hidden="true"></span>
              <span>${job.status==='closed'?tr('Đã đóng','Closed'):(isJobExpired(job)?S.recruitment.expired:tr('Đang tuyển','Hiring'))}</span>
            </span>
          </div>
          <div class="jb-header-right">
            <button type="button" class="jb-icon-btn ${tab==='info'?'is-active':''}" data-action="set-job-detail-tab" data-tab="${tab==='info'?'pipeline':'info'}" title="${esc(tr('Thông tin chi tiết vị trí', 'Job Details'))}" aria-label="${esc(tr('Thông tin chi tiết vị trí', 'Job Details'))}" aria-pressed="${tab==='info'?'true':'false'}">${icon('info','sm')}</button>
            ${isRec ? `<button type="button" class="jb-btn-secondary-quiet" data-action="toggle-job-status" data-index="${idx}" title="${esc(job.status==='closed'?tr('Mở nhận hồ sơ trở lại','Reopen applications'):tr('Tạm đóng nhận hồ sơ mới','Pause applications'))}">${job.status==='closed'?tr('Mở lại vị trí','Reopen Position'):tr('Đóng vị trí','Close Position')}</button>` : ''}
            ${(isRec && !isJobExpired(job)) ? `<button type="button" class="jb-primary-btn" data-action="refer-job" data-index="${idx}">${icon('plus','xs')} <span>${tr('Thêm ứng viên', 'Add Applicant')}</span></button>` : ''}
          </div>
        </header>

        ${tab === 'info' ? `
          <div class="panel panel-pad mt16">
            <div class="between wrap gap12 mb12">
              <h2>${esc(tx(job.title))}</h2>
              <button type="button" class="btn ghost" data-action="set-job-detail-tab" data-tab="pipeline">${icon('left','xs')} ${tr('Quay lại Pipeline ứng viên', 'Back to Candidate Pipeline')}</button>
            </div>
            <p class="muted mt8">${esc(tx(job.description))}</p>
            <dl class="detail-facts mt20">
              <dt>${tr('Bộ phận', 'Department')}</dt><dd>${esc(tx(job.department))}</dd>
              <dt>${tr('Thời gian làm việc', 'Work Schedule')}</dt><dd>${esc(tx(job.schedule))}</dd>
              <dt>${esc(S.recruitment.field)}</dt><dd>${esc(tx(job.field || tr('Vận hành & Kỹ thuật nhà máy', 'Plant Operations & Engineering')))}</dd>
              <dt>${esc(S.recruitment.workLocation)}</dt><dd>${esc(tx(job.workLocation || 'KCN Protrade, Bến Cát'))}</dd>
              <dt>${esc(S.recruitment.educationReq)}</dt><dd>${esc(tx(job.educationReq || tr('Trung cấp / Cao đẳng trở lên', 'Vocational / College degree or higher')))}</dd>
              <dt>${tr('Hạn nộp hồ sơ', 'Application Deadline')}</dt><dd class="num">${esc(job.deadline || '31/12/2026')}</dd>
              <dt>${tr('Số lượng chỉ tiêu', 'Target Headcount')}</dt><dd class="num">${tr(`Đã tuyển ${hiredCount}/${openings}`, `Hired ${hiredCount}/${openings}`)}</dd>
            </dl>
          </div>
        ` : `
          <!-- Meta Info Bar -->
          <div class="jb-meta-bar">
            <div class="jb-meta-group">
              <span class="jb-meta-item">
                <span class="jb-meta-lbl">${tr('Phân xưởng', 'Department')}</span>
                <strong class="jb-meta-val">${esc(tx(job.department))}</strong>
              </span>
              <span class="jb-meta-item" title="${esc(tr(`Tiến độ tuyển dụng: đã tuyển ${hiredCount} trên ${openings} chỉ tiêu`, `Hiring progress: ${hiredCount} of ${openings} filled`))}">
                <span class="jb-meta-lbl">${tr('Chỉ tiêu', 'Headcount')}</span>
                <strong class="jb-meta-val num">${tr(`Đã tuyển ${hiredCount}/${openings}`, `Hired ${hiredCount}/${openings}`)}</strong>
                <span class="jb-quota-bar" role="progressbar" aria-valuenow="${hiredCount}" aria-valuemin="0" aria-valuemax="${openings}" aria-label="${esc(tr(`Đã tuyển ${hiredCount} trên ${openings} chỉ tiêu`, `Hired ${hiredCount} of ${openings}`))}">
                  <span class="jb-quota-fill" style="width:${quotaPct}%"></span>
                </span>
              </span>
              <span class="jb-meta-item ${isDeadlineUrgent?'is-urgent':''}" title="${esc(deadlineHint)}">
                ${isDeadlineUrgent ? icon('alert','xs') : ''}
                <span class="jb-meta-lbl">${tr('Hạn nộp', 'Deadline')}</span>
                <strong class="jb-meta-val num">${esc(job.deadline || '31/12/2026')}${isDeadlineUrgent ? (deadlineDaysLeft < 0 ? tr(' (Quá hạn)', ' (Overdue)') : tr(` (Còn ${deadlineDaysLeft} ngày)`, ` (${deadlineDaysLeft}d left)`)) : ''}</strong>
              </span>
            </div>
            ${hasAnyFilter ? `
              <div class="jb-active-chips" aria-label="${esc(tr('Bộ lọc đang áp dụng', 'Active filters'))}">
                ${activeChips.map(c => `
                  <span class="jb-chip">
                    <span>${esc(c.label)}</span>
                    <button type="button" class="jb-chip-x" data-action="clear-job-chip" data-chip="${c.key}" aria-label="${esc(tr(`Bỏ lọc ${c.label}`, `Remove ${c.label}`))}" title="${esc(tr('Bỏ lọc', 'Remove filter'))}">×</button>
                  </span>
                `).join('')}
              </div>
            ` : ''}
          </div>

          <!-- Single-Row Toolbar -->
          <div class="jb-row-toolbar">
            <div class="jb-toolbar-left">
              <div class="jb-search">
                <span class="jb-search-ico" aria-hidden="true">${icon('search','xs')}</span>
                <input id="recruit-search" type="search" placeholder="${esc(tr('Tìm ứng viên…', 'Search applicants…'))}" value="${esc(rawSearch)}" aria-label="${esc(tr('Tìm ứng viên theo tên, mã hồ sơ hoặc chuyên môn', 'Search applicants by name, ID, or specialty'))}">
                ${rawSearch ? `<button type="button" class="jb-search-clear" data-action="clear-recruit-search" aria-label="${esc(tr('Xóa nội dung tìm kiếm', 'Clear search'))}" title="${esc(tr('Xóa tìm kiếm', 'Clear search'))}">×</button>` : ''}
              </div>
              <select id="recruit-filter-type" class="jb-filter-select" aria-label="${esc(tr('Lọc theo nguồn ứng viên', 'Filter by source'))}">
                <option value="all">${tr('Nguồn: Tất cả', 'Source: All')}</option>
                <option value="internal" ${typeFilter==='internal'?'selected':''}>${tr('Ứng tuyển nội bộ', 'Internal Apply')}</option>
                <option value="external" ${typeFilter==='external'?'selected':''}>${tr('Giới thiệu ngoài', 'External Referral')}</option>
              </select>
              <button type="button" class="jb-ctrl-btn ${sortMode!=='date-desc'?'is-active':''}" data-action="cycle-job-sort" title="${esc(tr('Đổi thứ tự sắp xếp danh sách', 'Toggle sort order'))}" aria-label="${esc(tr('Đang sắp xếp:', 'Sorted by:'))} ${sortMode==='name-asc'?tr('Tên A đến Z','Name A to Z'):tr('Mới nhất','Newest')}">
                <span>${sortMode === 'name-asc' ? tr('↑ Tên A–Z', '↑ Name A–Z') : tr('↓ Mới nhất', '↓ Newest')}</span>
              </button>
              <button type="button" class="jb-icon-btn ${hasAnyFilter?'is-active':''}" data-action="reset-job-filters" title="${esc(tr('Đặt lại bộ lọc và sắp xếp', 'Reset filters & sort'))}" aria-label="${esc(tr('Đặt lại bộ lọc và sắp xếp', 'Reset filters & sort'))}">
                <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 8a5.5 5.5 0 1 0 1.4-3.7L2.5 5.5"/><path d="M2.5 2.5v3h3"/></svg>
              </button>
            </div>
            <div class="jb-toolbar-right">
              <div class="jb-view-switch" role="group" aria-label="${esc(tr('Chế độ hiển thị hồ sơ', 'Application view mode'))}">
                <button type="button" class="jb-view-btn ${viewMode==='list'?'is-active':''}" data-action="set-recruit-view" data-view="list" aria-pressed="${viewMode==='list'?'true':'false'}">
                  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 3.5h12M2 8h12M2 12.5h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
                  <span>${tr('Bảng', 'Table')}</span>
                </button>
                <button type="button" class="jb-view-btn ${viewMode==='card'?'is-active':''}" data-action="set-recruit-view" data-view="card" aria-pressed="${viewMode==='card'?'true':'false'}">
                  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="2" y="2.5" width="5" height="4.5" rx="1" stroke="currentColor" stroke-width="1.4" fill="none"/><rect x="9" y="2.5" width="5" height="4.5" rx="1" stroke="currentColor" stroke-width="1.4" fill="none"/><rect x="2" y="9" width="5" height="4.5" rx="1" stroke="currentColor" stroke-width="1.4" fill="none"/><rect x="9" y="9" width="5" height="4.5" rx="1" stroke="currentColor" stroke-width="1.4" fill="none"/></svg>
                  <span>${tr('Thẻ', 'Cards')}</span>
                </button>
                <button type="button" class="jb-view-btn ${viewMode==='kanban'?'is-active':''}" data-action="set-recruit-view" data-view="kanban" aria-pressed="${viewMode==='kanban'?'true':'false'}">
                  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="2" y="2.5" width="3.2" height="11" rx="0.8" stroke="currentColor" stroke-width="1.3" fill="none"/><rect x="6.4" y="2.5" width="3.2" height="8" rx="0.8" stroke="currentColor" stroke-width="1.3" fill="none"/><rect x="10.8" y="2.5" width="3.2" height="9.5" rx="0.8" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>
                  <span>Kanban</span>
                </button>
              </div>
            </div>
          </div>

          <!-- Sticky Underline Stage Tabs -->
          <div class="jb-stage-tabs-sticky">
            <div class="jb-stage-tabs-fade-wrap">
              <div class="jb-stage-tabs" role="tablist" aria-label="${esc(tr('Lọc theo giai đoạn tuyển dụng', 'Filter by stage'))}">
                <button type="button" class="jb-stage-tab ${stageFilter==='all'?'is-active':''}" role="tab" aria-selected="${stageFilter==='all'?'true':'false'}" data-action="set-job-stage-filter" data-stage="all">
                  <span>${S.common.all}</span>
                  <span class="jb-tab-count num">${allApps.length}</span>
                </button>
                ${RECRUIT_STATUSES.map(st => {
                  const cnt = allApps.filter(a => getRecruitStatus(a).id === st.id).length;
                  const isAct = stageFilter === st.id;
                  return `
                    <button type="button" class="jb-stage-tab ${stageClass(st.id)} ${isAct?'is-active':''} ${cnt===0 && !isAct?'is-zero':''}" role="tab" aria-selected="${isAct?'true':'false'}" data-action="set-job-stage-filter" data-stage="${st.id}">
                      <span class="jb-dot" aria-hidden="true"></span>
                      <span>${esc(st.label)}</span>
                      <span class="jb-tab-count num">${cnt}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
          </div>

          ${viewMode === 'kanban' ? kanbanHtml : (viewMode === 'card' ? cardHtml : listHtml)}
          ${bulkHtml}
        `}
      </div>
    `;
  }

  function submitBulkRecruit(form) {
    const u = currentUser();
    const jobs = getJobs();
    const idx = Number(form.dataset.job);
    const job = jobs[idx];
    if (!u || !recruiter(u) || !job) return toast(S.common.denied, true);

    const fd = new FormData(form);
    const decisions = state.appDecisions && typeof state.appDecisions === 'object' ? state.appDecisions : {};
    const allAppsList = (db.applications || []).filter(recruitIsOpen);
    const advanceApps = allAppsList.filter(a => decisions[a.id] === 'advance');
    const rejectApps = allAppsList.filter(a => decisions[a.id] === 'reject');
    if (!advanceApps.length && !rejectApps.length) return toast(tr('Vui lòng tích chọn ít nhất 1 ứng viên.', 'Please select at least 1 candidate.'), true);

    const fillVars = (tpl, cand, stageLbl, jobTitleText) => String(tpl || '')
      .replace(/\{Ứng viên\}|\{Candidate\}/g, tx(cand))
      .replace(/\{Vị trí\}|\{Position\}/g, tx(jobTitleText || job.title))
      .replace(/\{Giai đoạn\}|\{Stage\}/g, stageLbl || '');

    const targetStage = String(fd.get('targetStage') || 'next');
    if (!['next','screening','interview','probation','hired'].includes(targetStage) ||
        (targetStage === 'hired' && !advanceApps.every(a => canConfirmTrial(a, u)))) return formError(form, tr('Chỉ xác nhận tuyển sau bước thử việc.', 'Hiring can only be confirmed after probation.'));
    const statusToStep = { received: 0, screening: 1, waiting: 1, interview: 2, probation: 3, hired: 4, rejected: 1 };

    let advancedCount = 0;
    let skippedHiredCount = 0;
    if (advanceApps.length > 0) {
      const advJobIds = [...new Set(advanceApps.map(a => a.job))];
      const fallbackAdvJobTitle = advJobIds.length === 1 && jobs[advJobIds[0]] ? jobs[advJobIds[0]].title : tr('{Vị trí}', '{Position}');
      const posTpl = String(fd.get('approvedMessage') || defaultBulkApprovedMsg(targetStage, fallbackAdvJobTitle));
      advanceApps.forEach(a => {
        const candJobTitle = jobs[a.job] ? jobs[a.job].title : job.title;
        const from = a.status || getRecruitStatus(a).id;
        if (targetStage === 'next' && from === 'hired') {
          skippedHiredCount++;
          return;
        }
        const resolvedStage = targetStage === 'next' ? getNextRecruitStageId(a) : targetStage;
        const resolvedSt = getRecruitStatus(resolvedStage);
        const msg = fillVars(posTpl, a.candidate, resolvedSt.label, candJobTitle);
        a.status = resolvedStage;
        if (statusToStep[resolvedStage] !== undefined) a.step = statusToStep[resolvedStage];
        if (resolvedStage === 'hired') {
          a.trialConfirmed = true;
          a.trialConfirmedBy = u.id;
          a.trialConfirmedOn = ENV.businessDate;
        }
        a.lastNotice = msg;
        a.history = a.history || [];
        a.history.push({ at: ENV.businessDate, by: u.id, action: 'change_status', from, to: resolvedStage, note: msg });
        notify(a.owner, msg, 'recruitment', a.id, 'application');
        advancedCount++;
      });
    }

    if (rejectApps.length > 0) {
      const rejJobIds = [...new Set(rejectApps.map(a => a.job))];
      const fallbackRejJobTitle = rejJobIds.length === 1 && jobs[rejJobIds[0]] ? jobs[rejJobIds[0]].title : tr('{Vị trí}', '{Position}');
      const rejTpl = String(fd.get('rejectedMessage') || defaultBulkRejectedMsg(fallbackRejJobTitle));
      rejectApps.forEach(a => {
        const candJobTitle = jobs[a.job] ? jobs[a.job].title : job.title;
        const from = a.status || getRecruitStatus(a).id;
        const msg = fillVars(rejTpl, a.candidate, getRecruitStatus('rejected').label, candJobTitle);
        a.status = 'rejected';
        a.rejected = true;
        a.rejectionReason = msg;
        a.lastNotice = msg;
        a.history = a.history || [];
        a.history.push({ at: ENV.businessDate, by: u.id, action: 'reject', from, to: 'rejected', note: msg });
        notify(a.owner, msg, 'recruitment', a.id, 'application');
      });
    }

    let unselectedRejectedCount = 0;
    if (advanceApps.length > 0 && fd.has('notifyUnselected')) {
      const currentJobApps = allAppsList.filter(a => a.job === idx);
      const unselTpl = String(fd.get('unselectedMessage') || defaultBulkRejectedMsg(job.title));
      const unselected = currentJobApps.filter(a => !decisions[a.id] && !['hired', 'rejected'].includes(getRecruitStatus(a).id));
      unselected.forEach(a => {
        const from = a.status || getRecruitStatus(a).id;
        const msg = fillVars(unselTpl, a.candidate, getRecruitStatus('rejected').label, job.title);
        a.status = 'rejected';
        a.rejected = true;
        a.rejectionReason = msg;
        a.lastNotice = msg;
        a.history = a.history || [];
        a.history.push({ at: ENV.businessDate, by: u.id, action: 'reject', from, to: 'rejected', note: msg });
        notify(a.owner, msg, 'recruitment', a.id, 'application');
        unselectedRejectedCount++;
      });
    }

    state.appDecisions = {};
    state.selectedApps = [];
    persist();
    renderPage(true);

    const parts = [];
    if (advancedCount > 0) {
      parts.push(targetStage === 'next'
        ? tr(`tiến +1 bước cho ${advancedCount} hồ sơ theo lộ trình`, `advanced ${advancedCount} applications by +1 stage`)
        : tr(`duyệt ${advancedCount} hồ sơ sang "${getRecruitStatus(targetStage).label}"`, `moved ${advancedCount} applications to "${getRecruitStatus(targetStage).label}"`));
    }
    const totalRej = rejectApps.length + unselectedRejectedCount;
    if (totalRej) parts.push(tr(`gửi từ chối lịch sự tới ${totalRej} hồ sơ`, `sent polite rejection to ${totalRej} applications`));
    if (parts.length) {
      toast(tr(`Đã ${parts.join(' và ')}${skippedHiredCount ? ` (${skippedHiredCount} hồ sơ Đã tuyển giữ nguyên)` : ''}.`, `Completed: ${parts.join(' & ')}${skippedHiredCount ? ` (${skippedHiredCount} already hired kept unchanged)` : ''}.`));
    } else if (skippedHiredCount > 0) {
      toast(tr(`${skippedHiredCount} hồ sơ đã ở mốc Đã tuyển nên được giữ nguyên.`, `${skippedHiredCount} already hired and kept unchanged.`));
    }
    playSound();
  }
  function applicationStatusBadge(a) {
    const st = getRecruitStatus(a);
    return `<span class="badge ${st.cls}">${icon(st.icon,'sm')}${st.label}</span>`;
  }

