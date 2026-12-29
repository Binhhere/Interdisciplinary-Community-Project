  function isCardCcBccEnabled() {
    if (typeof window !== 'undefined' && typeof window.isCcBccFeatureEnabled === 'function') {
      return window.isCcBccFeatureEnabled('enableCardCcBcc');
    }
    const srvVal = typeof state !== 'undefined' ? state?.serverState?.systemConfig?.features?.enableCardCcBcc : undefined;
    if (srvVal !== undefined) return srvVal !== false;
    const dbVal = typeof db !== 'undefined' ? db?.systemConfig?.features?.enableCardCcBcc : undefined;
    if (dbVal !== undefined) return dbVal !== false;
    return true;
  }

  function openCardForm(recipient=null) {
    const u = currentUser(); if (!u) return;
    const targetId = recipient || (db.people.find(p => p.id !== u.id)?.id);
    const recPerson = person(targetId);
    state.formContext = { recipient: targetId, cc: [], bcc: [], ccBccOpen: false };
    cardDesignState.currentKind = 'thanks';
    cardDesignState.mode = cardDesignState.mode || 'template';
    cardDesignState.recipientName = recPerson ? recPerson.name : '';
    cardDesignState.wishMessage = getArtisanTemplate(cardDesignState.templateId, 'thanks').defaultWish;
    if (!cardDesignState.texts || !cardDesignState.texts.length) {
      cardDesignState.texts = [{ id: 'tx_init_1', text: tr('Trân trọng cảm ơn bạn!', 'Thank you sincerely!'), x: 50, y: 22, color: '#4A2E18' }];
    }
    go('card-new');
  }

  function renderCardFormPage() {
    const u = currentUser(); if (!u) return empty();
    const recipient = state.formContext?.recipient || db.people.find(p => p.id !== u.id)?.id;
    const recPerson = person(recipient);
    if (!cardDesignState.recipientName && recPerson) {
      cardDesignState.recipientName = recPerson.name;
    }
    const recName = tx(recPerson ? recPerson.name : tr('Kỹ sư đồng nghiệp', 'Fellow Engineer'));
    const recDept = tx(recPerson ? recPerson.department : tr('Phân xưởng sản xuất', 'Production Plant'));
    const cardMsg = tr('Cảm ơn sự đóng góp bền bỉ và những sáng kiến Kaizen quý báu của bạn trong việc nâng tầm chất lượng mẻ cà phê sấy thăng hoa!', 'Thank you for your steady dedication and valuable Kaizen ideas elevating our freeze-dried coffee batches!');
    const ccBccEnabled = isCardCcBccEnabled();
    const draftCc = Array.isArray(state.formContext?.cc) ? state.formContext.cc : [];
    const draftBcc = Array.isArray(state.formContext?.bcc) ? state.formContext.bcc : [];
    const ccBccOpen = Boolean(state.formContext?.ccBccOpen);
    const ccBccTotal = draftCc.length + draftBcc.length;
    const cardCcBccToggle = (ccBccEnabled && typeof window.renderCcBccTrayToggle === 'function')
      ? window.renderCcBccTrayToggle({ idPrefix: 'card-ccbcc', trayId: 'card-ccbcc-tray', count: ccBccTotal, expanded: ccBccOpen })
      : '';
    const cardCcBccTray = (ccBccEnabled && typeof window.renderCcBccPicker === 'function')
      ? `<div id="card-ccbcc-tray" class="cc-bcc-inline-tray" data-cc-bcc-tray${ccBccOpen ? '' : ' hidden'}>
          ${window.renderCcBccPicker({ context: 'cards', idPrefix: 'card-ccbcc', compact: true, allowBcc: true, cc: draftCc, bcc: draftBcc, excludeIds: [u.id, recipient].filter(Boolean) })}
        </div>`
      : '';
    if (typeof isMobileShell === 'function' && isMobileShell() && !state.mobileFullStudio) {
      return `
        <div class="m-page m-has-sticky-footer">
          ${mSubpageHeader({ title: tr('Gửi thiệp tri ân', 'Send Recognition Card'), fallback: 'recognition' })}
          <div class="m-sub-body">
            <form id="card-form" data-mobile-quick="1" class="stack gap14" novalidate>
              <div class="field">
                <label for="card-recipient">${tr('Người nhận *', 'Recipient *')}</label>
                <select id="card-recipient" name="recipient">
                  ${db.people.filter(p => p.id !== u.id).map(p => `<option value="${p.id}" ${p.id === recipient ? 'selected' : ''}>${esc(tx(p.name) + S.common.dot + generalRoleTitle(p))}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="card-visibility">${tr('Phạm vi hiển thị', 'Visibility')}</label>
                <select id="card-visibility" name="visibility">
                  <option value="private" ${state.formContext?.visibility !== 'public' ? 'selected' : ''}>${tr('Riêng tư', 'Private')}</option>
                  <option value="public" ${state.formContext?.visibility === 'public' ? 'selected' : ''}>🌐 ${tr('Tường công khai (chờ duyệt)', 'Public Wall (pending approval)')}</option>
                </select>
              </div>
              ${ccBccEnabled ? `<div class="stack gap8">${cardCcBccToggle}${cardCcBccTray}</div>` : ''}
              <div class="field">
                <label>${tr('Giá trị cốt lõi', 'Core Value')}</label>
                <div class="row gap8 wrap">
                  ${(S.recognition.values || []).map((val, vi) => `
                    <label class="m-pill-check"><input type="radio" name="value" value="${vi}" ${vi === 0 ? 'checked' : ''}><span>${esc(val)}</span></label>
                  `).join('')}
                </div>
              </div>
              <div class="field">
                <label for="card-quick-msg">${tr('Lời cảm ơn *', 'Message *')}</label>
                <textarea id="card-quick-msg" name="message" rows="4" maxlength="500" required>${esc(tx(cardDesignState.wishMessage) || cardMsg)}</textarea>
              </div>
              <button type="button" class="btn ghost" data-action="m-open-card-studio">🎨 ${tr('Mở iLD Studio thiết kế thiệp', 'Open iLD Studio Card Designer')}</button>
            </form>
          </div>
          ${mStickyFooter(`
            <button type="button" class="btn ghost" data-action="back-to-recognition">${esc(S.common.cancel)}</button>
            <button type="submit" form="card-form" class="btn primary grow">${icon('send', 'sm')} ${tr('Gửi Thiệp Tri Ân', 'Send Card')}</button>
          `)}
        </div>
      `;
    }
    const mobileOnlyFast = isMobileCardViewport();
    const editorMode = mobileOnlyFast ? 'fast' : (cardDesignState.editorMode || 'canva');
    let editorSrc = `./editor/index.html?kind=thanks&recipient=${encodeURIComponent(recName)}&department=${encodeURIComponent(recDept)}&message=${encodeURIComponent(cardMsg)}`;
    if (editorMode === 'fast') {
      editorSrc = `./cards/kudos_fast.html?kind=thanks&to=${encodeURIComponent(recName)}&from=${encodeURIComponent(tx(u.name))}&role=${encodeURIComponent(generalRoleTitle(u))}&date=${encodeURIComponent(dateLabel(ENV.businessDate))}&occasion=kaizen`;
    } else {
      editorSrc = interactiveCardUrl(editorMode, recName) || editorSrc;
    }

    return `
      <div class="studio-page-layout${ccBccEnabled && ccBccOpen ? ' has-cc-bcc-open' : ''}" style="display:flex; flex-direction:column; width:100%; height:100%; flex:1 1 0%; min-height:0; overflow:hidden; gap:8px;">
        <!-- TOP STUDIO COMMAND BAR -->
        <form id="card-form" data-editor-mode="${editorMode}" novalidate style="margin:0; display:flex; flex-direction:column; flex:1 1 0%; height:100%; min-height:0; overflow:hidden; gap:8px;">
          <div class="studio-header-card">
            ${mobileOnlyFast ? '' : `
            <!-- STUDIO MODE SELECTOR (DESKTOP ONLY) -->
            <div class="studio-mode-pills" role="tablist">
              <button type="button" role="tab" aria-selected="${editorMode === 'canva'}" class="studio-mode-btn desktop-card-mode${editorMode === 'canva' ? ' is-active' : ''}" data-action="switch-card-editor-mode" data-mode="canva">
                ${tr('Thiết kế thiệp', 'Designer')}
              </button>
              <button type="button" role="tab" aria-selected="${editorMode === 'fast'}" class="studio-mode-btn${editorMode === 'fast' ? ' is-active' : ''}" data-action="switch-card-editor-mode" data-mode="fast">
                ${tr('Soạn nhanh', 'Quick Card')}
              </button>
              <button type="button" role="tab" aria-selected="${editorMode === 'interactive_zodiac'}" class="studio-mode-btn desktop-card-mode${editorMode === 'interactive_zodiac' ? ' is-active' : ''}" data-action="switch-card-editor-mode" data-mode="interactive_zodiac">
                ${tr('Bản đồ sao', 'Star Map')}
              </button>
              <button type="button" role="tab" aria-selected="${editorMode === 'interactive_cartoon'}" class="studio-mode-btn desktop-card-mode${editorMode === 'interactive_cartoon' ? ' is-active' : ''}" data-action="switch-card-editor-mode" data-mode="interactive_cartoon">
                ${tr('Hộp quà', 'Gift Box')}
              </button>
            </div>
            `}

            <!-- CONTROLS: RECIPIENT & VISIBILITY & SUBMIT CTA -->
            <div class="studio-controls-row">
              <div class="studio-field">
                <label for="card-recipient" class="studio-label">${tr('Người nhận:', 'To:')}</label>
                <select id="card-recipient" name="recipient" class="studio-select">
                  ${db.people.filter(p => p.id !== u.id).map(p => `
                    <option value="${p.id}" ${p.id === recipient ? 'selected' : ''}>
                      ${esc(tx(p.name) + S.common.dot + generalRoleTitle(p))}
                    </option>
                  `).join('')}
                </select>
              </div>

              <div class="studio-field">
                <label class="studio-label">${tr('Phạm vi:', 'Visibility:')}</label>
                <select name="visibility" class="studio-select">
                  <option value="private" ${state.formContext?.visibility !== 'public' ? 'selected' : ''}>${tr('Riêng tư', 'Private')}</option>
                  <option value="public" ${state.formContext?.visibility === 'public' ? 'selected' : ''}>${tr('Công khai', 'Public')}</option>
                </select>
              </div>

              ${cardCcBccToggle}

              <button type="submit" class="btn primary studio-send">
                ${icon('send','sm')} ${tr('Gửi Thiệp Tri Ân', 'Send Card')}
              </button>
            </div>
          </div>

          ${cardCcBccTray}

          <!-- FULL-WIDTH CANVA CANVAS FRAME -->
          <div id="canva-editor-frame-container" style="flex:1 1 0%; height:100%; min-height:0; width:100%; border-radius:10px; overflow:hidden; border:1px solid var(--line); box-shadow:0 4px 16px rgba(0,0,0,0.06); background:#f8f9fb; position:relative;">
            <iframe 
              id="ild-canva-iframe" 
              src="${editorSrc}" 
              data-recipient-name="${esc(recName)}"
              data-recipient-department="${esc(recDept)}"
              style="width:100%; height:100%; border:none; display:block;"
              title="${esc(tr('Trình thiết kế đồ họa iLD Studio', 'iLD Studio Card Designer'))}"
              allow="clipboard-write"
            ></iframe>
          </div>
        </form>
      </div>
    `;
  }

  function syncRecognitionRecipient(select) {
    const recipient = person(select.value);
    const frame = select.form?.querySelector('#ild-canva-iframe');
    if (!recipient || !frame) return;
    state.formContext = { ...state.formContext, recipient: recipient.id };
    const mode = select.form.dataset.editorMode;
    const interactiveUrl = interactiveCardUrl(mode, recipient.name);
    if (interactiveUrl) {
      frame.src = interactiveUrl;
      return;
    }
    if (mode === 'fast') {
      frame.contentWindow?.postMessage({action:'ILD_SET_CARD_DATA', recipient:recipient.name}, cardEditorOrigin());
      return;
    }
    const department = recipient.department || 'Phân xưởng sản xuất';
    if (location.protocol !== 'file:') {
      const canvas = frame.contentWindow?.canvasEditor?.canvas;
      if (canvas?.getObjects().length > 1) {
        const objects = canvas.getObjects();
        objects.find(object => object.text === frame.dataset.recipientName)?.set('text', recipient.name);
        objects.find(object => object.text === `Đơn vị: ${frame.dataset.recipientDepartment}`)?.set('text', `Đơn vị: ${department}`);
        canvas.requestRenderAll();
        frame.dataset.recipientName = recipient.name;
        frame.dataset.recipientDepartment = department;
        return;
      }
      const url = new URL(frame.src);
      url.searchParams.set('recipient', recipient.name);
      url.searchParams.set('department', department);
      frame.src = url.href;
      return;
    }
    frame.contentWindow?.postMessage({
      action:'ILD_SET_CARD_DATA', kind:'thanks', recipient:recipient.name, department, message:cardDesignState.wishMessage
    }, cardEditorOrigin());
  }

  async function exportRecognitionArtwork(request) {
    const { frame, mode } = request;
    if (mode === 'canva' && location.protocol !== 'file:') {
      let editor;
      for (let attempt = 0; attempt < 40; attempt++) {
        if (!request.form.isConnected || currentUser()?.id !== request.sender) return null;
        editor = frame.contentWindow?.canvasEditor;
        if (editor?.canvas?.getObjects().length > 1) {
          const quote = editor.canvas.getObjects().find(object => object.type === 'textbox' && /^".+"$/s.test(object.text || ''));
          return {dataUrl:await editor.preview(), message:quote?.text.slice(1, -1)};
        }
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      return null;
    }
    return new Promise(resolve => {
      request.receive = resolve;
      frame.contentWindow.postMessage({action:'ILD_REQUEST_EXPORT', requestId:request.id}, cardEditorOrigin());
    });
  }

  async function submitCard(form) {
    if (pendingRecognitionSend?.form === form) return;
    const u = currentUser();
    const fd = new FormData(form);
    const recipient = String(fd.get('recipient'));
    const visibility = fd.get('visibility') || 'private';
    clearError(form);
    const recPerson = person(recipient);
    if (!u || !recPerson || recipient === u.id) return formError(form, S.recognition.invalidRecipient);
    if (!['private', 'public'].includes(visibility)) return formError(form, S.common.required);

    const mode = form.dataset.editorMode;
    const isQuickMob = form.dataset.mobileQuick === '1';
    const frame = form.querySelector('#ild-canva-iframe');
    if (!isQuickMob && !frame?.contentWindow) return formError(form, S.common.error);
    const design = {
      recipientName: recPerson.name,
      message: cardDesignState.wishMessage || tr('Cảm ơn bạn đã đồng hành và hỗ trợ.', 'Thank you for your teamwork and support.'),
      senderName: u.name,
      date: ENV.businessDate
    };
    let cardValue = 0;
    if (isQuickMob) {
      const quickMsg = String(fd.get('message') || '').trim();
      if (!validText(quickMsg, 5, 500)) return formError(form, S.common.required);
      cardValue = Number(fd.get('value') || 0) || 0;
      design.mode = 'template';
      design.templateId = 'TY_1';
      design.message = quickMsg;
      design.wishMessage = quickMsg;
    } else if (interactiveCardUrl(mode, recPerson.name)) {
      design.mode = 'interactive';
      design.templateId = mode;
    } else {
      const request = {id:uid('CE'), form, frame, mode, sender:u.id};
      const controls = Array.from(form.querySelectorAll('button:not(:disabled), select:not(:disabled)'));
      pendingRecognitionSend = request;
      controls.forEach(control => { control.disabled = true; });
      form.setAttribute('aria-busy', 'true');
      toast(tr('Đang kết xuất thiệp…', 'Rendering card…'));
      let timeout;
      let artwork;
      try {
        artwork = await Promise.race([
          exportRecognitionArtwork(request),
          new Promise(resolve => { timeout = setTimeout(resolve, 10000); })
        ]);
      } catch {
        artwork = null;
      } finally {
        clearTimeout(timeout);
        if (pendingRecognitionSend === request) pendingRecognitionSend = null;
        controls.forEach(control => { control.disabled = false; });
        form.removeAttribute('aria-busy');
      }
      if (!form.isConnected || currentUser()?.id !== u.id || state.route !== 'card-new') return;
      if (typeof artwork?.dataUrl !== 'string' || !/^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/]+=*$/i.test(artwork.dataUrl)) {
        const message = tr('Chưa thể xuất ảnh thiệp. Vui lòng thử gửi lại.', 'Unable to export card image. Please try again.');
        formError(form, message);
        toast(message, true);
        return;
      }
      design.mode = 'canva';
      design.dataUrl = artwork.dataUrl;
      design.message = String(artwork.message || '').trim() || design.message;
    }

    const isPublicPending = visibility === 'public';
    const ccBccEnabled = isCardCcBccEnabled();
    const pickedCcBcc = (ccBccEnabled && typeof window.readCcBccFromForm === 'function')
      ? window.readCcBccFromForm(form, { excludeIds: [u.id, recipient] })
      : { cc: [], bcc: [] };
    const c = {
      id: uid('C'),
      sender: u.id,
      recipient,
      value: cardValue,
      message: design.message,
      visibility,
      status: isPublicPending ? 'pending' : 'approved',
      design,
      date: ENV.businessDate,
      opened: [],
      hearts: [],
      claps: [],
      moderator: null,
      cc: pickedCcBcc.cc,
      bcc: pickedCcBcc.bcc,
      ccBccId: null
    };

    const notificationsBefore = db.notifications.slice();
    db.cards.unshift(c);
    if (isPublicPending) {
      (db.people || []).filter(p => moderator(p) && p.id !== u.id).forEach(m => {
        notify(m.id, tr(`Thiệp tri ân công khai mới từ ${u.name} đang chờ duyệt lên tường.`, `New public card from ${tx(u.name)} awaits wall approval.`), 'recognition', c.id, 'card');
      });
    } else {
      notify(recipient, fmt(S.recognition.notification, { sender: tx(u.name) }), 'recognition', c.id, 'card');
    }
    if (!persist()) {
      db.cards.splice(db.cards.indexOf(c), 1);
      db.notifications.splice(0, db.notifications.length, ...notificationsBefore);
      formError(form, state.kiosk ? tr('Không thể gửi thiệp ở chế độ thiết bị dùng chung.', 'Cannot send card in shared terminal mode.') : tr('Không thể lưu thiệp. Vui lòng thử lại sau khi kiểm tra bộ nhớ trình duyệt.', 'Could not save card. Check browser storage and try again.'));
      return;
    }
    if (ccBccEnabled && typeof window.submitCcBccItem === 'function') {
      const srvCard = await window.submitCcBccItem('cards', {
        recipient,
        visibility,
        message: design.message,
        cc: pickedCcBcc.cc,
        bcc: pickedCcBcc.bcc
      });
      if (srvCard?.id) {
        const oldCardId = c.id;
        c.id = srvCard.id;
        c.ccBccId = srvCard.id;
        (db.notifications || []).forEach(nt => {
          if (nt && nt.ref === oldCardId && nt.route === 'recognition') nt.ref = srvCard.id;
        });
        persist();
      }
    }
    state.formContext = { recipient, visibility, cc: [], bcc: [], ccBccOpen: false };
    state.recognitionTab = 'sent';
    go('recognition');
    renderHeader();
    toast(isPublicPending ? tr('Đã gửi thiệp công khai! Thiệp đang chờ Quản lý duyệt trước khi hiển thị lên Tường tri ân.', 'Public card sent and pending Manager approval.') : S.recognition.sent);
    playSound();
  }

  function approveCard(id) {
    const u = currentUser();
    const c = (db.cards || []).find(item => item.id === id);
    if (!c) return toast(S.common.notFound, true);
    if (!canModerateCard(c, u)) return toast(S.common.denied, true);
    c.status = 'approved';
    c.moderator = u.id;
    notify(c.recipient, fmt(S.recognition.notification, { sender: personName(c.sender) }), 'recognition', c.id, 'card');
    if (c.sender && c.sender !== u.id) {
      notify(c.sender, tr('Thiệp tri ân của bạn đã được duyệt đăng lên Tường công khai!', 'Your recognition card has been approved for the Public Wall!'), 'recognition', c.id, 'card');
    }
    persist();
    renderHeader();
    renderPage(true);
    toast(tr('Đã duyệt thiệp lên Tường tri ân công khai', 'Approved card for Public Wall'));
  }

  function rejectCard(id) {
    const u = currentUser();
    const c = (db.cards || []).find(item => item.id === id);
    if (!c) return toast(S.common.notFound, true);
    if (!canModerateCard(c, u)) return toast(S.common.denied, true);
    c.status = 'rejected';
    c.moderator = u.id;
    if (c.sender && c.sender !== u.id) {
      notify(c.sender, tr('Thiệp công khai chưa phù hợp tiêu chuẩn đăng tường. Bạn có thể gửi lại ở chế độ Riêng tư.', 'Public card did not meet wall guidelines. You can resend it privately.'), 'recognition', c.id, 'card');
    }
    persist();
    renderHeader();
    renderPage(true);
    toast(tr('Đã từ chối đăng thiệp lên tường công khai', 'Rejected public wall card'));
  }

  // Management Recognition Analytics & Report
