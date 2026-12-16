<template>
  <div class="mask-wrap">
    <div>Mặt nạ khung vẽ</div>

    <iSwitch v-model="openMask" size="large" @on-change="onMaskChange">
      <template #open>
        <span>Bật</span>
      </template>
      <template #close>
        <span>Tắt</span>
      </template>
    </iSwitch>
  </div>
</template>

<script lang="ts" setup>
import useSelect from '@/hooks/select';

const { canvasEditor }: any = useSelect();

const openMask = ref(false);
const onMaskChange = () => {
  canvasEditor?.workspaceMaskToggle();
};

onMounted(() => {
  openMask.value = canvasEditor?.getworkspaceMaskStatus();
});
</script>

<style lang="less" scoped>
.mask-wrap {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
