// === INTERNAL RECRUITMENT & APPLICATION TRACKING ===
function rewardLabel(a) {
    if(a.type==='internal')return S.recruitment.notApplicable;
    const st=getRecruitStatus(a);
    if(a.trialConfirmed||st.id==='hired'||st.type==='success')return S.recruitment.eligible;
    if(st.id==='probation')return S.recruitment.trial;
    return S.recruitment.notYet;
  }

  // === CANDIDATE AVATAR & VISUAL PIPELINE HELPERS ===
  function renderCandidateCell(a) {
    const name = tx(a.candidate || 'Ứng viên');
    const inits = initials(name) || 'UV';
    const isInternal = a.type === 'internal';
    const ownerName = personName(a.owner);

    return `
      <div class="candidate-profile-cell">
        <span class="candidate-avatar" aria-hidden="true">${esc(inits)}</span>
        <div class="candidate-info">
          <h3 class="candidate-name">${esc(name)}</h3>
          <div class="candidate-meta small muted">
            <span class="candidate-type-badge ${isInternal ? 'type-internal' : 'type-external'}">
              ${isInternal ? S.recruitment.internal : S.recruitment.external}
            </span>
            ${!isInternal && ownerName ? `<span class="candidate-referrer"> · ${tr('Người GT:', 'Ref:')} <strong>${esc(ownerName)}</strong></span>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  const PIPELINE_STEPS = [
    { id: 'received',  get label() { return tr('Tiếp nhận', 'Received'); },  icon: 'inbox' },
    { id: 'screening', get label() { return tr('Thẩm định', 'Screening'); }, icon: 'filter' },
    { id: 'interview', get label() { return tr('Phỏng vấn', 'Interview'); }, icon: 'users' },
    { id: 'probation', get label() { return tr('Thử việc', 'Probation'); },  icon: 'briefcase' },
    { id: 'hired',     get label() { return tr('Đã tuyển', 'Hired'); },      icon: 'check' }
  ];

  function renderCandidatePipeline(a) {
    const st = getRecruitStatus(a);
    const statusId = st.id;
    const isRejected = statusId === 'rejected';
    const isWaiting = statusId === 'waiting';

    let currentIdx = 0;
    if (statusId === 'received') currentIdx = 0;
    else if (statusId === 'screening' || statusId === 'waiting') currentIdx = 1;
    else if (statusId === 'interview') currentIdx = 2;
    else if (statusId === 'probation') currentIdx = 3;
    else if (statusId === 'hired') currentIdx = 4;
    else if (isRejected) currentIdx = a.step !== undefined ? Math.min(a.step, 3) : 1;

    const stepsHtml = PIPELINE_STEPS.map((step, i) => {
      let stateCls = 'future';
      let iconContent = icon(step.icon, 'xs');

      if (i < currentIdx || (statusId === 'hired' && i <= 4)) {
        stateCls = 'done';
        iconContent = icon('check', 'xs');
      } else if (i === currentIdx) {
        if (isRejected) {
          stateCls = 'rejected';
          iconContent = icon('close', 'xs');
        } else if (isWaiting) {
          stateCls = 'warning';
          iconContent = icon('clock', 'xs');
        } else {
          stateCls = 'active';
          iconContent = icon(step.icon, 'xs');
        }
      }

      const tipStatus = stateCls === 'done'
        ? tr('Đã hoàn tất', 'Completed')
        : stateCls === 'active'
          ? tr('Hiện tại', 'Current')
          : stateCls === 'warning'
            ? tr('Chờ bổ sung', 'Awaiting docs')
            : stateCls === 'rejected'
              ? tr('Từ chối', 'Rejected')
              : tr('Chưa đến', 'Pending');
      return `
        <div class="pipeline-step-node ${stateCls}" title="${esc(step.label)}: ${esc(tipStatus)}">
          <span class="step-dot">${iconContent}</span>
          <span class="step-label">${esc(step.label)}</span>
        </div>
      `;
    }).join('<div class="pipeline-step-connector"></div>');

    return `
      <div class="candidate-pipeline-wrap">
        <div class="pipeline-stepper-track">
          ${stepsHtml}
        </div>
        <div class="pipeline-badge-row">
          <span class="flat-status-pill ${st.cls}">${icon(st.icon,'xs')}${st.label}</span>
          ${a.type==='external' && !a.cv ? `<span class="flat-status-pill st-red" style="font-size:10.5px">${icon('alert','xs')}${tr('Thiếu CV', 'Missing CV')}</span>` : ''}
        </div>
      </div>
    `;
  }

  function renderScorecardCell(a) {
    // GHI CHÚ KỸ THUẬT:
    // Scorecard / Rating ứng viên đòi hỏi dữ liệu đánh giá từ Backend
    // (ví dụ: trường candidate.interviewScore hoặc candidate.rating do Hội đồng phỏng vấn ghi nhận).
    // Khi Backend chưa có dữ liệu, hiển thị văn bản tĩnh nhã nhặn, KHÔNG tự bịa số liệu giả, KHÔNG đóng khung giả làm nút bấm.
    if (a.interviewScore !== undefined && a.interviewScore !== null) {
      return `<div class="scorecard-val"><strong class="num">${a.interviewScore}</strong><span class="muted small">/100</span></div>`;
    }
    if (a.rating !== undefined && a.rating !== null) {
      return `<div class="scorecard-val"><strong class="num">${a.rating}</strong><span class="muted small">★</span></div>`;
    }
    return `<span class="scorecard-empty-label muted small" title="${esc(tr('Scorecard sẽ hiển thị sau khi hội đồng đánh giá phỏng vấn', 'Scorecard appears after interview panel evaluation'))}">${tr('— Chưa chấm điểm', '— Not scored')}</span>`;
  }

  function getJobs() {
    if (db?.jobs && db.jobs.length) { S.jobs = db.jobs; return db.jobs; }
    return S.jobs || [];
  }

  function getRecruitmentDepts(jobs = getJobs()) {
    const base = ['Sấy lạnh', 'Kỹ thuật', 'QA lab', 'Đóng gói', 'Trích ly', 'Kho vận', 'Nhân sự'];
    const set = new Set([...jobs.map(j => j.department).filter(Boolean), ...base]);
    return Array.from(set);
  }

  function renderRecruitDeptOptions(options, currentDept) {
    return `<select id="recruit-dept-filter" class="jb-filter-select" aria-label="${esc(tr('Lọc theo phòng ban', 'Filter by department'))}">
      <option value="all" ${currentDept === 'all' ? 'selected' : ''}>${esc(S.recruitment.deptFilterAll)}</option>
      ${options.map(({ value, label }) => `<option value="${esc(value)}" ${currentDept === value ? 'selected' : ''}>${esc(label)}</option>`).join('')}
    </select>`;
  }

  function renderDeptFilterSelect(jobs, currentDept) {
    const depts = [...new Set(jobs.map(job => job.department).filter(Boolean))];
    return renderRecruitDeptOptions(depts.map(value => ({ value, label: tx(value) })), currentDept);
  }

  function exportRecruitmentCsv() {
    const u = currentUser();
    if (!u || !hrStaff(u)) return toast(S.common.denied, true);
    const jobs = getJobs();
    const apps = visibleApplications();
    const pool = db?.talentPool || [];
    const rows = [
      [
        tr('NHÓM', 'GROUP'),
        tr('MÃ', 'ID'),
        tr('VỊ TRÍ / PHÒNG BAN', 'POSITION / DEPARTMENT'),
        tr('NGÀNH NGHỀ', 'FIELD'),
        tr('ĐỊA ĐIỂM', 'LOCATION'),
        tr('BẰNG CẤP', 'EDUCATION'),
        tr('ỨNG VIÊN / CHỈ TIÊU', 'CANDIDATE / HEADCOUNT'),
        tr('SĐT', 'PHONE'),
        tr('LOẠI / NGƯỜI GỬI', 'SOURCE / SUBMITTER'),
        tr('TRẠNG THÁI / HẠN NỘP', 'STATUS / DEADLINE'),
        tr('ĐIỂM PHÙ HỢP (TB)', 'FIT SCORE (AVG)'),
        tr('NGÀY', 'DATE')
      ]
    ];
    jobs.forEach((j, idx) => {
      const exp = isJobExpired(j);
      rows.push([
        tr('TIN TUYỂN DỤNG', 'JOB OPENING'),
        j.id || `J${idx + 1}`,
        `${tx(j.title)} (${tx(j.department)})`,
        tx(j.field || ''),
        tx(j.workLocation || ''),
        tx(j.educationReq || ''),
        `${tr('Chỉ tiêu:', 'Headcount:')} ${j.openings || 1}`,
        '',
        tx(j.schedule || ''),
        `${j.status === 'closed' ? tr('Đã đóng', 'Closed') : (exp ? S.recruitment.expired : tr('Đang mở', 'Open'))} · ${tr('Hạn', 'Due')} ${j.deadline || ''}`,
        '',
        j.created || ''
      ]);
    });
    apps.forEach(a => {
      const job = jobs[a.job] || {};
      const avg = calcFitAverage(a.fitScore);
      rows.push([
        tr('HỒ SƠ ỨNG TUYỂN', 'APPLICATION'),
        a.id,
        `${tx(job.title || '')} (${tx(job.department || '')})`,
        tx(job.field || ''),
        tx(job.workLocation || ''),
        tx(job.educationReq || ''),
        tx(a.candidate),
        a.phone || '',
        `${a.type === 'internal' ? tr('Nội bộ', 'Internal') : tr('Giới thiệu ngoài', 'External Referral')} · ${personName(a.owner)}`,
        getRecruitStatus(a).label,
        avg ? `${avg}/5` : '',
        a.date || ''
      ]);
    });
    pool.forEach(tp => {
      rows.push([
        tr('KHO HỒ SƠ', 'TALENT POOL'),
        tp.id,
        tx(tp.desiredDept || tr('Tất cả', 'All')),
        tx(tp.specialty || ''),
        '',
        '',
        tx(tp.candidate),
        tp.phone || '',
        `${tp.kind === 'self' ? S.recruitment.talentPoolSelf : S.recruitment.talentPoolReferral} · ${personName(tp.owner)}`,
        tp.cv?.name || tr('CV đính kèm', 'Attached CV'),
        '',
        tp.updatedAt || tp.createdAt || ''
      ]);
    });
    downloadCsvRows(S.recruitment.csvFile, rows);
    toast(S.recruitment.exported);
  }

  const recruitIsOpen = app => !!app && !['hired', 'rejected'].includes(getRecruitStatus(app).id);
  const RECRUIT_NEXT_STAGE = { received: 'screening', waiting: 'screening', screening: 'interview', interview: 'probation', probation: 'hired' };

  function getNextRecruitStageId(app) {
    const curId = getRecruitStatus(app).id;
    if (!recruitIsOpen(app)) return curId;
    return RECRUIT_NEXT_STAGE[curId] || 'screening';
  }

  function defaultBulkApprovedMsg(stageId, jobTitle) {
    const stageText = stageId === 'next' ? tr('{Giai đoạn}', '{Stage}') : getRecruitStatus(stageId).label;
    const dispJob = tx(jobTitle);
    return tr(
      `Chúc mừng {Ứng viên}! Phòng Nhân sự iLD Coffee Việt Nam trân trọng thông báo hồ sơ ứng tuyển vị trí ${dispJob} của bạn đã được lựa chọn chuyển sang giai đoạn: ${stageText}. Bộ phận Tuyển dụng sẽ phối hợp lịch cụ thể cùng bạn.`,
      `Congratulations {Candidate}! iLD Coffee Vietnam HR is pleased to inform you that your application for ${dispJob} has advanced to: ${stageText}. Our Recruitment Team will coordinate the schedule with you.`
    );
  }

  function defaultBulkRejectedMsg(jobTitle) {
    const dispJob = tx(jobTitle);
    return tr(
      `Cảm ơn {Ứng viên} đã quan tâm và ứng tuyển vị trí ${dispJob} tại Công ty TNHH Cà phê iLD Việt Nam. Sau khi đánh giá tổng thể nhu cầu chuyên môn của đợt tuyển dụng này, Phòng Nhân sự rất tiếc chưa thể đồng hành cùng bạn ở vòng tiếp theo và xin phép lưu hồ sơ của bạn cho các cơ hội phù hợp sắp tới. Chúc bạn nhiều sức khỏe và thành công!`,
      `Thank you {Candidate} for applying for ${dispJob} at iLD Coffee Vietnam. After reviewing overall requirements for this hiring cycle, we regret we cannot move forward at this time and will keep your profile on file for future openings. Wishing you every success!`
    );
  }

