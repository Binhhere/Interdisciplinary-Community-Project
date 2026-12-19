<template>
  <transition name="canva-float-anim">
    <div v-if="isSelect" class="canva-floating-bar">
      <!-- Duplicate -->
      <button type="button" class="float-btn" title="Nhân bản (Ctrl+D)" @click="cloneElement">
        <Icon type="md-copy" size="15" />
        <span class="btn-label">Nhân bản</span>
      </button>

      <div class="v-sep"></div>

      <!-- Text Specific Quick Controls -->
      <template v-if="isText">
        <!-- Font Size Stepper -->
        <button type="button" class="float-btn icon-only" title="Giảm cỡ chữ" @click="changeFontSize(-2)">
          <Icon type="md-remove" size="13" />
        </button>
        <span class="font-size-badge" title="Cỡ chữ">{{ currentFontSize }}</span>
        <button type="button" class="float-btn icon-only" title="Tăng cỡ chữ" @click="changeFontSize(2)">
          <Icon type="md-add" size="13" />
        </button>

        <div class="v-sep"></div>

        <!-- Text Color -->
        <div class="color-picker-wrapper" title="Màu chữ">
          <div class="text-color-preview">
            <span class="a-letter">A</span>
            <span class="a-underline" :style="{ background: activeTextColor }"></span>
          </div>
          <input type="color" :value="activeTextColor" @input="onTextColorInput" class="hidden-native-picker" />
        </div>

        <div class="v-sep"></div>

        <!-- Bold, Italic, Underline -->
        <button
          type="button"
          :class="['float-btn', 'icon-only', isBold && 'active']"
          title="In đậm (Bold)"
          @click="toggleBold"
        >
          <span style="font-weight: 800; font-size: 13px;">B</span>
        </button>
        <button
          type="button"
          :class="['float-btn', 'icon-only', isItalic && 'active']"
          title="In nghiêng (Italic)"
          @click="toggleItalic"
        >
          <span style="font-style: italic; font-size: 13px; font-family: serif;">I</span>
        </button>
        <button
          type="button"
          :class="['float-btn', 'icon-only', isUnderline && 'active']"
          title="Gạch chân (Underline)"
          @click="toggleUnderline"
        >
          <span style="text-decoration: underline; font-size: 13px;">U</span>
        </button>

        <!-- Text Alignment -->
        <button type="button" class="float-btn icon-only" :title="`Căn lề: ${textAlign}`" @click="cycleAlignment">
          <Icon :type="alignIcon" size="14" />
        </button>

        <div class="v-sep"></div>
      </template>

      <!-- Non-Text Controls (Color, Flip) -->
      <template v-else>
        <!-- Shape / Element Fill Color -->
        <div class="color-picker-wrapper" title="Màu phần tử" v-if="hasFill">
          <div class="shape-color-swatch" :style="{ background: activeFillColor }"></div>
          <input type="color" :value="activeFillColor" @input="onFillColorInput" class="hidden-native-picker" />
        </div>

        <button type="button" class="float-btn" title="Lật ngang (Flip X)" @click="flip('X')">
          <Icon type="md-swap" size="15" />
          <span class="btn-label">Lật ngang</span>
        </button>
        <button type="button" class="float-btn" title="Lật dọc (Flip Y)" @click="flip('Y')">
          <Icon type="md-repeat" size="15" />
          <span class="btn-label">Lật dọc</span>
        </button>

        <div class="v-sep"></div>
      </template>

      <!-- Center Align in Canvas -->
      <button type="button" class="float-btn icon-only" title="Căn chính giữa bảng vẽ" @click="centerElement">
        <Icon type="md-locate" size="15" />
      </button>

      <!-- Layer Ordering -->
      <button type="button" class="float-btn icon-only" title="Đưa lên trên 1 lớp" @click="bringForward">
        <Icon type="md-arrow-up" size="15" />
      </button>
      <button type="button" class="float-btn icon-only" title="Đưa xuống dưới 1 lớp" @click="sendBackward">
        <Icon type="md-arrow-down" size="15" />
      </button>

      <div class="v-sep"></div>

      <!-- Lock/Unlock -->
      <button
        type="button"
        :class="['float-btn', 'icon-only', isLocked && 'locked']"
        :title="isLocked ? 'Mở khóa phần tử' : 'Khóa vị trí'"
        @click="toggleLock"
      >
        <Icon :type="isLocked ? 'md-lock' : 'md-unlock'" size="15" />
      </button>

      <!-- Delete -->
      <button type="button" class="float-btn icon-only btn-danger" title="Xóa (Delete)" @click="deleteElement">
        <Icon type="md-trash" size="15" />
      </button>
    </div>
  </transition>
</template>

<script setup name="CanvaFloatingBar">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import useSelect from '@/hooks/select';

const { canvasEditor, isSelect } = useSelect();

const activeObj = ref(null);
const currentFontSize = ref(24);
const isBold = ref(false);
const isItalic = ref(false);
const isUnderline = ref(false);
const isLocked = ref(false);
const activeTextColor = ref('#1F385C');
const activeFillColor = ref('#1F385C');
const textAlign = ref('center');
const hasFill = ref(true);

const isText = computed(() => {
  if (!activeObj.value) return false;
  const type = activeObj.value.type;
  return type === 'i-text' || type === 'textbox' || type === 'text';
});

const alignIcon = computed(() => {
  if (textAlign.value === 'left') return 'md-reorder';
  if (textAlign.value === 'right') return 'md-reorder';
  return 'md-menu';
});

const updateActiveState = () => {
  if (!canvasEditor || !canvasEditor.canvas) return;
  const obj = canvasEditor.canvas.getActiveObject();
  activeObj.value = obj;
  if (!obj) return;

  isLocked.value = !obj.selectable;

  if (obj.fill && typeof obj.fill === 'string') {
    if (obj.fill.startsWith('#')) {
      activeTextColor.value = obj.fill.slice(0, 7);
      activeFillColor.value = obj.fill.slice(0, 7);
    }
  }

  if (obj.type === 'i-text' || obj.type === 'textbox' || obj.type === 'text') {
    currentFontSize.value = Math.round(obj.fontSize || 24);
    isBold.value = obj.fontWeight === 'bold' || obj.fontWeight >= 700;
    isItalic.value = obj.fontStyle === 'italic';
    isUnderline.value = !!obj.underline;
    textAlign.value = obj.textAlign || 'center';
  } else {
    hasFill.value = obj.type !== 'image';
  }
};

let pollTimer = null;
onMounted(() => {
  if (canvasEditor && canvasEditor.canvas) {
    canvasEditor.canvas.on('selection:created', updateActiveState);
    canvasEditor.canvas.on('selection:updated', updateActiveState);
    canvasEditor.canvas.on('selection:cleared', updateActiveState);
    canvasEditor.canvas.on('object:modified', updateActiveState);
  }
  pollTimer = setInterval(updateActiveState, 350);
});

onBeforeUnmount(() => {
  if (pollTimer) clearInterval(pollTimer);
});

const cloneElement = () => {
  if (canvasEditor && typeof canvasEditor.clone === 'function') {
    canvasEditor.clone();
  }
};

const changeFontSize = (delta) => {
  if (!activeObj.value) return;
  const next = Math.max(8, Math.min(200, (activeObj.value.fontSize || 24) + delta));
  activeObj.value.set('fontSize', next);
  currentFontSize.value = next;
  canvasEditor.canvas.renderAll();
};

const toggleBold = () => {
  if (!activeObj.value) return;
  const next = isBold.value ? 'normal' : 'bold';
  activeObj.value.set('fontWeight', next);
  isBold.value = !isBold.value;
  canvasEditor.canvas.renderAll();
};

const toggleItalic = () => {
  if (!activeObj.value) return;
  const next = isItalic.value ? 'normal' : 'italic';
  activeObj.value.set('fontStyle', next);
  isItalic.value = !isItalic.value;
  canvasEditor.canvas.renderAll();
};

const toggleUnderline = () => {
  if (!activeObj.value) return;
  const next = !isUnderline.value;
  activeObj.value.set('underline', next);
  isUnderline.value = next;
  canvasEditor.canvas.renderAll();
};

const cycleAlignment = () => {
  if (!activeObj.value) return;
  const modes = ['left', 'center', 'right'];
  const curIdx = modes.indexOf(textAlign.value);
  const next = modes[(curIdx + 1) % modes.length];
  activeObj.value.set('textAlign', next);
  textAlign.value = next;
  canvasEditor.canvas.renderAll();
};

const onTextColorInput = (e) => {
  if (!activeObj.value) return;
  const val = e.target.value;
  activeTextColor.value = val;
  activeObj.value.set('fill', val);
  canvasEditor.canvas.renderAll();
};

const onFillColorInput = (e) => {
  if (!activeObj.value) return;
  const val = e.target.value;
  activeFillColor.value = val;
  activeObj.value.set('fill', val);
  canvasEditor.canvas.renderAll();
};

const centerElement = () => {
  if (!canvasEditor) return;
  if (typeof canvasEditor.position === 'function') {
    canvasEditor.position('center');
  } else if (canvasEditor.canvas && activeObj.value) {
    canvasEditor.canvas.centerObject(activeObj.value);
    activeObj.value.setCoords();
    canvasEditor.canvas.renderAll();
  }
};

const flip = (axis) => {
  if (canvasEditor && typeof canvasEditor.flip === 'function') {
    canvasEditor.flip(axis);
  }
};

const bringForward = () => {
  if (canvasEditor && typeof canvasEditor.up === 'function') {
    canvasEditor.up();
  }
};

const sendBackward = () => {
  if (canvasEditor && typeof canvasEditor.down === 'function') {
    canvasEditor.down();
  }
};

const toggleLock = () => {
  if (!canvasEditor) return;
  if (isLocked.value) {
    if (typeof canvasEditor.unLock === 'function') canvasEditor.unLock();
  } else {
    if (typeof canvasEditor.lock === 'function') canvasEditor.lock();
  }
  updateActiveState();
};

const deleteElement = () => {
  if (canvasEditor && typeof canvasEditor.del === 'function') {
    canvasEditor.del();
  }
};
</script>

<style scoped lang="less">
.canva-floating-bar {
  position: absolute;
  top: 14px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 50;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px 10px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.12), 0 8px 10px -6px rgba(15, 23, 42, 0.08);
  user-select: none;
}

.float-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 5px 8px;
  border: none;
  background: transparent;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #334155;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: #f1f5f9;
    color: #8a4b14;
  }

  &.active {
    background: #e2e8f0;
    color: #8a4b14;
  }

  &.icon-only {
    padding: 5px 7px;
  }

  &.locked {
    color: #dc2626;
    background: #fee2e2;
  }

  &.btn-danger:hover {
    background: #fee2e2;
    color: #dc2626;
  }
}

.font-size-badge {
  font-size: 12px;
  font-weight: 700;
  color: #1e293b;
  min-width: 24px;
  text-align: center;
}

.color-picker-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s ease;

  &:hover {
    background: #f1f5f9;
  }

  .text-color-preview {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    line-height: 1;

    .a-letter {
      font-weight: 800;
      font-size: 13px;
      color: #1e293b;
    }

    .a-underline {
      display: block;
      width: 14px;
      height: 3px;
      border-radius: 1px;
      margin-top: 1px;
    }
  }

  .shape-color-swatch {
    width: 16px;
    height: 16px;
    border-radius: 4px;
    border: 1px solid rgba(0, 0, 0, 0.15);
  }

  .hidden-native-picker {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
  }
}

.v-sep {
  width: 1px;
  height: 18px;
  background: #e2e8f0;
  margin: 0 4px;
}

.canva-float-anim-enter-active,
.canva-float-anim-leave-active {
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.canva-float-anim-enter-from,
.canva-float-anim-leave-to {
  opacity: 0;
  transform: translate(-50%, -8px);
}
</style>
