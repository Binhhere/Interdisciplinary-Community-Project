<template>
  <div class="save-box">
    <Button class="btn-top-clear" title="Tạo mới / Xóa trắng bảng vẽ" @click="beforeClear">
      <Icon type="md-refresh" size="14" />
      <span>Xóa trắng</span>
    </Button>
    <Dropdown @on-click="saveWith">
      <Button type="primary" class="btn-top-download">
        <Icon type="md-download" size="14" />
        <span>{{ $t('save.down') }}</span>
        <Icon type="ios-arrow-down" size="12" />
      </Button>
      <template #list>
        <DropdownMenu>
          <DropdownItem name="saveImg">
            <Icon type="md-image" />
            {{ $t('save.save_as_picture') }}
          </DropdownItem>
          <DropdownItem name="saveSvg">
            <Icon type="md-code-working" />
            {{ $t('save.save_as_svg') }}
          </DropdownItem>
          <DropdownItem name="clipboard" divided>
            <Icon type="md-copy" />
            {{ $t('save.copy_to_clipboard') }}
          </DropdownItem>
          <DropdownItem name="saveJson" divided>
            <Icon type="md-document" />
            {{ $t('save.save_as_json') }}
          </DropdownItem>
        </DropdownMenu>
      </template>
    </Dropdown>
  </div>
</template>

<script setup name="save-bar">
import { Modal, Message } from 'view-ui-plus';
import useSelect from '@/hooks/select';
import { debounce } from 'lodash-es';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const { canvasEditor } = useSelect();

const cbMap = {
  async clipboard() {
    try {
      await canvasEditor.clipboardBase64();
      Message.success('Đã sao chép ảnh vào bộ nhớ tạm');
    } catch (error) {
      Message.error('Sao chép thất bại');
    }
  },
  saveJson() {
    canvasEditor.saveJson();
  },
  saveSvg() {
    canvasEditor.saveSvg();
  },
  saveImg() {
    canvasEditor.saveImg();
  },
};

const saveWith = debounce(function (type) {
  cbMap[type] && typeof cbMap[type] === 'function' && cbMap[type]();
}, 300);

const clear = () => {
  canvasEditor.clear();
  canvasEditor.canvas.clearHistory(false);
  canvasEditor.historyUpdate();
};

const beforeClear = () => {
  Modal.confirm({
    title: t('tip'),
    content: `<p>${t('clearTip')}</p>`,
    okText: t('ok'),
    cancelText: t('cancel'),
    onOk: () => clear(),
  });
};
</script>

<style scoped lang="less">
.save-box {
  display: flex;
  align-items: center;
  gap: 8px;
}

.btn-top-clear {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-weight: 600;
  font-size: 12px;
  padding: 5px 12px;
  border-radius: 6px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #475569;
  cursor: pointer;
  transition: all 0.15s ease;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);

  &:hover {
    background: #fee2e2;
    border-color: #f87171;
    color: #dc2626;
    transform: translateY(-1px);
  }

  &:active {
    transform: scale(0.97);
  }
}

.btn-top-download {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-weight: 700;
  font-size: 12px;
  padding: 5px 14px;
  border-radius: 6px;
  background: #18181B !important;
  border-color: #8a4b14 !important;
  color: #ffffff !important;
  box-shadow: 0 2px 6px rgba(31, 56, 92, 0.25);
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: #162942 !important;
    transform: translateY(-1px);
    box-shadow: 0 4px 10px rgba(31, 56, 92, 0.35);
  }

  &:active {
    transform: scale(0.97);
  }
}
</style>
