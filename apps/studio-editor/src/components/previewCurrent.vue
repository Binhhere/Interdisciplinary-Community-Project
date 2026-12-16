<!--
 * @Author: bigFace2019 599069310@qq.com
 * @Date: 2023-04-09 11:19:07
 * @LastEditors: 秦少卫
 * @LastEditTime: 2023-07-05 00:58:02
 * @FilePath: \vue-fabric-editor\src\components\preview.vue
 * @Description: 预览组件
-->
<template>
  <Button class="btn-top-preview" @click="preview">
    <Icon type="md-eye" size="14" />
    <span>{{ $t('preview') }}</span>
  </Button>
</template>

<script lang="ts" setup>
import { ImagePreview } from 'view-ui-plus';

const canvasEditor: any = inject('canvasEditor');
const preview = () => {
  canvasEditor.preview().then((dataUrl: string) => {
    ImagePreview.show({
      previewList: [dataUrl],
    });
  });
};
</script>

<style scoped lang="less">
.btn-top-preview {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-weight: 600;
  font-size: 12px;
  padding: 5px 12px;
  border-radius: 6px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #1f385c;
  cursor: pointer;
  transition: all 0.15s ease;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);

  &:hover {
    background: #f1f5f9;
    border-color: #1f385c;
    color: #1f385c;
    transform: translateY(-1px);
  }

  &:active {
    transform: scale(0.97);
  }
}
</style>
