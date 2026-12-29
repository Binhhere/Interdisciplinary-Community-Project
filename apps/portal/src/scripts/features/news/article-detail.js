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

function resolveServerCcBccNewsArticle(id) {
  if (!id || typeof window === 'undefined' || typeof window.getCachedCcBccItems !== 'function') return null;
  const list = window.getCachedCcBccItems('news');
  const srv = list.find(item => item && item.id === id);
  if (!srv) return null;
  const dateStr = String(srv.createdAt || ENV.businessDate).slice(0, 10);
  const msg = String(srv.message || '').trim();
  return {
    id: srv.id,
    ccBccId: srv.id,
    title: srv.title || tr('Bản tin nội bộ', 'Internal News'),
    lead: msg,
    summary: msg,
    body1: msg ? [msg] : [],
    body2: [],
    body: msg ? [msg] : [],
    category: tr('Bản tin nội bộ', 'Internal News'),
    kicker: tr('BẢN TIN', 'NEWS'),
    dept: srv.dept || 'ALL',
    audience: srv.dept || 'ALL',
    author: srv.sender,
    status: 'published',
    published: dateStr,
    effective: ENV.businessDate,
    expires: '2099-12-31',
    readBy: [],
    reactionsMap: { heart: [], wow: [], smile: [], sad: [], coffee: [], clap: [] },
    cc: Array.isArray(srv.cc) ? srv.cc : [],
    ...(Object.hasOwn(srv, 'bcc') ? { bcc: srv.bcc } : {}),
    viewerIsBcc: srv.viewerIsBcc === true,
    _fromServerCcBcc: true
  };
}

function renderNewsDetailPage(id) {
    const u = currentUser();
    const n = (db.news || []).find(item => item.id === id || item.ccBccId === id) || resolveServerCcBccNewsArticle(id);
    if (typeof window !== 'undefined' && typeof window.fetchCcBccItems === 'function' && window.needsCcBccFetch?.('news')) {
      window.fetchCcBccItems('news', {
        rerenderRoutes: ['news-article'],
        shouldRerender: n
          ? (nextList, prevList) => {
              const prevMatch = window.findServerCcBccMatch?.('news', n, prevList) || null;
              const nextMatch = window.findServerCcBccMatch?.('news', n, nextList) || null;
              return JSON.stringify(prevMatch) !== JSON.stringify(nextMatch);
            }
          : null
      });
    }
    const loading = !n && sharedArticleLoading(id);
    if (loading) return loading;
    if (!n && typeof window !== 'undefined' && window.isCcBccLoading?.('news')) {
      return `<div class="news-article-page-wrap"><div class="panel panel-pad" data-cc-bcc-loading="true"><p class="muted m0">${esc(S.common.loading)}</p></div></div>`;
    }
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
    const ccBccMetaHtml = typeof window !== 'undefined' && typeof window.renderCcBccMeta === 'function'
      ? window.renderCcBccMeta(n, u, { kind: 'news' })
      : '';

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
              ${ccBccMetaHtml}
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
          ${ccBccMetaHtml ? `<div class="mb16">${ccBccMetaHtml}</div>` : ''}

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
