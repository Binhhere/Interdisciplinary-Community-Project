// === CREMA ADMIN: KNOWLEDGE INTAKE AND FAQ BACKLOG ===
  function loadCremaAdminData(showToast = false) {
    const u = currentUser();
    if (!isCremaAdmin(u)) return Promise.resolve(null);
    if (showToast) state.cremaAdminTab = 'faq';
    if (typeof fetch !== 'function' || !ENV.cremaApiBase || (typeof location !== 'undefined' && location.protocol === 'file:')) {
      if (showToast) {
        toast(tr('Đang ở chế độ tĩnh cục bộ, dùng dữ liệu mẫu.', 'Running in static local mode using sample data.'), true);
        if (state.route === 'crema-admin') renderPage(true);
      }
      return Promise.resolve(null);
    }
    return Promise.all([
      fetch(`${ENV.cremaApiBase}/health`, { credentials: 'same-origin' }).then(r => r.ok ? r.json() : null).catch(() => null),
      fetch(`${ENV.cremaApiBase}/backlog`, { credentials: 'same-origin' }).then(async r => {
        if (r.ok) return { ok: true, data: await r.json() };
        const err = await r.json().catch(() => ({}));
        return { ok: false, status: r.status, detail: err?.detail || err?.error || '' };
      }).catch(() => null)
    ]).then(([health, backlogRes]) => {
      if (health) state.cremaBackendHealth = health;
      if (backlogRes && backlogRes.ok) {
        state.cremaBackendBacklog = backlogRes.data;
        state.cremaBacklogError = '';
        if (showToast) toast(tr('Đã tải FAQ Backlog thực tế (đã khử PII, k >= 3)', 'Loaded live FAQ Backlog (PII-scrubbed, k >= 3)'));
      } else if (backlogRes && !backlogRes.ok) {
        state.cremaBacklogError = backlogRes.detail || tr(`Không thể tải FAQ Backlog (${backlogRes.status}).`, `Unable to load FAQ Backlog (${backlogRes.status}).`);
        if (showToast) toast(state.cremaBacklogError, true);
      }
      if (state.route === 'crema-admin') renderPage(true);
      return { health, backlogRes };
    });
  }

  function resolveFaq(id) {
    if(!isCremaAdmin(currentUser()))return toast(S.common.denied,true);
    const f=db.faqs.find(f=>f.id===id);
    if(!f)return;
    f.resolved=true;
    f.resolvedBy=state.userId;
    f.resolvedOn=ENV.businessDate;
    persist();
    renderPage(true);
    toast(S.crema.resolved);
  }
  function submitCremaIngest(form) {
    const u = currentUser();
    if (!isCremaAdmin(u)) return toast(S.common.denied, true);
    const fd = new FormData(form);
    const docCode = String(fd.get('docCode') || '').trim().toUpperCase();
    const docTitle = String(fd.get('docTitle') || '').trim();
    const dept = String(fd.get('dept') || 'HSE').trim();
    const effective = String(fd.get('effective') || ENV.businessDate).trim();
    const expires = String(fd.get('expires') || '2027-12-31').trim();
    const clauseTitle = String(fd.get('clauseTitle') || 'Quy định chung').trim();
    const clauseText = String(fd.get('clauseText') || '').trim();
    const fileInput = $('#ingestFile');
    const chosenFile = fileInput?.files?.[0];
    const msgEl = $('#ingestMsg');

    const hasRealFile = !!chosenFile;
    if (!hasRealFile && (!docCode || !docTitle || !clauseText)) {
      const err = tr('Vui lòng chọn tệp tài liệu (.pdf/.docx/.md/.txt) hoặc nhập Mã văn bản, Tiêu đề và Nội dung điều khoản.', 'Please attach a document (.pdf/.docx/.md/.txt) or fill in Doc Code, Title, and Clause content.');
      if (msgEl) { msgEl.style.display = 'block'; msgEl.textContent = err; }
      return toast(err, true);
    }
    if (!hasRealFile && expires < effective) {
      const err = tr('Ngày hết hiệu lực phải lớn hơn hoặc bằng ngày bắt đầu hiệu lực.', 'Expiration date must be on or after the effective date.');
      if (msgEl) { msgEl.style.display = 'block'; msgEl.textContent = err; }
      return toast(err, true);
    }

    const useLiveBackend = typeof fetch === 'function' && ENV.cremaApiBase && (typeof location === 'undefined' || location.protocol !== 'file:');
    if (useLiveBackend && typeof FormData === 'function') {
      const uploadFd = new FormData();
      if (hasRealFile) {
        uploadFd.append('file', chosenFile, chosenFile.name);
      } else {
        const mdContent = `# ${docTitle} (${docCode})\n\nHiệu lực: ${effective} – ${expires} | Khối: ${dept}\n\n## 1.1 ${clauseTitle}\n\n${clauseText}\n`;
        const blob = new Blob([mdContent], { type: 'text/markdown;charset=utf-8' });
        uploadFd.append('file', blob, `${docCode.toLowerCase().replace(/[^a-z0-9_-]+/g, '_')}.md`);
      }
      if (msgEl) { msgEl.style.display = 'block'; msgEl.textContent = tr('Đang lập chỉ mục vector và nạp tài liệu vào Crema AI…', 'Indexing vectors and ingesting document into Crema AI…'); }
      fetch(`${ENV.cremaApiBase}/ingest`, {
        method: 'POST',
        credentials: 'same-origin',
        body: uploadFd
      })
        .then(async (resp) => {
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok) throw new Error(data?.detail || data?.error || tr(`Lỗi nạp tài liệu (${resp.status}).`, `Document ingest failed (${resp.status}).`));
          return data;
        })
        .then((data) => {
          state.lastIngestFeedback = tr(`Thành công: Đã nạp "${data.doc_title}" (${data.doc_id}, +${data.chunks_added} chunks · tổng ${data.total_chunks} chunks) vào Crema AI.`, `Success: Ingested "${data.doc_title}" (${data.doc_id}, +${data.chunks_added} chunks · ${data.total_chunks} total) into Crema AI.`);
          toast(tr(`Đã nạp nóng ${data.doc_id} vào kho tri thức Crema AI`, `Hot-ingested ${data.doc_id} into Crema AI`));
          loadCremaAdminData(false);
          renderPage(true);
        })
        .catch((err) => {
          const errMsg = err?.message || tr('Không thể nạp tài liệu vào máy chủ Crema AI.', 'Unable to ingest document into Crema AI server.');
          state.lastIngestFeedback = errMsg;
          if (msgEl) { msgEl.style.display = 'block'; msgEl.textContent = errMsg; }
          toast(errMsg, true);
        });
      return;
    }

    if ((db.documents || []).some(d => d.id === docCode)) {
      const err = tr(`Mã văn bản ${docCode} đã tồn tại trong Kho tri thức.`, `Document code ${docCode} already exists in Knowledge Base.`);
      if (msgEl) { msgEl.style.display = 'block'; msgEl.textContent = err; }
      return toast(err, true);
    }

    const fileName = chosenFile ? chosenFile.name : `${docCode}_${normalize(docTitle).replace(/[^a-z0-9]+/g, '_')}.pdf`;
    const newDoc = {
      id: docCode,
      title: docTitle,
      name: fileName,
      dept,
      effective,
      expires,
      pages: 1,
      simulatedUpload: true,
      uploadedBy: u.id,
      clauses: [{ id: '1.1', code: 'Điều 1.1', title: clauseTitle, page: 1, text: clauseText }]
    };
    db.documents.unshift(newDoc);
    persist();
    state.lastIngestFeedback = tr(`Thành công: Đã nạp "${docTitle}" (${docCode}, +1 đoạn quy chuẩn · ${fileName}) và kích hoạt trích dẫn cho Crema AI.`, `Success: Ingested "${docTitle}" (${docCode}, +1 clause · ${fileName}) and enabled citations.`);
    toast(tr(`Đã nạp nóng ${docCode} vào kho tri thức Crema AI`, `Ingested ${docCode} into Crema AI`));
    renderPage(true);
  }
  function ingestPresetDoc() {
    const u = currentUser();
    if (!isCremaAdmin(u)) return toast(S.common.denied, true);
    const useLiveBackend = typeof fetch === 'function' && ENV.cremaApiBase && (typeof location === 'undefined' || location.protocol !== 'file:');
    if (useLiveBackend) {
      const msgEl = $('#ingestMsg');
      if (msgEl) { msgEl.style.display = 'block'; msgEl.textContent = tr('Đang nạp tài liệu mẫu extra_05 vào Crema AI…', 'Loading sample document extra_05 into Crema AI…'); }
      fetch(`${ENV.cremaApiBase}/ingest?preset=extra_05`, {
        method: 'POST',
        credentials: 'same-origin'
      })
        .then(async (resp) => {
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok) throw new Error(data?.detail || data?.error || tr(`Lỗi nạp tài liệu mẫu (${resp.status}).`, `Preset ingest failed (${resp.status}).`));
          return data;
        })
        .then((data) => {
          state.lastIngestFeedback = tr(`Thành công: Đã nạp nhanh "${data.doc_title}" (+${data.chunks_added} chunks · tổng ${data.total_chunks} chunks) vào Crema AI.`, `Success: Quick-loaded "${data.doc_title}" (+${data.chunks_added} chunks · ${data.total_chunks} total).`);
          toast(tr(`Đã nạp nóng ${data.doc_id} vào kho tri thức Crema AI`, `Hot-ingested ${data.doc_id} into Crema AI`));
          loadCremaAdminData(false);
          renderPage(true);
        })
        .catch((err) => {
          const errMsg = err?.message || tr('Không thể nạp tài liệu mẫu vào máy chủ Crema AI.', 'Unable to ingest preset document.');
          state.lastIngestFeedback = errMsg;
          if (msgEl) { msgEl.style.display = 'block'; msgEl.textContent = errMsg; }
          toast(errMsg, true);
        });
      return;
    }
    const presetId = 'NT-QD-05';
    if ((db.documents || []).some(d => d.id === presetId)) {
      state.lastIngestFeedback = tr(`Tài liệu mẫu ${presetId} (Sổ tay An toàn Nhà thầu Không gian kín) đã được nạp trước đó.`, `Preset document ${presetId} has already been ingested.`);
      toast(tr(`Tài liệu ${presetId} đã có trong kho tri thức`, `Document ${presetId} is already in Knowledge Base`));
      renderPage(true);
      return;
    }
    db.documents.unshift({
      id: presetId,
      title: 'Sổ tay An toàn Nhà thầu — Không gian kín & Khí O2',
      name: 'extra_05_So_tay_An_toan_Nha_thau_Khong_gian_kin.pdf',
      dept: 'HSE',
      effective: ENV.businessDate,
      expires: '2027-12-31',
      pages: 1,
      simulatedUpload: true,
      uploadedBy: u.id,
      clauses: [
        {
          id: '2.1',
          code: 'Điều 2.1',
          title: 'Ngưỡng nồng độ khí Oxy (O2) an toàn trong không gian kín',
          page: 1,
          text: 'Trước khi nhà thầu bước vào bồn chứa hoặc khu vực không gian kín, đội HSE phải đo kiểm nồng độ khí Oxy (O2) đạt mức an toàn từ 19,5% đến 23,5% và duy trì thông gió liên tục.'
        }
      ]
    });
    persist();
    state.lastIngestFeedback = tr(`Thành công: Đã nạp nhanh ${presetId} — Sổ tay An toàn Nhà thầu (+1 điều khoản chuẩn · sẵn sàng nhúng RAG).`, `Success: Quick-loaded ${presetId} — Contractor Safety Handbook (+1 clause ready for RAG).`);
    toast(tr('Đã nạp nhanh tài liệu mẫu NT-QD-05 vào kho tri thức', 'Quick-loaded sample policy NT-QD-05'));
    renderPage(true);
  }
  function renderCremaAdminPage() {
    const u = currentUser();
    if (!isCremaAdmin(u)) {
      toast(S.common.denied, true);
      go('chatbot');
      return '';
    }
    const allDocs = db.documents || [];
    const activeDocs = allDocs.filter(d => docStatus(d) === 'valid');
    const expiredDocs = allDocs.filter(d => docStatus(d) === 'expired');
    const totalClauses = allDocs.reduce((sum, d) => sum + (d.clauses?.length || 0), 0);
    const health = state.cremaBackendHealth || null;
    const liveBacklog = state.cremaBackendBacklog || null;
    const allFaqs = liveBacklog && Array.isArray(liveBacklog.items)
      ? liveBacklog.items.map((it, i) => ({
          id: it.topic_key || `RAG-${i}`,
          question: it.scrubbed_question,
          count: it.hit_count,
          date: it.asked_date,
          resolved: false,
          fromServer: true
        }))
      : (db.faqs || []);
    const unresolvedFaqs = allFaqs.filter(f => !f.resolved);
    const kAnonMin = liveBacklog?.k_anonymity_min_hits || health?.k_anonymity_min_hits || 3;
    const kAnonFaqs = allFaqs.filter(f => f.count >= kAnonMin && !f.resolved);
    const faqFilter = state.faqBacklogFilter || 'pending';
    const shownFaqs = faqFilter === 'all' ? allFaqs : (faqFilter === 'kanon' ? kAnonFaqs : unresolvedFaqs);
    const statusLine = health
      ? tr(
          `Máy chủ RAG sẵn sàng · ${health.total_documents} tài liệu (${health.total_chunks} chunks) · Model ${health.generation_model} · Ngưỡng cos ≥ ${health.tau_cosine_reject}`,
          `RAG Server Ready · ${health.total_documents} docs (${health.total_chunks} chunks) · Model ${health.generation_model} · Cos ≥ ${health.tau_cosine_reject}`
        )
      : tr(
          `Sẵn sàng · ${activeDocs.length} tài liệu hiệu lực (${totalClauses} điều khoản) · ${expiredDocs.length} lưu trữ · Ngưỡng cos ≥ 0.69`,
          `Ready · ${activeDocs.length} active docs (${totalClauses} clauses) · ${expiredDocs.length} archived · Cos ≥ 0.69`
        );

    const activeTab = state.cremaAdminTab === 'faq' ? 'faq' : 'knowledge';
    const itConsoleBtn = `<button type="button" class="btn ghost sm" data-action="open-it-console">${icon('settings', 'xs')}<span>${esc(tr('Cấu hình IT & AI Provider', 'IT & AI Provider'))}</span></button>`;

    if (isMobileShell()) {
      return `
        <div class="m-page m-crema-admin">
          ${mSubpageHeader({
            title: tr('Quản trị tri thức', 'Knowledge Admin'),
            fallback: 'chatbot',
            rightHtml: `<button type="button" class="m-icon-btn" data-action="open-it-console" aria-label="${esc(tr('Cấu hình IT & AI Provider', 'IT & AI Provider'))}">${icon('settings', 'sm')}</button><button type="button" class="m-icon-btn" data-action="open-library" aria-label="${esc(tr('Thư viện quy chế', 'Policy Library'))}">${icon('book', 'sm')}</button>`
          })}
          <div class="m-sub-body">
            <div class="m-kpi-strip">
              <div class="m-kpi-cell">
                <span class="m-kpi-val num is-success">${health ? health.total_documents : activeDocs.length}</span>
                <span class="m-kpi-lbl">${tr('Văn bản bật', 'Active Docs')}</span>
              </div>
              <div class="m-kpi-cell">
                <span class="m-kpi-val num">${health ? health.total_chunks : totalClauses}</span>
                <span class="m-kpi-lbl">${health ? tr('Mục tri thức', 'Chunks') : tr('Điều khoản', 'Clauses')}</span>
              </div>
              <div class="m-kpi-cell">
                <span class="m-kpi-val num">${unresolvedFaqs.length}</span>
                <span class="m-kpi-lbl">${tr('FAQ chờ', 'Open FAQ')}</span>
              </div>
            </div>

            <div class="m-pad stack gap8" style="padding-bottom:8px">
              <div class="m-seg-wrap" role="tablist" aria-label="${esc(tr('Phân mục quản trị Crema', 'Crema Admin Sections'))}">
                <button type="button" role="tab" aria-selected="${activeTab === 'knowledge'}" class="m-seg-btn ${activeTab === 'knowledge' ? 'is-active' : ''}" data-action="set-crema-admin-tab" data-tab="knowledge">${esc(tr('Kho tri thức & Nạp tài liệu', 'Knowledge & Ingest'))}</button>
                <button type="button" role="tab" aria-selected="${activeTab === 'faq'}" class="m-seg-btn ${activeTab === 'faq' ? 'is-active' : ''}" data-action="set-crema-admin-tab" data-tab="faq">${esc(tr('FAQ Backlog', 'FAQ Backlog'))} (${unresolvedFaqs.length})</button>
              </div>
              <div class="between items-center gap8">
                <button type="button" id="loadBacklogBtn" class="btn ghost sm" data-action="refresh-faq-backlog">${icon('clock','xs')}<span>${esc(tr('Tải Backlog', 'Refresh Backlog'))}</span></button>
                <button type="button" class="btn ghost sm" data-action="open-it-console">${icon('settings','xs')}<span>${esc(tr('IT & AI Provider', 'IT & AI Provider'))}</span></button>
              </div>
            </div>

            ${activeTab === 'knowledge' ? `
              <div class="m-pad"><div class="notice">
                <strong>${tr('Kho tri thức:', 'Knowledge Base:')}</strong> <span id="healthStatus">${health ? esc(statusLine) : tr(`Sẵn sàng · ${activeDocs.length} văn bản đang kích hoạt`, `Ready · ${activeDocs.length} active policies`)}</span>
              </div></div>
              <div class="stack gap14 m-pad">
                <section class="panel panel-pad">
                  <h3 class="row gap8 items-center" style="margin:0 0 10px">${icon('upload','sm')}<span>${tr('Nạp tài liệu mới', 'Ingest Policy Document')}</span></h3>
                  <form id="crema-ingest-form" class="stack gap12" novalidate>
                    <div class="field">
                      <label for="ingestFile">${tr('Chọn tệp (.pdf, .docx, .md, .txt)', 'Choose file (.pdf, .docx, .md, .txt)')}</label>
                      <input type="file" id="ingestFile" name="file" accept=".pdf,.docx,.md,.txt">
                    </div>
                    <div class="field">
                      <label for="ingest-doc-code">${tr('Mã văn bản *', 'Document Code *')}</label>
                      <input type="text" id="ingest-doc-code" name="docCode" placeholder="ATLD-QD-09" required maxlength="32">
                    </div>
                    <div class="field">
                      <label for="ingest-doc-title">${tr('Tiêu đề văn bản *', 'Policy Title *')}</label>
                      <input type="text" id="ingest-doc-title" name="docTitle" placeholder="${esc(tr('VD: Quy định An toàn Nồi hơi 2026', 'e.g. Boiler Safety Regulation 2026'))}" required maxlength="160">
                    </div>
                    <div class="field">
                      <label for="ingest-effective">${tr('Ngày hiệu lực', 'Effective Date')}</label>
                      <input type="date" id="ingest-effective" name="effective" value="${ENV.businessDate}">
                    </div>
                    <div class="field">
                      <label for="ingest-expires">${tr('Ngày hết hạn', 'Expiration Date')}</label>
                      <input type="date" id="ingest-expires" name="expires" value="2027-12-31">
                    </div>
                    <div class="field">
                      <label for="ingest-clause-text">${tr('Nội dung điều khoản *', 'Clause Text *')}</label>
                      <textarea id="ingest-clause-text" name="clauseText" rows="4" placeholder="${esc(tr('Nhập nội dung cốt lõi để Crema trích dẫn nguyên văn…', 'Enter core policy text for verbatim citation…'))}" required></textarea>
                    </div>
                    <div class="stack gap8">
                      <button type="submit" id="uploadIngestBtn" class="btn primary wide" ${state.cremaIngestBusy ? 'disabled' : ''}>
                        ${icon('upload','sm')} ${state.cremaIngestBusy ? tr('Đang lập chỉ mục...', 'Indexing...') : tr('Nạp vào Crema AI', 'Ingest into Crema AI')}
                      </button>
                      <button type="button" id="presetIngestBtn" class="btn ghost wide" data-action="ingest-preset-doc">${icon('bean','sm')} ${tr('Nạp nhanh Sổ tay Nhà thầu', 'Quick-Load Contractor Handbook')}</button>
                    </div>
                    <div class="notice mt8" id="ingestMsg" style="display:${state.lastIngestFeedback ? 'block' : 'none'}">${esc(state.lastIngestFeedback || '')}</div>
                  </form>
                </section>
                <section class="panel panel-pad">
                  <h3 style="margin:0 0 10px">${icon('book','sm')} ${tr(`Danh mục văn bản (${allDocs.length})`, `Policy Catalog (${allDocs.length})`)}</h3>
                  <div class="m-flat-list">
                    ${allDocs.map(d => {
                      const isExp = docStatus(d) === 'expired';
                      return mFlatRow({
                        code: d.id,
                        title: tx(d.title),
                        metaLeft: `${tr('Hiệu lực:', 'Valid:')} ${dateLabel(d.effective)} – ${dateLabel(d.expires)}`,
                        metaRight: `${d.clauses?.length || 0} ${tr('điều', 'clauses')}`,
                        badgeHtml: `<span class="badge ${isExp ? 'st-red' : 'st-green'}">${isExp ? tr('Ngưng trích', 'Paused') : tr('Kích hoạt', 'Active')}</span>`,
                        action: 'read-document',
                        id: d.id
                      });
                    }).join('')}
                  </div>
                </section>
              </div>
            ` : `
              <div class="m-pad stack gap12">
                <strong class="small">${esc(tr(`FAQ chưa giải quyết (${unresolvedFaqs.length})`, `Open FAQs (${unresolvedFaqs.length})`))}</strong>
                <div class="mode-segmented" role="tablist" aria-label="${esc(tr('Lọc FAQ Backlog', 'Filter FAQ Backlog'))}">
                  <button type="button" class="mode-tab ${faqFilter==='pending'?'active':''}" data-action="set-faq-filter" data-filter="pending">${tr('Chờ bổ sung', 'Pending')} (${unresolvedFaqs.length})</button>
                  <button type="button" class="mode-tab ${faqFilter==='kanon'?'active':''}" data-action="set-faq-filter" data-filter="kanon">${tr(`≥${kAnonMin} lượt`, `≥${kAnonMin}x`)} (${kAnonFaqs.length})</button>
                  <button type="button" class="mode-tab ${faqFilter==='all'?'active':''}" data-action="set-faq-filter" data-filter="all">${S.common.all} (${allFaqs.length})</button>
                </div>
                <div id="backlogBody" class="stack gap8">
                  ${shownFaqs.length ? shownFaqs.map(f => `
                    <div class="faq-backlog-item" style="border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:var(--surface)">
                      <div class="between gap8 items-center mb8">
                        <span class="badge ${f.count >= 3 ? 'st-red' : 'st-amber'} num">${f.count} ${tr('lượt', 'hits')}</span>
                        <span class="caption muted num">${dateLabel(f.date)}</span>
                      </div>
                      <p class="small mb8" style="font-weight:600">${esc(tx(f.question))}</p>
                      ${f.fromServer ? `<span class="caption muted">k-anon SQLite</span>` : (f.resolved ? `<span class="badge st-green">${tr('Đã xử lý', 'Resolved')}</span>` : `<button type="button" class="btn ghost sm" data-action="resolve-faq" data-id="${f.id}">${icon('checkCircle','xs')} ${tr('Đánh dấu đã xử lý', 'Mark Resolved')}</button>`)}
                    </div>
                  `).join('') : mEmptyState({ iconName: 'checkCircle', title: tr('Không còn câu hỏi tồn đọng', 'No open FAQ backlog') })}
                </div>
              </div>
            `}
          </div>
        </div>
      `;
    }
    return `
      <div class="subpage-container">
        ${backRow(tr('Quản trị Tri thức & Nạp tài liệu Crema AI', 'Crema AI Knowledge Base & Policy Ingestion'), 'chatbot', `${itConsoleBtn}${btn(tr('Thư viện quy chế', 'Policy Library'), 'open-library', 'book', 'ghost')}`)}

        <div class="panel panel-pad mb16">
          <div class="between wrap gap12 items-center mb16">
            <div class="row gap8 items-center wrap">
              <span class="badge st-green">${icon('bean','sm')} ${tr('Trạng thái Kho tri thức', 'Knowledge Base Status')}</span>
              <span id="healthStatus" class="small muted num">${esc(statusLine)}</span>
            </div>
            <span class="badge st-slate">${icon('lock','xs')} ${tr(`Role C (Chị C) · Server-to-Server RBAC · k ≥ ${kAnonMin}`, `Role C (Ms. C) · Server-to-Server RBAC · k ≥ ${kAnonMin}`)}</span>
          </div>
          <div class="stats" style="margin-bottom:0">
            <div class="stat"><div class="value num success">${health ? health.total_documents : activeDocs.length}</div><small>${tr('Văn bản đang kích hoạt', 'Active Policies')}</small></div>
            <div class="stat"><div class="value num">${health ? health.total_chunks : totalClauses}</div><small>${health ? tr('Đoạn văn bản (Chunks)', 'Indexed Chunks') : tr('Điều khoản kích hoạt', 'Active Clauses')}</small></div>
            <div class="stat"><div class="value num warning">${unresolvedFaqs.length}</div><small>${tr('Câu hỏi FAQ chờ bổ sung', 'Pending FAQ Items')}</small></div>
            <div class="stat"><div class="value num">${kAnonFaqs.length}</div><small>${tr(`Chủ đề lặp ≥${kAnonMin} lượt (k-anon)`, `Repeated ≥${kAnonMin}x (k-anon)`)}</small></div>
          </div>
        </div>

        <div class="crema-admin-tabs-bar mb16">
          <div class="hr-workspace-tabs" role="tablist" aria-label="${esc(tr('Phân mục Quản trị Crema AI', 'Crema Admin Tabs'))}">
            <button type="button" role="tab" aria-selected="${activeTab === 'knowledge'}" class="hr-workspace-tab ${activeTab === 'knowledge' ? 'is-active' : ''}" data-action="set-crema-admin-tab" data-tab="knowledge">
              ${icon('database', 'xs')}<span>${esc(tr('Kho tri thức & Nạp tài liệu', 'Knowledge Base & Ingest'))}</span>
            </button>
            <button type="button" role="tab" aria-selected="${activeTab === 'faq'}" class="hr-workspace-tab ${activeTab === 'faq' ? 'is-active' : ''}" data-action="set-crema-admin-tab" data-tab="faq">
              ${icon('help', 'xs')}<span>${esc(tr('FAQ Backlog', 'FAQ Backlog'))}</span>
              <span class="hr-tab-count num ${unresolvedFaqs.length > 0 ? 'has-open' : ''}">${unresolvedFaqs.length}</span>
            </button>
          </div>
          <div class="row gap8 items-center wrap">
            <button type="button" id="loadBacklogBtn" class="btn ghost sm" data-action="refresh-faq-backlog">
              ${icon('clock', 'xs')}<span>${esc(tr('Tải Backlog', 'Refresh Backlog'))}</span>
            </button>
            <button type="button" class="btn ghost sm" data-action="open-it-console">
              ${icon('settings', 'xs')}<span>${esc(tr('Cấu hình IT & Nhà cung cấp AI', 'IT & AI Provider Settings'))}</span>
            </button>
          </div>
        </div>

        ${activeTab === 'knowledge' ? `
          <div class="stack gap20">
            <section class="panel panel-pad">
              <div class="between wrap gap8 items-center mb12">
                <h3 style="margin:0">${icon('upload','sm')} ${tr('Nạp nóng Tài liệu Chính sách', 'Hot-Ingest Policy Document')}</h3>
                <span class="badge st-blue">${tr('Chỉ Trưởng phòng HR (Chị C)', 'HR Manager Only (Ms. C)')}</span>
              </div>

              <form id="crema-ingest-form" class="stack gap12" novalidate>
                <div class="field">
                  <label for="ingestFile">${tr('Chọn tệp tài liệu (.pdf, .docx, .md, .txt)', 'Choose document file (.pdf, .docx, .md, .txt)')}</label>
                  <input id="ingestFile" type="file" accept=".pdf,.docx,.md,.txt">
                </div>
                <div class="form-grid">
                  <div class="field">
                    <label for="ingest-doc-code">${tr('Mã văn bản', 'Document Code')} <span style="color:#DC2626">*</span></label>
                    <input id="ingest-doc-code" name="docCode" type="text" placeholder="ATLD-QD-04" value="ATLD-QD-04" required>
                  </div>
                  <div class="field">
                    <label for="ingest-doc-dept">${tr('Khối ban hành', 'Issuing Department')}</label>
                    <select id="ingest-doc-dept" name="dept">
                      <option value="HSE">${tr('An toàn Lao động (HSE)', 'Occupational Safety (HSE)')}</option>
                      <option value="HR">${tr('Nhân sự (HR)', 'Human Resources (HR)')}</option>
                      <option value="PRODUCTION">${tr('Phân xưởng Sản xuất', 'Production Plant')}</option>
                    </select>
                  </div>
                </div>
                <div class="field">
                  <label for="ingest-doc-title">${tr('Tiêu đề văn bản quy định', 'Policy Title')} <span style="color:#DC2626">*</span></label>
                  <input id="ingest-doc-title" name="docTitle" type="text" placeholder="${esc(tr('Ví dụ: Quy định kiểm soát an toàn kho lạnh -25°C', 'e.g. -25°C Cold Storage Safety Regulation'))}" required>
                </div>
                <div class="form-grid">
                  <div class="field">
                    <label for="ingest-effective">${tr('Ngày hiệu lực', 'Effective Date')}</label>
                    <input id="ingest-effective" name="effective" type="date" value="${ENV.businessDate}" required>
                  </div>
                  <div class="field">
                    <label for="ingest-expires">${tr('Ngày hết hạn', 'Expiration Date')}</label>
                    <input id="ingest-expires" name="expires" type="date" value="2027-12-31" required>
                  </div>
                </div>
                <div class="field">
                  <label for="ingest-clause-title">${tr('Tiêu đề điều khoản trọng tâm', 'Key Clause Title')}</label>
                  <input id="ingest-clause-title" name="clauseTitle" type="text" placeholder="${esc(tr('Ví dụ: Thời gian làm việc tối đa trong kho lạnh', 'e.g. Maximum exposure time in cold storage'))}" value="${esc(tr('Quy định bảo hộ & kiểm soát an toàn', 'PPE & Safety Control Rules'))}">
                </div>
                <div class="field">
                  <label for="ingest-clause-text">${tr('Nội dung tóm tắt điều khoản', 'Clause Text')} <span style="color:#DC2626">*</span></label>
                  <textarea id="ingest-clause-text" name="clauseText" rows="3" placeholder="${esc(tr('Nhập nội dung cốt lõi để Crema trích dẫn nguyên văn...', 'Enter core policy text for Crema verbatim citation...'))}" required></textarea>
                </div>
                <div class="row gap8 wrap mt4">
                  <button type="submit" id="uploadIngestBtn" class="btn primary">${icon('upload','sm')} ${tr('Nạp nóng vào Kho tri thức', 'Ingest into Knowledge Base')}</button>
                  <button type="button" id="presetIngestBtn" class="btn ghost" data-action="ingest-preset-doc">${icon('bean','sm')} ${tr('Nạp nhanh Sổ tay Nhà thầu', 'Quick-Load Contractor Handbook')}</button>
                </div>
                <div class="notice mt8" id="ingestMsg" style="display:${state.lastIngestFeedback ? 'block' : 'none'}">${esc(state.lastIngestFeedback || '')}</div>
              </form>
            </section>

            <section class="panel panel-pad">
              <div class="between wrap gap12 items-center mb16">
                <h3 style="margin:0">${icon('file','sm')} ${tr('Danh mục Văn bản Nguồn của Crema AI', 'Crema AI Indexed Policy Documents')} (${health ? health.documents.length : allDocs.length})</h3>
                <span class="caption muted">${tr('Văn bản hết hạn được giữ để đối chiếu và tự động khóa trích dẫn AI.', 'Expired documents remain archived and are excluded from AI citations.')}</span>
              </div>
              ${health && Array.isArray(health.documents) ? `
                <div class="row gap8 wrap mb16">
                  ${health.documents.map(docId => `<span class="badge st-green">${icon('checkCircle','xs')} ${esc(docId)}</span>`).join('')}
                </div>
              ` : ''}
              <div class="table-wrap">
                <table class="data-table">
                  <thead><tr><th>${tr('Mã VB', 'Code')}</th><th>${tr('Tên văn bản quy chế', 'Policy Document Title')}</th><th>${tr('Hiệu lực', 'Validity')}</th><th>${tr('Điều khoản', 'Clauses')}</th><th>${tr('Trạng thái AI', 'AI Status')}</th><th>${tr('Thao tác', 'Actions')}</th></tr></thead>
                  <tbody>
                    ${allDocs.map(d => {
                      const st = docStatus(d);
                      const isExp = st === 'expired';
                      return `
                        <tr>
                          <td data-label="${tr('Mã VB', 'Code')}" class="num"><strong>${esc(d.id)}</strong></td>
                          <td data-label="${tr('Tên văn bản', 'Title')}">${esc(tx(d.title))}${d.simulatedUpload ? ` <span class="badge st-blue">${tr('Vừa nạp', 'New')}</span>` : ''}</td>
                          <td data-label="${tr('Hiệu lực', 'Validity')}" class="num">${dateLabel(d.effective)} – ${dateLabel(d.expires)}</td>
                          <td data-label="${tr('Điều khoản', 'Clauses')}" class="num">${d.clauses?.length || 0}</td>
                          <td data-label="${tr('Trạng thái AI', 'AI Status')}"><span class="badge ${isExp ? 'st-red' : 'st-green'}">${isExp ? tr('Ngưng trích dẫn', 'Excluded') : tr('Đang kích hoạt', 'Active')}</span></td>
                          <td data-label="${tr('Thao tác', 'Actions')}">
                            <div class="row gap8">
                              <button type="button" class="btn ghost sm" data-action="read-document" data-id="${d.id}">${tr('Xem', 'View')}</button>
                              <button type="button" class="btn ghost sm" data-action="download-document" data-id="${d.id}" aria-label="${esc(tr(`Tải ${d.id}`, `Download ${d.id}`))}">${icon('download','xs')}</button>
                            </div>
                          </td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        ` : `
          <section class="panel panel-pad">
            <div class="between wrap gap8 items-center mb12">
              <h3 style="margin:0">${icon('help','sm')} ${tr('FAQ Backlog (Chưa có quy định)', 'FAQ Backlog (Uncovered Topics)')}</h3>
            </div>
            <p id="backlogMsg" class="small muted mb12">${esc(state.cremaBacklogError || tr('Tự động xóa SĐT, email, mã nhân viên; chỉ hiển thị khi lặp ≥ 3 lượt.', 'Automatically scrubs phone, email, and employee IDs; shown once repeated ≥ 3 times.'))}</p>

            <div class="mode-segmented mb16" role="tablist" aria-label="${esc(tr('Lọc FAQ Backlog', 'Filter FAQ Backlog'))}">
              <button type="button" class="mode-tab ${faqFilter==='pending'?'active':''}" data-action="set-faq-filter" data-filter="pending">${tr('Chờ bổ sung', 'Pending')} (${unresolvedFaqs.length})</button>
              <button type="button" class="mode-tab ${faqFilter==='kanon'?'active':''}" data-action="set-faq-filter" data-filter="kanon">${tr(`Lặp ≥ ${kAnonMin} lượt`, `Repeated ≥ ${kAnonMin}x`)} (${kAnonFaqs.length})</button>
              <button type="button" class="mode-tab ${faqFilter==='all'?'active':''}" data-action="set-faq-filter" data-filter="all">${S.common.all} (${allFaqs.length})</button>
            </div>

            <div id="backlogBody" class="faq-backlog-list stack gap10">
              ${shownFaqs.length ? shownFaqs.map(f => `
                <div class="faq-backlog-item">
                  <div class="faq-backlog-q">
                    <strong>${esc(tx(f.question))}</strong>
                  </div>
                  <div class="between wrap gap8 items-center mt8">
                    <div class="row gap8 items-center wrap">
                      <span class="caption muted num">${shortDate(f.date)}</span>
                      <span class="badge ${f.count >= 3 ? 'st-red' : 'st-amber'} num">${f.count} ${tr('lượt hỏi', 'queries')}</span>
                      ${f.resolved ? `<span class="badge st-green">${tr('Đã bổ sung', 'Resolved')} (${dateLabel(f.resolvedOn || f.date)})</span>` : `<span class="badge neutral">${tr('Chờ bổ sung', 'Pending')}</span>`}
                    </div>
                    ${f.fromServer ? `<span class="small muted">k-anon SQLite</span>` : (f.resolved
                      ? `<span class="small muted">${tr('Hoàn tất', 'Done')}</span>`
                      : `<button type="button" class="btn ghost sm" data-action="resolve-faq" data-id="${f.id}">${icon('check','xs')} ${tr('Đã xử lý', 'Mark Resolved')}</button>`)}
                  </div>
                </div>
              `).join('') : `<div class="p-4 text-center muted small" style="border:1px dashed var(--line);border-radius:8px">${tr(`Chưa có chủ đề nào đạt ngưỡng k-anonymity (≥ ${kAnonMin} lượt hỏi) hoặc mục lọc trống.`, `No topics meet the k-anonymity threshold (≥ ${kAnonMin} queries) in this view.`)}</div>`}
            </div>
          </section>
        `}
      </div>
    `;
  }

  document.addEventListener('click', event => {
    const control = event.target.closest?.('[data-action="set-crema-admin-tab"]');
    if (!control || control.disabled) return;
    state.cremaAdminTab = control.dataset.tab === 'faq' ? 'faq' : 'knowledge';
    renderPage(true);
  });
