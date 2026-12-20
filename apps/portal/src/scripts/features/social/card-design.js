// === SOCIAL MODULE: BIRTHDAYS, RECOGNITION & THANK-YOU CARDS ===

const ARTISAN_TEMPLATES = [
  {
    id: 'crema-gold',
    get name() { return tr('Crema Hoàng Kim', 'Golden Crema'); },
    theme: 'espresso',
    accent: 'bean',
    get badgeText() { return tr('Bản sắc Cà phê iLD', 'iLD Coffee Heritage'); },
    get quotePrefix() { return tr('Trân trọng gửi đến:', 'Warmly dedicated to:'); },
    bgGradient: 'radial-gradient(ellipse at 50% 25%, #382012 0%, #1E1008 65%, #100804 100%)',
    borderColor: '#D4AF37',
    borderInner: 'rgba(212, 175, 55, 0.4)',
    textColor: '#FDFBF7',
    accentColor: '#E6CA65',
    subTextColor: '#D5C4A1',
    watermark: 'iLD COFFEE VIETNAM LIMITED · EST. 2026',
    get defaultWish() { return tr('Chúc bạn tuổi mới luôn ngập tràn nhiệt huyết, vững vàng bản lĩnh và gặt hái nhiều thành công rực rỡ cùng đại gia đình iLD!', 'Wishing you a new year filled with energy, resilience, and wonderful achievements with the iLD family!'); },
    get defaultWishBirthday() { return tr('Chúc bạn tuổi mới luôn ngập tràn nhiệt huyết, vững vàng bản lĩnh và gặt hái nhiều thành công rực rỡ cùng đại gia đình iLD!', 'Wishing you a new year filled with energy, resilience, and wonderful achievements with the iLD family!'); },
    get defaultWishThanks() { return tr('Trân trọng tri ân những đóng góp bền bỉ và tinh thần trách nhiệm tuyệt vời của bạn cùng đại gia đình iLD Coffee!', 'Heartfelt gratitude for your dedicated contributions and outstanding teamwork at iLD Coffee!'); }
  },
  {
    id: 'safety-hse',
    get name() { return tr('An Toàn & Bền Vững', 'Safety & Sustainability'); },
    theme: 'emerald',
    accent: 'shield',
    get badgeText() { return tr('An toàn Lao động ISO 45001', 'ISO 45001 Occupational Safety'); },
    get quotePrefix() { return tr('Kính gửi Kỹ sư:', 'Dear Engineer:'); },
    bgGradient: 'radial-gradient(ellipse at 50% 25%, #133D2A 0%, #0D261A 65%, #05140D 100%)',
    borderColor: '#4ADE80',
    borderInner: 'rgba(74, 222, 128, 0.35)',
    textColor: '#F0FDF4',
    accentColor: '#86EFAC',
    subTextColor: '#A7F3D0',
    watermark: 'ZERO LTI · SAFETY FIRST · iLD COFFEE HSE',
    get defaultWish() { return tr('Chúc người đồng đội kiên cường luôn bình an trên từng phiên máy, vững vàng tay nghề và tiếp tục lan tỏa văn hóa an toàn!', 'Wishing our resilient teammate safety in every machine run, steady craftsmanship, and lasting safety leadership!'); },
    get defaultWishBirthday() { return tr('Chúc người đồng đội kiên cường luôn bình an trên từng phiên máy, vững vàng tay nghề và tiếp tục lan tỏa văn hóa an toàn!', 'Wishing our resilient teammate safety in every machine run, steady craftsmanship, and lasting safety leadership!'); },
    get defaultWishThanks() { return tr('Ghi nhận tinh thần tuân thủ nghiêm ngặt chuẩn an toàn ISO 45001 và sự chủ động bảo vệ an toàn cho đồng đội trên từng phiên máy!', 'Thank you for upholding strict ISO 45001 standards and proactively protecting teammates every day!'); }
  },
  {
    id: 'kaizen-team',
    get name() { return tr('Kaizen Đổi Mới', 'Kaizen Innovation'); },
    theme: 'navy',
    accent: 'award',
    get badgeText() { return tr('Sấy lạnh Chân không & Kaizen', 'Freeze-Drying & Kaizen'); },
    get quotePrefix() { return tr('Vinh danh đồng đội:', 'Honoring colleague:'); },
    bgGradient: 'radial-gradient(ellipse at 50% 25%, #142850 0%, #0C1830 65%, #050B18 100%)',
    borderColor: '#60A5FA',
    borderInner: 'rgba(96, 165, 250, 0.35)',
    textColor: '#F8FAFC',
    accentColor: '#93C5FD',
    subTextColor: '#BAE6FD',
    watermark: 'KAIZEN EXCELLENCE · iLD ENGINEERING',
    get defaultWish() { return tr('Cảm ơn sự đóng góp bền bỉ và những sáng kiến Kaizen quý báu của bạn trong việc nâng tầm chất lượng mẻ cà phê sấy thăng hoa!', 'Thank you for your steady dedication and valuable Kaizen ideas elevating our freeze-dried coffee batches!'); },
    get defaultWishBirthday() { return tr('Chúc bạn tuổi mới thêm nhiều ý tưởng sáng tạo đột phá, gặt hái nhiều thành công cùng tổ chuyền công nghệ!', 'Wishing you a year of breakthrough ideas and success with the production line team!'); },
    get defaultWishThanks() { return tr('Cảm ơn sự đóng góp bền bỉ và những sáng kiến Kaizen quý báu của bạn trong việc nâng tầm chất lượng mẻ cà phê sấy thăng hoa!', 'Thank you for your steady dedication and valuable Kaizen ideas elevating our freeze-dried coffee batches!'); }
  },
  {
    id: 'birthday-warmth',
    get name() { return tr('Gắn Kết & Sẻ Chia', 'Warmth & Unity'); },
    theme: 'latte',
    accent: 'cake',
    get badgeText() { return tr('Gắn kết Đồng đội', 'Team Unity'); },
    get quotePrefix() { return tr('Thân gửi bạn:', 'Warmly for you:'); },
    bgGradient: 'radial-gradient(ellipse at 50% 25%, #FAF4EB 0%, #EFE1D0 65%, #DFCBBA 100%)',
    borderColor: '#8C6239',
    borderInner: 'rgba(140, 98, 57, 0.35)',
    textColor: '#2C1810',
    accentColor: '#633917',
    subTextColor: '#6B4226',
    watermark: 'ILD TOGETHER · 2026',
    get defaultWish() { return tr('Chúc bạn một ngày sinh nhật thật ấm áp, ngập tràn niềm vui bên người thân và đồng nghiệp, tuổi mới thêm nhiều bứt phá!', 'Wishing you a warm birthday full of joy with family and colleagues, and an inspiring year ahead!'); },
    get defaultWishBirthday() { return tr('Chúc bạn một ngày sinh nhật thật ấm áp, ngập tràn niềm vui bên người thân và đồng nghiệp, tuổi mới thêm nhiều bứt phá!', 'Wishing you a warm birthday full of joy with family and colleagues, and an inspiring year ahead!'); },
    get defaultWishThanks() { return tr('Cảm ơn sự gắn kết chân thành, tinh thần đồng đội nhiệt huyết và sự hỗ trợ hết mình của bạn trong mọi công việc!', 'Thank you for your genuine camaraderie, enthusiasm, and wholehearted support across our team!'); }
  }
];

function getArtisanTemplate(id, kind = 'thanks') {
  const tm = ARTISAN_TEMPLATES.find(t => t.id === id) || ARTISAN_TEMPLATES[0];
  const defaultWish = (kind === 'birthday' ? tm.defaultWishBirthday : tm.defaultWishThanks) || tm.defaultWish;
  return {
    ...tm,
    defaultWish
  };
}

/* SHARED TEMPLATE HTML FOR PREVIEW & SENT CARDS */
function artisanCardHtml({ tm, recipientName = '', wishMessage = '', senderName = '', date = '', isPreview = false }) {
  const hasRecipient = !!recipientName && recipientName.trim().length > 0;
  const displayRec = hasRecipient ? esc(tx(recipientName)) : tr('Tên người nhận', 'Recipient Name');
  const recClass = hasRecipient ? '' : 'is-placeholder';
  const displayWish = tx(wishMessage) || tm.defaultWish;
  const displayDate = date || dateLabel(ENV.businessDate);
  const cardId = isPreview ? 'id="artisan-live-card"' : '';
  const recId = isPreview ? 'id="preview-artisan-recipient"' : '';
  const msgId = isPreview ? 'id="preview-artisan-msg"' : '';

  return `
    <div ${cardId} class="artisan-card-display" 
         style="background:${tm.bgGradient};border:2px solid ${tm.borderColor};box-shadow:0 12px 36px rgba(0,0,0,0.22);">
      <div class="artisan-inner-frame" style="border:1px solid ${tm.borderInner}">
        <div class="artisan-card-top between items-center">
          <div class="row gap8 items-center">
            <span class="artisan-badge" style="background:${tm.borderInner};color:${tm.accentColor}">
              ${icon(tm.accent, 'sm')} ${tm.badgeText}
            </span>
          </div>
          <span class="artisan-brand-seal" style="color:${tm.accentColor}">iLD COFFEE</span>
        </div>

        <div class="artisan-card-body">
          <div class="artisan-recipient-line" style="color:${tm.subTextColor}">
            <span class="artisan-prefix">${tm.quotePrefix}</span>
            <strong class="artisan-recipient-name ${recClass}" ${recId} style="color:${tm.accentColor}">
              ${displayRec}
            </strong>
          </div>
          
          <div class="artisan-quote-box">
            <span class="artisan-quote-mark left" style="color:${tm.accentColor}">“</span>
            <p class="artisan-message-text" ${msgId} style="color:${tm.textColor}">
              ${esc(displayWish)}
            </p>
            <span class="artisan-quote-mark right" style="color:${tm.accentColor}">”</span>
          </div>
        </div>

        <div class="artisan-card-bottom between items-center">
          <div class="artisan-watermark-text" style="color:${tm.subTextColor};opacity:0.9">
            ${tm.watermark}
          </div>
          <div class="artisan-date" style="color:${tm.subTextColor};opacity:0.9">
            ${senderName ? `${tr('Từ:', 'From:')} <strong>${esc(tx(senderName))}</strong> · ` : ''}${displayDate}
          </div>
        </div>
      </div>
    </div>
  `;
}

let cardDesignState = {
  mode: 'canva',
  currentKind: 'thanks',
  templateId: 'crema-gold',
  recipientName: '',
  wishMessage: '',
  exportedDataUrl: null,
  exportedJson: null,
  stickers: [],
  texts: []
};

const isMobileCardViewport = () => typeof window !== 'undefined' && window.innerWidth <= 768;
let pendingRecognitionSend = null;

function cardEditorOrigin() {
  return location.protocol === 'file:' ? '*' : location.origin;
}

function interactiveCardUrl(mode, recipientName, kind = 'thanks') {
  if (mode === 'interactive_zodiac') return `./cards/zodiac_birthday.html?name=${encodeURIComponent(recipientName)}`;
  if (mode === 'interactive_cartoon') return kind === 'birthday'
    ? `./cards/cartoon_birthday.html?name=${encodeURIComponent(recipientName)}`
    : `./cards/cartoon_thankyou.html?to=${encodeURIComponent(recipientName)}`;
  return '';
}

// Cầu nối giao tiếp hai chiều với trình thiết kế thiệp & Soạn thiệp nhanh
if (typeof window !== 'undefined' && !window.__ILD_CANVA_LISTENER_ATTACHED__) {
  window.__ILD_CANVA_LISTENER_ATTACHED__ = true;
  let lastMobileCardState = isMobileCardViewport();
  window.addEventListener('resize', function () {
    const nowMobile = isMobileCardViewport();
    if (nowMobile !== lastMobileCardState) {
      lastMobileCardState = nowMobile;
      if (typeof state !== 'undefined' && ['card-new', 'birthday-new', 'birthday-secret'].includes(state.route)) {
        renderPage(true);
      }
    }
  });
  window.addEventListener('message', function (e) {
    if (!e.data || typeof e.data !== 'object') return;
    const iframe = document.getElementById('ild-canva-iframe');
    const targetOrigin = cardEditorOrigin();
    if (!iframe || e.source !== iframe.contentWindow || (targetOrigin !== '*' && e.origin !== targetOrigin)) return;
    const cardForm = document.getElementById('card-form');
    if (cardForm && ['ILD_CARD_EXPORTED', 'ILD_CARD_EXPORT_FAILED'].includes(e.data.action)) {
      const pending = pendingRecognitionSend;
      if (pending?.form === cardForm && pending.frame === iframe &&
          (pending.mode !== 'fast' || e.data.requestId === pending.id)) {
        pending.receive?.(e.data);
      }
      return;
    }
    if (e.data.action === 'ILD_CARD_EXPORTED' && e.data.dataUrl) {
      cardDesignState.exportedDataUrl = e.data.dataUrl;
      cardDesignState.exportedJson = e.data.json || null;
      if (e.data.message) cardDesignState.wishMessage = String(e.data.message).trim();
      if (e.data.recipientName) cardDesignState.recipientName = String(e.data.recipientName).trim();
      
      const badge = document.getElementById('card-exported-badge');
      if (badge) {
        badge.style.display = 'inline-flex';
      }
      
      const bdayForm = document.getElementById('birthday-form');
      const bdaySecretForm = document.getElementById('birthday-secret-form');
      if (bdayForm) {
        submitBirthdayWish(bdayForm);
      } else if (bdaySecretForm) {
        submitBirthdaySecretWish(bdaySecretForm);
      } else {
        toast(tr('✓ Đã kết xuất ảnh thiệp thành công!', '✓ Card image exported!'));
      }
    } else if (e.data.action === 'ILD_CLOSE_EDITOR') {
      const modal = document.getElementById('ild-canva-fullscreen-modal');
      if (modal) modal.remove();
    }
  });
}

function renderCardDesigner({ kind = 'thanks', isSecret = false, defaultRecipient = '' } = {}) {
  cardDesignState.currentKind = kind;
  const targetId = state.formContext?.recipient;
  const curPerson = person(targetId) || person(defaultRecipient);
  // A secret template must never inherit a name or department from the previous card.
  const recName = isSecret ? secretBirthdayRecipient() : tx(cardDesignState.recipientName || curPerson?.name || defaultRecipient || tr('Kỹ sư đồng nghiệp', 'Fellow Engineer'));
  const recDept = isSecret ? tr('Đồng nghiệp iLD', 'iLD Colleague') : tx(curPerson?.department || tr('Tổ chuyền công nghệ', 'Production Line'));
  const defaultWish = kind === 'birthday' 
    ? tr('Chúc bạn tuổi mới luôn ngập tràn nhiệt huyết, sức khỏe dồi dào và gặt hái nhiều thắng lợi rực rỡ cùng đại gia đình iLD Coffee!', 'Wishing you a new year full of passion, great health, and bright achievements with the iLD Coffee family!')
    : tr('Cảm ơn sự đóng góp bền bỉ và những sáng kiến Kaizen quý báu của bạn trong việc nâng tầm chất lượng mẻ cà phê sấy thăng hoa!', 'Thank you for your steady dedication and valuable Kaizen ideas elevating our freeze-dried coffee batches!');
  const wishMessage = isSecret
    ? (state.formContext?.secretBirthday && state.formContext.message) || defaultSecretBirthdayMessage()
    : cardDesignState.wishMessage || defaultWish;

  const editorSrc = `./editor/index.html?kind=${kind}&recipient=${encodeURIComponent(recName)}&department=${encodeURIComponent(recDept)}&message=${encodeURIComponent(wishMessage)}`;

  return `
    <div class="card-designer-wrap mt12">
      <!-- HEADER THANH CÔNG CỤ THIẾT KẾ -->
      <div class="editorial-studio-bar between wrap gap12 mb12 items-center p12">
        <div class="row gap8 items-center">
          <span class="editorial-studio-brand">iLD Studio</span>
          <span class="editorial-studio-title">${tr('Thiết kế thiệp', 'Card designer')}</span>
        </div>
        <div class="row gap8 items-center">
          <button type="button" class="btn ghost sm" data-action="toggle-fullscreen-editor" title="${esc(tr('Mở rộng toàn màn hình để vẽ', 'Expand fullscreen'))}">
            ${icon('maximize', 'sm')} ${tr('Phóng to toàn màn hình', 'Fullscreen')}
          </button>
        </div>
      </div>

      <!-- IFRAME TRÌNH SOẠN THẢO VUE-FABRIC-EDITOR -->
      <div id="canva-editor-frame-container" style="position:relative;width:100%;height:650px;border-radius:10px;overflow:hidden;border:1px solid #E6D7C3;box-shadow:0 4px 16px rgba(0,0,0,0.06);background:#f8f9fb;">
        <iframe 
          id="ild-canva-iframe" 
          src="${editorSrc}" 
          style="width:100%;height:100%;border:none;display:block;"
          title="${esc(tr('Trình thiết kế đồ họa iLD Studio', 'iLD Studio Card Designer'))}"
          allow="clipboard-write"
        ></iframe>
      </div>

      <div class="editorial-studio-footer row between wrap gap12 items-center mt12 p12">
        <div class="row gap8 items-center">
          <span class="badge st-green" id="card-exported-badge" style="display:${cardDesignState.exportedDataUrl ? 'inline-flex' : 'none'};align-items:center;gap:4px;">
            ${icon('checkCircle', 'sm')} ${tr('Đã kết xuất ảnh PNG chất lượng cao', 'High-res PNG ready')}
          </span>
        </div>
        <div class="row gap8 items-center">
          <button type="button" class="btn ghost sm" data-action="refresh-editor-template" data-kind="${kind}">
            ${icon('refresh', 'sm')} ${tr('Đặt lại mẫu mặc định', 'Reset Default Template')}
          </button>
        </div>
      </div>
    </div>
  `;
}

function initPaintStudio() {}
function initDrawCanvas() {}
function initManualBoard() {}

function getTemplateObj(id) { 
  return CARD_TEMPLATES.find(t=>t.id===id)||CARD_TEMPLATES[0]; 
}
function getManualBgObj(id) { 
  return MANUAL_BACKGROUNDS.find(b=>b.id===id)||MANUAL_BACKGROUNDS[0]; 
}

function renderCardArtwork(design, fallbackMsg='', recipientName='', senderName='', valueIndex=0) {
  if(!design) return `<p class="card-message">${esc(tx(fallbackMsg))}</p>`;
  const interactiveUrl = design.mode === 'interactive' && interactiveCardUrl(design.templateId, tx(design.recipientName || recipientName), design.kind);
  if (interactiveUrl) {
    return `<div class="card-art-box"><iframe src="${esc(interactiveUrl)}" title="${esc(tr('Thiệp tương tác', 'Interactive Card'))}" loading="lazy" style="display:block;width:100%;aspect-ratio:5/3;border:0"></iframe></div>`;
  }

  if (design.mode === 'template_asset' && design.dataUrl) {
    const message = tx(design.message || fallbackMsg);
    return `<div class="card-art-box template-asset-art">
      <img src="${esc(design.dataUrl)}" alt="${esc(tr('Thiệp cảm ơn', 'Thank-you Card'))}" class="card-art-image">
      ${message ? `<p class="template-asset-message">${esc(message)}</p>` : ''}
    </div>`;
  }
  
  // 1. Paint studio artwork
  if(design.mode === 'paint' || (design.stickers && design.stickers.length && design.texts)) {
    return `
      <div class="card-art-box paint-art-display" style="position:relative;overflow:hidden;border-radius:var(--r-input);border:1px solid var(--line);background:#FFF;aspect-ratio:16/9;display:flex;align-items:center;justify-content:center;">
        ${design.canvasDataUrl || design.dataUrl ? `<img src="${design.canvasDataUrl || design.dataUrl}" alt="${esc(tr('Nét vẽ', 'Artwork'))}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;">` : ''}
        ${(design.stickers || []).map(st => `
          <div style="position:absolute;left:${st.x}%;top:${st.y}%;transform:translate(-50%,-50%);z-index:2;pointer-events:none;">
            ${icon(st.icon, 'lg')}
          </div>
        `).join('')}
        ${(design.texts || []).map(txItem => `
          <div style="position:absolute;left:${txItem.x}%;top:${txItem.y}%;transform:translate(-50%,-50%);z-index:3;color:${txItem.color||'#4A2E18'};font-weight:700;font-size:14px;background:rgba(255,255,255,0.75);backdrop-filter:blur(4px);padding:4px 8px;border-radius:4px;border:1px solid rgba(0,0,0,0.06);white-space:nowrap;pointer-events:none;">
            ${esc(tx(txItem.text))}
          </div>
        `).join('')}
      </div>
    `;
  }
  
  // 2. Image data URL
  if(design.dataUrl) return `<div class="card-art-box"><img src="${esc(design.dataUrl)}" alt="${esc(tr('Thiệp nghệ thuật', 'Custom Card'))}" class="card-art-image"></div>`;
  
  // 3. Artisan Template Mode
  if(design.mode === 'template') {
    const tm = getArtisanTemplate(design.templateId);
    const recName = design.recipientName || recipientName || '';
    const msg = design.message || design.wishMessage || fallbackMsg || tm.defaultWish;
    return artisanCardHtml({
      tm,
      recipientName: recName,
      wishMessage: msg,
      senderName: design.senderName || senderName || tr('Đồng nghiệp', 'Colleague'),
      date: shortDate(design.date || ENV.businessDate),
      isPreview: false
    });
  }
  
  // Legacy manual mode fallback
  if(design.mode==='manual') {
    const bg = getManualBgObj(design.bg);
    return `<div class="card-manual-display" style="background:${bg.css};color:${bg.textColor}">
      <div class="between"><span class="badge neutral" style="background:rgba(255,255,255,.2);color:${bg.textColor};border:0">${tr('Thiệp tự phối', 'Custom Styled Card')}</span></div>
      <p class="card-stage-body" style="color:${bg.textColor}">${esc(tx(design.message||fallbackMsg))}</p>
      <div class="row gap8 wrap mt16">${(design.stickers||design.manualItems||[]).map(st=>icon(st.icon,'lg')).join('')}</div>
    </div>`;
  }
  
  return `<p class="card-message">${esc(tx(fallbackMsg))}</p>`;
}

