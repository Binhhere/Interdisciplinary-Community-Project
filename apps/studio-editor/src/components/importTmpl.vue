<template>
  <div class="tmpl-drawer-container">
    <div class="tmpl-header">
      <h3 class="tmpl-title">Mẫu Thiệp</h3>
    </div>

    <!-- Canva Search Box -->
    <div class="tmpl-search-box">
      <Icon type="ios-search" size="16" color="#94A3B8" />
      <input
        type="text"
        v-model="searchKeyword"
        class="search-input"
        placeholder="Tìm mẫu thiệp..."
      />
      <button
        v-if="searchKeyword"
        type="button"
        class="btn-clear-search"
        @click="searchKeyword = ''"
      >
        <Icon type="md-close-circle" size="14" color="#94A3B8" />
      </button>
    </div>

    <!-- Filter Buttons -->
    <div class="tmpl-filter-bar">
      <button
        type="button"
        :class="['filter-btn', activeTab === 'all' && 'active']"
        @click="activeTab = 'all'"
      >
        Tất cả (12)
      </button>
      <button
        type="button"
        :class="['filter-btn', activeTab === 'thanks' && 'active']"
        @click="activeTab = 'thanks'"
      >
        Tri Ân
      </button>
      <button
        type="button"
        :class="['filter-btn', activeTab === 'birthday' && 'active']"
        @click="activeTab = 'birthday'"
      >
        Sinh Nhật
      </button>
      <button
        type="button"
        :class="['filter-btn', activeTab === 'png' && 'active']"
        @click="activeTab = 'png'"
      >
        Ảnh Mẫu (7)
      </button>
    </div>

    <!-- Template Card List -->
    <div class="tmpl-list-scroll">
      <div
        v-for="item in filteredList"
        :key="item.key"
        class="tmpl-card"
        @click="applyTemplate(item.key)"
      >
        <!-- Card Miniature Preview -->
        <div class="card-visual" :style="item.previewStyle">
          <div class="card-inner-frame" :style="item.frameStyle">
            <template v-if="!item.isPng">
              <div class="mini-decor-corner tl" :style="{ borderColor: item.accentColor }"></div>
              <div class="mini-decor-corner tr" :style="{ borderColor: item.accentColor }"></div>
              <div class="mini-decor-corner bl" :style="{ borderColor: item.accentColor }"></div>
              <div class="mini-decor-corner br" :style="{ borderColor: item.accentColor }"></div>

              <div class="mini-cert-content">
                <div class="mini-icon-badge" :style="{ color: item.accentColor }">
                  <span v-if="item.theme === 'royal'">🎂</span>
                  <span v-else-if="item.theme === 'espresso'">☕</span>
                  <span v-else-if="item.theme === 'warm'">🎉</span>
                  <span v-else-if="item.theme === 'emerald'">🛡️</span>
                  <span v-else>✦</span>
                </div>
                <div class="mini-cert-title" :style="{ color: item.accentColor }">
                  {{ item.cat === 'birthday' ? 'SINH NHẬT' : 'TRI ÂN' }}
                </div>
                <div class="mini-cert-sub" :style="{ color: item.subColor || '#94A3B8' }">
                  {{ item.cat === 'birthday' ? 'SPECIAL CELEBRATION' : 'EXCELLENCE RECOGNITION' }}
                </div>
                <div class="mini-cert-divider" :style="{ color: item.accentColor }">── ✧ ──</div>
                <div class="mini-cert-recipient-slot">
                  <span
                    class="mini-bar-name"
                    :style="{ background: item.nameBarColor || '#FFFDF0' }"
                  ></span>
                </div>
                <div class="mini-cert-seals">
                  <span class="mini-seal" :style="{ borderColor: item.accentColor }"></span>
                  <span class="mini-seal right" :style="{ borderColor: item.accentColor }"></span>
                </div>
              </div>
            </template>
          </div>
          <div class="card-hover-overlay">
            <span class="btn-apply">{{ item.isPng ? 'Áp dụng phôi này' : 'Áp dụng mẫu này' }}</span>
          </div>
        </div>

        <!-- Card Meta Info -->
        <div class="card-meta">
          <div class="card-name">{{ item.name }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup name="ImportTmpl">
import { ref, computed } from 'vue';
import useSelect from '@/hooks/select';
import { Spin } from 'view-ui-plus';
import { getIldTemplateJson } from '@/config/ildTemplates';
import { PNG_TEMPLATES_DATA } from '@/config/pngTemplatesData';

const { canvasEditor } = useSelect();
const activeTab = ref('all');
const searchKeyword = ref('');

const templates = [
  {
    key: 'thanks_gold',
    cat: 'thanks',
    name: 'Tri Ân Hoàng Kim',
    theme: 'gold',
    accentColor: '#D4AF37',
    subColor: '#E5C07B',
    nameBarColor: '#FFFDF0',
    previewStyle: { background: 'linear-gradient(135deg, #0B1728 0%, #152A47 100%)' },
    frameStyle: { border: '1.5px solid #D4AF37' },
  },
  {
    key: 'birthday_royal',
    cat: 'birthday',
    name: 'Sinh Nhật Hoàng Gia',
    theme: 'royal',
    accentColor: '#FFDF85',
    subColor: '#94A3B8',
    nameBarColor: '#FFFFFF',
    previewStyle: { background: 'linear-gradient(135deg, #0E1B2E 0%, #1A2E4B 100%)' },
    frameStyle: { border: '1.5px solid #D4AF37' },
  },
  {
    key: 'thanks_espresso',
    cat: 'thanks',
    name: 'Tri Ân Ấm Áp',
    theme: 'espresso',
    accentColor: '#8C5824',
    subColor: '#A06E3B',
    nameBarColor: '#4A2E18',
    previewStyle: { background: 'linear-gradient(135deg, #FDFBF7 0%, #F5ECE1 100%)' },
    frameStyle: { border: '1.5px solid #8C5824' },
  },
  {
    key: 'birthday_warm',
    cat: 'birthday',
    name: 'Sinh Nhật Tươi Sáng',
    theme: 'warm',
    accentColor: '#E2A03F',
    subColor: '#C86A1D',
    nameBarColor: '#92400E',
    previewStyle: { background: 'linear-gradient(135deg, #FFFDF9 0%, #FEF3C7 100%)' },
    frameStyle: { border: '1.5px solid #E2A03F' },
  },
  {
    key: 'thanks_hse',
    cat: 'thanks',
    name: 'Tri Ân Tiên Phong',
    theme: 'emerald',
    accentColor: '#D4AF37',
    subColor: '#52B788',
    nameBarColor: '#FFFFFF',
    previewStyle: { background: 'linear-gradient(135deg, #08231A 0%, #164234 100%)' },
    frameStyle: { border: '1.5px solid #D4AF37' },
  },
  // === PNG PHOTO TEMPLATES (7 MẪU NỀN ẢNH PNG TỪ DOWNLOADS) ===
  {
    key: 'TY_1',
    cat: 'thanks',
    isPng: true,
    name: 'Tri Ân Tối Giản Trắng Đen (Dọc)',
    previewStyle: {
      backgroundImage: `url(${PNG_TEMPLATES_DATA['TY_1']?.b64})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    },
    frameStyle: { border: '1px solid rgba(0,0,0,0.1)' },
  },
  {
    key: 'TY_2',
    cat: 'thanks',
    isPng: true,
    name: 'Tri Ân Cổ Điển Rượu Vang (Ngang)',
    previewStyle: {
      backgroundImage: `url(${PNG_TEMPLATES_DATA['TY_2']?.b64})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    },
    frameStyle: { border: '1px solid rgba(0,0,0,0.1)' },
  },
  {
    key: 'TY_3_1',
    cat: 'thanks',
    isPng: true,
    name: 'Tri Ân Mộc Cà Phê (Beige)',
    previewStyle: {
      backgroundImage: `url(${PNG_TEMPLATES_DATA['TY_3_1']?.b64})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    },
    frameStyle: { border: '1px solid rgba(0,0,0,0.1)' },
  },
  {
    key: 'TY_3_2',
    cat: 'thanks',
    isPng: true,
    name: 'Tri Ân Espresso Caramel',
    previewStyle: {
      backgroundImage: `url(${PNG_TEMPLATES_DATA['TY_3_2']?.b64})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    },
    frameStyle: { border: '1px solid rgba(0,0,0,0.1)' },
  },
  {
    key: 'HP_1',
    cat: 'birthday',
    isPng: true,
    name: 'Sinh Nhật Tối Giản Trắng Đen (Dọc)',
    previewStyle: {
      backgroundImage: `url(${PNG_TEMPLATES_DATA['HP_1']?.b64})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    },
    frameStyle: { border: '1px solid rgba(0,0,0,0.1)' },
  },
  {
    key: 'HP_3_1',
    cat: 'birthday',
    isPng: true,
    name: 'Sinh Nhật Mộc Ấm Áp',
    previewStyle: {
      backgroundImage: `url(${PNG_TEMPLATES_DATA['HP_3_1']?.b64})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    },
    frameStyle: { border: '1px solid rgba(0,0,0,0.1)' },
  },
  {
    key: 'HP_3_2',
    cat: 'birthday',
    isPng: true,
    name: 'Sinh Nhật Caramel Hổ Phách',
    previewStyle: {
      backgroundImage: `url(${PNG_TEMPLATES_DATA['HP_3_2']?.b64})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    },
    frameStyle: { border: '1px solid rgba(0,0,0,0.1)' },
  },
];

const filteredList = computed(() => {
  let list = templates;
  if (activeTab.value === 'png') {
    list = list.filter((t) => t.isPng);
  } else if (activeTab.value !== 'all') {
    list = list.filter((t) => t.cat === activeTab.value);
  }
  if (searchKeyword.value.trim()) {
    const q = searchKeyword.value.trim().toLowerCase();
    list = list.filter((t) => t.name.toLowerCase().includes(q));
  }
  return list;
});

const applyTemplate = (key) => {
  const urlParams = new URLSearchParams(window.location.search);
  const recipient = urlParams.get('recipient') || 'Nguyễn Văn An';
  const department = urlParams.get('department') || 'Phân xưởng sản xuất';
  const message = urlParams.get('message') || '';

  const json = getIldTemplateJson({
    kind: key,
    recipient,
    department,
    message,
  });

  Spin.show({
    render: (h) => h('div', 'Đang nạp thiết kế chuẩn Canva...'),
  });

  canvasEditor.loadJSON(JSON.stringify(json), () => {
    Spin.hide();
    setTimeout(() => {
      if (typeof canvasEditor.auto === 'function') {
        canvasEditor.auto();
      }
    }, 150);
  });
};
</script>

<style scoped lang="less">
.tmpl-drawer-container {
  padding: 14px 12px;
  display: flex;
  flex-direction: column;
  height: 100%;
}

.tmpl-header {
  margin-bottom: 12px;
}

.tmpl-badge {
  display: inline-block;
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  background: #1f385c;
  color: #ffd700;
  padding: 2px 8px;
  border-radius: 4px;
  letter-spacing: 0.5px;
  margin-bottom: 6px;
}

.tmpl-title {
  font-size: 15px;
  font-weight: 700;
  color: #1e293b;
  margin: 0 0 2px 0;
}

.tmpl-subtitle {
  font-size: 11px;
  color: #64748b;
  margin: 0;
}

.tmpl-search-box {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  padding: 6px 10px;
  margin-bottom: 10px;
  transition: all 0.15s ease;

  &:focus-within {
    background: #ffffff;
    border-color: #7d2ae8;
    box-shadow: 0 0 0 2px rgba(125, 42, 232, 0.1);
  }

  .search-input {
    flex: 1;
    border: none;
    background: transparent;
    font-size: 12px;
    color: #1e293b;
    outline: none;

    &::placeholder {
      color: #94a3b8;
    }
  }

  .btn-clear-search {
    border: none;
    background: transparent;
    cursor: pointer;
    padding: 0;
    display: flex;
    align-items: center;
  }
}

.tmpl-filter-bar {
  display: flex;
  gap: 6px;
  margin-bottom: 14px;
}

.filter-btn {
  flex: 1;
  padding: 5px 8px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #475569;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s cubic-bezier(0.16, 1, 0.3, 1);
  white-space: nowrap;

  &:hover {
    background: #e2e8f0;
    color: #1e293b;
  }

  &:active {
    transform: scale(0.94);
  }

  &.active {
    background: #1f385c;
    color: #ffffff;
    border-color: #1f385c;
  }
}

.tmpl-list-scroll {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-right: 4px;

  &::-webkit-scrollbar {
    width: 4px;
  }
  &::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 4px;
  }
}

.tmpl-card {
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  cursor: pointer;
  transition: all 0.22s cubic-bezier(0.16, 1, 0.3, 1);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.04);

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 18px rgba(0, 0, 0, 0.1);
    border-color: #cbd5e1;

    .card-hover-overlay {
      opacity: 1;
    }
  }

  &:active {
    transform: scale(0.97) translateY(0);
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.06);
  }
}

.card-visual {
  position: relative;
  aspect-ratio: 16 / 10;
  padding: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.card-inner-frame {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 6px;
  padding: 6px 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  box-sizing: border-box;

  .mini-decor-corner {
    position: absolute;
    width: 6px;
    height: 6px;

    &.tl {
      top: 3px;
      left: 3px;
      border-top: 1.5px solid;
      border-left: 1.5px solid;
    }
    &.tr {
      top: 3px;
      right: 3px;
      border-top: 1.5px solid;
      border-right: 1.5px solid;
    }
    &.bl {
      bottom: 3px;
      left: 3px;
      border-bottom: 1.5px solid;
      border-left: 1.5px solid;
    }
    &.br {
      bottom: 3px;
      right: 3px;
      border-bottom: 1.5px solid;
      border-right: 1.5px solid;
    }
  }

  .mini-cert-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: 100%;
  }

  .mini-icon-badge {
    font-size: 13px;
    line-height: 1;
    margin-bottom: 2px;
  }

  .mini-cert-title {
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 1.5px;
    line-height: 1.2;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.4);
  }

  .mini-cert-sub {
    font-size: 7px;
    font-weight: 700;
    letter-spacing: 0.8px;
    opacity: 0.85;
    margin-bottom: 2px;
  }

  .mini-cert-divider {
    font-size: 8px;
    opacity: 0.75;
    line-height: 1;
    margin-bottom: 4px;
  }

  .mini-cert-recipient-slot {
    width: 46%;
    height: 4px;
    border-radius: 2px;
    margin-bottom: 4px;
    display: flex;
    justify-content: center;

    .mini-bar-name {
      width: 100%;
      height: 100%;
      border-radius: 2px;
      opacity: 0.9;
    }
  }

  .mini-cert-seals {
    display: flex;
    justify-content: space-between;
    width: 80%;
    margin-top: 1px;

    .mini-seal {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      border: 1px solid;
      opacity: 0.6;
    }
  }
}

.card-tag {
  font-size: 8px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 3px;
  letter-spacing: 0.5px;
  margin-bottom: 4px;
}

.card-hero {
  font-size: 13px;
  font-weight: 700;
  line-height: 1.2;
  margin-bottom: 2px;
}

.card-sub {
  font-size: 9px;
  font-weight: 500;
  opacity: 0.85;
}

.card-accent {
  font-size: 10px;
  margin-top: 4px;
}

.card-hover-overlay {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.65);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.btn-apply {
  background: #ffffff;
  color: #0f172a;
  font-size: 11px;
  font-weight: 700;
  padding: 6px 14px;
  border-radius: 20px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
}

.card-meta {
  padding: 8px 10px;
  background: #ffffff;
}

.card-name {
  font-size: 12px;
  font-weight: 700;
  color: #1e293b;
  margin-bottom: 2px;
}

.card-desc {
  font-size: 10px;
  color: #64748b;
  line-height: 1.3;
}
</style>
