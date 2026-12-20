<template>
  <!-- Bảng Vị trí & Thuộc tính chuẩn Canva -->
  <div id="studio-position-layers" class="right-bar" v-show="rightBarShow">
    <div class="canva-panel-header">
      <div class="header-title-box">
        <h4 class="canva-header-title">Vị trí & Lớp</h4>
        <span class="canva-header-sub">Sắp xếp thứ tự, căn chỉnh và hiệu ứng</span>
      </div>
      <button type="button" class="close-x-btn" title="Đóng bảng" @click="toggleRightBar(false)">
        <Icon type="md-close" size="18" />
      </button>
    </div>

    <!-- Canva Sub-Tabs -->
    <div class="canva-subtabs">
      <button
        type="button"
        :class="['subtab-btn', activeTab === 'arrange' && 'active']"
        @click="activeTab = 'arrange'"
      >
        <Icon type="md-grid" size="14" />
        <span>Sắp xếp</span>
      </button>
      <button
        type="button"
        :class="['subtab-btn', activeTab === 'layers' && 'active']"
        @click="activeTab = 'layers'"
      >
        <Icon type="md-reorder" size="14" />
        <span>Lớp</span>
      </button>
      <button
        type="button"
        :class="['subtab-btn', activeTab === 'effects' && 'active']"
        @click="activeTab = 'effects'"
      >
        <Icon type="md-color-filter" size="14" />
        <span>Hiệu ứng</span>
      </button>
    </div>

    <div class="panel-body">
      <!-- TAB 1: SẮP XẾP (ARRANGE) -->
      <div v-show="activeTab === 'arrange'" class="tab-content">
        <!-- Khi có phần tử được chọn -->
        <template v-if="mixinState.mSelectMode">
          <!-- Thứ tự hiển thị lớp -->
          <div class="section-card">
            <span class="section-heading">Thứ tự hiển thị lớp</span>
            <div class="arrange-grid-2x2">
              <button type="button" class="canva-action-btn" @click="canvasEditor.upTop()">
                <Icon type="md-arrow-round-up" size="14" />
                <span>Lên trên cùng</span>
              </button>
              <button type="button" class="canva-action-btn" @click="canvasEditor.up()">
                <Icon type="md-arrow-up" size="14" />
                <span>Lên 1 lớp</span>
              </button>
              <button type="button" class="canva-action-btn" @click="canvasEditor.down()">
                <Icon type="md-arrow-down" size="14" />
                <span>Xuống 1 lớp</span>
              </button>
              <button type="button" class="canva-action-btn" @click="canvasEditor.downTop()">
                <Icon type="md-arrow-round-down" size="14" />
                <span>Xuống dưới cùng</span>
              </button>
            </div>
          </div>

          <!-- Căn chỉnh vào khung thiệp -->
          <div class="section-card">
            <span class="section-heading">Căn chỉnh vào khung thiệp</span>
            <div class="arrange-grid-3x2">
              <button type="button" class="canva-action-btn" @click="alignTo('top')">
                <Icon type="md-arrow-up" size="13" />
                <span>Căn trên</span>
              </button>
              <button type="button" class="canva-action-btn" @click="alignTo('ycenter')">
                <Icon type="md-reorder" size="13" />
                <span>Căn giữa dọc</span>
              </button>
              <button type="button" class="canva-action-btn" @click="alignTo('bottom')">
                <Icon type="md-arrow-down" size="13" />
                <span>Căn dưới</span>
              </button>
              <button type="button" class="canva-action-btn" @click="alignTo('left')">
                <Icon type="md-arrow-back" size="13" />
                <span>Căn trái</span>
              </button>
              <button type="button" class="canva-action-btn" @click="alignTo('xcenter')">
                <Icon type="md-menu" size="13" />
                <span>Căn giữa ngang</span>
              </button>
              <button type="button" class="canva-action-btn" @click="alignTo('right')">
                <Icon type="md-arrow-forward" size="13" />
                <span>Căn phải</span>
              </button>
            </div>
            <button
              type="button"
              class="canva-action-btn full-width"
              style="margin-top: 6px"
              @click="alignTo('center')"
            >
              <Icon type="md-locate" size="14" />
              <span>Căn chính giữa tuyệt đối</span>
            </button>
          </div>

          <!-- Vị trí & Tọa độ X/Y/W/H -->
          <attributePostion></attributePostion>
        </template>

        <!-- Khi chưa chọn phần tử: Hiển thị thiết lập thiệp -->
        <template v-else>
          <div class="section-card">
            <span class="section-heading">Kích thước khung thiệp</span>
            <set-size></set-size>
          </div>
          <div class="section-card">
            <span class="section-heading">Màu nền khung thiệp</span>
            <bg-bar></bg-bar>
          </div>
        </template>
      </div>

      <!-- TAB 2: LỚP (LAYERS) -->
      <div v-show="activeTab === 'layers'" class="tab-content">
        <layer></layer>
      </div>

      <!-- TAB 3: HIỆU ỨNG (EFFECTS) -->
      <div v-show="activeTab === 'effects'" class="tab-content">
        <template v-if="mixinState.mSelectMode">
          <div class="section-card">
            <span class="section-heading">Đổ bóng</span>
            <attributeShadow></attributeShadow>
          </div>
          <div class="section-card">
            <span class="section-heading">Viền & Bo góc</span>
            <attributeBorder></attributeBorder>
            <attributeRounded></attributeRounded>
          </div>
          <div class="section-card" v-if="mixinState.mSelectMode === 'one'">
            <span class="section-heading">Bộ lọc hình ảnh</span>
            <filters></filters>
          </div>
        </template>
        <template v-else>
          <div class="empty-hint-card">
            <Icon type="ios-color-wand" size="24" color="#94A3B8" />
            <p>Chọn một phần tử trên thiệp để áp dụng hiệu ứng đổ bóng, đường viền và bo góc.</p>
          </div>
        </template>
      </div>
    </div>
  </div>

  <!-- Nút thu gọn / mở rộng bảng vị trí bên phải -->
  <button
    type="button"
    :class="['sidebar-toggle-btn right-toggle', rightBarShow && 'is-open']"
    :title="rightBarShow ? 'Thu gọn bảng vị trí & lớp' : 'Mở rộng bảng vị trí & lớp'"
    @click="toggleRightPanel"
  >
    <Icon :type="rightBarShow ? 'ios-arrow-forward' : 'ios-arrow-back'" size="13" />
  </button>
</template>

<script lang="ts" setup>
import { ref, inject } from 'vue';
import layer from '@/components/layer.vue';
import bgBar from '@/components/bgBar.vue';
import setSize from '@/components/setSize.vue';
import filters from '@/components/filters.vue';
import attributePostion from '@/components/attributePostion.vue';
import attributeShadow from '@/components/attributeShadow.vue';
import attributeBorder from '@/components/attributeBorder.vue';
import attributeRounded from '@/components/attributeRounded.vue';
import useSelectListen from '@/hooks/useSelectListen';

const canvasEditor: any = inject('canvasEditor');
const { mixinState } = useSelectListen(canvasEditor);

const rightBarShow: any = inject('rightBarShow', ref(false));
const toggleRightBar: any = inject('toggleRightBar', () => undefined);

const activeTab = ref('arrange');

const toggleRightPanel = () => {
  if (typeof toggleRightBar === 'function') {
    toggleRightBar();
  }
};

const alignTo = (mode: string) => {
  if (!canvasEditor || !canvasEditor.canvas) return;
  const obj = canvasEditor.canvas.getActiveObject();
  const ws = canvasEditor.canvas.getObjects().find((item: any) => item.id === 'workspace');
  if (!obj || !ws) return;

  if (mode === 'center') {
    if (typeof canvasEditor.position === 'function') {
      canvasEditor.position('center');
    }
  } else if (mode === 'xcenter') {
    if (typeof canvasEditor.position === 'function') {
      canvasEditor.position('centerH');
    }
  } else if (mode === 'ycenter') {
    if (typeof canvasEditor.position === 'function') {
      canvasEditor.position('centerV');
    }
  } else if (mode === 'left') {
    obj.set('left', ws.left);
  } else if (mode === 'top') {
    obj.set('top', ws.top);
  } else if (mode === 'right') {
    const wsRight = (ws.left || 0) + (ws.width || 0) * (ws.scaleX || 1);
    const objWidth = (obj.width || 0) * (obj.scaleX || 1);
    obj.set('left', wsRight - objWidth);
  } else if (mode === 'bottom') {
    const wsBottom = (ws.top || 0) + (ws.height || 0) * (ws.scaleY || 1);
    const objHeight = (obj.height || 0) * (obj.scaleY || 1);
    obj.set('top', wsBottom - objHeight);
  }
  obj.setCoords();
  canvasEditor.canvas.renderAll();
};
</script>

<style lang="less" scoped>
.right-bar {
  width: 320px;
  height: 100%;
  background: #ffffff;
  border-left: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  box-shadow: -2px 0 10px rgba(0, 0, 0, 0.04);
  z-index: 40;
  overflow: hidden;
}

.canva-panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 14px;
  border-bottom: 1px solid #f1f5f9;

  .header-title-box {
    display: flex;
    flex-direction: column;

    .canva-header-title {
      font-size: 14px;
      font-weight: 700;
      color: #1e293b;
      margin: 0;
    }

    .canva-header-sub {
      font-size: 11px;
      color: #64748b;
      margin-top: 1px;
    }
  }

  .close-x-btn {
    width: 28px;
    height: 28px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    background: transparent;
    border-radius: 6px;
    color: #64748b;
    cursor: pointer;
    transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);

    &:hover {
      background: #f1f5f9;
      color: #1e293b;
      transform: rotate(90deg);
    }
    &:active {
      transform: scale(0.85) rotate(90deg);
    }
  }
}

.canva-subtabs {
  display: flex;
  padding: 6px 12px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  gap: 4px;

  .subtab-btn {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 32px;
    border: none;
    background: transparent;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    color: #64748b;
    cursor: pointer;
    transition: all 0.15s ease;

    &:hover {
      background: #e2e8f0;
      color: #1e293b;
    }

    &.active {
      background: #ffffff;
      color: #7d2ae8;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
    }
  }
}

.panel-body {
  flex: 1;
  overflow-y: auto;
  padding: 12px;

  .tab-content {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
}

.section-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 10px;

  .section-heading {
    display: block;
    font-size: 12px;
    font-weight: 700;
    color: #334155;
    margin-bottom: 8px;
  }
}

.arrange-grid-2x2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.arrange-grid-3x2 {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 6px;
}

.canva-action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 32px;
  padding: 0 8px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  color: #334155;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: #ede9fe;
    border-color: #7d2ae8;
    color: #7d2ae8;
  }

  &.full-width {
    width: 100%;
  }
}

.empty-hint-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 30px 16px;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 8px;
  color: #64748b;
  font-size: 12px;
  gap: 10px;
}

// Nút thu gọn / mở rộng bảng bên phải
.sidebar-toggle-btn {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #475569;
  cursor: pointer;
  z-index: 45;
  transition: all 0.18s cubic-bezier(0.16, 1, 0.3, 1);

  &.right-toggle {
    right: 0px;

    &.is-open {
      right: 320px;
    }
  }

  &:hover {
    background: #f8fafc;
    border-color: #1f385c;
    color: #1f385c;
    transform: translateY(-50%) scale(1.1);
    box-shadow: 0 3px 10px rgba(31, 56, 92, 0.2);
  }

  &:active {
    transform: translateY(-50%) scale(0.94);
  }
}
@media(max-width:768px){.right-bar{position:absolute;right:0;top:0;width:min(320px,calc(100vw - 28px));height:100%;} .sidebar-toggle-btn.right-toggle{display:none;} .close-x-btn{min-height:44px;min-width:44px;}}
</style>
