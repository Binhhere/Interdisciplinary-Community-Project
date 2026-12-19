<template>
  <div class="font-style-panel">
    <div class="panel-header">
      <h3 class="panel-title">Văn Bản & Tiêu Đề</h3>
      <p class="panel-subtitle">Chèn nhanh các khối chữ chuẩn nhận diện thương hiệu</p>
    </div>

    <!-- Canva Standard Hierarchy Buttons -->
    <div class="canva-text-buttons">
      <button type="button" class="btn-canva-heading" @click="addHeading">
        <span class="preview-text heading">Thêm tiêu đề lớn</span>
        <span class="sub-label">Cỡ chữ lớn · Nổi bật</span>
      </button>

      <button type="button" class="btn-canva-subheading" @click="addSubheading">
        <span class="preview-text subheading">Thêm tiêu đề phụ</span>
        <span class="sub-label">Cỡ chữ vừa · Bổ trợ</span>
      </button>

      <button type="button" class="btn-canva-body" @click="addBody">
        <span class="preview-text body">Thêm một chút nội dung thân</span>
        <span class="sub-label">Cỡ chữ nhỏ · Nội dung chi tiết</span>
      </button>
    </div>

    <Divider plain orientation="left">
      <h4>Chữ nghệ thuật cài sẵn</h4>
    </Divider>

    <!-- Typography Presets Gallery -->
    <div class="typography-presets-list">
      <div
        v-for="(item, idx) in typographyPresets"
        :key="idx"
        class="preset-card"
        @click="applyPreset(item)"
      >
        <div class="preset-preview" :style="item.cardStyle">
          <div class="preset-rendered-text" :style="item.previewStyle">
            {{ item.sampleText }}
          </div>
          <div v-if="item.subText" class="preset-rendered-sub" :style="item.subPreviewStyle">
            {{ item.subText }}
          </div>
        </div>
        <div class="preset-meta">
          <span class="preset-name">{{ item.name }}</span>
          <span class="preset-tag">{{ item.tag }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup name="FontStyle">
import { ref } from 'vue';
import { fabric } from 'fabric';
import useSelect from '@/hooks/select';
import { Message } from 'view-ui-plus';

const { canvasEditor } = useSelect();

// Canva standard text insertions
const addHeading = () => {
  if (!canvasEditor) return;
  const text = new fabric.IText('Tiêu Đề Thiệp iLD', {
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 48,
    fontWeight: '700',
    fill: '#1F385C',
    textAlign: 'center',
    charSpacing: 40,
    shadow: new fabric.Shadow({
      color: 'rgba(0,0,0,0.12)',
      blur: 8,
      offsetX: 0,
      offsetY: 4,
    }),
  });
  canvasEditor.addBaseType(text);
  Message.success('Đã thêm tiêu đề lớn');
};

const addSubheading = () => {
  if (!canvasEditor) return;
  const text = new fabric.IText('Ghi nhận đóng góp xuất sắc trong sản xuất', {
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 22,
    fontWeight: '600',
    fill: '#475569',
    textAlign: 'center',
    charSpacing: 20,
  });
  canvasEditor.addBaseType(text);
  Message.success('Đã thêm tiêu đề phụ');
};

const addBody = () => {
  if (!canvasEditor) return;
  const text = new fabric.Textbox(
    'Cảm ơn sự đóng góp bền bỉ và những sáng kiến Kaizen quý báu của bạn trong việc nâng tầm chất lượng từng mẻ cà phê sấy thăng hoa!',
    {
      fontFamily: 'Inter',
      fontSize: 16,
      fontWeight: '400',
      fill: '#64748B',
      textAlign: 'center',
      width: 500,
      lineHeight: 1.4,
    }
  );
  canvasEditor.addBaseType(text);
  Message.success('Đã thêm nội dung thân văn bản');
};

// Curated Typography Presets
const typographyPresets = ref([
  {
    name: 'Hoàng Kim Tri Ân (Gold Foil)',
    tag: 'Executive',
    sampleText: 'TRÂN TRỌNG TRI ÂN',
    subText: 'EXCELLENCE RECOGNITION',
    cardStyle: { background: '#0D1B2A', border: '1px solid #C5A059' },
    previewStyle: {
      fontFamily: "'Playfair Display', Georgia, serif",
      fontSize: '18px',
      fontWeight: '700',
      color: '#FFD700',
      letterSpacing: '2px',
      textShadow: '0 2px 6px rgba(0,0,0,0.6)',
    },
    subPreviewStyle: {
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      fontSize: '10px',
      fontWeight: '600',
      color: '#E2A03F',
      letterSpacing: '1px',
    },
    fabricConfig: {
      text: 'TRÂN TRỌNG TRI ÂN',
      fontFamily: 'Playfair Display',
      fontSize: 42,
      fontWeight: '700',
      fill: '#FFD700',
      textAlign: 'center',
      charSpacing: 100,
      shadow: new fabric.Shadow({
        color: 'rgba(0,0,0,0.4)',
        blur: 10,
        offsetX: 0,
        offsetY: 4,
      }),
    },
  },
  {
    name: 'Sáng Kiến Kaizen (Navy Bold)',
    tag: 'Sản xuất',
    sampleText: 'SÁNG KIẾN KAIZEN',
    subText: 'CẢI TIẾN LIÊN TỤC',
    cardStyle: { background: '#F8FAFC', border: '1px solid #CBD5E1' },
    previewStyle: {
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      fontSize: '17px',
      fontWeight: '800',
      color: '#1F385C',
      letterSpacing: '1.5px',
    },
    subPreviewStyle: {
      fontFamily: "'Inter', sans-serif",
      fontSize: '10px',
      fontWeight: '700',
      color: '#3B82F6',
      letterSpacing: '1px',
    },
    fabricConfig: {
      text: 'SÁNG KIẾN KAIZEN',
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 38,
      fontWeight: '800',
      fill: '#1F385C',
      textAlign: 'center',
      charSpacing: 80,
    },
  },
  {
    name: 'Chiến Binh An Toàn HSE (Emerald)',
    tag: 'HSE',
    sampleText: 'AN TOÀN TUYỆT ĐỐI',
    subText: 'BẢO VỆ CON NGƯỜI · LÀM CHỦ DÂY CHUYỀN',
    cardStyle: { background: '#0F291E', border: '1px solid #2D6A4F' },
    previewStyle: {
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      fontSize: '16px',
      fontWeight: '800',
      color: '#52B788',
      letterSpacing: '1.5px',
    },
    subPreviewStyle: {
      fontFamily: "'Inter', sans-serif",
      fontSize: '9px',
      fontWeight: '600',
      color: '#D8F3DC',
      letterSpacing: '0.5px',
    },
    fabricConfig: {
      text: 'AN TOÀN TUYỆT ĐỐI',
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 36,
      fontWeight: '800',
      fill: '#52B788',
      textAlign: 'center',
      charSpacing: 60,
    },
  },
  {
    name: 'Sinh Nhật Rực Rỡ (Dancing Script)',
    tag: 'Birthday',
    sampleText: 'Happy Birthday!',
    subText: 'Tuổi Mới Rực Rỡ & Thắng Lợi',
    cardStyle: { background: '#FFFDF9', border: '1px solid #E2A03F' },
    previewStyle: {
      fontFamily: "'Dancing Script', cursive",
      fontSize: '26px',
      fontWeight: '700',
      color: '#E2A03F',
    },
    subPreviewStyle: {
      fontFamily: "'Inter', sans-serif",
      fontSize: '10px',
      fontWeight: '500',
      color: '#8C5824',
    },
    fabricConfig: {
      text: 'Happy Birthday!',
      fontFamily: 'Dancing Script',
      fontSize: 54,
      fontWeight: '700',
      fill: '#E2A03F',
      textAlign: 'center',
      shadow: new fabric.Shadow({
        color: 'rgba(226,160,63,0.25)',
        blur: 12,
        offsetX: 0,
        offsetY: 4,
      }),
    },
  },
  {
    name: 'Cà Phê Thượng Hạng (Espresso Serif)',
    tag: 'Coffee',
    sampleText: 'Cà Phê Thượng Hạng',
    subText: 'HƯƠNG VỊ SẤY THĂNG HOA NGUYÊN BẢN',
    cardStyle: { background: '#2C1810', border: '1px solid #8C5824' },
    previewStyle: {
      fontFamily: "'Lora', Georgia, serif",
      fontSize: '17px',
      fontStyle: 'italic',
      fontWeight: '600',
      color: '#F5E6D3',
    },
    subPreviewStyle: {
      fontFamily: "'Inter', sans-serif",
      fontSize: '9px',
      fontWeight: '600',
      color: '#C5A059',
      letterSpacing: '1px',
    },
    fabricConfig: {
      text: 'Cà Phê Thượng Hạng',
      fontFamily: 'Lora',
      fontSize: 36,
      fontStyle: 'italic',
      fontWeight: '600',
      fill: '#F5E6D3',
      textAlign: 'center',
    },
  },
  {
    name: 'Đồng Đội Tiên Phong (Gold Pill)',
    tag: 'Teamwork',
    sampleText: 'ĐỒNG ĐỘI TIÊN PHONG',
    subText: 'GẮN KẾT BỀN VỮNG',
    cardStyle: { background: '#1A1D20', border: '1px solid #FFD700' },
    previewStyle: {
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      fontSize: '15px',
      fontWeight: '800',
      color: '#FFD700',
      letterSpacing: '1px',
    },
    subPreviewStyle: {
      fontFamily: "'Inter', sans-serif",
      fontSize: '10px',
      fontWeight: '600',
      color: '#94A3B8',
    },
    fabricConfig: {
      text: 'ĐỒNG ĐỘI TIÊN PHONG',
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 32,
      fontWeight: '800',
      fill: '#FFD700',
      textAlign: 'center',
      charSpacing: 40,
    },
  },
]);

const applyPreset = (preset) => {
  if (!canvasEditor) return;
  const text = new fabric.IText(preset.fabricConfig.text, { ...preset.fabricConfig });
  canvasEditor.addBaseType(text);
  Message.success(`Đã thêm kiểu chữ "${preset.name}"`);
};
</script>

<style scoped lang="less">
.font-style-panel {
  padding: 12px 6px;
}

.panel-header {
  margin-bottom: 16px;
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

.canva-text-buttons {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 20px;

  button {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    width: 100%;
    padding: 12px 16px;
    border-radius: 8px;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    cursor: pointer;
    transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);

    &:hover {
      border-color: #8a4b14;
      background: #f8fafc;
      transform: translateY(-1px);
      box-shadow: 0 4px 12px rgba(31, 56, 92, 0.08);
    }

    .preview-text {
      color: #0f172a;
      line-height: 1.2;
      margin-bottom: 4px;
      &.heading {
        font-size: 19px;
        font-weight: 700;
        font-family: 'Plus Jakarta Sans', sans-serif;
      }
      &.subheading {
        font-size: 15px;
        font-weight: 600;
        font-family: 'Plus Jakarta Sans', sans-serif;
      }
      &.body {
        font-size: 13px;
        font-weight: 400;
        font-family: 'Inter', sans-serif;
      }
    }

    .sub-label {
      font-size: 11px;
      color: #94a3b8;
    }
  }
}

.typography-presets-list {
  display: flex;
  flex-direction: column;
  gap: 12px;

  .preset-card {
    border-radius: 8px;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    overflow: hidden;
    cursor: pointer;
    transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);

    &:hover {
      border-color: #8a4b14;
      transform: translateY(-2px);
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.08);
    }

    .preset-preview {
      padding: 16px 12px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      min-height: 72px;
      gap: 4px;
    }

    .preset-meta {
      padding: 8px 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #fafafa;
      border-top: 1px solid #f1f5f9;

      .preset-name {
        font-size: 12px;
        font-weight: 600;
        color: #334155;
      }

      .preset-tag {
        font-size: 10px;
        font-weight: 700;
        padding: 2px 6px;
        border-radius: 4px;
        background: #e2e8f0;
        color: #475569;
        text-transform: uppercase;
      }
    }
  }
}
</style>
