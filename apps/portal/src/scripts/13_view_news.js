// === INTERNAL NEWS & ANNOUNCEMENTS MODULE ===
function newsListForTab(tab, user = currentUser()) {
    const today = ENV.businessDate;
    return visibleNews(user).filter(n => {
      if (tab === 'pending') return n.status === 'pending' || n.status === 'rejected';
      if (n.status !== 'published' || (n.effective && n.effective > today)) return false;
      const expired = !!n.expires && n.expires < today;
      return tab === 'archive' ? expired : !expired;
    });
  }
  function warningStripe() {const id=uid('stripe');return `<svg class="warning-stripe" aria-hidden="true"><defs><pattern id="${id}" width="16" height="8" patternUnits="userSpaceOnUse"><path d="M-4 8 4 0m4 8 8-8m0 8 8-8" stroke="currentColor" stroke-width="3"/></pattern></defs><rect width="100%" height="100%" fill="url(#${id})"/></svg>`;}
      function getArticleKind(n) {
    if (n.kind) return n.kind;
    const cat = (n.category || '').toUpperCase();
    const kicker = (n.kicker || '').toUpperCase();
    const title = (n.title || '').toUpperCase();
    if (cat.includes('QUY ĐỊNH') || cat.includes('CHÍNH SÁCH') || cat.includes('TIÊU CHUẨN') || cat.includes('QUY CHẾ') || title.includes('LOTO') || title.includes('BẢO HIỂM')) {
      return 'rule';
    }
    if (cat.includes('CHỈ THỊ') || cat.includes('HÀNH ĐỘNG') || title.includes('DIỄN TẬP') || title.includes('KẾ HOẠCH') || title.includes('BẢO TRÌ') || n.emergency || n.urgent) {
      return 'action';
    }
    return 'news';
  }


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

  function renderNewsEmptyState(view, filtered) {
    const title = filtered ? tr('Không tìm thấy bản tin phù hợp', 'No matching posts found')
      : view === 'pending' ? tr('Không có bản tin nào đang chờ duyệt', 'No posts pending approval')
      : view === 'archive' ? tr('Chưa có bản tin lưu trữ', 'No archived posts yet')
      : tr('Chưa có bản tin trong mục này', 'No posts in this section');
    return `
      <section class="news-empty-state">
        <div class="news-empty-state-icon" aria-hidden="true">${icon(filtered ? 'search' : 'news', 'lg')}</div>
        <div role="status">
          <h3>${esc(title)}</h3>
          ${filtered ? `<p>${esc(tr('Xóa bộ lọc để xem lại bản tin trong mục này.', 'Clear filters to see posts in this section again.'))}</p>` : ''}
        </div>
        ${filtered ? `<button type="button" class="btn ghost" data-action="clear-news-filters">${esc(tr('Xóa bộ lọc', 'Clear filters'))}</button>` : ''}
      </section>
    `;
  }

  function renderNews() {
    const u = currentUser();
    const canCompose = newsWriter(u);
    const canReviewQueue = canCompose || newsApprover(u) || hasRole(u, 'DEPT_MANAGER');
    const view = canReviewQueue && state.newsView === 'pending'
      ? 'pending' : state.newsView === 'archive' ? 'archive' : 'active';
    const filterDept = state.newsDept || 'ALL'; // 'ALL', 'PRODUCTION', 'HSE', 'HR'
    const filterKind = state.newsKind || 'ALL'; // 'ALL', 'news', 'action', 'rule'
    const categories = getNewsCategories();
    const visibleArticles = visibleNews(u);
    const filterCategory = state.newsCategoryFilter || '';
    const categoryFilter = renderNewsCategoryFilter(categories, visibleArticles);
    const matchesCategory = n => !filterCategory || articleCategoryId(n) === filterCategory;
    if (canManageNewsCategories(u) && state.newsCategoriesOpen) return renderNewsCategoriesManager(categories);
    const managerLabel = esc(tr('Quản lý chuyên mục', 'Manage categories'));
    const managerButton = (compact = false) => canManageNewsCategories(u) ? `<button type="button" class="${compact ? 'm-icon-btn' : 'btn ghost'} news-manage-categories" data-action="toggle-news-categories"${compact ? ` aria-label="${managerLabel}" title="${managerLabel}"` : ''}>${icon('settings','sm')}${compact ? '' : ' ' + managerLabel}</button>` : '';

    const pendingItems = canReviewQueue ? newsListForTab('pending', u) : [];
    const pendingApproveCount = pendingItems.filter(n => canApproveNews(n, u)).length;
    const newsQ = normalize(state.newsSearch || '');
    const matchesSearch = n => {
      if (!newsQ) return true;
      const body = Array.isArray(n.body) ? n.body : n.body ? [n.body] : [];
      return normalize([n.title, tx(n.title), ...body.flatMap(p => [p, tx(p)]), n.category || '', articleCategoryName(n, categories)].join(' ')).includes(newsQ);
    };
    const activeList = newsListForTab('active', u);
    const sharedFiltersActive = Boolean(newsQ || filterCategory);
    const kindFilterActive = filterKind !== 'ALL';

    if (typeof isMobileShell === 'function' && isMobileShell()) {
      const archiveList = newsListForTab('archive', u);
      const emgItem = view === 'active' && filterKind === 'ALL' && !filterCategory && !newsQ
        ? activeList.find(n => n.emergency || n.urgent) : null;
      let mobileList = view === 'pending' ? pendingItems : view === 'archive' ? archiveList : activeList;
      const unfilteredCount = mobileList.length;
      if (view === 'active' && kindFilterActive) {
        mobileList = mobileList.filter(n => getArticleKind(n) === filterKind);
      }
      mobileList = mobileList.filter(n => n.id !== emgItem?.id && matchesCategory(n) && matchesSearch(n));

      const activeTabKey = view === 'pending' ? 'v_pending' : (view === 'archive' ? 'v_archive' : (filterKind === 'ALL' ? 'k_ALL' : 'k_' + filterKind));
      const chips = [
        { key: 'k_ALL', label: S.common.all, count: activeList.length },
        { key: 'k_news', label: tr('Tin tức', 'News') },
        { key: 'k_action', label: tr('Chỉ thị', 'Directives') },
        { key: 'k_rule', label: tr('Quy chế', 'Policies') },
        { key: 'v_archive', label: tr('Lưu trữ', 'Archive'), count: archiveList.length },
        ...(canReviewQueue ? [{ key: 'v_pending', label: tr('Chờ duyệt', 'Pending'), count: pendingItems.length, tone: pendingApproveCount > 0 ? 'danger' : '' }] : [])
      ];
      const topActions = canCompose
        ? `<button type="button" class="m-icon-btn" data-action="compose-news" aria-label="${esc(tr('Soạn bản tin', 'Compose news'))}">${icon('plus', 'sm')}</button>`
        : '';

      return `
        <div class="m-page">
          ${mTopbar({ title: tr('Bản tin', 'News'), actionsHtml: managerButton(true) + topActions })}
          ${emgItem && view === 'active' ? `
            <button type="button" class="m-emg-strip" data-action="open-news" data-id="${esc(emgItem.id)}">
              <span class="badge st-red nowrap">${tr('KHẨN', 'URGENT')}</span>
              <span class="m-emg-title">${esc(tx(emgItem.title))}</span>
            </button>
          ` : ''}
          <div class="m-chip-strip" role="tablist">
            ${chips.map(ch => {
              const active = ch.key === activeTabKey;
              const isViewChip = ch.key.startsWith('v_');
              const attr = isViewChip
                ? `data-action="set-news-view" data-view="${ch.key.slice(2)}"`
                : `data-action="m-news-kind" data-kind="${ch.key.slice(2)}"`;
              return `
                <button type="button" class="m-chip ${active ? 'is-active' : ''} ${ch.tone ? 'is-' + ch.tone : ''}" ${attr} aria-pressed="${active}">
                  <span>${esc(ch.label)}</span>
                  ${ch.count !== undefined ? `<span class="m-chip-count num">${ch.count}</span>` : ''}
                </button>
              `;
            }).join('')}
          </div>
          <div class="m-pad" style="background:var(--surface);border-bottom:1px solid var(--line)">
            <div class="m-search-box" style="margin-bottom:0">
              <span class="m-search-ico">${icon('search', 'sm')}</span>
              <input id="news-search" type="search" inputmode="search" placeholder="${esc(S.news.searchPlaceholder)}" value="${esc(state.newsSearch || '')}" aria-label="${esc(tr('Tìm bản tin', 'Search news'))}">
              ${state.newsSearch ? `<button type="button" class="m-icon-btn" data-action="clear-news-search" aria-label="${esc(tr('Xóa tìm kiếm', 'Clear search'))}">${icon('close', 'xs')}</button>` : ''}
            </div>
            <div class="news-category-filter-mobile">${categoryFilter}</div>
          </div>
          <div class="m-pad stack gap12">
            ${mobileList.length ? mobileList.map(n => storyHTML(n, categories)).join('')
              : renderNewsEmptyState(view, unfilteredCount > 0 && (sharedFiltersActive || (view === 'active' && kindFilterActive)))}
          </div>
        </div>
      `;
    }

    let allNews = [];
    if (view === 'pending' && canReviewQueue) {
      allNews = pendingItems.slice();
    } else if (view === 'archive') {
      allNews = newsListForTab('archive', u);
    } else {
      allNews = activeList.slice();
    }

    const unfilteredCount = allNews.length;
    const departmentFilterActive = filterDept !== 'ALL';
    if (departmentFilterActive) {
      allNews = allNews.filter(n => n.dept === filterDept || n.audience === filterDept || n.dept === 'ALL');
    }

    if (filterKind !== 'ALL') {
      allNews = allNews.filter(n => (n.kind || getArticleKind(n)) === filterKind);
    }
    allNews = allNews.filter(n => matchesCategory(n) && matchesSearch(n));

    const urgent = view === 'active' && filterKind === 'ALL' && filterDept === 'ALL' && !filterCategory && !newsQ
      ? activeList.find(n => n.emergency || n.urgent) : null;
    const desktopViews = [
      { key: 'active', label: tr('Hiện hành', 'Current'), icon: 'news' },
      ...(canReviewQueue ? [{ key: 'pending', label: tr('Chờ duyệt', 'Pending'), icon: 'shield', count: pendingItems.length }] : []),
      { key: 'archive', label: tr('Lưu trữ', 'Archive'), icon: 'clock' }
    ];

    const kindPills = [
      { key: 'ALL', label: tr('Mọi loại bài', 'All post types'), icon: '' },
      { key: 'news', label: tr('Tin tức & Sự kiện', 'News & Events'), icon: '📰' },
      { key: 'action', label: tr('Chỉ thị & Hành động', 'Directives & Actions'), icon: '⚡' },
      { key: 'rule', label: tr('Quy chế & Chính sách', 'Rules & Policies'), icon: '📋' }
    ];

    return `
      <div class="news-page-container">
        <div class="news-top-actions">
          <div class="news-view-tabs" role="group" aria-label="${esc(tr('Chế độ xem bản tin', 'News views'))}">
            ${desktopViews.map(v => `
              <button type="button" class="news-view-tab${view === v.key ? ' is-active' : ''}" data-action="set-news-view" data-view="${v.key}" aria-pressed="${view === v.key}">
                ${icon(v.icon, 'sm')}<span>${esc(v.label)}</span>
                ${v.count !== undefined ? `<span class="badge ${pendingApproveCount > 0 ? 'st-amber' : 'neutral'} num">${v.count}</span>` : ''}
              </button>
            `).join('')}
          </div>
          <div class="news-author-actions">
            ${managerButton()}
            ${canCompose ? `<button type="button" class="btn primary news-compose-action" data-action="compose-news">${icon('plus','sm')} ${tr('Soạn bản tin', 'Compose News')}</button>` : ''}
          </div>
        </div>

        <div class="news-list-filters">
          <div class="category-pills-row">
            ${kindPills.map(p => `
              <button type="button" class="category-pill-btn ${filterKind === p.key ? 'active' : ''}" data-action="news-filter-kind" data-kind="${p.key}">
                ${p.icon ? `<span>${p.icon}</span>` : ''}
                <span>${p.label}</span>
              </button>
            `).join('')}
          </div>
          <div class="news-filter-tools">
            ${categoryFilter}
            <div class="news-search-wrap">
              <span class="search-icon-prefix">${icon('search', 'sm')}</span>
              <input id="news-search" type="search" placeholder="${esc(S.news.searchPlaceholder)}" value="${esc(state.newsSearch || '')}" aria-label="${esc(tr('Tìm bản tin', 'Search news'))}">
              ${state.newsSearch ? `<button type="button" class="icon-btn sm" data-action="clear-news-search" aria-label="${esc(tr('Xóa tìm kiếm', 'Clear search'))}">${icon('close', 'xs')}</button>` : ''}
            </div>
          </div>
        </div>

        ${urgent ? `
          <section class="emergency safety-stripe mb20" aria-label="${esc(tr('Thông báo khẩn từ Ban Giám đốc', 'Urgent Notice from Executive Board'))}">
            <span class="news-emergency-icon" aria-hidden="true">${icon('shield','lg')}</span>
            <div style="flex:1">
              <strong>${tr('THÔNG BÁO TỪ BAN GIÁM ĐỐC', 'EXECUTIVE NOTICE')} · ${esc(tx(urgent.title))}</strong>
              <p>${esc(tx(urgent.excerpt || urgent.summary || ''))}</p>
            </div>
            <button type="button" class="text-link" data-action="open-news" data-id="${urgent.id}">
              ${tr('Xem thông báo', 'View notice')} ${icon('arrow','sm')}
            </button>
          </section>
        ` : ''}

        ${allNews.length ? `
          <div class="news-page-grid">
            ${allNews.map(n => storyHTML(n, categories)).join('')}
          </div>
        ` : renderNewsEmptyState(view, unfilteredCount > 0 && (sharedFiltersActive || kindFilterActive || departmentFilterActive))}
      </div>
    `;
  }

  function storyHTML(n, categories = getNewsCategories()) {
    const u = currentUser();
    const isRead = n.readBy && n.readBy.includes(u?.id);
    const expired = n.expires && n.expires < ENV.businessDate;
    const isPending = n.status === 'pending';
    const isRejected = n.status === 'rejected';
    const canYouApprove = isPending && canApproveNews(n, u);
    const explicitCover = newsImageSource(n.image);
    // Keep the familiar local building illustration in the approval queue.
    const pendingCover = isPending ? 'ild.png' : '';
    const imgUrl = explicitCover || pendingCover;
    const kind = getArticleKind(n);
    const cover = kind === 'rule' ? ['rule', 'file', tr('Quy chế', 'Policy')]
      : kind === 'action' ? ['action', 'shield', tr('Chỉ thị', 'Directive')]
      : ['news', 'news', tr('Bản tin', 'News')];
    const deptLabel = n.dept === 'HR' ? tr('Nhân sự', 'HR') : (n.dept === 'HSE' ? tr('An toàn', 'HSE') : (n.dept === 'PRODUCTION' ? tr('Sản xuất', 'Production') : 'iLD Coffee'));
    const articleDate = n.published || n.submittedAt || n.effective;
    const pubDate = articleDate ? shortDate(articleDate) : '—';
    const dispTitle = tx(n.title);
    const categoryName = articleCategoryName(n, categories);

    return `
      <article class="story ${expired ? 'expired' : ''}" data-action="open-news" data-id="${n.id}" tabindex="0" role="button" aria-label="${esc(dispTitle)}">
        <div class="story-cover" data-cover-kind="${cover[0]}" aria-hidden="true">
          <div class="story-cover-type"><span>${icon(cover[1], 'lg')}</span><small>${esc(cover[2])}</small></div>
          ${imgUrl ? `<img class="story-image" src="${esc(imgUrl)}" alt="" loading="lazy"${explicitCover && pendingCover ? ` data-fallback="${pendingCover}"` : ''} onerror="const fallback=this.dataset.fallback;if(fallback){delete this.dataset.fallback;this.src=fallback;}else{this.hidden=true;}">` : ''}
        </div>
        <div class="story-body">
          ${isPending ? `<span class="badge st-amber mb8">${icon('clock','xs')} ${canYouApprove ? tr('CHỜ BẠN PHÊ DUYỆT', 'AWAITING YOUR APPROVAL') : tr('CHỜ PHÊ DUYỆT', 'PENDING APPROVAL')}</span>` : ''}
          ${isRejected ? `<span class="badge st-red mb8">${icon('alert','xs')} ${tr('CẦN CHỈNH SỬA', 'NEEDS REVISION')}</span>` : ''}
          ${expired ? `<span class="story-expired-badge mb8">${icon('clock','sm')} ${tr('ĐÃ HẾT HẠN', 'EXPIRED')}</span>` : ''}
          <h3>${esc(dispTitle)}</h3>
          <p class="story-description">${esc(tx(n.excerpt || n.summary || ''))}</p>
          ${categoryName ? `<div class="news-story-category">${esc(categoryName)}</div>` : ''}
          <div class="story-foot">
            <span>${pubDate} · ${deptLabel}</span>
            <span class="story-read-status ${isRead ? 'read' : 'unread'}">
              ${icon(isRead ? 'check' : 'clock', 'sm')}
              ${isPending ? tr('Bản thảo', 'Draft') : isRejected ? tr('Bị trả lại', 'Returned') : (isRead ? tr('Đã đọc', 'Read') : tr('Chưa đọc', 'Unread'))}
            </span>
          </div>
        </div>
      </article>
    `;
  }

  function openNewsArticle(id) {
    go('news-article', id);
  }

  function sharedArticleLoading(id) {
    if (!sharedNewsEnabled() || !sharedNewsArticle(id) || NewsDemoSync.categories() !== null) return '';
    if (NewsDemoSync.phase?.() === 'unavailable') {
      return `<p class="notice warning" role="status">${tr('Không kết nối được bản tin demo dùng chung.', 'Could not connect to the shared news demo.')}</p>`;
    }
    void NewsDemoSync.refresh();
    return `<p class="notice" role="status">${tr('Đang tải bản tin dùng chung…', 'Loading shared news…')}</p>`;
  }


  const NEWS_IMAGE_MAX_CHARS = 350 * 1024;

  function isNewsLocalImage(value) {
    return typeof value === 'string' && value.length <= NEWS_IMAGE_MAX_CHARS &&
      /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
  }

  function isNewsSampleImage(value) {
    return typeof value === 'string' && Object.prototype.hasOwnProperty.call(photos, value);
  }

  function newsImageSource(value) {
    if (isNewsLocalImage(value)) return value;
    return isNewsSampleImage(value) ? photos[value] : '';
  }

  function toggleNewsReactionPicker(trigger) {
    const picker = trigger.closest('.news-reaction-trigger-wrap')?.querySelector('.reaction-picker-capsule');
    if (!picker) return;
    picker.hidden = !picker.hidden;
    trigger.setAttribute('aria-expanded', String(!picker.hidden));
  }

  function dismissNewsReactionPicker(target = null, restoreFocus = false) {
    if (state.route !== 'news-article') return false;
    const picker = $('#page .reaction-picker-capsule:not([hidden])');
    const wrap = picker?.closest('.news-reaction-trigger-wrap');
    if (!wrap || (target && wrap.contains(target))) return false;
    const trigger = wrap.querySelector('[data-action="toggle-reaction-picker"]');
    picker.hidden = true;
    trigger?.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger?.focus({ preventScroll: true });
    return true;
  }

  function toggleArticleReaction(id, key, control) {
    const n = (db.news || []).find(item => item.id === id);
    const u = currentUser();
    if (!n || n.status !== 'published' || !canReadNews(n, u) || sharedNewsArticle(id) ||
        !['heart', 'wow', 'smile', 'sad', 'coffee', 'clap'].includes(key)) return;

    if (!n.reactionsMap) n.reactionsMap = {};
    const previous = n.reactionsMap[key] || [];
    n.reactionsMap[key] = previous.includes(u.id)
      ? previous.filter(userId => userId !== u.id) : [...previous, u.id];

    const fromPicker = control?.matches('.emoji-pick-btn');
    const fromQuick = control?.matches('.news-reaction-shortcut');
    dismissNewsReactionPicker();
    persist();
    renderPage(true);

    const select = action => $$(`#page [data-action="${action}"]`).find(button => button.dataset.id === id &&
      (action !== 'pick-reaction' || (button.dataset.key === key &&
        button.matches(fromQuick ? '.news-reaction-shortcut' : '.reaction-count-chip'))));
    const chosen = select('pick-reaction');
    const focusTarget = fromPicker ? select('toggle-reaction-picker') : chosen;
    focusTarget?.focus({ preventScroll: true });

    const icon = chosen?.querySelector('.rc-emoji');
    if (icon?.animate && !isReducedMotion() && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      icon.animate([
        { transform: 'scale(1)' },
        { transform: 'scale(1.18)', offset: 0.48 },
        { transform: 'scale(1)' }
      ], { duration: 180, easing: 'ease-out' });
    }
  }

  async function toggleReadNews(id) {
    const n = (db.news || []).find(item => item.id === id);
    const u = currentUser();
    if (!n || n.status !== 'published' || !canReadNews(n, u)) return;
    if (sharedNewsEnabled() && sharedNewsArticle(id)) {
      if ((n.readBy || []).includes(u.id)) return;
      if (await runSharedNewsAction('ack', { id })) renderPage(true);
      return;
    }
    if (!n.readBy) n.readBy = [];
    const idx = n.readBy.indexOf(u.id);
    if (idx !== -1) {
      n.readBy.splice(idx, 1);
      toast(tr('Đã hủy trạng thái xác nhận đọc.', 'Read receipt cleared.'));
    } else {
      n.readBy.push(u.id);
      toast(tr('Đã xác nhận đọc bản tin.', 'Marked as read.'));
    }
    persist();
    renderPage(true);
  }

  async function approveNews(id, revision) {
    const u = currentUser();
    const n = (db.news || []).find(item => item.id === id);
    if (!n) return toast(S.common.notFound, true);
    if (!canApproveNews(n, u)) {
      return toast(n.author === u?.id ? tr('Tác giả không được tự phê duyệt bài viết của chính mình.', 'Authors cannot approve their own posts.') : S.common.denied, true);
    }
    if (sharedNewsEnabled() && sharedNewsArticle(id)) {
      if (await runSharedNewsAction('approve', { id, expectedRevision: Number(revision) })) {
        toast(tr('Đã duyệt bản tin.', 'Post approved.'));
        renderPage(true);
      }
      return;
    }
    n.status = 'published';
    n.approver = u.id;
    n.approvedAt = ENV.businessDate;
    n.published = ENV.businessDate;
    n.rejectReason = null;
    if (n.emergency) {
      n.signedBy = n.signedBy || u.name;
      n.signedRole = n.signedRole || u.job;
    }
    if (n.author && n.author !== u.id) {
      notify(n.author, tr(`Bản tin "${n.title}" đã được phê duyệt và xuất bản.`, `Post "${tx(n.title)}" has been approved and published.`), 'news-article', n.id, 'news', !!n.emergency);
    }
    persist();
    renderHeader();
    toast(tr('Đã phê duyệt và xuất bản bản tin', 'Post approved and published'));
    renderPage();
  }

  function openRejectNews(id) {
    const u = currentUser();
    const n = (db.news || []).find(item => item.id === id);
    if (!n) return toast(S.common.notFound, true);
    if (!canApproveNews(n, u)) return toast(S.common.denied, true);
    state.newsRejectOpen = state.newsRejectOpen === id ? null : id;
    renderPage(true);
  }

  async function submitRejectNews(form) {
    const u = currentUser();
    const n = (db.news || []).find(item => item.id === form.dataset.id);
    if (!n) return toast(S.common.notFound, true);
    if (!canApproveNews(n, u)) return toast(S.common.denied, true);
    const reason = String(new FormData(form).get('reason') || '').trim();
    if (!reason) return toast(tr('Vui lòng nhập lý do từ chối.', 'Please provide a rejection reason.'), true);
    if (sharedNewsEnabled() && sharedNewsArticle(n.id)) {
      if (await runSharedNewsAction('reject', { id: n.id, reason, expectedRevision: Number(form.dataset.revision) })) {
        state.newsRejectOpen = null;
        toast(tr('Đã trả bản tin cho tác giả.', 'Post returned to the author.'));
        renderPage(true);
      }
      return;
    }
    n.status = 'rejected';
    n.rejectReason = reason;
    n.rejectedAt = ENV.businessDate;
    n.rejectedBy = u.id;
    state.newsRejectOpen = null;
    if (n.author && n.author !== u.id) {
      notify(n.author, tr(`Bản tin "${n.title}" cần chỉnh sửa: ${reason}`, `Post "${tx(n.title)}" needs revision: ${reason}`), 'news-article', n.id, 'news');
    }
    persist();
    renderHeader();
    toast(tr('Đã trả lại bản tin cho tác giả chỉnh sửa', 'Returned post to author for revision'));
    renderPage();
  }

  function reactNews(id, index) {
    const n = (db.news || []).find(item => item.id === id);
    const u = currentUser();
    if (!n || !u) return;
    if (!n.reactions) n.reactions = [[], [], [], []];
    while (n.reactions.length < 4) n.reactions.push([]);
    const arr = n.reactions[index] || [];
    const pos = arr.indexOf(u.id);
    if (pos >= 0) arr.splice(pos, 1);
    else arr.push(u.id);
    persist();
    renderPage(true);
  }

  function markNewsRead(id) {
    const n = (db.news || []).find(item => item.id === id);
    const u = currentUser();
    if (!n || n.status !== 'published' || !canReadNews(n, u)) return;
    if (!n.readBy) n.readBy = [];
    if (!n.readBy.includes(u.id)) n.readBy.push(u.id);
    persist();
    renderPage(true);
    toast(S.news.readSaved);
  }

  function birthdayPeopleOn(dateISO = ENV.businessDate, viewer = currentUser()) {
    const mmdd = String(dateISO).slice(5);
    return (db?.people || []).filter(p => {
      const b = (p.birthday || p.birthdate || '').slice(-5);
      if (!b || b !== mmdd) return false;
      const vis = p.birthdayVisibility || (p.showBirthday === false ? 'hidden' : 'public');
      if (vis === 'public') return true;
      if (viewer && p.id === viewer.id) return true;
      return false;
    });
  }

  function weekBirthdays(u = currentUser()) {
    return db.people.filter(p=>p.birthday&&p.birthday>='11-02'&&p.birthday<='11-08'&&(p.birthdayVisibility==='public'||p.id===u?.id)).sort((a,b)=>a.birthday.localeCompare(b.birthday));
  }

function newsDocumentReferenceMarkup(docCode) {
  return docCode ? `<p class="news-document-reference">
    <span>${tr('Văn bản tham chiếu', 'Reference document')}</span>
    <strong class="num">${esc(docCode)}</strong>
  </p>` : '';
}

function newsInternalReviewMarkup({ signedBy, signedRole }) {
  const reviewer = [signedBy, signedRole].filter(Boolean).map(value => tx(value)).join(' · ');
  return reviewer ? `<p class="news-internal-review-note">
    ${tr('Ký duyệt nội bộ', 'Internal sign-off')}: <strong>${esc(reviewer)}</strong>
  </p>` : '';
}

function renderNewsDetailPage(id) {
    const n = (db.news || []).find(item => item.id === id);
    const u = currentUser();
    const loading = !n && sharedArticleLoading(id);
    if (loading) return loading;
    if (!n) {
      toast(S.common.notFound, true);
      go('news');
      return '';
    }
    if (!canReadNews(n, u)) {
      toast(S.common.denied, true);
      go('news');
      return '';
    }
    const published = n.status === 'published';
    const expired = n.expires && n.expires < ENV.businessDate;
    const isRead = u && n.readBy && n.readBy.includes(u.id);
    const canApprove = !published && canApproveNews(n, u);
    const inlineReject = state.newsRejectOpen === id;
    const canEdit = canEditNewsArticle(n, u);
    const internalReview = !published && (canApprove || canEdit) ? newsInternalReviewMarkup(n) : '';
    const shared = sharedNewsArticle(n.id);
    const readCount = shared && published && Number.isFinite(n.readCount) ? n.readCount : null;
    const detailDate = published ? n.published || n.effective : n.submittedAt || n.published || n.effective;
    const detailDateLabel = published ? tr('Ngày đăng:', 'Published:') : tr('Ngày gửi:', 'Submitted:');
    const readCountText = readCount === null ? '' : tr(`Đã xác nhận đọc: ${readCount}`, `Read acknowledgments: ${readCount}`);

    const reactionDefs = [
      { key: 'heart', emoji: '❤️', label: tr('Yêu thích', 'Love') },
      { key: 'wow', emoji: '😮', label: tr('Bất ngờ', 'Wow') },
      { key: 'smile', emoji: '😄', label: tr('Vui vẻ', 'Happy') },
      { key: 'sad', emoji: '😢', label: tr('Chia sẻ', 'Empathy') },
      { key: 'coffee', emoji: '☕', label: tr('Cà phê', 'Coffee') },
      { key: 'clap', emoji: '👏', label: tr('Đồng lòng', 'Applaud') }
    ];

    const reactions = n.reactionsMap || {};
    const hasClapped = !!u && (reactions.clap || []).includes(u.id);

    const body1List = n.body1 || (Array.isArray(n.body) ? n.body : (n.body ? n.body.split('\n') : []));
    const body2List = n.body2 || [];
    const tagsList = n.tags || [];

    const heroImg = newsImageSource(n.image);
    const img2 = newsImageSource(n.image2);

    const dispTitle = tx(n.title);
    const categoryName = articleCategoryName(n);
    const dispKicker = tx(n.kicker || categoryName || tr('BẢN TIN', 'NEWS'));
    const dispLead = tx(n.lead || n.excerpt || '');
    const dispPull = tx(n.pull || n.quote || '');

    if (typeof isMobileShell === 'function' && isMobileShell()) {
      return `
        <div class="m-page m-has-sticky-footer news-article-reader">
          ${mSubpageHeader({
            title: dispTitle,
            fallback: 'news',
            rightHtml: canEdit ? `<button type="button" class="m-icon-btn" data-action="edit-news" data-id="${esc(n.id)}" aria-label="${esc(tr('Chỉnh sửa bài viết', 'Edit post'))}">${icon('file', 'sm')}</button>` : ''
          })}
          <div class="m-sub-body">
            ${!published ? `
              <div class="notice warning mb12">
                ${n.status === 'pending' ? tr('<strong>Chờ phê duyệt:</strong> Chưa công bố toàn nhà máy.', '<strong>Pending approval:</strong> Not yet published.') : `<strong>${tr('Cần sửa:', 'Needs revision:')}</strong> ${esc(n.rejectReason || '')}`}
                ${internalReview}
              </div>
            ` : ''}
            ${expired ? `<div class="notice warning mb12">${tr('Văn bản đã hết hiệu lực.', 'This document has expired.')}</div>` : ''}
            <div class="m-detail-meta">
              <div class="between items-center gap8 mb8">
                <span class="badge news-article-mobile-kicker ${n.emergency ? 'st-red' : 'neutral'}">${esc(dispKicker)}</span>
                <span class="badge ${expired ? 'st-red' : 'st-green'} nowrap">${expired ? tr('Hết hạn', 'Expired') : tr('Hiệu lực', 'Active')}</span>
              </div>
              <h2 class="news-article-headline news-article-mobile-title">${esc(dispTitle)}</h2>
              <p class="small muted m0">${esc(personName(n.author) || tx(n.author) || tr('Ban Giám đốc', 'Executive Board'))} · ${dateLabel(detailDate)} · ${tr('Hạn', 'Exp')} ${dateLabel(n.expires)}</p>
              ${categoryName ? `<p class="news-story-category">${esc(categoryName)}</p>` : ''}
              ${readCountText ? `<p class="small muted m0">${esc(readCountText)}</p>` : ''}
            </div>
            ${heroImg ? `<figure class="news-editor-inline-photo">
              <img src="${esc(heroImg)}" alt="" onerror="this.onerror=null;this.src='ild.png';">
              ${n.caption ? `<figcaption>${esc(tx(n.caption))}</figcaption>` : ''}
            </figure>` : ''}
            ${dispLead ? `<p class="news-article-mobile-lead">${esc(dispLead)}</p>` : ''}
            <div class="news-article-mobile-copy stack gap10">
              ${body1List.map(p => `<p class="m0">${esc(tx(p))}</p>`).join('')}
              ${dispPull ? `<blockquote class="news-article-mobile-quote">${esc(dispPull)}</blockquote>` : ''}
              ${img2 ? `<figure class="news-editor-inline-photo">
                <img src="${esc(img2)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='ild.png';">
                ${n.caption2 ? `<figcaption>${esc(tx(n.caption2))}</figcaption>` : ''}
              </figure>` : ''}
              ${body2List.map(p => `<p class="m0">${esc(tx(p))}</p>`).join('')}
            </div>
            ${newsDocumentReferenceMarkup(n.docCode)}
            ${published && !shared ? `
              <div class="row gap8 wrap mt16">
                ${reactionDefs.map(r => {
                  const cnt = (reactions[r.key] || []).length;
                  const active = !!u && (reactions[r.key] || []).includes(u.id);
                  return `<button type="button" class="reaction-count-chip ${active ? 'active' : ''}" data-action="pick-reaction" data-id="${n.id}" data-key="${r.key}" aria-label="${esc(`${r.label}: ${cnt}`)}" aria-pressed="${active}"><span class="rc-emoji" aria-hidden="true">${r.emoji}</span><span class="rc-num" aria-hidden="true">${cnt}</span></button>`;
                }).join('')}
              </div>
            ` : ''}
            ${canApprove ? `
              <div class="panel panel-pad mt16">
                <strong class="small" style="display:block;margin-bottom:10px">${tr('Phê duyệt bản tin', 'Post Approval')}</strong>
                <div class="row gap8">
                  <button type="button" class="btn danger ghost grow" data-action="toggle-news-reject" data-id="${n.id}">${tr('Từ chối', 'Reject')}</button>
                  <button type="button" class="btn primary grow" data-action="approve-news" data-id="${n.id}" data-revision="${esc(n.revision ?? '')}">${tr('Phê duyệt', 'Approve')}</button>
                </div>
                ${inlineReject ? `
                  <form id="reject-news-form" data-id="${n.id}" data-revision="${esc(n.revision ?? '')}" class="stack gap8 mt12" novalidate>
                    <textarea name="reason" rows="2" placeholder="${esc(tr('Lý do từ chối...', 'Reason for rejection...'))}" required></textarea>
                    <button type="submit" class="btn danger">${tr('Xác nhận từ chối', 'Confirm Rejection')}</button>
                  </form>
                ` : ''}
              </div>
            ` : ''}
          </div>
          ${published ? mStickyFooter(`
            ${shared ? '' : `<button type="button" class="btn news-reaction-shortcut ${hasClapped ? 'primary' : 'ghost'}" data-action="pick-reaction" data-id="${n.id}" data-key="clap" aria-pressed="${!!hasClapped}"><span class="rc-emoji" aria-hidden="true">👏</span> ${tr('Đồng lòng', 'Applaud')}</button>`}
            <button type="button" class="btn ${isRead ? 'gold-btn' : 'primary'} grow" data-action="toggle-read-news" data-id="${n.id}"${shared && isRead ? ' disabled' : ''}>${icon('checkCircle','sm')} ${isRead ? tr('Đã xác nhận đọc', 'Marked Read') : tr('Đánh dấu đã đọc', 'Mark as Read')}</button>
          `) : ''}
        </div>
      `;
    }
    return `
      <div class="news-article-page-wrap">
        <div class="mb16 row between items-center">
          <button type="button" class="btn ghost btn-sm" data-action="back-to-news">
            ${tr('← Quay lại Bản tin', '← Back to News')}
          </button>
          ${canEdit ? `<button type="button" class="btn ghost btn-sm" data-action="edit-news" data-id="${n.id}">${icon('file','sm')} ${tr('Chỉnh sửa bài viết', 'Edit Post')}</button>` : ''}
        </div>

        ${!published ? `
          <div class="notice news-article-banner mb20 ${n.status === 'rejected' ? 'is-rejected' : ''}">
            ${n.status === 'pending'
              ? tr('Chờ duyệt · Chưa xuất bản', 'Pending approval · Not published')
              : n.status === 'rejected'
                ? `<strong>✕ ${tr('Cần chỉnh sửa', 'Needs revision')} (${esc(personName(n.rejectedBy) || tr('Quản lý', 'Manager'))}):</strong> ${esc(n.rejectReason || tr('Vui lòng rà soát lại nội dung.', 'Please review content.'))}`
                : tr('Bản nháp chưa xuất bản.', 'Unpublished draft.')}
            ${internalReview}
            ${n.status === 'rejected' && canEdit ? `<div class="mt10"><button type="button" class="btn primary sm" data-action="edit-news" data-id="${n.id}">${icon('file','sm')} ${tr('Chỉnh sửa &amp; Gửi duyệt lại', 'Edit &amp; Resubmit')}</button></div>` : ''}
          </div>
        ` : ''}

        ${expired ? `
          <div class="notice news-article-banner is-rejected mb20">
            ${tr('Văn bản đã hết hiệu lực. Không sử dụng để hướng dẫn nghiệp vụ hiện tại.', 'This document has expired. Do not use it for current operational guidance.')}
          </div>
        ` : ''}

        <article class="news-article-container">
          <!-- 2-column header: kicker/category vs validity -->
          <div class="row between items-center wrap gap12 mb12">
            <div class="news-article-kicker">
              <span>${esc(dispKicker)}</span>
              ${n.docNo ? `<span style="color:#64748B">· ${tr('Mã:', 'Ref:')} ${esc(n.docNo)}</span>` : ''}
            </div>
            <div class="news-article-validity ${expired ? 'expired' : 'valid'}">
              ${expired ? tr('● Đã hết hiệu lực', '● Expired') : tr('● Còn hiệu lực', '● Active')}
              <span class="news-article-expiry muted">${tr('Hạn:', 'Exp:')} ${dateLabel(n.expires)}</span>
            </div>
          </div>

          <!-- Large H1 Title -->
          <h1 class="news-article-title news-article-headline">${esc(dispTitle)}</h1>

          <!-- Meta row: Author, Published, Expiry, Read Status -->
          <div class="news-article-meta-row row between items-center wrap gap12 mb16">
            <div class="row gap16 wrap items-center">
              ${categoryName ? `<span><span class="meta-label">${tr('Chuyên mục:', 'Category:')}</span> <strong>${esc(categoryName)}</strong></span>` : ''}
              <span><span class="meta-label">${tr('Tác giả:', 'Author:')}</span> <strong>${esc(personName(n.author) || tx(n.author) || tr('Ban Giám đốc', 'Executive Board'))}</strong></span>
              <span><span class="meta-label">${detailDateLabel}</span> <strong>${dateLabel(detailDate)}</strong></span>
              <span><span class="meta-label">${tr('Thời hạn:', 'Valid until:')}</span> <strong>${dateLabel(n.expires)}</strong></span>
              ${readCountText ? `<span class="meta-label">${esc(readCountText)}</span>` : ''}
              <span><span class="meta-label">${tr('Trạng thái:', 'Status:')}</span> <strong class="news-article-read-state" data-is-read="${isRead}">${isRead ? tr('Đã đọc', 'Read') : tr('Chưa đọc', 'Unread')}</strong></span>
            </div>
          </div>

          <!-- Tags -->
          ${tagsList.length > 0 ? `
            <div class="news-article-tags-row mb20">
              ${tagsList.map(t => `<span class="news-pill-tag">${esc(t.startsWith('#')?t:'#'+t)}</span>`).join('')}
            </div>
          ` : ''}

          <!-- Hero Image & Caption -->
          ${heroImg ? `
            <div class="news-article-hero-wrap mb8">
              <img class="news-article-hero-img" src="${esc(heroImg)}" alt="" onerror="this.onerror=null;this.src='ild.png';">
            </div>
            ${n.caption ? `<div class="news-article-caption mb20">${esc(tx(n.caption))}</div>` : '<div class="mb20"></div>'}
          ` : ''}

          <!-- Lead / Standfirst -->
          ${dispLead ? `
            <div class="news-article-lead mb20">
              ${esc(dispLead)}
            </div>
          ` : ''}

          <!-- Body 1 -->
          <div class="news-article-content mb20">
            ${body1List.map(p => `<p>${esc(tx(p))}</p>`).join('')}
          </div>

          <!-- Pullquote / Highlight Quote -->
          ${dispPull ? `
            <div class="article-pullquote news-article-quote mb24">
              "${esc(dispPull)}"
            </div>
          ` : ''}

          <!-- Image 2 + Caption 2 -->
          ${img2 ? `
            <div class="news-article-body2-img-wrap mb8">
              <img class="news-article-body2-img" src="${esc(img2)}" alt="" onerror="this.onerror=null;this.src='ild.png';">
            </div>
            ${n.caption2 ? `<div class="news-article-caption mb20">${esc(tx(n.caption2))}</div>` : '<div class="mb20"></div>'}
          ` : ''}

          <!-- Body 2 -->
          ${body2List.length > 0 ? `
            <div class="news-article-content mb20">
              ${body2List.map(p => `<p>${esc(tx(p))}</p>`).join('')}
            </div>
          ` : ''}

          ${newsDocumentReferenceMarkup(n.docCode)}

          <!-- Bottom Reaction Bar with Mint Pill & Capsule Popover -->
          ${published ? `
            <div class="news-reaction-bar row between items-center wrap gap16">
              ${shared ? '' : `<div class="row gap12 items-center wrap">
                <!-- Reaction disclosure -->
                <div class="news-reaction-trigger-wrap" style="position:relative;display:inline-block">
                  <button type="button" class="news-donglong-btn ${hasClapped ? 'active' : ''}" data-action="toggle-reaction-picker" data-id="${n.id}" aria-expanded="false" aria-controls="news-reaction-picker-${esc(n.id)}">
                    <span>👏</span>
                    <span>${tr('Đồng lòng', 'Applaud')}</span>
                  </button>

                  <div class="reaction-picker-capsule" id="news-reaction-picker-${esc(n.id)}" role="group" aria-label="${esc(tr('Chọn cảm xúc', 'Pick a reaction'))}" hidden>
                    ${reactionDefs.map(r => {
                      const userReacted = !!u && (reactions[r.key] || []).includes(u.id);
                      return `
                        <button type="button" class="emoji-pick-btn ${userReacted ? 'active' : ''}" data-action="pick-reaction" data-id="${n.id}" data-key="${r.key}" title="${esc(r.label)}" aria-label="${esc(r.label)}" aria-pressed="${userReacted}">
                          ${r.emoji}
                        </button>
                      `;
                    }).join('')}
                  </div>
                </div>

                <!-- 6 Reaction Count Chips -->
                <div class="row gap8 items-center wrap">
                  ${reactionDefs.map(r => {
                    const count = (reactions[r.key] || []).length;
                    const userReacted = !!u && (reactions[r.key] || []).includes(u.id);
                    return `
                      <button type="button" class="reaction-count-chip ${userReacted ? 'active' : ''}" data-action="pick-reaction" data-id="${n.id}" data-key="${r.key}" aria-label="${esc(`${r.label}: ${count}`)}" aria-pressed="${userReacted}">
                        <span class="rc-emoji" aria-hidden="true">${r.emoji}</span>
                        <span class="rc-num" aria-hidden="true">${count}</span>
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>`}

              <!-- Mark as Read Button -->
              <div>
                <button type="button" class="btn ${isRead ? 'gold-btn' : 'primary'} btn-sm" data-action="toggle-read-news" data-id="${n.id}"${shared && isRead ? ' disabled' : ''}>
                  ${icon('checkCircle','sm')} ${isRead ? tr('Đã xác nhận đọc', 'Marked Read') : tr('Đánh dấu đã đọc', 'Mark as Read')}
                </button>
              </div>
            </div>
          ` : ''}

          <!-- Approval controls for management if pending -->
          ${canApprove ? `
            <div class="panel panel-pad mt24 row between items-center wrap gap12 news-article-banner">
              <div>
                <strong>${tr('Duyệt bản tin', 'Post approval')}</strong>
              </div>
              <div class="row gap8">
                <button type="button" class="btn danger" data-action="toggle-news-reject" data-id="${n.id}">${icon('close','sm')} ${tr('Từ chối', 'Reject')}</button>
                <button type="button" class="btn primary" data-action="approve-news" data-id="${n.id}" data-revision="${esc(n.revision ?? '')}">${icon('checkCircle','sm')} ${tr('Phê duyệt & Đăng tải', 'Approve & Publish')}</button>
              </div>
            </div>

            ${inlineReject ? `
              <div class="inline-panel mt16" style="border-color:var(--danger)">
                <h4 style="color:var(--danger)">${tr('Nhập lý do từ chối bản tin', 'Enter rejection reason')}</h4>
                <form id="reject-news-form" data-id="${n.id}" data-revision="${esc(n.revision ?? '')}" class="mt12" novalidate>
                  <div class="field">
                    <textarea name="reason" rows="3" placeholder="${esc(tr('Nhập lý do để tác giả hiệu chỉnh lại...', 'Provide feedback so the author can revise...'))}" required></textarea>
                  </div>
                  <div class="row gap8 mt12" style="justify-content:flex-end">
                    <button type="button" class="btn ghost" data-action="toggle-news-reject" data-id="${n.id}">${S.common.cancel}</button>
                    <button type="submit" class="btn danger">${tr('Xác nhận Từ chối', 'Confirm Rejection')}</button>
                  </div>
                </form>
              </div>
            ` : ''}
          ` : ''}
        </article>
      </div>
    `;
  }

  /* === WISH DETAIL PAGE === */
