  function renderTicketLookupPage() {
    if (typeof isMobileShell === 'function' && isMobileShell()) {
      return `
        <div>
          ${mSubpageHeader({ title: S.tickets.lookup, fallback: 'tickets' })}
          <div class="m-pad">
            <form id="lookup-form" class="stack gap14" novalidate>
              <div class="field">
                <label for="lookup-code">${S.tickets.code}</label>
                <input name="code" id="lookup-code" autocomplete="off" autocapitalize="characters" enterkeyhint="search" placeholder="${S.tickets.codePlaceholder}" autofocus required>
              </div>
              <button type="submit" class="btn primary w100">${icon('search', 'sm')}<span>${S.qr.lookup}</span></button>
            </form>
            <div class="notice mt16">${icon('qr', 'sm')}<span>${tr('Dùng mã tra cứu in trên phiếu xác nhận (ví dụ: HR-0412) để theo dõi ẩn danh.', 'Use the reference code on your receipt (e.g. HR-0412) for anonymous tracking.')}</span></div>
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
              <input name="code" id="lookup-code" autocomplete="off" autocapitalize="characters" placeholder="${S.tickets.codePlaceholder}" autofocus required>
            </div>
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
    if (typeof isMobileShell === 'function' && isMobileShell()) {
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

