// Recruitment overview presentation only; actions use the existing dispatcher.
function renderRecruitOverviewCriteria(job) {
  const items = [
    ['briefcase', job.field, tr('Chuyên môn', 'Specialty')],
    ['pin', job.workLocation, tr('Địa điểm', 'Location')],
    ['book', job.educationReq, tr('Bằng cấp', 'Qualification')]
  ].filter(([, value]) => value);
  if (!items.length) return '';
  return `<ul class="recruit-overview-criteria" role="list">
    ${items.map(([iconName, value, label]) => `<li>
      <span aria-hidden="true" class="recruit-overview-criteria-icon">${icon(iconName,'xs')}</span>
      <span><span class="sr-only">${esc(label)}: </span>${esc(tx(value))}</span>
    </li>`).join('')}
  </ul>`;
}

function renderRecruitOverviewPosition(job, index, applicants, hired) {
  const closed = isJobExpired(job);
  const status = closed ? (job.status === 'closed' ? tr('Đã đóng', 'Closed') : S.recruitment.expired) : tr('Đang mở', 'Open');
  return `<button type="button" class="recruit-overview-position" data-action="open-job-detail" data-index="${index}">
    <span class="recruit-overview-position-header">
      <strong>${esc(tx(job.title))}</strong>
      <span class="badge ${closed ? 'st-slate' : 'st-green'}">${icon(closed ? 'clock' : 'check', 'xs')}${esc(status)}</span>
    </span>
    <span class="recruit-overview-position-meta">
      <span>${esc(tx(job.department))}</span>
      ${job.deadline ? `<span>${tr('Hạn', 'Due')} <span class="num">${esc(job.deadline)}</span></span>` : ''}
    </span>
    <span class="recruit-overview-position-stats">
      <span><strong class="num">${applicants}</strong> ${tr('hồ sơ', applicants === 1 ? 'applicant' : 'applicants')}</span>
      <span>${tr('Đã tuyển', 'Hired')} <strong class="num">${hired}/${job.openings || 1}</strong></span>
    </span>
  </button>`;
}
