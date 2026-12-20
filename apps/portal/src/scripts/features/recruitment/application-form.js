function renderApplicationFormPage() {
    const u=currentUser(),ctx=state.formContext||{jobIndex:0,type:'internal'},job=S.jobs[ctx.jobIndex];
    if(!u||!job)return empty();
    if(isJobExpired(job)) {
      if (typeof isMobileShell === 'function' && isMobileShell()) {
        return `<div class="m-page">${mSubpageHeader({ title: S.recruitment.expired, fallback: 'recruitment' })}<div class="m-sub-body">${mEmptyState({ iconName: 'clock', title: S.recruitment.expiredBlocked })}</div></div>`;
      }
      return `<div class="form-page-wrap"><div class="nav-back-row"><div><h1>${esc(tx(job.title))}</h1></div>${btn(S.common.back,'back-to-recruitment','left')}</div>${empty(S.recruitment.expiredBlocked,btn(S.common.back,'back-to-recruitment','left','primary'))}</div>`;
    }
    const type=ctx.type;
    if (typeof isMobileShell === 'function' && isMobileShell()) {
      return `
        <div class="m-page m-has-sticky-footer">
          ${mSubpageHeader({ title: type==='internal'?S.recruitment.apply:S.recruitment.refer, fallback: 'recruitment' })}
          <div class="m-sub-body">
            <div class="m-detail-meta">
              <strong style="display:block;font-size:15px">${esc(tx(job.title))}</strong>
              <span class="small muted">${esc(tx(job.department))} · ${esc(S.recruitment.factory)}</span>
            </div>
            <form id="application-form" data-job="${ctx.jobIndex}" data-type="${type}" class="stack gap14" novalidate>
              <div class="field"><label for="candidate-name">${S.recruitment.name}</label><input name="name" id="candidate-name" maxlength="100" value="${type==='internal'?esc(tx(u.name)):''}" ${type==='internal'?'readonly':''}></div>
              ${type==='external'?`
                <div class="field"><label for="candidate-phone">${S.recruitment.phone}</label><input name="phone" id="candidate-phone" type="tel" inputmode="tel" placeholder="${S.recruitment.phonePlaceholder}" maxlength="12"></div>
                <div class="field"><label for="application-cv">${S.recruitment.cv}</label><input id="application-cv" name="cv" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" class="sr-only"><button class="file-zone" type="button" data-action="choose-cv">${icon('upload')}<span><span id="application-cv-name">${S.recruitment.cv}</span><small class="muted" style="display:block">${esc(tr('PDF, JPG, PNG hoặc WebP, tối đa 1,5 MB.', 'PDF, JPG, PNG, or WebP, up to 1.5 MB.'))}</small></span></button></div>
                <label class="check"><input name="consent" type="checkbox"><span>${S.recruitment.consent}</span></label>
              `:`
                <div class="field"><label for="candidate-code">${S.login.employeeCode}</label><input id="candidate-code" value="${esc(u.id)}" readonly></div>
                <p class="notice m0">${S.recruitment.autofill}</p>
              `}
            </form>
          </div>
          ${mStickyFooter(`
            <button type="button" class="btn ghost" data-action="back-to-recruitment">${esc(S.common.cancel)}</button>
            ${sendButtonMarkup(S.recruitment.send, { formId: 'application-form', grow: true })}
          `)}
        </div>
      `;
    }
    return `<div class="form-page-wrap">
      <div class="nav-back-row">
        <div><h1>${type==='internal'?S.recruitment.apply:S.recruitment.refer}</h1><p class="small muted mt8">${esc(tx(job.title))} · ${esc(tx(job.department))} · ${S.recruitment.factory}</p></div>
        ${btn(S.common.back,'back-to-recruitment','left')}
      </div>
      <div class="form-page-panel">
        <form id="application-form" data-job="${ctx.jobIndex}" data-type="${type}" novalidate>
          <div class="stack">
            <div class="field"><label for="candidate-name">${S.recruitment.name}</label><input name="name" id="candidate-name" maxlength="100" value="${type==='internal'?esc(tx(u.name)):''}" ${type==='internal'?'readonly':''}></div>
            ${type==='external'?`
              <div class="field"><label for="candidate-phone">${S.recruitment.phone}</label><input name="phone" id="candidate-phone" type="tel" inputmode="tel" placeholder="${S.recruitment.phonePlaceholder}" maxlength="12"></div>
              <div class="field"><label for="application-cv">${S.recruitment.cv}</label><input id="application-cv" name="cv" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" class="sr-only"><button class="file-zone" type="button" data-action="choose-cv">${icon('upload')}<span><span id="application-cv-name">${S.recruitment.cv}</span><small class="muted" style="display:block">${esc(tr('PDF, JPG, PNG hoặc WebP, tối đa 1,5 MB.', 'PDF, JPG, PNG, or WebP, up to 1.5 MB.'))}</small></span></button></div>
              <label class="check"><input name="consent" type="checkbox"><span>${S.recruitment.consent}</span></label>
            `:`
              <div class="field"><label for="candidate-code">${S.login.employeeCode}</label><input id="candidate-code" value="${esc(u.id)}" readonly></div>
              <p class="notice">${S.recruitment.autofill}</p>
            `}
          </div>
          <div class="row gap12 mt24" style="justify-content:flex-end">
            ${btn(S.common.cancel,'back-to-recruitment')}
            ${sendButtonMarkup(S.recruitment.send)}
          </div>
        </form>
      </div>
    </div>`;
  }

  function validateRecruitmentCv(file) {
    if (!file) return tr('Chọn tệp CV trước khi gửi.', 'Choose a CV file before submitting.');
    if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      return tr('Chỉ nhận CV dạng PDF, JPG, PNG hoặc WebP.', 'CV files must be PDF, JPG, PNG, or WebP.');
    }
    if (file.size === 0) return tr('Tệp CV trống. Hãy chọn tệp khác.', 'The CV file is empty. Choose another file.');
    if (file.size > 1.5 * 1024 * 1024) {
      return tr('Tệp CV vượt quá 1,5 MB.', 'The CV file exceeds 1.5 MB.');
    }
    return '';
  }

  function requireReferralConsent(form, fd) {
    if (fd.has('consent')) return true;
    formError(form, tr('Xác nhận ứng viên đã đồng ý chia sẻ CV.', 'Confirm that the candidate agreed to share their CV.'));
    return false;
  }

async function submitApplication(form) {
    const u=currentUser(),fd=new FormData(form),job=Number(form.dataset.job),type=form.dataset.type;clearError(form);if(!u||!S.jobs[job]||!['internal','external'].includes(type))return toast(S.common.denied,true);
    if(isJobExpired(S.jobs[job]))return formError(form,S.recruitment.expiredBlocked);
    const name=type==='internal'?u.name:String(fd.get('name')||'').trim(),phone=String(fd.get('phone')||'').trim(),file=$('#application-cv')?.files[0];if(!validText(name,2,100))return formError(form,S.common.required);
    if(type==='external'&&!normalizePhoneKey(phone))return formError(form,S.recruitment.phoneInvalid);
    if (type === 'external') {
      const error = validateRecruitmentCv(file);
      if (error) return formError(form, error);
      if (!requireReferralConsent(form, fd)) return;
    }
    const send = beginSendFeedback(form);
    if (!send) return;
    try{
      const cv=type==='external'?await readFile(file):null;
      if (!send.isCurrent()) return;
      const initialStatus = 'received';
      const a={
        id:uid('A'),
        job,
        type,
        candidate:name,
        phone:type==='external'?phone:'',
        owner:u.id,
        status:initialStatus,
        step:0,
        trialConfirmed:false,
        trialConfirmedBy:null,
        trialConfirmedOn:null,
        date:ENV.businessDate,
        cv,
        consent:type==='external',
        history:[{
          at:ENV.businessDate,
          by:u.id,
          action:'create',
          from:null,
          to:initialStatus,
          note:tr('Nộp hồ sơ ứng tuyển', 'Application submitted')
        }]
      };
      db.applications.push(a);
      if (canPersist(state) && !persist()) {
        db.applications.pop();
        return formError(form, S.common.notStored);
      }
      db.people.filter(recruiter).forEach(p=>notify(p.id,fmt(S.recruitment.newApplicationNotice,{name,job:S.jobs[job].title}),'recruitment',a.id,'application'));
      persist();
      if (!await send.success()) return;
      go('recruitment');toast(S.recruitment.sent);playSound();
    } catch {
      if (send.isCurrent()) formError(form, S.common.fileError);
    } finally {
      send.release();
    }
  }

