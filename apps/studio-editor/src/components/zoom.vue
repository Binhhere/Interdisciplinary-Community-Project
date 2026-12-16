<template>
  <div class="canva-stage-bar">
    <!-- Zoom Out -->
    <button type="button" class="stage-btn" title="Thu nhỏ (Ctrl -)" @click="small">
      <Icon type="md-remove" size="14" />
    </button>

    <!-- Zoom Percentage Display / Dropdown -->
    <Dropdown @on-click="onSelectZoom" trigger="click">
      <button type="button" class="zoom-pill" title="Mức thu phóng">
        <span>{{ zoomPercent }}%</span>
        <Icon type="ios-arrow-down" size="10" />
      </button>
      <template #list>
        <DropdownMenu>
          <DropdownItem name="auto">Khớp màn hình (Fit)</DropdownItem>
          <DropdownItem name="50">50%</DropdownItem>
          <DropdownItem name="75">75%</DropdownItem>
          <DropdownItem name="100">100%</DropdownItem>
          <DropdownItem name="125">125%</DropdownItem>
          <DropdownItem name="150">150%</DropdownItem>
          <DropdownItem name="200">200%</DropdownItem>
        </DropdownMenu>
      </template>
    </Dropdown>

    <!-- Zoom In -->
    <button type="button" class="stage-btn" title="Phóng to (Ctrl +)" @click="big">
      <Icon type="md-add" size="14" />
    </button>

    <div class="stage-v-sep"></div>

    <!-- Fit to screen -->
    <button type="button" class="stage-btn" title="Khớp toàn bộ khung vẽ" @click="setViewport">
      <Icon type="md-expand" size="14" />
    </button>

    <!-- 1:1 Actual Size -->
    <button type="button" class="stage-btn" title="Kích thước thực tế (100%)" @click="rSet">
      <Icon type="md-contract" size="14" />
    </button>
  </div>
</template>

<script setup name="Zoom">
import { ref, onMounted, onBeforeUnmount } from 'vue';
import useSelect from '@/hooks/select';

const { canvasEditor } = useSelect();
const zoomPercent = ref(100);

const updateZoomDisplay = () => {
  if (canvasEditor && canvasEditor.canvas) {
    const z = canvasEditor.canvas.getZoom();
    if (z) {
      zoomPercent.value = Math.round(z * 100);
    }
  }
};

let timer = null;
onMounted(() => {
  if (canvasEditor && canvasEditor.canvas) {
    canvasEditor.canvas.on('mouse:wheel', updateZoomDisplay);
  }
  timer = setInterval(updateZoomDisplay, 400);
});

onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
});

const rSet = () => {
  if (canvasEditor && typeof canvasEditor.one === 'function') {
    canvasEditor.one();
    setTimeout(updateZoomDisplay, 100);
  }
};

const big = () => {
  if (canvasEditor && typeof canvasEditor.big === 'function') {
    canvasEditor.big();
    setTimeout(updateZoomDisplay, 100);
  }
};

const small = () => {
  if (canvasEditor && typeof canvasEditor.small === 'function') {
    canvasEditor.small();
    setTimeout(updateZoomDisplay, 100);
  }
};

const setViewport = () => {
  if (canvasEditor && typeof canvasEditor.auto === 'function') {
    canvasEditor.auto();
    setTimeout(updateZoomDisplay, 100);
  }
};

const onSelectZoom = (name) => {
  if (!canvasEditor) return;
  if (name === 'auto') {
    setViewport();
  } else {
    const scale = Number(name) / 100;
    if (typeof canvasEditor.setZoomAuto === 'function') {
      canvasEditor.setZoomAuto(scale);
    } else if (canvasEditor.canvas) {
      const center = canvasEditor.canvas.getCenter();
      canvasEditor.canvas.zoomToPoint(center, scale);
    }
    setTimeout(updateZoomDisplay, 100);
  }
};
</script>

<style scoped lang="less">
.canva-stage-bar {
  position: absolute;
  right: 16px;
  bottom: 16px;
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 4px 8px;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(226, 232, 240, 0.85);
  border-radius: 24px;
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.1), 0 1px 3px rgba(15, 23, 42, 0.05);
  user-select: none;
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);

  &:hover {
    box-shadow: 0 6px 20px rgba(15, 23, 42, 0.14);
    transform: translateY(-1px);
  }
}

.stage-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  background: transparent;
  border-radius: 50%;
  color: #475569;
  cursor: pointer;
  transition: all 0.12s cubic-bezier(0.16, 1, 0.3, 1);

  &:hover {
    background: #f1f5f9;
    color: #1f385c;
  }

  &:active {
    transform: scale(0.88);
  }
}

.zoom-pill {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border: none;
  background: transparent;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 700;
  color: #1e293b;
  cursor: pointer;
  transition: all 0.12s cubic-bezier(0.16, 1, 0.3, 1);

  &:hover {
    background: #f1f5f9;
    color: #1f385c;
  }

  &:active {
    transform: scale(0.92);
  }
}

.stage-v-sep {
  width: 1px;
  height: 16px;
  background: #e2e8f0;
  margin: 0 4px;
}
</style>
