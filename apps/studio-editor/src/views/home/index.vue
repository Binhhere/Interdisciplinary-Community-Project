<!--
 * @Author: 秦少卫
 * @Date: 2024-05-17 15:30:21
 * @LastEditors: 秦少卫
 * @LastEditTime: 2024-11-18 10:30:30
 * @Description: file content
-->
<template>
  <div class="home">
    <Layout>
      <!-- 头部区域 -->
      <Top v-if="state.show" :ruler="state.ruler" @update:ruler="rulerSwitch"></Top>
      <Content
        style="
          display: flex;
          flex: 1 1 0%;
          min-height: 0;
          height: calc(100% - 48px);
          position: relative;
          overflow: hidden;
        "
      >
        <!-- 左侧区域 -->
        <Left v-if="state.show"></Left>
        <!-- 画布区域 -->
        <div id="workspace" @dragover="onDragOver" @dragleave="onDragLeave" @drop="onDrop">
          <!-- Canva Top Docked Property Ribbon -->
          <canvaPropertyRibbon v-if="state.show"></canvaPropertyRibbon>
          <div class="canvas-box">
            <div class="inside-shadow"></div>
            <canvas id="canvas" :class="state.ruler ? 'design-stage-grid' : ''"></canvas>
            <dragMode v-if="state.show"></dragMode>
            <zoom></zoom>
          </div>

          <!-- Drag and Drop Overlay Indicator -->
          <div v-if="isDraggingOver" class="drag-drop-overlay">
            <div class="drag-drop-card">
              <Icon type="ios-cloud-upload-outline" size="56" color="#1F385C" />
              <h3>Thả ảnh vào đây</h3>
              <p>Ảnh sẽ được tự động chèn trực tiếp vào thiệp</p>
            </div>
          </div>
        </div>
        <Right v-if="state.show"></Right>
      </Content>
    </Layout>
  </div>
</template>

<script name="Home" setup lang="ts">
import Top from './components/top/index.vue';
import Left from './components/left/index.vue';
import Right from './components/right/index.vue';

import zoom from '@/components/zoom.vue';
import dragMode from '@/components/dragMode.vue';
import canvaPropertyRibbon from '@/components/canvaPropertyRibbon.vue';
// 功能组件
import { fabric } from 'fabric';

import Editor, {
  IEditor,
  DringPlugin,
  AlignGuidLinePlugin,
  ControlsPlugin,
  // ControlsRotatePlugin,
  CenterAlignPlugin,
  LayerPlugin,
  CopyPlugin,
  MoveHotKeyPlugin,
  DeleteHotKeyPlugin,
  GroupPlugin,
  DrawLinePlugin,
  GroupTextEditorPlugin,
  GroupAlignPlugin,
  WorkspacePlugin,
  HistoryPlugin,
  FlipPlugin,
  RulerPlugin,
  MaterialPlugin,
  WaterMarkPlugin,
  FontPlugin,
  PolygonModifyPlugin,
  DrawPolygonPlugin,
  FreeDrawPlugin,
  PathTextPlugin,
  PsdPlugin,
  SimpleClipImagePlugin,
  BarCodePlugin,
  QrCodePlugin,
  ImageStroke,
  LockPlugin,
  AddBaseTypePlugin,
  MaskPlugin,
} from '@kuaitu/core';

const APIHOST = import.meta.env.APP_APIHOST;

import { getIldTemplateJson } from '@/config/ildTemplates';

// 创建编辑器
const canvasEditor = new Editor() as IEditor;

const state = reactive({
  show: false,
  select: null,
  ruler: false,
});

let handleParentMessage: any = null;
let handleGlobalMouseRelease: any = null;

// Prevent Fabric IText hiddenTextarea focus from auto-scrolling page/iframe
const originalInitHiddenTextarea = (fabric.IText.prototype as any).initHiddenTextarea;
(fabric.IText.prototype as any).initHiddenTextarea = function (...args: any[]) {
  originalInitHiddenTextarea.apply(this, args);
  if (this.hiddenTextarea) {
    this.hiddenTextarea.style.position = 'fixed';
    this.hiddenTextarea.style.left = '0px';
    this.hiddenTextarea.style.top = '0px';
    this.hiddenTextarea.style.width = '1px';
    this.hiddenTextarea.style.height = '1px';
    this.hiddenTextarea.style.opacity = '0';
    const origFocus = this.hiddenTextarea.focus.bind(this.hiddenTextarea);
    this.hiddenTextarea.focus = () => {
      try {
        origFocus({ preventScroll: true });
      } catch (_) {
        origFocus();
      }
      window.scrollTo(0, 0);
    };
  }
};

onMounted(() => {
  // 初始化fabric
  const canvas = new fabric.Canvas('canvas', {
    fireRightClick: true, // 启用右键，button的数字为3
    stopContextMenu: true, // 禁止默认右键菜单
    controlsAboveOverlay: true, // 超出clipPath后仍然展示控制条
    // imageSmoothingEnabled: false, // 解决文字导出后不清晰问题
    preserveObjectStacking: true, // 当选择画布中的对象时，让对象不在顶层。
  });

  // 初始化编辑器
  canvasEditor.init(canvas);
  (window as any).canvasEditor = canvasEditor;
  canvasEditor
    .use(DringPlugin)
    .use(PolygonModifyPlugin)
    .use(AlignGuidLinePlugin)
    .use(ControlsPlugin)
    // .use(ControlsRotatePlugin)
    .use(CenterAlignPlugin)
    .use(LayerPlugin)
    .use(CopyPlugin)
    .use(MoveHotKeyPlugin)
    .use(DeleteHotKeyPlugin)
    .use(GroupPlugin)
    .use(DrawLinePlugin)
    .use(GroupTextEditorPlugin)
    .use(GroupAlignPlugin)
    .use(WorkspacePlugin)
    .use(HistoryPlugin)
    .use(FlipPlugin)
    .use(RulerPlugin)
    .use(DrawPolygonPlugin)
    .use(FreeDrawPlugin)
    .use(PathTextPlugin)
    .use(SimpleClipImagePlugin)
    .use(BarCodePlugin)
    .use(QrCodePlugin)
    .use(FontPlugin, {
      repoSrc: APIHOST,
    })
    .use(MaterialPlugin, {
      repoSrc: APIHOST,
    })
    .use(WaterMarkPlugin)
    .use(PsdPlugin)
    .use(ImageStroke)
    .use(LockPlugin)
    .use(AddBaseTypePlugin)
    .use(MaskPlugin);

  state.show = true;
  // 默认打开标尺
  if (state.ruler) {
    canvasEditor.rulerEnable();
  }

  // Tự động nạp mẫu thiệp iLD theo tham số URL hoặc sự kiện postMessage
  const urlParams = new URLSearchParams(window.location.search);
  const cardKind = (urlParams.get('kind') as any) || 'thanks';
  const recipient = urlParams.get('recipient') || 'Nguyễn Văn An';
  const department = urlParams.get('department') || 'Phân xưởng sản xuất';
  const initialMsg = urlParams.get('message') || '';

  setTimeout(() => {
    const tpl = getIldTemplateJson({
      kind: cardKind,
      recipient,
      department,
      message: initialMsg,
    });
    canvasEditor.loadJSON(JSON.stringify(tpl), () => {
      canvasEditor.canvas?.discardActiveObject();
      setTimeout(() => {
        if (typeof canvasEditor.auto === 'function') {
          canvasEditor.auto();
        }
      }, 150);
    });
  }, 300);

  // Safety guard: ensure objects ONLY drag while mouse button is held down
  handleGlobalMouseRelease = (evt: MouseEvent) => {
    const c: any = canvasEditor?.canvas;
    if (!c) return;
    if (c._currentTransform) {
      try {
        if (typeof c._finalizeCurrentTransform === 'function') {
          c._finalizeCurrentTransform(evt);
        }
      } catch (_) {}
      c._currentTransform = null;
      const ao = c.getActiveObject();
      if (ao && ao.selectable && !ao.lockRotation) {
        ao.set('hasControls', true);
      }
      c.requestRenderAll();
    }
    if (c.isDragging) {
      c.isDragging = false;
      c.selection = true;
      c.setCursor('default');
      c.requestRenderAll();
    }
  };
  window.addEventListener('mouseup', handleGlobalMouseRelease, true);
  window.addEventListener('blur', handleGlobalMouseRelease);

  // Lắng nghe sự kiện từ trang cha (apps/portal)
  handleParentMessage = (event: MessageEvent) => {
    if (!event.data) return;
    if (event.data.action === 'ILD_SET_CARD_DATA') {
      const { kind, recipient, department, message } = event.data;
      const tpl = getIldTemplateJson({ kind, recipient, department, message });
      canvasEditor.loadJSON(JSON.stringify(tpl), () => {
        canvasEditor.canvas?.discardActiveObject();
        setTimeout(() => {
          if (typeof canvasEditor.auto === 'function') {
            canvasEditor.auto();
          }
        }, 150);
      });
    } else if (event.data.action === 'ILD_REQUEST_EXPORT') {
      canvasEditor.preview().then((dataUrl: string) => {
        window.parent.postMessage(
          {
            action: 'ILD_CARD_EXPORTED',
            dataUrl,
            json: canvasEditor.getJson(),
          },
          '*'
        );
      });
    }
  };

  window.addEventListener('message', handleParentMessage);
  window.addEventListener('keydown', handleGlobalKeydown);
  window.parent.postMessage({ action: 'ILD_EDITOR_READY' }, '*');
});

// Canva Desktop Drag and Drop onto Canvas
const isDraggingOver = ref(false);

const onDragOver = (e: DragEvent) => {
  e.preventDefault();
  isDraggingOver.value = true;
};

const onDragLeave = (e: DragEvent) => {
  e.preventDefault();
  isDraggingOver.value = false;
};

const onDrop = (e: DragEvent) => {
  e.preventDefault();
  isDraggingOver.value = false;
  if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;

  const file = e.dataTransfer.files[0];
  if (!file.type.startsWith('image/')) return;

  const reader = new FileReader();
  reader.onload = (readEvt) => {
    const dataUrl = readEvt.target?.result as string;
    if (!dataUrl) return;

    fabric.Image.fromURL(dataUrl, (img) => {
      const maxDim = 400;
      if ((img.width || 0) > maxDim || (img.height || 0) > maxDim) {
        const scale = maxDim / Math.max(img.width || 1, img.height || 1);
        img.scale(scale);
      }
      img.set({
        left: 100,
        top: 100,
      });
      canvasEditor.addBaseType(img);
    });
  };
  reader.readAsDataURL(file);
};

// Canva Magic Keyboard Shortcuts (T, R, C, L, Ctrl+[, Ctrl+], Ctrl+0)
const handleGlobalKeydown = (e: KeyboardEvent) => {
  const activeEl = document.activeElement;
  const isInput =
    activeEl &&
    (activeEl.tagName === 'INPUT' ||
      activeEl.tagName === 'TEXTAREA' ||
      (activeEl as HTMLElement).isContentEditable);
  const activeObj = canvasEditor?.canvas?.getActiveObject();
  const isEditingText = activeObj && (activeObj as any).isEditing;

  if (isInput || isEditingText) return;

  const key = e.key.toLowerCase();

  // Canva Magic Key: T -> Add Textbox
  if (key === 't' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    const text = new fabric.IText('Nhập nội dung thiệp...', {
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 28,
      fontWeight: '700',
      fill: '#1F385C',
      left: 100,
      top: 100,
    });
    canvasEditor.addBaseType(text);
    return;
  }

  // Canva Magic Key: R -> Add Rectangle
  if (key === 'r' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    const rect = new fabric.Rect({
      width: 200,
      height: 120,
      fill: '#1F385C',
      rx: 10,
      ry: 10,
      stroke: '#D4AF37',
      strokeWidth: 2,
      left: 120,
      top: 120,
    });
    canvasEditor.addBaseType(rect);
    return;
  }

  // Canva Magic Key: C -> Add Circle
  if (key === 'c' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    const circle = new fabric.Circle({
      radius: 50,
      fill: '#D4AF37',
      left: 140,
      top: 140,
    });
    canvasEditor.addBaseType(circle);
    return;
  }

  // Canva Magic Key: L -> Add Line
  if (key === 'l' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    const line = new fabric.Line([50, 0, 300, 0], {
      stroke: '#D4AF37',
      strokeWidth: 3,
      left: 100,
      top: 180,
    });
    canvasEditor.addBaseType(line);
    return;
  }

  // Ctrl + [ -> Send Backward
  if ((e.ctrlKey || e.metaKey) && e.key === '[') {
    e.preventDefault();
    if (e.shiftKey) {
      canvasEditor.downTop();
    } else {
      canvasEditor.down();
    }
    return;
  }

  // Ctrl + ] -> Bring Forward
  if ((e.ctrlKey || e.metaKey) && e.key === ']') {
    e.preventDefault();
    if (e.shiftKey) {
      canvasEditor.upTop();
    } else {
      canvasEditor.up();
    }
    return;
  }

  // Ctrl + 0 -> Auto-fit canvas
  if ((e.ctrlKey || e.metaKey) && (e.key === '0' || e.code === 'Digit0')) {
    e.preventDefault();
    if (typeof canvasEditor.auto === 'function') {
      canvasEditor.auto();
    }
    return;
  }

  // Esc -> Deselect
  if (e.key === 'Escape') {
    canvasEditor.canvas?.discardActiveObject();
    canvasEditor.canvas?.requestRenderAll();
  }
};

onUnmounted(() => {
  if (handleParentMessage) {
    window.removeEventListener('message', handleParentMessage);
  }
  if (handleGlobalMouseRelease) {
    window.removeEventListener('mouseup', handleGlobalMouseRelease, true);
    window.removeEventListener('blur', handleGlobalMouseRelease);
  }
  window.removeEventListener('keydown', handleGlobalKeydown);
  canvasEditor.destory();
});
const rulerSwitch = (val) => {
  if (val) {
    canvasEditor.rulerEnable();
  } else {
    canvasEditor.rulerDisable();
  }
  // 使标尺开关组件失焦，避免响应键盘的空格事件
  document.activeElement.blur();
};

const rightBarShow = ref(false);
const toggleRightBar = (val?: boolean) => {
  if (typeof val === 'boolean') {
    rightBarShow.value = val;
  } else {
    rightBarShow.value = !rightBarShow.value;
  }
};
provide('rightBarShow', rightBarShow);
provide('toggleRightBar', toggleRightBar);

provide('fabric', fabric);
provide('canvasEditor', canvasEditor);
// provide('mixinState', mixinState);
</script>

<style lang="less" scoped>
:deep(.ivu-layout-header) {
  --height: 48px;
  padding: 0 0px;
  border-bottom: 1px solid #eef2f8;
  background: #fff;
  height: var(--height);
  line-height: normal;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.home {
  --studio-tool-rail-width: 65px;
  --studio-tools-open-width: 380px;
  --studio-workspace-start: var(--studio-tool-rail-width);

  &:has(.left-bar.show-tools-bar) {
    --studio-workspace-start: var(--studio-tools-open-width);
  }
}

.home,
.ivu-layout {
  height: 100%;
  max-height: 100%;
  min-height: 0;
  overflow: hidden;
}

.icon {
  display: block;
}

.canvas-box {
  position: relative;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  /* Canva luxury floating paper drop shadow */
  filter: drop-shadow(0 20px 48px rgba(15, 23, 42, 0.22))
    drop-shadow(0 4px 12px rgba(15, 23, 42, 0.08));
}

// 画布内阴影
.inside-shadow {
  position: absolute;
  width: 100%;
  height: 100%;
  z-index: 2;
  pointer-events: none;
}

#canvas {
  width: 300px;
  height: 300px;
  margin: 0 auto;
}

#workspace {
  flex: 1;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  position: relative;
  background: #e8edf2;
  overflow: hidden;
}

// 标尺
.switch {
  margin-right: 10px;
}

// Subtle modern dot grid
.design-stage-grid {
  background-image: radial-gradient(#cbd5e1 1.2px, transparent 1.2px);
  background-size: 20px 20px;
}

.drag-drop-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(31, 56, 92, 0.45);
  backdrop-filter: blur(4px);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.drag-drop-card {
  background: #ffffff;
  padding: 32px 48px;
  border-radius: 16px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.2);
  text-align: center;
  border: 2px dashed #1f385c;

  h3 {
    margin: 12px 0 6px;
    font-size: 18px;
    color: #1f385c;
    font-weight: 700;
  }

  p {
    margin: 0;
    font-size: 13px;
    color: #64748b;
  }
}
</style>
