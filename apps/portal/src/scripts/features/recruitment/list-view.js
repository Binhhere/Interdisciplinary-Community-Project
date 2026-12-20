  function renderRecruitSubnav(u, isManager, activeTab, isMobile, opts = {}) {
    const tabs = [
      { key: 'jobs', label: S.recruitment.talentPoolTabJobs, mobileLabel: S.recruitment.talentPoolTabJobs, icon: 'briefcase' },
      { key: 'pool', label: S.recruitment.talentPool, mobileLabel: S.recruitment.talentPool, icon: 'inbox' },
      ...(isManager ? [{ key: 'manage', label: S.recruitment.talentPoolTabManage, mobileLabel: tr('Quản lý', 'Manage'), icon: 'chart' }] : [])
    ];
    if (isMobile) {
      return `
        <div class="m-seg-wrap" role="tablist" aria-label="${esc(tr('Phân mục Tuyển dụng', 'Recruitment Sections'))}">
          ${tabs.map(t => `<button type="button" class="m-seg-btn ${activeTab === t.key ? 'is-active' : ''}" data-action="set-recruit-subtab" data-tab="${t.key}" role="tab" aria-selected="${activeTab === t.key ? 'true' : 'false'}">${esc(t.mobileLabel)}</button>`).join('')}
        </div>
      `;
    }
    const canPostJob = u && recruiter(u);
    const jobs = opts.jobs || [];
    const deptFilter = opts.deptFilter || 'all';
    let rightActions = '';
    if (activeTab === 'jobs') {
      const countText = typeof opts.jobsCount === 'number' ? `<span class="small muted num">${tr(`${opts.jobsCount} vị trí đang mở`, `${opts.jobsCount} open positions`)}</span>` : '';
      rightActions = `${countText}${renderDeptFilterSelect(jobs, deptFilter)}`;
    } else if (activeTab === 'pool') {
      const isHr = hrStaff(u);
      const countText = isHr && typeof opts.poolCount === 'number' ? `<span class="small muted num">${tr(`${opts.poolCount} hồ sơ`, `${opts.poolCount} profiles`)}</span>` : '';
      const deptSel = isHr ? renderRecruitDeptOptions(opts.poolDeptOptions || [], deptFilter) : '';
      rightActions = `${countText}${deptSel}${btn(S.recruitment.talentPoolNew, 'open-talent-pool-new', 'plus', 'primary')}`;
    } else if (activeTab === 'manage') {
      rightActions = `${hrStaff(u) ? btn(S.recruitment.exportAll, 'export-recruitment-csv', 'download', 'ghost') : ''}${canPostJob ? btn(tr('Đăng vị trí mới', 'Post Opening'), 'open-new-job', 'plus', 'primary') : ''}`;
    }
    return `
      <div class="tickets-page-header mb20">
        <nav class="subpage-nav-pills tickets-subnav" aria-label="${esc(tr('Phân mục Tuyển dụng', 'Recruitment Sections'))}">
          ${tabs.map(t => `<button type="button" class="subpage-pill${activeTab === t.key ? ' active' : ''}" data-action="set-recruit-subtab" data-tab="${t.key}"${activeTab === t.key ? ' aria-current="page"' : ''}>${icon(t.icon, 'sm')}${esc(t.label)}</button>`).join('')}
        </nav>
        ${rightActions ? `<div class="tickets-header-actions row gap8 items-center wrap">${rightActions}</div>` : ''}
      </div>
    `;
  }

  function renderRecruitment() {
    const u = currentUser();
    const canPostJob = u && recruiter(u);
    const isManager = u && (recruiter(u) || hrStaff(u) || ['HR_MANAGER','GENERAL_DIRECTOR'].includes(u.role));
    const validTabs = isManager ? ['jobs', 'pool', 'manage'] : ['jobs', 'pool'];
    const defaultTab = isManager ? 'manage' : 'jobs';
    const activeTab = validTabs.includes(state.recruitSubTab) ? state.recruitSubTab : defaultTab;
    const jobs = getJobs();
    const allApps = visibleApplications();
    const requestedDept = state.recruitDeptFilter || 'all';
    const isMob = typeof isMobileShell === 'function' && isMobileShell();

    // 1. TAB KHO HỒ SƠ (Chung cho tất cả: nhân viên xem hồ sơ của mình, HR xem kho chung & xóa)
    if (activeTab === 'pool') {
      const allPool = db?.talentPool || [];
      const isHr = hrStaff(u);
      const poolDeptOptions = isHr ? talentPoolDeptOptions(allPool) : [];
      const deptFilter = poolDeptOptions.some(option => option.value === requestedDept) ? requestedDept : 'all';
      const items = isHr
        ? allPool.filter(profile => deptFilter === 'all' || talentPoolDeptValue(profile) === deptFilter)
        : allPool.filter(profile => profile.owner === u?.id);
      if (isMob) {
        return `
          <div class="m-page m-has-fab">
            ${mTopbar({
              title: S.nav.recruitment,
              subRowHtml: renderRecruitSubnav(u, isManager, activeTab, true)
            })}
            ${renderTalentPoolSection(u, true, items, deptFilter, poolDeptOptions)}
            ${mFab({ label: S.recruitment.talentPoolNew, iconName: 'plus', action: 'open-talent-pool-new' })}
          </div>
        `;
      }
      return `
        <div class="tickets-page-container">
          ${renderRecruitSubnav(u, isManager, activeTab, false, { deptFilter, poolDeptOptions, poolCount: items.length })}
          ${renderTalentPoolSection(u, false, items, deptFilter, poolDeptOptions)}
        </div>
      `;
    }

    // A department selected in Candidate Pool may not have a job posting.
    const deptFilter = jobs.some(job => job.department === requestedDept) ? requestedDept : 'all';

    // 2. TAB TUYỂN DỤNG (POV áp dụng cho TẤT CẢ role, kể cả A-B-C-D: xem vị trí mở, tự ứng tuyển / giới thiệu & hồ sơ của tôi)
    if (activeTab === 'jobs' || !isManager) {
      const myApps = u ? allApps.filter(a => a.owner === u.id) : [];
      const employeeTable = myApps.length ? `<div class="jb-table-wrap employee-applications">
        <table class="jb-table">
          <thead>
            <tr>
              <th>${tr('Ứng viên', 'Candidate')}</th>
              <th>${S.recruitment.position}</th>
              <th>${S.common.date}</th>
              <th>${tr('Giai đoạn', 'Stage')}</th>
              <th>${tr('Phản hồi từ HR', 'HR Update')}</th>
            </tr>
          </thead>
          <tbody>
            ${myApps.map(a => {
              const lastNote = tx(a.lastNotice || (a.history && a.history.length ? a.history[a.history.length - 1].note : '') || tr('Đang theo dõi', 'Tracking'));
              const st = getRecruitStatus(a);
              const candName = tx(a.candidate);
              return `
              <tr class="clickable" data-action="open-application" data-id="${a.id}" tabindex="0" aria-label="${esc(candName)}">
                <td data-label="${tr('Ứng viên', 'Candidate')}" class="employee-applicant">
                  <div class="jb-cand-cell">
                    <span class="jb-mini-avatar">${esc(initials(candName) || 'UV')}</span>
                    <div class="min-w-0">
                      <strong class="jb-cand-name">${esc(candName)}</strong>
                      <div class="small muted">${a.type === 'internal' ? S.recruitment.internal : S.recruitment.external}${a.type === 'external' && !a.cv ? ` · <strong style="color:var(--st-red-fg)">${S.recruitment.missingDoc}</strong>` : ''}</div>
                    </div>
                  </div>
                </td>
                <td data-label="${S.recruitment.position}">${esc(tx(jobs[a.job]?.title || ''))}</td>
                <td data-label="${S.common.date}" class="num small muted">${shortDate(a.date)}</td>
                <td data-label="${tr('Giai đoạn', 'Stage')}"><span class="jb-stage-pill ${st.cls}">${icon(st.icon, 'xs employee-application-stage-icon')}${esc(st.label)}</span></td>
                <td data-label="${tr('Phản hồi từ HR', 'HR Update')}" class="small muted employee-application-note">${esc(lastNote)}</td>
              </tr>
            `;
            }).join('')}
          </tbody>
        </table>
      </div>` : empty(tr('Bạn chưa nộp hoặc giới thiệu hồ sơ nào.', 'You have not submitted or referred any applications yet.'));

      const openJobs = jobs.map((j, i) => ({ j, i })).filter(({ j }) => !isJobExpired(j) && (deptFilter === 'all' || j.department === deptFilter));
      const jobsDesignClass = isManager ? '' : ' recruit-employee-jobs';
      if (isMob) {
        return `
          <div class="m-page${jobsDesignClass}">
            ${mTopbar({
              title: S.nav.recruitment,
              subRowHtml: renderRecruitSubnav(u, isManager, activeTab, true)
            })}
            <div class="m-pad" style="background:var(--surface);border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
              <strong style="font-size:13px">${tr(`${openJobs.length} vị trí đang tuyển`, `${openJobs.length} open positions`)}</strong>
              ${renderDeptFilterSelect(jobs, deptFilter)}
            </div>
            <div class="m-pad stack gap10">
              ${openJobs.length ? openJobs.map(({ j, i }) => `
                <article class="panel panel-pad stack gap8 recruit-overview-open-job">
                  <h3>${esc(tx(j.title))}</h3>
                  <div class="between items-center gap8">
                    <span class="caption muted">${esc(tx(j.department))}</span>
                    <span class="badge st-green nowrap">${j.openings ? tr(j.openings + ' chỉ tiêu', j.openings + (j.openings > 1 ? ' openings' : ' opening')) : S.recruitment.openings}</span>
                  </div>
                  <p class="small muted m0">${esc(tx(j.description))}</p>
                  ${renderRecruitOverviewCriteria(j)}
                  ${j.deadline ? `<span class="caption muted num">${tr('Hạn nộp:', 'Deadline:')} ${esc(j.deadline)}</span>` : ''}
                  <div class="row gap8 mt4">
                    <button type="button" class="btn primary grow" data-action="apply-job" data-index="${i}">${tr('Tự ứng tuyển', 'Self-Apply')}</button>
                    <button type="button" class="btn ghost grow" data-action="refer-job" data-index="${i}">${tr('Giới thiệu', 'Refer')}</button>
                  </div>
                </article>
              `).join('') : mEmptyState({ iconName: 'briefcase', title: tr('Chưa có vị trí đang mở', 'No open positions') })}
            </div>
            <div class="m-section-gap"></div>
            <div class="m-section-head"><h3>${tr(`Hồ sơ của tôi (${myApps.length})`, `My Submissions (${myApps.length})`)}</h3></div>
            <div class="m-flat-list">
              ${myApps.length ? myApps.map(a => {
                const st = getRecruitStatus(a);
                return mFlatRow({
                  code: `#${a.id} · ${a.type === 'internal' ? tr('Nội bộ', 'Internal') : tr('Giới thiệu', 'Referral')}`,
                  title: `${tx(a.candidate)} · ${tx(jobs[a.job]?.title || '')}`,
                  badgeHtml: `<span class="badge ${esc(st.cls)} nowrap">${esc(st.label)}</span>`,
                  metaLeft: tx(a.lastNotice || tr('Đang theo dõi', 'Tracking')),
                  metaRight: shortDate(a.date),
                  action: 'open-application',
                  id: a.id
                });
              }).join('') : mEmptyState({ iconName: 'inbox', title: tr('Bạn chưa nộp hoặc giới thiệu hồ sơ nào', 'No applications or referrals yet') })}
            </div>
          </div>
        `;
      }
      return `
        <div class="tickets-page-container${jobsDesignClass}">
          ${renderRecruitSubnav(u, isManager, activeTab, false, { jobs, deptFilter, jobsCount: openJobs.length })}
          ${openJobs.length ? `<div class="job-list">${openJobs.map(({ j, i }) => `<article class="job recruit-overview-open-job"><div class="between"><span class="job-icon">${icon(['factory','tools','flask','coffee','clipboard'][i%5],'lg')}</span><span class="badge success">${icon('check','sm')}${j.openings ? tr(j.openings + ' chỉ tiêu', j.openings + (j.openings > 1 ? ' openings' : ' opening')) : S.recruitment.openings}</span></div><span class="caption muted">${esc(tx(j.department)+S.common.dot+tx(j.schedule))}</span><h3>${esc(tx(j.title))}</h3><p>${esc(tx(j.description))}</p>${renderRecruitOverviewCriteria(j)}${j.deadline ? `<div class="caption muted mt8 inline-icon-text">${icon('clock','xs')}<span>${tr('Hạn nộp:', 'Deadline:')} <strong class="num">${esc(j.deadline)}</strong></span></div>` : ''}<div class="job-actions">${btn(tr('Tự ứng tuyển', 'Self-Apply'),'apply-job','user','primary',`data-index="${i}"`)}${btn(tr('Giới thiệu đồng nghiệp', 'Refer a Peer'),'refer-job','users','btn-referral',`data-index="${i}"`)}</div></article>`).join('')}</div>` : empty(tr('Không có vị trí đang mở thuộc phòng ban đã chọn.', 'No open positions in the selected department.'))}
          <section class="mt48">
            <div class="section-heading"><h2>${tr('Hồ sơ đã nộp &amp; giới thiệu của tôi', 'My Applications &amp; Referrals')}</h2><span class="caption muted">${tr(`${myApps.length} hồ sơ`, `${myApps.length} records`)}</span></div>
            ${employeeTable}
          </section>
        </div>
      `;
    }

    // 3. TAB QUẢN LÝ TUYỂN DỤNG (Góc nhìn HR / Ban Giám đốc — ảnh 8)
    const openCount = jobs.filter(j => !isJobExpired(j)).length;
    const totalOpenings = jobs.reduce((s, j) => s + (Number(j.openings) || 1), 0);
    const totalHired = allApps.filter(a => getRecruitStatus(a).id === 'hired' || a.trialConfirmed).length;
    const activeInPipeline = allApps.filter(a => ['interview', 'probation'].includes(getRecruitStatus(a).id)).length;
    const fillPct = totalOpenings > 0 ? Math.min(100, Math.round((totalHired / totalOpenings) * 100)) : 0;

    const jobFilter = state.jobStatusFilter || 'all';
    const q = normalize(state.recruitFilter?.search || '');
    const filteredJobs = jobs.map((j, i) => ({ j, i })).filter(({ j }) => {
      const exp = isJobExpired(j);
      if (jobFilter === 'open' && exp) return false;
      if (jobFilter === 'closed' && !exp) return false;
      if (deptFilter !== 'all' && j.department !== deptFilter) return false;
      if (q && !normalize([j.title, tx(j.title), j.department, tx(j.department), j.field || '', tx(j.field || ''), j.workLocation || ''].join(' ')).includes(q)) return false;
      return true;
    });
    const canClearPositionFilters = jobs.length > 0 && (q || jobFilter !== 'all' || deptFilter !== 'all');
    const filteredPositionEmpty = `
      <div class="m-empty recruit-manage-empty">
        <div class="m-empty-ico" aria-hidden="true">${icon('search', 'sm')}</div>
        <div class="recruit-manage-empty-copy" role="status">
          <h3 class="m-empty-title">${tr('Không tìm thấy vị trí phù hợp', 'No matching positions found')}</h3>
          <p class="m-empty-sub">${tr('Thử từ khóa khác hoặc xóa bộ lọc để xem lại tất cả vị trí.', 'Try a different search or clear filters to see all positions.')}</p>
        </div>
        <button type="button" class="btn m-empty-btn" data-action="reset-recruit-manage-filters">${tr('Xóa bộ lọc', 'Clear filters')}</button>
      </div>`;
    if (isMob) {
      const probationApps = allApps.filter(a => canConfirmTrial(a));
      const filterChips = [
        { key: 'all', label: S.common.all, count: jobs.length },
        { key: 'open', label: tr('Đang mở', 'Open'), count: openCount },
        { key: 'closed', label: tr('Đã đóng', 'Closed'), count: jobs.length - openCount }
      ];
      return `
        <div class="m-page recruit-overview-manage">
          ${mTopbar({
            title: S.nav.recruitment,
            actionsHtml: `${hrStaff(u) ? `<button type="button" class="m-icon-btn" data-action="export-recruitment-csv" aria-label="${esc(S.recruitment.exportAll)}">${icon('download', 'sm')}</button>` : ''}`,
            subRowHtml: renderRecruitSubnav(u, isManager, activeTab, true)
          })}
          <div class="m-kpi-strip">
            <div class="m-kpi-cell"><span class="m-kpi-val num is-success">${openCount}</span><span class="m-kpi-lbl">${tr('Vị trí mở', 'Openings')}</span></div>
            <div class="m-kpi-cell"><span class="m-kpi-val num">${allApps.length}</span><span class="m-kpi-lbl">${tr('Tổng hồ sơ', 'Applicants')}</span></div>
            <div class="m-kpi-cell"><span class="m-kpi-val num">${totalHired}/${totalOpenings}</span><span class="m-kpi-lbl">${tr('Chỉ tiêu', 'Fill')} (${fillPct}%)</span></div>
          </div>
          <div class="m-pad recruit-overview-tools">
            <div class="m-search-box">
              <span class="m-search-ico" aria-hidden="true">${icon('search', 'sm')}</span>
              <input id="recruit-search" type="search" inputmode="search" placeholder="${esc(tr('Tìm vị trí…', 'Search positions…'))}" value="${esc(state.recruitFilter?.search || '')}" aria-label="${esc(tr('Tìm theo vị trí hoặc phòng ban', 'Search by position or department'))}">
            </div>
            ${mChipStrip(filterChips, jobFilter, 'set-job-status-filter', 'data-status', 'recruit-overview-status-filters')}
            <div class="recruit-overview-dept">
              <label for="recruit-dept-filter">${tr('Phòng ban', 'Department')}</label>
              ${renderDeptFilterSelect(jobs, deptFilter)}
            </div>
          </div>
          ${probationApps.length ? `
            <div class="m-section-head"><h3>${tr(`Chờ duyệt thử việc (${probationApps.length})`, `Probation Sign-off (${probationApps.length})`)}</h3></div>
            <div class="m-flat-list">
              ${probationApps.slice(0, 3).map(a => mFlatRow({
                code: `#${a.id} · ${tr('Thử việc', 'Probation')}`,
                title: `${tx(a.candidate)} · ${tx(jobs[a.job]?.title || '')}`,
                badgeHtml: `<span class="badge st-amber nowrap">${tr('Chờ xác nhận', 'Pending')}</span>`,
                metaLeft: `${tr('Người gửi:', 'Submitted by:')} ${personName(a.owner)}`,
                action: 'open-application',
                id: a.id
              })).join('')}
            </div>
            <div class="m-section-gap"></div>
          ` : ''}
          <section class="m-pad recruit-overview-position-list" aria-labelledby="recruit-overview-positions">
            <div class="recruit-overview-list-heading">
              <div class="recruit-overview-list-title">
                <h2 id="recruit-overview-positions">${tr('Vị trí tuyển dụng', 'Positions')}</h2>
                <span class="num">${filteredJobs.length}</span>
              </div>
              ${canPostJob ? btn(tr('Đăng tin', 'Post Job'), 'open-new-job', 'plus', 'primary recruit-overview-post') : ''}
            </div>
            <ul>
              ${filteredJobs.length ? filteredJobs.map(({ j, i }) => {
                const jApps = allApps.filter(a => a.job === i);
                const jHired = jApps.filter(a => getRecruitStatus(a).id === 'hired' || a.trialConfirmed).length;
                return `<li>${renderRecruitOverviewPosition(j, i, jApps.length, jHired)}</li>`;
              }).join('') : `<li>${canClearPositionFilters ? filteredPositionEmpty : mEmptyState({ iconName: 'briefcase', title: tr('Không tìm thấy vị trí phù hợp', 'No matching positions found') })}</li>`}
            </ul>
          </section>
        </div>
      `;
    }

    const miniStages = [
      { id: 'received', label: tr('Tiếp nhận', 'Received'), color: '#2563EB' },
      { id: 'screening', label: tr('Thẩm định', 'Screening'), color: '#EAB308' },
      { id: 'waiting', label: tr('Bổ sung', 'Awaiting'), color: '#0F766E' },
      { id: 'interview', label: tr('Phỏng vấn', 'Interview'), color: '#F97316' },
      { id: 'probation', label: tr('Thử việc', 'Probation'), color: '#6D28D9' },
      { id: 'hired', label: tr('Đã tuyển', 'Hired'), color: '#22C55E' }
    ];

    // One stable scale across positions, including when the list is filtered.
    const pipelineByJob = jobs.map(() => Object.create(null));
    const visibleStages = new Set(miniStages.map(({ id }) => id));
    let maxStageCount = 1;
    for (const application of allApps) {
      const counts = pipelineByJob[application.job];
      const stage = getRecruitStatus(application).id;
      if (!counts || !visibleStages.has(stage)) continue;
      counts[stage] = (counts[stage] || 0) + 1;
      maxStageCount = Math.max(maxStageCount, counts[stage]);
    }

    return `
      <div class="tickets-page-container recruit-overview-manage">
        ${renderRecruitSubnav(u, isManager, activeTab, false)}

        <div class="jobin-kpi-grid mb20">
          <div class="jobin-kpi-card">
            <span class="jobin-kpi-label">${tr('Vị trí đang mở', 'Open Positions')}</span>
            <strong class="jobin-kpi-val num">${openCount}<span class="muted small"> / ${jobs.length}</span></strong>
            <small class="muted">${tr('Đang tiếp nhận hồ sơ nội bộ &amp; giới thiệu', 'Accepting internal &amp; referred applicants')}</small>
          </div>
          <div class="jobin-kpi-card">
            <span class="jobin-kpi-label">${tr('Tổng hồ sơ ứng viên', 'Total Applications')}</span>
            <strong class="jobin-kpi-val num">${allApps.length}</strong>
            <small class="muted">${tr(`${allApps.filter(a => ['received','screening'].includes(getRecruitStatus(a).id)).length} hồ sơ chờ xử lý đầu vào`, `${allApps.filter(a => ['received','screening'].includes(getRecruitStatus(a).id)).length} awaiting intake screening`)}</small>
          </div>
          <div class="jobin-kpi-card">
            <span class="jobin-kpi-label">${tr('Phỏng vấn &amp; Thử việc', 'Interview &amp; Probation')}</span>
            <strong class="jobin-kpi-val num">${activeInPipeline}</strong>
            <small class="muted">${tr('Ứng viên đang đánh giá tay nghề tại xưởng', 'Candidates under on-site evaluation')}</small>
          </div>
          <div class="jobin-kpi-card">
            <span class="jobin-kpi-label">${tr('Tiến độ tuyển', 'Hiring Progress')}</span>
            <strong class="jobin-kpi-val num" style="color:var(--success)">${fillPct}%</strong>
            <div class="jobin-kpi-bar"><span style="width:${fillPct}%"></span></div>
            <small class="muted">${tr(`${totalHired}/${totalOpenings} chỉ tiêu đã tuyển`, `${totalHired}/${totalOpenings} positions filled`)}</small>
          </div>
        </div>

        <div class="toolbar mb16">
          <div class="row gap8 wrap items-center">
            <button type="button" class="stage-filter-pill ${jobFilter==='all'?'active':''}" data-action="set-job-status-filter" data-status="all">
              <span>${tr('Tất cả vị trí', 'All positions')}</span><span class="stage-count num">${jobs.length}</span>
            </button>
            <button type="button" class="stage-filter-pill ${jobFilter==='open'?'active':''}" data-action="set-job-status-filter" data-status="open">
              <span class="stage-dot" style="background:#16A34A"></span><span>${tr('Đang tuyển', 'Hiring')}</span><span class="stage-count num">${openCount}</span>
            </button>
            <button type="button" class="stage-filter-pill ${jobFilter==='closed'?'active':''}" data-action="set-job-status-filter" data-status="closed">
              <span class="stage-dot" style="background:#64748B"></span><span>${tr('Đã đóng', 'Closed')}</span><span class="stage-count num">${jobs.length - openCount}</span>
            </button>
            ${renderDeptFilterSelect(jobs, deptFilter)}
          </div>
          <div class="recruit-search-wrap">
            <span class="search-icon-prefix">${icon('search','sm')}</span>
            <input id="recruit-search" type="search" placeholder="${esc(tr('Tìm theo tên vị trí hoặc phân xưởng...', 'Search by job title or department...'))}" value="${esc(state.recruitFilter?.search || '')}" aria-label="${esc(tr('Tìm vị trí tuyển dụng', 'Search job openings'))}">
          </div>
        </div>

        <div class="jobin-job-list">
          ${filteredJobs.length ? filteredJobs.map(({ j, i }) => {
            const jobApps = allApps.filter(a => a.job === i);
            const hiredInJob = jobApps.filter(a => getRecruitStatus(a).id === 'hired' || a.trialConfirmed).length;
            const stageCounts = pipelineByJob[i];
            const isClosed = isJobExpired(j);
            const closedLbl = j.status === 'closed' ? tr('Đã đóng', 'Closed') : S.recruitment.expired;
            const dispTitle = tx(j.title);
            const dispDept = tx(j.department);
            const dispSched = tx(j.schedule);
            return `
              <article class="jobin-card clickable" data-action="open-job-detail" data-index="${i}" tabindex="0">
                <div class="jobin-card-left">
                  <div class="jobin-card-icon">${icon(['factory','tools','flask','coffee','clipboard'][i%5],'md')}</div>
                  <div class="jobin-card-info">
                    <div class="jobin-title-row">
                      <h3 class="jobin-title" title="${esc(dispTitle)}">${esc(dispTitle)}</h3>
                      <span class="badge ${isClosed ? 'st-slate' : 'st-green'} jobin-state-pill">${isClosed ? closedLbl : tr('Đang tuyển', 'Hiring')}</span>
                    </div>
                    <div class="jobin-dept-line" title="${esc(dispDept)} · ${esc(dispSched)}">${esc(dispDept)} · ${esc(dispSched)}</div>
                    ${renderRecruitOverviewCriteria(j)}
                    <div class="jobin-meta-bar">
                      ${j.deadline ? `<span class="jobin-meta-chip">${icon('clock','xs')}<span>${tr('Hạn:', 'Due:')} <strong class="num">${esc(j.deadline)}</strong></span></span><span class="jobin-meta-sep" aria-hidden="true">·</span>` : ''}
                      <span class="jobin-meta-chip">${icon('users','xs')}<span>${tr('Chỉ tiêu:', 'Filled:')} <strong class="num">${hiredInJob}/${j.openings || 1}</strong></span></span>
                    </div>
                  </div>
                </div>
                <div class="jobin-mini-bars" aria-label="${esc(tr('Biểu đồ ứng viên theo giai đoạn', 'Candidates by stage'))}">
                  ${miniStages.map(st => {
                    const cnt = stageCounts[st.id] || 0;
                    const barHeight = cnt > 0 ? `max(2px, ${(cnt / maxStageCount) * 100}%)` : '3px';
                    return `
                      <button type="button" class="jobin-bar-col ${cnt > 0 ? 'has-val' : ''}" data-action="open-job-stage" data-index="${i}" data-stage="${st.id}" title="${esc(tr(`Xem ${cnt} ứng viên ở giai đoạn ${st.label}`, `View ${cnt} candidates in ${st.label}`))}">
                        <span class="jobin-bar-num num">${cnt}</span>
                        <span class="jobin-bar-track"><span class="jobin-bar-fill" style="height:${barHeight};background:${cnt > 0 ? st.color : 'var(--line)'}"></span></span>
                        <span class="jobin-bar-lbl">${st.label}</span>
                      </button>
                    `;
                  }).join('')}
                </div>
                <div class="jobin-card-right">
                  <button type="button" class="btn ${jobApps.length ? 'primary' : 'ghost'}" data-action="open-job-detail" data-index="${i}">
                    <span>${tr(`Quản lý ${jobApps.length} hồ sơ`, `Manage ${jobApps.length} apps`)}</span>
                  </button>
                </div>
              </article>
            `;
          }).join('') : (canClearPositionFilters ? filteredPositionEmpty : empty(tr('Không tìm thấy vị trí tuyển dụng phù hợp.', 'No matching job openings found.')))}
        </div>
      </div>
    `;
  }

  function openRecruitFilterSheet() {
    const typeFilter = state.recruitFilter?.type || 'all';
    const sortMode = state.recruitFilter?.sort || 'date-desc';
    openBottomSheet({
      id: 'recruit-filter',
      title: tr('Lọc & Sắp xếp hồ sơ', 'Filter & Sort Applications'),
      bodyHtml: `
        <div class="stack gap14">
          <div class="field">
            <label>${tr('Nguồn hồ sơ', 'Source')}</label>
            <div class="m-option-list">
              <button type="button" class="m-option-btn ${typeFilter === 'all' ? 'is-active' : ''}" data-action="m-set-recruit-type" data-value="all"><span>${tr('Tất cả nguồn', 'All sources')}</span>${typeFilter === 'all' ? icon('check', 'sm') : ''}</button>
              <button type="button" class="m-option-btn ${typeFilter === 'internal' ? 'is-active' : ''}" data-action="m-set-recruit-type" data-value="internal"><span>${tr('Ứng tuyển nội bộ', 'Internal Apply')}</span>${typeFilter === 'internal' ? icon('check', 'sm') : ''}</button>
              <button type="button" class="m-option-btn ${typeFilter === 'external' ? 'is-active' : ''}" data-action="m-set-recruit-type" data-value="external"><span>${tr('Giới thiệu ngoài', 'External Referral')}</span>${typeFilter === 'external' ? icon('check', 'sm') : ''}</button>
            </div>
          </div>
          <div class="field">
            <label>${tr('Sắp xếp', 'Sort by')}</label>
            <div class="m-option-list">
              <button type="button" class="m-option-btn ${sortMode === 'date-desc' ? 'is-active' : ''}" data-action="m-set-recruit-sort" data-value="date-desc"><span>${tr('Mới nhất trước', 'Newest first')}</span>${sortMode === 'date-desc' ? icon('check', 'sm') : ''}</button>
              <button type="button" class="m-option-btn ${sortMode === 'name-asc' ? 'is-active' : ''}" data-action="m-set-recruit-sort" data-value="name-asc"><span>${tr('Tên ứng viên A–Z', 'Candidate Name A–Z')}</span>${sortMode === 'name-asc' ? icon('check', 'sm') : ''}</button>
            </div>
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn ghost grow" data-action="reset-job-filters">${tr('Đặt lại', 'Reset')}</button>
        <button type="button" class="btn primary grow" data-action="close-bottom-sheet">${tr('Xong', 'Done')}</button>
      `
    });
  }

