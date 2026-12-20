  function renderJobFormPage() {
    const u = currentUser();
    if (!u || !recruiter(u)) {
      return empty();
    }
    if (typeof isMobileShell === 'function' && isMobileShell()) {
      return `
        <div class="m-page m-has-sticky-footer">
          ${mSubpageHeader({ title: tr('Đăng tuyển dụng', 'Post Opening'), fallback: 'recruitment' })}
          <div class="m-sub-body">
            <form id="new-job-form" class="stack gap14" novalidate>
              <div class="field">
                <label for="new-job-title">${tr('Tiêu đề vị trí *', 'Position Title *')}</label>
                <input name="title" id="new-job-title" placeholder="${esc(tr('VD: Kỹ sư vận hành máy sấy thăng hoa', 'e.g. Freeze-Drying Systems Engineer'))}" maxlength="120" required>
              </div>
              <div class="field">
                <label for="new-job-dept">${tr('Bộ phận', 'Department')}</label>
                <select name="department" id="new-job-dept">
                  <option value="Sấy lạnh">${esc(tx('Sấy lạnh'))}</option>
                  <option value="Đóng gói">${esc(tx('Đóng gói'))}</option>
                  <option value="Trích ly">${esc(tx('Trích ly'))}</option>
                  <option value="Kỹ thuật">${esc(tr('Kỹ thuật & Bảo trì', 'Engineering & Maintenance'))}</option>
                  <option value="QA lab">QA Lab</option>
                  <option value="Kho vận">${esc(tr('Kho & Logistics', 'Warehouse & Logistics'))}</option>
                  <option value="Nhân sự">${esc(tr('Nhân sự & HC', 'HR & Admin'))}</option>
                </select>
              </div>
              <div class="field">
                <label for="new-job-sched">${tr('Thời gian làm việc', 'Work Schedule')}</label>
                <select name="schedule" id="new-job-sched">
                  <option value="Toàn thời gian · Khối Sản xuất">${esc(tr('Toàn thời gian · Khối Sản xuất', 'Full-time · Production'))}</option>
                  <option value="Theo kế hoạch vận hành phân xưởng">${esc(tr('Theo kế hoạch vận hành phân xưởng', 'Per plant operations schedule'))}</option>
                  <option value="Giờ hành chính (HC)">${esc(tr('Giờ hành chính (HC)', 'Standard Office Hours'))}</option>
                  <option value="Kế hoạch luân phiên xưởng">${esc(tr('Kế hoạch luân phiên xưởng', 'Plant rotation plan'))}</option>
                </select>
              </div>
              <div class="field">
                <label for="new-job-deadline">${tr('Hạn nộp hồ sơ', 'Application Deadline')}</label>
                <input name="deadline" id="new-job-deadline" type="text" placeholder="31/12/2026" value="31/12/2026">
              </div>
              <div class="field">
                <label for="new-job-openings">${tr('Số lượng chỉ tiêu', 'Openings')}</label>
                <input name="openings" id="new-job-openings" type="number" inputmode="numeric" min="1" max="50" value="1">
              </div>
              <div class="field">
                <label for="new-job-field">${esc(S.recruitment.field)}</label>
                <input name="field" id="new-job-field" placeholder="${esc(tr('VD: Kỹ thuật sấy & Vận hành tự động', 'e.g. Drying & Automation Engineering'))}" maxlength="120" value="${esc(tr('Vận hành & Kỹ thuật nhà máy', 'Plant Operations & Engineering'))}">
              </div>
              <div class="field">
                <label for="new-job-location">${esc(S.recruitment.workLocation)}</label>
                <input name="workLocation" id="new-job-location" placeholder="KCN Protrade, Bến Cát" maxlength="120" value="KCN Protrade, Bến Cát">
              </div>
              <div class="field">
                <label for="new-job-edu">${esc(S.recruitment.educationReq)}</label>
                <input name="educationReq" id="new-job-edu" placeholder="${esc(tr('VD: Trung cấp / Cao đẳng Kỹ thuật', 'e.g. Technical Diploma / Associate Degree'))}" maxlength="120" value="${esc(tr('Trung cấp / Cao đẳng trở lên', 'Vocational / College degree or higher'))}">
              </div>
              <div class="field">
                <label for="new-job-desc">${tr('Mô tả công việc *', 'Job Description *')}</label>
                <textarea name="description" id="new-job-desc" rows="4" placeholder="${esc(tr('Trách nhiệm, an toàn, yêu cầu kinh nghiệm...', 'Responsibilities, safety requirements, experience...'))}" maxlength="1000" required></textarea>
              </div>
            </form>
          </div>
          ${mStickyFooter(`
            <button type="button" class="btn ghost" data-action="back-to-recruitment">${esc(S.common.cancel)}</button>
            <button type="submit" form="new-job-form" class="btn primary grow">${icon('plus', 'sm')} ${tr('Đăng thông báo', 'Publish Opening')}</button>
          `)}
        </div>
      `;
    }
    return `<div class="form-page-wrap">
      <div class="nav-back-row">
        <div>
          <h1>${tr('Đăng thông báo tuyển dụng', 'Post Job Opening')}</h1>
        </div>
        ${btn(S.common.back,'back-to-recruitment','left')}
      </div>
      <div class="form-page-panel">
        <form id="new-job-form" novalidate>
          <div class="stack">
            <div class="field">
              <label for="new-job-title">${tr('Tiêu đề vị trí tuyển dụng', 'Job Position Title')} <strong style="color:var(--st-red-fg)">*</strong></label>
              <input name="title" id="new-job-title" placeholder="${esc(tr('VD: Kỹ sư vận hành máy sấy thăng hoa', 'e.g. Freeze-Drying Systems Engineer'))}" maxlength="120" required>
            </div>
            <div class="form-grid">
              <div class="field">
                <label for="new-job-dept">${tr('Bộ phận', 'Department')}</label>
                <select name="department" id="new-job-dept">
                  <option value="Sấy lạnh">${esc(tx('Sấy lạnh'))}</option>
                  <option value="Đóng gói">${esc(tx('Đóng gói'))}</option>
                  <option value="Trích ly">${esc(tx('Trích ly'))}</option>
                  <option value="Kỹ thuật">${esc(tr('Kỹ thuật & Bảo trì', 'Engineering & Maintenance'))}</option>
                  <option value="QA lab">QA Lab</option>
                  <option value="Kho vận">${esc(tr('Kho & Logistics', 'Warehouse & Logistics'))}</option>
                  <option value="Nhân sự">${esc(tr('Nhân sự & HC', 'HR & Admin'))}</option>
                </select>
              </div>
              <div class="field">
                <label for="new-job-sched">${tr('Thời gian làm việc', 'Work Schedule')}</label>
                <select name="schedule" id="new-job-sched">
                  <option value="Toàn thời gian · Khối Sản xuất">${esc(tr('Toàn thời gian · Khối Sản xuất', 'Full-time · Production'))}</option>
                  <option value="Theo kế hoạch vận hành phân xưởng">${esc(tr('Theo kế hoạch vận hành phân xưởng', 'Per plant operations schedule'))}</option>
                  <option value="Giờ hành chính (HC)">${esc(tr('Giờ hành chính (HC)', 'Standard Office Hours'))}</option>
                  <option value="Kế hoạch luân phiên xưởng">${esc(tr('Kế hoạch luân phiên xưởng', 'Plant rotation plan'))}</option>
                </select>
              </div>
            </div>
            <div class="form-grid">
              <div class="field">
                <label for="new-job-deadline">${tr('Hạn nộp hồ sơ', 'Application Deadline')}</label>
                <input name="deadline" id="new-job-deadline" type="text" placeholder="31/12/2026" value="31/12/2026">
              </div>
              <div class="field">
                <label for="new-job-openings">${tr('Số lượng chỉ tiêu', 'Headcount Target')}</label>
                <input name="openings" id="new-job-openings" type="number" min="1" max="50" value="1">
              </div>
            </div>
            <div class="form-grid">
              <div class="field">
                <label for="new-job-field">${esc(S.recruitment.field)}</label>
                <input name="field" id="new-job-field" placeholder="${esc(tr('VD: Kỹ thuật sản xuất & Sấy công nghiệp', 'e.g. Industrial Drying Engineering'))}" maxlength="120" value="${esc(tr('Vận hành & Kỹ thuật nhà máy', 'Plant Operations & Engineering'))}">
              </div>
              <div class="field">
                <label for="new-job-location">${esc(S.recruitment.workLocation)}</label>
                <input name="workLocation" id="new-job-location" placeholder="KCN Protrade, Bến Cát" maxlength="120" value="KCN Protrade, Bến Cát">
              </div>
            </div>
            <div class="field">
              <label for="new-job-edu">${esc(S.recruitment.educationReq)}</label>
              <input name="educationReq" id="new-job-edu" placeholder="${esc(tr('VD: Trung cấp / Cao đẳng Kỹ thuật', 'e.g. Technical Diploma / Associate Degree'))}" maxlength="120" value="${esc(tr('Trung cấp / Cao đẳng trở lên', 'Vocational / College degree or higher'))}">
            </div>
            <div class="field">
              <label for="new-job-desc">${tr('Mô tả công việc & Yêu cầu cơ bản', 'Job Description & Requirements')} <strong style="color:var(--st-red-fg)">*</strong></label>
              <textarea name="description" id="new-job-desc" rows="4" placeholder="${esc(tr('Nêu trách nhiệm chính, kiểm soát an toàn, yêu cầu kinh nghiệm...', 'Outline key duties, safety compliance, and experience...'))}" maxlength="1000" required></textarea>
            </div>
          </div>
          <div class="row gap12 mt24" style="justify-content:flex-end">
            ${btn(S.common.cancel,'back-to-recruitment')}
            <button type="submit" class="btn primary">${icon('plus')} ${tr('Đăng thông báo', 'Publish Opening')}</button>
          </div>
        </form>
      </div>
    </div>`;
  }

  function submitNewJob(form) {
    const u = currentUser();
    // Phân quyền: CHỈ CÓ HR RECRUITER (Chị B & Chị C) được đăng tin tuyển dụng. Giám đốc KHÔNG có quyền đăng.
    if (!u || !recruiter(u)) {
      return toast(S.common.denied, true);
    }
    const fd = new FormData(form);
    const title = String(fd.get('title') || '').trim();
    const department = String(fd.get('department') || '').trim();
    const schedule = String(fd.get('schedule') || '').trim();
    const deadline = String(fd.get('deadline') || '').trim();
    const openings = parseInt(fd.get('openings') || '1', 10);
    const field = String(fd.get('field') || '').trim();
    const workLocation = String(fd.get('workLocation') || '').trim();
    const educationReq = String(fd.get('educationReq') || '').trim();
    const description = String(fd.get('description') || '').trim();

    clearError(form);
    if (!title || !description) return formError(form, S.common.required);
    const deadlineIso = parseJobDeadlineIso(deadline);
    const deadlineDate = dateObj(deadlineIso);
    if (!deadlineIso || Number.isNaN(deadlineDate.getTime()) || isoDate(deadlineDate) !== deadlineIso || deadlineIso < ENV.businessDate) {
      return formError(form, tr('Hạn nộp phải là ngày hợp lệ và chưa qua (DD/MM/YYYY).', 'Enter a valid deadline that has not passed (DD/MM/YYYY).'));
    }
    const openingsRaw = String(fd.get('openings') || '').trim();
    if (!/^\d+$/.test(openingsRaw) || openings < 1 || openings > 50) {
      return formError(form, tr('Chỉ tiêu phải là số nguyên từ 1 đến 50.', 'Enter a whole number of openings from 1 to 50.'));
    }

    const newJob = {
      id: uid('J'),
      status: 'open',
      created: ENV.businessDate,
      title,
      department: department || 'Sấy lạnh',
      schedule: schedule || 'Tổ chuyền công nghệ',
      deadline,
      openings,
      field: field || 'Vận hành & Kỹ thuật nhà máy',
      workLocation: workLocation || 'KCN Protrade, Bến Cát',
      educationReq: educationReq || 'Trung cấp / Cao đẳng trở lên',
      description
    };
    if (!db.jobs) db.jobs = clone(S.jobs);
    db.jobs.unshift(newJob);
    (db.applications || []).forEach(a => { a.job = Number(a.job) + 1; });
    S.jobs = db.jobs;
    persist();
    toast(tr('Đã đăng thông báo tuyển dụng thành công!', 'Job opening published!'));
    go('recruitment');
  }

