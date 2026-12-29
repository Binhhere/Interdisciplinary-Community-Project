// === CREMA AI CHATBOT & REGULATORY LIBRARY ===
// Original Bọt Crema character: the coffee meniscus stays still while the foam changes pose.
const CREMA_MASCOT_POSES = {
  idle: ['M9.4 44.7c1.6-7.6 7.2-12.1 15.6-13.5 5.2-.9 10-7.4 9.7-14.3 5.8 1.6 9.8 4.9 10.1 10.7.2 3.4 2.6 5.2 6.9 7.4 4.7 2.6 6.8 6.8 5.6 10.6-1.9 6.2-15.2 8.2-28.8 7C16 51.5 8.5 49 9.4 44.7Z', 'M23 40v2.4', 'M39 39v2.4'],
  received: ['M9 45.8c1.4-7 7-11.5 16-13 5.1-.9 11-5.4 12.1-11.1 5.8 2.1 7.4 4.8 8.3 8.2.8 2.7 3.2 5.1 6.9 7.2 4.3 2.9 6.2 6.2 5 9.3-2.4 5.5-15 7.3-28.9 6.1C16 51.5 8.4 49.6 9 45.8Z', 'M21.8 41.5q1.2 1.4 2.4 0', 'M37.8 40.5q1.2 1.4 2.4 0'],
  answer: ['M10.1 44.1c1.6-7.3 7.4-12.2 14.9-14 5.7-1.3 9.3-9.9 8.8-17.2 6.9 2.2 11.4 5.9 11.9 12.8.3 3.9 2.5 6.5 6 8.7 4.1 2.6 6.6 6.4 5.7 10.5-1.7 6.3-14.8 8.8-28.2 7.6-12.3-1.1-20-3.4-19.1-8.4Z', 'M21.6 41q1.4-3 2.8 0', 'M37.6 40q1.4-3 2.8 0'],
  error: ['M9.7 45.8c1.6-7 7.7-12 15.2-13.8 7.4-1.8 11.2-5.2 13.6-11.4 4.7 2.3 5.6 5.7 4.9 9.3-.6 2.9 4 4.2 8.4 6.9 4.2 2.5 6.8 6.4 5.5 10.4-2.1 5.5-15 6.4-28.8 5.4-12.2-.9-19.5-2.8-18.8-6.8Z', 'M22 40.8l2 1.3', 'M38 41.7l2-1.6'],
};

function cremaMascotMarkup(place, pose = 'idle', { motion = '', playMotion = false, index } = {}) {
  const id = 'crema-mascot-' + place + (Number.isInteger(index) ? '-' + index : '');
  const [contour, left, right] = CREMA_MASCOT_POSES[pose];
  return `
    <span class="crema-mascot crema-mascot--${place}${playMotion ? ' is-moving' : ''}" data-crema-pose="${pose}"${motion ? ` data-crema-motion="${motion}"` : ''} aria-hidden="true">
      <svg viewBox="0 0 64 64" focusable="false">
        <defs>
          <linearGradient id="${id}-foam" x2=".34" y2="1">
            <stop stop-color="#fff7df"/><stop offset=".58" stop-color="#ffd992"/><stop offset="1" stop-color="#edaa60"/>
          </linearGradient>
          <linearGradient id="${id}-coffee" x2="0" y2="1">
            <stop stop-color="#ba672d"/><stop offset="1" stop-color="#703615"/>
          </linearGradient>
        </defs>
        <path d="M9 47c6.9-4.1 39.3-6.7 46.2-2.4 5.9 3.7-2.2 10.9-19.9 12C19 57.5 4.8 52 9 47Z" fill="url(#${id}-coffee)"/>
        <path d="M12 51c6.6 3.8 20.5 5.6 30 2.4" fill="none" stroke="#e99653" stroke-width="1.3" stroke-linecap="round"/>
        <g class="crema-mascot-foam">
          <path d="${contour}" fill="url(#${id}-foam)" stroke="#965421" stroke-width="1.45" stroke-linejoin="round"/>
          <path d="M13.4 40c2.5-5 8.2-7.4 14.4-8.5" fill="none" stroke="#fff7de" stroke-opacity=".95" stroke-width="2.2" stroke-linecap="round"/>
          <g fill="none" stroke="#543016" stroke-width="2.6" stroke-linecap="round"><path d="${left}"/><path d="${right}"/></g>
        </g>
      </svg>
    </span>
  `;
}

function cremaHasLiveCitation(message) {
  return Array.isArray(message.citations) && message.citations.some(c =>
    c && [c.doc_id, c.doc_title, c.source, c.title, c.display_label]
      .some(name => typeof name === 'string' && name.trim()));
}

function cremaHasCitedAnswer(message) {
  if (message?.role !== 'assistant' || message.kind !== 'answer' ||
      message.offlineFallback || !String(message.text ?? '').trim() || message.text === S.crema.unknown) return false;
  if (message.isRag) return message.ragStatus === 'ANSWERED' && cremaHasLiveCitation(message);
  return Boolean(message.doc && message.clause && activeDocuments(db)
    .some(doc => doc.id === message.doc && doc.clauses?.some(clause => clause.id === message.clause)));
}

function cremaMessagePose(message) {
  if (message?.offlineFallback || message?.ragStatus === 'RATE_LIMITED') return 'error';
  return cremaHasCitedAnswer(message) ? 'answer' : 'idle';
}

function renderCremaComposerForm({ isMobile = false, isDock = false, hrSessionOpen = false } = {}) {
  const formCls = `${isDock ? 'crema-dock-form' : 'crema-hero-form'} ${isMobile ? 'm-crema-pill-form' : ''} ${cremaPendingAttachments.length ? 'has-attachments' : ''} ${cremaJustUsedVoice && !cremaVoiceEdited ? 'has-voice-review' : ''} ${hrSessionOpen ? 'is-hr-live-mode' : ''}`;
  const innerCls = isDock ? 'crema-dock-input-inner' : 'crema-hero-input-inner';
  const plusId = isDock ? 'crema-dock-plus-btn' : 'crema-plus-btn';
  const micId = isDock ? 'crema-dock-mic-btn' : 'crema-mic-btn';
  const attachOpen = !!state.cremaAttachMenuOpen;
  const mobilePlaceholder = hrSessionOpen ? tr('Nhắn cho HR…', 'Message HR…') : tr('Hỏi Crema', 'Ask Crema');
  const desktopPlaceholder = hrSessionOpen ? (S.hrChat?.inputPlaceholder || tr('Nhập tin nhắn gửi Phòng Nhân sự…', 'Message HR directly…')) : S.crema.input;

  if (isMobile) {
    return `
      <form id="crema-form" class="${formCls}" novalidate>
        <input type="file" id="crema-file-input" accept="image/jpeg,image/png,image/webp" multiple style="display:none">
        <input type="file" id="crema-camera-input" accept="image/jpeg,image/png,image/webp" capture="environment" style="display:none">
        <div id="crema-input-attachments" class="crema-input-attachments ${cremaPendingAttachments.length ? 'has-attachments' : ''}">
          ${renderCremaPendingAttachmentsHtml()}
        </div>
        <div class="m-crema-composer-row">
          <div class="crema-attach-wrap">
            <button
              type="button"
              class="btn icon-btn chat-plus-btn"
              id="${plusId}"
              data-action="toggle-crema-attach-menu"
              aria-label="${esc(S.crema.attachImage)}"
              title="${esc(S.crema.attachImage)}"
              aria-haspopup="true"
              aria-expanded="${attachOpen ? 'true' : 'false'}"
            >
              ${icon('plus', 'sm')}
            </button>
            ${renderCremaAttachPopover(attachOpen)}
          </div>
          <textarea
            name="question"
            id="crema-input"
            class="m-crema-input"
            rows="1"
            maxlength="500"
            enterkeyhint="send"
            placeholder="${esc(mobilePlaceholder)}"
            aria-label="${esc(desktopPlaceholder)}"
            autocomplete="off"
            ${state.chatBusy ? 'disabled' : ''}
          ></textarea>
          <button type="button" class="btn icon-btn chat-mic-btn" id="${micId}" data-action="toggle-crema-speech" aria-label="${esc(S.crema.speechMic)}" title="${esc(S.crema.speechMic)}" aria-pressed="false">
            ${icon('mic', 'sm')}
          </button>
          <button type="submit" class="btn primary chat-send-btn" aria-label="${S.crema.send}" ${state.chatBusy ? 'disabled' : ''}>
            ${icon('send', 'sm')}
          </button>
        </div>
      </form>
    `;
  }

  return `
    <form id="crema-form" class="${formCls}" novalidate>
      <div class="${innerCls}">
        <input type="file" id="crema-file-input" accept="image/jpeg,image/png,image/webp" multiple style="display:none">
        <input type="file" id="crema-camera-input" accept="image/jpeg,image/png,image/webp" capture="environment" style="display:none">
        <div id="crema-input-attachments" class="crema-input-attachments ${cremaPendingAttachments.length ? 'has-attachments' : ''}">
          ${renderCremaPendingAttachmentsHtml()}
        </div>
        <input
          type="text"
          name="question"
          id="crema-input"
          maxlength="500"
          placeholder="${esc(desktopPlaceholder)}"
          aria-label="${esc(desktopPlaceholder)}"
          autocomplete="off"
          ${state.chatBusy ? 'disabled' : ''}
          ${!isDock ? 'autofocus' : ''}
        >
        <div class="${isDock ? 'crema-dock-form-bar' : 'crema-hero-form-bar'} between items-center">
          <div class="crema-form-bar-left row gap8 items-center">
            <div class="crema-attach-wrap">
              <button
                type="button"
                class="btn icon-btn chat-plus-btn"
                id="${plusId}"
                data-action="toggle-crema-attach-menu"
                aria-label="${esc(S.crema.attachImage)}"
                title="${esc(S.crema.attachImage)}"
                aria-haspopup="true"
                aria-expanded="${attachOpen ? 'true' : 'false'}"
              >
                ${icon('plus', 'sm')}
              </button>
              ${renderCremaAttachPopover(attachOpen)}
            </div>
            <span class="crema-input-hint-slot" id="crema-hint-slot" aria-live="polite">
              ${hrSessionOpen ? esc(tr('Đang gửi trực tiếp tới Phòng Nhân sự', 'Sending directly to HR')) : getCremaCurrentHintText()}
            </span>
          </div>
          <div class="crema-form-bar-right row gap8 items-center">
            <button type="button" class="btn icon-btn chat-mic-btn" id="${micId}" data-action="toggle-crema-speech" aria-label="${esc(S.crema.speechMic)}" title="${esc(S.crema.speechMic)}" aria-pressed="false">
              ${icon('mic', 'sm')}
            </button>
            <button type="submit" class="btn primary chat-send-btn" aria-label="${S.crema.send}" ${state.chatBusy ? 'disabled' : ''}>
              ${icon('send')}
            </button>
          </div>
        </div>
      </div>
    </form>
  `;
}

// === 3-TIER AI PERSONALIZATION & SHOPEE-STYLE DIRECT HR CHAT STATE ===
// Note: HR live chat sessions remain strictly in memory (never written to localStorage).
const cremaAiProfileState = {
  fetchedForUser: null,
  fetchedEpoch: null,
  loadedEpoch: null,
  loading: false,
  saveQueue: Promise.resolve(),
  saveSeq: 0,
  byUser: {}
};

const cremaHrChatState = {
  fetchedForUser: null,
  needsRefresh: true,
  loading: false,
  sending: false,
  sessions: [],
  presence: null,
  closeRatingSessionId: null,
  selectedCloseRating: 5
};

function isCremaPortalHttpMode() {
  return typeof window !== 'undefined' &&
    typeof fetch === 'function' &&
    typeof location !== 'undefined' &&
    (location.protocol === 'http:' || location.protocol === 'https:') &&
    Boolean(ENV?.portalApiBase);
}

function isAiPersonalizationEnabled() {
  const cfg = state?.serverState?.systemConfig?.features || db?.systemConfig?.features || {};
  return cfg.enableAiPersonalization !== false;
}

function isLiveHrChatEnabled() {
  const cfg = state?.serverState?.systemConfig?.features || db?.systemConfig?.features || {};
  return cfg.enableLiveHrChat !== false;
}

function getCremaRoleDefaultStyle(role) {
  const map = state?.serverState?.systemConfig?.ai?.roleDefaultStyles ||
    db?.systemConfig?.ai?.roleDefaultStyles ||
    (typeof SYSTEM_CONFIG_DEFAULTS !== 'undefined' ? SYSTEM_CONFIG_DEFAULTS.ai?.roleDefaultStyles : null) || {};
  return map[role] || { length: 'balanced', tone: 'friendly', format: 'bullets' };
}

function normalizeAiMemories(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const item of raw) {
    const text = String(typeof item === 'string' ? item : (item?.text || '')).trim().slice(0, 160);
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: (typeof item === 'object' && item?.id) ? String(item.id) : ('MEM-' + Date.now().toString(36) + '-' + out.length),
      text,
      createdAt: (typeof item === 'object' && item?.createdAt) ? String(item.createdAt) : (ENV?.businessDate || '2026-11-02')
    });
    if (out.length >= 8) break;
  }
  return out;
}

function getActiveAiProfile(u = currentUser()) {
  const roleDefault = getCremaRoleDefaultStyle(u?.role);
  if (!u) {
    return {
      length: roleDefault.length,
      tone: 'auto',
      format: roleDefault.format,
      customInstructions: '',
      memories: [],
      resolvedDefault: roleDefault
    };
  }
  const serverCached = (cremaAiProfileState.loadedEpoch === epoch ? cremaAiProfileState.byUser[u.id] : null) ||
    (state?.serverState?.me?.id === u.id ? state.serverState.aiProfile : null);
  const localSaved = db?.aiProfiles?.[u.id] || null;
  const saved = serverCached || (!isCremaPortalHttpMode() ? localSaved : null);
  const src = saved || {};
  return {
    stylePreset: src.stylePreset ?? (saved && !Object.hasOwn(src, 'stylePreset') ? 'custom' : null),
    length: ['short', 'balanced', 'detailed'].includes(src.length) ? src.length : roleDefault.length,
    tone: ['auto', 'direct', 'formal', 'friendly'].includes(src.tone) ? src.tone : 'auto',
    format: ['bullets', 'table', 'paragraphs'].includes(src.format) ? src.format : roleDefault.format,
    customInstructions: String(src.customInstructions ?? src.custom_instructions ?? '').slice(0, 300),
    memories: normalizeAiMemories(src.memories),
    resolvedDefault: src.resolvedDefault || roleDefault
  };
}

function loadUserAiProfile(userId) {
  if (!userId || !isCremaPortalHttpMode() || cremaAiProfileState.loading) return Promise.resolve(null);
  cremaAiProfileState.loading = true;
  cremaAiProfileState.fetchedForUser = userId;
  cremaAiProfileState.fetchedEpoch = epoch;
  const seqAtStart = cremaAiProfileState.saveSeq;
  const requestEpoch = epoch;
  return fetch(`${ENV.portalApiBase}/ai-profile`, {
    method: 'GET',
    credentials: 'same-origin',
    headers: { Accept: 'application/json' }
  })
    .then(r => (r.ok ? r.json().catch(() => null) : null))
    .then(data => {
      if (data && typeof data === 'object' && state.userId === userId && epoch === requestEpoch && cremaAiProfileState.saveSeq === seqAtStart) {
        cremaAiProfileState.loadedEpoch = requestEpoch;
        cremaAiProfileState.byUser[userId] = data;
        const active = document.activeElement;
        if (state.route === 'chatbot' && !active?.closest('#crema-ai-profile-drawer')) renderPage(true);
      }
      return data;
    })
    .catch(() => null)
    .finally(() => {
      cremaAiProfileState.loading = false;
    });
}

function saveUserAiProfile(patch, { showToast = true, toastText = '' } = {}) {
  const u = currentUser();
  if (!u) return Promise.resolve(null);
  const current = getActiveAiProfile(u);
  const next = {
    stylePreset: patch?.stylePreset || current.stylePreset || "custom",
    length: ['short', 'balanced', 'detailed'].includes(patch?.length) ? patch.length : current.length,
    tone: ['auto', 'direct', 'formal', 'friendly'].includes(patch?.tone) ? patch.tone : current.tone,
    format: ['bullets', 'table', 'paragraphs'].includes(patch?.format) ? patch.format : current.format,
    customInstructions: patch?.customInstructions !== undefined
      ? String(patch.customInstructions || '').trim().slice(0, 300)
      : current.customInstructions,
    memories: patch?.memories !== undefined ? normalizeAiMemories(patch.memories) : current.memories
  };
  const previous = cremaAiProfileState.byUser[u.id];
  const mySeq = ++cremaAiProfileState.saveSeq;
  const requestEpoch = epoch;
  const sameSession = () => state.userId === u.id && epoch === requestEpoch;
  const cache = profile => {
    cremaAiProfileState.loadedEpoch = requestEpoch;
    cremaAiProfileState.byUser[u.id] = profile;
  };
  const rerender = () => {
    if (state.route !== 'chatbot') return;
    const focusId = document.activeElement?.id;
    const drawerTop = $('#crema-ai-profile-drawer')?.scrollTop;
    renderPage(true);
    const drawer = $('#crema-ai-profile-drawer');
    if (drawer && drawerTop !== undefined) drawer.scrollTop = drawerTop;
    if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
  };
  cache({ ...next, resolvedDefault: current.resolvedDefault });
  rerender();

  if (!isCremaPortalHttpMode()) {
    db.aiProfiles = db.aiProfiles || {};
    db.aiProfiles[u.id] = clone(next);
    persist();
    if (showToast) toast(toastText || S.aiProfile?.saved || tr('Đã lưu cá nhân hóa AI.', 'AI preferences saved.'));
    return Promise.resolve(next);
  }

  const save = async () => {
    if (!sameSession()) return null;
    try {
      const resp = await fetch(`${ENV.portalApiBase}/ai-profile`, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(next)
      });
      const body = await resp.json();
      if (!resp.ok) throw new Error(body.error || S.common.error);
      if (sameSession() && mySeq === cremaAiProfileState.saveSeq) {
        cache(body);
        if (showToast) toast(toastText || S.aiProfile?.saved || tr('Đã lưu cá nhân hóa AI.', 'AI preferences saved.'));
      }
      return body;
    } catch (err) {
      if (sameSession() && mySeq === cremaAiProfileState.saveSeq) {
        cache(previous);
        rerender();
        toast(err.message || S.common.error, true);
      }
      return null;
    }
  };
  cremaAiProfileState.saveQueue = cremaAiProfileState.saveQueue.then(save);
  return cremaAiProfileState.saveQueue;
}

function getAiProfileLabels() {
  return {
    lengths: [
      { key: 'short', label: tr('Ngắn gọn', 'Short') },
      { key: 'balanced', label: tr('Cân bằng', 'Balanced') },
      { key: 'detailed', label: tr('Chi tiết', 'Detailed') }
    ],
    tones: [
      { key: 'auto', label: tr('Tự động theo vai trò', 'Auto by role') },
      { key: 'direct', label: tr('Trực diện', 'Direct') },
      { key: 'formal', label: tr('Chuyên môn', 'Formal') },
      { key: 'friendly', label: tr('Thân thiện', 'Friendly') }
    ],
    formats: [
      { key: 'bullets', label: tr('Gạch đầu dòng', 'Bullets') },
      { key: 'table', label: tr('Bảng tóm tắt', 'Summary table') },
      { key: 'paragraphs', label: tr('Đoạn văn', 'Paragraphs') }
    ]
  };
}

function cremaStylePresets(u) {
  return {
    default: { label: tr('Mặc định', 'Default'), ...getCremaRoleDefaultStyle(u.role), tone: 'auto' },
    professional: { label: tr('Chuyên nghiệp', 'Professional'), length: 'detailed', tone: 'formal', format: 'bullets' },
    friendly: { label: tr('Thân thiện', 'Friendly'), length: 'balanced', tone: 'friendly', format: 'paragraphs' },
    concise: { label: tr('Ngắn gọn', 'Concise'), length: 'short', tone: 'direct', format: 'bullets' }
  };
}

function renderCremaStyleChoices(u, selected) {
  return Object.entries(cremaStylePresets(u)).map(([key, preset]) =>
    `<button type="button" class="ai-style-chip ${key === selected ? 'is-active' : ''}"
      data-action="select-crema-style" data-style="${key}" aria-pressed="${key === selected}">
      ${esc(preset.label)}
    </button>`
  ).join('');
}

function renderCremaFirstStyle(u) {
  if (!isAiPersonalizationEnabled() || state.cremaAiProfileOpen === u.id || getActiveAiProfile(u).stylePreset) return '';
  const loaded = cremaAiProfileState.loadedEpoch === epoch && cremaAiProfileState.byUser[u.id];
  if (isCremaPortalHttpMode() && !loaded && state.serverState?.me?.id !== u.id) return '';
  return `
    <section class="crema-style-intro" aria-label="${esc(tr('Chọn phong cách Crema', 'Choose a Crema style'))}">
      <strong>${esc(tr('Bạn muốn Crema trả lời theo phong cách nào?', 'How would you like Crema to respond?'))}</strong>
      <div class="ai-chip-set">${renderCremaStyleChoices(u, null)}</div>
    </section>`;
}

function renderAiProfileDrawer(u) {
  if (state.cremaAiProfileOpen !== u.id || !isAiPersonalizationEnabled()) return '';
  const profile = getActiveAiProfile(u);
  const labels = getAiProfileLabels();
  const customLen = profile.customInstructions.length;
  const styleName = cremaStylePresets(u)[profile.stylePreset]?.label ||
    tr(profile.stylePreset === 'custom' ? 'Tự chọn' : 'Mặc định', profile.stylePreset === 'custom' ? 'Custom' : 'Default');
  const rows = [
    ['length', tr('Độ dài', 'Length'), labels.lengths],
    ['tone', tr('Giọng điệu', 'Tone'), labels.tones],
    ['format', tr('Định dạng', 'Format'), labels.formats]
  ];

  return `
    <section id="crema-ai-profile-drawer" class="ai-profile-drawer" aria-label="${esc(tr('Cá nhân hóa Crema', 'Crema personalization'))}">
      <div class="ai-profile-drawer-inner">
        <div class="ai-profile-drawer-head">
          <strong>${icon('palette', 'xs')} ${esc(tr('Cá nhân hóa', 'Personalization'))}</strong>
          <button type="button" class="icon-btn xs" data-action="toggle-ai-profile-drawer" aria-label="${esc(S.common.close)}">${icon('close', 'xs')}</button>
        </div>
        <section class="ai-profile-section" aria-labelledby="crema-behavior-heading">
          <div class="ai-profile-section-head">
            <h3 id="crema-behavior-heading">${esc(tr('Hành vi', 'Behavior'))}</h3>
            <span class="ai-style-current" id="ai-style-current">${esc(styleName)}</span>
          </div>
          <div class="ai-chip-set" role="group" aria-label="${esc(tr('Phong cách', 'Style'))}">
            ${renderCremaStyleChoices(u, profile.stylePreset)}
          </div>
          <div class="ai-profile-ranges">
            ${rows.map(([field, label, options]) => {
              const value = Math.max(0, options.findIndex(option => option.key === profile[field]));
              return `<div class="ai-profile-range-row">
                <label class="ai-profile-row-label" for="ai-style-${field}">${esc(label)}</label>
                <output for="ai-style-${field}">${esc(options[value].label)}</output>
                <input type="range" class="ai-style-range" id="ai-style-${field}" data-ai-style-field="${field}"
                  min="0" max="${options.length - 1}" step="1" value="${value}" aria-valuetext="${esc(options[value].label)}">
              </div>`;
            }).join('')}
          </div>
        <div class="ai-profile-custom-block">
          <div class="between items-center gap8">
            <label for="ai-profile-custom-instructions" class="ai-profile-row-label">${esc(tr('Chỉ dẫn riêng cho Crema', 'Custom Instructions'))}</label>
            <span class="caption muted num" id="ai-custom-inst-count">${customLen} / 300</span>
          </div>
          <textarea
            id="ai-profile-custom-instructions"
            class="ai-profile-textarea"
            rows="2"
            maxlength="300"
            placeholder="${esc(tr('VD: Bỏ câu chào, nêu thẳng số liệu và mã điều khoản…', 'e.g. Skip greetings, lead with numbers and clause codes…'))}"
          >${esc(profile.customInstructions || '')}</textarea>
        </div>

        </section>
        <section class="ai-profile-section ai-profile-memory-block" aria-labelledby="crema-memory-heading">
          <div class="ai-profile-section-head">
            <h3 id="crema-memory-heading">${esc(tr('Bộ nhớ', 'Memory'))}</h3>
            <span class="caption muted num">${profile.memories.length}/8</span>
          </div>
          <div class="ai-memory-list" id="ai-memory-list">
            ${profile.memories.length ? profile.memories.map(mem => `
              <span class="ai-memory-chip" data-mem-id="${esc(mem.id)}">
                <span class="ai-memory-chip-text">${esc(mem.text)}</span>
                <button type="button" class="ai-memory-chip-del" data-action="remove-ai-memory" data-id="${esc(mem.id)}" aria-label="${esc(tr(`Xóa ghi nhớ ${mem.text}`, `Remove memory ${mem.text}`))}">×</button>
              </span>
            `).join('') : `<span class="caption muted">${esc(tr('Chưa có ghi nhớ trình bày nào.', 'No presentation memories saved yet.'))}</span>`}
          </div>
          <div class="ai-memory-add-row">
            <input
              type="text"
              id="ai-memory-new-input"
              class="ai-memory-input"
              maxlength="160"
              placeholder="${esc(tr('Thêm ghi nhớ ngắn (VD: Luôn dùng gạch đầu dòng)…', 'Add short preference (e.g. Always use bullets)…'))}"
              aria-label="${esc(tr('Thêm ghi nhớ trình bày', 'Add preference memory'))}"
              ${profile.memories.length >= 8 ? 'disabled' : ''}
            >
            <button type="button" class="btn ghost sm" data-action="add-ai-memory" ${profile.memories.length >= 8 ? 'disabled' : ''}>${icon('plus', 'xs')}<span>${esc(tr('Thêm', 'Add'))}</span></button>
          </div>
        </section>

        <div class="ai-profile-drawer-foot">
          <button type="button" class="btn primary sm" data-action="save-ai-profile">
            ${icon('check', 'xs')}<span>${esc(tr('Lưu cá nhân hóa', 'Save Personalization'))}</span>
          </button>
        </div>
      </div>
    </section>
  `;
}

// === SHOPEE-STYLE DIRECT HR CHAT HELPERS (USER SIDE IN #CHATBOT) ===
function getUserOwnedHrSessions(userId) {
  if (!userId) return [];
  return (cremaHrChatState.sessions || [])
    .filter(s => s && s.userId === userId)
    .sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
}

function getHrSessionsForConv(convId, userId) {
  if (!convId || !userId) return [];
  return getUserOwnedHrSessions(userId)
    .filter(s => s.convId === convId || s.id === convId)
    .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
}

function getOpenHrSessionForConv(convId, userId) {
  const list = getHrSessionsForConv(convId, userId);
  return list.find(s => s.status === 'open') || null;
}

function getLatestHrSessionForConv(convId, userId) {
  const list = getHrSessionsForConv(convId, userId);
  return list.length ? list[list.length - 1] : null;
}

function upsertCremaHrSession(sessionObj) {
  if (!sessionObj || !sessionObj.id) return;
  const idx = cremaHrChatState.sessions.findIndex(s => s.id === sessionObj.id);
  if (idx >= 0) cremaHrChatState.sessions[idx] = sessionObj;
  else cremaHrChatState.sessions.unshift(sessionObj);
}

function isHrCurrentlyOnline() {
  if (cremaHrChatState.presence && typeof cremaHrChatState.presence.online === 'boolean') {
    return cremaHrChatState.presence.online;
  }
  if (state?.serverState?.hrPresence && typeof state.serverState.hrPresence.online === 'boolean') {
    return state.serverState.hrPresence.online;
  }
  return db?.hrPresence?.online !== false;
}

function loadUserHrChats(userId, { showToast = false } = {}) {
  if (!userId || !isCremaPortalHttpMode() || cremaHrChatState.loading) return Promise.resolve([]);
  cremaHrChatState.loading = true;
  cremaHrChatState.fetchedForUser = userId;
  cremaHrChatState.needsRefresh = false;

  const chatsReq = fetch(`${ENV.portalApiBase}/hr-chat`, {
    method: 'GET',
    credentials: 'same-origin',
    headers: { Accept: 'application/json' }
  }).then(r => (r.ok ? r.json().catch(() => null) : null)).catch(() => null);

  const stateReq = fetch(`${ENV.portalApiBase}/state`, {
    method: 'GET',
    credentials: 'same-origin',
    headers: { Accept: 'application/json' }
  }).then(r => (r.ok ? r.json().catch(() => null) : null)).catch(() => null);

  return Promise.all([chatsReq, stateReq])
    .then(([sessions, srvState]) => {
      if (state.userId !== userId) return [];
      if (Array.isArray(sessions)) {
        cremaHrChatState.sessions = sessions.filter(s => s && s.userId === userId);
      }
      if (srvState?.hrPresence) {
        cremaHrChatState.presence = srvState.hrPresence;
        if (db) db.hrPresence = clone(srvState.hrPresence);
      }
      if (srvState?.systemConfig && db) {
        db.systemConfig = clone(srvState.systemConfig);
      }
      if (showToast) toast(tr('Đã cập nhật phản hồi từ Phòng Nhân sự.', 'Refreshed HR responses.'));
      return cremaHrChatState.sessions;
    })
    .finally(() => {
      cremaHrChatState.loading = false;
      if (state.route === 'chatbot' && state.userId === userId) renderPage(true);
    });
}

function refreshSingleHrChat(sessionId, { showFeedback = true } = {}) {
  const u = currentUser();
  if (!u || !sessionId) return Promise.resolve(null);
  const conversationId = state.cremaActiveConvId;
  const requestEpoch = epoch;
  const onSameAccount = () => epoch === requestEpoch && state.userId === u.id;
  const onSameConversation = () => onSameAccount() && state.route === 'chatbot' &&
    state.cremaActiveConvId === conversationId;
  const reportRefresh = text => {
    if (!showFeedback || !onSameConversation()) return;
    const status = $('.hr-session-bar [data-hr-refresh-status]');
    if (status) status.textContent = text;
  };
  if (!isCremaPortalHttpMode()) {
    reportRefresh(tr('Chế độ xem thử cục bộ.', 'Local preview mode.'));
    return Promise.resolve(null);
  }
  reportRefresh(tr('Đang làm mới…', 'Refreshing…'));
  return fetch(`${ENV.portalApiBase}/hr-chat/${encodeURIComponent(sessionId)}`, {
    method: 'GET',
    credentials: 'same-origin',
    headers: { Accept: 'application/json' }
  })
    .then(async r => {
      const data = await r.json().catch(() => null);
      if (!r.ok || !data) throw new Error(data?.error || S.common.error);
      if (!onSameAccount()) return null;
      upsertCremaHrSession(data);
      if (onSameConversation()) {
        const input = $('#crema-form.is-hr-live-mode #crema-input');
        const draft = input?.value;
        const selectionStart = input?.selectionStart;
        const selectionEnd = input?.selectionEnd;
        const composerFocused = input && document.activeElement === input;
        const refreshFocused = document.activeElement?.matches('[data-action="refresh-hr-chat"]');
        renderPage(true);
        const composer = $('#crema-form.is-hr-live-mode #crema-input');
        if (composer && draft !== undefined) {
          composer.value = draft;
          composer.setSelectionRange(selectionStart, selectionEnd);
        }
        if (composerFocused && composer) composer.focus({ preventScroll: true });
        else if (refreshFocused) $('[data-action="refresh-hr-chat"]')?.focus({ preventScroll: true });
        reportRefresh(tr('Đã làm mới.', 'Refreshed.'));
      }
      return data;
    })
    .catch(err => {
      reportRefresh(err?.message || S.common.error);
      return null;
    });
}

function startHrChatFromMessage(msgId, anonymous = false) {
  const u = currentUser();
  if (!u || !isLiveHrChatEnabled()) return Promise.resolve(null);
  const convId = state.cremaActiveConvId;
  if (!convId) return Promise.resolve(null);

  const msgs = getCremaMessages(convId);
  const msgIdx = msgs.findIndex(m => m.id === msgId);
  const targetBotMsg = msgIdx >= 0 ? msgs[msgIdx] : msgs[msgs.length - 1];
  let anchorUserIdx = -1;
  for (let i = (msgIdx >= 0 ? msgIdx - 1 : msgs.length - 1); i >= 0; i--) {
    if (msgs[i].role === 'user') {
      anchorUserIdx = i;
      break;
    }
  }
  const anchorUserMsg = anchorUserIdx >= 0 ? msgs[anchorUserIdx] : null;
  const question = String(anchorUserMsg?.text || targetBotMsg?.text || tr('Yêu cầu hỗ trợ từ Phòng Nhân sự', 'HR support request')).trim();
  const botReply = targetBotMsg && targetBotMsg.role === 'assistant' ? String(targetBotMsg.text || '').trim() : '';
  const priorMessages = (anchorUserIdx > 0 ? msgs.slice(0, anchorUserIdx) : [])
    .slice(-6)
    .filter(pm => pm && pm.text)
    .map(pm => ({
      senderType: pm.role === 'user' ? 'user' : 'bot',
      text: String(pm.text).trim(),
      createdAt: pm.createdAt || new Date().toISOString()
    }));

  if (!isCremaPortalHttpMode()) {
    const now = new Date().toISOString();
    const anchorId = 'HCM-LOC-' + Date.now().toString(36);
    const localSession = {
      id: 'HRC-LOC-' + Date.now().toString(36).toUpperCase(),
      convId,
      userId: u.id,
      anonymous: !!anonymous,
      status: 'open',
      linkedTicketCode: null,
      hrSeenFromMsgId: anchorId,
      createdAt: now,
      updatedAt: now,
      rating: null,
      messages: [
        ...priorMessages.map((pm, idx) => ({ id: `${anchorId}-P${idx}`, senderType: pm.senderType, senderId: pm.senderType === 'bot' ? 'crema' : u.id, text: pm.text, createdAt: pm.createdAt })),
        { id: anchorId, senderType: 'user', senderId: anonymous ? null : u.id, text: question, createdAt: now },
        ...(botReply ? [{ id: `${anchorId}-B`, senderType: 'bot', senderId: 'crema', text: botReply, createdAt: now }] : []),
        {
          id: `${anchorId}-D`,
          senderType: 'divider',
          senderId: 'system',
          text: anonymous
            ? tr('Kênh bảo mật ẩn danh: Chỉ Trưởng phòng Nhân sự và Tổng Giám đốc xem được từ câu hỏi này trở đi.', 'Confidential anonymous channel: Only HR Manager and General Director can view from this question onwards.')
            : (isHrCurrentlyOnline()
              ? tr('Đã kết nối Phòng Nhân sự · HR chỉ xem được nội dung từ câu hỏi này trở đi', 'Connected to HR · HR can only view messages from this question onwards')
              : tr('HR đang ngoài giờ trực · Câu hỏi đã được giữ lại tại đây', 'HR is currently outside office hours · Your question has been saved here')),
          createdAt: now
        }
      ]
    };
    upsertCremaHrSession(localSession);
    toast(tr('Đã kết nối Phòng Nhân sự trong cuộc trò chuyện này.', 'Connected to HR in this conversation.'));
    renderPage(true);
    scrollChat();
    return Promise.resolve(localSession);
  }

  cremaHrChatState.sending = true;
  renderPage(true);
  return fetch(`${ENV.portalApiBase}/hr-chat/start`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      convId,
      question,
      botReply,
      anonymous: !!anonymous,
      priorMessages
    })
  })
    .then(async resp => {
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data?.error || S.common.error);
      upsertCremaHrSession(data);
      cremaHrChatState.closeRatingSessionId = null;
      toast(tr('Đã kết nối Phòng Nhân sự.', 'Connected to HR.'));
      if (state.route === 'chatbot') {
        renderPage(true);
        scrollChat();
      }
      return data;
    })
    .catch(err => {
      toast(err?.message || S.common.error, true);
      return null;
    })
    .finally(() => {
      cremaHrChatState.sending = false;
      if (state.route === 'chatbot') renderPage(true);
    });
}

function sendUserMessageToHrChat(sessionId, text) {
  const u = currentUser();
  const clean = String(text || '').trim();
  if (!u || !sessionId || !clean || cremaHrChatState.sending) return Promise.resolve(null);

  if (!isCremaPortalHttpMode()) {
    const sess = cremaHrChatState.sessions.find(s => s.id === sessionId);
    if (!sess || sess.status !== 'open') return Promise.resolve(null);
    const now = new Date().toISOString();
    sess.messages.push({
      id: 'HCM-LOC-' + Date.now().toString(36),
      senderType: 'user',
      senderId: sess.anonymous ? null : u.id,
      text: clean,
      createdAt: now
    });
    sess.updatedAt = now;
    renderPage(true);
    scrollChat();
    return Promise.resolve(sess);
  }

  cremaHrChatState.sending = true;
  state.chatBusy = true;
  renderPage(true);
  return fetch(`${ENV.portalApiBase}/hr-chat/${encodeURIComponent(sessionId)}/message`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ text: clean })
  })
    .then(async resp => {
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data?.error || S.common.error);
      if (data.session) upsertCremaHrSession(data.session);
      return data.session || null;
    })
    .catch(err => {
      toast(err?.message || S.common.error, true);
      return null;
    })
    .finally(() => {
      cremaHrChatState.sending = false;
      state.chatBusy = false;
      if (state.route === 'chatbot') {
        renderPage(true);
        scrollChat();
      }
    });
}

function closeUserHrChat(sessionId, rating = null) {
  const u = currentUser();
  if (!u || !sessionId) return Promise.resolve(null);
  const payload = rating != null ? { rating: Number(rating) } : {};

  if (!isCremaPortalHttpMode()) {
    const sess = cremaHrChatState.sessions.find(s => s.id === sessionId);
    if (sess && sess.status === 'open') {
      sess.status = 'closed';
      sess.rating = payload.rating || null;
      sess.updatedAt = new Date().toISOString();
      sess.messages.push({
        id: 'HCM-CLS-' + Date.now().toString(36),
        senderType: 'divider',
        senderId: 'system',
        text: payload.rating
          ? tr(`Phiên hỗ trợ HR đã kết thúc (${payload.rating}/5 sao). Quay lại trợ lý Crema AI.`, `HR support closed (${payload.rating}/5 stars). Back to Crema AI.`)
          : tr('Phiên hỗ trợ HR đã kết thúc. Quay lại trợ lý Crema AI.', 'HR support closed. Back to Crema AI.'),
        createdAt: sess.updatedAt
      });
    }
    cremaHrChatState.closeRatingSessionId = null;
    toast(tr('Đã kết thúc phiên hỗ trợ HR.', 'HR support session closed.'));
    renderPage(true);
    scrollChat();
    return Promise.resolve(sess || null);
  }

  return fetch(`${ENV.portalApiBase}/hr-chat/${encodeURIComponent(sessionId)}/close`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload)
  })
    .then(async resp => {
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data?.error || S.common.error);
      if (data.session) upsertCremaHrSession(data.session);
      cremaHrChatState.closeRatingSessionId = null;
      toast(tr('Đã kết thúc hỗ trợ HR.', 'HR support session closed.'));
      if (state.route === 'chatbot') {
        renderPage(true);
        scrollChat();
      }
      return data.session || null;
    })
    .catch(err => {
      toast(err?.message || S.common.error, true);
      return null;
    });
}

function formatHrChatTime(iso) {
  if (!iso) return '';
  const raw = String(iso);
  if (raw.includes('T') && raw.length >= 16) return raw.slice(11, 16);
  return shortDate(raw);
}

function renderHrStreamMessageMarkup(hm, hrSession) {
  if (!hm) return '';
  if (hm.senderType === 'divider') {
    const codeMatch = String(hm.text || '').match(/HR-\d{4}/);
    const linkedCode = codeMatch ? codeMatch[0] : null;
    const isEscalatedDivider = Boolean(linkedCode);
    const isAnonDivider = Boolean(hrSession?.anonymous && String(hm.text || '').toLowerCase().includes('ẩn danh'));
    if (isEscalatedDivider && linkedCode) {
      return `
        <div class="hr-chat-divider is-escalated">
          <span class="hr-chat-divider-pill">
            ${icon('ticket', 'xs')}
            <span>${esc(tr(`Đã chuyển thành Phiếu #${linkedCode}`, `Escalated to Ticket #${linkedCode}`))}</span>
            <button type="button" class="hr-divider-ticket-link" data-action="open-linked-ticket" data-code="${esc(linkedCode)}">
              ${esc(tr('Mở phiếu', 'Open ticket'))}
            </button>
          </span>
        </div>
      `;
    }
    return `
      <div class="hr-chat-divider ${isAnonDivider ? 'is-confidential' : ''}">
        <span class="hr-chat-divider-pill">
          ${icon(isAnonDivider ? 'lock' : 'shield', 'xs')}
          <span>${esc(hm.text)}</span>
        </span>
      </div>
    `;
  }

  if (hm.senderType === 'user') {
    return `
      <div class="chat-msg user-msg hr-live-user-msg">
        <div class="user-bubble">
          <p class="msg-text">${esc(hm.text)}</p>
        </div>
      </div>
    `;
  }

  if (hm.senderType === 'hr') {
    const hrPerson = hm.senderId ? person(hm.senderId) : null;
    const hrName = hrPerson ? tx(hrPerson.name) : '';
    return `
      <div class="chat-msg hr-staff-msg" data-hr-msg-id="${esc(hm.id)}">
        <div class="hr-staff-card">
          <div class="hr-staff-author-row row gap8 items-center wrap">
            <span class="hr-staff-avatar" aria-hidden="true">${icon('users', 'xs')}</span>
            <span class="badge st-blue sm hr-staff-badge">${esc(tr('Phòng Nhân sự', 'HR Team'))}</span>
            ${hrName ? `<span class="hr-staff-name">${esc(hrName)}</span>` : ''}
            ${hm.createdAt ? `<span class="caption muted num hr-staff-time">${esc(formatHrChatTime(hm.createdAt))}</span>` : ''}
          </div>
          <div class="hr-staff-body">
            <p class="msg-text">${esc(hm.text)}</p>
          </div>
        </div>
      </div>
    `;
  }

  // Bot message inside a server-only HR session
  return `
    <div class="chat-msg assistant-msg kind-answer">
      <div class="assistant-author-row row gap8 items-center mb6 wrap">
        ${cremaMascotMarkup('author', 'idle')}
        <strong class="crema-author-name">${S.nav.chatbot}</strong>
      </div>
      <div class="assistant-body">
        <p class="msg-text">${esc(hm.text)}</p>
      </div>
    </div>
  `;
}

function renderActiveHrSessionBar(openHr) {
  if (!openHr || openHr.status !== 'open') return '';
  const online = isHrCurrentlyOnline();
  const showRating = cremaHrChatState.closeRatingSessionId === openHr.id;
  return `
    <div class="hr-session-bar" role="region" aria-label="${esc(tr('Thanh phiên hỗ trợ HR', 'Active HR support controls'))}">
      <div class="hr-session-bar-main">
        <div class="hr-session-status-group">
          <span class="hr-chat-presence-pill ${online ? 'is-online' : 'is-offline'}">
            <span class="hr-presence-dot" aria-hidden="true"></span>
            <span>${esc(online ? tr('HR đang trực', 'HR Online') : tr('HR ngoài giờ trực', 'HR Offline'))}</span>
          </span>
          ${openHr.anonymous ? `<span class="badge st-violet sm">${icon('lock', 'xs')} ${esc(tr('Ẩn danh', 'Anonymous'))}</span>` : ''}
          <span class="caption muted num">${esc(openHr.id)}</span>
          <span class="caption muted" data-hr-refresh-status role="status"></span>
        </div>
        <div class="hr-session-bar-actions">
          <button type="button" class="btn ghost sm hr-bar-btn" data-action="refresh-hr-chat" data-id="${esc(openHr.id)}">
            ${icon('clock', 'xs')}<span>${esc(tr('Làm mới phản hồi HR', 'Refresh HR'))}</span>
          </button>
          <button type="button" class="btn ghost sm hr-bar-btn" data-action="toggle-hr-close-rating" data-id="${esc(openHr.id)}" aria-expanded="${showRating}">
            ${icon('checkCircle', 'xs')}<span>${esc(tr('Kết thúc hỗ trợ HR', 'End HR chat'))}</span>
          </button>
        </div>
      </div>
      ${showRating ? `
        <div class="hr-close-rating-strip" role="group" aria-label="${esc(tr('Đánh giá hỗ trợ HR', 'Rate HR support'))}">
          <span class="caption muted">${esc(tr('Đánh giá nhanh:', 'Quick rating:'))}</span>
          <div class="hr-inline-stars">
            ${[1, 2, 3, 4, 5].map(star => `
              <button type="button" class="hr-star-btn" data-action="confirm-close-hr-chat" data-id="${esc(openHr.id)}" data-rating="${star}" aria-label="${esc(tr(`Đánh giá ${star} sao và kết thúc`, `Rate ${star} stars and close`))}">
                ${icon('star', 'xs')}<span>${star}</span>
              </button>
            `).join('')}
          </div>
          <button type="button" class="btn ghost sm" data-action="confirm-close-hr-chat" data-id="${esc(openHr.id)}" data-rating="">
            ${esc(tr('Kết thúc không đánh giá', 'Close without rating'))}
          </button>
        </div>
      ` : ''}
    </div>
  `;
}

if (typeof window !== 'undefined' && !window.__cremaHashWatcherInstalled) {
  window.__cremaHashWatcherInstalled = true;
  window.addEventListener('hashchange', () => {
    const h = String(location.hash || '');
    if (h.startsWith('#chatbot')) {
      cremaHrChatState.needsRefresh = true;
    }
  });
}

// Ephemeral request presentation; never add retry payloads to stored history.
let cremaUiRequest = null;
let cremaArrivalId = null;
const CREMA_WAITING_MOTIONS = ['roll', 'bounce', 'peek'];
let cremaWaitingMotionIndex = 0;

function nextCremaWaitingMotion() {
  const motion = CREMA_WAITING_MOTIONS[cremaWaitingMotionIndex];
  cremaWaitingMotionIndex = (cremaWaitingMotionIndex + 1) % CREMA_WAITING_MOTIONS.length;
  return motion;
}

function cremaActiveRequest(convId) {
  const req = cremaUiRequest;
  return req && req.convId === convId && req.userId === state.userId && req.guard === epoch ? req : null;
}

function retryCremaRequest() {
  const req = cremaActiveRequest(state.cremaActiveConvId);
  if (!req || req.phase !== 'offline' || state.chatBusy || !req.run) return;
  req.phase = 'pending';
  req.mascotMotion = nextCremaWaitingMotion();
  req.mascotMotionPlayed = false;
  state.chatBusy = true;
  renderPage(true);
  scrollChat();
  req.run();
}

document.addEventListener('click', event => {
  if (event.target.closest?.('.crema-retry-btn')) retryCremaRequest();
});

function renderCrema(convIdParam) {
  const u = currentUser();
  if (!u) return '';
  const userName = tx(u.short || u.name) || tr('bạn', 'friend');
  const mobile = typeof isMobileShell === 'function' && isMobileShell();

  // Event-driven server sync for AI Profile and User HR Live Sessions (zero polling timers)
  if (isCremaPortalHttpMode()) {
    if ((cremaAiProfileState.fetchedForUser !== u.id || cremaAiProfileState.fetchedEpoch !== epoch) && !cremaAiProfileState.loading) {
      loadUserAiProfile(u.id);
    }
    if ((cremaHrChatState.needsRefresh || cremaHrChatState.fetchedForUser !== u.id) && !cremaHrChatState.loading) {
      loadUserHrChats(u.id);
    }
  }

  // 1. Resolve Active Conversation with strict privacy (local Crema + server-owned HR sessions)
  const userConvs = getUserCremaConversations(u.id);
  const ownedHrSessions = getUserOwnedHrSessions(u.id);
  const localConvIds = new Set(userConvs.map(c => c.id));
  const standaloneHrSessions = ownedHrSessions.filter(s => !localConvIds.has(s.convId));
  let activeId = state.cremaActiveConvId;

  // If route parameter was passed (e.g. #chatbot/CONV-001-1 or #chatbot/HRC-001)
  if (convIdParam && typeof convIdParam === 'string') {
    const matchingLocal = userConvs.find(c => c.id === convIdParam);
    const matchingHr = ownedHrSessions.find(s => s.id === convIdParam || s.convId === convIdParam);
    if (matchingLocal) {
      activeId = matchingLocal.id;
      state.cremaActiveConvId = activeId;
    } else if (matchingHr) {
      activeId = matchingHr.convId || matchingHr.id;
      state.cremaActiveConvId = activeId;
    }
  }

  const matchingStandaloneHr = activeId
    ? standaloneHrSessions.find(s => s.convId === activeId || s.id === activeId)
    : null;

  // Ensure activeId strictly belongs to current user
  if (activeId && !userConvs.some(c => c.id === activeId) && !matchingStandaloneHr) {
    activeId = null;
    state.cremaActiveConvId = null;
  }

  const activeConv = activeId ? userConvs.find(c => c.id === activeId) : null;
  const messages = activeConv ? getCremaMessages(activeConv.id) : [];
  const convHrSessions = activeId ? getHrSessionsForConv(activeId, u.id) : [];
  const openHrSession = activeId ? getOpenHrSessionForConv(activeId, u.id) : null;
  const isStandaloneHrView = !activeConv && Boolean(matchingStandaloneHr);
  const feedback = cremaActiveRequest(activeId);
  const arrivingId = cremaArrivalId;
  cremaArrivalId = null;
  const hasMessages = (activeConv && messages.length > 0) || isStandaloneHrView;
  const pendingTurn = state.chatBusy && feedback?.phase === 'pending';
  const playMotion = pendingTurn && !feedback.mascotMotionPlayed;
  if (playMotion) feedback.mascotMotionPlayed = true;
  const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 1024;
  const isSidebarCollapsed = state.cremaSidebarCollapsed == null ? isNarrow : !!state.cremaSidebarCollapsed;

  // Split pinned and recent conversations
  const pinnedConvs = userConvs.filter(c => c.isPinned);
  const recentConvs = userConvs.filter(c => !c.isPinned);
  const openOwnedHr = ownedHrSessions.find(s => s.status === 'open') || null;
  const aiPersonalizationOn = isAiPersonalizationEnabled();
  const aiProfileOpen = state.cremaAiProfileOpen === u.id && aiPersonalizationOn;

  // P2: Calculate number of active published rule documents in news/regulations
  const newRulesCount = (db.news || []).filter(n =>
    (n.kind === 'rule' || (typeof getArticleKind === 'function' && getArticleKind(n) === 'rule')) &&
    n.status === 'published' &&
    (!n.expires || n.expires >= ENV.businessDate)
  ).length;
  const unresolvedFaqCount = (db.faqs || []).filter(f => !f.resolved).length;

  const mixedChatMarkup = () => {
    const events = convHrSessions.flatMap(session => {
      const list = Array.isArray(session.messages) ? session.messages : [];
      const dividerIndex = list.findIndex(message => message.senderType === 'divider');
      return list.slice(Math.max(0, dividerIndex)).map(message => ({
        time: Date.parse(message.createdAt) || 0,
        render: () => renderHrStreamMessageMarkup(message, session)
      }));
    });
    messages.forEach((message, index) => {
      events.push({
        time: Date.parse(message.createdAt) || 0,
        render: () => chatMessageMarkup(message, index === messages.length - 1,
          message.id === arrivingId, index, { hasOpenHr: Boolean(openHrSession) })
      });
    });
    return events.sort((a, b) => a.time - b.time).map(event => event.render()).join('');
  };

  const standaloneHrHtml = isStandaloneHrView && matchingStandaloneHr
    ? (matchingStandaloneHr.messages || []).map(hm => renderHrStreamMessageMarkup(hm, matchingStandaloneHr)).join('')
    : '';

  return `
    <div class="crema-workspace ${isSidebarCollapsed ? 'sidebar-collapsed' : ''} ${hasMessages ? 'has-conversation' : 'is-empty-state'}">
      <div class="crema-sidebar-scrim" data-action="close-crema-sidebar" aria-hidden="${isSidebarCollapsed ? 'true' : 'false'}"></div>
      <!-- 1. LEFT SIDEBAR: CONVERSATION HISTORY & NAVIGATION -->
      <aside id="crema-sidebar" class="crema-left-sidebar" aria-label="${esc(tr('Thanh lịch sử hội thoại', 'Conversation history sidebar'))}" aria-hidden="${isSidebarCollapsed && isNarrow ? 'true' : 'false'}">
        ${mobile ? `
          <div class="m-crema-sidebar-head">
            <strong class="m-crema-sidebar-title">Crema</strong>
            <button type="button" class="m-icon-btn" data-action="close-crema-sidebar" aria-label="${esc(tr('Đóng thanh lịch sử', 'Close history sidebar'))}">${icon('close', 'sm')}</button>
          </div>
        ` : ''}
        <div class="crema-sidebar-top-nav">
          ${!mobile ? `
            <button type="button" class="crema-nav-btn new-chat-btn ${!activeConv && !isStandaloneHrView ? 'active' : ''}" data-action="new-crema-chat" title="${esc(tr('Bắt đầu cuộc trò chuyện mới', 'Start new conversation'))}">
              <span class="nav-btn-icon text-crema" aria-hidden="true">${icon('plus', 'sm')}</span>
              <span class="nav-btn-text">${tr('Cuộc trò chuyện mới', 'New Chat')}</span>
            </button>
          ` : ''}

          <button type="button" class="crema-nav-btn" data-action="nav-crema-docs" title="${esc(tr('Xem danh mục văn bản quy chế mới tại Bản tin', 'Browse policy updates in News'))}">
            <span class="nav-btn-icon text-muted" aria-hidden="true">${icon('file', 'sm')}</span>
            <span class="nav-btn-text grow text-left">${tr('Văn bản mới', 'New Policies')}</span>
            ${newRulesCount > 0 ? `
              <span class="crema-nav-badge num" title="${esc(tr(`${newRulesCount} văn bản quy định còn hiệu lực`, `${newRulesCount} active policy documents`))}">${newRulesCount}</span>
            ` : ''}
          </button>

          <button type="button" class="crema-nav-btn" data-action="new-named-ticket" title="${esc(tr('Lương, công, bảo hiểm và sự vụ cá nhân được tiếp nhận qua phiếu HR.', 'Payroll, attendance, insurance, and personal requests are handled via HR tickets.'))}">
            <span class="nav-btn-icon text-muted" aria-hidden="true">${icon('ticket', 'sm')}</span>
            <span class="nav-btn-text">${tr('Liên hệ HR', 'Contact HR')}</span>
          </button>

          ${isCremaAdmin(u) ? `
            <button type="button" class="crema-nav-btn" data-action="open-crema-admin" title="${esc(tr('Nạp tài liệu chính sách mới cho Crema AI và xử lý FAQ Backlog', 'Ingest new policies and manage Crema AI FAQ Backlog'))}">
              <span class="nav-btn-icon text-muted" aria-hidden="true">${icon('database', 'sm')}</span>
              <span class="nav-btn-text grow text-left">${tr('Quản trị tri thức &amp; FAQ', 'Knowledge &amp; FAQ Admin')}</span>
              ${unresolvedFaqCount > 0 ? `<span class="crema-nav-badge num" title="${esc(tr(`${unresolvedFaqCount} câu hỏi FAQ chờ bổ sung`, `${unresolvedFaqCount} pending FAQ items`))}">${unresolvedFaqCount}</span>` : ''}
            </button>
          ` : ''}
        </div>

        <div class="crema-sidebar-nav-divider"></div>

        <!-- Scrollable Conversation List -->
        <div class="crema-conv-scrollport" role="list" aria-label="${esc(tr('Danh sách hội thoại', 'Conversations'))}">
          ${ownedHrSessions.length > 0 ? `
            <div class="crema-conv-subgroup-label">${tr('Hỗ trợ HR trực tiếp', 'Live HR Support')}</div>
            <div class="crema-conv-group-items">
              ${ownedHrSessions.map(s => {
                const isAct = activeId === s.convId || activeId === s.id;
                const lastHrReply = (s.messages || []).filter(m => m.senderType === 'hr').length;
                const firstQ = (s.messages || []).find(m => m.id === s.hrSeenFromMsgId)?.text || (s.messages || []).find(m => m.senderType === 'user')?.text || s.id;
                const label = generateConvTitle(firstQ);
                return `
                  <div class="crema-conv-row crema-hr-conv-row ${isAct ? 'is-active' : ''}" role="listitem">
                    <span class="hr-conv-dot ${s.status === 'open' ? 'is-open' : ''}" aria-hidden="true"></span>
                    <button type="button" class="conv-row-btn grow text-left text-truncate" data-action="open-hr-chat-session" data-id="${esc(s.id)}" data-conv-id="${esc(s.convId)}" title="${esc(firstQ)}">
                      <span class="conv-title text-truncate">${esc(label)}</span>
                    </button>
                    <span class="badge ${s.status === 'open' ? 'st-blue' : (s.status === 'escalated' ? 'st-violet' : 'st-slate')} sm num">
                      ${s.status === 'open' ? (lastHrReply > 0 ? `HR · ${lastHrReply}` : 'HR') : (s.linkedTicketCode || tr('Đóng', 'Closed'))}
                    </span>
                  </div>
                `;
              }).join('')}
            </div>
          ` : ''}
          ${userConvs.length === 0 && ownedHrSessions.length === 0 ? `
            <div class="crema-conv-empty muted">${tr('Chưa có hội thoại nào', 'No conversations yet')}</div>
          ` : `
            ${pinnedConvs.length > 0 ? `
              <div class="crema-conv-subgroup-label">${tr('Đã ghim', 'Pinned')}</div>
              <div class="crema-conv-group-items">
                ${pinnedConvs.map(c => renderConvRow(c, activeId)).join('')}
              </div>
            ` : ''}
            ${(pinnedConvs.length > 0 && recentConvs.length > 0) ? `
              <div class="crema-conv-subgroup-label">${tr('Gần đây', 'Recent')}</div>
            ` : ''}
            ${recentConvs.length > 0 ? `
              <div class="crema-conv-group-items">
                ${recentConvs.map(c => renderConvRow(c, activeId)).join('')}
              </div>
            ` : ''}
          `}
        </div>

        ${mobile ? `
          <div class="m-crema-sidebar-foot">
            <div class="m-crema-user-chip">
              ${avatar(u.id, 'sm')}
              <span class="text-truncate">${esc(userName)}</span>
            </div>
            <button type="button" class="m-crema-new-pill" data-action="new-crema-chat">
              ${icon('plus', 'xs')}
              <span>${tr('Cuộc trò chuyện mới', 'New Chat')}</span>
            </button>
          </div>
        ` : ''}
      </aside>

      <!-- 2. RIGHT CANVAS: CHAT EXPERIENCE (EMPTY OR CONVERSATION) -->
      <main class="crema-canvas" aria-label="${esc(tr('Khung hội thoại trợ lý Crema', 'Crema Assistant Chat'))}">
        <header class="crema-canvas-topbar between items-center">
          <div class="crema-topbar-left row gap8 items-center minw0">
            <button type="button" class="icon-btn sm canvas-sidebar-toggle" data-action="toggle-crema-sidebar" title="${esc(tr('Thanh bên lịch sử', 'Toggle history sidebar'))}" aria-label="${esc(tr('Thanh bên lịch sử', 'History sidebar'))}">
              ${icon('menu', 'sm')}
            </button>
            ${hasMessages ? `
              <div class="canvas-title-group row gap8 items-center minw0">
                ${cremaMascotMarkup('header')}
                <strong class="canvas-app-name text-truncate">${S.nav.chatbot}</strong>
                ${openHrSession ? `<span class="badge st-blue sm crema-topbar-hr-pill">${esc(tr('HR trực tiếp', 'Live HR'))}</span>` : ''}
              </div>
            ` : ''}
          </div>
          <div class="crema-topbar-right row gap8 items-center">
            ${aiPersonalizationOn ? `
              <button
                type="button"
                class="btn ghost sm crema-ai-profile-toggle ${aiProfileOpen ? 'is-active' : ''}"
                data-action="toggle-ai-profile-drawer"
                aria-expanded="${aiProfileOpen}"
                aria-controls="crema-ai-profile-drawer"
                title="${esc(tr('Tùy chỉnh độ dài, giọng điệu và ghi nhớ trình bày của Crema AI', 'Personalize Crema AI style and memories'))}"
              >
                ${icon('palette', 'xs')}
                <span class="crema-ai-toggle-label">${esc(tr('Cá nhân hóa AI', 'AI Style'))}</span>
              </button>
            ` : ''}
            <button type="button" class="icon-btn sm canvas-new-chat-btn" data-action="new-crema-chat" title="${esc(tr('Cuộc trò chuyện mới', 'New chat'))}" aria-label="${esc(tr('Cuộc trò chuyện mới', 'New chat'))}">
              ${icon('compose', 'sm')}
            </button>
          </div>
        </header>

        ${renderAiProfileDrawer(u)}
        ${renderCremaFirstStyle(u)}

        ${!hasMessages && openOwnedHr ? `
          <div class="crema-active-hr-strip">
            <button type="button" class="crema-active-hr-strip-btn" data-action="open-hr-chat-session" data-id="${esc(openOwnedHr.id)}" data-conv-id="${esc(openOwnedHr.convId)}">
              <span class="hr-presence-dot is-online" aria-hidden="true"></span>
              <span class="text-truncate"><strong>${esc(tr('Phiên hỗ trợ HR đang mở', 'Active HR chat'))}</strong> · <span class="num">${esc(openOwnedHr.id)}</span></span>
              <span class="badge st-blue sm">${esc(tr('Xem phản hồi HR', 'Open'))}</span>
            </button>
          </div>
        ` : ''}

        ${!hasMessages ? (mobile ? `
          <!-- A1. MOBILE EMPTY STATE (CLAUDE-FIRST CLEAN + LAZY GEMINI HINTS) -->
          <div class="crema-canvas-body empty-canvas-state m-crema-empty">
            <div class="crema-hero-stage m-crema-hero-claude">
              <div class="crema-hero-brand-stack">
                ${cremaMascotMarkup('hero')}
                <h1 class="crema-greeting-main">${S.nav.chatbot}</h1>
              </div>
            </div>

            <div class="crema-empty-bottom">
              <div id="crema-idle-hints" class="crema-idle-hints" aria-hidden="true">
                ${(S.crema.sampleQuestionPills || []).slice(0, 3).map((pill, i) => {
                  const fullQuery = S.crema.sampleQuestions[i] || pill.short;
                  return `
                    <button type="button" class="crema-idle-hint-row" data-action="crema-suggestion" data-index="${i}" style="--hint-delay:${i * 75}ms" title="${esc(fullQuery)}" aria-label="${esc(fullQuery)}">
                      <span class="pill-icon" aria-hidden="true">${icon(pill.icon || 'shield', 'xs')}</span>
                      <span class="pill-text">${esc(pill.short)}</span>
                    </button>
                  `;
                }).join('')}
              </div>

              <div class="crema-bottom-dock m-crema-dock-clean">
                <div class="crema-dock-inner">
                  ${renderCremaComposerForm({ isMobile: true, isDock: true, hrSessionOpen: false })}
                </div>
              </div>
            </div>
          </div>
        ` : `
          <!-- A2. DESKTOP EMPTY STATE -->
          <div class="crema-canvas-body empty-canvas-state">
            <div class="crema-hero-stage">
              <div class="crema-hero-brand-stack">
                ${cremaMascotMarkup('hero')}
                <h1 class="crema-greeting-main">${S.nav.chatbot}</h1>
              </div>

              <div class="crema-hero-input-wrap">
                ${renderCremaComposerForm({ isMobile: false, isDock: false, hrSessionOpen: false })}
              </div>

              <div class="crema-suggestion-pills">
                ${(S.crema.sampleQuestionPills || []).map((pill, i) => {
                  const fullQuery = S.crema.sampleQuestions[i] || pill.short;
                  return `
                    <button type="button" class="crema-pill" data-action="crema-suggestion" data-index="${i}" title="${esc(fullQuery)}" aria-label="${esc(fullQuery)}">
                      <span class="pill-icon text-muted" aria-hidden="true">${icon(pill.icon || 'shield', 'xs')}</span>
                      <span class="pill-text">${esc(pill.short)}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
          </div>
        `) : `
          <!-- B. CONVERSATION STATE: SCROLLABLE CHAT MESSAGES + DOCKED INPUT -->
          <div class="crema-canvas-body conversation-canvas-state">
            <div id="chat-messages" class="crema-messages-scrollport" aria-live="polite">
              <div class="crema-messages-column">
                ${isStandaloneHrView
                  ? standaloneHrHtml
                  : mixedChatMarkup()}
                ${pendingTurn ? `
                  <div class="chat-msg crema-turn-feedback" role="status">
                    <span class="crema-waiting-pill" aria-hidden="true">
                      ${cremaMascotMarkup('status', 'received', { motion: feedback.mascotMotion, playMotion })}
                      <span class="crema-waiting-dots"><i></i><i></i><i></i></span>
                    </span>
                    <span>${tr('Đã nhận câu hỏi. Đang chờ trả lời…', 'Question received. Waiting for an answer…')}</span>
                  </div>
                ` : ''}
                ${feedback?.phase === 'offline' ? `
                  <div class="chat-msg crema-turn-feedback is-offline">
                    <div role="status">${cremaMascotMarkup('status', 'error')} <span>${tr('Không kết nối được với Crema. Có thể thử lại câu hỏi này.', "Couldn't connect to Crema. You can retry this question.")}</span></div>
                    <button type="button" class="btn ghost sm crema-retry-btn">${tr('Thử lại', 'Retry')}</button>
                  </div>
                ` : ''}
              </div>
            </div>

            <div class="crema-bottom-dock ${mobile ? 'm-crema-dock-clean' : ''}">
              <div class="crema-dock-inner">
                ${renderActiveHrSessionBar(openHrSession)}
                ${renderCremaComposerForm({ isMobile: mobile, isDock: true, hrSessionOpen: Boolean(openHrSession) })}
              </div>
            </div>
          </div>
        `}
      </main>
    </div>
  `;
}

function renderConvRow(conv, activeId) {
  const isActive = conv.id === activeId;
  const isMenuOpen = state.openConvMenuId === conv.id;
  const isRenaming = state.renamingConvId === conv.id;

  return `
    <div class="crema-conv-row ${isActive ? 'is-active' : ''} ${isMenuOpen ? 'menu-open' : ''}" data-conv-id="${conv.id}" role="listitem">
      <!-- Left Hollow Circle Dot -->
      <span class="conv-hollow-circle" aria-hidden="true">
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <circle cx="5" cy="5" r="3.75" stroke="currentColor" stroke-width="1.5" />
        </svg>
      </span>

      <!-- Title / Inline Rename Input -->
      ${isRenaming ? `
        <div class="conv-rename-wrap grow">
          <input 
            type="text" 
            class="conv-rename-input" 
            value="${esc(conv.title)}" 
            maxlength="80" 
            autofocus 
            data-action="rename-input" 
            data-id="${conv.id}" 
            aria-label="${esc(tr('Đổi tên cuộc trò chuyện', 'Rename conversation'))}"
          >
        </div>
      ` : `
        <button type="button" class="conv-row-btn grow text-left text-truncate" data-action="open-crema-conv" data-id="${conv.id}" title="${esc(tx(conv.title))}">
          <span class="conv-title text-truncate">${esc(tx(conv.title))}</span>
        </button>
      `}

      <!-- Button ⋯ (visible on hover / focus / mobile touch) -->
      <div class="conv-actions-wrap">
        <button 
          type="button" 
          class="icon-btn xs conv-more-btn" 
          data-action="toggle-crema-conv-menu" 
          data-id="${conv.id}" 
          title="${esc(tr('Tùy chọn cuộc trò chuyện', 'Conversation options'))}" 
          aria-label="${esc(tr('Tùy chọn cuộc trò chuyện', 'Conversation options'))}" 
          aria-haspopup="true" 
          aria-expanded="${isMenuOpen}"
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
            <circle cx="3" cy="8" r="1.5"/>
            <circle cx="8" cy="8" r="1.5"/>
            <circle cx="13" cy="8" r="1.5"/>
          </svg>
        </button>

        <!-- 3-Item Popup Menu -->
        ${isMenuOpen ? `
          <div class="crema-conv-dropdown-menu" role="menu" aria-label="${esc(tr('Tùy chọn hội thoại', 'Conversation menu'))}">
            <!-- 1. Ghim / Bỏ ghim -->
            <button type="button" class="conv-menu-item" role="menuitem" data-action="pin-crema-conv" data-id="${conv.id}">
              <span class="menu-item-icon" aria-hidden="true">${icon('bookmark', 'xs')}</span>
              <span class="menu-item-text grow text-left">${conv.isPinned ? tr('Bỏ ghim', 'Unpin') : tr('Ghim', 'Pin')}</span>
              <span class="menu-item-kbd muted" aria-hidden="true">P</span>
            </button>

            <!-- 2. Đổi tên -->
            <button type="button" class="conv-menu-item" role="menuitem" data-action="start-rename-crema-conv" data-id="${conv.id}">
              <span class="menu-item-icon" aria-hidden="true">${icon('edit', 'xs')}</span>
              <span class="menu-item-text grow text-left">${tr('Đổi tên', 'Rename')}</span>
              <span class="menu-item-kbd muted" aria-hidden="true">R</span>
            </button>

            <div class="conv-menu-divider" role="separator"></div>

            <!-- 3. Xóa (Red text, separated by line) -->
            <button type="button" class="conv-menu-item item-danger" role="menuitem" data-action="confirm-delete-crema-conv" data-id="${conv.id}">
              <span class="menu-item-icon" aria-hidden="true">${icon('trash', 'xs')}</span>
              <span class="menu-item-text grow text-left">${S.common.delete}</span>
              <span class="menu-item-kbd" aria-hidden="true">D</span>
            </button>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

function chatMessageMarkup(m, isLastMsg = false, isArriving = false, index = 0, { hasOpenHr = false } = {}) {
  if (m.role === 'user') {
    const sessionImgs = (typeof cremaSessionImages !== 'undefined' && cremaSessionImages[m.id]) ? cremaSessionImages[m.id] : [];
    const hasSessionImgs = sessionImgs.length > 0;
    const hasStoredCount = (m.imageCount || 0) > 0;
    const hasText = !!(m.text && String(m.text).trim().length > 0);

    return `
      <div class="chat-msg user-msg">
        <div class="user-bubble">
          ${hasSessionImgs ? `
            <div class="user-msg-attachments mb6">
              ${sessionImgs.map((img, idx) => `
                <button type="button" class="user-msg-thumb-btn" data-action="view-chat-image" data-msg-id="${m.id}" data-idx="${idx}" aria-label="${esc(S.crema.imageModalTitle)}: ${esc(img.name)}" title="${esc(img.name)}">
                  <img src="${img.url}" alt="${esc(img.name)}" class="user-msg-thumb-img">
                </button>
              `).join('')}
            </div>
          ` : (hasStoredCount ? `
            <div class="user-msg-persisted-notice mb6">
              <span class="persisted-notice-icon text-muted" aria-hidden="true">${icon('image', 'xs')}</span>
              <span class="persisted-notice-text">${fmt(S.crema.attachedImagesNotice, { n: m.imageCount })}</span>
            </div>
          ` : '')}
          ${hasText ? `<p class="msg-text">${esc(tx(m.text))}</p>` : ''}
        </div>
      </div>
    `;
  }
  const d = m.doc ? db.documents.find(doc => doc.id === m.doc) : null;
  const c = d?.clauses?.find(cl => cl.id === m.clause);
  const isDocExpired = d ? (d.status === 'expired' || (d.expires && d.expires < ENV.businessDate)) : false;

  let text = m.text;
  if (!m.isRag && m.kind === 'answer' && !c && !isDocExpired) text = S.crema.notCurrent;

  let badgeHtml = '';
  if (m.ragStatus === 'ANSWERED' && m.kind === 'answer' && !cremaHasLiveCitation(m)) {
    badgeHtml = `<span class="badge neutral sm">${icon('help','xs')} ${tr('Không có nguồn trích dẫn', 'No Source Cited')}</span>`;
  } else if (m.ragStatus === 'RATE_LIMITED') {
    badgeHtml = `<span class="badge st-amber sm">${icon('alert','xs')} ${tr('Tạm giới hạn tốc độ', 'Rate Limited')}</span>`;
  } else if (m.ragStatus === 'OUT_OF_SCOPE' || (!m.ragStatus && m.kind === 'unknown')) {
    badgeHtml = `<span class="badge neutral sm">${icon('help','xs')} ${tr('Chưa có quy định', 'No Policy Match')}</span>`;
  } else if (m.ragStatus === 'ABSTAINED_VERIFIER') {
    badgeHtml = `<span class="badge st-amber sm">${icon('alert','xs')} ${tr('Chưa xác thực nguồn', 'Unverified Source')}</span>`;
  } else if (m.ragStatus === 'NEEDS_HR_TICKET') {
    badgeHtml = `<span class="badge st-amber sm">${icon('briefcase','xs')} ${tr('Hồ sơ cá nhân · Cần HR', 'Personal Record · HR Needed')}</span>`;
  } else if (m.ragStatus === 'REFUSED_INJECTION') {
    badgeHtml = `<span class="badge st-slate sm">${icon('shield','xs')} ${tr('Yêu cầu bị từ chối', 'Request Refused')}</span>`;
  } else if (m.kind === 'refusal') {
    badgeHtml = `<span class="badge st-amber sm">${icon('briefcase','xs')} ${tr('Cần Phòng Nhân sự', 'HR Support Needed')}</span>`;
  } else if (m.kind === 'sensitive') {
    badgeHtml = `<span class="badge st-slate sm">${icon('lock','xs')} ${tr('Khiếu nại bảo mật', 'Confidential Report')}</span>`;
  }

  const showFollowUps = isLastMsg && !state.chatBusy && !hasOpenHr && Array.isArray(m.followUpSuggestions) && m.followUpSuggestions.length > 0;
  const isPriorityHandoff = Boolean(
    m.handoffRecommended ||
    ['OUT_OF_SCOPE', 'NEEDS_HR_TICKET', 'ABSTAINED_VERIFIER'].includes(m.ragStatus) ||
    ['unknown', 'refusal', 'sensitive'].includes(m.kind)
  );
  const showAnonCheckbox = Boolean(
    isPriorityHandoff && (m.kind === 'sensitive' || m.ragStatus === 'NEEDS_HR_TICKET' || m.kind === 'refusal')
  );
  const canRequestHr = isLiveHrChatEnabled() && !hasOpenHr && m.ragStatus !== 'RATE_LIMITED' && m.ragStatus !== 'REFUSED_INJECTION';
  const aiPersonalizationOn = isAiPersonalizationEnabled();

  return `
    <div class="chat-msg assistant-msg kind-${m.kind || 'answer'}${isArriving ? ' crema-answer-arriving' : ''}" data-msg-id="${esc(m.id)}">
      <div class="assistant-author-row row gap8 items-center mb6 wrap">
        ${cremaMascotMarkup('author', cremaMessagePose(m), { index })}
        <strong class="crema-author-name">${S.nav.chatbot}</strong>
        ${badgeHtml}
        ${m.hasPartialExpiryWarning ? `<span class="badge st-amber sm">${icon('alert','xs')} ${tr('Lưu ý hiệu lực pháp lý', 'Policy validity notice')}</span>` : ''}
      </div>
      ${m.offlineFallback ? `<p class="crema-offline-label">${tr('Tra cứu mẫu ngoại tuyến', 'Offline sample lookup')}</p>` : ''}
      <div class="assistant-body">
        <p class="msg-text">${esc(text)}</p>
      </div>
      ${cremaCitationMarkup(m)}
      ${showFollowUps ? `
        <div class="crema-followup-chips mt10" role="group" aria-label="${esc(tr('Gợi ý câu hỏi tiếp theo', 'Follow-up suggestions'))}">
          ${m.followUpSuggestions.map(sug => `
            <button type="button" class="crema-pill crema-followup-chip" data-action="crema-followup" data-query="${esc(sug)}">
              <span class="pill-text">${esc(sug)}</span>
            </button>
          `).join('')}
        </div>
      ` : ''}
      <div class="crema-msg-footer-bar mt10">
        ${canRequestHr ? `
          <div class="crema-hr-request-inline">
            <button
              type="button"
              class="btn ${isPriorityHandoff ? 'primary' : 'ghost'} sm crema-request-hr-btn"
              data-action="start-hr-chat"
              data-msg-id="${esc(m.id)}"
              ${cremaHrChatState.sending ? 'disabled' : ''}
            >
              ${icon('users', 'xs')}<span>${esc(S.hrChat?.requestHr || tr('Yêu cầu HR trả lời', 'Ask HR to reply'))}</span>
            </button>
            ${showAnonCheckbox ? `
              <label class="hr-anon-inline-check">
                <input type="checkbox" class="hr-anon-inline-input" data-hr-anon-for="${esc(m.id)}" ${m.kind === 'sensitive' ? 'checked' : ''}>
                <span>${esc(tr('Ẩn danh (Quy tắc ứng xử)', 'Anonymous (Code of Conduct)'))}</span>
              </label>
            ` : ''}
          </div>
        ` : ''}
        ${aiPersonalizationOn ? `
          <div class="crema-quick-feedback-row" role="group" aria-label="${esc(tr('Phản hồi kiểu trình bày', 'Style feedback'))}">
            <button type="button" class="crema-pref-chip" data-action="crema-quick-pref" data-pref="shorter">${esc(tr('Ngắn hơn', 'Shorter'))}</button>
            <button type="button" class="crema-pref-chip" data-action="crema-quick-pref" data-pref="detailed">${esc(tr('Chi tiết hơn', 'More detail'))}</button>
            <button type="button" class="crema-pref-chip" data-action="crema-quick-pref" data-pref="remember">${esc(tr('Nhớ kiểu này', 'Remember style'))}</button>
            ${m.suggestedMemory ? `
              <button type="button" class="crema-pref-chip is-suggested" data-action="crema-quick-pref" data-pref="suggested" data-text="${esc(m.suggestedMemory)}">
                ${icon('plus', 'xs')}<span>${esc(m.suggestedMemory)}</span>
              </button>
            ` : ''}
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

function cremaCitationText(value) {
  return typeof value === 'string' ? value : '';
}

function cremaCitationDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(cremaCitationText(value)) ? dateLabel(value) : '';
}

function cremaCitationPage(value) {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? fmt(S.common.page, { n: page }) : '';
}

function cremaCitationMatchText(value) {
  return cremaCitationText(value).normalize('NFC').replace(/\s+/g, ' ').trim();
}

function cremaLocalCitationDoc(docId) {
  // The library and its sample PDFs are available to signed-in portal users.
  return currentUser() && typeof docId === 'string' && db?.documents?.find(d => d.id === docId);
}

function cremaCitationSources(message) {
  if (!currentUser() || message?.role !== 'assistant') return [];
  if (message.isRag) {
    if (message.ragStatus !== 'ANSWERED' || !Array.isArray(message.citations)) return [];
    return message.citations.flatMap((raw, index) => {
      if (!raw || typeof raw !== 'object') return [];
      const section = cremaCitationText(raw.section_code);
      const page = cremaCitationPage(raw.page_number);
      const title = cremaCitationText(raw.doc_title);
      const doc = cremaLocalCitationDoc(raw.doc_id);
      const quote = cremaCitationText(raw.verbatim_quote);
      const comparableQuote = cremaCitationMatchText(quote);
      // Live citations can point outside the sample library. Do not associate them
      // with a sample PDF unless exact identity, location and quoted text agree.
      const matchingClauses = section && comparableQuote && doc ? (doc.clauses || []).filter(clause =>
        (clause.id === section || cremaCitationMatchText(clause.code) === cremaCitationMatchText(section)) &&
        (raw.page_number == null || (page && Number(clause.page) === Number(raw.page_number))) &&
        cremaCitationMatchText(clause.text || clause.body).includes(comparableQuote)
      ) : [];
      const matchingClause = matchingClauses.length === 1 ? matchingClauses[0] : null;
      const label = cremaCitationText(raw.short_label) || section || title || cremaCitationText(raw.display_label);
      if (!label) return [];
      return [{
        index, label, page,
        title: title || cremaCitationText(raw.display_label) || label,
        section, clauseTitle: cremaCitationText(raw.section_title),
        date: cremaCitationDate(raw.effective_date),
        quote, context: cremaCitationText(raw.source_excerpt),
        doc: matchingClause ? doc : null, clause: matchingClause, live: true,
        warning: raw.partial_expiry_warning ? tr('Lưu ý hiệu lực pháp lý', 'Policy validity notice') : ''
      }];
    });
  }
  const doc = cremaLocalCitationDoc(message.doc);
  const clause = doc?.clauses?.find(c => c.id === message.clause);
  if (!doc || !clause) return [];
  const isExpired = doc.status === 'expired' || (doc.expires && doc.expires < ENV.businessDate);
  return [{
    index: 0, label: tx(clause.title || clause.code), title: tx(doc.title),
    section: tx(clause.code), page: cremaCitationPage(clause.page),
    date: cremaCitationDate(doc.effective), file: doc.name,
    text: cremaCitationText(clause.text || clause.body), doc, clause, live: false,
    warning: isExpired
      ? tr('Văn bản hết hiệu lực, chỉ dùng để đối chiếu.', 'Expired policy, for reference only.')
      : ''
  }];
}

function cremaCitationPanelContent(source) {
  const clauseHeading = source.live
    ? [source.section, source.clauseTitle]
      .filter((value, index, parts) => value && parts.indexOf(value) === index).join(' · ')
    : source.label;
  const hasEvidence = source.live ? Boolean(source.quote.trim() || source.context.trim()) : Boolean(source.text.trim());
  return `
    <header class="crema-citation-paper-header">
      <p class="crema-citation-kicker">${source.live
        ? tr('Nguồn trích dẫn', 'Citation source')
        : tr('Văn bản mẫu · Nguyên văn', 'Sample policy · Original text')}</p>
      <strong class="crema-citation-doc-title">${esc(source.title)}</strong>
      ${source.file ? `<p class="crema-citation-file">${esc(source.file)}</p>` : ''}
      <p class="crema-citation-meta">
        ${[!source.live ? source.section : '', source.page, source.date ? tr('Hiệu lực: ', 'Effective: ') + source.date : '']
          .filter(Boolean).map(value => `<span>${esc(value)}</span>`).join('')}
      </p>
    </header>
    ${source.warning ? `<p class="crema-citation-warning">${icon('alert', 'xs')} ${esc(source.warning)}</p>` : ''}
    <div class="crema-citation-paper-body">
      ${clauseHeading ? `<strong class="crema-citation-clause-title">${esc(clauseHeading)}</strong>` : ''}
      ${!source.live && source.text.trim() ? `
        <blockquote class="crema-citation-clause-text" lang="vi">${esc(source.text)}</blockquote>
      ` : ''}
      ${source.live && source.quote.trim() ? `
        <p class="crema-citation-caption">${tr('Trích dẫn nguyên văn', 'Verbatim quotation')}</p>
        <blockquote class="crema-citation-clause-text citation-quote-box">${esc(source.quote)}</blockquote>
      ` : ''}
      ${source.live && source.context.trim() && source.context !== source.quote ? `
        <p class="crema-citation-caption">${tr('Ngữ cảnh trong tài liệu', 'Excerpt from the source')}</p>
        <p class="crema-citation-source-context">${esc(source.context)}</p>
      ` : ''}
      ${!hasEvidence ? `<p class="crema-citation-caption">${tr(
        'Không có đoạn nguyên văn để hiển thị trong cuộc trò chuyện.',
        'No original passage is available to show in this conversation.'
      )}</p>` : ''}
    </div>
    <footer class="crema-citation-actions">
      ${source.doc ? `
        <button type="button" class="btn ghost sm crema-citation-source-link" data-action="read-document"
          data-id="${esc(source.doc.id)}" data-clause="${esc(source.clause.id)}">
          ${icon('file', 'sm')} ${source.live ? tr('Xem bản trong thư viện', 'View library copy') : tr('Xem toàn bộ văn bản', 'View full document')}
        </button>
        <button type="button" class="btn ghost sm crema-citation-pdf" data-action="download-document" data-id="${esc(source.doc.id)}">
          ${icon('download', 'sm')} ${tr('Tải PDF mẫu', 'Download sample PDF')}
        </button>
      ` : `
        <p class="crema-citation-caption">${tr('Không có bản PDF của nguồn này trong cổng thông tin.', 'This source PDF is not in the portal library.')}</p>
        <button type="button" class="btn ghost sm crema-citation-source-link" data-action="open-library">
          ${icon('file', 'sm')} ${tr('Mở thư viện quy chế', 'Open policy library')}
        </button>
      `}
    </footer>
  `;
}

function cremaCitationMarkup(message) {
  const sources = cremaCitationSources(message);
  if (!sources.length) return '';
  const selected = state.openCremaCitation;
  return `
    <div class="crema-citations" role="group" aria-label="${esc(tr('Nguồn trích dẫn', 'Citation sources'))}">
      ${sources.map(source => {
        const panelId = `crema-citation-${message.id}-${source.index}`;
        const isOpen = selected?.msgId === message.id && selected.idx === source.index;
        const summaryMeta = [source.live ? source.page : source.section, !source.live ? source.page : '',
          !source.live ? source.file : '', source.warning].filter(Boolean);
        return `
          <div class="crema-citation">
            <button type="button" class="crema-citation-trigger" data-action="toggle-crema-citation"
              id="${esc(panelId)}-toggle" aria-controls="${esc(panelId)}" aria-expanded="${isOpen}"
              data-msg-id="${esc(message.id)}" data-idx="${source.index}">
              <span class="crema-citation-file-icon" aria-hidden="true">${icon('file', 'sm')}</span>
              <span class="crema-citation-summary">
                <strong>${esc(source.label)}</strong>
                ${summaryMeta.length ? `<small>${summaryMeta.map(esc).join(' · ')}</small>` : ''}
              </span>
              <span class="crema-citation-chevron" aria-hidden="true">${icon('chevron', 'sm')}</span>
            </button>
            <section class="crema-citation-panel" id="${esc(panelId)}" aria-labelledby="${esc(panelId)}-toggle"${isOpen ? '' : ' hidden'}>
              ${isOpen ? cremaCitationPanelContent(source) : ''}
            </section>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function toggleCremaCitation(control) {
  const u = currentUser();
  const chat = document.getElementById('chat-messages');
  const conversation = u && state.route === 'chatbot' && getCremaConversation(state.cremaActiveConvId, u.id);
  if (!conversation || !chat?.contains(control)) return;
  const msgId = control.dataset.msgId;
  const idx = Number(control.dataset.idx);
  if (!Number.isSafeInteger(idx) || idx < 0) return;
  const message = getCremaMessages(conversation.id).find(m => m.id === msgId);
  const source = cremaCitationSources(message).find(c => c.index === idx);
  const panel = document.getElementById(control.getAttribute('aria-controls'));
  if (!source || !panel || panel.parentElement !== control.parentElement) return;
  const wasOpen = control.getAttribute('aria-expanded') === 'true';
  chat.querySelectorAll('.crema-citation-trigger[aria-expanded="true"]').forEach(trigger => {
    trigger.setAttribute('aria-expanded', 'false');
    const openPanel = document.getElementById(trigger.getAttribute('aria-controls'));
    if (openPanel?.parentElement !== trigger.parentElement) return;
    openPanel.hidden = true;
    openPanel.replaceChildren();
  });
  state.openCremaCitation = wasOpen ? null : { msgId, idx };
  if (wasOpen) return;
  panel.innerHTML = cremaCitationPanelContent(source);
  panel.hidden = false;
  control.setAttribute('aria-expanded', 'true');
}

  /* === CONSTANTS FOR IMAGE ATTACHMENTS === */
  const MAX_CREMA_IMAGES = 3;
  const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
  const MAX_IMAGE_DIMENSION = 1600; // max length on longest side

  /* === RUNTIME TRANSIENT STATE === */
  let cremaPendingAttachments = [];
  const cremaSessionImages = (typeof window !== 'undefined' && window.cremaSessionImages) ? window.cremaSessionImages : {};
  if (typeof window !== 'undefined') window.cremaSessionImages = cremaSessionImages;
  let cremaJustUsedVoice = false;
  let cremaVoiceEdited = false;

  function isMobileOrTouch() {
    if (typeof window === 'undefined') return false;
    return ('ontouchstart' in window) ||
      (navigator.maxTouchPoints && navigator.maxTouchPoints > 0) ||
      /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
  }

  function getCremaCurrentHintText() {
    if (cremaPendingAttachments.length > 0) {
      return S.crema.imageHint;
    }
    if (cremaJustUsedVoice && !cremaVoiceEdited) {
      return S.crema.speechReviewNote;
    }
    if (isMobileOrTouch() || (typeof isCompactOrTouch === 'function' && isCompactOrTouch())) {
      return '';
    }
    return tr('Nhấn Enter để gửi', 'Press Enter to send');
  }

  let _cremaIdleTimer = null;
  function cancelCremaIdleHints() {
    if (_cremaIdleTimer) {
      clearTimeout(_cremaIdleTimer);
      _cremaIdleTimer = null;
    }
  }

  function hideCremaIdleHints() {
    cancelCremaIdleHints();
    const el = $('#crema-idle-hints');
    if (el) {
      el.classList.remove('is-visible');
      el.setAttribute('aria-hidden', 'true');
    }
  }

  function scheduleCremaIdleHints(delayMs = 2400) {
    cancelCremaIdleHints();
    const el = $('#crema-idle-hints');
    if (!el || state.route !== 'chatbot') return;
    const inp = $('#crema-input');
    const ws = $('.crema-workspace');
    const hasText = !!(inp && (inp.value || '').trim().length > 0);
    const drawerOpen = !!(ws && !ws.classList.contains('sidebar-collapsed'));
    if (hasText || cremaPendingAttachments.length > 0 || state.cremaAttachMenuOpen || drawerOpen || state.chatBusy) {
      hideCremaIdleHints();
      return;
    }
    _cremaIdleTimer = setTimeout(() => {
      _cremaIdleTimer = null;
      const target = $('#crema-idle-hints');
      const curInp = $('#crema-input');
      const curWs = $('.crema-workspace');
      const curHasText = !!(curInp && (curInp.value || '').trim().length > 0);
      const curDrawerOpen = !!(curWs && !curWs.classList.contains('sidebar-collapsed'));
      if (!target || state.route !== 'chatbot' || curHasText || cremaPendingAttachments.length > 0 || state.cremaAttachMenuOpen || curDrawerOpen || state.chatBusy) return;
      target.classList.add('is-visible');
      target.setAttribute('aria-hidden', 'false');
    }, delayMs);
  }

  function toggleCremaSidebarInPlace(forceCollapsed = null) {
    const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 1024;
    const cur = state.cremaSidebarCollapsed == null ? isNarrow : !!state.cremaSidebarCollapsed;
    const next = forceCollapsed == null ? !cur : !!forceCollapsed;
    state.cremaSidebarCollapsed = next;
    const ws = $('.crema-workspace');
    if (!ws) {
      renderPage(true);
      return;
    }
    ws.classList.toggle('sidebar-collapsed', next);
    const scrim = $('.crema-sidebar-scrim', ws);
    const aside = $('#crema-sidebar', ws);
    if (scrim) scrim.setAttribute('aria-hidden', next ? 'true' : 'false');
    if (aside) aside.setAttribute('aria-hidden', (next && isNarrow) ? 'true' : 'false');
    if (!next) hideCremaIdleHints();
    else scheduleCremaIdleHints();
  }

  function toggleCremaAttachInPlace(forceOpen = null) {
    const next = forceOpen == null ? !state.cremaAttachMenuOpen : !!forceOpen;
    state.cremaAttachMenuOpen = next;
    const pop = $('.crema-attach-popover');
    const btn = $('#crema-plus-btn') || $('#crema-dock-plus-btn');
    if (!pop) {
      renderPage(true);
      return;
    }
    pop.classList.toggle('is-open', next);
    pop.setAttribute('aria-hidden', next ? 'false' : 'true');
    if (btn) btn.setAttribute('aria-expanded', next ? 'true' : 'false');
    if (next) hideCremaIdleHints();
    else scheduleCremaIdleHints();
  }

  function renderCremaAttachPopover(isOpen = false) {
    const isTouch = isMobileOrTouch();
    return `
      <div class="crema-attach-popover ${isOpen ? 'is-open' : ''}" role="menu" aria-label="${esc(S.crema.attachImage)}" aria-hidden="${isOpen ? 'false' : 'true'}">
        <button type="button" class="crema-attach-menu-item" role="menuitem" data-action="crema-trigger-upload" title="${esc(S.crema.uploadImage)}">
          <span class="attach-item-icon text-muted" aria-hidden="true">${icon('upload', 'sm')}</span>
          <span class="attach-item-text">${esc(S.crema.uploadImage)}</span>
        </button>
        ${isTouch ? `
          <button type="button" class="crema-attach-menu-item" role="menuitem" data-action="crema-trigger-camera" title="${esc(S.crema.takePhoto)}">
            <span class="attach-item-icon text-muted" aria-hidden="true">${icon('camera', 'sm')}</span>
            <span class="attach-item-text">${esc(S.crema.takePhoto)}</span>
          </button>
        ` : ''}
      </div>
    `;
  }

  function renderCremaPendingAttachmentsHtml() {
    if (!cremaPendingAttachments.length) return '';
    return cremaPendingAttachments.map(att => `
      <div class="crema-thumb-item ${att.isProcessing ? 'is-processing' : ''}" data-id="${att.id}">
        <img src="${att.dataUrl || att.previewUrl}" alt="${esc(att.name)}" class="crema-thumb-img">
        ${att.isProcessing ? `
          <div class="crema-thumb-spinner" title="${esc(S.crema.imageProcessing)}" aria-label="${esc(S.crema.imageProcessing)}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" class="spin-icon">
              <circle cx="12" cy="12" r="10" stroke-opacity="0.3"></circle>
              <path d="M12 2a10 10 0 0 1 10 10"></path>
            </svg>
          </div>
        ` : `
          <button type="button" class="crema-thumb-remove" data-action="remove-crema-attachment" data-id="${att.id}" aria-label="${esc(tr(`Xóa ảnh ${att.name}`, `Remove image ${att.name}`))}" title="${esc(tr('Xóa ảnh', 'Remove image'))}">
            ${icon('close', 'xs')}
          </button>
        `}
      </div>
    `).join('');
  }

  function updateCremaAttachmentsUi() {
    const container = $('#crema-input-attachments');
    if (container) {
      container.innerHTML = renderCremaPendingAttachmentsHtml();
      container.classList.toggle('has-attachments', cremaPendingAttachments.length > 0);
    }
    const forms = [$('#crema-form')].filter(Boolean);
    forms.forEach(f => {
      f.classList.toggle('has-attachments', cremaPendingAttachments.length > 0);
    });
    if (cremaPendingAttachments.length > 0) hideCremaIdleHints();
    else scheduleCremaIdleHints(2400);
  }

  function updateCremaHintSlot() {
    const slot = $('#crema-hint-slot');
    const forms = [$('#crema-form')].filter(Boolean);
    const input = $('#crema-input');
    const hasText = input && (input.value || '').trim().length > 0;
    const hasImages = cremaPendingAttachments.length > 0;
    const isVoiceReview = cremaJustUsedVoice && !cremaVoiceEdited;

    forms.forEach(f => {
      f.classList.toggle('has-attachments', hasImages);
      f.classList.toggle('has-voice-review', isVoiceReview);
      f.classList.toggle('has-text', hasText);
    });

    if (!slot) return;
    slot.textContent = getCremaCurrentHintText();
  }

  function processImageWithCanvas(file, callback) {
    if (!file) return callback(new Error('No file'));
    if (typeof FileReader === 'undefined' || typeof Image === 'undefined') {
      return callback(null, '');
    }
    const reader = new FileReader();
    reader.onerror = () => callback(new Error('FileReader error'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => callback(new Error('Image decode error'));
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        const maxDim = MAX_IMAGE_DIMENSION;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        try {
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          // Canvas redraw strips EXIF, GPS, camera metadata completely
          const cleanDataUrl = canvas.toDataURL('image/jpeg', 0.85);
          callback(null, cleanDataUrl, w, h);
        } catch (canvasErr) {
          callback(canvasErr);
        }
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function handleCremaFiles(files) {
    if (!files || !files.length) return;
    const list = Array.from(files);
    const acceptedTypes = ['image/jpeg', 'image/png', 'image/webp'];

    for (const file of list) {
      if (cremaPendingAttachments.length >= MAX_CREMA_IMAGES) {
        toast(S.crema.imageMaxError, true);
        break;
      }
      const type = (file.type || '').toLowerCase();
      const extMatch = (file.name || '').match(/\.([a-zA-Z0-9]+)$/);
      const ext = extMatch ? extMatch[1].toLowerCase() : '';
      const isAccepted = acceptedTypes.includes(type) || ['jpg', 'jpeg', 'png', 'webp'].includes(ext);

      if (!isAccepted) {
        if (['heic', 'heif'].includes(ext) || type.includes('heic') || type.includes('heif')) {
          toast(S.crema.imageUnreadableError, true);
        } else {
          toast(S.crema.imageFormatError, true);
        }
        continue;
      }

      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        toast(S.crema.imageSizeError, true);
        continue;
      }

      const attachId = 'ATT-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
      let blobUrl = '';
      try {
        blobUrl = URL.createObjectURL(file);
      } catch (e) {}

      const item = {
        id: attachId,
        name: file.name || 'image.jpg',
        size: file.size,
        type: file.type || 'image/jpeg',
        previewUrl: blobUrl,
        dataUrl: null,
        isProcessing: true
      };
      cremaPendingAttachments.push(item);
      updateCremaAttachmentsUi();
      updateCremaHintSlot();

      processImageWithCanvas(file, (err, cleanDataUrl) => {
        item.isProcessing = false;
        if (err || !cleanDataUrl) {
          toast(S.crema.imageUnreadableError, true);
          removeCremaPendingAttachment(attachId);
        } else {
          item.dataUrl = cleanDataUrl;
          updateCremaAttachmentsUi();
          updateCremaHintSlot();
        }
      });
    }
  }

  function removeCremaPendingAttachment(id) {
    const idx = cremaPendingAttachments.findIndex(a => a.id === id);
    if (idx !== -1) {
      const thumbEl = $(`.crema-thumb-item[data-id="${id}"]`);
      const finishRemove = () => {
        const curIdx = cremaPendingAttachments.findIndex(a => a.id === id);
        if (curIdx === -1) return;
        const item = cremaPendingAttachments[curIdx];
        if (item.previewUrl) {
          try { URL.revokeObjectURL(item.previewUrl); } catch (e) {}
        }
        cremaPendingAttachments.splice(curIdx, 1);
        updateCremaAttachmentsUi();
        updateCremaHintSlot();
      };
      if (thumbEl && !isReducedMotion()) {
        thumbEl.classList.add('is-leaving');
        setTimeout(finishRemove, 150);
      } else {
        finishRemove();
      }
    }
  }

  function formatOfflineCremaAnswer(rawText, doc, clause, userProfile, userRole) {
    if (!userProfile || !rawText) return rawText;
    const roleDef = getCremaRoleDefaultStyle(userRole);
    const length = userProfile.length || roleDef.length || 'balanced';
    const tone = userProfile.tone === 'auto' ? (roleDef.tone || 'friendly') : (userProfile.tone || 'friendly');
    const format = userProfile.format || roleDef.format || 'bullets';
    const sentences = String(rawText)
      .split(/(?<=[.!?])\s+/)
      .map(s => s.trim())
      .filter(Boolean);

    let core = length === 'short' ? sentences.join(' ') : rawText;

    if (format === 'bullets') {
      const items = length === 'short' ? [core] : sentences;
      core = items.map(s => `• ${s}`).join('\n');
    } else if (format === 'table' && doc && clause) {
      core = [
        `${tr('Hạng mục', 'Item')} | ${tr('Nội dung quy định', 'Policy Detail')}`,
        `--- | ---`,
        `${tr('Nguồn', 'Source')} | ${doc.id} · ${clause.code}`,
        `${tr('Trọng tâm', 'Key Rule')} | ${sentences.join(' ')}`
      ].join('\n');
    }

    if (length === 'detailed' && doc && clause && format !== 'table') {
      core = `${core}\n\n${tr(`Nguồn áp dụng: ${doc.id} (${doc.title}) · ${clause.code}, hiệu lực ${dateLabel(doc.effective)}.`, `Applied source: ${doc.id} (${tx(doc.title)}) · ${clause.code}, effective ${dateLabel(doc.effective)}.`)}`;
    }

    if (tone === 'formal' && doc && clause) {
      return `[${doc.id} · ${clause.code}]\n${core}`;
    }
    if (tone === 'friendly') {
      return `${tr('Bạn có thể đối chiếu quy định sau.', 'You can refer to this guidance.')}\n\n${core}`;
    }
    return core;
  }

  function classifyCrema(question, data = db, attachments = [], userProfile = null, userRole = null) {
    const q = normalize(question || '');
    const hasImages = Array.isArray(attachments) && attachments.length > 0;

    if (/quay roi|xuc pham|bat nat|khieu nai|phan biet doi xu|de doa|ung xu/.test(q)) {
      return { kind: 'sensitive', text: S.crema.sensitive };
    }
    const hrQuestion = q.replace(/nang luong|luu luong|dinh luong|thong thuong/g, '');
    if (/\b(luong|thuong)\b|nghi phep|bhxh|bao hiem|phep nam|cham cong|hop dong lao dong/.test(hrQuestion)) {
      return { kind: 'refusal', text: S.crema.refusal };
    }

    let combinedQuery = q;
    let visualObservation = '';

    if (hasImages) {
      const attachNames = attachments.map(a => normalize(a.name || '')).join(' ');
      combinedQuery = (q + ' ' + attachNames).trim();

      const isUnrelated = /\b(con meo|con cho|bong hoa|mon an|xe hoi|du lich|phim anh|tro choi|selfie|bong da|ca si|dien thoai)\b/.test(combinedQuery) && !/ppe|bao ho|pccc|loto|nha thau|an toan|khoa|thoat hiem/.test(combinedQuery);
      if (isUnrelated) {
        return {
          kind: 'unknown',
          confidence: 0.3,
          text: S.crema.imageUnrelatedNotice + ' ' + S.crema.imageMockTag
        };
      }
    }

    let source = null;
    if (/loto|khoa.gan the|khoa.*bao tri|co lap.*nang luong|dong dien|tu dien/.test(combinedQuery)) {
      source = ['ATLD-QD-01', '6.1'];
      visualObservation = tr('Hình ảnh thể hiện khu vực thiết bị / tủ điều khiển có điểm cô lập nguồn năng lượng bảo trì.', 'The image shows an equipment panel / control cabinet area with maintenance energy-isolation points.');
    } else if (/ppe|trang bi bao ho|do bao ho|bao ho ca nhan|mu bao ho|giay bao ho|kinh bao ho|gang tay|bao ho.*phan xuong/.test(combinedQuery)) {
      source = ['ATLD-QD-01', '4.2'];
      visualObservation = tr('Hình ảnh ghi nhận nhân sự làm việc tại phân xưởng sản xuất, khu vực có biển yêu cầu trang bị bảo hộ cá nhân (mũ, giày bảo hộ).', 'The image depicts personnel inside a production workshop where mandatory PPE signage (helmet, safety footwear) applies.');
    } else if (/loi thoat|diem tap trung|bao dong|thoat hiem|so tan|cua thoat/.test(combinedQuery)) {
      source = ['PCCC-QD-02', '3.1'];
      visualObservation = tr('Hình ảnh thể hiện hành lang di chuyển có sơ đồ chỉ dẫn lối thoát nạn và biển báo hướng điểm tập kết an toàn.', 'The image shows an evacuation corridor with emergency exit maps and assembly point signage.');
    } else if (/(lo hoi|kho lanh)/.test(combinedQuery) && /(pccc|chay|kiem tra|an toan|canh bao)/.test(combinedQuery)) {
      source = ['PCCC-QD-02', '5.3'];
      visualObservation = tr('Hình ảnh ghi nhận cụm thiết bị lò hơi / kho lạnh và hệ thống cảm biến cảnh báo kỹ thuật.', 'The image captures boiler / cold-storage equipment along with technical alarm sensors.');
    } else if (/lam viec nong|giay phep.*han|han cat|phat sinh tia lua|han xi/.test(combinedQuery)) {
      source = ['NT-QD-03', '5.4'];
      visualObservation = tr('Hình ảnh ghi nhận khu vực gia công cơ khí, hàn cắt kim loại có phát sinh nhiệt và tia lửa.', 'The image shows a mechanical fabrication / hot-work area involving heat and sparks.');
    } else if (/nha thau/.test(combinedQuery) && /dang ky|ra vao|the|vao nha may|thu tuc/.test(combinedQuery)) {
      source = ['NT-QD-03', '2.4'];
      visualObservation = tr('Hình ảnh thể hiện khu vực cổng kiểm soát an ninh ra vào và bảng hướng dẫn thủ tục thẻ nhà thầu.', 'The image shows the security access gate and contractor badge procedure board.');
    } else if (hasImages) {
      source = ['ATLD-QD-01', '4.2'];
      visualObservation = tr('Hình ảnh ghi nhận không gian phân xưởng sản xuất với hệ thống thiết bị và biển báo an toàn lao động.', 'The image shows a production plant area with machinery and occupational safety signage.');
    }

    const d = source ? activeDocuments(data).find(d => d.id === source[0]) : null;
    const c = d?.clauses.find(c => c.id === source[1]);

    if (c) {
      let responseText = userProfile ? formatOfflineCremaAnswer(c.text, d, c, userProfile, userRole) : c.text;
      if (hasImages) {
        responseText = tr(
          `${visualObservation}\n\nTheo quy định đối chiếu tại ${c.code} (${d.name}):\n${responseText}\n\n(Lưu ý: Crema chỉ mô tả chi tiết trực quan để tra cứu quy chế, không kết luận hoặc đánh giá tính hợp chuẩn của hình ảnh này) ${S.crema.imageMockTag}`,
          `${visualObservation}\n\nReferenced regulation at ${c.code} (${d.name} — original Vietnamese excerpt):\n${responseText}\n\n(Note: Crema describes visual details strictly to look up internal regulations and does not issue compliance determinations on images.) ${S.crema.imageMockTag}`
        );
      }
      return {
        kind: 'answer',
        confidence: 0.94,
        text: responseText,
        doc: d.id,
        clause: c.id
      };
    }

    return {
      kind: 'unknown',
      confidence: 0.4,
      text: (hasImages ? `${visualObservation}\n\n` : '') + S.crema.unknown + (hasImages ? ` ${S.crema.imageMockTag}` : '')
    };
  }

  let cremaSpeechInstance = null;
  let cremaIsListening = false;
  let cremaSpeechOriginalPlaceholder = '';

  function isSpeechSupported() {
    return typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  function updateSpeechMicUi(listening) {
    const micBtns = [$('#crema-mic-btn'), $('#crema-dock-mic-btn')].filter(Boolean);
    const inputs = [$('#crema-input')].filter(Boolean);
    
    micBtns.forEach(btn => {
      if (listening) {
        btn.classList.add('is-listening');
        btn.setAttribute('aria-pressed', 'true');
      } else {
        btn.classList.remove('is-listening');
        btn.setAttribute('aria-pressed', 'false');
      }
    });
    
    inputs.forEach(inp => {
      if (listening) {
        if (!cremaSpeechOriginalPlaceholder) cremaSpeechOriginalPlaceholder = inp.placeholder;
        inp.placeholder = S.crema.speechListening || 'Đang nghe…';
      } else {
        if (cremaSpeechOriginalPlaceholder) {
          inp.placeholder = cremaSpeechOriginalPlaceholder;
          cremaSpeechOriginalPlaceholder = '';
        }
      }
    });
  }

  function toggleCremaSpeech() {
    if (cremaIsListening) {
      stopCremaSpeech();
    } else {
      startCremaSpeech();
    }
  }

  function startCremaSpeech() {
    if (!isSpeechSupported()) {
      toast(tr('Trình duyệt chưa hỗ trợ Web Speech API.', 'Your browser does not support Web Speech API.'), true);
      return;
    }
    stopCremaSpeech();
    
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    try {
      const rec = new SpeechRec();
      rec.lang = 'vi-VN';
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      
      const input = $('#crema-input');
      const baseText = input ? input.value : '';
      let finalTranscript = '';
      
      rec.onstart = () => {
        cremaIsListening = true;
        updateSpeechMicUi(true);
      };
      
      rec.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += (finalTranscript ? ' ' : '') + transcript.trim();
          } else {
            interim += transcript;
          }
        }
        const combined = (finalTranscript + (interim ? ' ' + interim : '')).trim();
        if (input) {
          input.value = baseText ? (baseText.trim() + ' ' + combined) : combined;
          input.dispatchEvent(new Event('input', { bubbles: true }));
          // Place cursor at the END of sentence (no select all / no blue highlighting)
          input.focus();
          const len = input.value.length;
          try {
            input.setSelectionRange(len, len);
          } catch (e) {}
        }
        cremaJustUsedVoice = true;
        cremaVoiceEdited = false;
        updateCremaHintSlot();
      };
      
      rec.onerror = (event) => {
        console.warn('Speech error:', event.error);
        let errorMsg = S.crema.speechNotAllowed;
        if (event.error === 'not-allowed') {
          errorMsg = S.crema.speechNotAllowed;
        } else if (event.error === 'no-speech') {
          errorMsg = S.crema.speechNoSpeech;
        } else if (event.error === 'network') {
          errorMsg = S.crema.speechNetwork;
        }
        toast(errorMsg, true);
        stopCremaSpeech();
      };
      
      rec.onend = () => {
        stopCremaSpeech();
        const inp = $('#crema-input');
        if (inp) {
          inp.focus();
          const len = inp.value.length;
          try {
            inp.setSelectionRange(len, len);
          } catch (e) {}
        }
        updateCremaHintSlot();
      };
      
      cremaSpeechInstance = rec;
      rec.start();
    } catch (err) {
      console.error('Speech start exception:', err);
      toast(S.crema.speechNotAllowed, true);
      stopCremaSpeech();
    }
  }

  function stopCremaSpeech() {
    if (cremaSpeechInstance) {
      try {
        cremaSpeechInstance.stop();
      } catch (e) {}
      cremaSpeechInstance = null;
    }
    cremaIsListening = false;
    updateSpeechMicUi(false);
  }

  function mapRagStatusToKind(ragStatus) {
    if (ragStatus === 'ANSWERED') return 'answer';
    if (ragStatus === 'NEEDS_HR_TICKET' || ragStatus === 'REFUSED_INJECTION') return 'refusal';
    return 'unknown';
  }

  function recordLocalFaqFallback(q) {
    const key = normalize(q || 'tra cuu hinh anh');
    const existing = db.faqs.find(f => f.key === key);
    if (existing) {
      existing.count++;
      existing.resolved = false;
      existing.date = ENV.businessDate;
    } else {
      db.faqs.unshift({
        id: uid('F'),
        question: q || tr('Tra cứu an toàn từ hình ảnh', 'Image-based safety lookup'),
        key,
        count: 1,
        resolved: false,
        date: ENV.businessDate
      });
    }
  }

  function askCrema(question) {
    stopCremaSpeech();
    const u = currentUser();
    const q = String(question || '').trim();
    const attached = [...cremaPendingAttachments];

    if (!u || state.chatBusy) return;
    if (!q && attached.length === 0) return toast(S.common.required, true);
    if (q && !validText(q, 1, 500)) return toast(S.common.required, true);
    if (attached.some(a => a.isProcessing)) {
      return toast(S.crema.imageProcessing, true);
    }

    // If this conversation has an active Shopee-style HR live chat session, route straight to HR
    const openHr = state.cremaActiveConvId ? getOpenHrSessionForConv(state.cremaActiveConvId, u.id) : null;
    if (openHr) {
      if (!q) return toast(S.common.required, true);
      cremaPendingAttachments = [];
      cremaJustUsedVoice = false;
      cremaVoiceEdited = false;
      state.cremaAttachMenuOpen = false;
      const inp = $('#crema-input');
      if (inp) inp.value = '';
      sendUserMessageToHrChat(openHr.id, q);
      return;
    }

    // Clear composer attachments and reset voice status
    cremaPendingAttachments = [];
    cremaJustUsedVoice = false;
    cremaVoiceEdited = false;
    state.cremaAttachMenuOpen = false;
    state.openCremaCitation = null;

    // 1. Resolve or create conversation
    let conv = state.cremaActiveConvId ? getCremaConversation(state.cremaActiveConvId, u.id) : null;
    if (!conv) {
      const firstTitle = q ? generateConvTitle(q) : tr('Tra cứu hình ảnh an toàn', 'Safety image lookup');
      conv = createCremaConversation(u.id, firstTitle);
      state.cremaActiveConvId = conv.id;
      try {
        if (location.hash !== '#chatbot/' + conv.id) {
          history.replaceState(null, '', '#chatbot/' + conv.id);
        }
      } catch {}
    }

    // Build history from existing turns in this conversation BEFORE appending current userMsg
    const priorMsgs = getCremaMessages(conv.id).slice(-4);
    const historyPayload = priorMsgs
      .filter(pm => pm && pm.text && String(pm.text).trim())
      .map(pm => ({
        role: pm.role === 'user' ? 'user' : 'assistant',
        content: String(pm.text).trim()
      }));

    // 2. Save user message to database
    const userMsg = saveCremaMessage(conv.id, 'user', q, {
      imageCount: attached.length
    });

    // Store transient images in session memory (never in localStorage/DB!)
    if (userMsg && attached.length > 0) {
      cremaSessionImages[userMsg.id] = attached.map(a => ({
        name: a.name,
        url: a.dataUrl || a.previewUrl
      }));
    }

    const activeProfile = getActiveAiProfile(u);
    const userProfilePayload = {
      length: activeProfile.length || 'balanced',
      tone: activeProfile.tone || 'auto',
      format: activeProfile.format || 'bullets',
      custom_instructions: String(activeProfile.customInstructions || '').slice(0, 300),
      memories: (activeProfile.memories || []).map(m => typeof m === 'string' ? m : m.text).filter(Boolean).slice(0, 8)
    };

    const guard = epoch;
    const convId = conv.id;
    const req = {
      convId, userId: u.id, guard, phase: 'pending', fallbackShown: false,
      mascotMotion: nextCremaWaitingMotion(), mascotMotionPlayed: false
    };
    cremaUiRequest = req;
    state.chatBusy = true;
    persist();
    renderPage(true);
    scrollChat();

    const useLiveBackend = !CUSTOMER_DEMO && typeof fetch === 'function' && ENV.cremaApiBase && (typeof location === 'undefined' || location.protocol !== 'file:');

    if (!useLiveBackend) {
      later(() => {
        if (guard !== epoch || state.userId !== u.id || !db) return;
        const result = classifyCrema(q, db, attached, activeProfile, u.role);
        if (result.kind === 'unknown') recordLocalFaqFallback(q);
        const response = saveCremaMessage(convId, 'assistant', result.text, {
          doc: result.doc || null,
          clause: result.clause || null,
          kind: result.kind || 'answer'
        });
        if (cremaHasCitedAnswer(response)) cremaArrivalId = response.id;
        cremaUiRequest = null;
        state.chatBusy = false;
        persist();
        if (state.route === 'chatbot') {
          renderPage(true);
          scrollChat();
        }
      }, 600);
      return;
    }

    const queryText = q || (tr('Tra cứu quy định an toàn: ', 'Safety policy lookup: ') + attached.map(a => a.name).join(', '));
    req.run = () => fetch(`${ENV.cremaApiBase}/chat`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: queryText,
        history: historyPayload,
        user_role: u.role,
        user_profile: userProfilePayload
      })
    })
      .then(async (resp) => {
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          const fallbackRateMsg = tr('Bạn đang gửi yêu cầu quá nhanh để chống spam. Vui lòng đợi 1 phút rồi thử lại nhé.', 'Too many requests sent. Please wait 1 minute and try again.');
          const msg = data?.detail || data?.error || (resp.status === 429 ? fallbackRateMsg : tr(`Máy chủ Crema AI trả về mã ${resp.status}.`, `Crema AI server returned HTTP ${resp.status}.`));
          const err = new Error(msg);
          err.status = resp.status;
          throw err;
        }
        return data;
      })
      .then((data) => {
        if (guard !== epoch || state.userId !== u.id || !db) return;
        const kind = mapRagStatusToKind(data.status);
        if (['OUT_OF_SCOPE', 'ABSTAINED_VERIFIER'].includes(data.status)) {
          recordLocalFaqFallback(q);
        }
        const response = saveCremaMessage(convId, 'assistant', data.answer || S.crema.unknown, {
          isRag: true,
          ragStatus: data.status || 'ANSWERED',
          kind,
          citations: Array.isArray(data.citations) ? data.citations : [],
          followUpSuggestions: Array.isArray(data.follow_up_suggestions) ? data.follow_up_suggestions : [],
          hasPartialExpiryWarning: !!data.has_partial_expiry_warning,
          modelUsed: data.model_used || '',
          handoffRecommended: !!data.handoff_recommended,
          suggestedMemory: data.suggested_memory || null
        });
        if (typeof data.answer === 'string' && data.answer.trim() && cremaHasCitedAnswer(response)) {
          cremaArrivalId = response.id;
        }
        cremaUiRequest = null;
      })
      .catch((err) => {
        if (guard !== epoch || state.userId !== u.id || !db) return;
        const isRateLimited = Number(err && err.status) === 429;
        if (isRateLimited) {
          const errMsg = (err && err.message) ? err.message : tr('Bạn đang gửi yêu cầu quá nhanh. Vui lòng đợi 1 phút rồi thử lại.', 'Rate limit reached. Please wait 1 minute before retrying.');
          cremaUiRequest = null;
          saveCremaMessage(convId, 'assistant', errMsg, {
            isRag: true,
            ragStatus: 'RATE_LIMITED',
            kind: 'warning',
            citations: [],
            followUpSuggestions: []
          });
          return;
        }
        req.phase = 'offline';
        if (req.fallbackShown) return;
        req.fallbackShown = true;
        // Preserve the existing sample lookup, honoring user profile formatting.
        const result = classifyCrema(q, db, attached, activeProfile, u.role);
        if (result.kind === 'unknown') recordLocalFaqFallback(q);
        saveCremaMessage(convId, 'assistant', result.text, {
          doc: result.doc || null,
          clause: result.clause || null,
          kind: result.kind || 'answer',
          offlineFallback: true
        });
      })
      .finally(() => {
        if (guard !== epoch || state.userId !== u.id) return;
        state.chatBusy = false;
        persist();
        if (state.route === 'chatbot') {
          renderPage(true);
          scrollChat();
        }
      });
    req.run();
  }
  function scrollChat() {const el=$('#chat-messages');if(el)el.scrollTop=el.scrollHeight;}

  // === DELEGATED EVENTS FOR AI PERSONALIZATION & SHOPEE-STYLE HR CHAT IN #CHATBOT ===
  document.addEventListener('click', event => {
    const control = event.target.closest?.('[data-action]');
    if (!control || control.disabled) return;
    const action = control.dataset.action;

    if (action === 'toggle-ai-profile-drawer') {
      const userId = currentUser()?.id;
      if (!userId) return;
      state.cremaAiProfileOpen = state.cremaAiProfileOpen === userId ? null : userId;
      renderPage(true);
      return;
    }

    if (action === 'select-crema-style') {
      const u = currentUser();
      if (!u) return;
      const preset = cremaStylePresets(u)[control.dataset.style];
      if (!preset) return;
      const { length, tone, format } = preset;
      const input = $('#ai-profile-custom-instructions');
      saveUserAiProfile({ length, tone, format, stylePreset: control.dataset.style,
        customInstructions: input?.value }, { showToast: false });
      return;
    }

    if (action === 'add-ai-memory') {
      const u = currentUser();
      if (!u) return;
      const memInput = $('#ai-memory-new-input');
      const rawText = String(memInput?.value || '').trim().slice(0, 160);
      if (!rawText) {
        toast(tr('Nhập nội dung ghi nhớ trước khi thêm.', 'Enter a short memory first.'), true);
        memInput?.focus();
        return;
      }
      const profile = getActiveAiProfile(u);
      if (profile.memories.length >= 8) {
        toast(tr('Tối đa 8 ghi nhớ trình bày.', 'Maximum 8 preference memories reached.'), true);
        return;
      }
      const customEl = $('#ai-profile-custom-instructions');
      const nextMemories = [
        ...profile.memories,
        { id: 'MEM-' + Date.now().toString(36), text: rawText, createdAt: ENV.businessDate }
      ];
      saveUserAiProfile({
        customInstructions: customEl ? customEl.value : profile.customInstructions,
        memories: nextMemories
      }, { showToast: true, toastText: tr('Đã thêm ghi nhớ trình bày.', 'Preference memory added.') });
      return;
    }

    if (action === 'remove-ai-memory') {
      const u = currentUser();
      if (!u) return;
      const targetId = control.dataset.id;
      const profile = getActiveAiProfile(u);
      const customEl = $('#ai-profile-custom-instructions');
      const nextMemories = profile.memories.filter(m => m.id !== targetId);
      saveUserAiProfile({
        customInstructions: customEl ? customEl.value : profile.customInstructions,
        memories: nextMemories
      }, { showToast: true, toastText: tr('Đã xóa ghi nhớ trình bày.', 'Preference memory removed.') });
      return;
    }

    if (action === 'save-ai-profile') {
      const u = currentUser();
      if (!u) return;
      const profile = getActiveAiProfile(u);
      const customEl = $('#ai-profile-custom-instructions');
      const memInput = $('#ai-memory-new-input');
      let nextMemories = [...profile.memories];
      const pendingMem = String(memInput?.value || '').trim().slice(0, 160);
      if (pendingMem && nextMemories.length < 8) {
        nextMemories.push({ id: 'MEM-' + Date.now().toString(36), text: pendingMem, createdAt: ENV.businessDate });
      }
      saveUserAiProfile({
        customInstructions: customEl ? customEl.value : profile.customInstructions,
        memories: nextMemories
      }, { showToast: true });
      return;
    }

    if (action === 'crema-quick-pref') {
      const u = currentUser();
      if (!u) return;
      const pref = control.dataset.pref;
      const profile = getActiveAiProfile(u);
      const labels = getAiProfileLabels();
      const patch = {};
      let memText = '';
      if (pref === 'shorter') {
        patch.length = 'short';
        memText = tr('Ưu tiên câu trả lời ngắn gọn, đi thẳng trọng tâm', 'Prefer concise, direct answers');
      } else if (pref === 'detailed') {
        patch.length = 'detailed';
        memText = tr('Ưu tiên giải thích chi tiết từng bước và mã điều khoản', 'Prefer detailed explanations with clause citations');
      } else if (pref === 'remember') {
        const lLbl = labels.lengths.find(x => x.key === profile.length)?.label || profile.length;
        const tLbl = labels.tones.find(x => x.key === profile.tone)?.label || profile.tone;
        const fLbl = labels.formats.find(x => x.key === profile.format)?.label || profile.format;
        memText = tr(`Giữ kiểu trình bày: ${lLbl}, ${tLbl}, ${fLbl}`, `Keep style: ${lLbl}, ${tLbl}, ${fLbl}`);
      } else if (pref === 'suggested') {
        memText = String(control.dataset.text || '').trim().slice(0, 160);
      }
      if (memText) {
        patch.memories = [
          ...profile.memories.filter(m => m.text.toLowerCase() !== memText.toLowerCase()).slice(-7),
          { id: 'MEM-' + Date.now().toString(36), text: memText, createdAt: ENV.businessDate }
        ];
      }
      saveUserAiProfile(patch, {
        showToast: true,
        toastText: tr('Đã ghi nhớ sở thích trình bày cho Crema AI.', 'Saved presentation preference for Crema AI.')
      });
      return;
    }

    if (action === 'start-hr-chat') {
      const msgId = control.dataset.msgId;
      const anonInput = $(`input[data-hr-anon-for="${CSS.escape(msgId || '')}"]`);
      const anonymous = Boolean(anonInput && anonInput.checked);
      startHrChatFromMessage(msgId, anonymous);
      return;
    }

    if (action === 'open-hr-chat-session') {
      const sessId = control.dataset.id;
      const convId = control.dataset.convId || sessId;
      if (typeof window !== 'undefined' && window.innerWidth <= 1024) state.cremaSidebarCollapsed = true;
      state.cremaActiveConvId = convId;
      cremaHrChatState.closeRatingSessionId = null;
      go('chatbot', convId);
      if (sessId && isCremaPortalHttpMode()) refreshSingleHrChat(sessId, { showFeedback: false });
      return;
    }

    if (action === 'refresh-hr-chat') {
      const sessId = control.dataset.id;
      if (sessId) refreshSingleHrChat(sessId);
      return;
    }

    if (action === 'toggle-hr-close-rating') {
      const sessId = control.dataset.id;
      cremaHrChatState.closeRatingSessionId = cremaHrChatState.closeRatingSessionId === sessId ? null : sessId;
      renderPage(true);
      return;
    }

    if (action === 'confirm-close-hr-chat') {
      const sessId = control.dataset.id;
      const rawRating = control.dataset.rating;
      const rating = rawRating ? Number(rawRating) : null;
      closeUserHrChat(sessId, rating);
      return;
    }

    if (action === 'open-linked-ticket') {
      const code = control.dataset.code;
      if (code && typeof openLinkedTicketByCode === 'function') {
        openLinkedTicketByCode(code);
      } else if (code) {
        go('ticket-lookup');
      }
    }
  });

  function cremaRangeOption(control) {
    const fields = { length: 'lengths', tone: 'tones', format: 'formats' };
    const field = control.dataset.aiStyleField;
    return getAiProfileLabels()[fields[field]]?.[Number(control.value)];
  }

  document.addEventListener('change', event => {
    const control = event.target;
    if (!control.matches?.('[data-ai-style-field]')) return;
    const option = cremaRangeOption(control);
    if (!option) return;
    saveUserAiProfile({
      [control.dataset.aiStyleField]: option.key,
      stylePreset: 'custom',
      customInstructions: $('#ai-profile-custom-instructions')?.value
    }, { showToast: false });
  });

  document.addEventListener('input', event => {
    const control = event.target;
    if (control.matches?.('[data-ai-style-field]')) {
      const option = cremaRangeOption(control);
      if (!option) return;
      control.setAttribute('aria-valuetext', option.label);
      control.previousElementSibling.textContent = option.label;
      $('#ai-style-current').textContent = tr('Tự chọn', 'Custom');
      control.closest('.ai-profile-section').querySelectorAll('.ai-style-chip.is-active').forEach(button => {
        button.classList.remove('is-active');
        button.setAttribute('aria-pressed', 'false');
      });
    }
    if (event.target?.id === 'ai-profile-custom-instructions') {
      const counter = $('#ai-custom-inst-count');
      if (counter) counter.textContent = `${(event.target.value || '').length} / 300`;
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target?.id === 'ai-memory-new-input') {
      event.preventDefault();
      $('[data-action="add-ai-memory"]')?.click();
    }
  });
