function renderServiceExtraFields(serviceType, meta = {}) {
    if (serviceType === 'insurance') {
      const val = meta?.insuranceType || S.tickets.insuranceTypes[0];
      return `
        <div class="service-extra-panel">
          <div class="field">
            <label for="ticket-insurance-type">${tr('Nghiệp vụ bảo hiểm', 'Insurance Matter')}</label>
            <select id="ticket-insurance-type" name="insuranceType">
              ${S.tickets.insuranceTypes.map(item => `<option value="${esc(item)}" ${val === item ? 'selected' : ''}>${esc(item)}</option>`).join('')}
            </select>
          </div>
        </div>
      `;
    }
    if (serviceType === 'document') {
      const docType = meta?.docType || S.tickets.documentTypes[0];
      const purpose = meta?.purpose || '';
      const lang = meta?.language || 'VI';
      const delivery = meta?.delivery || 'DIGITAL';
      return `
        <div class="service-extra-panel">
          <div class="form-grid">
            <div class="field">
              <label for="ticket-doc-type">${tr('Loại giấy tờ', 'Document Type')}</label>
              <select id="ticket-doc-type" name="docType">
                ${S.tickets.documentTypes.map(item => `<option value="${esc(item)}" ${docType === item ? 'selected' : ''}>${esc(item)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="ticket-doc-purpose">${tr('Mục đích', 'Purpose')}</label>
              <input id="ticket-doc-purpose" name="docPurpose" maxlength="160" placeholder="${esc(tr('Ví dụ: Hồ sơ ngân hàng...', 'e.g. Bank loan verification...'))}" value="${esc(purpose)}">
            </div>
            <div class="field">
              <label for="ticket-doc-lang">${tr('Ngôn ngữ', 'Language')}</label>
              <select id="ticket-doc-lang" name="docLang">
                ${Object.entries(S.tickets.documentLanguages).map(([k, v]) => `<option value="${k}" ${lang === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="ticket-doc-delivery">${tr('Hình thức nhận', 'Delivery')}</label>
              <select id="ticket-doc-delivery" name="docDelivery">
                ${Object.entries(S.tickets.documentDeliveries).map(([k, v]) => `<option value="${k}" ${delivery === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}
              </select>
            </div>
          </div>
        </div>
      `;
    }
    if (serviceType === 'interdept') {
      const sug = meta?.suggestedDept || '';
      return `
        <div class="service-extra-panel">
          <div class="field">
            <label for="ticket-suggested-dept">${S.tickets.suggestedDept}</label>
            <select id="ticket-suggested-dept" name="suggestedDept">
              <option value="">${S.tickets.suggestedDeptDefault}</option>
              ${Object.entries(S.tickets.depts).filter(([k]) => k !== 'HR').map(([k, v]) => `<option value="${k}" ${sug === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}
            </select>
          </div>
        </div>
      `;
    }
    return '';
  }

  function renderTicketFormDynamicSection(d) {
    const tType = d.ticketType || 'request';
    if (tType === 'request') {
      const reqServices = ['payroll', 'insurance', 'document', 'interdept'];
      const svc = reqServices.includes(d.serviceType) ? d.serviceType : 'payroll';
      return `
        <div class="form-grid">
          <div class="field">
            <label for="ticket-service">${S.tickets.serviceType}</label>
            <select id="ticket-service" name="serviceType">
              ${reqServices.map(k => `<option value="${k}" ${svc === k ? 'selected' : ''}>${esc(S.tickets.serviceTypes[k])}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>${S.tickets.priority}</label>
            <div class="priority-toggle-group" role="radiogroup" aria-label="${S.tickets.priority}">
              ${['normal', 'high'].map(k => {
                const cur = d.priority === 'high' ? 'high' : 'normal';
                return `
                  <label class="priority-toggle-opt is-${k}">
                    <input type="radio" name="priority" value="${k}" ${cur === k ? 'checked' : ''}>
                    <span class="prio-tick">${icon('check', 'xs')}</span>
                    <span>${esc(S.tickets.priorities[k])}</span>
                  </label>
                `;
              }).join('')}
            </div>
          </div>
          <div id="service-extra-fields" class="full">${renderServiceExtraFields(svc, d.serviceMeta)}</div>
        </div>
      `;
    }
    const topics = tType === 'report' ? S.tickets.reportTopics : S.tickets.complaintTopics;
    const topicVal = topics.includes(d.topic) ? d.topic : topics[0];
    const isAnon = d.anonymous ?? tType === 'report';
    return `
      <div class="form-grid">
        <div class="field full">
          <label for="ticket-topic">${tType === 'report' ? tr('Nhóm báo cáo', 'Report Category') : tr('Chủ đề khiếu nại', 'Complaint Topic')}</label>
          <select id="ticket-topic" name="topic">
            ${topics.map(item => `<option value="${esc(item)}" ${topicVal === item ? 'selected' : ''}>${esc(item)}</option>`).join('')}
          </select>
        </div>
        <div class="field full">
          <input type="hidden" name="anonymous" value="${isAnon}">
          <span class="ticket-field-label">${tr('Danh tính người gửi', 'Sender Identity')}</span>
          <button type="button" class="ticket-privacy-switch${isAnon ? ' active' : ''}" data-action="toggle-anonymous" role="switch" aria-label="${S.tickets.anonymous}" aria-checked="${isAnon}">
            <span class="ticket-privacy-option is-named" aria-hidden="true">${icon('user', 'sm')}${tr('Có tên', 'Named')}</span>
            <span class="ticket-privacy-option is-anonymous" aria-hidden="true">${icon('lock', 'sm')}${S.common.anonymous}</span>
          </button>
        </div>
        <fieldset id="anonymous-recipient-block" class="field full ticket-recipient${isAnon ? '' : ' hidden'}">
          <legend>${S.tickets.anonymousRecipientLabel}</legend>
          <div class="anon-recipient-row">
            <label class="anon-recipient-opt">
              <input type="radio" name="anonymousRecipient" value="HR_POOL" ${(!d.anonymousRecipient || d.anonymousRecipient === 'HR_POOL') ? 'checked' : ''}>
              <span>${S.tickets.anonymousPool}</span>
            </label>
            <label class="anon-recipient-opt">
              <input type="radio" name="anonymousRecipient" value="HR_MANAGER" ${d.anonymousRecipient === 'HR_MANAGER' ? 'checked' : ''}>
              <span>${S.tickets.anonymousHead}</span>
            </label>
          </div>
        </fieldset>
      </div>
    `;
  }

  const ticketTextLimits = {
    title: { min: 3, max: 160 },
    body: { min: 8, max: 4000 }
  };

  function ticketTextHint(name) {
    const { min } = ticketTextLimits[name];
    return tr(`Ít nhất ${min} ký tự.`, `At least ${min} characters.`);
  }

  function ticketTextCount(name, value) {
    return `(${value.length} / ${ticketTextLimits[name].max} ${tr('ký tự', 'chars')})`;
  }

  function renderTicketTextField(name, value) {
    const { max } = ticketTextLimits[name];
    const id = `ticket-${name}`;
    const label = name === 'title' ? S.tickets.title : S.tickets.body;
    const placeholder = name === 'title' ? S.tickets.titlePlaceholder : S.tickets.bodyPlaceholder;
    const attrs = `name="${name}" id="${id}" maxlength="${max}" placeholder="${esc(placeholder)}" aria-describedby="${id}-feedback" data-ticket-text required`;
    return `
      <div class="field full ticket-text-field">
        <label for="${id}">${esc(label)}</label>
        ${name === 'title'
          ? `<input ${attrs} enterkeyhint="next" value="${esc(value)}">`
          : `<textarea ${attrs} rows="4">${esc(value)}</textarea>`}
        <div class="ticket-field-meta">
          <span class="ticket-field-feedback" id="${id}-feedback" data-ticket-feedback>${ticketTextHint(name)}</span>
          ${name === 'body' ? `<span id="ticket-body-count" data-ticket-count aria-hidden="true">${ticketTextCount(name, value)}</span>` : ''}
        </div>
      </div>`;
  }

  function updateTicketTextField(field, value = field.value) {
    const { min, max } = ticketTextLimits[field.name];
    const valid = validText(value, min, max);
    const feedback = field.closest('.ticket-text-field')?.querySelector('[data-ticket-feedback]');
    if (!feedback) return valid;
    if (valid) {
      field.removeAttribute('aria-invalid');
      feedback.textContent = ticketTextHint(field.name);
    } else {
      field.setAttribute('aria-invalid', 'true');
      feedback.textContent = value.trim().length < min
        ? tr(`Nhập ít nhất ${min} ký tự.`, `Enter at least ${min} characters.`)
        : tr(`Nhập tối đa ${max} ký tự.`, `Enter at most ${max} characters.`);
    }
    return valid;
  }

  function handleTicketTextInput(field, isComposing) {
    if (!Object.hasOwn(ticketTextLimits, field.name)) return;
    const counter = field.closest('.ticket-text-field')?.querySelector('[data-ticket-count]');
    if (counter) counter.textContent = ticketTextCount(field.name, field.value);
    if (!isComposing && field.getAttribute('aria-invalid') === 'true') updateTicketTextField(field);
  }

  function validateTicketTextFields(form, values) {
    let firstInvalid = null;
    for (const name of Object.keys(ticketTextLimits)) {
      const field = form.elements.namedItem(name);
      if (!field?.matches('[data-ticket-text]')) {
        formError(form, S.common.required);
        return false;
      }
      if (!updateTicketTextField(field, values[name]) && !firstInvalid) firstInvalid = field;
    }
    if (!firstInvalid) return true;
    firstInvalid.focus({ preventScroll: true });
    firstInvalid.closest('.ticket-text-field')?.scrollIntoView({ block: 'center', inline: 'nearest' });
    return false;
  }

  function isTicketCcEnabled() {
    const features = (typeof state !== 'undefined' && state?.serverState?.systemConfig?.features) || db?.systemConfig?.features || {};
    return features.enableTicketCc === true;
  }

  function renderTicketCcSection(isAnon, selectedCc = []) {
    if (!isTicketCcEnabled() || isAnon) return '';
    if (typeof window === 'undefined' || typeof window.renderCcBccPicker !== 'function') return '';
    return window.renderCcBccPicker({
      context: 'ticket',
      idPrefix: 'ticket-cc',
      allowBcc: false,
      cc: Array.isArray(selectedCc) ? selectedCc : [],
      ccLabel: tr('CC đồng nhận phiếu (tùy chọn)', 'CC recipients (optional)')
    });
  }

  function syncTicketCcVisibility(form) {
    if (!form) return;
    const host = $('#ticket-cc-section', form);
    if (!host) return;
    const ticketType = String($('input[name="ticketType"]', form)?.value || 'request');
    const isAnon = ticketType !== 'request' && $('input[name="anonymous"]', form)?.value === 'true';
    if (!isTicketCcEnabled() || isAnon) {
      host.innerHTML = '';
      host.classList.add('hidden');
      return;
    }
    host.classList.remove('hidden');
    if (!host.querySelector('[data-cc-bcc-picker]')) {
      const savedCc = state.draft?.fields?.cc || [];
      host.innerHTML = renderTicketCcSection(false, savedCc);
    }
  }

function renderTicketFormPage() {
    const u=currentUser();
    if(!u)return empty();
    const draft = getDraft();
    const d = { title: '', body: '', priority: 'normal', serviceType: 'payroll', ...draft?.fields };
    const context = state.formContext;
    const types = ['request', 'complaint', 'report'];
    if (types.includes(context?.ticketType)) d.ticketType = context.ticketType;
    else if (context?.anonymous === true) d.ticketType = 'report';
    else if (!types.includes(d.ticketType)) d.ticketType = d.anonymous || d.category === 'complaint' ? 'complaint' : 'request';
    d.anonymous = d.ticketType !== 'request' && (context?.anonymous ?? d.anonymous ?? d.ticketType === 'report');
    if (context?.serviceType) d.serviceType = context.serviceType;
    const isAnon = d.anonymous;
    state.ticketFiles=clone(draft?.files||[]);
    const submitText = d.ticketType === 'report' ? tr('Gửi báo cáo', 'Submit Report') : d.ticketType === 'complaint' ? tr('Gửi khiếu nại', 'Submit Complaint') : tr('Gửi yêu cầu', 'Submit Request');
    if (typeof isMobileShell === 'function' && isMobileShell()) {
      return `
        <div class="ticket-compose-page">
          ${mSubpageHeader({ title: S.tickets.create, fallback: 'tickets' })}
          <form id="ticket-form" novalidate>
            <div class="hp-trap" aria-hidden="true" style="opacity:0;position:absolute;top:0;left:0;height:0;width:0;z-index:-1;overflow:hidden;pointer-events:none">
              <label for="company_fax">Leave this empty</label>
              <input type="text" id="company_fax" name="company_fax" tabindex="-1" autocomplete="off" value="">
            </div>
            <input type="hidden" name="ticketType" value="${esc(d.ticketType)}">
            <div class="m-pad stack gap14" style="background:var(--surface)">
              <div class="row between items-center" style="padding:8px 12px;border-radius:10px;background:var(--soft);font-size:var(--fs-label)">
                <span class="muted">${tr('Người gửi:', 'Requester:')}</span>
                <strong id="req-info-name">${esc(isAnon ? S.tickets.anonymousSender : `${tx(u.name)} · ${u.id}`)}</strong>
                <span id="req-info-code" class="sr-only">${esc(isAnon ? tr('Đã ẩn', 'Hidden') : u.id)}</span>
                <span id="req-info-dept" class="sr-only">${esc(isAnon ? tr('Bảo mật', 'Confidential') : tx(u.department || 'iLD Coffee'))}</span>
              </div>
              <div class="field">
                <span class="ticket-field-label" id="ticket-type-label">${S.tickets.ticketType}</span>
                <div class="ticket-type-selector" role="group" aria-labelledby="ticket-type-label">
                  ${S.tickets.ticketTypeCards.map(card => `
                    <button type="button" class="ticket-type-card ${d.ticketType === card.key ? 'active' : ''}" data-action="select-ticket-type" data-type="${card.key}" aria-pressed="${d.ticketType === card.key}">
                      <span class="ticket-mode-icon">${icon(card.icon, 'md')}</span>
                      <span>${esc(card.title)}</span>
                    </button>
                  `).join('')}
                </div>
              </div>
              <div id="ticket-form-dynamic">${renderTicketFormDynamicSection(d)}</div>
              <div id="ticket-cc-section" class="field full${(!isTicketCcEnabled() || isAnon) ? ' hidden' : ''}">${renderTicketCcSection(isAnon, d.cc)}</div>
              ${renderTicketTextField('title', d.title)}
              ${renderTicketTextField('body', d.body)}
              <div class="field">
                <label for="ticket-files">${S.tickets.files}</label>
                <input id="ticket-files" type="file" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf" multiple class="sr-only">
                <button type="button" class="file-zone" data-action="choose-ticket-files">${icon('upload')}<span class="stack-sm"><span class="small ink">${S.tickets.fileChoose}</span><span class="caption muted">${S.tickets.fileHelp}</span></span></button>
                <div id="ticket-file-list" class="file-list"></div>
              </div>
            </div>
            ${mStickyFooter(`
              <button type="button" class="btn ghost" data-action="back-to-tickets">${esc(S.common.cancel)}</button>
              ${sendButtonMarkup(submitText, { labelId: 'ticket-submit-label', grow: true })}
            `)}
          </form>
        </div>
      `;
    }
    return `<div class="form-page-wrap ticket-compose-page">
      <div class="nav-back-row">
        <h1>${S.tickets.create}</h1>
        ${btn(S.common.back,'back-to-tickets','left')}
      </div>
      <div class="form-page-panel">
        <form id="ticket-form" novalidate>
          <!-- Honeypot Bot Trap (Anti-spam / Bot defense) -->
          <div class="hp-trap" aria-hidden="true" style="opacity:0;position:absolute;top:0;left:0;height:0;width:0;z-index:-1;overflow:hidden;pointer-events:none">
            <label for="company_fax">Leave this empty</label>
            <input type="text" id="company_fax" name="company_fax" tabindex="-1" autocomplete="off" value="">
          </div>
          <input type="hidden" name="ticketType" value="${esc(d.ticketType)}">

          <div class="form-section ticket-compose-main">
            <div class="field ticket-compose-mode">
              <span class="ticket-field-label" id="ticket-type-label">${S.tickets.ticketType}</span>
              <div class="ticket-type-selector" role="group" aria-labelledby="ticket-type-label">
                ${S.tickets.ticketTypeCards.map(card => `
                  <button type="button" class="ticket-type-card ${d.ticketType === card.key ? 'active' : ''}" data-action="select-ticket-type" data-type="${card.key}" aria-pressed="${d.ticketType === card.key}">
                    <span class="ticket-mode-icon">${icon(card.icon, 'md')}</span>
                    <span>${esc(card.title)}</span>
                    <span class="ticket-mode-check">${icon('check', 'xs')}</span>
                  </button>
                `).join('')}
              </div>
            </div>

            <div id="ticket-form-dynamic" class="ticket-compose-options">${renderTicketFormDynamicSection(d)}</div>
            <div id="ticket-cc-section" class="field full${(!isTicketCcEnabled() || isAnon) ? ' hidden' : ''}">${renderTicketCcSection(isAnon, d.cc)}</div>

            <div class="requester-strip" aria-label="${esc(tr('Người gửi', 'Requester'))}">
              <div class="requester-field">
                <span class="requester-label">${tr('Họ và tên', 'Full name')}</span>
                <div class="requester-value" id="req-info-name">${esc(isAnon ? S.tickets.anonymousSender : tx(u.name))}</div>
              </div>
              <div class="requester-field">
                <span class="requester-label">${tr('Mã nhân viên', 'Employee ID')}</span>
                <div class="requester-value num" id="req-info-code">${esc(isAnon ? tr('Đã ẩn', 'Hidden') : u.id)}</div>
              </div>
              <div class="requester-field">
                <span class="requester-label">${tr('Bộ phận', 'Department')}</span>
                <div class="requester-value" id="req-info-dept">${esc(isAnon ? tr('Bảo mật danh tính', 'Identity protected') : tx(u.department || 'iLD Coffee'))}</div>
              </div>
            </div>
            <div class="ticket-anonymous-note" role="status">
              ${icon('shield', 'sm')}<span>${S.tickets.anonHelp}</span>
            </div>

            <div class="form-grid ticket-compose-content">
              ${renderTicketTextField('title', d.title)}
              ${renderTicketTextField('body', d.body)}
              <div class="field full"><label for="ticket-files">${S.tickets.files}</label><input id="ticket-files" type="file" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf" multiple class="sr-only"><button type="button" class="file-zone" data-action="choose-ticket-files">${icon('upload')}<span class="stack-sm"><span class="small ink">${S.tickets.fileChoose}</span><span class="caption muted">${S.tickets.fileHelp}</span></span></button><div id="ticket-file-list" class="file-list"></div></div>
            </div>
          </div>

          <div class="form-footer-bar">
            <p class="caption muted" id="draft-status">${state.kiosk?S.tickets.kioskDraft:S.tickets.draft}</p>
            <div class="row gap12 wrap">
              ${btn(S.common.cancel,'back-to-tickets')}
              ${sendButtonMarkup(submitText, { labelId: 'ticket-submit-label' })}
            </div>
          </div>
        </form>
      </div>
    </div>`;
  }
  function collectTicketForm(form) {
    const f=new FormData(form);
    const ticketTypeRaw=String(f.get('ticketType')||'request');
    const ticketType=['request','complaint','report'].includes(ticketTypeRaw)?ticketTypeRaw:'request';
    const serviceType=ticketType==='request'?String(f.get('serviceType')||'payroll'):ticketType;
    const priority=ticketType==='request'?String(f.get('priority')||'normal'):null;
    const topic=ticketType==='request'?null:String(f.get('topic')||'');
    let serviceMeta=null;
    if(serviceType==='insurance'){
      serviceMeta={insuranceType:String(f.get('insuranceType')||S.tickets.insuranceTypes[0])};
    } else if(serviceType==='document'){
      serviceMeta={docType:String(f.get('docType')||S.tickets.documentTypes[0]),purpose:String(f.get('docPurpose')||'').trim(),language:String(f.get('docLang')||'VI'),delivery:String(f.get('docDelivery')||'DIGITAL')};
    } else if(serviceType==='interdept'){
      const sd=String(f.get('suggestedDept')||'').trim();
      serviceMeta=sd?{suggestedDept:sd}:null;
    }
    const isAnonymous = ticketType === 'request' ? false : f.get('anonymous') === 'true';
    const pickedCc = (!isAnonymous && isTicketCcEnabled() && typeof window !== 'undefined' && typeof window.readCcBccFromForm === 'function')
      ? (window.readCcBccFromForm(form).cc || [])
      : [];
    return {
      title:String(f.get('title')||''),
      body:String(f.get('body')||''),
      ticketType,
      category:ticketType==='request'?'question':'complaint',
      serviceType:['payroll','insurance','document','interdept','complaint','report'].includes(serviceType)?serviceType:'payroll',
      priority:ticketType==='request'?(priority==='high'?'high':'normal'):null,
      topic:topic||null,
      serviceMeta,
      cc:isAnonymous?[]:pickedCc,
      anonymous:isAnonymous,
      anonymousRecipient:f.get('anonymousRecipient')||'HR_POOL',
      isBot:Boolean(f.get('company_fax'))
    };
  }
  function saveTicketDraft() {
    const form = $('#ticket-form');
    if (!form || !currentUser()) return;
    syncTicketCcVisibility(form);
    state.draft = { userId: state.userId, fields: collectTicketForm(form), files: clone(state.ticketFiles) };
    state.formContext = null;
    if (!state.kiosk) {
      const drafts = readStored(STORAGE.draft, {});
      drafts[state.userId] = state.draft;
      writeStored(STORAGE.draft, drafts);
    }
  }
  function clearTicketDraft() {state.draft=null;state.ticketFiles=[];if(!state.kiosk){const drafts=readStored(STORAGE.draft,{});delete drafts[state.userId];if(Object.keys(drafts).length)writeStored(STORAGE.draft,drafts);else try{localStorage.removeItem(STORAGE.draft);}catch{}}}
  function renderTicketFiles() {const root=$('#ticket-file-list');if(root)root.innerHTML=state.ticketFiles.map((f,i)=>`<div class="file-item"><span>${icon('file','sm')}</span><span class="grow">${esc(f.name)}<span class="muted num">${S.common.dot}${fmt(S.files.size,{n:(f.size/1024/1024).toFixed(2)})}</span></span>${ibtn(S.common.delete,'remove-ticket-file','close','',`data-index="${i}"`)}</div>`).join('');}
  const allowedFileType = type => ['image/jpeg','image/png','image/webp','image/gif','application/pdf'].includes(type);
  async function addTicketFiles(input) {const files=[...input.files],all=[...state.ticketFiles,...files],guard=epoch;input.value='';if(all.length>3||all.some(f=>!allowedFileType(f.type)||f.size>1.5*1024*1024))return toast(S.tickets.fileLimit,true);try{const read=await Promise.all(files.map(readFile));if(epoch!==guard||(state.route!=='ticket-new'&&state.modal?.type!=='ticket-form'))return;state.ticketFiles.push(...read);renderTicketFiles();saveTicketDraft();}catch{toast(S.common.fileError,true);}}
  async function submitTicket(form) {
    if(!currentUser()||state.sendingTicket)return;
    clearError(form);
    const fields=collectTicketForm(form);
    if(fields.isBot) {
      toast(fmt(S.tickets.sent,{code:'HR-0499'}));
      go('tickets');
      return;
    }
    if (!validateTicketTextFields(form, fields)) return;
    if(state.ticketFiles.length>3||state.ticketFiles.some(f=>!allowedFileType(f.type)||f.size>1.5*1024*1024))return formError(form,S.tickets.fileLimit);
    const send = beginSendFeedback(form);
    if (!send) return;
    const sender=state.userId,guard=epoch,files=clone(state.ticketFiles);
    state.sendingTicket=true;
    try {
      const isAnon=fields.anonymous;
      const anonRec=isAnon?(fields.anonymousRecipient==='HR_MANAGER'?'HR_MANAGER':'HR_POOL'):null;
      const initialAssignee = isAnon ? 'ILD-003' : null;
      const ccList = isAnon ? [] : (Array.isArray(fields.cc) ? fields.cc : []);
      let srvCreated = null;
      const staticDemo = typeof isPortalStaticDemo === 'function' && isPortalStaticDemo();
      const serverRequired = hasHttpPortalOrigin() && !staticDemo;
      if (serverRequired) {
        const result = await ticketApiRequest('/tickets', {
          method: 'POST',
          body: {
            title: fields.title.trim(),
            body: fields.body.trim(),
            ticketType: fields.ticketType,
            serviceType: fields.serviceType,
            priority: fields.priority,
            anonymous: isAnon,
            cc: ccList
          }
        });
        if (!result.ok || !result.data?.id || (isAnon && !result.data.lookupKey)) {
          return formError(form, result.error || S.common.error);
        }
        srvCreated = result.data;
      } else if (!staticDemo) {
        return formError(form, S.common.error);
      }
      const lookupKey = srvCreated?.lookupKey || null;
      const serverTicket = srvCreated ? { ...srvCreated } : null;
      if (serverTicket) delete serverTicket.lookupKey;
      const t = serverTicket
        ? mergeServerTicketIntoDb(serverTicket)
        : { ...fields, id: uid('T'), code: ticketCode(), title: fields.title.trim(), body: fields.body.trim(), creator: isAnon ? null : sender, anonymous: isAnon, anonymousRecipient: anonRec, cc: ccList, primaryDept: 'HR', supportingDepts: [], received: false, receivedAt: null, receivedBy: null, deptReceived: false, deptReceivedAt: null, deptReceivedBy: null, created: ENV.businessDate, status: 'new', assignee: initialAssignee, pauses: [], csat: null, csatComment: '', lockedAt: null, pendingClosure: false, closureRequestedAt: null, autoClosed: false, attachments: files, messages: [], internalNotes: [], history: [{ date: ENV.businessDate, event: 'eventCreated', actor: isAnon ? null : sender }] };
      if (!t) return formError(form, S.common.error);
      t.serverBacked = Boolean(serverTicket);
      t.attachments = files;
      if (!serverTicket) db.tickets.push(t);
      const beforeNotices = db.notifications.length;
      if (!serverTicket && isAnon) notify('ILD-003', fmt(S.notifications.ticket, { code: t.code }), 'tickets', t.id, 'ticket');
      else if (!serverTicket) {
        ['ILD-002', 'ILD-003'].forEach(hid => notify(hid, fmt(S.notifications.ticket, { code: t.code }), 'tickets', t.id, 'ticket'));
        ccList.forEach(cid => notify(cid, fmt(S.notifications.ticket, { code: t.code }), 'tickets', t.id, 'ticket'));
      }
      clearTicketDraft();
      if (!serverTicket && canPersist(state) && !persist()) {
        db.tickets.pop();
        db.notifications.splice(0, db.notifications.length - beforeNotices);
        state.ticketFiles = files;
        saveTicketDraft();
        return formError(form, S.common.notStored);
      }
      renderSidebar();
      if (!await send.success()) return;
      state.justCreatedTicket=t.id;
      state.ticketToken=isAnon?t.code:null;
      state.ticketLookupKey=isAnon?lookupKey:null;
      state.ticketLookupCode=isAnon?t.code:null;
      state.ticketDetailTab='public';
      state.deptCoordOpen=false;
      playSound();
      toast(fmt(S.tickets.sent,{code:t.code}));
      go('ticket', t.id);
    } finally {
      if (guard === epoch) state.sendingTicket = false;
      send.release();
    }
  }
