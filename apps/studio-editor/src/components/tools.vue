<template>
  <div class="canva-elements-studio">
    <!-- Header -->
    <div class="panel-header">
      <h3 class="panel-title">Thành Phần & Đồ Họa</h3>
      <p class="panel-subtitle">Khung thiệp, hình khối, bút vẽ tay và mã QR chuẩn Canva</p>
    </div>

    <!-- Canva Elements Search Box -->
    <div class="element-search-box">
      <Icon type="ios-search" size="16" color="#94A3B8" />
      <input
        type="text"
        v-model="elementKeyword"
        class="search-input"
        placeholder="Tìm hình khối, đường kẻ, mã QR..."
      />
      <button
        v-if="elementKeyword"
        type="button"
        class="btn-clear-search"
        @click="elementKeyword = ''"
      >
        <Icon type="md-close-circle" size="14" color="#94A3B8" />
      </button>
    </div>

    <!-- 1. HÌNH DẠNG CƠ BẢN (SHAPES & FRAMES) -->
    <div class="elements-section" v-show="matchesSection('hinh-khoi')">
      <div class="section-title">
        <Icon type="md-shapes" size="14" color="#1F385C" />
        <span>Hình Dạng & Khung Viền</span>
      </div>
      <div class="shapes-grid">
        <div class="shape-card" title="Khung chữ nhật bo góc" @click="addCardFrame">
          <div class="shape-preview rect-frame"></div>
          <span class="shape-label">Khung thẻ</span>
        </div>
        <div class="shape-card" title="Huy hiệu tròn" @click="addCircleBadge">
          <div class="shape-preview circle-badge"></div>
          <span class="shape-label">Hình tròn</span>
        </div>
        <div class="shape-card" title="Ngôi sao vinh danh" @click="addHonorStar">
          <div class="shape-preview star-badge">★</div>
          <span class="shape-label">Ngôi sao</span>
        </div>
        <div class="shape-card" title="Tam giác định hướng" @click="addTriangle">
          <div class="shape-preview triangle-badge">▲</div>
          <span class="shape-label">Tam giác</span>
        </div>
        <div class="shape-card" title="Lục giác Kaizen" @click="addKaizenHexagon">
          <div class="shape-preview hexagon-badge">⬢</div>
          <span class="shape-label">Lục giác</span>
        </div>
        <div class="shape-card" title="Khung viền vàng sang trọng" @click="addGoldBorderBox">
          <div class="shape-preview gold-border-box"></div>
          <span class="shape-label">Viền vàng</span>
        </div>
      </div>
    </div>

    <!-- 2. ĐƯỜNG NÉT & PHÂN CÁCH (LINES & DIVIDERS) -->
    <div class="elements-section" v-show="matchesSection('duong-ke')">
      <div class="section-title">
        <Icon type="md-git-commit" size="14" color="#D4AF37" />
        <span>Đường Kẻ & Phân Cách</span>
      </div>
      <div class="lines-grid">
        <div class="line-card" title="Đường kẻ vàng phân cách" @click="addGoldenDivider">
          <div class="line-visual golden-line"></div>
          <span class="line-label">Kẻ vàng Kaizen</span>
        </div>
        <div class="line-card" title="Đường kẻ nét đứt trang nhã" @click="addDashedDivider">
          <div class="line-visual dashed-line"></div>
          <span class="line-label">Nét đứt</span>
        </div>
        <div
          :class="['line-card', state.isDrawingLineMode && state.lineType === 'arrow' && 'active']"
          title="Vẽ mũi tên chỉ dẫn"
          @click="drawingLineModeSwitch('arrow')"
        >
          <div class="line-visual arrow-line">➔</div>
          <span class="line-label">Mũi tên</span>
        </div>
        <div
          :class="[
            'line-card',
            state.isDrawingLineMode && state.lineType === 'thinTailArrow' && 'active',
          ]"
          title="Mũi tên thanh lịch"
          @click="drawingLineModeSwitch('thinTailArrow')"
        >
          <div class="line-visual thin-arrow">➜</div>
          <span class="line-label">Mũi tên kim</span>
        </div>
      </div>
    </div>

    <!-- 3. BÚT VẼ TAY & CHỮ KÝ KỸ SƯ (FREE DRAW) -->
    <div class="elements-section" v-show="matchesSection('but-ve')">
      <div class="section-title">
        <Icon type="md-brush" size="14" color="#10B981" />
        <span>Bút Ký Tên & Vẽ Tự Do</span>
      </div>
      <div class="draw-studio-box">
        <button
          type="button"
          :class="['btn-draw-toggle', state.lineType === 'freeDraw' && 'drawing-now']"
          @click="freeDraw"
        >
          <Icon type="md-brush" size="16" />
          <span>
            {{
              state.lineType === 'freeDraw'
                ? 'Đang bật bút vẽ (Nhấp để dừng)'
                : 'Bật bút ký tên kỹ sư'
            }}
          </span>
        </button>

        <div v-if="state.lineType === 'freeDraw'" class="draw-controls-tray">
          <div class="tray-row">
            <span class="tray-label">Nét bút:</span>
            <div class="brush-size-pills">
              <span
                v-for="s in [4, 8, 14, 24]"
                :key="s"
                :class="['size-pill', brushWidth === s && 'active']"
                @click="changeBrushWidth(s)"
              >
                {{ s }}px
              </span>
            </div>
          </div>
          <div class="tray-row">
            <span class="tray-label">Màu mực:</span>
            <div class="brush-colors">
              <span
                v-for="c in ['#1F385C', '#D4AF37', '#DC2626', '#FFFFFF', '#0B1728']"
                :key="c"
                class="color-dot"
                :style="{ background: c }"
                @click="changeBrushColor(c)"
              ></span>
            </div>
          </div>
          <p class="draw-hint">💡 Giữ chuột và vẽ trực tiếp chữ ký hoặc nét trang trí lên thiệp.</p>
        </div>
      </div>
    </div>

    <!-- 4. MÃ DOANH NGHIỆP (QR CODE & BARCODE) -->
    <div class="elements-section" v-show="matchesSection('ma-tra-cuu')">
      <div class="section-title">
        <Icon type="md-qr-scanner" size="14" color="#6366F1" />
        <span>Mã Phản Hồi & Tra Cứu</span>
      </div>
      <div class="codes-grid">
        <div
          class="code-card"
          title="Tạo mã QR tra cứu hoặc lời chúc ẩn danh"
          @click="canvasEditor.addQrCode"
        >
          <div class="code-icon-box">
            <Icon type="md-qr-scanner" size="24" color="#1F385C" />
          </div>
          <div class="code-info">
            <span class="code-title">Mã QR Doanh Nghiệp</span>
            <span class="code-sub">Tra cứu thông điệp & chứng nhận</span>
          </div>
        </div>
        <div class="code-card" title="Tạo mã vạch Barcode" @click="canvasEditor.addBarcode">
          <div class="code-icon-box">
            <Icon type="md-barcode" size="24" color="#1F385C" />
          </div>
          <div class="code-info">
            <span class="code-title">Mã Vạch Barcode</span>
            <span class="code-sub">Mã định danh phiếu vinh danh</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts" name="Tools">
import { ref, reactive, onDeactivated } from 'vue';
import { getPolygonVertices } from '@/utils/math';
import useSelect from '@/hooks/select';

const LINE_TYPE = {
  polygon: 'polygon',
  freeDraw: 'freeDraw',
  pathText: 'pathText',
};

const defaultPosition = { shadow: '', fontFamily: 'Plus Jakarta Sans' };

const { fabric, canvasEditor } = useSelect() as { fabric: any; canvasEditor: any };
const state = reactive({
  isDrawingLineMode: false,
  lineType: false as any,
});

const brushWidth = ref(8);
const elementKeyword = ref('');

const matchesSection = (sec: string) => {
  if (!elementKeyword.value) return true;
  const kw = elementKeyword.value.toLowerCase().trim();
  if (sec === 'hinh-khoi') {
    return (
      kw.includes('hinh') ||
      kw.includes('khung') ||
      kw.includes('the') ||
      kw.includes('tron') ||
      kw.includes('sao') ||
      kw.includes('tam giac') ||
      kw.includes('luc giac') ||
      kw.includes('vien')
    );
  }
  if (sec === 'duong-ke') {
    return (
      kw.includes('ke') ||
      kw.includes('duong') ||
      kw.includes('net') ||
      kw.includes('mui ten') ||
      kw.includes('phan cach')
    );
  }
  if (sec === 'but-ve') {
    return kw.includes('but') || kw.includes('ve') || kw.includes('ky') || kw.includes('chu ky');
  }
  if (sec === 'ma-tra-cuu') {
    return (
      kw.includes('qr') ||
      kw.includes('code') ||
      kw.includes('bar') ||
      kw.includes('ma') ||
      kw.includes('tra cuu')
    );
  }
  return true;
};
const brushColor = ref('#D4AF37');

// 1. ADD SHAPES
const addCardFrame = (event?: any) => {
  cancelDraw();
  const rect = new fabric.Rect({
    ...defaultPosition,
    fill: '#1F385C',
    stroke: '#D4AF37',
    strokeWidth: 2,
    rx: 14,
    ry: 14,
    width: 450,
    height: 280,
    name: 'Khung thẻ bo góc',
  });
  canvasEditor.addBaseType(rect, { center: true, event });
};

const addCircleBadge = (event?: any) => {
  cancelDraw();
  const circle = new fabric.Circle({
    ...defaultPosition,
    radius: 90,
    fill: '#D4AF37',
    stroke: '#FFFFFF',
    strokeWidth: 3,
    name: 'Huy hiệu tròn',
  });
  canvasEditor.addBaseType(circle, { center: true, event });
};

const addHonorStar = (event?: any) => {
  cancelDraw();
  // Generate 5-point star
  const points = [
    { x: 100, y: 10 },
    { x: 125, y: 70 },
    { x: 190, y: 75 },
    { x: 140, y: 120 },
    { x: 155, y: 185 },
    { x: 100, y: 145 },
    { x: 45, y: 185 },
    { x: 60, y: 120 },
    { x: 10, y: 75 },
    { x: 75, y: 70 },
  ];
  const star = new fabric.Polygon(points, {
    ...defaultPosition,
    fill: '#E5C07B',
    stroke: '#D4AF37',
    strokeWidth: 2,
    width: 180,
    height: 180,
    name: 'Ngôi sao vinh danh',
  });
  canvasEditor.addBaseType(star, { center: true, event });
};

const addTriangle = (event?: any) => {
  cancelDraw();
  const triangle = new fabric.Triangle({
    ...defaultPosition,
    width: 200,
    height: 180,
    fill: '#2D6A4F',
    name: 'Tam giác an toàn',
  });
  canvasEditor.addBaseType(triangle, { center: true, event });
};

const addKaizenHexagon = (event?: any) => {
  cancelDraw();
  const polygon = new fabric.Polygon(getPolygonVertices(6, 110), {
    ...defaultPosition,
    fill: '#8C5824',
    stroke: '#D4AF37',
    strokeWidth: 2,
    name: 'Lục giác Kaizen',
  });
  canvasEditor.addBaseType(polygon, { center: true, event });
};

const addGoldBorderBox = (event?: any) => {
  cancelDraw();
  const rect = new fabric.Rect({
    ...defaultPosition,
    fill: 'transparent',
    stroke: '#D4AF37',
    strokeWidth: 3,
    rx: 8,
    ry: 8,
    width: 500,
    height: 320,
    name: 'Khung viền vàng',
  });
  canvasEditor.addBaseType(rect, { center: true, event });
};

// 2. ADD LINES
const addGoldenDivider = (event?: any) => {
  cancelDraw();
  const line = new fabric.Line([50, 50, 450, 50], {
    stroke: '#D4AF37',
    strokeWidth: 3,
    strokeLineCap: 'round',
    name: 'Đường kẻ vàng Kaizen',
  });
  canvasEditor.addBaseType(line, { center: true, event });
};

const addDashedDivider = (event?: any) => {
  cancelDraw();
  const line = new fabric.Line([50, 50, 450, 50], {
    stroke: '#D4AF37',
    strokeWidth: 2,
    strokeDashArray: [8, 6],
    name: 'Đường nét đứt',
  });
  canvasEditor.addBaseType(line, { center: true, event });
};

// 3. DRAW TOOLS
const freeDraw = () => {
  if (state.lineType === LINE_TYPE.freeDraw) {
    canvasEditor.endDraw();
    state.lineType = false;
    state.isDrawingLineMode = false;
  } else {
    endConflictTools();
    endDrawingLineMode();
    state.lineType = LINE_TYPE.freeDraw;
    state.isDrawingLineMode = true;
    canvasEditor.startDraw({ width: brushWidth.value, color: brushColor.value });
  }
};

const changeBrushWidth = (w: number) => {
  brushWidth.value = w;
  if (canvasEditor.canvas?.freeDrawingBrush) {
    canvasEditor.canvas.freeDrawingBrush.width = w;
  }
};

const changeBrushColor = (c: string) => {
  brushColor.value = c;
  if (canvasEditor.canvas?.freeDrawingBrush) {
    canvasEditor.canvas.freeDrawingBrush.color = c;
  }
};

const endConflictTools = () => {
  if (typeof canvasEditor.discardPolygon === 'function') canvasEditor.discardPolygon();
  if (typeof canvasEditor.endDraw === 'function') canvasEditor.endDraw();
  if (typeof canvasEditor.endTextPathDraw === 'function') canvasEditor.endTextPathDraw();
};

const endDrawingLineMode = () => {
  state.isDrawingLineMode = false;
  state.lineType = '';
  if (typeof canvasEditor.setMode === 'function') canvasEditor.setMode(false);
  if (typeof canvasEditor.setLineType === 'function') canvasEditor.setLineType('');
};

const drawingLineModeSwitch = (type: any) => {
  if ([LINE_TYPE.polygon, LINE_TYPE.freeDraw, LINE_TYPE.pathText].includes(state.lineType)) {
    endConflictTools();
  }
  if (state.lineType === type) {
    state.isDrawingLineMode = false;
    state.lineType = '';
  } else {
    state.isDrawingLineMode = true;
    state.lineType = type;
  }
  canvasEditor.setMode(state.isDrawingLineMode);
  canvasEditor.setLineType(type);
  ensureObjectSelEvStatus(!state.isDrawingLineMode, !state.isDrawingLineMode);
};

const ensureObjectSelEvStatus = (evented: boolean, selectable: boolean) => {
  if (!canvasEditor.canvas) return;
  canvasEditor.canvas.forEachObject((obj: any) => {
    if (obj.id !== 'workspace') {
      obj.selectable = selectable;
      obj.evented = evented;
    }
  });
};

const cancelDraw = () => {
  if (!state.isDrawingLineMode) return;
  state.isDrawingLineMode = false;
  state.lineType = '';
  canvasEditor.setMode(false);
  endConflictTools();
  ensureObjectSelEvStatus(true, true);
};

onDeactivated(() => {
  cancelDraw();
});
</script>

<style scoped lang="less">
.canva-elements-studio {
  padding: 14px 10px;
  overflow-y: auto;
  height: 100%;
}

.panel-header {
  margin-bottom: 16px;
  padding-bottom: 10px;
  border-bottom: 1px solid #eef2f6;

  .panel-title {
    font-size: 15px;
    font-weight: 800;
    color: #1e293b;
    margin: 0 0 4px 0;
  }

  .panel-subtitle {
    font-size: 12px;
    color: #64748b;
    margin: 0;
    line-height: 1.4;
  }
}

.element-search-box {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  padding: 6px 10px;
  margin-bottom: 14px;
  transition: all 0.15s ease;

  &:focus-within {
    background: #ffffff;
    border-color: #1f385c;
    box-shadow: 0 0 0 2px rgba(31, 56, 92, 0.1);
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
    padding: 0;
    cursor: pointer;
    display: flex;
    align-items: center;
  }
}

.elements-section {
  margin-bottom: 20px;

  .section-title {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: #475569;
    margin-bottom: 10px;
  }
}

/* SHAPES GRID */
.shapes-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.shape-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 10px 4px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s cubic-bezier(0.16, 1, 0.3, 1);

  &:hover {
    background: #ede9fe;
    border-color: #8b3dff;
    transform: translateY(-2px);
    box-shadow: 0 4px 10px rgba(139, 61, 255, 0.12);
  }

  &:active {
    transform: scale(0.92);
  }

  .shape-preview {
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 6px;
    transition: transform 0.15s ease;

    &.rect-frame {
      width: 38px;
      height: 26px;
      background: #1f385c;
      border: 2px solid #d4af37;
      border-radius: 4px;
    }

    &.circle-badge {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      background: #d4af37;
      border: 2px solid #ffffff;
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.15);
    }

    &.star-badge {
      font-size: 24px;
      color: #e5c07b;
      line-height: 1;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
    }

    &.triangle-badge {
      font-size: 22px;
      color: #2d6a4f;
      line-height: 1;
    }

    &.hexagon-badge {
      font-size: 24px;
      color: #8c5824;
      line-height: 1;
    }

    &.gold-border-box {
      width: 36px;
      height: 24px;
      border: 2px solid #d4af37;
      border-radius: 3px;
      background: transparent;
    }
  }

  .shape-label {
    font-size: 10px;
    font-weight: 600;
    color: #475569;
    text-align: center;
  }
}

/* LINES GRID */
.lines-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.line-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 10px 8px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s cubic-bezier(0.16, 1, 0.3, 1);

  &:hover {
    background: #ede9fe;
    border-color: #8b3dff;
    transform: translateY(-1px);
  }

  &:active {
    transform: scale(0.93);
  }

  &.active {
    background: #ede9fe;
    border-color: #8b3dff;
    box-shadow: 0 0 0 2px rgba(139, 61, 255, 0.2);
  }

  .line-visual {
    height: 22px;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    margin-bottom: 4px;

    &.golden-line {
      height: 3px;
      background: linear-gradient(90deg, #d4af37, #fef08a, #d4af37);
      border-radius: 2px;
    }

    &.dashed-line {
      height: 0;
      border-top: 2px dashed #d4af37;
    }

    &.arrow-line,
    &.thin-arrow {
      font-size: 16px;
      color: #1f385c;
      font-weight: 800;
    }
  }

  .line-label {
    font-size: 10px;
    font-weight: 600;
    color: #475569;
  }
}

/* DRAW STUDIO */
.draw-studio-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 10px;

  .btn-draw-toggle {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 8px 12px;
    background: #1f385c;
    color: #ffffff;
    border: none;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.15s ease;

    &:hover {
      background: #0f172a;
    }

    &.drawing-now {
      background: #dc2626;
      animation: pulseAlert 1.5s infinite;
    }
  }

  .draw-controls-tray {
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid #e2e8f0;

    .tray-row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;

      .tray-label {
        font-size: 11px;
        font-weight: 600;
        color: #475569;
        width: 60px;
      }

      .brush-size-pills {
        display: flex;
        gap: 4px;

        .size-pill {
          padding: 2px 6px;
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 4px;
          font-size: 10px;
          font-weight: 700;
          color: #334155;
          cursor: pointer;

          &.active {
            background: #8b3dff;
            color: #ffffff;
            border-color: #8b3dff;
          }
        }
      }

      .brush-colors {
        display: flex;
        gap: 6px;

        .color-dot {
          width: 18px;
          height: 18px;
          border-radius: 50%;
          border: 1px solid rgba(0, 0, 0, 0.15);
          cursor: pointer;
          transition: transform 0.1s ease;

          &:hover {
            transform: scale(1.2);
          }
        }
      }
    }

    .draw-hint {
      font-size: 10px;
      color: #64748b;
      margin: 4px 0 0 0;
      line-height: 1.3;
    }
  }
}

/* CODES GRID */
.codes-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.code-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: #ede9fe;
    border-color: #8b3dff;
    transform: translateX(2px);
  }

  .code-icon-box {
    width: 36px;
    height: 36px;
    border-radius: 8px;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .code-info {
    display: flex;
    flex-direction: column;

    .code-title {
      font-size: 12px;
      font-weight: 700;
      color: #1e293b;
    }

    .code-sub {
      font-size: 10px;
      color: #64748b;
    }
  }
}

@keyframes pulseAlert {
  0% {
    box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.4);
  }
  70% {
    box-shadow: 0 0 0 6px rgba(220, 38, 38, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(220, 38, 38, 0);
  }
}
</style>
