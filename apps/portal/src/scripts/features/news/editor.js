// === NEWS COMPOSER: MEDIA, FIELD VALIDATION AND SUBMISSION ===
  const NEWS_IMAGE_MAX_FILE = 8 * 1024 * 1024;

  function isNewsCcBccEnabled() {
    if (typeof window !== 'undefined' && typeof window.isCcBccFeatureEnabled === 'function') {
      return window.isCcBccFeatureEnabled('enableNewsCcBcc');
    }
    const srvVal = typeof state !== 'undefined' ? state?.serverState?.systemConfig?.features?.enableNewsCcBcc : undefined;
    if (srvVal !== undefined) return srvVal !== false;
    const dbVal = typeof db !== 'undefined' ? db?.systemConfig?.features?.enableNewsCcBcc : undefined;
    if (dbVal !== undefined) return dbVal !== false;
    return true;
  }

  function newsCategoryOptionsForCompose(old, categories) {
    const selected = articleCategoryId(old);
    const items = categories.filter(c => !c.archived || c.id === selected);
    const options = items.map(c => `<option value="${esc(c.id)}"${selected === c.id ? ' selected' : ''}>${esc(newsCategoryName(c))}${c.archived ? ' · ' + tr('Đã lưu trữ', 'Archived') : ''}</option>`);
    if (old?.category && !categories.some(c => c.id === selected)) {
      options.unshift(`<option value="__legacy__" selected>${esc(tx(old.category))}</option>`);
    }
    return `<option value="">${tr('Chọn chuyên mục', 'Choose a category')}</option>${options.join('')}`;
  }

  function renderNewsEditorImage({ slot, title, value, caption, photosList, shared }) {
    const isCover = slot === 'cover';
    const imageName = isCover ? 'image' : 'image2';
    const captionName = isCover ? 'caption' : 'caption2';
    const src = newsImageSource(value);
    const stock = isNewsSampleImage(value) ? value : '';
    const imageLabel = isCover ? tr('Chọn tệp ảnh bìa', 'Choose a cover image file') : tr('Chọn tệp ảnh minh họa', 'Choose an illustration file');
    return `<fieldset class="news-editor-media news-editor-media-${slot}" data-news-editor-media>
      <legend>${esc(title)}</legend>
      <input type="hidden" name="${imageName}" value="${esc(src ? value : '')}" data-news-editor-image data-original-image="${esc(src ? value : '')}">
      <button type="button" class="news-editor-photo${src ? ' has-image' : ''}" data-news-editor-photo aria-label="${esc(tr('Đổi ', 'Change ') + title.toLowerCase())}">
        <span class="news-editor-photo-edit">${icon('image','sm')} ${tr('Đổi ảnh', 'Change image')}</span>
        <img class="news-editor-preview" ${src ? `src="${esc(src)}"` : 'hidden'} alt="" onerror="this.onerror=null;this.src='ild.png';">
        <span class="news-editor-photo-empty" ${src ? 'hidden' : ''}>${icon('image','sm')} ${tr('Chưa có ảnh', 'No image selected')}</span>
      </button>
      <div class="news-editor-media-actions">
        ${shared ? '' : `
          <button class="btn ghost" type="button" data-news-editor-pick aria-label="${esc(imageLabel)}">${icon('upload','xs')} ${tr('Chọn tệp ảnh', 'Choose image file')}</button>
          <input type="file" accept="image/jpeg,image/png,image/webp" data-news-editor-file hidden>
        `}
        <button class="btn ghost" type="button" data-news-editor-remove ${src ? '' : 'disabled'} aria-label="${esc(tr('Gỡ ', 'Remove ') + title.toLowerCase())}">${icon('close','xs')} ${tr('Gỡ ảnh', 'Remove')}</button>
      </div>
      <div class="field">
        <label for="news-${imageName}">${tr('Ảnh mẫu', 'Sample image')}</label>
        <select id="news-${imageName}" data-news-editor-sample>
          <option value="">${tr('Chọn ảnh mẫu', 'Select a sample')}</option>
          ${photosList.map(item => `<option value="${esc(item.key)}" ${stock === item.key ? 'selected' : ''}>${esc(item.label)}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="news-${captionName}">${tr('Chú thích ảnh', 'Caption')}</label>
        <input id="news-${captionName}" name="${captionName}" type="text" maxlength="300" value="${esc(caption || '')}">
      </div>
      <p class="news-editor-media-status" data-news-editor-status aria-live="polite" hidden></p>
    </fieldset>`;
  }

  function setNewsEditorMediaStatus(panel, message, error = false) {
    const status = panel.querySelector('[data-news-editor-status]');
    status.textContent = message;
    status.hidden = !message;
    status.classList.toggle('is-error', error);
  }

  function setNewsEditorImage(panel, value) {
    const src = newsImageSource(value);
    panel.querySelector('[data-news-editor-image]').value = src ? value : '';
    const preview = panel.querySelector('.news-editor-preview');
    if (src) {
      preview.onerror = () => { preview.onerror = null; preview.src = 'ild.png'; };
      preview.src = src;
    } else preview.removeAttribute('src');
    preview.hidden = !src;
    panel.querySelector('.news-editor-photo').classList.toggle('has-image', !!src);
    panel.querySelector('.news-editor-photo-empty').hidden = !!src;
    panel.querySelector('[data-news-editor-remove]').disabled = !src;
    panel.querySelector('[data-news-editor-sample]').value = isNewsSampleImage(value) ? value : '';
    updateNewsEditorStatus(panel.closest('form'));
  }

  function cancelNewsEditorImageRead(panel) {
    const sequence = (Number(panel.dataset.readSequence) || 0) + 1;
    panel.dataset.readSequence = String(sequence);
    panel.removeAttribute('aria-busy');
    return sequence;
  }

  async function prepareNewsEditorImage(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = url;
      });
      if (img.naturalWidth < 1 || img.naturalHeight < 1 || img.naturalWidth * img.naturalHeight > 64_000_000) {
        throw new Error('unsupported image size');
      }
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw new Error('no canvas context');
      for (const limit of [1280, 960, 640]) {
        const scale = Math.min(1, limit / Math.max(img.naturalWidth, img.naturalHeight));
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(img, 0, 0, canvas.width, canvas.height);
        const result = canvas.toDataURL('image/jpeg', 0.78);
        if (isNewsLocalImage(result)) return result;
      }
      throw new Error('image too large');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  document.addEventListener('click', event => {
    const cancel = event.target.closest?.('[data-news-editor-cancel]');
    if (cancel) {
      const page = cancel.closest('.news-editor-page');
      if (!page.querySelector('[data-news-editor-dirty].is-dirty')) go('news');
      else void confirmDialog({
        title: tr('Bỏ thay đổi?', 'Discard changes?'),
        message: tr('Các thay đổi chưa gửi duyệt sẽ không được lưu.', 'Changes you have not submitted will not be saved.'),
        confirmText: tr('Bỏ thay đổi', 'Discard changes'),
        cancelText: tr('Viết tiếp', 'Keep editing')
      }).then(discard => { if (discard && cancel.isConnected) go('news'); });
      return;
    }
    const preview = event.target.closest?.('[data-news-editor-open-preview], [data-news-editor-close-preview]');
    if (preview) {
      const page = preview.closest('.news-editor-page');
      const dialog = page.querySelector('.news-editor-preview-dialog');
      if (preview.hasAttribute('data-news-editor-close-preview')) dialog.close();
      else openNewsEditorPreview(page, dialog);
      return;
    }
    const button = event.target.closest?.('#compose-news-form :is([data-news-editor-photo], [data-news-editor-pick], [data-news-editor-remove])');
    if (!button) return;
    const panel = button.closest('[data-news-editor-media]');
    if (button.hasAttribute('data-news-editor-photo')) {
      const sample = panel.querySelector('[data-news-editor-sample]');
      sample.focus();
      try { sample.showPicker?.(); } catch { /* The focused select remains usable. */ }
      return;
    }
    if (button.hasAttribute('data-news-editor-pick')) {
      panel.querySelector('[data-news-editor-file]')?.click();
      return;
    }
    cancelNewsEditorImageRead(panel);
    setNewsEditorImage(panel, '');
    setNewsEditorMediaStatus(panel, '');
  });

  document.addEventListener('change', async event => {
    const input = event.target;
    if (!input.matches?.('#compose-news-form [data-news-editor-sample], #compose-news-form [data-news-editor-file]')) return;
    const panel = input.closest('[data-news-editor-media]');
    if (input.hasAttribute('data-news-editor-sample')) {
      cancelNewsEditorImageRead(panel);
      setNewsEditorMediaStatus(panel, '');
      setNewsEditorImage(panel, input.value);
      return;
    }
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const sequence = cancelNewsEditorImageRead(panel);
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > NEWS_IMAGE_MAX_FILE) {
      return setNewsEditorMediaStatus(panel, tr('Chọn ảnh JPG, PNG hoặc WebP tối đa 8 MB.', 'Choose a JPG, PNG or WebP image up to 8 MB.'), true);
    }
    panel.setAttribute('aria-busy', 'true');
    panel.querySelector('[data-news-editor-remove]').disabled = false;
    setNewsEditorMediaStatus(panel, tr('Đang chuẩn bị ảnh…', 'Preparing image…'));
    const isCurrent = () => panel.isConnected && Number(panel.dataset.readSequence) === sequence;
    try {
      const value = await prepareNewsEditorImage(file);
      if (!isCurrent()) return;
      setNewsEditorImage(panel, value);
      setNewsEditorMediaStatus(panel, file.name.slice(0, 160));
    } catch {
      if (!isCurrent()) return;
      panel.querySelector('[data-news-editor-remove]').disabled = !panel.querySelector('[data-news-editor-image]').value;
      setNewsEditorMediaStatus(panel, tr('Không đọc được ảnh. Thử chọn tệp khác.', 'Could not read this image. Try another file.'), true);
    } finally {
      if (isCurrent()) panel.removeAttribute('aria-busy');
    }
  });

  function renderNewsComposePage(id) {
    const u = currentUser();
    if (!newsWriter(u)) {
      toast(S.common.denied, true);
      go('news');
      return '';
    }
    const old = id ? (db.news || []).find(n => n.id === id) : null;
    const loading = !old && sharedArticleLoading(id);
    if (loading) return loading;
    if (id && (!old || !canEditNewsArticle(old, u))) {
      toast(S.common.denied, true);
      go('news');
      return '';
    }
    const shared = sharedNewsEnabled() && (!old || sharedNewsArticle(old.id));
    const mobile = typeof isMobileShell === 'function' && isMobileShell();
    const heading = old ? tr('Sửa bản tin', 'Edit news') : tr('Soạn bản tin', 'Compose news');

    const photosList = [
      ['hero', tr('Trụ sở iLD Coffee', 'iLD Coffee headquarters')],
      ['factory', tr('Phân xưởng sấy', 'Drying plant')],
      ['together', tr('Tập thể iLD', 'iLD team')],
      ['harvest', tr('Vùng nguyên liệu', 'Coffee growing region')],
      ['tanks', tr('Hệ thống bồn sấy', 'Drying tanks')],
      ['tanks2', tr('Thiết bị áp suất cao', 'High-pressure equipment')],
      ['beans', tr('Hạt cà phê', 'Coffee beans')],
      ['machine', tr('Dây chuyền đóng gói', 'Packaging line')],
      ['clean', tr('Vệ sinh công nghiệp', 'Industrial sanitation')],
      ['lab', tr('Phòng thí nghiệm QA/QC', 'QA/QC lab')],
      ['crew', tr('Đội kỹ thuật', 'Engineering team')]
    ].map(([key, label]) => ({ key, label }));

    const departments = [
      ['ALL', tr('Toàn nhà máy', 'All departments')],
      ['PRODUCTION', tr('Sản xuất', 'Production')],
      ['HSE', tr('An toàn', 'Safety')],
      ['HR', tr('Nhân sự', 'Human resources')],
      ['TECH', tr('Kỹ thuật', 'Engineering')],
      ['QA', tr('Chất lượng', 'Quality assurance')]
    ];
    const types = [
      ['news', tr('Tin tức & Sự kiện', 'News & Events')],
      ['action', tr('Chỉ thị & Hành động', 'Directives & Actions')],
      ['rule', tr('Quy chế & Chính sách', 'Rules & Policies')]
    ];
    const paragraphValue = value => Array.isArray(value) ? value.join('\n\n') : value || '';
    const extraBody = paragraphValue(old?.body2);
    const labelField = (name, title, value, limit) => `<div class="field">
      <label for="news-${name}">${esc(title)}</label>
      <input id="news-${name}" name="${name}" value="${esc(value || '')}" maxlength="${limit}">
    </div>`;

    const form = `
      ${old?.status === 'rejected' && old?.rejectReason ? `
        <div class="notice warning news-editor-revision"><strong>${tr('Cần sửa:', 'Needs revision:')}</strong> ${esc(old.rejectReason)}</div>
      ` : ''}
      <form id="compose-news-form" class="news-editor-form" data-id="${esc(old?.id ?? '')}" data-revision="${esc(old?.revision ?? '')}" novalidate>
        <div class="news-editor-story-heading">
          <div class="field news-editor-headline">
            <label for="news-title">${tr('Tiêu đề', 'Headline')} <span aria-hidden="true">*</span></label>
            <textarea id="news-title" name="title" rows="2" required minlength="6" maxlength="160" placeholder="${esc(tr('Nhập tiêu đề bản tin', 'Write a headline'))}">${esc(old?.title || '')}</textarea>
          </div>
          <div class="field news-editor-summary">
            <label for="news-lead">${tr('Tóm tắt', 'Summary')} <span aria-hidden="true">*</span></label>
            <textarea id="news-lead" name="lead" rows="2" maxlength="1200" required>${esc(old?.lead || old?.summary || '')}</textarea>
          </div>
        </div>
        ${shared ? `<p class="news-editor-note">${tr('Bản demo dùng chung chỉ hỗ trợ ảnh mẫu.', 'The shared demo only supports sample images.')}</p>` : ''}
        ${renderNewsEditorImage({ slot:'cover', title:tr('Ảnh bìa', 'Cover image'), value:old ? old.image : shared ? 'factory' : '', caption:old?.caption, photosList, shared })}
          <div class="field news-editor-copy">
            <label for="news-body1">${tr('Nội dung', 'Content')} <span aria-hidden="true">*</span></label>
            <textarea id="news-body1" name="body1" rows="7" required>${esc(paragraphValue(old?.body1 || old?.body))}</textarea>
          </div>
        ${renderNewsEditorImage({ slot:'inline', title:tr('Ảnh minh họa', 'Illustration'), value:old?.image2, caption:old?.caption2, photosList, shared })}
          ${extraBody ? `<div class="field"><label for="news-body2">${tr('Nội dung sau ảnh minh họa', 'Content after the illustration')}</label><textarea id="news-body2" name="body2" rows="4">${esc(extraBody)}</textarea></div>` : `
            <details class="news-editor-extra">
              <summary>${tr('Thêm nội dung sau ảnh minh họa', 'Add content after the illustration')}</summary>
              <div class="field"><label class="sr-only" for="news-body2">${tr('Nội dung sau ảnh minh họa', 'Content after the illustration')}</label><textarea id="news-body2" name="body2" rows="4"></textarea></div>
            </details>
          `}
        <section class="news-editor-routing" aria-labelledby="news-editor-routing-title">
          <h2 id="news-editor-routing-title">${tr('Thông tin đăng bài', 'Publishing details')}</h2>
          <div class="news-editor-grid news-editor-classification">
            <div class="field">
              <label for="news-kind">${tr('Loại bản tin', 'Post type')}</label>
              <select id="news-kind" name="kind" required class="news-picker">${newsPickerDisplay()}
                ${types.map(([key, label]) => `<option value="${key}" ${old?.kind === key ? 'selected' : ''}>${esc(label)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="news-category">${tr('Chuyên mục', 'Category')} <span aria-hidden="true">*</span></label>
              <select id="news-category" name="category" required class="news-picker">${newsPickerDisplay()}${newsCategoryOptionsForCompose(old, getNewsCategories())}</select>
            </div>
            <div class="field">
              <label for="news-dept">${tr('Đơn vị phê duyệt', 'Reviewing department')}</label>
              <select id="news-dept" name="dept" required class="news-picker">${newsPickerDisplay()}
                ${departments.map(([key, label]) => `<option value="${key}" ${old?.dept === key ? 'selected' : ''}>${esc(label)}</option>`).join('')}
              </select>
            </div>
          </div>
        </section>
        ${isNewsCcBccEnabled() && typeof window.renderCcBccPicker === 'function' ? `
          <section id="news-cc-bcc-section" class="news-editor-cc-bcc" aria-label="${esc(tr('Đồng nhận CC / BCC', 'CC / BCC recipients'))}">
            ${window.renderCcBccPicker({
              context: 'news',
              idPrefix: 'news-ccbcc',
              allowBcc: true,
              cc: Array.isArray(old?.cc) ? old.cc : [],
              bcc: Array.isArray(old?.bcc) ? old.bcc : [],
              excludeIds: [u.id]
            })}
          </section>
        ` : ''}
        <details class="news-editor-section news-editor-options">
          <summary>${tr('Thời hạn và tùy chọn khác', 'Dates and options')}</summary>
          <div class="news-editor-option-fields">
            <div class="news-editor-grid">
              <div class="field">
                <label for="news-effective">${tr('Hiệu lực từ', 'Effective from')}</label>
                <input id="news-effective" name="effective" type="date" value="${esc(old?.effective || ENV.businessDate)}" required>
              </div>
              <div class="field">
                <label for="news-expires">${tr('Hết hạn ngày', 'Expires on')}</label>
                <input id="news-expires" name="expires" type="date" value="${esc(old?.expires || '2026-12-31')}" required>
              </div>
            </div>
            <fieldset class="news-editor-priority">
              <legend>${tr('Mức ưu tiên', 'Priority')}</legend>
              <label><input type="radio" name="priority" value="normal" ${!old?.emergency ? 'checked' : ''}> ${tr('Thông thường', 'Standard')}</label>
              <label><input type="radio" name="priority" value="emergency" ${old?.emergency ? 'checked' : ''}> ${tr('Khẩn cấp', 'Emergency')}</label>
            </fieldset>
            <div class="news-editor-grid">
              ${labelField('docNo', tr('Số văn bản', 'Document number'), old?.docNo, 48)}
              ${labelField('docCode', tr('Văn bản tham chiếu', 'Reference document'), old?.docCode, 48)}
              ${labelField('kicker', tr('Nhãn hiển thị', 'Display label'), old?.kicker, 120)}
              ${labelField('tags', tr('Từ khóa (cách nhau bằng dấu phẩy)', 'Keywords (comma separated)'), old?.tags?.join(', '), 600)}
              ${labelField('pull', tr('Trích dẫn nổi bật', 'Featured quote'), old?.pull || old?.quote, 500)}
              ${shared ? '' : `${labelField('signedBy', tr('Người ký duyệt nội bộ', 'Internal signatory'), old?.signedBy, 120)}${labelField('signedRole', tr('Chức vụ người ký duyệt nội bộ', 'Internal signatory title'), old?.signedRole, 120)}`}
            </div>
          </div>
        </details>
      </form>`;

    const actions = `<div class="news-editor-action-bar">
      <p class="news-editor-change-status" data-news-editor-dirty role="status" aria-atomic="true">${tr('Chưa có thay đổi', 'No changes yet')}</p>
      <div class="news-editor-actions">
        <button type="button" class="btn ghost" data-news-editor-cancel>${esc(S.common.cancel)}</button>
        <button type="button" class="btn ghost news-editor-preview-button" data-news-editor-open-preview>${icon('eye','sm')} ${tr('Xem trước', 'Preview')}</button>
        ${sendButtonMarkup(old ? tr('Gửi duyệt lại', 'Resubmit') : tr('Gửi duyệt', 'Submit for approval'), { formId:'compose-news-form' })}
      </div>
    </div>`;
    const preview = `<dialog class="news-editor-preview-dialog" aria-labelledby="news-editor-preview-title">
      <header class="news-editor-preview-header">
        <h2 id="news-editor-preview-title">${tr('Xem trước bản tin', 'Post preview')}</h2>
        <button type="button" class="btn ghost" data-news-editor-close-preview autofocus>${icon('close','sm')} ${tr('Đóng', 'Close')}</button>
      </header>
      <div data-news-editor-preview-content></div>
    </dialog>`;

    if (mobile) return `<div class="m-page m-has-sticky-footer news-editor-page">
      ${mSubpageHeader({ title:heading, fallback:'news' })}
      <div class="m-sub-body news-editor-mobile-body">${form}</div>
      ${mStickyFooter(actions)}
      ${preview}
    </div>`;

    return `<div class="news-article-page-wrap news-editor-page">
      <header class="news-editor-header">
        <button type="button" class="btn ghost" data-action="back-to-news">${icon('left','sm')} ${tr('Bản tin', 'News')}</button>
        <h1>${esc(heading)}</h1>
      </header>
      <div class="news-editor-panel">${form}</div>
      <footer class="news-editor-footer">${actions}</footer>
      ${preview}
    </div>`;
  }

  function updateNewsEditorStatus(form) {
    const status = form?.closest('.news-editor-page')?.querySelector('[data-news-editor-dirty]');
    if (!status) return;
    const changed = Array.from(form.elements).some(field => {
      if (!field.name || field.type === 'submit' || field.type === 'button') return false;
      if (field.type === 'radio' || field.type === 'checkbox') return field.checked !== field.defaultChecked;
      if (field.tagName === 'SELECT') {
        const initial = Array.from(field.options).find(option => option.defaultSelected) || field.options[0];
        return field.value !== (initial?.value || '');
      }
      // Programmatic changes on hidden inputs also change defaultValue.
      return field.hasAttribute('data-news-editor-image')
        ? field.value !== field.dataset.originalImage
        : field.hasAttribute('data-cc-bcc-input')
          ? field.value !== (field.dataset.originalCcBcc ?? '')
          : field.value !== field.defaultValue;
    });
    const label = changed ? tr('Có thay đổi chưa lưu', 'Unsaved changes') : tr('Chưa có thay đổi', 'No changes yet');
    if (status.textContent !== label) status.textContent = label;
    status.classList.toggle('is-dirty', changed);
  }

  function openNewsEditorPreview(page, dialog) {
    const form = page.querySelector('#compose-news-form');
    const values = new FormData(form);
    const value = key => String(values.get(key) || '').trim();
    const para = key => value(key).split(/\n\s*\n/).filter(Boolean).map(text => `<p>${esc(text)}</p>`).join('');
    const photo = (key, caption, cover = false) => {
      const src = newsImageSource(value(key));
      return src ? `<figure class="news-editor-reading-photo${cover ? ' is-cover' : ''}">
        <img src="${esc(src)}" alt="" onerror="this.onerror=null;this.src='ild.png';">
        ${value(caption) ? `<figcaption class="news-article-caption">${esc(value(caption))}</figcaption>` : ''}
      </figure>` : '';
    };
    const category = form.querySelector('#news-category').selectedOptions[0];
    dialog.querySelector('[data-news-editor-preview-content]').innerHTML = `<article class="news-editor-reading">
      ${category?.value ? `<p class="news-editor-reading-category">${esc(category.textContent)}</p>` : ''}
      <h3 class="news-article-title news-article-headline">${esc(value('title') || tr('Chưa có tiêu đề', 'Untitled post'))}</h3>
      ${photo('image', 'caption', true)}
      ${value('lead') ? `<p class="news-editor-reading-lead">${esc(value('lead'))}</p>` : ''}
      <div class="news-article-content">${para('body1')}</div>
      ${value('pull') ? `<blockquote class="news-article-quote">${esc(value('pull'))}</blockquote>` : ''}
      ${photo('image2', 'caption2')}
      <div class="news-article-content">${para('body2')}</div>
      ${newsDocumentReferenceMarkup(value('docCode'))}
    </article>`;
    dialog.showModal();
  }

  function openComposeNews(id = null) {
    go('news-compose', id);
  }

  function canEditNewsArticle(n, u = currentUser()) {
    if (!n || !newsWriter(u)) return false;
    if (sharedNewsArticle(n.id)) return n.author === u.id && ['pending', 'rejected'].includes(n.status);
    return n.author === u.id || hasRole(u, 'HR_MANAGER', 'GENERAL_DIRECTOR');
  }

  function clearNewsFieldError(field) {
    if (!field?.dataset.newsErrorId) return;
    const id = field.dataset.newsErrorId;
    field.closest('.field')?.querySelector('.news-editor-field-error')?.remove();
    const descriptions = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter(value => value && value !== id);
    if (descriptions.length) field.setAttribute('aria-describedby', descriptions.join(' '));
    else field.removeAttribute('aria-describedby');
    field.removeAttribute('aria-invalid');
    delete field.dataset.newsErrorId;
  }

  function showNewsFieldError(form, id, message) {
    const field = form.querySelector('#' + id);
    const container = field?.closest('.field');
    if (!container) return formError(form, message);
    const disclosure = field.closest('details');
    if (disclosure) disclosure.open = true;
    const issue = document.createElement('p');
    issue.className = 'news-editor-field-error';
    issue.id = id + '-error';
    issue.textContent = message;
    issue.setAttribute('role', 'alert');
    container.append(issue);
    field.dataset.newsErrorId = issue.id;
    field.setAttribute('aria-invalid', 'true');
    const existing = field.getAttribute('aria-describedby');
    field.setAttribute('aria-describedby', existing ? existing + ' ' + issue.id : issue.id);
    field.focus();
  }

  for (const eventName of ['input', 'change']) {
    document.addEventListener(eventName, event => {
      const field = event.target;
      if (!field.matches?.('#compose-news-form :is(input, textarea, select)')) return;
      if (field.hasAttribute('data-news-error-id')) clearNewsFieldError(field);
      updateNewsEditorStatus(field.form || field.closest('form'));
    });
  }

  async function submitNews(form) {
    const u = currentUser();
    if (!newsWriter(u)) return toast(S.common.denied, true);
    const old = form.dataset.id ? (db.news || []).find(n => n.id === form.dataset.id) : null;
    if (form.dataset.id && (!old || !canEditNewsArticle(old, u))) return toast(S.common.denied, true);
    if (form.dataset.sending === 'true') return;
    clearError(form);
    form.querySelectorAll('[data-news-error-id]').forEach(clearNewsFieldError);
    const shared = sharedNewsEnabled() && (!old || sharedNewsArticle(old.id));
    const f = new FormData(form);
    const title = String(f.get('title') || '').trim();
    if (!title) return showNewsFieldError(form, 'news-title', tr('Nhập tiêu đề.', 'Enter a headline.'));
    if (title.length < 6) return showNewsFieldError(form, 'news-title', tr('Tiêu đề cần ít nhất 6 ký tự.', 'Use at least 6 characters.'));
    const lead = String(f.get('lead') || '').trim();
    const body1Text = String(f.get('body1') || '').trim();
    const body2Text = String(f.get('body2') || '').trim();
    const pull = String(f.get('pull') || '').trim();
    const kind = String(f.get('kind') || 'news').trim();
    const categoryChoice = String(f.get('category') || '').trim();
    const categories = getNewsCategories();
    const categoryEntry = categories.find(c => c.id === categoryChoice);
    const oldCategoryId = articleCategoryId(old);
    const keepLegacy = categoryChoice === '__legacy__' && !!old?.category && !categories.some(c => c.id === oldCategoryId);
    if (!keepLegacy && (!categoryEntry || (categoryEntry.archived && categoryEntry.id !== oldCategoryId))) {
      return showNewsFieldError(form, 'news-category', tr('Chọn chuyên mục đang dùng.', 'Choose an active category.'));
    }
    const categoryId = keepLegacy ? old.categoryId || null : categoryEntry.id;
    const category = keepLegacy ? old.category : categoryEntry.name;
    if (!lead) return showNewsFieldError(form, 'news-lead', tr('Nhập tóm tắt.', 'Enter a summary.'));
    if (!body1Text) return showNewsFieldError(form, 'news-body1', tr('Nhập nội dung.', 'Enter the content.'));

    const dept = String(f.get('dept') || 'ALL').trim();
    const docNo = String(f.get('docNo') || '').trim();
    const kicker = String(f.get('kicker') || category.toUpperCase()).trim();
    const tagsStr = String(f.get('tags') || '').trim();
    const imgChoice = f.get('image') || null;
    const image2 = f.get('image2') || null;
    const invalidImage = value => value && !(shared ? isNewsSampleImage(value) : newsImageSource(value));
    const imagePreparing = form.querySelector('[data-news-editor-media][aria-busy="true"]');
    if (imagePreparing) {
      setNewsEditorMediaStatus(imagePreparing, tr('Ảnh đang được xử lý…', 'Image is still preparing…'));
      imagePreparing.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (invalidImage(imgChoice) || invalidImage(image2) || (shared && !imgChoice)) {
      const isCover = invalidImage(imgChoice) || (shared && !imgChoice);
      const message = shared && isCover
        ? tr('Chọn ảnh bìa mẫu.', 'Choose a sample cover.')
        : shared ? tr('Chọn ảnh minh họa mẫu.', 'Choose a sample illustration.')
          : tr('Ảnh không hợp lệ. Chọn lại ảnh.', 'Invalid image. Choose another image.');
      return showNewsFieldError(form, isCover ? 'news-image' : 'news-image2', message);
    }
    const caption = imgChoice ? String(f.get('caption') || '').trim() : '';
    const caption2 = image2 ? String(f.get('caption2') || '').trim() : '';
    const signedBy = String(f.get('signedBy') || '').trim();
    const signedRole = String(f.get('signedRole') || '').trim();
    const docCode = String(f.get('docCode') || '').trim();
    const effective = String(f.get('effective') || ENV.businessDate).trim();
    const expiresInput = String(f.get('expires') || '').trim();
    const expires = expiresInput || '2026-12-31';
    const priority = String(f.get('priority') || 'normal');
    const isUrgent = priority === 'emergency';

    if (expires < effective) {
      return showNewsFieldError(form, 'news-expires', tr('Ngày hết hạn không được trước ngày hiệu lực.', 'Expiry cannot be before the effective date.'));
    }

    const tags = tagsStr ? tagsStr.split(/[\s,]+/).filter(t => t.length > 0).map(t => t.startsWith('#') ? t : '#' + t) : [];
    const body1 = body1Text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
    const body2 = body2Text ? body2Text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean) : [];
    const combinedBody = [...body1, ...body2];

    const nextNum = Math.max(0, ...(db.news || []).map(x => Number(/^N(\d{1,8})$/.exec(String(x.id))?.[1]) || 0)) + 1;
    const targetId = old ? old.id : ('N' + nextNum);
    const ccBccEnabled = isNewsCcBccEnabled();
    const pickedCcBcc = (ccBccEnabled && typeof window.readCcBccFromForm === 'function')
      ? window.readCcBccFromForm(form, { excludeIds: [u.id] })
      : { cc: [], bcc: [] };

    const fields = {
      id: targetId,
      no: old?.no || String(nextNum).padStart(2, '0'),
      title,
      summary: lead,
      excerpt: lead,
      lead,
      body1,
      body2,
      body: combinedBody,
      pull,
      kind,
      category,
      categoryId,
      dept,
      audience: dept,
      docNo: docNo || null,
      kicker: kicker || category,
      tags,
      image: imgChoice,
      caption,
      image2,
      caption2,
      signedBy: signedBy || (isUrgent ? 'Ban Giám đốc iLD Coffee' : null),
      signedRole: signedRole || (isUrgent ? 'Ban Giám đốc' : null),
      docCode: docCode || null,
      effective,
      expires,
      emergency: isUrgent,
      urgent: isUrgent,
      status: 'pending',
      published: old?.published || ENV.businessDate,
      author: old?.author || u.id,
      approver: null,
      approvedAt: null,
      rejectReason: null,
      rejectedAt: null,
      rejectedBy: null,
      readBy: old?.readBy || [],
      reactionsMap: old?.reactionsMap || { heart: [], wow: [], smile: [], sad: [], coffee: [], clap: [] },
      reactions: old?.reactions || [[], [], [], []],
      cc: pickedCcBcc.cc,
      bcc: pickedCcBcc.bcc,
      ccBccId: old?.ccBccId || null
    };

    const send = beginSendFeedback(form);
    if (!send) return;
    if (shared) {
      form.dataset.sending = 'true';
      try {
        const result = await runSharedNewsAction('submit', {
          ...(old ? { articleId: old.id, expectedRevision: Number(form.dataset.revision) } : {}),
          article: fields
        });
        if (result?.id && ccBccEnabled && (pickedCcBcc.cc.length || pickedCcBcc.bcc.length) && typeof window.submitCcBccItem === 'function') {
          await window.submitCcBccItem('news', {
            title,
            message: lead || body1Text.slice(0, 400),
            visibility: 'public',
            cc: pickedCcBcc.cc,
            bcc: pickedCcBcc.bcc
          });
        }
        if (result?.id && await send.success()) {
          toast(tr('Đã gửi duyệt.', 'Submitted for approval.'));
          go('news-article', result.id);
        }
      } finally {
        delete form.dataset.sending;
        send.release();
      }
      return;
    }

    const previousNews = db.news;
    const previousNotifications = db.notifications;
    db.news = old ? (previousNews || []).map(article => article.id === old.id ? { ...article, ...fields } : article)
      : [fields, ...(previousNews || [])];
    db.notifications = [...(previousNotifications || [])];
    (db.people || []).filter(p => canApproveNews(fields, p)).forEach(p => {
      notify(p.id, tr(`Bản tin mới chờ phê duyệt: "${title}"`, `New post pending approval: "${title}"`), 'news-article', targetId, 'news', isUrgent);
    });

    if (!persist() && !state.kiosk) {
      db.news = previousNews;
      db.notifications = previousNotifications;
      send.release();
      return formError(form, tr('Không lưu được bản tin trên trình duyệt.', 'Could not save this post in the browser.'));
    }

    let finalTargetId = targetId;
    if (ccBccEnabled && typeof window.submitCcBccItem === 'function') {
      const srvNewsCc = await window.submitCcBccItem('news', {
        title,
        message: lead || body1Text.slice(0, 400),
        visibility: 'public',
        cc: pickedCcBcc.cc,
        bcc: pickedCcBcc.bcc
      });
      if (srvNewsCc?.id) {
        const savedArticle = (db.news || []).find(item => item.id === targetId);
        if (savedArticle) {
          savedArticle.ccBccId = srvNewsCc.id;
          if (!old) {
            savedArticle.id = srvNewsCc.id;
            finalTargetId = srvNewsCc.id;
            (db.notifications || []).forEach(nt => {
              if (nt && nt.ref === targetId && nt.route === 'news-article') nt.ref = srvNewsCc.id;
            });
          }
          persist();
        }
      }
    }

    if (await send.success()) {
      toast(tr('Đã gửi duyệt.', 'Submitted for approval.'));
      go('news-article', finalTargetId);
    }
    send.release();
  }
