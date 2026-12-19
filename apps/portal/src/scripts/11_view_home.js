function overviewSlaDayLabel(remaining, late = false) {
  const count = late ? Math.abs(remaining) : Math.max(0, remaining);
  const unit = count === 1 ? 'day' : 'days';
  return late ? tr(`Trễ ${count} ngày`, `${count} ${unit} late`) : tr(`Còn ${count} ngày`, `${count} ${unit} left`);
}

function recruitmentDistributionMarkup(applications) {
  const counts = RECRUIT_STATUSES.map(status => ({
    ...status,
    count: applications.filter(application => getRecruitStatus(application).id === status.id).length
  }));
  const total = applications.length;
  let angle = 0;
  const slices = counts.filter(status => status.count > 0).map(status => {
    const start = angle;
    const sweep = status.count / total * 360;
    angle += sweep;
    const end = angle;
    const title = `${esc(status.label)} · ${status.count} ${tr('hồ sơ', 'apps')}`;
    const color = `var(--chart-rec-${status.id}, var(--st-${status.hue}-fg, var(--primary)))`;
    if (sweep >= 359.999) return `<circle class="recruitment-pie-slice" cx="100" cy="100" r="98" fill="${color}" tabindex="0" role="img" aria-label="${title}" data-status="${esc(status.label)}" data-tooltip="${title}"><title>${title}</title></circle>`;
    const toPoint = degrees => {
      const radians = (degrees - 90) * Math.PI / 180;
      return [100 + 98 * Math.cos(radians), 100 + 98 * Math.sin(radians)];
    };
    const [x1, y1] = toPoint(start);
    const [x2, y2] = toPoint(end);
    const largeArc = sweep > 180 ? 1 : 0;
    const path = `M 100 100 L ${x1.toFixed(3)} ${y1.toFixed(3)} A 98 98 0 ${largeArc} 1 ${x2.toFixed(3)} ${y2.toFixed(3)} Z`;
    return `<path class="recruitment-pie-slice" d="${path}" fill="${color}" stroke="var(--surface)" stroke-width="1.5" stroke-linejoin="round" tabindex="0" role="img" aria-label="${title}" data-status="${esc(status.label)}" data-tooltip="${title}"><title>${title}</title></path>`;
  });
  const pieSlices = slices.length ? slices.join('') : '<circle class="recruitment-pie-empty" cx="100" cy="100" r="98" />';
  return `<div class="recruitment-distribution">
      <div class="recruitment-pie-wrap">
        <svg class="recruitment-pie" viewBox="0 0 200 200" role="group" aria-label="${esc(tr('Biểu đồ hồ sơ tuyển dụng theo trạng thái', 'Recruitment pipeline status chart'))}">${pieSlices}</svg>
        <div class="recruitment-pie-tooltip" role="status" aria-live="polite" hidden></div>
      </div>
      <ul class="recruitment-status-legend" aria-label="${esc(tr('Số hồ sơ theo trạng thái', 'Applications by status'))}">
        <li class="recruitment-status-total"><span>${tr('Tổng hồ sơ', 'Total applications')}</span><strong class="num">${total}</strong></li>
        ${counts.map(status => `<li class="recruitment-status-item ${status.count ? '' : 'is-empty'}">
          <span class="recruitment-status-dot" style="--status-color:var(--chart-rec-${status.id}, var(--st-${status.hue}-fg, var(--primary)))" aria-hidden="true"></span>
          <span class="recruitment-status-label">${esc(status.label)}</span>
          <strong class="num">${status.count}</strong>
        </li>`).join('')}
      </ul>
  </div>`;
}

function showRecruitmentPieTooltip(slice, clientX, clientY) {
  const wrap = slice?.closest('.recruitment-pie-wrap');
  const tooltip = wrap?.querySelector('.recruitment-pie-tooltip');
  if (!wrap || !tooltip) return;
  tooltip.textContent = slice.dataset.tooltip || slice.getAttribute('aria-label') || '';
  tooltip.hidden = false;
  const bounds = wrap.getBoundingClientRect();
  const left = Math.max(4, Math.min(clientX - bounds.left + 8, bounds.width - tooltip.offsetWidth - 4));
  const top = Math.max(4, Math.min(clientY - bounds.top + 8, bounds.height - tooltip.offsetHeight - 4));
  tooltip.style.left = `${left}px`;
  tooltip.style.top = `${top}px`;
}

function hideRecruitmentPieTooltip(wrap) {
  const tooltip = wrap?.querySelector('.recruitment-pie-tooltip');
  if (!tooltip) return;
  tooltip.hidden = true;
  tooltip.textContent = '';
}

document.addEventListener('pointerover', event => {
  if (event.pointerType === 'touch') return;
  const slice = event.target?.closest?.('.recruitment-pie-slice');
  if (slice) showRecruitmentPieTooltip(slice, event.clientX, event.clientY);
});
document.addEventListener('pointerout', event => {
  const slice = event.target?.closest?.('.recruitment-pie-slice');
  if (!slice) return;
  const wrap = slice.closest('.recruitment-pie-wrap');
  const nextSlice = event.relatedTarget?.closest?.('.recruitment-pie-slice');
  if (nextSlice) showRecruitmentPieTooltip(nextSlice, event.clientX, event.clientY);
  else if (!document.activeElement?.matches?.('.recruitment-pie-slice')) hideRecruitmentPieTooltip(wrap);
});
document.addEventListener('focusin', event => {
  const slice = event.target?.closest?.('.recruitment-pie-slice');
  if (!slice) return;
  const bounds = slice.closest('.recruitment-pie-wrap').getBoundingClientRect();
  showRecruitmentPieTooltip(slice, bounds.left + bounds.width / 2, bounds.top + bounds.height / 2);
});
document.addEventListener('focusout', event => {
  const slice = event.target?.closest?.('.recruitment-pie-slice');
  if (!slice) return;
  const wrap = slice.closest('.recruitment-pie-wrap');
  if (!wrap?.contains(event.relatedTarget)) hideRecruitmentPieTooltip(wrap);
});

// === DASHBOARD HOME VIEW & ROLE CONFIGURATIONS ===
const DASHBOARD_CONFIGS = {
    EMPLOYEE_FACTORY: {
      widgets: ['wEmergencyBanner', 'wMyTickets', 'wShortcuts', 'wNewsMini', 'wBirthdayToday', 'wMyCards']
    },
    ENGINEER: {
      widgets: ['wCremaQuick', 'wSafetyNews', 'wExpiringDocs', 'wMyTickets', 'wBirthdayToday']
    },
    HR_HANDLER: {
      widgets: ['wPriorityQueue', 'wProbationVerify', 'wRecruitFunnel', 'wCremaFaq']
    },
    HR_MANAGER: {
      widgets: ['wKpiManager', 'wConfidentialMini', 'wApprovals', 'wSlaChartMini', 'wRecruitFunnel']
    },
    GENERAL_DIRECTOR: {
      widgets: ['wEmergencySign', 'wConfidentialSummary', 'wRecruitPositions', 'wDeptCardsMini']
    },
    DEPT_MANAGER: {
      widgets: ['wApprovalsDept', 'wDeptRecognition', 'wNewsMini', 'wMyReferrals', 'wMyTickets']
    },
    DIGITAL_ADMIN: {
      widgets: ['wNewsPipeline', 'wExpiringNews']
    },
    SUPER_ADMIN: {
      widgets: ['wSystemAccounts', 'wPasswordResetReq', 'wAdminActions']
    }
  };

function renderHome() {
    const u = currentUser();
    if (!u) return '';
    const role = u.role || 'EMPLOYEE_FACTORY';
    const cfg = DASHBOARD_CONFIGS[role] || DASHBOARD_CONFIGS.EMPLOYEE_FACTORY;
    const activeNews = newsListForTab('active', u);
    const urgentNews = activeNews.filter(n => n.emergency || n.urgent);
    const trackedNews = role === 'DIGITAL_ADMIN' ? newsListForTab('pending', u) : [];
    const adminAccounts = role === 'SUPER_ADMIN' ? (db.people || []).filter(p => p.username) : [];
    const directorOverview = role === 'GENERAL_DIRECTOR';
    const departmentOverview = role === 'DEPT_MANAGER';
    const hasApprovalsOverview = directorOverview || departmentOverview;
    const approvalsNews = hasApprovalsOverview ? (db.news || []).filter(n => canApproveNews(n, u)) : [];
    const approvalsCards = hasApprovalsOverview ? (db.cards || []).filter(c => canModerateCard(c, u)) : [];

    const widgetRenderers = {
      wEmergencyBanner: () => {
        const emerg = urgentNews;
        if (!emerg.length) return '';
        return emerg.map(n => `
          <div class="dashboard-widget g-span-12 emergency-banner" style="background:var(--st-red-bg);border:1px solid var(--st-red-bd);grid-column:1/-1;border-radius:var(--r-panel);padding:12px 16px;">
            <div class="between items-center wrap gap12">
              <div class="row gap12 items-center" style="color:var(--st-red-fg);min-width:0;flex:1 1 auto;">
                <span style="display:flex;align-items:center;color:var(--st-red-fg);flex-shrink:0;">${icon('alert','sm')}</span>
                <span class="badge danger" style="flex-shrink:0;font-weight:700">${tr('KHẨN CẤP', 'URGENT')}</span>
                <strong style="color:var(--st-red-fg);font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(tx(n.title))}</strong>
              </div>
              <button type="button" class="btn danger" style="min-height:36px;padding:6px 14px;font-size:13px;flex-shrink:0" data-action="open-news" data-id="${n.id}">${S.common.view}</button>
            </div>
          </div>
        `).join('');
      },
      wSafety: () => '',
      wShortcuts: (cls = '') => `
        <div class="dashboard-widget ${cls}">
          <div class="dashboard-widget-header">
            <h3>${icon('tools','sm')} ${tr('Thao tác nhanh', 'Quick Actions')}</h3>
            <span class="badge neutral" style="font-size:10.5px">${tr('Kỹ sư & Nhân sự', 'Engineers & HR')}</span>
          </div>
          <div class="dashboard-widget-body" style="padding:12px 14px">
            <div class="shortcuts-grid">
              <button type="button" class="shortcut-grid-tile" data-action="new-ticket">
                <div class="shortcut-icon-box tile-dark">
                  ${icon('plus','sm')}
                </div>
                <div class="shortcut-copy">
                  <div class="shortcut-title">${tr('Gửi yêu cầu HR', 'Submit HR Case')}</div>
                  <div class="shortcut-hint">${tr('Lương, công, bảo hiểm', 'Payroll, attendance, insurance')}</div>
                </div>
              </button>

              <button type="button" class="shortcut-grid-tile" data-action="navigate" data-route="chatbot">
                <div class="shortcut-icon-box tile-amber">
                  ${icon('bean','sm')}
                </div>
                <div class="shortcut-copy">
                  <div class="shortcut-title">Crema AI 24/7</div>
                  <div class="shortcut-hint">HSE, PPE, LOTO</div>
                </div>
              </button>

              <button type="button" class="shortcut-grid-tile" data-action="new-card">
                <div class="shortcut-icon-box tile-green">
                  ${icon('heartHand','sm')}
                </div>
                <div class="shortcut-copy">
                  <div class="shortcut-title">${tr('Gửi thiệp tri ân', 'Send Appreciation')}</div>
                  <div class="shortcut-hint">${tr('Tặng hạt tổ chuyền', 'Add beans to team jar')}</div>
                </div>
              </button>

              <button type="button" class="shortcut-grid-tile" data-action="navigate" data-route="birthday">
                <div class="shortcut-icon-box tile-pink">
                  ${icon('cake','sm')}
                </div>
                <div class="shortcut-copy">
                  <div class="shortcut-title">${tr('Lịch & Sinh nhật', 'Birthday Calendar')}</div>
                  <div class="shortcut-hint">${tr('Kỷ niệm & thiệp ẩn', 'Wishes & secret cards')}</div>
                </div>
              </button>

              <button type="button" class="shortcut-grid-tile" data-action="navigate" data-route="ticket-lookup">
                <div class="shortcut-icon-box tile-blue">
                  ${icon('search','sm')}
                </div>
                <div class="shortcut-copy">
                  <div class="shortcut-title">${tr('Tra cứu #TKT', 'Track Case ID')}</div>
                  <div class="shortcut-hint">${tr('Theo dõi tiến độ ẩn danh', 'Anonymous reference tracking')}</div>
                </div>
              </button>

            </div>
          </div>
        </div>
      `,
      wMyTickets: (cls = '', isHighlight = false) => {
        const mine = visibleTickets(u).filter(t => t.creator === u.id);
        const headerH3Style = isHighlight ? 'style="font-size:14px;font-weight:700"' : '';
        const bodyStyle = isHighlight ? 'style="padding:12px 14px"' : '';
        return `
          <div class="dashboard-widget ${cls}">
            <div class="dashboard-widget-header">
              <h3 ${headerH3Style}>${icon('ticket','sm')} ${tr('Phiếu sự vụ của tôi', 'My Cases')} (${mine.length})</h3>
              <button type="button" class="text-link" data-action="navigate" data-route="tickets">${S.common.viewAll}</button>
            </div>
            <div class="dashboard-widget-body stack gap8" ${bodyStyle}>
              ${mine.length ? mine.slice(0, 3).map(t => {
                const s = ticketSla(t);
                const rem = Math.min(s.remaining, s.hard);
                const isLate = s.overdue;
                const isSoon = s.soon;
                const isWaiting = t.status === 'waiting';
                const slaText = isWaiting ? tr('Đang đóng băng', 'SLA paused') : isLate ? overviewSlaDayLabel(rem, true) : rem === 0 ? tr('Hôm nay', 'Due today') : overviewSlaDayLabel(rem);
                const progressPct = Math.max(10, Math.min(100, Math.round(((7 - Math.max(0, s.remaining)) / 7) * 100)));
                const barColor = isLate ? 'var(--danger)' : isWaiting ? 'var(--st-blue-fg)' : isSoon ? '#F59E0B' : '#10B981';

                return `
                  <div class="p-2 ticket-row-hover" style="border:1px solid var(--line);border-radius:8px;background:var(--soft);cursor:pointer;padding:10px 12px" data-action="open-ticket" data-id="${t.id}">
                    <div class="between items-center wrap gap8">
                      <div class="row gap8 items-center" style="min-width:0;flex:1 1 auto;margin-right:12px">
                        <span class="badge neutral t-code" style="flex-shrink:0">${esc(t.code || ('#TKT-' + t.id))}</span>
                        <strong class="t-label fw-semibold" style="color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(tx(t.title))}</strong>
                        ${t.anonymous ? `<span class="badge st-red t-micro" style="padding:1px 5px;flex-shrink:0">${icon('lock','xs')} ${S.common.anonymous}</span>` : ''}
                      </div>
                      <div class="row gap8 items-center" style="flex-shrink:0">
                        <span class="badge ${isLate ? 'st-red' : isWaiting ? 'st-blue' : isSoon ? 'st-amber' : 'neutral'} t-micro fw-semibold">
                          ${isWaiting ? '❄️ ' : ''}${slaText}
                        </span>
                        ${statusBadge(t)}
                      </div>
                    </div>
                    <!-- Thanh tiến độ SLA trực quan -->
                    <div style="height:3px;background:var(--line);border-radius:2px;overflow:hidden;margin-top:8px">
                      <div style="width:${progressPct}%;height:100%;background:${barColor};border-radius:2px;transition:width .3s ease"></div>
                    </div>
                  </div>
                `;
              }).join('') : `
                <div class="text-center p-4 muted">
                  ${icon('ticket','lg')}
                  <p class="small mt8">${tr('Bạn chưa có phiếu sự vụ nào đang mở.', 'You have no open HR cases yet.')}</p>
                  <button type="button" class="btn primary mt8" style="min-height:32px;font-size:12px;padding:4px 12px" data-action="new-ticket">
                    ${icon('plus','sm')} ${tr('Gửi yêu cầu HR mới', 'Submit new HR case')}
                  </button>
                </div>
              `}
            </div>
          </div>
        `;
      },
      wNewsMini: (cls = '', featured = false) => {
        const news = activeNews.filter(n => !n.emergency && !n.urgent).slice(0, 2);
        if (featured && news.length) {
          return `<div class="dashboard-widget ${cls}">
            <div class="dashboard-widget-header">
              <h3>${icon('news','sm')} ${S.home.news}</h3>
              <button type="button" class="text-link" data-action="navigate" data-route="news">${S.common.viewAll}</button>
            </div>
            <ul class="overview-community-feed">${news.map((n,i) => {
              const img = i === 0 ? newsImageSource(n.image) : '';
              const date = n.published || n.date || n.effective;
              return `<li><button type="button" class="overview-community-story${i === 0 ? ' is-featured' : ''}" data-action="open-news" data-id="${esc(n.id)}">
                ${img ? `<img src="${esc(img)}" alt="" decoding="async" onerror="this.hidden=true">` : ''}
                <span class="overview-community-story-info">
                  <span class="overview-community-story-meta t-caption">
                    <span>${esc(['SAFETY','HSE'].includes(n.audience || n.dept) ? tr('An toàn','Safety') : tr('Nội bộ','Internal'))}</span>
                    ${date ? `<time datetime="${esc(date)}">${esc(shortDate(date))}</time>` : ''}
                  </span>
                  <strong>${esc(tx(n.title))}</strong>
                </span>
                ${icon('right','sm')}
              </button></li>`;
            }).join('')}</ul>
          </div>`;
        }
        return `
          <div class="dashboard-widget ${cls}">
            <div class="dashboard-widget-header">
              <h3>${icon('news','sm')} ${S.home.news}</h3>
              <button type="button" class="text-link" data-action="navigate" data-route="news">${S.common.viewAll}</button>
            </div>
            <div class="dashboard-widget-body stack gap8" style="padding:10px 12px">
              ${news.length ? news.map(n => `
                <div class="p-2 mini-news-card" style="border:1px solid var(--line);border-radius:6px;background:var(--soft);cursor:pointer;transition:all .15s ease" data-action="open-news" data-id="${n.id}">
                  <div class="between items-center mb2">
                    <span class="badge ${n.audience === 'SAFETY' ? 'st-amber' : 'neutral'}" style="font-size:10px;padding:1px 5px">
                      ${n.audience === 'SAFETY' ? icon('shield','xs') + ' ' + tr('An toàn', 'Safety') : tr('Nội bộ', 'Internal')}
                    </span>
                    <span class="caption muted" style="font-size:10.5px">${shortDate(n.date || ENV.businessDate)}</span>
                  </div>
                  <strong style="font-size:12.5px;color:var(--ink);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.3">${esc(tx(n.title))}</strong>
                </div>
              `).join('') : `<p class="small muted p-2 text-center">${tr('Chưa có bản tin mới.', 'No recent announcements.')}</p>`}
            </div>
          </div>
        `;
      },
      wBirthdayToday: (cls = '', compact = false) => {
        const today = ENV.businessDate;
        const mmdd = today.slice(5);
        const bdays = (db.people || []).filter(p => p.birthdayVisibility === 'public' && (p.birthday || p.birthdate || '').slice(-5) === mmdd);
        const secrets = (db.people || []).filter(p => p.birthdayVisibility === 'secret' && (p.birthday || p.birthdate || '').slice(-5) === mmdd);
        if (compact) return `
          <section class="dashboard-widget ${cls}" aria-labelledby="community-birthday-title">
            <div class="dashboard-widget-header">
              <h3 class="t-h3" id="community-birthday-title">${icon('cake','sm')} ${tr('Sinh nhật hôm nay', 'Birthdays Today')}</h3>
              <button type="button" class="text-link t-label" data-action="navigate" data-route="birthday">${tr('Lịch sinh nhật', 'Calendar')}</button>
            </div>
            <div class="dashboard-widget-body overview-community-birthday-rows">
              ${bdays.map(p => `
                <div class="overview-community-birthday-row">
                  <div class="overview-community-birthday-person">
                    ${avatar(p.id)}
                    <div><strong class="t-label">${esc(tx(p.name))}</strong><div class="t-caption muted">${esc(generalRoleTitle(p))}</div></div>
                  </div>
                  <button type="button" class="btn t-label" data-action="birthday-wish" data-id="${esc(p.id)}">${tr('Chúc mừng', 'Wish')}</button>
                </div>
              `).join('')}
              ${secrets.length ? `
                <div class="overview-community-birthday-row overview-community-birthday-secret">
                  <span class="t-body">${tr(`${secrets.length} sinh nhật ẩn`, secrets.length === 1 ? '1 private birthday' : `${secrets.length} private birthdays`)}</span>
                  <button type="button" class="btn t-label" data-action="birthday-secret">${tr('Gửi thiệp ẩn', 'Send secret wish')}</button>
                </div>
              ` : ''}
              ${!bdays.length && !secrets.length ? `<p class="t-body muted overview-community-birthday-empty">${tr('Hôm nay không có sinh nhật nào.', 'No birthdays today.')}</p>` : ''}
            </div>
          </section>`;
        return `
          <div class="dashboard-widget ${cls}">
            <div class="dashboard-widget-header">
              <h3>${icon('cake','sm')} ${tr('Sinh nhật hôm nay', 'Birthdays Today')}</h3>
              <button type="button" class="text-link" data-action="navigate" data-route="birthday">${tr('Lịch sinh nhật', 'Calendar')}</button>
            </div>
            <div class="dashboard-widget-body stack gap8" style="padding:12px 14px">
              ${bdays.length ? bdays.map(p => `
                <div class="between items-center wrap gap8 p-2" style="background:var(--soft);border-radius:6px;border:1px solid var(--line)">
                  <div class="row gap8 items-center">
                    ${avatar(p.id)}
                    <div>
                      <strong style="font-size:13px;color:var(--ink)">${esc(tx(p.name))}</strong>
                      <div class="caption muted" style="font-size:11px">${esc(generalRoleTitle(p))}</div>
                    </div>
                  </div>
                  <button type="button" class="btn primary" style="min-height:28px;padding:2px 10px;font-size:11px" data-action="birthday-wish" data-id="${p.id}">${icon('send','sm')} ${tr('Chúc mừng', 'Wish')}</button>
                </div>
              `).join('') : ''}
              ${secrets.length ? `
                <div class="row between items-center wrap gap8 p-2 overview-community-birthday-secret" style="background:var(--st-amber-bg);border-radius:6px;border:1px solid var(--st-amber-bd)">
                  <div class="row gap8 items-center">
                    <span style="font-size:16px">🎂</span>
                    <span class="small font-medium" style="color:var(--st-amber-fg)">${tr(`Có ${secrets.length} đồng nghiệp bí mật hôm nay!`, `${secrets.length} secret colleague birthday(s) today!`)}</span>
                  </div>
                  <button type="button" class="btn" style="min-height:28px;padding:2px 10px;font-size:11px;background:#fff;border-color:var(--st-amber-bd)" data-action="birthday-secret">${tr('Gửi thiệp ẩn', 'Send secret wish')}</button>
                </div>
              ` : ''}
              ${!bdays.length && !secrets.length ? `
                <div class="text-center p-3 muted">
                  ${icon('cake','lg')}
                  <p class="small mt4">${tr('Hôm nay không có sinh nhật nào.', 'No birthdays today.')}</p>
                  <button type="button" class="text-link mt4" style="font-size:11px" data-action="navigate" data-route="birthday">${tr('Xem lịch sinh nhật tháng →', 'View monthly calendar →')}</button>
                </div>
              ` : ''}
            </div>
          </div>
        `;
      },
      wMyCards: (cls = '', compact = false) => {
        const count = recognitionDepartmentBeans(u.department);
        const myCards = recognitionList('mine');
        const latest = myCards[0];
        if (compact) return `
          <section class="dashboard-widget ${cls}" aria-labelledby="community-jar-title">
            <div class="dashboard-widget-header">
              <h3 class="t-h3" id="community-jar-title">${icon('heartHand','sm')} ${tr('Hũ Cà Phê Tri Ân', 'Appreciation Coffee Jar')}</h3>
              <button type="button" class="text-link t-label" data-action="navigate" data-route="recognition">${esc(S.common.viewAll)}</button>
            </div>
            <div class="dashboard-widget-body overview-community-recognition-body">
              <div class="overview-community-jar">
                <div class="overview-community-jar-icon" aria-hidden="true">${jarMarkup(count)}</div>
                <div>
                  <strong class="num t-h3">${Math.min(40, count)} / 40 ${tr('hạt', 'beans')}</strong>
                  <div class="t-caption muted">${count >= 40 ? tr('Đã đạt mốc tiệc trà tháng này', 'Monthly coffee-break goal reached') : tr(`Cần thêm ${40 - count} hạt để chạm mốc tiệc trà`, `${40 - count} more beans to reach monthly goal`)}</div>
                </div>
              </div>
              ${latest ? `
                <figure class="overview-community-received">
                  <figcaption class="overview-community-quote-meta t-caption">
                    <span>${tr('Từ', 'From')} <strong>${esc(tx(personName(latest.sender)))}</strong></span>
                    <time datetime="${esc(latest.date || '')}">${esc(shortDate(latest.date))}</time>
                  </figcaption>
                  <blockquote class="t-body">${esc(tx(latest.message))}</blockquote>
                </figure>
              ` : `<p class="t-caption muted overview-community-empty">${tr('Chưa có thiệp tri ân mới trong hộp thư.', 'No recent appreciation cards yet.')}</p>`}
              <button type="button" class="btn ghost t-label" data-action="new-card">
                ${icon('plus','sm')} ${tr('Gửi thiệp cảm ơn đồng đội', 'Send Kudos Card')}
              </button>
            </div>
          </section>`;
        return `
          <div class="dashboard-widget ${cls}">
            <div class="dashboard-widget-header">
              <h3>${icon('heartHand','sm')} ${tr('Hũ Cà Phê Tri Ân', 'Appreciation Coffee Jar')}</h3>
              <button type="button" class="text-link" data-action="navigate" data-route="recognition">${S.common.viewAll}</button>
            </div>
            <div class="dashboard-widget-body stack gap10" style="padding:12px 14px">
              <div class="between items-center p-2 overview-community-jar" style="background:var(--soft);border-radius:8px;border:1px solid var(--line);gap:12px">
                <div style="width:36px;height:46px;flex-shrink:0;color:var(--primary)">
                  ${jarMarkup(count)}
                </div>
                <div style="flex:1;min-width:0">
                  <div class="between items-center">
                    <strong class="num" style="font-size:15px;color:var(--ink)">${Math.min(40, count)} / 40 ${tr('Hạt', 'Beans')}</strong>
                    <span class="badge st-amber" style="font-size:10px;padding:1px 6px">${tr('Gắn kết nội bộ', 'Team Spirit')}</span>
                  </div>
                  <div class="caption muted mt2" style="font-size:11px">
                    ${count >= 40 ? tr('🎉 Đã đạt mốc tiệc trà kết nối tháng!', '🎉 Monthly coffee-break goal reached!') : tr(`Cần thêm ${40 - count} hạt để chạm mốc tiệc trà`, `${40 - count} more beans to reach monthly goal`)}
                  </div>
                </div>
              </div>
              ${latest ? `
                <div class="p-2 overview-community-received" style="background:var(--page);border-radius:6px;border-left:3px solid var(--primary);font-size:12px">
                  <div class="between items-center caption muted mb2">
                    <span>${tr('Từ', 'From')} <strong>${esc(tx(personName(latest.sender)))}</strong></span>
                    <span>${shortDate(latest.date)}</span>
                  </div>
                  <div style="color:var(--ink);font-style:italic;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">"${esc(tx(latest.message))}"</div>
                </div>
              ` : `
                <p class="caption muted text-center p-2 mb0" style="font-size:11.5px">${tr('Chưa có thiệp tri ân mới trong hộp thư.', 'No recent appreciation cards yet.')}</p>
              `}
              <button type="button" class="btn ghost w100" style="min-height:30px;font-size:11.5px;justify-content:center" data-action="new-card">
                ${icon('plus','sm')} ${tr('Gửi thiệp cảm ơn đồng đội', 'Send Kudos Card')}
              </button>
            </div>
          </div>
        `;
      },
      wCremaQuick: () => `
        <div class="dashboard-widget">
          <div class="dashboard-widget-header"><h3>${icon('bean','sm')} ${tr('Tra cứu HSE với Crema', 'HSE Lookup with Crema')}</h3></div>
          <div class="dashboard-widget-body stack gap8">
            <div class="row gap8 wrap">
              <button type="button" class="btn ghost" data-action="crema-suggestion" data-index="0">${tr('Khóa hãm LOTO', 'LOTO Isolation')}</button>
              <button type="button" class="btn ghost" data-action="crema-suggestion" data-index="1">${tr('Trang bị PPE', 'Workshop PPE')}</button>
              <button type="button" class="btn ghost" data-action="crema-suggestion" data-index="2">${tr('Quy chuẩn Hot Work', 'Hot-Work Permit')}</button>
            </div>
          </div>
        </div>
      `,
      wSafetyNews: () => {
        const n = activeNews.find(item => ['SAFETY', 'HSE'].includes(item.audience || item.dept));
        return `
          <div class="dashboard-widget">
            <div class="dashboard-widget-header"><h3>${icon('shield','sm')} ${tr('Bản tin An toàn kỹ thuật', 'Technical Safety Bulletin')}</h3></div>
            <div class="dashboard-widget-body">
              ${n ? `<strong>${esc(tx(n.title))}</strong><p class="small muted mt4">${esc(tx(n.excerpt || (Array.isArray(n.body) ? n.body[0] : n.body) || ''))}</p>` : `<p class="small muted">${tr('Chưa có tin.', 'No news yet.')}</p>`}
            </div>
          </div>
        `;
      },
      wExpiringDocs: () => {
        const expiring = (db.documents || []).filter(d => docStatus(d) === 'valid').slice(0, 2);
        return `
          <div class="dashboard-widget">
            <div class="dashboard-widget-header"><h3>${icon('book','sm')} ${tr('Quy chế đang áp dụng', 'Active Policies')}</h3><button type="button" class="text-link" data-action="navigate" data-route="library">${tr('Thư viện', 'Library')}</button></div>
            <div class="dashboard-widget-body stack gap6">
              ${expiring.map(d => `<div class="between"><span class="small font-medium">${esc(tx(d.title))}</span><span class="badge st-green">${S.common.effective}</span></div>`).join('')}
            </div>
          </div>
        `;
      },
      wPriorityQueue: (cls = '') => {
        const vTickets = visibleTickets(u);
        const active = vTickets.filter(t => !t.pendingClosure);
        const overdue = active.filter(t => ticketSla(t).overdue).length;
        const soon = active.filter(t => ticketSla(t).soon).length;
        const waiting = active.filter(t => t.status === 'waiting').length;
        const open = vTickets.filter(t => t.status !== 'done').length;
        const queue = sortTickets(vTickets.filter(t => t.status !== 'done'), 'sla', u).slice(0, 5);
        const metrics = [
          [S.tickets.overdue, overdue, overdue > 0],
          [S.tickets.soon, soon, false],
          [S.tickets.waiting, waiting, false],
          [S.tickets.open, open, false]
        ];

        return `
          <div class="dashboard-widget overview-priority-queue ${cls}">
            <div class="dashboard-widget-header">
              <h3>${tr('Hàng đợi ưu tiên', 'Priority Queue')}</h3>
              <button type="button" class="text-link" data-action="navigate" data-route="tickets">${S.common.viewAll}</button>
            </div>
            <div class="dashboard-widget-body overview-priority-body">
              <dl class="overview-priority-summary">
                ${metrics.map(([label, value, attention]) => `<div class="${attention ? 'is-overdue' : ''}">
                  <dt>${esc(label)}</dt><dd class="num">${value}</dd>
                </div>`).join('')}
              </dl>
              <div class="overview-priority-list">
                ${queue.length ? queue.map(t => {
                  const s = ticketSla(t);
                  const rem = Math.min(s.remaining, s.hard);
                  const isLate = !t.pendingClosure && s.overdue;
                  const slaText = isLate ? overviewSlaDayLabel(rem, true) : rem === 0 ? tr('Hôm nay', 'Today') : overviewSlaDayLabel(rem);
                  return `
                    <button type="button" class="overview-priority-row" data-urgent="${isLate}" data-action="open-ticket" data-id="${esc(t.id)}">
                      <span class="overview-priority-subject">
                        <span class="overview-priority-title" title="${esc(tx(t.title))}">${esc(tx(t.title))}</span>
                        <span class="overview-priority-ref"><span class="num">${esc(t.code || ('#TKT-' + t.id))}</span>
                          ${t.anonymous ? `<span class="overview-priority-anonymous">${icon('lock','xs')}${esc(S.common.anonymous)}</span>` : ''}
                        </span>
                      </span>
                      <span class="overview-priority-sla">${!t.pendingClosure ? `${isLate ? icon('alert','xs') : ''}${esc(slaText)}` : ''}</span>
                      <span class="overview-priority-status">${ticketStatusCellBadge(t)}</span>
                    </button>
                  `;
                }).join('') : `<p class="small muted p-3 text-center">${tr('Không có phiếu nào trong hàng đợi.', 'No cases in queue.')}</p>`}
              </div>
            </div>
          </div>
        `;
      },
      wKpiHr: (cls = '') => widgetRenderers.wPriorityQueue(cls),
      wTicketQueue: (cls = '') => widgetRenderers.wPriorityQueue(cls),
      wRecruitFunnel: (cls = '') => {
        const apps = visibleApplications(u);
        const activeApps = apps.filter(a => !['hired', 'rejected'].includes(getRecruitStatus(a).id));
        const showProcessingSummary = !String(cls).split(/\s+/).includes('overview-detail');
        return `
          <div class="dashboard-widget recruitment-widget ${cls}">
            <div class="dashboard-widget-header">
              <h3>${icon('users','sm')} ${tr('Phân loại Hồ sơ Tuyển dụng', 'Recruitment Pipeline Breakdown')}</h3>
              ${showProcessingSummary ? `<button type="button" class="text-link" data-action="navigate" data-route="recruitment">${tr('Quản lý hồ sơ →', 'Manage hiring →')}</button>` : ''}
            </div>
            <div class="dashboard-widget-body stack gap12 recruitment-body" style="padding:14px 16px">
              ${recruitmentDistributionMarkup(apps)}
              ${showProcessingSummary ? `<div class="between items-center wrap gap8 caption muted pt4" style="border-top:1px solid var(--line);font-size:11.5px"><span>${tr('Hồ sơ đang xử lý:', 'In progress:')} <strong>${activeApps.length}</strong> ${tr('ứng viên', 'candidates')}</span></div>` : ''}
              ${!showProcessingSummary ? `<div class="recruitment-footer"><button type="button" class="text-link" data-action="navigate" data-route="recruitment">${tr('Quản lý hồ sơ →', 'Manage hiring →')}</button></div>` : ''}
            </div>
          </div>
        `;
      },
      wProbationVerify: (cls = '') => {
        const prob = (db.applications || []).filter(a => canConfirmTrial(a, u));
        const showConfirmAction = !String(cls).split(/\s+/).includes('overview-detail');
        return `
          <div class="dashboard-widget ${cls}">
            <div class="dashboard-widget-header">
              <h3>${icon('checkCircle','sm')} ${tr('Chờ xác nhận thử việc', 'Pending Probation Sign-off')} (${prob.length})</h3>
              <button type="button" class="text-link" data-action="navigate" data-route="recruitment">Pipeline →</button>
            </div>
            <div class="dashboard-widget-body stack gap12" style="padding:14px 16px">
              ${prob.length ? prob.map(a => {
                const jobObj = S.jobs[a.job] || { title: a.position || tr('Nhân sự thử việc', 'Probation candidate'), department: tr('Sản xuất', 'Production') };
                return `
                  <div class="row gap12 items-center">
                    <div style="width:42px;height:42px;border-radius:10px;background:var(--st-amber-bg);color:var(--st-amber-fg);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:16px;border:1px solid var(--st-amber-bd);flex-shrink:0">
                      ${esc((tx(a.candidate) || 'U').charAt(0))}
                    </div>
                    <div style="flex:1;min-width:0">
                      <div class="between items-center">
                        <strong style="font-size:14px;color:var(--ink)">${esc(tx(a.candidate))}</strong>
                        <span class="badge st-amber" style="font-size:11px;padding:2px 8px">${icon('clock','sm')} ${tr('Thử việc', 'Probation')}</span>
                      </div>
                      <div class="caption muted" style="font-size:12px;margin-top:2px">${esc(tx(jobObj.title))} · ${esc(tx(jobObj.department))}</div>
                    </div>
                  </div>

                  ${a.probationPeriod ? `<div class="caption muted">${esc(tx(a.probationPeriod))}</div>` : ''}

                  <div class="row gap8 items-center" style="margin-top:2px">
                    <button type="button" class="btn ${showConfirmAction ? '' : 'overview-profile-action'}" style="flex:1;min-height:36px;padding:6px 10px;font-size:12.5px" data-action="open-application" data-id="${a.id}">${icon('user','sm')} ${tr('Xem hồ sơ', 'View application')}</button>
                    ${showConfirmAction ? `<button type="button" class="btn primary" style="flex:1.4;min-height:36px;padding:6px 12px;font-size:12.5px;font-weight:600" data-action="confirm-trial" data-id="${a.id}">${icon('check','sm')} ${tr('Xác nhận đạt', 'Confirm pass')}</button>` : ''}
                  </div>
                `;
              }).join('') : `
                <div class="text-center p-3 muted">
                  ${icon('checkCircle','lg')}
                  <p class="small mt4">${tr('Không có hồ sơ chờ xác nhận.', 'No pending probation sign-offs.')}</p>
                </div>
              `}
            </div>
          </div>
        `;
      },
      wCremaFaq: (cls = '') => `
        <div class="dashboard-widget ${cls}">
          <div class="dashboard-widget-header">
            <h3>${icon('bean','sm')} ${tr('Trợ lý Crema HSE & HR', 'Crema HSE & HR Assistant')}</h3>
            <span class="badge st-green">${icon('checkCircle','sm')} ${tr('Hoạt động 24/7', 'Online 24/7')}</span>
          </div>
          <div class="dashboard-widget-body stack gap8" style="padding:12px 14px">
            <div class="row gap8 items-center p-2" style="background:var(--soft);border-radius:6px;border:1px solid var(--line)">
              <div style="width:32px;height:32px;border-radius:50%;background:var(--st-amber-bg);color:var(--st-amber-fg);display:flex;align-items:center;justify-content:center;flex-shrink:0">
                ${icon('bean','sm')}
              </div>
              <div style="flex:1;min-width:0">
                <div style="font-size:12px;font-weight:700;color:var(--ink)">${tr('Giải đáp tự động: 84%', 'Self-service rate: 84%')}</div>
                <div class="caption muted" style="font-size:11px">${tr('Hỗ trợ tra cứu quy định HSE, LOTO, PCCC', 'Instant lookup for HSE, LOTO & fire rules')}</div>
              </div>
            </div>
            <div class="stack gap4">
              <span class="caption muted" style="font-size:11px;font-weight:600">${tr('CHỦ ĐỀ ĐƯỢC KỸ SƯ HỎI NHIỀU:', 'TOP ENGINEER TOPICS:')}</span>
              <div class="row gap6 wrap">
                <button type="button" class="btn ghost" style="min-height:26px;padding:2px 8px;font-size:11px" data-action="navigate" data-route="chatbot">${tr('Khóa hãm LOTO', 'LOTO Isolation')}</button>
                <button type="button" class="btn ghost" style="min-height:26px;padding:2px 8px;font-size:11px" data-action="navigate" data-route="chatbot">${tr('Trang bị PPE', 'Workshop PPE')}</button>
                <button type="button" class="btn ghost" style="min-height:26px;padding:2px 8px;font-size:11px" data-action="navigate" data-route="chatbot">${tr('Nghỉ phép & BHXH', 'Leave & Insurance')}</button>
              </div>
            </div>
            <div class="pt4" style="border-top:1px solid var(--line)">
              <button type="button" class="btn ghost w100" style="min-height:30px;font-size:11px;justify-content:center" data-action="navigate" data-route="chatbot">
                ${icon('arrow','sm')} ${tr('Mở hộp thoại Crema AI', 'Open Crema AI')}
              </button>
            </div>
          </div>
        </div>
      `,
      wKpiManager: (cls = '') => `
        <div class="dashboard-widget ${cls}">
          <div class="dashboard-widget-header">
            <h3>${icon('chart','sm')} ${tr('Chỉ số Quản trị Nhân sự (HRM)', 'HR Management Metrics (HRM)')}</h3>
            <span class="badge st-green">${icon('clock','sm')} ${tr('Thời gian thực', 'Real-time')}</span>
          </div>
          <div class="dashboard-widget-body hrm-kpi-grid" style="padding:14px 16px">
            <div style="background:var(--soft);border:1px solid var(--line);border-radius:8px;padding:12px 14px;display:flex;flex-direction:column;gap:4px">
              <div class="between items-center">
                <span class="caption muted" style="font-size:11px;font-weight:600">${tr('ĐÚNG HẠN SLA', 'SLA COMPLIANCE')}</span>
                <span class="badge st-green" style="font-size:10px">${tr('Mục tiêu ≥95%', 'Target ≥95%')}</span>
              </div>
              <div class="value num success" style="font-size:26px;font-weight:800">96%</div>
              <div class="caption muted" style="font-size:11px">${tr('Chuẩn phản hồi & xử lý', 'Response & resolution')}</div>
            </div>

            <div style="background:var(--soft);border:1px solid var(--line);border-radius:8px;padding:12px 14px;display:flex;flex-direction:column;gap:4px">
              <div class="between items-center">
                <span class="caption muted" style="font-size:11px;font-weight:600">${tr('ĐIỂM CSAT', 'CSAT SCORE')}</span>
                <span class="badge st-amber" style="font-size:10px">${tr('⭐ Xuất sắc', '⭐ Excellent')}</span>
              </div>
              <div class="value num" style="font-size:26px;font-weight:800">4.8 <span style="font-size:13px;color:var(--muted);font-weight:500">/ 5</span></div>
              <div class="caption muted" style="font-size:11px">${tr('110 lượt đánh giá', '110 ratings')}</div>
            </div>

            <div style="background:var(--soft);border:1px solid var(--line);border-radius:8px;padding:12px 14px;display:flex;flex-direction:column;gap:4px">
              <div class="between items-center">
                <span class="caption muted" style="font-size:11px;font-weight:600">${tr('PHIẾU ĐANG XỬ LÝ', 'OPEN CASES')}</span>
                <span class="badge st-blue" style="font-size:10px">${tr('Hàng đợi', 'Queue')}</span>
              </div>
              <div class="value num warning" style="font-size:26px;font-weight:800">${(db.tickets||[]).filter(t=>t.status!=='done').length}</div>
              <div class="caption muted" style="font-size:11px">${tr('Phân bổ cho Handler', 'Assigned to HR handlers')}</div>
            </div>

            <div style="background:var(--soft);border:1px solid var(--line);border-radius:8px;padding:12px 14px;display:flex;flex-direction:column;gap:4px">
              <div class="between items-center">
                <span class="caption muted" style="font-size:11px;font-weight:600">${tr('KHIẾU NẠI ẨN DANH', 'ANONYMOUS REPORTS')}</span>
                <span class="badge st-red" style="font-size:10px">${tr('Bảo mật', 'Confidential')}</span>
              </div>
              <div class="value num danger" style="font-size:26px;font-weight:800">${(db.tickets||[]).filter(t=>t.anonymous&&t.status!=='done').length}</div>
              <div class="caption muted" style="font-size:11px">${tr('Chỉ Trưởng phòng & TGD', 'HRM & GD only')}</div>
            </div>
          </div>
        </div>
      `,
      wApprovals: (cls = '') => {
        const pNews = (db.news || []).filter(n => canApproveNews(n, u));
        const show = pNews.slice(0, 3);
        return `
          <div class="dashboard-widget ${cls}">
            <div class="dashboard-widget-header">
              <h3>${icon('shield','sm')} ${tr('Bản tin chờ duyệt', 'Pending News Approvals')} (${pNews.length})</h3>
              ${pNews.length > 3 ? `<button type="button" class="text-link" data-action="navigate" data-route="news">${S.common.viewAll}</button>` : ''}
            </div>
            <div class="dashboard-widget-body stack gap8" style="padding:14px 16px">
              ${show.length ? show.map(n => `
                <div class="between items-center p-2 ticket-row-hover" style="cursor:pointer;border-bottom:1px solid var(--line);border-radius:4px" data-action="open-news" data-id="${n.id}">
                  <span class="small font-medium">${esc(tx(n.title))}</span>
                  <span class="badge st-amber">${S.common.pending}</span>
                </div>
              `).join('') : `
                <div class="p-3" style="background:var(--soft);border:1px solid var(--line);border-radius:6px;display:flex;align-items:center;gap:12px">
                  <div style="width:32px;height:32px;border-radius:50%;background:var(--st-green-bg);color:var(--st-green-fg);display:flex;align-items:center;justify-content:center;flex-shrink:0">
                    ${icon('checkCircle','sm')}
                  </div>
                  <div style="flex:1">
                    <div style="font-size:12px;font-weight:700;color:var(--ink)">${tr('Không có bản tin nào chờ duyệt', 'No pending news items')}</div>
                  </div>
                </div>
              `}
              <div class="between items-center pt4" style="border-top:1px solid var(--line)">
                <button type="button" class="btn ghost" style="min-height:28px;padding:2px 10px;font-size:11px" data-action="compose-news">${icon('plus','sm')} ${tr('Soạn tin mới', 'Compose news')}</button>
              </div>
            </div>
          </div>
        `;
      },
      wSlaChartMini: (cls = '') => `
        <div class="dashboard-widget ${cls}">
          <div class="dashboard-widget-header">
            <h3>${icon('chart','sm')} ${tr('Tiến độ & Hiệu suất SLA', 'SLA Progress & Performance')}</h3>
            <button type="button" class="text-link" data-action="navigate" data-route="sla-report">${S.tickets.report}</button>
          </div>
          <div class="dashboard-widget-body stack gap10" style="padding:14px 16px">
            <div class="between items-center">
              <div>
                <span class="caption muted" style="font-size:11px;font-weight:600">${tr('THỜI GIAN PHẢN HỒI BÌNH QUÂN', 'AVG FIRST RESPONSE TIME')}</span>
                <div class="row gap8 items-baseline mt2">
                  <span class="num" style="font-size:24px;font-weight:800;color:var(--success)">2.4 ${tr('giờ', 'hrs')}</span>
                  <span class="caption muted">${tr('/ Mục tiêu < 4.0h', '/ Target < 4.0h')}</span>
                </div>
              </div>
              <div class="text-right">
                <span class="badge st-green" style="font-weight:700;font-size:12px">${tr('Đạt: 96%', 'Met: 96%')}</span>
              </div>
            </div>

            <div style="background:var(--soft);border-radius:999px;height:10px;overflow:hidden;border:1px solid var(--line)">
              <div style="width:96%;height:100%;background:linear-gradient(90deg, #2E7D32, #4CAF50);border-radius:999px;transition:width 0.4s ease"></div>
            </div>

            <div class="between items-center caption muted" style="font-size:11px">
              <span>${tr('✅ 92 phiếu xử lý trước hạn', '✅ 92 cases resolved within SLA')}</span>
              <span>${tr('⚠️ 4 phiếu sát trần 15 ngày', '⚠️ 4 cases near 15-day cap')}</span>
            </div>
          </div>
        </div>
      `,
      wConfidentialMini: (cls = '') => {
        const conf = visibleTickets(u).filter(t => t.anonymous && t.status !== 'done');
        const show = conf.slice(0, 3);
        return `
          <div class="dashboard-widget ${cls}">
            <div class="dashboard-widget-header">
              <h3>${icon('lock','sm')} ${tr('Phiếu ẩn danh đang mở', 'Open Anonymous Cases')} (${conf.length})</h3>
              ${conf.length > 3 ? `<button type="button" class="text-link" data-action="navigate" data-route="tickets">${S.common.viewAll}</button>` : ''}
            </div>
            <div class="dashboard-widget-body stack gap6" style="padding:12px 14px">
              ${show.length ? show.map(t => `
                <div class="between items-center p-2 ticket-row-hover" style="cursor:pointer;border-bottom:1px solid var(--line);border-radius:4px" data-action="open-ticket" data-id="${t.id}">
                  <div class="row gap8 items-center" style="min-width:0;flex:1">
                    <span class="badge neutral t-code">${esc(t.code || '#TKT')}</span>
                    <span class="small font-medium overview-confidential-title">${esc(tx(t.title))}</span>
                  </div>
                  <span class="badge st-red t-micro">${icon('lock','sm')} ${tr('Bảo mật cao', 'Restricted')}</span>
                </div>
              `).join('') : `<p class="small muted p-3 text-center">${tr('Không có phiếu ẩn danh đang mở.', 'No open anonymous cases.')}</p>`}
            </div>
          </div>
        `;
      },
      wConfidentialSummary: (cls = '') => {
        const conf = visibleTickets(u).filter(t => t.anonymous && t.status !== 'done');
        const overdue = conf.filter(t => ticketSla(t).overdue).length;
        return `
          <div class="dashboard-widget ${cls}">
            <div class="dashboard-widget-header">
              <h3>${icon('lock','sm')} ${tr('Khiếu nại ẩn danh', 'Confidential & Anonymous Reports')}</h3>
              <button type="button" class="btn ghost" style="min-height:28px;padding:2px 10px;font-size:11px" data-action="navigate" data-route="tickets">${S.common.view}</button>
            </div>
            <div class="dashboard-widget-body stack gap10" style="padding:14px 16px">
              <div class="between items-center p-3" style="background:var(--soft);border-radius:8px;border:1px solid var(--line)">
                <div>
                  <div class="caption muted" style="font-weight:600;font-size:11px">${tr('ĐANG TIẾP NHẬN', 'ACTIVE INTAKE')}</div>
                  <div class="value num danger" style="font-size:28px;font-weight:800;line-height:1.1">${conf.length} <span style="font-size:13px;color:var(--muted);font-weight:500">${tr('vụ việc', 'cases')}</span></div>
                </div>
                <div class="text-right">
                  <span class="badge st-green">${icon('checkCircle','sm')} ${tr('100% Trong hạn SLA', '100% Within SLA')}</span>
                  <div class="caption muted mt4" style="font-size:11px">${tr('Chỉ TGD & Trưởng phòng HR tiếp cận', 'GD & HR Manager access only')}</div>
                </div>
              </div>
              <div class="stack gap6">
                ${conf.slice(0, 2).map(t => `
                  <div class="between items-center p-2 ticket-row-hover" style="border-bottom:1px solid var(--line);cursor:pointer;border-radius:4px" data-action="open-ticket" data-id="${t.id}">
                    <div class="row gap8 items-center" style="min-width:0;flex:1">
                      <span class="badge neutral t-code">${esc(t.code || '#TKT')}</span>
                      <span class="small font-medium" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(tx(t.title))}</span>
                    </div>
                    <span class="badge st-red t-micro">${tr('Bảo mật cao', 'Restricted')}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        `;
      },
      wEmergencySign: (cls = '') => {
        const urgent = approvalsNews.filter(n => n.emergency);
        if (!urgent.length) return '';
        return `<section class="dashboard-widget overview-approval-widget overview-approval-urgent ${cls}">
          <div class="dashboard-widget-header"><h3>${icon('alert','sm')} ${esc(tr('Thông báo khẩn cần ký', 'Urgent notices to sign'))}</h3></div>
          <ul class="overview-approval-list">
            ${urgent.map(n => `<li><button type="button" class="overview-approval-row" data-action="open-news" data-id="${esc(n.id)}">
              ${icon('alert','sm')}<strong>${esc(tx(n.title))}</strong>
              <span>${esc(tr('Ký duyệt', 'Review'))}</span>${icon('right','sm')}
            </button></li>`).join('')}
          </ul>
        </section>`;
      },
      wExecutiveReviews: (cls = '', heading = tr('Chờ phê duyệt', 'Pending approvals'), compact = false) => {
        const actions = [
          { n: approvalsNews.filter(n => !n.emergency).length, icon: 'news', action: 'home-primary', label: compact ? tr('Bản tin', 'News') : tr('Bản tin chờ duyệt', 'News to review') },
          { n: approvalsCards.length, icon: 'heartHand', action: 'open-recognition-pending', label: compact ? tr('Thiệp công khai', 'Public cards') : tr('Thiệp công khai chờ duyệt', 'Public cards to review') }
        ].filter(item => item.n);
        if (!actions.length && approvalsNews.some(n => n.emergency)) return '';
        return `<section class="dashboard-widget overview-approval-widget overview-approval-queue ${cls}">
          <div class="dashboard-widget-header"><h3>${icon('shield','sm')} ${esc(heading)}</h3></div>
          ${actions.length ? `<ul class="overview-approval-list">
            ${actions.map(item => `<li><button type="button" class="overview-approval-row" data-action="${item.action}">
              ${icon(item.icon,'sm')}<strong>${esc(item.label)}</strong><span class="overview-approval-count num">${item.n}</span>${icon('right','sm')}
            </button></li>`).join('')}
          </ul>` : `<p class="overview-approval-empty">${esc(tr('Không có mục chờ duyệt.', 'Nothing to review.'))}</p>`}
        </section>`;
      },
      wRecruitPositions: (cls = '') => `
        <div class="dashboard-widget ${cls}">
          <div class="dashboard-widget-header">
            <h3>${icon('users','sm')} ${tr('Kế hoạch Tuyển dụng Trọng điểm', 'Key Open Positions')}</h3>
            <button type="button" class="text-link" data-action="navigate" data-route="recruitment">${S.common.viewAll}</button>
          </div>
          <div class="dashboard-widget-body stack gap8" style="padding:12px 14px">
            ${S.jobs.slice(0, 3).map(j => `
              <div class="between items-center wrap gap8 p-2 ticket-row-hover" style="border-bottom:1px solid var(--line);border-radius:4px">
                <div class="row gap8 items-center wrap">
                  <span class="badge st-blue" style="font-size:11px">${icon('briefcase','sm')} ${esc(tx(j.department))}</span>
                  <strong style="font-size:13px;color:var(--ink)">${esc(tx(j.title))}</strong>
                </div>
                <div class="row gap8 items-center">
                  <span class="badge neutral">${j.openings} ${tr('chỉ tiêu', 'slots')}</span>
                  <span class="caption muted" style="font-size:11px">${tr('Hạn:', 'Due:')} ${esc(j.deadline)}</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `,
      wDeptCardsMini: (cls = '') => {
        const approvedCount = (db.cards || []).filter(c => (c.status || 'approved') === 'approved').length;
        return `
        <div class="dashboard-widget ${cls}">
          <div class="dashboard-widget-header">
            <h3>${icon('heartHand','sm')} ${tr('Hũ cà phê Tri ân Nhà máy', 'Plant Coffee Appreciation Jar')}</h3>
            <button type="button" class="text-link" data-action="navigate" data-route="recognition">${S.recognition.wall}</button>
          </div>
          <div class="dashboard-widget-body stack gap8" style="padding:12px 14px">
            <div class="between items-center p-2" style="background:var(--soft);border-radius:6px;border:1px solid var(--line)">
              <div class="row gap8 items-center">
                <div style="width:32px;height:32px;border-radius:50%;background:var(--st-amber-bg);color:var(--st-amber-fg);display:flex;align-items:center;justify-content:center">
                  ${icon('bean','sm')}
                </div>
                <div>
                  <div class="value num" style="font-size:22px;font-weight:800;line-height:1.1">${approvedCount}</div>
                  <small class="caption muted">${tr('Hạt cà phê đã gửi', 'Coffee beans sent')}</small>
                </div>
              </div>
              <span class="badge st-green">${tr('Gắn kết 92%', '92% Engagement')}</span>
            </div>
            <div class="caption muted text-center" style="font-size:11px">${tr('Lan tỏa văn hóa cảm ơn giữa các tổ chuyền sản xuất', 'Spreading appreciation across workshop teams')}</div>
          </div>
        </div>
      `;
      },
      wApprovalsDept: (cls = '') => widgetRenderers.wExecutiveReviews(cls, tr('Phê duyệt bộ phận', 'Department approvals')),
      wDeptRecognition: (cls = '') => {
        const count = recognitionDepartmentBeans(u.department);
        return `<div class="dashboard-widget ${cls}">
          <div class="dashboard-widget-header">
            <h3>${icon('award','sm')} ${esc(tr('Hũ tri ân bộ phận', 'Department appreciation jar'))}</h3>
            <button type="button" class="text-link" data-action="navigate" data-route="recognition">${esc(S.common.viewAll)}</button>
          </div>
          <div class="dashboard-widget-body"><div class="overview-support-stats overview-support-stats--single"><div class="stat"><div class="value num" data-department-jar>${count} / 40</div><small>${esc(tr('Hạt cà phê', 'Coffee beans'))}</small></div></div></div>
        </div>`;
      },
      wMyReferrals: (cls = '') => {
        const refs = (db.applications || []).filter(a => a.owner === u.id);
        return `
          <div class="dashboard-widget ${cls}">
            <div class="dashboard-widget-header"><h3>${icon('users','sm')} ${tr('Hồ sơ tôi đã giới thiệu', 'My Submitted Referrals')} (${refs.length})</h3></div>
            <div class="dashboard-widget-body stack gap6">
              ${refs.length ? refs.map(a => `<div class="between"><span class="small font-medium">${esc(tx(a.candidate))}</span>${applicationStatusBadge(a)}</div>`).join('') : `<p class="small muted">${tr('Bạn chưa giới thiệu ứng viên nào.', 'You have not referred any candidates yet.')}</p>`}
            </div>
          </div>
        `;
      },
      wNewsPipeline: (cls = '') => {
        const pending = trackedNews.filter(n => n.status === 'pending').length;
        const needsEdit = trackedNews.length - pending;
        return `
        <div class="dashboard-widget ${cls}">
          <div class="dashboard-widget-header"><h3>${icon('news','sm')} ${tr('Theo dõi bản tin', 'News workflow')}</h3><button type="button" class="btn primary" data-action="compose-news">${tr('Soạn tin', 'Compose')}</button></div>
          <div class="dashboard-widget-body stack gap8">
            <div class="overview-support-stats">
              <div class="stat"><div class="value num">${activeNews.length}</div><small>${tr('Đang hiệu lực', 'Active')}</small></div>
              <div class="stat"><div class="value num warning">${pending}</div><small>${S.common.pending}</small></div>
              <div class="stat"><div class="value num danger">${needsEdit}</div><small>${tr('Cần sửa', 'Needs edit')}</small></div>
            </div>
            <button type="button" class="text-link" data-action="overview-admin-news" data-view="pending">${tr('Xem tin chờ duyệt và cần sửa', 'View pending and returned news')}</button>
          </div>
        </div>
        `;
      },
      wExpiringNews: (cls = '') => {
        const end = new Date(ENV.businessDate + 'T00:00:00Z');
        end.setUTCDate(end.getUTCDate() + 7);
        const cutoff = end.toISOString().slice(0, 10);
        const expiring = activeNews.filter(n => n.expires && n.expires <= cutoff).sort((a, b) => a.expires.localeCompare(b.expires));
        return `
        <div class="dashboard-widget ${cls}">
          <div class="dashboard-widget-header"><h3>${icon('clock','sm')} ${tr('Bản tin sắp hết hạn', 'Expiring Announcements')} (${expiring.length})</h3></div>
          <div class="dashboard-widget-body stack gap8">
            ${expiring.length ? expiring.map(n => `
              <div class="between items-center wrap gap8">
                <button type="button" class="text-link" data-action="open-news" data-id="${esc(n.id)}">${esc(tx(n.title))}</button>
                <span class="caption muted">${dateLabel(n.expires)}</span>
              </div>
            `).join('') : `<p class="small muted">${tr('Không có bản tin nào sắp hết hạn trong 7 ngày tới.', 'No announcements expiring in the next 7 days.')}</p>`}
          </div>
        </div>
        `;
      },
      wSystemAccounts: (cls = '') => `
        <div class="dashboard-widget ${cls}">
          <div class="dashboard-widget-header"><h3>${icon('users','sm')} ${tr('Quản lý tài khoản', 'Account Overview')}</h3></div>
          <div class="dashboard-widget-body overview-support-stats overview-support-stats--pair">
            <div class="stat"><div class="value num">${adminAccounts.length}</div><small>${tr('Tổng tài khoản', 'Total accounts')}</small></div>
            <div class="stat"><div class="value num warning">${adminAccounts.filter(p => p.mustChange).length}</div><small>${tr('Cần đổi mật khẩu', 'Reset due')}</small></div>
          </div>
        </div>
      `,
      wPasswordResetReq: (cls = '') => `
        <div class="dashboard-widget ${cls}">
          <div class="dashboard-widget-header"><h3>${icon('lock','sm')} ${tr('Yêu cầu bảo mật', 'Security Controls')}</h3></div>
          <div class="dashboard-widget-body"><button type="button" class="btn ghost w100" data-action="settings" data-tab="admin">${tr('Mở quản trị hệ thống', 'Open system administration')}</button></div>
        </div>
      `,
      wAdminActions: (cls = '') => `
        <div class="dashboard-widget ${cls}">
          <div class="dashboard-widget-header"><h3>${icon('tools','sm')} ${tr('Thao tác quản trị', 'Admin Actions')}</h3></div>
          <div class="dashboard-widget-body row gap8 wrap">
            <button type="button" class="btn primary" data-action="provision">${icon('plus','sm')} ${S.account.provision}</button>
          </div>
        </div>
      `,
      wKioskStorage: () => ''
    };

    const emergencyHtml = widgetRenderers.wEmergencyBanner();

    // Topic panels are scoped to records this role may already see.
    const engineer = role === 'EMPLOYEE_FACTORY' || role === 'ENGINEER';
    const ticketRecords = engineer ? visibleTickets(u).filter(t => t.creator === u.id) : visibleTickets(u);
    const statusRows = [
      [S.tickets.states.new, ticketRecords.filter(t => t.status === 'new' && !t.pendingClosure).length, 'blue'],
      [S.tickets.states.assigned, ticketRecords.filter(t => t.status === 'assigned' && !t.pendingClosure).length, 'violet'],
      [S.tickets.states.progress, ticketRecords.filter(t => t.status === 'progress' && !t.pendingClosure).length, 'amber'],
      [S.tickets.states.waiting, ticketRecords.filter(t => t.status === 'waiting' && !t.pendingClosure).length, 'slate'],
      [S.tickets.waitingRating, ticketRecords.filter(t => t.pendingClosure && t.status !== 'done').length, 'violet'],
      [S.tickets.states.done, ticketRecords.filter(t => t.status === 'done').length, 'green']
    ];
    const barChart = (title, rows) => {
      const maximum = Math.max(1, ...rows.map(row => row[1]));
      const total = rows.reduce((sum, row) => sum + row[1], 0);
      return `<section class="overview-chart ticket-status-chart" aria-label="${esc(title)}">
        <header class="overview-chart-header"><h3>${esc(title)}</h3><span class="overview-chart-total num">${total} ${tr('phiếu', 'cases')}</span></header>
        <div class="overview-chart-rows">${rows.map(([label, value, hue]) => `<div class="overview-chart-row ${value ? '' : 'is-empty'}" style="--chart-status-color:var(--st-${hue}-fg, var(--primary));--chart-status-bg:var(--st-${hue}-bg, var(--soft))">
          <span class="overview-chart-label"><span class="overview-status-dot" aria-hidden="true"></span>${esc(label)}</span>
          <span class="overview-bar-track" aria-hidden="true"><span class="overview-bar" style="width:${value / maximum * 100}%"></span></span>
          <strong class="num">${value}</strong>
        </div>`).join('')}</div>
      </section>`;
    };
    const ticketChart = barChart(tr('Trạng thái phiếu', 'Case Status Overview'), statusRows);
    const recruitChart = () => `<section class="overview-chart recruitment-overview-chart" aria-label="${esc(tr('Hồ sơ theo trạng thái', 'Applications by Status'))}">
      <header class="overview-chart-header"><h3>${tr('Hồ sơ theo trạng thái', 'Applications by Status')}</h3></header>
      ${recruitmentDistributionMarkup(visibleApplications(u))}
    </section>`;
    const openTickets = ticketRecords.filter(t => t.status !== 'done');
    if (typeof isMobileShell === 'function' && isMobileShell()) {
      const myApps = visibleApplications(u);
      const pendingApps = myApps.filter(a => !['hired', 'rejected'].includes(getRecruitStatus(a).id));
      const emgItem = urgentNews[0];
      const emgHtml = emgItem ? `
        <button type="button" class="m-emg-strip" data-action="open-news" data-id="${esc(emgItem.id)}">
          <span class="badge st-red nowrap">${tr('KHẨN', 'URGENT')}</span>
          <span class="m-emg-title">${esc(tx(emgItem.title))}</span>
        </button>
      ` : '';

      const overdueCount = openTickets.filter(t => ticketSla(t).overdue).length;
      const newCount = openTickets.filter(t => t.status === 'new').length;
      const pendingNews = activeNews.filter(n => !(n.readBy || []).includes(u.id));
      const unreadBdays = weekBirthdays(u).length;

      let kpis = [];
      let secTitle = tr('Việc cần xử lý', 'Action items');
      let rowsHtml = '';

      if (role === 'HR_HANDLER' || role === 'HR_MANAGER') {
        kpis = [
          { val: openTickets.filter(t => !t.pendingClosure && ticketSla(t).overdue).length, lbl: tr('Phiếu quá hạn', 'Overdue'), danger: openTickets.some(t => !t.pendingClosure && ticketSla(t).overdue), route: 'tickets' },
          { val: newCount, lbl: tr('Chờ phân loại', 'Triage'), route: 'tickets' },
          { val: pendingApps.length, lbl: tr('Hồ sơ UV', 'Candidates'), route: 'recruitment' }
        ];
        const sorted = sortTickets(openTickets, 'sla', u).slice(0, 5);
        rowsHtml = sorted.map(t => {
          const sla = ticketSla(t);
          const rem = Math.min(sla.remaining, sla.hard);
          const dueTxt = sla.overdue ? overviewSlaDayLabel(rem, true) : t.status === 'waiting' ? tr('Đóng băng', 'Paused') : rem === 0 ? tr('Hôm nay', 'Today') : overviewSlaDayLabel(rem);
          return mFlatRow({
            code: t.code,
            title: tx(t.title),
            badgeHtml: ticketStatusCellBadge(t),
            metaLeft: serviceTypeLabel(t),
            metaRight: t.pendingClosure ? '' : dueTxt,
            urgent: !t.pendingClosure && sla.overdue,
            secure: !!t.anonymous,
            action: 'open-ticket',
            id: t.id
          });
        }).join('');
      } else if (directorOverview) {
        kpis = [
          { val: overdueCount, lbl: tr('Quá hạn SLA', 'SLA Overdue'), danger: overdueCount > 0, route: 'tickets' },
          { val: pendingApps.length, lbl: tr('Hồ sơ UV', 'Candidates'), route: 'recruitment' }
        ];
        secTitle = tr('Phiếu cần theo dõi', 'Cases to monitor');
        rowsHtml = [
          ...openTickets.filter(t => ticketSla(t).overdue || t.anonymous).slice(0, 3).map(t => mFlatRow({
            code: t.code,
            title: tx(t.title),
            badgeHtml: statusBadge(t),
            metaLeft: t.anonymous ? tr('Báo cáo bảo mật', 'Confidential report') : serviceTypeLabel(t),
            metaRight: ticketSla(t).overdue ? overviewSlaDayLabel(ticketSla(t).remaining, true) : '',
            urgent: ticketSla(t).overdue,
            secure: !!t.anonymous,
            action: 'open-ticket',
            id: t.id
          }))
        ].join('');
      } else if (role === 'DIGITAL_ADMIN') {
        const rejectedNews = trackedNews.filter(n => n.status === 'rejected');
        const reviewNews = trackedNews.filter(n => n.status === 'pending');
        kpis = [
          { val: reviewNews.length, lbl: S.common.pending, newsView: 'pending' },
          { val: rejectedNews.length, lbl: tr('Cần sửa', 'Needs edit'), danger: rejectedNews.length > 0, newsView: 'pending' },
          { val: activeNews.length, lbl: tr('Đang hiệu lực', 'Active'), newsView: 'active' }
        ];
        secTitle = tr('Bản tin cần theo dõi', 'Tracked news');
        rowsHtml = [...rejectedNews, ...reviewNews].slice(0, 5).map(n => mFlatRow({
          code: n.docNo || tx(n.category) || tr('TIN', 'NEWS'),
          title: tx(n.title),
          badgeHtml: `<span class="badge ${n.status === 'rejected' ? 'st-red' : 'st-amber'}">${n.status === 'rejected' ? tr('Cần sửa', 'Needs edit') : S.common.pending}</span>`,
          metaLeft: dateLabel(n.published || n.effective),
          action: 'open-news',
          id: n.id
        })).join('');
      } else if (role === 'SUPER_ADMIN') {
        const mustReset = adminAccounts.filter(p => p.mustChange);
        kpis = [
          { val: adminAccounts.length, lbl: tr('Tài khoản', 'Accounts'), settingsTab: 'admin' },
          { val: mustReset.length, lbl: tr('Đổi mật khẩu', 'Reset due'), danger: mustReset.length > 0, settingsTab: 'admin' },
          { val: (db.documents || []).length, lbl: tr('Văn bản', 'Policies'), route: 'library' }
        ];
        secTitle = tr('Quản trị hệ thống', 'System Administration');
        rowsHtml = [
          mFlatRow({ iconLeft: 'plus', title: tr('Cấp tài khoản mới', 'Provision new account'), metaLeft: tr('Tạo tài khoản nhân sự & kỹ sư', 'Create engineer & staff logins'), action: 'provision' }),
          mFlatRow({ iconLeft: 'shield', title: tr('Phân quyền', 'Permissions'), metaLeft: tr('Xem quyền theo vai trò', 'View permissions by role'), action: 'settings', extraAttr: 'data-tab="rbac"' }),
          ...mustReset.slice(0, 3).map(p => mFlatRow({
            code: p.id,
            title: tx(p.name),
            badgeHtml: `<span class="badge st-amber">${tr('Đổi MK', 'Reset')}</span>`,
            metaLeft: esc(generalRoleTitle(p)),
            action: 'settings',
            extraAttr: 'data-tab="admin"'
          }))
        ].join('');
      } else {
        // EMPLOYEE_FACTORY, ENGINEER, DEPT_MANAGER
        kpis = [
          { val: openTickets.length, lbl: tr('Phiếu đang mở', 'Open cases'), route: 'tickets' },
          ...(!departmentOverview ? [{ val: pendingNews.length, lbl: tr('Tin chưa đọc', 'Unread news'), route: 'news' }] : []),
          { val: unreadBdays, lbl: tr('Sinh nhật tuần', 'Birthdays this week'), route: 'birthday' }
        ];
        if (!engineer) {
          secTitle = openTickets.length ? tr('Phiếu & Tin mới nhất', 'Cases & Latest Updates') : tr('Cập nhật dành cho bạn', 'Updates for you');
          rowsHtml = [
            ...openTickets.slice(0, 3).map(t => {
              const sla = ticketSla(t);
              return mFlatRow({
                code: t.code,
                title: tx(t.title),
                badgeHtml: statusBadge(t),
                metaLeft: serviceTypeLabel(t),
                metaRight: sla.overdue ? overviewSlaDayLabel(sla.remaining, true) : overviewSlaDayLabel(sla.remaining),
                urgent: sla.overdue,
                action: 'open-ticket',
                id: t.id
              });
            }),
            ...(departmentOverview ? [] : (db.news || []).filter(n => n.status === 'pending' && canApproveNews(n, u)).slice(0, 2)).map(n => mFlatRow({
              code: tr('CHỜ DUYỆT', 'REVIEW'),
              title: tx(n.title),
              badgeHtml: `<span class="badge st-amber">${tr('Duyệt tin', 'Approve')}</span>`,
              metaLeft: tx(personName(n.author)),
              action: 'open-news',
              id: n.id
            })),
            ...pendingNews.filter(n => !n.emergency).slice(0, 2).map(n => mFlatRow({
              code: tx(n.category) || tr('BẢN TIN', 'NEWS'),
              title: tx(n.title),
              metaLeft: dateLabel(n.published || n.effective),
              action: 'open-news',
              id: n.id
            })),
            mFlatRow({ iconLeft: 'coffee', title: tr('Hỏi Crema AI về an toàn & PCCC', 'Ask Crema AI about Safety & Fire'), metaLeft: tr('Tra cứu nhanh quy định nhà máy', 'Instant policy & SOP lookup'), action: 'navigate', extraAttr: 'data-route="chatbot"' })
          ].join('');
        }
      }

      const actionsHtml = [
        role === 'DIGITAL_ADMIN'
          ? `<button type="button" class="m-icon-btn" data-action="compose-news" aria-label="${esc(tr('Soạn tin', 'Compose news'))}">${icon('compose', 'sm')}</button>`
          : role === 'SUPER_ADMIN'
            ? ''
            : `<button type="button" class="m-icon-btn" data-action="new-ticket" aria-label="${esc(S.tickets.create)}">${icon('plus', 'sm')}</button>`
      ].filter(Boolean).join('');

      const kpiStrip = `<div class="m-kpi-strip">
        ${kpis.map(k => `
          <button type="button" class="m-kpi-cell m-kpi-btn" ${k.newsView ? `data-action="overview-admin-news" data-view="${esc(k.newsView)}"` : k.settingsTab ? `data-action="settings" data-tab="${esc(k.settingsTab)}"` : `data-action="navigate" data-route="${esc(k.route)}"`}>
            <span class="m-kpi-val num ${k.danger ? 'is-danger' : ''}">${esc(String(k.val))}</span>
            <span class="m-kpi-lbl">${esc(k.lbl)}</span>
          </button>
        `).join('')}
      </div>`;

      if (engineer) {
        const needsSender = t => t.status === 'waiting' || t.pendingClosure;
        const myTicketRows = [...openTickets].sort((a, b) => Number(!!needsSender(b)) - Number(!!needsSender(a))).slice(0, 3).map(t => mFlatRow({
          code: t.code,
          title: tx(t.title),
          badgeHtml: ticketStatusCellBadge(t),
          action: 'open-ticket',
          id: t.id
        })).join('');
        const myNewsRows = pendingNews.filter(n => !n.emergency).slice(0, 2).map(n => mFlatRow({
          title: tx(n.title),
          metaLeft: esc(dateLabel(n.published || n.effective)),
          action: 'open-news',
          id: n.id
        })).join('');
        return `
          <div class="m-page m-engineer-home">
            ${mTopbar({ title: S.nav.home, actionsHtml })}
            <div class="m-engineer-stack">
              ${emgHtml}
              ${kpiStrip}
              <section class="m-engineer-tickets" aria-labelledby="m-engineer-ticket-title">
                <div class="m-engineer-section-head">
                  <h2 id="m-engineer-ticket-title">${esc(S.tickets.my)}</h2>
                  <button type="button" class="text-link" data-action="navigate" data-route="tickets">${esc(S.common.viewAll)}</button>
                </div>
                <div class="m-flat-list">
                  ${myTicketRows || `<p class="m-engineer-empty">${tr('Không có phiếu đang mở', 'No open cases')}</p>`}
                </div>
              </section>
              <button type="button" class="m-engineer-crema" data-action="navigate" data-route="chatbot">
                <span class="m-engineer-crema-mark" aria-hidden="true">${icon('coffee', 'sm')}</span>
                <span>${tr('Hỏi Crema', 'Ask Crema')}</span>
                <span class="m-engineer-crema-end" aria-hidden="true">${icon('right', 'xs')}</span>
              </button>
              <section class="m-engineer-news" aria-labelledby="m-engineer-news-title">
                <div class="m-engineer-section-head">
                  <h2 id="m-engineer-news-title">${tr('Tin tức', 'News')}</h2>
                  <button type="button" class="text-link" data-action="navigate" data-route="news">${esc(S.common.viewAll)}</button>
                </div>
                <div class="m-engineer-news-list">
                  ${myNewsRows || `<p class="m-engineer-empty">${tr('Không có tin mới', 'No unread news')}</p>`}
                </div>
              </section>
            </div>
          </div>`;
      }

      return `
        <div class="m-page">
          ${mTopbar({ title: S.nav.home, actionsHtml })}
          ${emgHtml}
          ${hasApprovalsOverview ? `<div class="overview-mobile-approvals">
            ${directorOverview ? widgetRenderers.wEmergencySign() + widgetRenderers.wExecutiveReviews() : widgetRenderers.wApprovalsDept()}
          </div>` : ''}
          ${kpiStrip}
          <div class="m-section-gap"></div>
          <div class="m-section-head">
            <h3>${esc(secTitle)}</h3>
            <button type="button" class="text-link" ${role === 'SUPER_ADMIN' ? 'data-action="settings" data-tab="admin"' : role === 'DIGITAL_ADMIN' ? 'data-action="overview-admin-news" data-view="pending"' : 'data-action="navigate" data-route="tickets"'}>${S.common.viewAll}</button>
          </div>
          <div class="m-flat-list">
            ${rowsHtml || mEmptyState({ iconName: 'checkCircle', title: tr('Mọi tác vụ đã hoàn tất', 'All caught up') })}
          </div>
        </div>
      `;
    }
    const leadershipMetrics = directorOverview ? [
      [tr('Phiếu đang mở', 'Open cases'), openTickets.length],
      [tr('Hồ sơ đang xử lý', 'Active candidates'), visibleApplications(u).filter(a => !['hired', 'rejected'].includes(getRecruitStatus(a).id)).length]
    ] : null;
    const directorTopics = directorOverview ? [
      {
        label: tr('Phê duyệt & Phiếu', 'Approvals & Cases'),
        workspace: `<div class="overview-director-workspace">
          <div class="overview-director-main">
            <div class="overview-director-actions">
              ${widgetRenderers.wEmergencySign('overview-detail')}
              ${widgetRenderers.wExecutiveReviews('overview-detail', tr('Chờ phê duyệt', 'Pending approvals'), true)}
            </div>
            ${widgetRenderers.wConfidentialMini('overview-detail overview-confidential-cases')}
          </div>
          <div class="overview-director-context">
            ${ticketChart}
            <dl class="overview-leadership-metrics" aria-label="${esc(tr('Chỉ số tổng quan', 'Overview metrics'))}">
              ${leadershipMetrics.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd class="num">${value}</dd></div>`).join('')}
            </dl>
          </div>
        </div>`
      },
      { label: S.nav.recruitment, chart: recruitChart(), detail: widgetRenderers.wRecruitPositions('overview-detail') }
    ] : null;
    const isHrOverview = ['HR_HANDLER', 'HR_MANAGER'].includes(role);
    const hrOverviewTopics = isHrOverview ? [
      {
        label: S.nav.tickets,
        chart: ticketChart,
        primary: widgetRenderers.wPriorityQueue('overview-detail'),
        detail: role === 'HR_MANAGER' ? widgetRenderers.wConfidentialMini('overview-detail overview-confidential-cases') : ''
      },
      {
        label: S.nav.recruitment,
        chart: '',
        detail: widgetRenderers.wRecruitFunnel('overview-detail') + ((db.applications || []).some(application => canConfirmTrial(application, u)) ? widgetRenderers.wProbationVerify('overview-detail') : '')
      }
    ] : null;
    const topics = engineer ? [
      { label: S.tickets.my, chart: ticketChart, detail: widgetRenderers.wMyTickets('overview-detail', true) },
      {
        label: tr('Tin tức & Gắn kết', 'News & engagement'),
        chart: '',
        detail: `<div class="overview-community">
          ${widgetRenderers.wNewsMini('overview-detail overview-community-news', true)}
          <div class="overview-details overview-community-side">
            ${widgetRenderers.wMyCards('overview-detail overview-community-recognition', true)}
            ${widgetRenderers.wBirthdayToday('overview-detail overview-community-birthday', true)}
          </div>
        </div>`
      }
    ] : isHrOverview ? hrOverviewTopics : directorTopics;
    if (topics) {
      return `<div class="dashboard-page overview-topics ${engineer ? 'dashboard-engineer' : 'dashboard-' + role.toLowerCase()}">
        ${emergencyHtml}
        <div class="overview-layout">
          <div class="overview-main">
            <div class="overview-tabs" role="radiogroup" aria-label="${esc(tr('Chủ đề tổng quan', 'Overview topics'))}">
              ${topics.map((topic, i) => `<input type="radio" name="overview-topic" id="overview-topic-${i}" ${i === 0 ? 'checked' : ''}><label for="overview-topic-${i}">${esc(topic.label)}</label>`).join('')}
              ${topics.map((topic, i) => `<div class="overview-topic-panel overview-panel-${i}">${topic.workspace || (isHrOverview && i === 0 ? `<div class="overview-priority">${topic.primary}</div><div class="overview-ticket-side">${topic.chart}${topic.detail ? `<div class="overview-details">${topic.detail}</div>` : ''}</div>` : `${topic.chart}<div class="overview-details">${topic.detail}</div>`)}</div>`).join('')}
            </div>
          </div>
          ${engineer ? `<aside class="overview-aside">${widgetRenderers.wShortcuts('overview-detail')}</aside>` : ''}
        </div>
      </div>`;
    }

    return `
      <div class="dashboard-page${departmentOverview ? ' dashboard-dept_manager' : ''}">
        <div class="dashboard-grid-v2">
          ${emergencyHtml}
          ${cfg.widgets.map(wId => (widgetRenderers[wId] ? widgetRenderers[wId]('g-span-6') : '')).join('')}
        </div>
      </div>
    `;
  }

  /* === CARD DESIGNER COMPONENT (FREESTYLE, TEMPLATE FULL, MANUAL) === */
