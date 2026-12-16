<template>
  <Header class="top-header">
    <div class="left">
      <logo></logo>
      <Divider type="vertical" />

      <!-- Canva Standard File Menu -->
      <Dropdown @on-click="onSelectFileMenu">
        <Button type="text" size="small" class="btn-top-menu">
          <Icon type="md-folder" size="15" color="#1F385C" />
          <span style="margin: 0 4px">Tệp</span>
          <Icon type="ios-arrow-down" size="12"></Icon>
        </Button>
        <template #list>
          <DropdownMenu>
            <DropdownItem name="new_blank">
              <Icon type="md-document" />
              Tạo mới (Xóa trắng)
            </DropdownItem>
            <DropdownItem name="fit_canvas">
              <Icon type="md-expand" />
              Khớp toàn bộ khung vẽ
            </DropdownItem>
            <DropdownItem name="toggle_ruler" divided>
              <Icon type="md-grid" />
              Bật/Tắt thước & lưới gióng
            </DropdownItem>
            <DropdownItem name="download_png" divided>
              <Icon type="md-image" />
              Tải xuống ảnh PNG (Chất lượng cao)
            </DropdownItem>
            <DropdownItem name="download_svg">
              <Icon type="md-code-working" />
              Tải xuống tệp SVG (Vector)
            </DropdownItem>
            <DropdownItem name="copy_clipboard">
              <Icon type="md-copy" />
              Sao chép ảnh vào bộ nhớ tạm
            </DropdownItem>
            <DropdownItem name="shortcuts" divided>
              <Icon type="md-help-circle" />
              Bảng phím tắt (Ctrl+/)
            </DropdownItem>
          </DropdownMenu>
        </template>
      </Dropdown>

      <!-- Mẫu Thiệp iLD Dropdown -->
      <Dropdown @on-click="onSelectIldTemplate">
        <Button type="text" size="small" class="btn-top-menu">
          <Icon type="md-color-wand" size="15" color="#D4AF37" />
          <span style="margin: 0 4px">Mẫu Thiệp</span>
          <Icon type="ios-arrow-down" size="12"></Icon>
        </Button>
        <template #list>
          <DropdownMenu>
            <DropdownItem name="TY_3_1">
              <Icon type="ios-cafe" color="#8C5824" />
              Tri Ân Mộc Cà Phê (Beige)
            </DropdownItem>
            <DropdownItem name="TY_2">
              <Icon type="md-ribbon" color="#7F1D1D" />
              Tri Ân Cổ Điển Rượu Vang
            </DropdownItem>
            <DropdownItem name="TY_3_2">
              <Icon type="ios-cafe" color="#B45309" />
              Tri Ân Espresso Caramel
            </DropdownItem>
            <DropdownItem name="TY_1">
              <Icon type="md-card" color="#18181B" />
              Tri Ân Tối Giản Trắng Đen
            </DropdownItem>
            <DropdownItem name="HP_3_1" divided>
              <Icon type="md-cake" color="#8C5824" />
              Sinh Nhật Mộc Ấm Áp
            </DropdownItem>
            <DropdownItem name="HP_3_2">
              <Icon type="md-heart" color="#D97706" />
              Sinh Nhật Caramel Hổ Phách
            </DropdownItem>
            <DropdownItem name="HP_1">
              <Icon type="md-card" color="#18181B" />
              Sinh Nhật Tối Giản Trắng Đen
            </DropdownItem>
          </DropdownMenu>
        </template>
      </Dropdown>

      <Divider type="vertical" />
      <history></history>

      <!-- Canva Editable Document Title -->
      <input
        v-model="projectTitle"
        class="canva-title-input"
        placeholder="Đặt tên thiết kế..."
        title="Nhấp để đổi tên thiết kế"
      />

      <!-- Cloud status next to Title -->
      <span class="cloud-status" title="Tự động lưu vào hệ thống">
        <span class="pulse-dot"></span>
        <Icon type="ios-cloud-done" size="14" color="#10B981" />
        <span class="status-text">Đã lưu</span>
      </span>
    </div>

    <div class="right">
      <!-- Xem trước -->
      <previewCurrent />

      <!-- Xóa trắng & Tải xuống -->
      <save></save>
    </div>

    <!-- Modal Phím tắt Canva -->
    <Modal
      v-model="showShortcutsModal"
      title="⌨️ Bảng Phím Tắt Nhanh (Chuẩn Canva)"
      footer-hide
      width="480"
    >
      <div class="shortcuts-grid">
        <div class="shortcut-row">
          <span class="sc-key">Ctrl + Z</span>
          <span class="sc-desc">Hoàn tác (Undo)</span>
        </div>
        <div class="shortcut-row">
          <span class="sc-key">Ctrl + Y / Ctrl+Shift+Z</span>
          <span class="sc-desc">Làm lại (Redo)</span>
        </div>
        <div class="shortcut-row">
          <span class="sc-key">Ctrl + D</span>
          <span class="sc-desc">Nhân bản phần tử (Duplicate)</span>
        </div>
        <div class="shortcut-row">
          <span class="sc-key">Delete / Backspace</span>
          <span class="sc-desc">Xóa phần tử đang chọn</span>
        </div>
        <div class="shortcut-row">
          <span class="sc-key">Phím mũi tên (↑ ↓ ← →)</span>
          <span class="sc-desc">Dịch chuyển chính xác 1px</span>
        </div>
        <div class="shortcut-row">
          <span class="sc-key">Shift + Phím mũi tên</span>
          <span class="sc-desc">Dịch chuyển nhanh 10px</span>
        </div>
        <div class="shortcut-row">
          <span class="sc-key">Ctrl + G</span>
          <span class="sc-desc">Gộp nhóm các phần tử (Group)</span>
        </div>
        <div class="shortcut-row">
          <span class="sc-key">Ctrl + Shift + G</span>
          <span class="sc-desc">Rã nhóm phần tử (Ungroup)</span>
        </div>
        <div class="shortcut-row">
          <span class="sc-key">Lăn chuột</span>
          <span class="sc-desc">Thu phóng bảng vẽ (Zoom In/Out)</span>
        </div>
        <div class="shortcut-row">
          <span class="sc-key">Chuột phải</span>
          <span class="sc-desc">Mở menu thao tác ngữ cảnh nhanh</span>
        </div>
      </div>
    </Modal>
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
  gap: 8px;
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
</style>
