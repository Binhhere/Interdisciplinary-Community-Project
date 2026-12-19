<!--
 * @Author: 秦少卫
 * @Date: 2022-09-03 19:16:55
 * @LastEditors: 秦少卫
 * @LastEditTime: 2024-02-06 17:00:13
 * @Description: 回退重做
-->

<template>
  <div class="studio-history-group" role="group" aria-label="Lịch sử chỉnh sửa">
    <!-- 后退 -->
    <Tooltip transfer :content="$t('history.revocation') + ` (${canUndo})`">
      <Button
        @click="undo"
        type="text"
        :aria-label="$t('history.revocation')"
        aria-keyshortcuts="Control+Z Meta+Z"
        :disabled="!canUndo"
      >
        <Icon type="ios-undo" size="20" />
      </Button>
    </Tooltip>

    <!-- 重做 -->
    <Tooltip transfer :content="$t('history.redo') + ` (${canRedo})`">
      <Button @click="redo" type="text" :aria-label="$t('history.redo')" :disabled="!canRedo">
        <Icon type="ios-redo" size="20" />
      </Button>
    </Tooltip>
    <!-- <span class="time" v-if="history.length">
      {{ useDateFormat(history[0].timestamp, 'HH:mm:ss').value }}
    </span> -->
  </div>
</template>

<script setup lang="ts">
import useSelect from '@/hooks/select';
const { canvasEditor } = useSelect() as { canvasEditor: any };
const canUndo = ref(0);
const canRedo = ref(0);
// 后退
const undo = () => {
  canvasEditor.undo();
};
// 重做
const redo = () => {
  canvasEditor.redo();
};

onMounted(() => {
  canvasEditor.on('historyUpdate', (canUndoParam: number, canRedoParam: number) => {
    canUndo.value = canUndoParam;
    canRedo.value = canRedoParam;
  });
});
</script>

<style scoped lang="less">
.studio-history-group {
  display: inline-flex;
  flex-shrink: 0;
  align-items: stretch;
  border: 1px solid #e2e8f0;
  border-radius: 7px;
  background: #f8fafc;

  > :deep(.ivu-tooltip + .ivu-tooltip) {
    border-inline-start: 1px solid #e2e8f0;
  }
  :deep(.ivu-btn) {
    display: grid;
    place-items: center;
    width: 36px;
    height: 34px;
    padding: 0;
    line-height: 1;
    border: 0;
    border-radius: 6px;
    color: #334155;
  }
  :deep(.ivu-btn:disabled) {
    background: transparent;
    color: #6b7280;
    opacity: 0.66;
  }
  :deep(.ivu-btn:focus-visible) {
    outline: 2px solid #8a4b14;
    outline-offset: -2px;
  }
}

@media (max-width: 560px) {
  .studio-history-group :deep(.ivu-btn) {
    width: 44px;
    height: 44px;
  }
}

span.active {
  svg.icon {
    fill: #8a4b14;
  }
}

.time {
  color: #c1c1c1;
}
</style>

<script lang="ts">
export default {
  name: 'ToolBar',
};
</script>
