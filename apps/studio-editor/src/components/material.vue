<template>
  <div class="material-panel">
    <div class="panel-header">
      <h3 class="panel-title">Huy Hiệu & Sticker</h3>
      <p class="panel-subtitle">Kho họa tiết vector đồ họa chuẩn Canva sắc nét</p>
    </div>

    <!-- Category Filters -->
    <div class="category-tabs">
      <button
        v-for="cat in categories"
        :key="cat.key"
        type="button"
        :class="['cat-tab', activeCategory === cat.key && 'active']"
        @click="activeCategory = cat.key"
      >
        {{ cat.label }}
      </button>
    </div>

    <!-- Stickers Grid -->
    <div class="stickers-grid">
      <div
        v-for="(sticker, idx) in filteredStickers"
        :key="idx"
        class="sticker-card"
        :title="sticker.name"
        @click="addStickerToCanvas(sticker)"
      >
        <div class="sticker-preview" v-html="sticker.svg"></div>
        <span class="sticker-name">{{ sticker.name }}</span>
      </div>
    </div>
  </div>
</template>

<script setup name="MaterialStickers">
import { ref, computed } from 'vue';
import { fabric } from 'fabric';
import useSelect from '@/hooks/select';
import { Message } from 'view-ui-plus';

const { canvasEditor } = useSelect();

const activeCategory = ref('all');

const categories = [
  { key: 'all', label: 'Tất cả' },
  { key: 'badge', label: '🏆 Huy hiệu' },
  { key: 'coffee', label: '☕ Cà phê' },
  { key: 'party', label: '🎉 Sinh nhật' },
  { key: 'ornament', label: '⚜️ Khung viền' },
];

const stickers = [
  // 1. Huy hiệu & Con dấu
  {
    category: 'badge',
    name: 'Huy hiệu Vàng Kaizen',
    svg: `<svg viewBox="0 0 100 100" width="70" height="70" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#FFE082"/>
          <stop offset="50%" stop-color="#FFD700"/>
          <stop offset="100%" stop-color="#C5A059"/>
        </linearGradient>
      </defs>
      <circle cx="50" cy="42" r="32" fill="url(#goldGrad)" stroke="#B8860B" stroke-width="2"/>
      <circle cx="50" cy="42" r="26" fill="#1F385C" stroke="#FFE082" stroke-width="1.5"/>
      <polygon points="50,25 54,36 65,36 56,43 59,54 50,47 41,54 44,43 35,36 46,36" fill="#FFD700"/>
      <path d="M35 68 L25 92 L42 84 L50 92 L45 68 Z" fill="#C5A059"/>
      <path d="M65 68 L75 92 L58 84 L50 92 L55 68 Z" fill="#B8860B"/>
    </svg>`,
  },
  {
    category: 'badge',
    name: 'Lá chắn An Toàn HSE',
    svg: `<svg viewBox="0 0 100 100" width="70" height="70" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="greenGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#52B788"/>
          <stop offset="100%" stop-color="#1B4332"/>
        </linearGradient>
      </defs>
      <path d="M50 15 Q75 15 80 35 Q80 70 50 90 Q20 70 20 35 Q25 15 50 15 Z" fill="url(#greenGrad)" stroke="#D8F3DC" stroke-width="2.5"/>
      <path d="M50 30 L60 48 L42 48 L46 68 L58 52 L45 52 Z" fill="#FFE082"/>
      <circle cx="50" cy="52" r="22" fill="none" stroke="#FFE082" stroke-width="1.5" stroke-dasharray="3,3"/>
    </svg>`,
  },
  {
    category: 'badge',
    name: 'Ngôi sao Hoàng Kim',
    svg: `<svg viewBox="0 0 100 100" width="70" height="70" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="starGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#FFF9C4"/>
          <stop offset="50%" stop-color="#FFD700"/>
          <stop offset="100%" stop-color="#F57F17"/>
        </linearGradient>
      </defs>
      <polygon points="50,10 62,35 90,38 68,58 74,86 50,71 26,86 32,58 10,38 38,35" fill="url(#starGrad)" stroke="#FFB300" stroke-width="2"/>
      <polygon points="50,22 58,40 78,42 62,56 66,76 50,65 34,76 38,56 22,42 42,40" fill="#FFFDE7" opacity="0.6"/>
    </svg>`,
  },
  {
    category: 'badge',
    name: 'Cúp Vinh Danh Xuất Sắc',
    svg: `<svg viewBox="0 0 100 100" width="70" height="70" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="cupGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#FFD700"/>
          <stop offset="100%" stop-color="#C5A059"/>
        </linearGradient>
      </defs>
      <path d="M30 20 L70 20 L64 55 Q58 70 50 70 Q42 70 36 55 Z" fill="url(#cupGrad)" stroke="#B8860B" stroke-width="2"/>
      <path d="M30 25 Q15 25 20 45 Q24 55 35 50" fill="none" stroke="#FFD700" stroke-width="4" stroke-linecap="round"/>
      <path d="M70 25 Q85 25 80 45 Q76 55 65 50" fill="none" stroke="#FFD700" stroke-width="4" stroke-linecap="round"/>
      <rect x="46" y="70" width="8" height="12" fill="#B8860B"/>
      <rect x="32" y="82" width="36" height="10" rx="2" fill="#1F385C" stroke="#FFD700" stroke-width="1.5"/>
    </svg>`,
  },

  // 2. Cà phê & Sản xuất
  {
    category: 'coffee',
    name: 'Tách Cà Phê Crema',
    svg: `<svg viewBox="0 0 100 100" width="70" height="70" xmlns="http://www.w3.org/2000/svg">
      <path d="M20 40 Q20 80 50 80 Q80 80 80 40 Z" fill="#2C1810" stroke="#8C5824" stroke-width="2.5"/>
      <path d="M78 45 Q94 45 92 60 Q90 72 75 72" fill="none" stroke="#8C5824" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="50" cy="40" rx="30" ry="10" fill="#D4A373"/>
      <ellipse cx="50" cy="40" rx="26" ry="8" fill="#6F4E37"/>
      <path d="M38 30 Q35 20 40 12" fill="none" stroke="#C5A059" stroke-width="2" stroke-linecap="round"/>
      <path d="M50 30 Q47 18 52 10" fill="none" stroke="#C5A059" stroke-width="2" stroke-linecap="round"/>
      <path d="M62 30 Q59 20 64 12" fill="none" stroke="#C5A059" stroke-width="2" stroke-linecap="round"/>
      <ellipse cx="50" cy="85" rx="38" ry="5" fill="#E6D7C3"/>
    </svg>`,
  },
  {
    category: 'coffee',
    name: 'Hạt Cà Phê Sấy Thăng Hoa',
    svg: `<svg viewBox="0 0 100 100" width="70" height="70" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="beanGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#8C5824"/>
          <stop offset="100%" stop-color="#2C1810"/>
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="50" rx="35" ry="25" transform="rotate(-30 50 50)" fill="url(#beanGrad)" stroke="#D4AF37" stroke-width="2"/>
      <path d="M26 36 Q45 58 50 50 Q55 42 74 64" fill="none" stroke="#FFD700" stroke-width="3" stroke-linecap="round"/>
    </svg>`,
  },
  {
    category: 'coffee',
    name: 'Cành Cà Phê Trái Chín',
    svg: `<svg viewBox="0 0 100 100" width="70" height="70" xmlns="http://www.w3.org/2000/svg">
      <path d="M15 85 Q50 60 85 20" fill="none" stroke="#4A3728" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M40 65 Q25 45 42 35 Q55 45 40 65 Z" fill="#2D6A4F"/>
      <path d="M60 45 Q75 25 58 15 Q45 25 60 45 Z" fill="#40916C"/>
      <circle cx="50" cy="54" r="9" fill="#990000" stroke="#FF4D4D" stroke-width="1.5"/>
      <circle cx="62" cy="48" r="8" fill="#BA181B" stroke="#FF4D4D" stroke-width="1.5"/>
      <circle cx="43" cy="62" r="8" fill="#660708"/>
    </svg>`,
  },
  {
    category: 'coffee',
    name: 'Bánh Răng Tự Động Hóa',
    svg: `<svg viewBox="0 0 100 100" width="70" height="70" xmlns="http://www.w3.org/2000/svg">
      <path d="M44 10 L56 10 L58 20 Q64 22 70 26 L78 18 L86 26 L80 34 Q84 40 86 46 L96 48 L96 60 L86 62 Q84 68 80 74 L86 82 L78 90 L70 82 Q64 86 58 88 L56 98 L44 98 L42 88 Q36 86 30 82 L22 90 L14 82 L20 74 Q16 68 14 62 L4 60 L4 48 L14 46 Q16 40 20 34 L14 26 L22 18 L30 26 Q36 22 42 20 Z" fill="#1F385C" stroke="#FFD700" stroke-width="2"/>
      <circle cx="50" cy="54" r="16" fill="#F8FAFC" stroke="#1F385C" stroke-width="3"/>
    </svg>`,
  },

  // 3. Sinh nhật & Lễ hội
  {
    category: 'party',
    name: 'Bánh Sinh Nhật 3 Tầng',
    svg: `<svg viewBox="0 0 100 100" width="70" height="70" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="65" width="60" height="25" rx="3" fill="#FFE8D6" stroke="#DDBEA9" stroke-width="2"/>
      <rect x="30" y="45" width="40" height="20" rx="3" fill="#D4A373" stroke="#B08968" stroke-width="2"/>
      <rect x="40" y="30" width="20" height="15" rx="2" fill="#E2A03F" stroke="#C5A059" stroke-width="2"/>
      <rect x="48" y="16" width="4" height="14" fill="#FFFFFF"/>
      <path d="M50 8 Q46 14 50 16 Q54 14 50 8 Z" fill="#FF5722"/>
      <circle cx="35" cy="55" r="3" fill="#E63946"/>
      <circle cx="50" cy="55" r="3" fill="#E63946"/>
      <circle cx="65" cy="55" r="3" fill="#E63946"/>
    </svg>`,
  },
  {
    category: 'party',
    name: 'Hộp Quà Thắt Nơ Vàng',
    svg: `<svg viewBox="0 0 100 100" width="70" height="70" xmlns="http://www.w3.org/2000/svg">
      <rect x="22" y="40" width="56" height="50" rx="4" fill="#1F385C" stroke="#FFD700" stroke-width="2"/>
      <rect x="18" y="32" width="64" height="14" rx="3" fill="#2C1810" stroke="#FFD700" stroke-width="2"/>
      <rect x="46" y="32" width="8" height="58" fill="#FFD700"/>
      <path d="M50 32 Q35 15 32 25 Q35 32 50 32" fill="#FFD700"/>
      <path d="M50 32 Q65 15 68 25 Q65 32 50 32" fill="#FFD700"/>
      <circle cx="50" cy="32" r="5" fill="#FFE082"/>
    </svg>`,
  },
  {
    category: 'party',
    name: 'Chùm Bóng Bay Rực Rỡ',
    svg: `<svg viewBox="0 0 100 100" width="70" height="70" xmlns="http://www.w3.org/2000/svg">
      <path d="M35 38 Q35 15 50 15 Q65 15 65 38 Q65 52 50 56 Q35 52 35 38 Z" fill="#E63946"/>
      <path d="M20 48 Q20 28 32 28 Q44 28 44 48 Q44 60 32 63 Q20 60 20 48 Z" fill="#457B9D"/>
      <path d="M56 48 Q56 28 68 28 Q80 28 80 48 Q80 60 68 63 Q56 60 56 48 Z" fill="#FFB703"/>
      <path d="M50 56 Q50 78 48 92" fill="none" stroke="#94A3B8" stroke-width="1.5"/>
      <path d="M32 63 Q40 78 48 92" fill="none" stroke="#94A3B8" stroke-width="1.5"/>
      <path d="M68 63 Q60 78 48 92" fill="none" stroke="#94A3B8" stroke-width="1.5"/>
    </svg>`,
  },
  {
    category: 'party',
    name: 'Pháo Hoa Confetti',
    svg: `<svg viewBox="0 0 100 100" width="70" height="70" xmlns="http://www.w3.org/2000/svg">
      <path d="M15 85 L35 70 L30 50 L10 65 Z" fill="#FFD700"/>
      <circle cx="45" cy="40" r="4" fill="#E63946"/>
      <circle cx="65" cy="30" r="5" fill="#3B82F6"/>
      <circle cx="75" cy="55" r="4" fill="#10B981"/>
      <circle cx="55" cy="65" r="3.5" fill="#F59E0B"/>
      <rect x="40" y="20" width="10" height="4" rx="1" fill="#8B5CF6" transform="rotate(25 45 22)"/>
      <rect x="70" y="40" width="12" height="4" rx="1" fill="#EC4899" transform="rotate(-30 76 42)"/>
      <rect x="52" y="45" width="8" height="3" rx="1" fill="#14B8A6" transform="rotate(45 56 46)"/>
    </svg>`,
  },

  // 4. Khung viền & Ruy băng
  {
    category: 'ornament',
    name: 'Góc Hoa Văn Hoàng Kim',
    svg: `<svg viewBox="0 0 100 100" width="70" height="70" xmlns="http://www.w3.org/2000/svg">
      <path d="M10 90 L10 10 L90 10" fill="none" stroke="#D4AF37" stroke-width="4" stroke-linecap="round"/>
      <path d="M20 80 L20 20 L80 20" fill="none" stroke="#FFD700" stroke-width="1.5"/>
      <circle cx="20" cy="20" r="5" fill="#D4AF37"/>
      <path d="M10 35 Q25 35 25 10" fill="none" stroke="#D4AF37" stroke-width="2"/>
      <circle cx="10" cy="10" r="3" fill="#FFD700"/>
    </svg>`,
  },
  {
    category: 'ornament',
    name: 'Dải Băng Vinh Danh (Ribbon)',
    svg: `<svg viewBox="0 0 100 100" width="70" height="70" xmlns="http://www.w3.org/2000/svg">
      <path d="M10 50 L25 40 L25 60 Z" fill="#997300"/>
      <path d="M90 50 L75 40 L75 60 Z" fill="#997300"/>
      <path d="M20 42 L80 42 L75 58 L25 58 Z" fill="#FFD700" stroke="#D4AF37" stroke-width="1.5"/>
      <line x1="30" y1="50" x2="70" y2="50" stroke="#FFFFFF" stroke-width="1.5" stroke-dasharray="2,2"/>
    </svg>`,
  },
  {
    category: 'ornament',
    name: 'Đường Chia Vintage (Divider)',
    svg: `<svg viewBox="0 0 100 100" width="70" height="70" xmlns="http://www.w3.org/2000/svg">
      <path d="M10 50 L40 50" stroke="#C5A059" stroke-width="2"/>
      <polygon points="50,42 56,50 50,58 44,50" fill="#FFD700"/>
      <circle cx="38" cy="50" r="3" fill="#C5A059"/>
      <circle cx="62" cy="50" r="3" fill="#C5A059"/>
      <path d="M60 50 L90 50" stroke="#C5A059" stroke-width="2"/>
    </svg>`,
  },
  {
    category: 'ornament',
    name: 'Vòng Nguyệt Quế Chiến Thắng',
    svg: `<svg viewBox="0 0 100 100" width="70" height="70" xmlns="http://www.w3.org/2000/svg">
      <path d="M50 85 Q20 75 22 45 Q24 25 45 15" fill="none" stroke="#D4AF37" stroke-width="2.5"/>
      <path d="M50 85 Q80 75 78 45 Q76 25 55 15" fill="none" stroke="#D4AF37" stroke-width="2.5"/>
      <ellipse cx="25" cy="40" rx="8" ry="4" transform="rotate(-30 25 40)" fill="#FFD700"/>
      <ellipse cx="30" cy="28" rx="8" ry="4" transform="rotate(-50 30 28)" fill="#FFD700"/>
      <ellipse cx="75" cy="40" rx="8" ry="4" transform="rotate(30 75 40)" fill="#FFD700"/>
      <ellipse cx="70" cy="28" rx="8" ry="4" transform="rotate(50 70 28)" fill="#FFD700"/>
      <circle cx="50" cy="85" r="4" fill="#C5A059"/>
    </svg>`,
  },
];

const filteredStickers = computed(() => {
  if (activeCategory.value === 'all') return stickers;
  return stickers.filter((s) => s.category === activeCategory.value);
});

const addStickerToCanvas = (sticker) => {
  if (!canvasEditor || !fabric) return;

  fabric.loadSVGFromString(sticker.svg, (objects, options) => {
    if (!objects || !objects.length) return;
    const group = fabric.util.groupSVGElements(objects, options);
    group.scaleToWidth(140);
    group.set({
      left: 100,
      top: 100,
    });
    canvasEditor.addBaseType(group);
    Message.success(`Đã thêm "${sticker.name}"`);
  });
};
</script>

<style scoped lang="less">
.material-panel {
  padding: 12px 6px;
}

.panel-header {
  margin-bottom: 14px;
  .panel-title {
    font-size: 15px;
    font-weight: 700;
    color: #1e293b;
    margin: 0 0 4px 0;
  }
  .panel-subtitle {
    font-size: 12px;
    color: #64748b;
    margin: 0;
  }
}

.category-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 16px;

  .cat-tab {
    padding: 6px 10px;
    border-radius: 6px;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    font-size: 12px;
    font-weight: 600;
    color: #475569;
    cursor: pointer;
    transition: all 0.2s ease;

    &:hover {
      border-color: #8a4b14;
      color: #8a4b14;
    }

    &.active {
      background: #18181B;
      border-color: #8a4b14;
      color: #ffffff;
      box-shadow: 0 2px 6px rgba(31, 56, 92, 0.2);
    }
  }
}

.stickers-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;

  .sticker-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 12px 8px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    user-select: none;

    &:hover {
      border-color: #8a4b14;
      transform: translateY(-2px);
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.08);

      .sticker-preview {
        transform: scale(1.08);
      }
    }

    .sticker-preview {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 76px;
      transition: transform 0.2s ease;
    }

    .sticker-name {
      margin-top: 8px;
      font-size: 11px;
      font-weight: 600;
      color: #334155;
      text-align: center;
      line-height: 1.3;
    }
  }
}
</style>
