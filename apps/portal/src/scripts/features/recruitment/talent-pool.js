// === TALENT POOL: DEPARTMENT FILTERS, CV LIST AND SUBMISSION ===

  const POOL_UNSPECIFIED_DEPT = 'pool:unspecified';

  function talentPoolDeptValue(profile) {
    return String(profile.desiredDept || '').trim() || POOL_UNSPECIFIED_DEPT;
  }

  function talentPoolDeptOptions(profiles) {
    const options = [...new Set(profiles.map(talentPoolDeptValue))]
      .filter(value => value !== POOL_UNSPECIFIED_DEPT)
      .map(value => ({ value, label: tx(value) }));
    const language = isEn() ? 'en' : 'vi';
    options.sort((a, b) => a.label.localeCompare(b.label, language) || a.value.localeCompare(b.value, 'vi'));
    if (profiles.some(profile => talentPoolDeptValue(profile) === POOL_UNSPECIFIED_DEPT)) {
      options.push({ value: POOL_UNSPECIFIED_DEPT, label: tr('Không chỉ định', 'Not specified') });
    }
    return options;
  }

  function talentPoolQuotaStatus(userId, data = db) {
    const own = (data?.talentPool || []).filter(tp => tp.owner === userId);
    const selfCount = own.filter(tp => tp.kind === 'self').length;
    const refCount = own.filter(tp => tp.kind === 'referral').length;
    return { selfCount, refCount, canSelf: selfCount < 1, canRef: refCount < 3 };
  }

  function canDeleteTalentPool(tp, u = currentUser()) {
    return !!(u && tp && (tp.owner === u.id || hrStaff(u)));
  }

  function downloadTalentPoolCv(id) {
    const u = currentUser();
    const tp = (db?.talentPool || []).find(x => x.id === id);
    if (!tp || !u || (!hrStaff(u) && tp.owner !== u.id)) return toast(S.common.denied, true);
    if (tp.cv?.data) return downloadDataFile(tp.cv);
    const name = tp.cv?.name || fmt(S.files.cvName, { name: normalize(tp.candidate).replace(/ /g, '-') });
    downloadBlob(makeTextPdf([{ title: S.recruitment.talentPool, lines: [tp.candidate, tp.phone, tp.desiredDept || '', tp.specialty || '', tp.note || ''] }]), name);
  }

  async function deleteTalentPoolEntry(id) {
    const u = currentUser();
    const tp = (db?.talentPool || []).find(x => x.id === id);
    if (!canDeleteTalentPool(tp, u)) return toast(S.common.denied, true);
    const session = epoch;
    const confirmed = await confirmDialog({
      title: tr('Xóa hồ sơ', 'Delete Candidate'),
      message: `${S.recruitment.talentPoolDeleteConfirm} (${tx(tp.candidate)} · ${tp.phone})`,
      confirmText: tr('Xóa hồ sơ', 'Delete'),
      danger: true
    });
    if (!confirmed || epoch !== session || currentUser()?.id !== u.id) return;

    // The active session or list can change while the confirmation is open.
    const before = db?.talentPool || [];
    if (!canDeleteTalentPool(before.find(x => x.id === id), currentUser())) return;
    db.talentPool = before.filter(x => x.id !== id);
    if (!persist()) {
      db.talentPool = before;
      return;
    }
    renderPage(true);
    toast(S.recruitment.talentPoolDeleted);
  }

  function openTalentPoolForm(editId = null) {
    const u = currentUser();
    if (!u) return;
    if (!editId) {
      const q = talentPoolQuotaStatus(u.id);
      if (!q.canSelf && !q.canRef) {
        return toast(S.recruitment.talentPoolQuota, true);
      }
    }
    go('talent-pool-new', editId || null);
  }

  function renderTalentPoolSection(u, isMobile, items, deptFilter, deptOptions) {
    const isHr = hrStaff(u);
    const columns = [
      tr('Ứng viên', 'Candidate'), S.recruitment.phone,
      tr('Bộ phận / Chuyên môn', 'Department / Specialty'),
      tr('Loại / Người gửi', 'Type / Submitter'),
      tr('Cập nhật', 'Updated'), tr('Thao tác', 'Actions')
    ];
    const label = (name) => `<span class="pool-label">${esc(name)}</span>`;
    const name = (tp) => `<strong class="pool-name">${esc(tx(tp.candidate))}</strong>`;
    const note = (tp) => tp.note ? `<span class="pool-secondary">${esc(tx(tp.note))}</span>` : '';
    const badge = (tp) => `<span class="badge pool-kind ${tp.kind === 'self' ? 'st-blue' : 'st-violet'}">${esc(tp.kind === 'self' ? S.recruitment.talentPoolSelf : S.recruitment.talentPoolReferral)}</span>`;
    const owner = (tp) => `<span class="pool-secondary">${esc(personName(tp.owner))}</span>`;
    const phone = (tp) => `<span class="pool-number">${esc(tp.phone || '—')}</span>`;
    const updated = (tp, compact = false) => {
      const date = tp.updatedAt || tp.createdAt;
      return `<span class="pool-number" title="${esc(dateLabel(date))}">${esc(compact ? shortDate(date) : dateLabel(date))}</span>`;
    };
    const specialty = (tp) => `<span class="pool-department">${esc(tx(tp.desiredDept || tr('Không chỉ định', 'Not specified')))}</span>
      ${tp.specialty ? `<span class="pool-secondary">${esc(tx(tp.specialty))}</span>` : ''}`;
    const actions = (tp) => `<div class="pool-actions">
      <button type="button" class="btn ghost pool-action" data-action="download-talent-pool-cv" data-id="${esc(tp.id)}" aria-label="${esc(tr('Tải CV', 'Download CV'))}">${icon('download', 'xs')} CV</button>
      <button type="button" class="btn ghost pool-action" data-action="copy-text" data-text="${esc(tp.phone)}" aria-label="${esc(tr('Sao chép số điện thoại', 'Copy phone number'))}">${icon('copy', 'xs')} ${tr('SĐT', 'Phone')}</button>
      ${!isHr && tp.owner === u?.id ? `<button type="button" class="btn ghost pool-action" data-action="edit-talent-pool" data-id="${esc(tp.id)}">${icon('edit', 'xs')} ${tr('Sửa', 'Edit')}</button>` : ''}
      ${canDeleteTalentPool(tp, u) ? `<button type="button" class="btn ghost pool-action pool-action-remove" data-action="delete-talent-pool" data-id="${esc(tp.id)}">${icon('close', 'xs')} ${esc(S.common.delete)}</button>` : ''}
    </div>`;

    if (isMobile) {
      return `
        ${isHr ? `<div class="m-pad pool-filter">
          <strong>${tr(`${items.length} hồ sơ`, `${items.length} profiles`)}</strong>
          ${renderRecruitDeptOptions(deptOptions, deptFilter)}
        </div>` : ''}
        <div class="m-pad pool-cards">
          ${items.length ? items.map(tp => `
            <article class="pool-card">
              <div class="pool-card-title">
                <div class="pool-stack">${name(tp)}${note(tp)}</div>
                ${badge(tp)}
              </div>
              <div class="pool-card-facts">
                <div class="pool-stack">${label(S.recruitment.phone)}${phone(tp)}</div>
                <div class="pool-stack">${label(columns[4])}${updated(tp)}</div>
                <div class="pool-stack">${label(columns[2])}${specialty(tp)}</div>
                <div class="pool-stack">${label(tr('Người gửi', 'Submitter'))}${owner(tp)}</div>
              </div>
              ${actions(tp)}
            </article>
          `).join('') : mEmptyState({ iconName: 'inbox', title: S.recruitment.talentPoolEmpty })}
        </div>
      `;
    }

    return `
      <section class="talent-pool-section" id="talent-pool-section">
        ${items.length ? `
          <div class="pool-table-wrap">
            <table class="pool-table" aria-label="${esc(tr('Kho hồ sơ', 'Talent Pool'))}">
              <colgroup><col><col><col><col><col><col></colgroup>
              <thead><tr>${columns.map(column => `<th scope="col">${esc(column)}</th>`).join('')}</tr></thead>
              <tbody>
                ${items.map(tp => `
                  <tr>
                    <th scope="row"><div class="pool-stack">${name(tp)}${note(tp)}</div></th>
                    <td>${phone(tp)}</td>
                    <td><div class="pool-stack">${specialty(tp)}</div></td>
                    <td><div class="pool-stack">${badge(tp)}${owner(tp)}</div></td>
                    <td>${updated(tp, true)}</td>
                    <td>${actions(tp)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : empty(S.recruitment.talentPoolEmpty)}
      </section>
    `;
  }

  function renderTalentPoolFormPage(editId) {
    const u = currentUser();
    if (!u) return empty();
    const pool = db?.talentPool || [];
    const existing = editId ? pool.find(x => x.id === editId) : null;
    if (editId && (!existing || existing.owner !== u.id)) {
      return empty(S.common.denied, btn(S.common.back, 'back-to-recruitment', 'left'));
    }
    const quota = talentPoolQuotaStatus(u.id);
    const defaultKind = existing ? existing.kind : (quota.canSelf ? 'self' : 'referral');
    const depts = getRecruitmentDepts();
    const isMob = typeof isMobileShell === 'function' && isMobileShell();
    const fieldsHtml = `
      <form id="talent-pool-form" data-id="${esc(existing?.id || '')}" class="stack gap14" novalidate>
        ${!existing ? `
          <div class="field">
            <label for="tp-kind">${tr('Loại hồ sơ', 'Profile Type')}</label>
            <select name="kind" id="tp-kind">
              <option value="self" ${defaultKind==='self'?'selected':''}>${esc(S.recruitment.talentPoolSelf)}</option>
              <option value="referral" ${defaultKind==='referral'?'selected':''}>${esc(S.recruitment.talentPoolReferral)}</option>
            </select>
          </div>
        ` : `<input type="hidden" name="kind" value="${esc(existing.kind)}">`}
        <div class="field">
          <label for="tp-name">${esc(S.recruitment.name)} *</label>
          <input name="candidate" id="tp-name" maxlength="100" value="${esc(existing ? tx(existing.candidate) : (defaultKind === 'self' ? tx(u.name) : ''))}" placeholder="${esc(tr('Nhập họ tên ứng viên', 'Enter candidate full name'))}" required>
        </div>
        <div class="form-grid">
          <div class="field">
            <label for="tp-phone">${esc(S.recruitment.phone)} *</label>
            <input name="phone" id="tp-phone" type="tel" inputmode="tel" maxlength="14" value="${esc(existing?.phone || '')}" placeholder="${esc(S.recruitment.phonePlaceholder)}" required>
          </div>
          <div class="field">
            <label for="tp-dept">${tr('Bộ phận quan tâm', 'Preferred Department')}</label>
            <select name="desiredDept" id="tp-dept">
              ${depts.map(d => `<option value="${esc(d)}" ${existing?.desiredDept===d?'selected':''}>${esc(tx(d))}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field">
          <label for="tp-specialty">${tr('Chuyên môn / Kinh nghiệm chính *', 'Specialty / Core Experience *')}</label>
          <input name="specialty" id="tp-specialty" maxlength="140" value="${esc(tx(existing?.specialty || ''))}" placeholder="${esc(tr('VD: 3 năm vận hành sấy công nghiệp / bảo trì PLC', 'e.g. 3 yrs industrial drying / PLC maintenance'))}" required>
        </div>
        <div class="field">
          <label for="tp-note">${tr('Ghi chú thêm', 'Additional Notes')}</label>
          <textarea name="note" id="tp-note" rows="3" maxlength="400" placeholder="${esc(tr('Thời gian có thể nhận việc hoặc thông tin bổ sung...', 'Availability or extra notes...'))}">${esc(tx(existing?.note || ''))}</textarea>
        </div>
        <div class="field">
          <label for="talent-pool-cv">${esc(S.recruitment.cv)} ${existing ? tr('(để trống nếu giữ nguyên tệp cũ)', '(leave blank to keep existing file)') : '*'}</label>
          <input id="talent-pool-cv" name="cv" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" class="sr-only">
          <button class="file-zone" type="button" data-action="choose-talent-cv">${icon('upload')}<span><span id="talent-pool-cv-name">${esc(existing?.cv?.name || S.recruitment.cv)}</span><small class="muted" style="display:block">${esc(tr('PDF, JPG, PNG hoặc WebP, tối đa 1,5 MB.', 'PDF, JPG, PNG, or WebP, up to 1.5 MB.'))}</small></span></button>
        </div>
        <label class="check"><input name="consent" type="checkbox" ${existing?.kind === 'referral' && existing.consent ? 'checked' : ''}><span>${esc(S.recruitment.consent)}</span></label>
      </form>
    `;
    if (isMob) {
      return `
        <div class="m-page m-has-sticky-footer">
          ${mSubpageHeader({ title: existing ? tr('Cập nhật hồ sơ', 'Update Profile') : S.recruitment.talentPoolNew, fallback: 'recruitment' })}
          <div class="m-sub-body">
            ${fieldsHtml}
          </div>
          ${mStickyFooter(`
            <button type="button" class="btn ghost" data-action="back-to-recruitment">${esc(S.common.cancel)}</button>
            ${existing ? `<button type="submit" form="talent-pool-form" class="btn primary grow">${icon('check', 'sm')} ${esc(S.common.save)}</button>` : sendButtonMarkup(S.recruitment.send, { formId: 'talent-pool-form', grow: true })}
          `)}
        </div>
      `;
    }
    return `
      <div class="form-page-wrap">
        <div class="nav-back-row">
          <div>
            <h1>${esc(existing ? tr('Cập nhật hồ sơ', 'Update Profile') : S.recruitment.talentPoolNew)}</h1>
          </div>
          ${btn(S.common.back, 'back-to-recruitment', 'left')}
        </div>
        <div class="form-page-panel">
          ${fieldsHtml}
          <div class="row gap12 mt24" style="justify-content:flex-end">
            ${btn(S.common.cancel, 'back-to-recruitment')}
            ${existing ? `<button type="submit" form="talent-pool-form" class="btn primary">${icon('check', 'sm')} ${esc(S.common.save)}</button>` : sendButtonMarkup(S.recruitment.send, { formId: 'talent-pool-form' })}
          </div>
        </div>
      </div>
    `;
  }

  async function submitTalentPool(form) {
    const u = currentUser();
    if (!u) return toast(S.common.denied, true);
    clearError(form);
    const editId = form.dataset.id || '';
    const pool = db.talentPool = db.talentPool || [];
    const existing = editId ? pool.find(x => x.id === editId) : null;
    if (editId && (!existing || existing.owner !== u.id)) return toast(S.common.denied, true);

    const fd = new FormData(form);
    const kind = String(fd.get('kind') || existing?.kind || 'referral') === 'self' ? 'self' : 'referral';
    const candidate = String(fd.get('candidate') || '').trim();
    const phoneRaw = String(fd.get('phone') || '').trim();
    const phoneKey = normalizePhoneKey(phoneRaw);
    const desiredDept = String(fd.get('desiredDept') || '').trim();
    const specialty = String(fd.get('specialty') || '').trim();
    const note = String(fd.get('note') || '').trim();
    const file = $('#talent-pool-cv')?.files[0];

    if (!validText(candidate, 2, 100) || !validText(specialty, 2, 140)) return formError(form, S.common.required);
    if (!phoneKey) return formError(form, S.recruitment.phoneInvalid);
    if (pool.some(x => x.phoneKey === phoneKey && x.id !== editId)) return formError(form, S.recruitment.talentPoolPhoneDup);

    if (!existing) {
      const q = talentPoolQuotaStatus(u.id);
      if (kind === 'self' && !q.canSelf) return formError(form, S.recruitment.talentPoolQuota);
      if (kind === 'referral' && !q.canRef) return formError(form, S.recruitment.talentPoolQuota);
    }

    if (file || !existing?.cv) {
      const error = validateRecruitmentCv(file);
      if (error) return formError(form, error);
    }
    if (kind === 'referral' && !requireReferralConsent(form, fd)) return;

    const send = beginSendFeedback(form);
    if (!send) return;
    try {
      const cv = file ? await readFile(file) : existing.cv;
      if (!send.isCurrent()) return;
      const now = ENV.businessDate;
      if (existing) {
        const before = { ...existing };
        existing.candidate = candidate;
        existing.phone = phoneKey;
        existing.phoneKey = phoneKey;
        existing.desiredDept = desiredDept;
        existing.specialty = specialty;
        existing.note = note;
        existing.cv = cv;
        existing.consent = true;
        existing.updatedAt = now;
        if (!persist()) {
          Object.assign(existing, before);
          return formError(form, S.common.notStored);
        }
      } else {
        pool.unshift({
          id: uid('TP'),
          kind,
          owner: u.id,
          candidate,
          phone: phoneKey,
          phoneKey,
          desiredDept,
          specialty,
          note,
          consent: true,
          cv,
          createdAt: now,
          updatedAt: now
        });
        if (!persist()) {
          pool.shift();
          return formError(form, S.common.notStored);
        }
      }
      if (!await send.success()) return;
      toast(existing ? S.recruitment.talentPoolUpdated : S.recruitment.talentPoolCreated);
      go('recruitment');
    } catch {
      if (send.isCurrent()) formError(form, S.common.fileError);
    } finally {
      send.release();
    }
  }
