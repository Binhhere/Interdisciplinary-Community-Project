  function renderRecognitionReportPage() {
    const u=currentUser();
    if(!isLeadOrHead(u)) return heading(tr('Báo cáo Ghi nhận', 'Recognition Report'))+empty();
    const cards = db.cards;
    const sentCount = cards.length;
    const publicCount = cards.filter(c=>c.visibility==='public').length;
    const privateCount = cards.filter(c=>c.visibility==='private').length;

    // Aggregate by Department
    const deptStats = {};
    db.people.forEach(p=>{
      if(!deptStats[p.department]) deptStats[p.department] = { dept: p.department, sent: 0, received: 0 };
    });
    cards.forEach(c=>{
      const s = person(c.sender), r = person(c.recipient);
      if(s&&deptStats[s.department]) deptStats[s.department].sent++;
      if(r&&deptStats[r.department]) deptStats[r.department].received++;
    });
    const depts = Object.values(deptStats).sort((a,b)=>(b.sent+b.received)-(a.sent+a.received));
    const maxVal = Math.max(1, ...depts.map(d=>d.sent+d.received));

    // Aggregate by Core Value
    const valCounts = [0,0,0,0];
    cards.forEach(c=>{ if(c.value>=0&&c.value<=3) valCounts[c.value]++; });
    const totalVals = Math.max(1, valCounts.reduce((a,b)=>a+b, 0));
    const valColors = ['#5D4037','#2E7D32','#C5A059','#C8102E'];

    // Put values outside the plot so labels stay readable at narrow widths.
    const departmentBars = (rows) => `<ol class="rec-department-bars">${rows.map(d => {
      const total = d.sent + d.received;
      return `<li>
        <div class="rec-dept-values"><strong>${esc(tx(d.dept))}</strong><span class="num"><b>${total}</b> · ${d.sent} ${tr('gửi','sent')} / ${d.received} ${tr('nhận','recv')}</span></div>
        <div class="rec-bar-track" aria-hidden="true"><i style="width:${total/maxVal*100}%"></i></div>
      </li>`;
    }).join('')}</ol>`;

    // Donut chart SVG
    const circumference = 377; // 2 * PI * 60
    let accum = 0;
    const donutSlices = valCounts.map((count,i)=>{
      const len = (count / totalVals) * circumference;
      const slice = `<circle cx="100" cy="100" r="60" fill="none" stroke="${valColors[i]}" stroke-width="26" stroke-dasharray="${len} ${circumference}" stroke-dashoffset="${-accum}" transform="rotate(-90 100 100)"/>`;
      accum += len;
      return slice;
    }).join('');

    const donutSvg = `<div class="row gap24 wrap" style="align-items:center;justify-content:center">
      <svg width="200" height="200" viewBox="0 0 200 200" aria-label="${esc(tr('Biểu đồ tỷ lệ giá trị cốt lõi', 'Core values breakdown chart'))}">
        ${donutSlices}
        <text x="100" y="96" text-anchor="middle" font-size="24" font-weight="800" fill="var(--ink)" font-family="inherit">${sentCount}</text>
        <text x="100" y="116" text-anchor="middle" font-size="11" fill="var(--muted)" font-family="inherit">${tr('TỔNG THIỆP', 'TOTAL CARDS')}</text>
      </svg>
      <div class="stack-sm">
        ${S.recognition.values.map((v,i)=>`<div class="row gap8">
          <span style="width:12px;height:12px;border-radius:2px;background:${valColors[i]}"></span>
          <span class="small ink"><strong>${v}</strong>: ${valCounts[i]} ${tr('thiệp', 'cards')} (${Math.round(valCounts[i]/totalVals*100)}%)</span>
        </div>`).join('')}
      </div>
    </div>`;

    if (typeof isMobileShell === 'function' && isMobileShell()) {
      const nonZeroDepts = depts.filter(d => (d.sent + d.received) > 0);
      const topDepts = nonZeroDepts.length ? nonZeroDepts : depts.slice(0, 4);
      return `
        <div class="m-page">
          ${mSubpageHeader({
            title: tr('Báo cáo Tri ân', 'Recognition Report'),
            fallback: 'recognition',
            rightHtml: `<button type="button" class="m-icon-btn" data-action="export-recognition-csv" aria-label="${esc(tr('Xuất CSV', 'Export CSV'))}">${icon('download', 'sm')}</button>`
          })}
          <div class="m-kpi-strip">
            <div class="m-kpi-cell"><span class="m-kpi-val num">${sentCount}</span><span class="m-kpi-lbl">${tr('Tổng thiệp', 'Total')}</span></div>
            <div class="m-kpi-cell"><span class="m-kpi-val num is-success">${publicCount}</span><span class="m-kpi-lbl">${tr('Công khai', 'Public')}</span></div>
            <div class="m-kpi-cell"><span class="m-kpi-val num">${privateCount}</span><span class="m-kpi-lbl">${tr('Riêng tư', 'Private')}</span></div>
          </div>
          <div class="m-sub-body stack gap14">
            <section class="panel panel-pad">
              <h3 style="font-size:15px;margin:0 0 12px">${tr('Thiệp theo Phòng ban', 'Cards by Department')}</h3>
              ${departmentBars(topDepts)}
            </section>
            <section class="panel panel-pad">
              <h3 style="font-size:15px;margin:0 0 12px">${tr('Theo Giá trị cốt lõi', 'By Core Value')}</h3>
              ${donutSvg}
            </section>
          </div>
        </div>
      `;
    }

    return `<div class="form-page-wrap" style="max-width:1080px">
      <div class="nav-back-row">
        <div>
          <h1>${tr('Báo cáo Ghi nhận & Tri ân', 'Recognition & Appreciation Report')}</h1>
        </div>
        <div class="row gap12">
          ${btn(S.common.back,'back-to-recognition','left')}
          ${btn(tr('Xuất CSV', 'Export CSV'),'export-recognition-csv','download','primary')}
        </div>
      </div>

      <div class="stats recognition-report-stats">
        <div class="stat"><div class="value num">${sentCount}</div><small>${tr('Tổng thiệp gửi', 'Total Cards Sent')}</small></div>
        <div class="stat"><div class="value num" style="color:var(--success)">${publicCount}</div><small>${tr('Thiệp công khai', 'Public Wall Cards')}</small></div>
        <div class="stat"><div class="value num" style="color:var(--warn-text)">${privateCount}</div><small>${tr('Thiệp riêng tư', 'Private Cards')}</small></div>
        <div class="stat"><div class="value num">${esc(tx(depts[0]?.dept||'N/A'))}</div><small>${tr('Phòng ban dẫn đầu', 'Top Department')}</small></div>
      </div>

      <div class="report-grid">
        <div class="report-panel">
          <h3>${tr('Số lượng thiệp theo Phòng ban', 'Cards by Department')}</h3>
          ${departmentBars(depts)}
        </div>
        <div class="report-panel">
          <h3>${tr('Phân bổ theo Giá trị cốt lõi', 'Core Values Distribution')}</h3>
          ${donutSvg}
        </div>
      </div>

      <section class="mt32">
        <div class="section-heading"><h3>${tr('Danh sách chi tiết thiệp gần đây', 'Recent Cards Breakdown')}</h3></div>
        <div class="table-wrap">
          <table class="senior-table">
            <thead><tr><th>${tr('Thời gian', 'Date')}</th><th>${tr('Người gửi', 'Sender')}</th><th>${tr('Người nhận', 'Recipient')}</th><th>${tr('Giá trị', 'Core Value')}</th><th>${tr('Chế độ', 'Mode')}</th><th>${tr('Hình thức', 'Visibility')}</th></tr></thead>
            <tbody>
              ${cards.slice(0,10).map(c=>`<tr>
                <td data-label="${tr('Thời gian', 'Date')}" class="num">${shortDate(c.date)}</td>
                <td data-label="${tr('Người gửi', 'Sender')}">${esc(personName(c.sender))} <small class="muted">(${esc(tx(person(c.sender)?.department||''))})</small></td>
                <td data-label="${tr('Người nhận', 'Recipient')}">${esc(personName(c.recipient))} <small class="muted">(${esc(tx(person(c.recipient)?.department||''))})</small></td>
                <td data-label="${tr('Giá trị', 'Core Value')}"><span class="badge neutral">${S.recognition.values[c.value]}</span></td>
                <td data-label="${tr('Chế độ', 'Mode')}"><span class="caption">${c.design?.mode==='freestyle'?tr('Tự vẽ','Freehand'):c.design?.mode==='manual'?tr('Tự phối','Custom'):tr('Mẫu chuẩn','Template')}</span></td>
                <td data-label="${tr('Hình thức', 'Visibility')}"><span class="badge ${c.visibility==='public'?'st-green':'neutral'}">${c.visibility==='public'?S.common.public:S.common.private}</span></td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>`;
  }

  function exportRecognitionCsv() {
    const u=currentUser();if(!isLeadOrHead(u))return toast(S.common.denied,true);
    const rows=[
      [tr('# iLD Coffee Vietnam - Bao cao Ghi nhan & Tri an', '# iLD Coffee Vietnam - Recognition & Appreciation Report')],
      [tr('Ngay xuat', 'Export Date'), dateLabel(ENV.businessDate)],
      [tr('Nguoi xuat', 'Exported By'), tx(u.name) + ' (' + generalRoleTitle(u) + ')'],
      [],
      [tr('=== THONG KE THEO PHONG BAN ===', '=== DEPARTMENT STATS ===')],
      [tr('Phong ban', 'Department'), tr('So thiep gui', 'Cards Sent'), tr('So thiep nhan', 'Cards Received'), tr('Tong cong', 'Total')]
    ];

    const deptStats = {};
    db.people.forEach(p=>{ if(!deptStats[p.department]) deptStats[p.department] = { sent: 0, received: 0 }; });
    db.cards.forEach(c=>{
      const s = person(c.sender), r = person(c.recipient);
      if(s&&deptStats[s.department]) deptStats[s.department].sent++;
      if(r&&deptStats[r.department]) deptStats[r.department].received++;
    });
    Object.entries(deptStats).forEach(([dept, st])=>{
      rows.push([tx(dept), st.sent, st.received, st.sent + st.received]);
    });

    rows.push([], [tr('=== CHI TIET TUNG THIEP ===', '=== CARD DETAILS ===')], [tr('Ma thiep', 'Card ID'), tr('Ngay gui', 'Date'), tr('Nguoi gui', 'Sender'), tr('Phong ban gui', 'Sender Dept'), tr('Nguoi nhan', 'Recipient'), tr('Phong ban nhan', 'Recipient Dept'), tr('Gia tri cot loi', 'Core Value'), tr('Che do thiet ke', 'Design Mode'), tr('Hinh thuc', 'Visibility'), tr('Trang thai', 'Status'), tr('Loi nhan', 'Message')]);
    db.cards.forEach(c=>{
      const s = person(c.sender), r = person(c.recipient);
      rows.push([
        c.id,
        c.date,
        personName(c.sender),
        tx(s?.department||''),
        personName(c.recipient),
        tx(r?.department||''),
        S.recognition.values[c.value]||'',
        c.design?.mode||'template',
        c.visibility==='public'?S.common.public:S.common.private,
        c.status,
        tx(c.message)
      ]);
    });

    const csv = rows.map(r=>r.map(v=>{
      let str = String(v??'');
      if(/^[=+@\-\t\r]/.test(str)) str = "'" + str;
      return '"' + str.replace(/"/g, '""') + '"';
    }).join(',')).join('\r\n');

    downloadBlob(new Blob(['\ufeff', csv], {type:'text/csv;charset=utf-8'}), tr('iLD_Bao-cao-Ghi-nhan_2026-11-02.csv', 'iLD_Recognition-Report_2026-11-02.csv'));
    toast(tr('Đã xuất báo cáo CSV ghi nhận thành công.', 'Recognition CSV exported successfully.'));
  }
  function reactCard(id,kind) {const c=db.cards.find(c=>c.id===id),u=currentUser();if(!c||!canReadCard(c,u)||c.visibility!=='public'||!['hearts','claps'].includes(kind))return toast(S.common.denied,true);const list=c[kind],i=list.indexOf(u.id);if(i>=0)list.splice(i,1);else list.push(u.id);persist();renderPage(true);}
  function queueReveal(card,delay) {const id=card.dataset.card;if(frostTimers.has(id))clearTimeout(frostTimers.get(id));const guard=epoch;frostTimers.set(id,setTimeout(()=>{frostTimers.delete(id);if(guard===epoch)revealCard(id);},delay));}
  function cancelReveal(card) {const id=card?.dataset.card;if(!id)return;clearTimeout(frostTimers.get(id));frostTimers.delete(id);}
  function revealCard(id) {
    const c=db?.cards.find(c=>c.id===id),u=currentUser();
    if(!c||!u||!canReadCard(c,u)||c.recipient!==u.id||c.sender===u.id||c.opened.includes(u.id))return;
    c.opened.push(u.id);persist();
    const el=$('#card-'+id);
    if(el){
      const content=$('.frost-content',el), cover=$('.frost-overlay',el);
      const keyboardFocus=!!cover && document.activeElement===cover && cover.matches(':focus-visible');
      el.classList.remove('frosted');el.classList.add('revealed');
      if(content){
        content.removeAttribute('aria-hidden');content.inert=false;
        if(keyboardFocus){content.tabIndex=-1;content.focus({preventScroll:true});}
      }
      if(cover){cover.setAttribute('aria-hidden','true');cover.tabIndex=-1;later(()=>cover.remove(),350);}
    }
    playSound('ting');
  }

  document.addEventListener('input', (event) => {
    const control = event.target.closest('[data-action]');
    if (!control || control.disabled) return;
    const action = control.dataset.action;
    if (action === 'set-sound-vol') {
      const val = Number(control.value) / 100;
      Settings.set('sound.volume', val);
      const label = control.closest('.setting-row')?.querySelector('.setting-label');
      if (label) label.textContent = tr(`Âm lượng (${control.value}%)`, `Volume (${control.value}%)`);
    } else if (action === 'search-library') {
      state.librarySearch = control.value;
      const grid = document.querySelector('.doc-library-grid');
      if (grid) {
        const activeTab = state.libraryTab || 'valid';
        const q = (state.librarySearch || '').toLowerCase().trim();
        const allDocs = db.documents || [];
        let displayed = allDocs;
        if (activeTab === 'valid') displayed = allDocs.filter(d => docStatus(d) === 'valid');
        else if (activeTab === 'expired') displayed = allDocs.filter(d => docStatus(d) === 'expired');
        if (q) displayed = displayed.filter(d => d.title.toLowerCase().includes(q) || tx(d.title).toLowerCase().includes(q) || d.id.toLowerCase().includes(q));
        grid.innerHTML = displayed.map(d => {
          const st = docStatus(d);
          const isExp = st === 'expired';
          return `
            <div class="doc-card ${isExp?'expired':''}" data-action="read-document" data-id="${d.id}">
              <div class="row between items-center">
                <span class="badge ${isExp?'st-red':'st-green'}">
                  ${icon(isExp?'lock':'checkCircle','sm')} ${isExp?tr('Hết hiệu lực','Expired'):tr('Còn hiệu lực','Active')}
                </span>
                <span class="num small muted">${d.id}</span>
              </div>
              <h4 class="doc-card-title">${esc(tx(d.title))}</h4>
              <p class="small muted" style="overflow-wrap:anywhere">${esc(d.name)}</p>
              <div class="row between items-center mt-2 small muted">
                <span>${dateLabel(d.effective)} – ${dateLabel(d.expires)}</span>
                ${icon('arrow','sm')}
              </div>
            </div>
          `;
        }).join('') || empty();
      }
    }
  });

  document.addEventListener('change', (event) => {
    const control = event.target.closest('[data-action]');
    if (!control || control.disabled) return;
    const action = control.dataset.action;
    if (action === 'set-sound-ev') {
      const evName = control.dataset.event;
      if (evName) {
        const cur = Settings.get('sound.events') || {};
        cur[evName] = control.checked;
        Settings.set('sound.events', { ...cur });
      }
    }
  });


  const mayRemember = (mode, checked) => !mode.kiosk && !!checked;

