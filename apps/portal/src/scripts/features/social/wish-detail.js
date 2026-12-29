function renderWishDetailPage(id) {
    const viewer = currentUser();
    if (typeof window !== 'undefined' && typeof window.fetchCcBccItems === 'function' && window.needsCcBccFetch?.('wishes')) {
      window.fetchCcBccItems('wishes', { rerenderRoutes: ['wish'] });
    }
    const wishesPool = typeof window !== 'undefined' && typeof window.getMergedBirthdayWishes === 'function'
      ? window.getMergedBirthdayWishes(viewer)
      : (db.wishes || []).filter(item => canReadBirthdayWish(item, viewer));
    const w = wishesPool.find(item => item.id === id || item.ccBccId === id);
    if (!w && typeof window !== 'undefined' && window.isCcBccLoading?.('wishes')) {
      return `<div class="subpage-container">${backRow(tr('Chi tiết lời chúc sinh nhật', 'Birthday Wish Details'), 'birthday')}<div class="panel panel-pad" data-cc-bcc-loading="true"><p class="muted m0">${esc(S.common.loading)}</p></div></div>`;
    }
    if (!w) {
      toast(S.common.notFound, true);
      go('birthday');
      return '';
    }
    const isSecret = !!w.secret;
    const recipientText = isSecret ? tr('Đồng nghiệp bí mật', 'Secret Colleague') : personName(w.recipient);
    const senderText = w.senderHidden ? tr('Đồng nghiệp ẩn danh', 'Anonymous Colleague') : personName(w.sender);

    const senderAvatar = avatar(w.senderHidden ? null : w.sender);
    const ccBccMetaHtml = !isSecret && typeof window !== 'undefined' && typeof window.renderCcBccMeta === 'function'
      ? window.renderCcBccMeta(w, viewer, { kind: 'wishes' })
      : '';

    if (typeof isMobileShell === 'function' && isMobileShell()) {
      return `
        <div class="m-page">
          ${mSubpageHeader({ title: tr('Lời chúc sinh nhật', 'Birthday Wish'), fallback: 'birthday' })}
          <div class="m-sub-body">
            <div class="panel panel-pad stack gap14">
              <div class="between items-center gap8">
                <span class="caption muted num">${dateLabel(w.date)}</span>
                ${isSecret ? `<span class="badge st-amber">${tr('Sinh nhật bí mật', 'Secret Birthday')}</span>` : ''}
              </div>
              <div class="row gap12 items-center">
                ${senderAvatar}
                <div><strong>${esc(senderText)}</strong><div class="small muted">${tr('gửi tới', 'to')} ${esc(recipientText)}</div></div>
              </div>
              ${ccBccMetaHtml}
              <div class="message"><p class="m0">${esc(tx(w.message))}</p></div>
              ${w.design ? `<div>${renderCardArtwork(w.design)}</div>` : ''}
            </div>
          </div>
        </div>
      `;
    }
    return `
      <div class="subpage-container">
        ${backRow(tr('Chi tiết lời chúc sinh nhật', 'Birthday Wish Details'), 'birthday')}
        <div class="panel panel-pad" style="max-width:640px;margin:0 auto">
          <div class="between wrap mb20">
            <span class="small muted">${tr('Ngày gửi:', 'Sent:')} ${dateLabel(w.date)}</span>
            ${isSecret ? `<span class="badge st-amber">${tr('Sinh nhật bí mật', 'Secret Birthday')}</span>` : ''}
          </div>
          <div class="row gap12 items-center mb20">
            ${senderAvatar}
            <div>
              <strong>${esc(senderText)}</strong>
              <div class="small muted">${tr('gửi tới', 'to')} ${esc(recipientText)}</div>
            </div>
          </div>
          ${ccBccMetaHtml ? `<div class="mb16">${ccBccMetaHtml}</div>` : ''}
          <div class="message mb24">
            <p>${esc(tx(w.message))}</p>
          </div>
          ${w.design ? `
            <div class="mt20">
              ${renderCardArtwork(w.design)}
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  /* === BIRTHDAY SECRET PAGE === */
  const secretBirthdayRecipient = () => tr('Bạn đồng nghiệp bí mật', 'Secret Colleague');
  const defaultSecretBirthdayMessage = () => tr('Chúc mừng sinh nhật bạn đồng nghiệp bí mật! Chúc bạn luôn an toàn và ngập tràn niềm vui!', 'Happy Birthday to our secret colleague! Wishing you safety and joy always!');

  function openSecretBirthday() {
    state.formContext = { secretBirthday: true };
    state.mobileFullStudio = false;
    cardDesignState.exportedDataUrl = null;
    cardDesignState.wishMessage = defaultSecretBirthdayMessage();
    go('birthday-secret');
  }

  function rememberSecretBirthdayDraft(form) {
    if (!form || form.id !== 'birthday-secret-form') return;
    const fields = new FormData(form);
    state.formContext = {
      secretBirthday: true,
      senderHidden: fields.has('senderHidden'),
      message: String(fields.get('designerWish') || '').trim()
    };
    cardDesignState.wishMessage = state.formContext.message || defaultSecretBirthdayMessage();
  }

  function renderBirthdaySecretPage() {
    const draft = state.formContext?.secretBirthday ? state.formContext : {};
    const message = draft.message || defaultSecretBirthdayMessage();
    const genericSender = tr('Đồng nghiệp iLD', 'iLD Colleague');
    const today = ENV.businessDate;
    const mmdd = today.slice(5);
    const secretPeople = (db.people || []).filter(p => p.birthdayVisibility === 'secret' && (p.birthday || p.birthdate || '').slice(-5) === mmdd);
    const secretLockedCcBccHtml = typeof window !== 'undefined' && typeof window.renderCcBccPicker === 'function'
      ? `<div id="birthday-secret-cc-bcc-section">${window.renderCcBccPicker({ context: 'wishes', idPrefix: 'secret-wish-ccbcc', allowBcc: true, disabled: true, compact: true })}</div>`
      : '';

    if (typeof isMobileShell === 'function' && isMobileShell() && !state.mobileFullStudio) {
      return `
        <div class="m-page m-has-sticky-footer">
          ${mSubpageHeader({ title: tr('Sinh nhật bí mật', 'Secret Birthday'), fallback: 'birthday' })}
          <div class="m-sub-body">
            <div class="notice mb14">
              ${icon('cake','sm')} <strong>${tr(`Hôm nay có ${secretPeople.length || 1} đồng nghiệp sinh nhật!`, `${secretPeople.length || 1} colleague has a secret birthday today!`)}</strong>
            </div>
            <form id="birthday-secret-form" data-mobile-quick="1" class="stack gap14" novalidate>
              <div class="m-detail-meta">
                <span class="caption muted">${tr('Người nhận', 'Recipient')}</span>
                <div class="row gap8 items-center mt4">
                  ${icon('lock', 'sm')} <strong>${tr('Bạn đồng nghiệp bí mật', 'Secret Colleague')}</strong>
                </div>
              </div>
              ${secretLockedCcBccHtml}
              <div class="field">
                <label for="secret-wish-msg">${tr('Lời chúc *', 'Birthday Message *')}</label>
                <textarea id="secret-wish-msg" name="designerWish" rows="4" maxlength="500" required>${esc(message)}</textarea>
              </div>
              <label class="check"><input type="checkbox" name="senderHidden" ${draft.senderHidden ? 'checked' : ''}><span><strong>${tr('Gửi ẩn danh', 'Send anonymously')}</strong></span></label>
              <button type="button" class="btn ghost" data-action="m-open-card-studio">🎨 ${tr('Mở iLD Studio thiết kế thiệp', 'Open iLD Studio Card Designer')}</button>
            </form>
          </div>
          ${mStickyFooter(`
            <button type="button" class="btn ghost" data-action="go-back" data-fallback="birthday">${esc(S.common.cancel)}</button>
            <button type="submit" form="birthday-secret-form" class="btn primary grow">${icon('send','sm')} ${tr('Gửi lời chúc', 'Send Wish')}</button>
          `)}
        </div>
      `;
    }
    return `
      <div class="subpage-container">
        ${backRow(tr('Gửi lời chúc sinh nhật bí mật', 'Send Secret Birthday Wish'), 'birthday')}
        <div class="panel panel-pad">
          <div class="notice mb20">
            ${icon('cake','sm')} <strong>${tr(`Hôm nay có ${secretPeople.length || 1} đồng nghiệp sinh nhật!`, `${secretPeople.length || 1} colleague has a secret birthday today!`)}</strong> ${tr('Hãy gửi lời chúc chân thành để tiếp thêm năng lượng cho đồng đội.', 'Send a warm birthday message to brighten their day.')}
          </div>

          <form id="birthday-secret-form" novalidate>
            <div class="stack gap16">
              <div class="secret-recipient-row">
                <span class="caption muted">${tr('Người nhận lời chúc', 'Recipient')}</span>
                <div class="row gap8 items-center mt4">
                  <span class="secret-lock-icon">${icon('lock','sm')}</span>
                  <span class="font-semibold ink">${tr('Bạn đồng nghiệp bí mật', 'Secret Colleague')}</span>
                  <span class="badge neutral" style="font-size:11px">${tr('Bảo mật danh tính', 'Identity Protected')}</span>
                </div>
              </div>

              ${secretLockedCcBccHtml}

              ${isMobileCardViewport()
                ? `<div style="height:560px;border-radius:12px;overflow:hidden;border:1px solid var(--line);background:#FAF8F6;"><iframe id="ild-canva-iframe" src="./cards/kudos_fast.html?kind=birthday&to=${encodeURIComponent(secretBirthdayRecipient())}&from=${encodeURIComponent(genericSender)}&role=${encodeURIComponent(genericSender)}&msg=${encodeURIComponent(message)}&date=${encodeURIComponent(dateLabel(ENV.businessDate))}&occasion=anniversary" style="width:100%;height:100%;border:none;display:block;" title="${esc(tr('Soạn thiệp nhanh', 'Quick Card'))}"></iframe></div>`
                : renderCardDesigner({ kind:'birthday', isSecret:true })}

              <div class="field mt12">
                <label class="check">
                  <input type="checkbox" name="senderHidden" ${draft.senderHidden ? 'checked' : ''}>
                  <span><strong>${tr('Gửi ẩn danh', 'Send anonymously')}</strong> (${tr('Người nhận sẽ không biết bạn là ai', 'Your identity stays hidden from the recipient')})</span>
                </label>
              </div>

              <div class="row gap12 mt20" style="justify-content:flex-end">
                <button type="button" class="btn ghost" data-action="go-back" data-fallback="birthday">${S.common.cancel}</button>
                <button type="submit" class="btn primary">${icon('send','sm')} ${tr('Gửi lời chúc', 'Send Wish')}</button>
              </div>
            </div>
          </form>
        </div>
      </div>
    `;
  }


  /* === ROLE-BASED DASHBOARDS (1-SCREEN DESKTOP) === */
