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

