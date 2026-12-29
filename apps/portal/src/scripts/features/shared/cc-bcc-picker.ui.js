// === SHARED CC / BCC RECIPIENT PICKER (WAVE 0 SCAFFOLD) ===
(function () {
  function uniqueIds(list, excludeSet) {
    const out = [];
    const seen = new Set(excludeSet || []);
    (Array.isArray(list) ? list : []).forEach(raw => {
      const id = String(raw || '').trim();
      if (!id || seen.has(id)) return;
      seen.add(id);
      out.push(id);
    });
    return out;
  }

  function resolvePeople(opts) {
    if (Array.isArray(opts?.people)) return opts.people;
    if (typeof db !== 'undefined' && Array.isArray(db?.people)) return db.people;
    return [];
  }

  function personLabel(p) {
    const name = typeof tx === 'function' ? tx(p.name || p.id) : (p.name || p.id);
    const dept = p.department ? (typeof tx === 'function' ? tx(p.department) : p.department) : '';
    return dept ? `${name} · ${dept}` : name;
  }

  function renderChipList(ids, peopleById, group) {
    if (!ids.length) {
      const emptyLabel = (typeof S !== 'undefined' && S.ccBcc?.empty) || 'Chưa chọn người nhận phụ.';
      return `<span class="cc-bcc-empty">${esc(emptyLabel)}</span>`;
    }
    const rmLabel = (typeof S !== 'undefined' && S.ccBcc?.remove) || 'Gỡ';
    return ids.map(id => {
      const p = peopleById.get(id);
      const label = p ? personLabel(p) : id;
      return `
        <span class="cc-bcc-chip ${group === 'bcc' ? 'is-bcc' : ''}" data-user-id="${esc(id)}">
          <span class="cc-bcc-chip-text">${esc(label)}</span>
          <button type="button" class="cc-bcc-chip-remove" data-action="cc-bcc-remove" data-group="${esc(group)}" data-user-id="${esc(id)}" aria-label="${esc(rmLabel)} ${esc(label)}">${icon('close', 'xs')}</button>
        </span>
      `;
    }).join('');
  }

  function renderGroupMarkup({ idPrefix, group, label, inputName, selectedIds, availablePeople, peopleById, isBcc }) {
    const selectId = `${idPrefix}-${group}-select`;
    const placeholder = (typeof S !== 'undefined' && S.ccBcc?.addPlaceholder) || 'Chọn đồng nghiệp…';
    const addLabel = (typeof S !== 'undefined' && S.ccBcc?.addBtn) || 'Thêm';
    const options = availablePeople.map(p => `<option value="${esc(p.id)}">${esc(personLabel(p))}</option>`).join('');
    return `
      <div class="cc-bcc-group" data-cc-bcc-group="${esc(group)}">
        <div class="cc-bcc-head">
          <label for="${esc(selectId)}" class="cc-bcc-label">
            ${isBcc ? icon('lock', 'xs') : icon('users', 'xs')}
            <span>${esc(label)}</span>
          </label>
          <span class="cc-bcc-count num" data-cc-bcc-count="${esc(group)}">${selectedIds.length}</span>
        </div>
        <div class="cc-bcc-controls">
          <select id="${esc(selectId)}" class="cc-bcc-select" data-cc-bcc-select="${esc(group)}">
            <option value="">${esc(placeholder)}</option>
            ${options}
          </select>
          <button type="button" class="btn ghost sm cc-bcc-add-btn" data-action="cc-bcc-add" data-group="${esc(group)}">${icon('plus', 'xs')}<span>${esc(addLabel)}</span></button>
        </div>
        <div class="cc-bcc-chips" data-cc-bcc-chips="${esc(group)}">${renderChipList(selectedIds, peopleById, group)}</div>
        <input type="hidden" name="${esc(inputName)}" value="${esc(selectedIds.join(','))}" data-cc-bcc-input="${esc(group)}">
      </div>
    `;
  }

  function renderCcBccPicker(opts = {}) {
    const idPrefix = String(opts.idPrefix || 'ccbcc').replace(/[^a-zA-Z0-9_-]/g, '');
    const fieldPrefix = String(opts.fieldPrefix || '');
    const ccName = `${fieldPrefix}cc`;
    const bccName = `${fieldPrefix}bcc`;
    const allowBcc = opts.allowBcc !== false;
    const disabled = Boolean(opts.disabled);
    const compact = Boolean(opts.compact);

    if (disabled) {
      const reason = opts.disabledReason || (typeof S !== 'undefined' && S.ccBcc?.disabledSecret) || 'Chế độ bí mật không áp dụng CC/BCC.';
      return `
        <div class="cc-bcc-picker is-disabled${compact ? ' is-compact' : ''}" data-cc-bcc-picker data-field-prefix="${esc(fieldPrefix)}">
          <div class="cc-bcc-disabled-note">${icon('lock', 'sm')}<span>${esc(reason)}</span></div>
          <input type="hidden" name="${esc(ccName)}" value="" data-cc-bcc-input="cc">
          ${allowBcc ? `<input type="hidden" name="${esc(bccName)}" value="" data-cc-bcc-input="bcc">` : ''}
        </div>
      `;
    }

    const me = typeof currentUser === 'function' ? currentUser() : null;
    const excludeSet = new Set(Array.isArray(opts.excludeIds) ? opts.excludeIds.map(String) : (me?.id ? [me.id] : []));
    const allPeople = resolvePeople(opts).filter(p => p && p.id && !excludeSet.has(String(p.id)));
    const peopleById = new Map(allPeople.map(p => [String(p.id), p]));

    const ccIds = uniqueIds(opts.cc, excludeSet).filter(id => peopleById.has(id));
    const bccExclude = new Set([...excludeSet, ...ccIds]);
    const bccIds = allowBcc ? uniqueIds(opts.bcc, bccExclude).filter(id => peopleById.has(id)) : [];

    const selectedAll = new Set([...ccIds, ...bccIds]);
    const availablePeople = allPeople.filter(p => !selectedAll.has(String(p.id)));

    const ccLabel = opts.ccLabel || (typeof S !== 'undefined' && S.ccBcc?.ccLabel) || 'CC (Đồng nhận công khai)';
    const bccLabel = opts.bccLabel || (typeof S !== 'undefined' && S.ccBcc?.bccLabel) || 'BCC (Đồng nhận ẩn danh sách)';
    const bccNote = (typeof S !== 'undefined' && S.ccBcc?.bccHiddenNotice) || 'Danh sách BCC chỉ hiển thị với người gửi và quản lý có thẩm quyền.';

    return `
      <div class="cc-bcc-picker${compact ? ' is-compact' : ''}" data-cc-bcc-picker data-id-prefix="${esc(idPrefix)}" data-field-prefix="${esc(fieldPrefix)}" data-allow-bcc="${allowBcc ? 'true' : 'false'}" data-exclude-ids="${esc([...excludeSet].join(','))}">
        <div class="cc-bcc-grid${allowBcc ? '' : ' is-single'}">
          ${renderGroupMarkup({ idPrefix, group: 'cc', label: ccLabel, inputName: ccName, selectedIds: ccIds, availablePeople, peopleById, isBcc: false })}
          ${allowBcc ? renderGroupMarkup({ idPrefix, group: 'bcc', label: bccLabel, inputName: bccName, selectedIds: bccIds, availablePeople, peopleById, isBcc: true }) : ''}
        </div>
        ${allowBcc ? `<p class="cc-bcc-note">${icon('shield', 'xs')}<span>${esc(bccNote)}</span></p>` : ''}
      </div>
    `;
  }

  function parseCsvIds(raw) {
    return String(raw || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
  }

  function refreshPickerDom(root, nextCc, nextBcc) {
    if (!root) return;
    const allowBcc = root.dataset.allowBcc !== 'false';
    const excludeSet = new Set(parseCsvIds(root.dataset.excludeIds));
    const allPeople = resolvePeople({}).filter(p => p && p.id && !excludeSet.has(String(p.id)));
    const peopleById = new Map(allPeople.map(p => [String(p.id), p]));

    const ccIds = uniqueIds(nextCc, excludeSet).filter(id => peopleById.has(id));
    const bccIds = allowBcc ? uniqueIds(nextBcc, new Set([...excludeSet, ...ccIds])).filter(id => peopleById.has(id)) : [];
    const selectedAll = new Set([...ccIds, ...bccIds]);
    const availablePeople = allPeople.filter(p => !selectedAll.has(String(p.id)));
    const placeholder = (typeof S !== 'undefined' && S.ccBcc?.addPlaceholder) || 'Chọn đồng nghiệp…';
    const optionsHtml = `<option value="">${esc(placeholder)}</option>` + availablePeople.map(p => `<option value="${esc(p.id)}">${esc(personLabel(p))}</option>`).join('');

    [['cc', ccIds], ...(allowBcc ? [['bcc', bccIds]] : [])].forEach(([grp, ids]) => {
      const inp = root.querySelector(`[data-cc-bcc-input="${grp}"]`);
      if (inp) inp.value = ids.join(',');
      const chips = root.querySelector(`[data-cc-bcc-chips="${grp}"]`);
      if (chips) chips.innerHTML = renderChipList(ids, peopleById, grp);
      const count = root.querySelector(`[data-cc-bcc-count="${grp}"]`);
      if (count) count.textContent = String(ids.length);
      const sel = root.querySelector(`[data-cc-bcc-select="${grp}"]`);
      if (sel) sel.innerHTML = optionsHtml;
    });
  }

  function handleCcBccPickerAction(action, control) {
    const root = control?.closest?.('[data-cc-bcc-picker]');
    if (!root) return false;
    const group = control.dataset.group === 'bcc' ? 'bcc' : 'cc';
    const ccInput = root.querySelector('[data-cc-bcc-input="cc"]');
    const bccInput = root.querySelector('[data-cc-bcc-input="bcc"]');
    const curCc = parseCsvIds(ccInput?.value);
    const curBcc = parseCsvIds(bccInput?.value);

    if (action === 'cc-bcc-add') {
      const sel = root.querySelector(`[data-cc-bcc-select="${group}"]`);
      const picked = String(sel?.value || '').trim();
      if (!picked) return true;
      if (group === 'cc') {
        refreshPickerDom(root, [...curCc, picked], curBcc.filter(id => id !== picked));
      } else {
        refreshPickerDom(root, curCc.filter(id => id !== picked), [...curBcc, picked]);
      }
      return true;
    }

    if (action === 'cc-bcc-remove') {
      const targetId = String(control.dataset.userId || '').trim();
      if (!targetId) return true;
      if (group === 'cc') {
        refreshPickerDom(root, curCc.filter(id => id !== targetId), curBcc);
      } else {
        refreshPickerDom(root, curCc, curBcc.filter(id => id !== targetId));
      }
      return true;
    }

    return false;
  }

  function readCcBccFromForm(form, opts = {}) {
    if (!form) return { cc: [], bcc: [] };
    const prefix = String(opts.fieldPrefix || '');
    const ccEl = form.querySelector?.(`[data-cc-bcc-input="cc"]`) || form.elements?.[`${prefix}cc`];
    const bccEl = form.querySelector?.(`[data-cc-bcc-input="bcc"]`) || form.elements?.[`${prefix}bcc`];
    const cc = uniqueIds(parseCsvIds(ccEl?.value));
    const bcc = uniqueIds(parseCsvIds(bccEl?.value), new Set(cc));
    return { cc, bcc };
  }

  if (typeof window !== 'undefined') {
    window.renderCcBccPicker = renderCcBccPicker;
    window.readCcBccFromForm = readCcBccFromForm;
    window.handleCcBccPickerAction = handleCcBccPickerAction;
  }
})();
