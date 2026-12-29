  function renderTicketLookupPage() {
    const requireLookupKey = !(typeof isPortalStaticDemo === 'function' && isPortalStaticDemo());
    const prefillCode = state.lookupPrefillCode || '';
    state.lookupPrefillCode = null;
    const lookupKeyField = requireLookupKey ? `<div class="field"><label for="lookup-key">${esc(tr('Khóa tra cứu', 'Private lookup key'))}</label><input name="lookupKey" id="lookup-key" type="password" autocomplete="off" spellcheck="false"></div><button type="button" class="btn ghost" id="ticket-lookup-renew" data-action="ticket-lookup-renew">${esc(tr('Cấp lại khóa tra cứu', 'Reissue lookup key'))}</button>` : '';
    if (typeof isMobileShell === 'function' && isMobileShell()) {
      return `
        <div>
          ${mSubpageHeader({ title: S.tickets.lookup, fallback: 'tickets' })}
          <div class="m-pad">
            <form id="lookup-form" class="stack gap14" novalidate>
              <div class="field">
                <label for="lookup-code">${S.tickets.code}</label>
                <input name="code" id="lookup-code" value="${esc(prefillCode)}" autocomplete="off" autocapitalize="characters" enterkeyhint="search" placeholder="${S.tickets.codePlaceholder}" autofocus required>
              </div>
              ${lookupKeyField}
              <button type="submit" class="btn primary w100">${icon('search', 'sm')}<span>${S.qr.lookup}</span></button>
            </form>
            <div class="notice mt16">${icon('qr', 'sm')}<span>${requireLookupKey
              ? tr('Nhập mã phiếu và khóa tra cứu trên biên nhận.', 'Enter the ticket ID and lookup key from your receipt.')
              : tr('Nhập mã phiếu trên biên nhận.', 'Enter the ticket ID from your receipt.')}</span></div>
          </div>
        </div>
      `;
    }
    return `
      <div class="subpage-container">
        ${backRow(S.tickets.lookup, 'tickets')}
        <div class="panel panel-pad ticket-lookup-panel">
          <form id="lookup-form" novalidate>
            <div class="field">
              <label for="lookup-code">${S.tickets.code}</label>
              <input name="code" id="lookup-code" value="${esc(prefillCode)}" autocomplete="off" autocapitalize="characters" placeholder="${S.tickets.codePlaceholder}" autofocus required>
            </div>
            ${lookupKeyField}
            <div class="row gap12 mt20" style="justify-content:flex-end">
              <button type="submit" class="btn primary">${icon('search','sm')}${S.qr.lookup}</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  /* === SCANNER / QUICK CODE LOOKUP PAGE === */
  function renderScannerPage() {
    if (!(typeof isPortalStaticDemo === 'function' && isPortalStaticDemo()) ||
        (typeof isMobileShell === 'function' && isMobileShell())) {
      return renderTicketLookupPage();
    }
    return `
      <div class="subpage-container">
        ${backRow(S.tickets.lookup, 'tickets')}
        <div class="panel panel-pad ticket-lookup-panel">
          <form id="qr-form" data-scope="ticket" novalidate>
            <div class="field">
              <label for="qr-code">${tr('Nhập mã phiếu', 'Enter ticket code')}</label>
              <input id="qr-code" name="code" placeholder="${esc(tr('Ví dụ: HR-0401', 'e.g. HR-0401'))}" autocomplete="off">
            </div>
            <div class="row gap12 mt16" style="justify-content:flex-end">
              <button type="submit" class="btn primary">${icon('search','sm')} ${tr('Tra cứu mã', 'Lookup Code')}</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }



  /* === LIBRARY PAGE === */

