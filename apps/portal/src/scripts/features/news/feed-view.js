  function renderFilteredNewsEmptyState() {
    const title = tr('Không tìm thấy bản tin phù hợp', 'No matching posts found');
    return `
      <section class="news-empty-state">
        <div class="news-empty-state-icon" aria-hidden="true">${icon('search', 'lg')}</div>
        <div role="status">
          <h3>${esc(title)}</h3>
          <p>${esc(tr('Xóa bộ lọc để xem lại bản tin trong mục này.', 'Clear filters to see posts in this section again.'))}</p>
        </div>
        <button type="button" class="btn ghost" data-action="clear-news-filters">${esc(tr('Xóa bộ lọc', 'Clear filters'))}</button>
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
              : unfilteredCount > 0 && (sharedFiltersActive || (view === 'active' && kindFilterActive)) ? renderFilteredNewsEmptyState()
              : mEmptyState({ iconName: 'news', title: tr('Chưa có bản tin trong mục này', 'No posts in this section') })}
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
        ` : unfilteredCount > 0 && (sharedFiltersActive || kindFilterActive || departmentFilterActive) ? renderFilteredNewsEmptyState() : `
          <div class="panel panel-pad text-center p-8" style="background:var(--surface);border-radius:8px;border:1px dashed var(--line);padding:40px 20px">
            <div class="news-empty-icon">📭</div>
            <h4 style="color:var(--ink);margin:0 0 4px">${view === 'pending' ? tr('Không có bản tin nào đang chờ duyệt', 'No posts pending approval') : tr('Không tìm thấy bản tin phù hợp', 'No matching posts found')}</h4>
          </div>
        `}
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
    const imgUrl = newsImageSource(n.image) || photos.factory;
    const deptLabel = n.dept === 'HR' ? tr('Nhân sự', 'HR') : (n.dept === 'HSE' ? tr('An toàn', 'HSE') : (n.dept === 'PRODUCTION' ? tr('Sản xuất', 'Production') : 'iLD Coffee'));
    const articleDate = n.published || n.submittedAt || n.effective;
    const pubDate = articleDate ? shortDate(articleDate) : '—';
    const dispTitle = tx(n.title);
    const categoryName = articleCategoryName(n, categories);

    return `
      <article class="story ${expired ? 'expired' : ''}" data-action="open-news" data-id="${n.id}" tabindex="0" role="button" aria-label="${esc(dispTitle)}">
        <img class="story-image" src="${esc(imgUrl)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='ild.png';">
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


