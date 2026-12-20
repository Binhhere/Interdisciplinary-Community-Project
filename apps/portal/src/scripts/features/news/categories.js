  const NEWS_CATEGORY_SEED = [
    ['news-life', 'Cuộc sống iLD', 'Life at iLD'],
    ['news-hr', 'Chính sách nhân sự', 'HR policies'],
    ['news-production', 'Thông báo Sản xuất', 'Production notices'],
    ['news-safety', 'Thông báo an toàn', 'Safety notices', 'THÔNG BÁO AN TOÀN (HSE)'],
    ['news-quality', 'Tiêu chuẩn chất lượng', 'Quality standards', 'TIÊU CHUẨN CHẤT LƯỢNG (QA/QC)'],
    ['news-environment', 'Môi trường & EHS', 'Environment & EHS'],
    ['news-culture', 'Văn hóa doanh nghiệp', 'Company culture'],
    ['news-company', 'Tin công ty', 'Company news'],
    ['news-technical', 'Quy định kỹ thuật', 'Technical rules'],
    ['news-hse-rules', 'Quy định HSE', 'HSE rules', 'QUY ĐỊNH HSE (HẾT HẠN)']
  ];
  const newsCategoryKey = name => String(name || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');
  const newsCategorySeeds = () => NEWS_CATEGORY_SEED.map(([id, name]) => ({ id, name, archived: false }));
  const canManageNewsCategories = (u = currentUser()) => hasRole(u, 'HR_MANAGER');
  const sharedNewsEnabled = () => typeof NewsDemoSync !== 'undefined' && NewsDemoSync.active();
  const sharedNewsArticle = id => typeof NewsDemoSync !== 'undefined' && NewsDemoSync.isShared(id);
  const getNewsCategories = () => sharedNewsEnabled()
    ? (NewsDemoSync.categories() || newsCategorySeeds()) : (db.newsCategories || newsCategorySeeds());

  function articleCategoryId(article) {
    if (!article) return '';
    if (article.categoryId) return article.categoryId;
    const key = newsCategoryKey(article.category);
    if (!key) return '';
    const seed = NEWS_CATEGORY_SEED.find(([, name, , ...aliases]) => [name, ...aliases].some(label => newsCategoryKey(label) === key));
    return seed ? seed[0] : 'legacy:' + key;
  }

  function newsCategoryName(category) {
    const stock = NEWS_CATEGORY_SEED.find(([id, name]) => id === category.id && name === category.name);
    return stock ? tr(category.name, stock[2]) : category.name;
  }

  function articleCategoryName(article, categories = getNewsCategories()) {
    const category = categories.find(c => c.id === articleCategoryId(article));
    return category ? newsCategoryName(category) : tx(article?.category || '');
  }

  // The browser uses this in enhanced pickers and ignores it in the native fallback.
  function newsPickerDisplay() { return '<button type="button"><selectedcontent></selectedcontent></button>'; }

  function renderNewsCategoryFilter(categories, articles) {
    const current = state.newsCategoryFilter || '';
    const byId = new Map(categories.filter(c => !c.archived || c.id === current || articles.some(n => articleCategoryId(n) === c.id))
      .map(c => [c.id, newsCategoryName(c) + (c.archived ? ' · ' + tr('Đã lưu trữ', 'Archived') : '')]));
    articles.forEach(n => {
      const id = articleCategoryId(n);
      if (id && n.category && !byId.has(id)) byId.set(id, tx(n.category));
    });
    return `<select id="news-category-filter" class="news-category-filter news-picker" aria-label="${esc(tr('Chuyên mục', 'Category'))}">${newsPickerDisplay()}
      <option value="">${tr('Mọi chuyên mục', 'All categories')}</option>
      ${[...byId].map(([id, name]) => `<option value="${esc(id)}"${id === current ? ' selected' : ''}>${esc(name)}</option>`).join('')}
    </select>`;
  }

  function setNewsCategoryFilter(id) {
    state.newsCategoryFilter = String(id || '');
    renderPage(true);
    document.getElementById('news-category-filter')?.focus({ preventScroll: true });
  }

  function toggleNewsCategories() {
    if (!canManageNewsCategories()) return;
    state.newsCategoriesOpen = !state.newsCategoriesOpen;
    state.newsCategoryEditId = '';
    renderPage(true);
    if (state.newsCategoriesOpen) document.getElementById('news-categories-title')?.focus();
    else document.querySelector('.news-manage-categories')?.focus({ preventScroll: true });
  }

  function setNewsCategoryEdit(id) {
    if (!canManageNewsCategories() || !state.newsCategoriesOpen) return;
    state.newsCategoryEditId = state.newsCategoryEditId === id ? '' : id;
    renderPage(true);
    if (state.newsCategoryEditId) {
      const input = document.getElementById('news-category-name-' + id);
      input?.focus();
      input?.select();
    } else document.getElementById('news-category-edit-' + id)?.focus({ preventScroll: true });
  }

  function renderNewsCategoriesManager(categories) {
    const nameLabel = tr('Tên chuyên mục', 'Category name');
    const renderRow = c => `<li>
      ${state.newsCategoryEditId === c.id ? `
        <form class="news-category-inline-edit" id="news-category-form-${esc(c.id)}" data-news-category-form data-id="${esc(c.id)}">
          <label for="news-category-name-${esc(c.id)}" class="sr-only">${esc(nameLabel)}</label>
          <input id="news-category-name-${esc(c.id)}" name="name" value="${esc(c.name)}" maxlength="60" required>
          <button type="submit" class="btn primary">${tr('Lưu', 'Save')}</button>
          <button type="button" class="btn ghost" data-action="edit-news-category" data-id="${esc(c.id)}">${tr('Hủy', 'Cancel')}</button>
        </form>` : `
        <div class="news-category-display">
          ${c.archived ? `<span class="news-category-item-name">${esc(newsCategoryName(c))}</span>` : `
            <button type="button" class="btn ghost news-category-item-name" id="news-category-edit-${esc(c.id)}" data-action="edit-news-category" data-id="${esc(c.id)}" aria-label="${esc(tr('Đổi tên', 'Rename') + ': ' + newsCategoryName(c))}">
              <span>${esc(newsCategoryName(c))}</span> ${icon('compose','xs')}
            </button>`}
          <button type="button" class="btn ghost" data-action="${c.archived ? 'restore-news-category' : 'archive-news-category'}" data-id="${esc(c.id)}">
            ${c.archived ? tr('Khôi phục', 'Restore') : tr('Lưu trữ', 'Archive')}
          </button>
        </div>`}
    </li>`;
    const active = categories.filter(c => !c.archived);
    const archived = categories.filter(c => c.archived);
    return `<div class="news-page-container">
      <section class="panel news-category-manager news-category-compact" aria-labelledby="news-categories-title">
        <header class="news-category-header">
          <button type="button" class="btn ghost" data-action="toggle-news-categories">${icon('left','sm')} ${tr('Về Bản tin', 'Back to News')}</button>
          <h2 id="news-categories-title" tabindex="-1">${tr('Quản lý chuyên mục', 'Manage categories')}</h2>
        </header>
        <form class="news-category-inline-edit" id="news-category-form" data-news-category-form>
          <label for="news-category-name" class="sr-only">${esc(nameLabel)}</label>
          <input id="news-category-name" name="name" maxlength="60" required placeholder="${esc(tr('Tên chuyên mục mới', 'New category name'))}">
          <button type="submit" class="btn primary">${icon('plus','sm')} ${tr('Thêm', 'Add')}</button>
        </form>
        ${active.length ? `<ul class="news-category-list">${active.map(renderRow).join('')}</ul>` : `<p class="muted">${tr('Chưa có chuyên mục.', 'No active categories.')}</p>`}
        ${archived.length ? `<details class="news-category-archive">
          <summary>${tr('Đã lưu trữ', 'Archived')} <span class="badge neutral">${archived.length}</span></summary>
          <ul class="news-category-list">${archived.map(renderRow).join('')}</ul>
        </details>` : ''}
      </section>
    </div>`;
  }

  async function runSharedNewsAction(action, data) {
    try {
      return await NewsDemoSync.action(action, data);
    } catch (error) {
      if (error?.code === 'stale_article') {
        toast(tr('Bản tin đã thay đổi ở phiên khác. Hãy mở lại trước khi tiếp tục.', 'The article changed in another session. Reopen it before continuing.'), true);
        return null;
      }
      toast(tr('Không lưu được lên bản demo dùng chung. Vui lòng thử lại.', 'Could not save to the shared demo. Please retry.'), true);
      return null;
    }
  }

  function writeLocalNewsCategories(categories) {
    const prior = db.newsCategories;
    db.newsCategories = categories;
    if (persist()) return true;
    if (prior) db.newsCategories = prior;
    else delete db.newsCategories;
    return false;
  }

  async function submitNewsCategory(form) {
    if (!canManageNewsCategories()) return toast(S.common.denied, true);
    const id = form.dataset.id || '';
    const name = String(new FormData(form).get('name') || '').normalize('NFC').trim().replace(/\s+/g, ' ');
    if (!name || [...name].length > 60) return toast(tr('Tên chuyên mục phải dài từ 1 đến 60 ký tự.', 'Use a category name of 1–60 characters.'), true);
    const categories = getNewsCategories();
    if (id && !categories.some(c => c.id === id)) return toast(S.common.notFound, true);
    if (categories.some(c => c.id !== id && newsCategoryKey(c.name) === newsCategoryKey(name))) {
      return toast(tr('Tên chuyên mục này đã tồn tại.', 'A category with this name already exists.'), true);
    }
    if (sharedNewsEnabled()) {
      if (!await runSharedNewsAction(id ? 'category-rename' : 'category-create', id ? { id, name } : { name })) return;
    } else if (!writeLocalNewsCategories(id
      ? categories.map(c => c.id === id ? { ...c, name } : c)
      : [...categories, { id: uid('news-cat-'), name, archived: false }])) return;
    state.newsCategoryEditId = '';
    toast(id ? tr('Đã lưu tên chuyên mục.', 'Category name saved.') : tr('Đã thêm chuyên mục.', 'Category added.'));
    renderPage(true);
    document.getElementById(id ? 'news-category-edit-' + id : 'news-category-name')?.focus({ preventScroll: true });
  }

  async function setNewsCategoryArchived(id, archived) {
    if (!canManageNewsCategories()) return toast(S.common.denied, true);
    const category = getNewsCategories().find(c => c.id === id);
    if (!category || category.archived === archived) return;
    if (archived) {
      const accepted = await confirmDialog({
        title: tr('Lưu trữ chuyên mục?', 'Archive category?'),
        message: tr('Bản tin cũ vẫn đọc được. Người soạn không thể chọn chuyên mục này cho bản tin mới.', 'Existing posts remain readable. Writers cannot select this category for new posts.'),
        confirmText: tr('Lưu trữ', 'Archive')
      });
      if (!accepted || !canManageNewsCategories()) return;
    }
    if (sharedNewsEnabled()) {
      if (!await runSharedNewsAction(archived ? 'category-archive' : 'category-restore', { id })) return;
    } else if (!writeLocalNewsCategories(getNewsCategories().map(c => c.id === id ? { ...c, archived } : c))) return;
    toast(archived ? tr('Đã lưu trữ chuyên mục.', 'Category archived.') : tr('Đã khôi phục chuyên mục.', 'Category restored.'));
    renderPage(true);
  }

  function archiveNewsCategory(id) { return setNewsCategoryArchived(id, true); }
  function restoreNewsCategory(id) { return setNewsCategoryArchived(id, false); }

