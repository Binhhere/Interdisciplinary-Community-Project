<template>
  <Header class="top-header" :class="{ 'top-header-embedded': isInIframe }">
    <div class="left">
      <template v-if="!isInIframe">
        <logo></logo>
        <Divider type="vertical" />
      </template>
      <history></history>

      <!-- Canva Editable Document Title -->
      <input
        v-model="projectTitle"
        v-if="!isInIframe"
        class="canva-title-input"
        placeholder="Đặt tên thiết kế..."
        title="Nhấp để đổi tên thiết kế"
      />

      <!-- Cloud status next to Title -->
      <span v-if="!isInIframe" class="cloud-status" title="Tự động lưu vào hệ thống">
        <span class="pulse-dot"></span>
        <Icon type="ios-cloud-done" size="14" color="#10B981" />
        <span class="status-text">Đã lưu</span>
      </span>
    </div>

    <div class="right" role="group" aria-label="Công cụ thiết kế">
      <button
        type="button"
        class="studio-layers-button"
        :aria-expanded="rightBarShow"
        aria-controls="studio-position-layers"
        aria-label="Vị trí & Lớp"
        title="Vị trí & Lớp"
        @click="toggleRightBar()"
      >
        <Icon type="md-reorder" size="17" />
        <span>Vị trí & Lớp</span>
      </button>
      <previewCurrent />
      <save></save>
    </div>
  </Header>
</template>

<script name="Top" setup lang="ts">
import { ref, computed, inject } from 'vue';
import { Spin, Message } from 'view-ui-plus';
import importFile from '@/components/importFile.vue';
import logo from '@/components/logo.vue';
import previewCurrent from '@/components/previewCurrent.vue';
import save from '@/components/save.vue';
import lang from '@/components/lang.vue';
import history from '@/components/history.vue';
import { getIldTemplateJson } from '@/config/ildTemplates';

const props = defineProps(['ruler']);
const emit = defineEmits(['update:ruler']);

const canvasEditor: any = inject('canvasEditor');
const rightBarShow = inject('rightBarShow', ref(false));
const toggleRightBar = inject('toggleRightBar', () => undefined);

const isInIframe = ref(window.parent && window.parent !== window);
const showShortcutsModal = ref(false);

const urlParams = new URLSearchParams(window.location.search);
const initialRec = urlParams.get('recipient') || '';
const initialKind = urlParams.get('kind') || 'thanks';
const defaultTitle =
  initialKind === 'birthday'
    ? initialRec
      ? `Thiệp Sinh Nhật - ${initialRec}`
      : 'Thiết Kế Thiệp Sinh Nhật iLD'
    : initialRec
    ? `Thư Tri Ân - ${initialRec}`
    : 'Thiết Kế Thiệp Tri Ân iLD';
const projectTitle = ref(defaultTitle);

const toggleModel = computed({
  get() {
    return props.ruler;
  },
  set(value) {
    emit('update:ruler', value);
  },
});

const onSelectFileMenu = (action: string) => {
  if (!canvasEditor) return;
  switch (action) {
    case 'new_blank':
      canvasEditor.clear();
      canvasEditor.canvas.clearHistory(false);
      canvasEditor.historyUpdate();
      Message.info('Đã tạo bảng vẽ mới trắng tinh');
      break;
    case 'fit_canvas':
      if (typeof canvasEditor.auto === 'function') canvasEditor.auto();
      break;
    case 'toggle_ruler':
      emit('update:ruler', !props.ruler);
      break;
    case 'download_png':
      canvasEditor.saveImg();
      break;
    case 'download_svg':
      canvasEditor.saveSvg();
      break;
    case 'copy_clipboard':
      canvasEditor
        .clipboardBase64()
        .then(() => {
          Message.success('Đã sao chép ảnh thiệp vào bộ nhớ tạm');
        })
        .catch(() => {
          Message.error('Sao chép thất bại');
        });
      break;
    case 'shortcuts':
      showShortcutsModal.value = true;
      break;
  }
};

const onSelectIldTemplate = (kind: string) => {
  if (!canvasEditor) return;
  Spin.show({ render: (h: any) => h('div', 'Đang nạp thiết kế chuẩn Canva...') });
  const urlParams = new URLSearchParams(window.location.search);
  const recipient = urlParams.get('recipient') || 'Nguyễn Văn An';
  const department = urlParams.get('department') || 'Phân xưởng sản xuất';
  const message = urlParams.get('message') || '';
  const tpl = getIldTemplateJson({ kind: kind as any, recipient, department, message });
  canvasEditor.loadJSON(JSON.stringify(tpl), () => {
    Spin.hide();
    canvasEditor.canvas?.discardActiveObject();
    setTimeout(() => {
      if (typeof canvasEditor.auto === 'function') {
        canvasEditor.auto();
      }
    }, 150);
    Message.success('Đã tải mẫu thiết kế thành công!');
  });
};

const onCompleteAndSend = async () => {
  if (!canvasEditor) return;
  Spin.show({ render: (h: any) => h('div', 'Đang kết xuất thiệp độ nét cao...') });
  try {
    const dataUrl = await canvasEditor.preview();
    const json = canvasEditor.getJson();

    // Gửi sự kiện cho trang chính (01_Modular_Prototype)
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          action: 'ILD_CARD_EXPORTED',
          dataUrl,
          json,
        },
        '*'
      );
      Message.success('Đã gửi thiệp thành công vào hệ thống!');
    } else {
      // Standalone mode: download ảnh PNG về máy
      canvasEditor.saveImg();
      Message.success('Đã xuất ảnh thiệp hoàn tất!');
    }
  } catch (err) {
    console.error(err);
    Message.error('Kết xuất ảnh thất bại, vui lòng thử lại.');
  } finally {
    Spin.hide();
  }
};

const onCloseEditor = () => {
  if (window.parent && window.parent !== window) {
    window.parent.postMessage({ action: 'ILD_CLOSE_EDITOR' }, '*');
  }
};
</script>

<style lang="less" scoped>
.top-header {
  height: 48px !important;
  max-height: 48px !important;
  min-height: 48px !important;
  line-height: normal !important;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: nowrap;
  gap: 8px;
  padding: 0 10px;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
  z-index: 50;
}

.left {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 6px;

  .canva-title-input {
    border: 1px solid transparent;
    background: transparent;
    font-size: 13px;
    font-weight: 700;
    color: #1e293b;
    padding: 4px 6px;
    border-radius: 4px;
    width: 125px;
    max-width: 135px;
    font-size: 12px;
    padding: 2px 5px;

    &:hover {
      background: #f8fafc;
      border-color: #cbd5e1;
    }

    &:focus {
      background: #ffffff;
      border-color: #1f385c;
      outline: none;
      box-shadow: 0 0 0 2px rgba(31, 56, 92, 0.1);
    }
  }

  .cloud-status {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 11px;
    font-weight: 600;
    color: #059669;
    background: #ecfdf5;
    padding: 2px 7px;
    border-radius: 12px;
    border: 1px solid #d1fae5;

    .pulse-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #10b981;
      display: inline-block;
      box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7);
      animation: pulseGreen 2s infinite;
    }
  }
}

.right {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 6px;
  margin-inline-start: auto;
}

.studio-layers-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  padding-inline: 10px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #fff;
  color: #334155;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    background: #f8fafc;
  }

  &[aria-expanded='true'] {
    background: #fff2e6;
    border-color: #bd8b64;
    color: #744219;
  }

  &:focus-visible {
    outline: 2px solid #8a4b14;
    outline-offset: 2px;
  }
}

.right :deep(.btn-top-preview),
.right :deep(.btn-top-clear),
.right :deep(.btn-top-download) {
  min-height: 36px;
  justify-content: center;
  font-size: 13px;
  padding-inline: 10px;
}

.right :deep(.ivu-btn > span) {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

/* Align editing history with the canvas, not the template sidebar. */
@media (min-width: 860px) {
  .top-header-embedded .left {
    margin-inline-start: var(--studio-workspace-start);
    transition: margin-inline-start 0.28s cubic-bezier(0.16, 1, 0.3, 1);
  }

  @media (prefers-reduced-motion: reduce) {
    .top-header-embedded .left {
      transition: none;
    }
  }
}

@media (min-width: 860px) and (max-width: 1000px) {
  .top-header-embedded {
    .studio-layers-button,
    .right :deep(.btn-top-preview),
    .right :deep(.btn-top-clear),
    .right :deep(.btn-top-download) {
      width: 40px;
      padding-inline: 0;
    }

    .studio-layers-button > span,
    .right :deep(.studio-tool-label),
    .right :deep(.studio-download-chevron) {
      display: none;
    }
  }
}

@media (max-width: 560px) {
  .top-header {
    padding-inline: 7px;
    gap: 6px;
  }
  .right {
    gap: 3px;
  }
  .studio-layers-button,
  .right :deep(.btn-top-preview),
  .right :deep(.btn-top-clear),
  .right :deep(.btn-top-download) {
    width: 44px;
    min-height: 44px;
    padding-inline: 0;
  }
  .studio-layers-button > span,
  .right :deep(.studio-tool-label),
  .right :deep(.studio-download-chevron) {
    display: none;
  }
  .top-header-embedded .left {
    margin-right: 2px;
  }
}

@keyframes pulseGreen {
  0% {
    box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7);
  }
  70% {
    box-shadow: 0 0 0 5px rgba(16, 185, 129, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(16, 185, 129, 0);
  }
}

.btn-top-menu {
  font-weight: 600 !important;
  color: #1e293b !important;
  font-size: 13px !important;
  padding: 5px 9px !important;
  border-radius: 6px !important;
  transition: all 0.15s cubic-bezier(0.16, 1, 0.3, 1) !important;

  &:hover {
    background: #f1f5f9 !important;
    color: #1f385c !important;
  }

  &:active {
    transform: scale(0.94);
  }
}

.shortcuts-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 6px 4px;

  .shortcut-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 12px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;

    .sc-key {
      font-family: var(--studio-font-mono);
      font-size: 12px;
      font-weight: 700;
      color: #1f385c;
      background: #ffffff;
      padding: 3px 8px;
      border-radius: 4px;
      border: 1px solid #cbd5e1;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
    }

    .sc-desc {
      font-size: 13px;
      font-weight: 500;
      color: #475569;
    }
  }
}
@media(max-width:768px){.top-header:not(.top-header-embedded){display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:48px 48px;height:96px !important;min-height:96px !important;max-height:96px !important;padding:0 8px;gap:0;overflow:visible;} .top-header:not(.top-header-embedded) .left,.top-header:not(.top-header-embedded) .right{width:100%;min-width:0;overflow:hidden;margin:0;gap:4px;} .top-header:not(.top-header-embedded) .left :deep(.brand-text),.top-header:not(.top-header-embedded) .left :deep(.brand-sub),.top-header:not(.top-header-embedded) .left :deep(.ivu-divider){display:none;} .top-header:not(.top-header-embedded) .right{border-top:1px solid #e2e8f0;} .top-header:not(.top-header-embedded) .studio-layers-button{margin-right:auto;width:auto;padding:0 10px;} .top-header:not(.top-header-embedded) .studio-layers-button > span{display:inline;} }
</style>
