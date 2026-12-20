// === CREMA LIBRARY: DOCUMENTS, ARCHIVE AND DEMO PDF ===
  function openDocument(id) { go('doc', id); }
  function openDocumentArchive() {if(!currentUser())return;const docs=db.documents.filter(d=>d.expires<ENV.businessDate);setModal(S.news.archive,`<p class="modal-description">${S.crema.archive}</p>${docs.length?docs.map(d=>`<button class="source" data-action="read-document" data-id="${d.id}">${icon('file')}<span><strong>${esc(d.title)}</strong><small class="muted">${esc(d.name)}</small><small class="muted" style="display:block">${S.common.expired}${S.common.dot}${dateLabel(d.expires)}</small></span></button>`).join(''):empty()}`,{type:'document-archive'});}
  function pdfAscii(value) {return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').replace(/[^\x20-\x7E]/g,' ').replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');}
  function wrapPdf(value,width=82) {const words=String(value).split(/\s+/),lines=[];let line='';words.forEach(w=>{if((line+' '+w).length>width&&line){lines.push(line);line=w;}else line+=(line?' ':'')+w;});if(line)lines.push(line);return lines;}
  function makeTextPdf(pages) {
    const objects=['<< /Type /Catalog /Pages 2 0 R >>',`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>(4+i*2)+' 0 R').join(' ')}] >>`,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
    pages.forEach((page,i)=>{const lines=page.lines.flatMap(line=>wrapPdf(line));const stream=`BT\n/F1 16 Tf\n50 790 Td\n(${pdfAscii(page.title)}) Tj\n/F1 11 Tf\n0 -24 Td\n${lines.map(line=>`0 -18 Td\n(${pdfAscii(line)}) Tj`).join('\n')}\nET\nBT\n/F1 10 Tf\n50 35 Td\n(${pdfAscii(fmt(S.common.page,{n:i+1}))}) Tj\nET\nBT\n/F1 9 Tf\n280 35 Td\n(${pdfAscii('iLD Coffee Vietnam - Luu hanh noi bo')}) Tj\nET`;objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5+i*2} 0 R >>`,`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);});
    let pdf='%PDF-1.4\n',offsets=[0];objects.forEach((o,i)=>{offsets.push(pdf.length);pdf+=`${i+1} 0 obj\n${o}\nendobj\n`;});const xref=pdf.length;pdf+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n${offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n ').join('\n')}\ntrailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;return new Blob([pdf],{type:'application/pdf'});
  }
  function downloadDocument(id) {if(!currentUser())return;const d=db.documents.find(d=>d.id===id);if(!d)return toast(S.common.notFound,true);const pages=Array.from({length:d.pages},(_,i)=>({title:d.title,lines:[d.name,S.crema.mockPdf,'',...d.clauses.filter(c=>c.page===i+1).flatMap(c=>[c.code+S.common.dot+c.title,'',c.text])]}));downloadBlob(makeTextPdf(pages),d.name);}

function renderLibraryPage() {
    const activeTab = state.libraryTab || 'valid';
    const q = (state.librarySearch || '').toLowerCase().trim();

    const allDocs = db.documents || [];
    const validDocs = allDocs.filter(d => docStatus(d) === 'valid');
    const expiredDocs = allDocs.filter(d => docStatus(d) === 'expired');

    let displayed = allDocs;
    if (activeTab === 'valid') displayed = validDocs;
    else if (activeTab === 'expired') displayed = expiredDocs;

    if (q) {
      displayed = displayed.filter(d => d.title.toLowerCase().includes(q) || tx(d.title).toLowerCase().includes(q) || d.id.toLowerCase().includes(q));
    }

    if (isMobileShell()) {
      const chipItems = [
        { key: 'all', label: S.common.all, count: allDocs.length },
        { key: 'valid', label: tr('Còn hiệu lực', 'Active'), count: validDocs.length },
        { key: 'expired', label: tr('Hết hiệu lực', 'Expired'), count: expiredDocs.length }
      ];
      return `
        <div class="m-page">
          ${mSubpageHeader({
            title: tr('Thư viện quy chế', 'Policy Library'),
            fallback: 'chatbot',
            rightHtml: isCremaAdmin(currentUser()) ? `<button type="button" class="m-icon-btn" data-action="open-crema-admin" aria-label="${esc(tr('Quản trị tri thức', 'Knowledge Admin'))}">${icon('upload', 'sm')}</button>` : ''
          })}
          <div class="m-pad" style="background:var(--surface);border-bottom:1px solid var(--line)">
            <div class="m-search-box" style="margin-bottom:0">
              <span class="m-search-ico">${icon('search', 'sm')}</span>
              <input type="search" inputmode="search" placeholder="${esc(tr('Tên hoặc mã văn bản', 'Title or document code'))}" aria-label="${esc(tr('Tìm quy chế', 'Search policies'))}" value="${esc(state.librarySearch||'')}" data-action="search-library">
            </div>
          </div>
          ${mChipStrip(chipItems, activeTab, 'set-library-tab', 'data-tab')}
          <div class="m-flat-list">
            ${displayed.length ? displayed.map(d => {
              const isExp = docStatus(d) === 'expired';
              const isUpcoming = docStatus(d) === 'upcoming';
              return mFlatRow({
                code: d.id,
                title: tx(d.title),
                metaLeft: `${tr('Hiệu lực:', 'Effective:')} ${dateLabel(d.effective)}`,
                metaRight: `${tr('Hết hạn:', 'Expires:')} ${dateLabel(d.expires)}`,
                badgeHtml: `<span class="badge ${isExp?'st-red':(isUpcoming?'st-slate':'st-green')}">${icon(isExp?'lock':(isUpcoming?'clock':'checkCircle'),'xs')}${isExp?tr('Hết hiệu lực','Expired'):(isUpcoming?tr('Sắp có hiệu lực','Upcoming'):tr('Còn hiệu lực','Active'))}</span>`,
                action: 'read-document',
                id: d.id
              });
            }).join('') : mEmptyState({ iconName: 'book', title: tr('Không tìm thấy văn bản phù hợp', 'No matching policy found') })}
          </div>
        </div>
      `;
    }
    return `
      <div class="subpage-container">
        ${backRow(tr('Thư viện quy chế & chính sách iLD', 'iLD Policy & Regulation Library'), 'chatbot', isCremaAdmin(currentUser()) ? btn(tr('Nạp tài liệu & FAQ Backlog', 'Ingest & FAQ Backlog'), 'open-crema-admin', 'upload', 'primary') : '')}
        <div class="panel panel-pad mb20">
          <div class="between wrap gap16 mb20">
            <div class="mode-segmented">
              <button type="button" class="mode-tab ${activeTab==='all'?'active':''}" aria-pressed="${activeTab==='all'}" data-action="set-library-tab" data-tab="all">${S.common.all} (${allDocs.length})</button>
              <button type="button" class="mode-tab ${activeTab==='valid'?'active':''}" aria-pressed="${activeTab==='valid'}" data-action="set-library-tab" data-tab="valid">${tr('Còn hiệu lực', 'Active')} (${validDocs.length})</button>
              <button type="button" class="mode-tab ${activeTab==='expired'?'active':''}" aria-pressed="${activeTab==='expired'}" data-action="set-library-tab" data-tab="expired">${tr('Hết hiệu lực', 'Expired')} (${expiredDocs.length})</button>
            </div>
            <div class="search-input-box library-search-box">
              ${icon('search','sm')}
              <input type="search" aria-label="${esc(tr('Tìm quy chế', 'Search policies'))}" placeholder="${esc(tr('Tên hoặc mã văn bản', 'Title or document code'))}" value="${esc(state.librarySearch||'')}" data-action="search-library">
            </div>
          </div>

          <div class="doc-library-grid">
            ${!displayed.length ? empty(tr('Không tìm thấy văn bản phù hợp', 'No matching policies')) : displayed.map(d => {
              const st = docStatus(d);
              const isExp = st === 'expired';
              const isUpcoming = st === 'upcoming';
              return `
                <button type="button" class="doc-card ${isExp?'expired':''}" data-action="read-document" data-id="${esc(d.id)}">
                  <span class="doc-card-icon" aria-hidden="true">${icon('file','md')}</span>
                  <strong class="doc-card-title">${esc(tx(d.title))}</strong>
                  <span class="doc-card-dates">
                    <span>${tr('Hiệu lực:', 'Effective:')} <strong class="num">${dateLabel(d.effective)}</strong></span>
                    <span class="crumb-separator">·</span>
                    <span>${tr('Hết hạn:', 'Expires:')} <strong class="num">${dateLabel(d.expires)}</strong></span>
                  </span>
                  <span class="doc-card-tags">
                    <span class="badge ${isExp?'st-red':(isUpcoming?'st-slate':'st-green')}">
                      ${icon(isExp?'lock':(isUpcoming?'clock':'checkCircle'),'sm')} ${isExp?tr('Hết hiệu lực', 'Expired'):(isUpcoming?tr('Sắp có hiệu lực','Upcoming'):tr('Còn hiệu lực', 'Active'))}
                    </span>
                    <span class="doc-card-code num">${esc(d.id)}</span>
                  </span>
                  ${isExp ? `<span class="archive-note">${tr('Chỉ lưu trữ để đối chiếu, không dùng làm hướng dẫn hiện hành.', 'Archived for reference only; not for active operational use.')}</span>` : ''}
                </button>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  /* === DOCUMENT DETAIL PAGE === */
  function renderDocDetailPage(id) {
    const d = db.documents.find(doc => doc.id === id);
    if (!d) {
      toast(S.common.notFound, true);
      go('library');
      return '';
    }
    const st = docStatus(d);
    const isExp = st === 'expired';
    const isUpcoming = st === 'upcoming';
    const daysLeft = (!isExp && d.expires) ? calendarDays(ENV.businessDate, d.expires) : null;
    const isSoonExp = daysLeft !== null && daysLeft >= 0 && daysLeft <= 30;
    const dispDocTitle = tx(d.title);

    if (isMobileShell()) {
      return `
        <div class="m-page m-has-sticky-footer">
          ${mSubpageHeader({ title: dispDocTitle, fallback: 'library' })}
          <div class="m-sub-body">
            ${isExp ? `
              <div class="notice warning mb12">
                ${tr('<strong>Đã hết hiệu lực:</strong> Văn bản chỉ dùng đối chiếu lịch sử, Crema không trích dẫn hướng dẫn hiện hành.', '<strong>Expired:</strong> Archived for historical reference only; Crema excludes this from active guidance.')}
              </div>
            ` : ''}
            ${isSoonExp ? `
              <div class="notice warning mb12">
                ${tr(`<strong>Sắp hết hiệu lực:</strong> Còn ${daysLeft} ngày (${dateLabel(d.expires)}).`, `<strong>Expiring soon:</strong> ${daysLeft} days left (${dateLabel(d.expires)}).`)}
              </div>
            ` : ''}
            <div class="m-detail-meta">
              <div class="between wrap gap8 mb8">
                <span class="badge ${isExp?'st-red':(isUpcoming?'st-slate':'st-green')}">
                  ${icon(isExp?'lock':'checkCircle','sm')} ${isExp?tr('Hết hiệu lực','Expired'):(isUpcoming?tr('Sắp có hiệu lực','Upcoming'):tr('Còn hiệu lực','Active'))}
                </span>
                <span class="caption muted num">${tr('Mã:', 'Code:')} <strong>${esc(d.id)}</strong></span>
              </div>
              <h2 style="font-size:18px;line-height:1.35;margin:0 0 6px">${esc(dispDocTitle)}</h2>
              <p class="small muted m0">${esc(d.name)} · ${tr('Hiệu lực', 'Effective')} ${dateLabel(d.effective)} – ${dateLabel(d.expires)}</p>
            </div>
            ${isEn() ? `<div class="notice mb12">${tr('', 'Official Vietnamese regulation clauses shown verbatim below.')}</div>` : ''}
            <div class="stack gap12">
              ${(d.clauses||[]).map(c => `
                <article class="panel panel-pad">
                  <div class="between items-center gap8 mb8">
                    <h3 style="font-size:15px;margin:0">${esc(c.code ? tx(c.code) + S.common.dot + tx(c.title) : tx(c.title))}</h3>
                    <span class="badge neutral nowrap">${fmt(S.common.page,{n:c.page})}</span>
                  </div>
                  <p class="verbatim-vi" style="font-size:15px;line-height:1.6;margin:0">${esc(c.text || c.body || '')}</p>
                </article>
              `).join('')}
            </div>
            <div class="notice mt16">${S.crema.mockPdf}</div>
          </div>
          ${mStickyFooter(`<button type="button" class="btn primary grow" data-action="download-document" data-id="${esc(d.id)}">${icon('download', 'sm')} ${S.common.download}</button>`)}
        </div>
      `;
    }
    return `
      <div class="subpage-container">
        ${backRow(dispDocTitle, 'library')}
        <div class="panel panel-pad">
          ${isExp ? `
            <div class="notice warning mb20">
              ${tr('<strong>VĂN BẢN ĐÃ HẾT HIỆU LỰC:</strong> Văn bản này chỉ dùng cho mục đích lưu trữ và đối chiếu lịch sử. Hệ thống Crema không sử dụng nội dung này để hướng dẫn nhân sự.', '<strong>EXPIRED POLICY:</strong> Archived for historical reference only. Crema does not cite expired rules for active operations.')}
            </div>
          ` : ''}
          ${isSoonExp ? `
            <div class="notice warning mb20">
              ${tr(`<strong>VĂN BẢN SẮP HẾT HIỆU LỰC:</strong> Còn ${daysLeft} ngày nữa văn bản này sẽ hết hiệu lực (${dateLabel(d.expires)}). Vui lòng chuẩn bị rà soát ban hành văn bản thay thế.`, `<strong>EXPIRING SOON:</strong> ${daysLeft} days until expiration (${dateLabel(d.expires)}). Please prepare a policy review/renewal.`)}
            </div>
          ` : ''}
          <div class="between wrap mb20">
            <span class="badge ${isExp?'st-red':(isUpcoming?'st-slate':'st-green')}">
              ${icon(isExp?'lock':'checkCircle','sm')} ${isExp?tr('Hết hiệu lực','Expired'):(isUpcoming?tr('Sắp có hiệu lực','Upcoming'):tr('Còn hiệu lực','Active'))}
            </span>
            <span class="num text-muted">${tr('Mã lưu trữ:', 'Archive Code:')} <strong>${d.id}</strong></span>
          </div>

          <h1 style="font-size:24px;margin-bottom:12px">${esc(dispDocTitle)}</h1>
          <p class="small muted mb24">${tr('Tệp ban hành:', 'Issued file:')} <strong>${esc(d.name)}</strong> · ${tr('Hiệu lực:', 'Effective:')} ${dateLabel(d.effective)} – ${dateLabel(d.expires)}</p>
          ${isEn() ? `<div class="notice mb16">${tr('', 'Official Vietnamese regulation text is displayed verbatim for compliance accuracy.')}</div>` : ''}

          <div class="article-content stack gap16">
            ${(d.clauses||[]).map(c => `
              <div class="clause-box" style="border-left:3px solid var(--primary);padding-left:14px;margin-bottom:16px">
                <div class="between items-center mb4">
                  <h4>${esc(c.code ? tx(c.code) + S.common.dot + tx(c.title) : tx(c.title))}</h4>
                  <span class="badge neutral">${fmt(S.common.page,{n:c.page})}</span>
                </div>
                <p class="mt4 verbatim-vi" style="line-height:1.6">${esc(c.text || c.body || '')}</p>
              </div>
            `).join('')}
          </div>
          <div class="notice mt24">${S.crema.mockPdf}</div>
          <div class="modal-actions mt24">
            ${btn(S.common.download,'download-document','download','primary',`data-id="${d.id}"`)}
          </div>
        </div>
      </div>
    `;
  }

    /* === APPLICATION DETAIL PAGE WITH INLINE EXPANDABLE PANELS === */
