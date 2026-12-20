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


