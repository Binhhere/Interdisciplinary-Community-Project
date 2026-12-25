<script lang="ts" setup>
// 左侧组件
import importTmpl from '@/components/importTmpl.vue';
import fontStyle from '@/components/fontStyle.vue';
import myMaterial from '@/components/myMaterial/index.vue';
import tools from '@/components/tools.vue';
import material from '@/components/material.vue';
// 路由
import { useRoute } from 'vue-router';

const state = reactive({
  menuActive: 1,
  toolsBarShow: !window.matchMedia('(max-width: 768px)').matches,
});
// 左侧菜单渲染
const menuActive = ref('importTmpl');
const leftBarComponent = {
  importTmpl,
  tools,
  material,
  fontStyle,
  myMaterial,
};

// fix: 修复vue-i18n function "t" not reactive inside ref object
// https://github.com/intlify/vue-i18n/issues/1396#issuecomment-1716123143
const leftBar = reactive([
  {
    // Mẫu thiết kế
    key: 'importTmpl',
    name: 'Mẫu',
    icon: 'md-book',
  },
  {
    // Thành phần & hình khối
    key: 'tools',
    name: 'Thành phần',
    icon: 'md-images',
  },
  {
    // Chữ & Tiêu đề
    key: 'fontStyle',
    name: 'Văn bản',
    icon: 'md-create',
  },
  {
    // Huy hiệu & Họa tiết
    key: 'material',
    name: 'Sticker',
    icon: 'md-ribbon',
  },
  {
    // Tải lên ảnh từ máy tính
    key: 'myMaterial',
    name: 'Tải lên',
    icon: 'md-cloud-upload',
  },
]);
// 隐藏工具条
const hideToolsBar = () => {
  state.toolsBarShow = !state.toolsBarShow;
};
// 展示工具条 (Canva toggle behavior)
const showToolsBar = (val) => {
  if (menuActive.value === val && state.toolsBarShow) {
    state.toolsBarShow = false;
  } else {
    menuActive.value = val;
    state.toolsBarShow = true;
  }
};

const viewport = window.matchMedia('(max-width: 768px)');
const resizeDrawer = (event: MediaQueryListEvent) => { state.toolsBarShow = !event.matches; };
onBeforeUnmount(() => viewport.removeEventListener('change', resizeDrawer));
onMounted(() => {
  viewport.addEventListener('change', resizeDrawer);
  // 有ID时，打开作品面板
  const route = useRoute();
  if (route?.query?.id) {
    menuActive.value = 'myMaterial';
  }
});
</script>

<template>
  <div :class="`left-bar ${state.toolsBarShow && 'show-tools-bar'}`">
    <!-- 左侧菜单 -->
    <Menu :active-name="menuActive" accordion @on-select="showToolsBar" width="65px">
      <MenuItem v-for="item in leftBar" :key="item.key" :name="item.key" class="menu-item">
        <Icon :type="item.icon" size="24" />
        <div>{{ item.name }}</div>
      </MenuItem>
    </Menu>
    <!-- 左侧组件 -->
    <div class="content" v-show="state.toolsBarShow">
      <div class="left-panel">
        <KeepAlive>
          <component :is="leftBarComponent[menuActive]"></component>
        </KeepAlive>
      </div>
    </div>
    <!-- Nút thu gọn / mở rộng danh mục bên trái -->
    <button
      type="button"
      :class="['sidebar-toggle-btn left-toggle', state.toolsBarShow && 'is-open']"
      :aria-expanded="state.toolsBarShow"
      :title="state.toolsBarShow ? 'Thu gọn thanh công cụ' : 'Mở rộng thanh công cụ'"
      @click="hideToolsBar"
    >
      <Icon :type="state.toolsBarShow ? 'ios-arrow-back' : 'ios-arrow-forward'" size="13" />
    </button>
  </div>
</template>

<style lang="less" scoped>
// 左侧容器
.left-bar {
  width: var(--studio-tool-rail-width);
  height: 100%;
  background: #fff;
  display: flex;
  position: relative;
  transition: width 0.28s cubic-bezier(0.16, 1, 0.3, 1);
  box-shadow: 1px 0 4px rgba(0, 0, 0, 0.04);
  z-index: 20;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }

  &.show-tools-bar {
    width: var(--studio-tools-open-width);
  }
}
.ivu-menu-vertical .menu-item {
  text-align: center;
  padding: 10px 2px;
  box-sizing: border-box;
  font-size: 12px;
  border-radius: 8px;
  margin: 3px 6px;
  cursor: pointer;
  transition: all 0.15s cubic-bezier(0.16, 1, 0.3, 1);

  & > i {
    margin: 0;
  }

  &:hover {
    background: #f1f5f9;
    color: #8a4b14;
    transform: translateY(-1px);
  }

  &:active {
    transform: scale(0.92);
  }
}
.ivu-menu-light.ivu-menu-vertical .ivu-menu-item-active:not(.ivu-menu-submenu) {
  background: #f5ebdd !important;
  color: #8a4b14 !important;
  font-weight: 700;
  border-radius: 8px;
}

.content {
  flex: 1;
  width: 220px;
  padding: 0 10px;
  height: 100%;
  overflow-y: auto;
  animation: drawerFadeIn 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes drawerFadeIn {
  from {
    opacity: 0;
    transform: translateX(-10px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

// Nút thu gọn / mở rộng sidebar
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
  z-index: 35;
  transition: all 0.18s cubic-bezier(0.16, 1, 0.3, 1);

  &.left-toggle {
    right: -13px;
  }

  &:hover {
    background: #f8fafc;
    border-color: #8a4b14;
    color: #8a4b14;
    transform: translateY(-50%) scale(1.1);
    box-shadow: 0 3px 10px rgba(31, 56, 92, 0.2);
  }

  &:active {
    transform: translateY(-50%) scale(0.94);
  }
}
@media(max-width:768px){.left-bar,.left-bar.show-tools-bar{width:var(--studio-tool-rail-width); flex:none;} .left-bar .content{position:absolute;left:100%;top:0;width:min(290px,calc(100vw - 95px));height:100%;background:#fff;box-shadow:8px 0 18px #192b3a22;} .left-toggle{width:44px;height:44px;right:-22px !important;} .left-toggle.is-open{right:calc(-1 * min(290px,calc(100vw - 95px)) - 18px) !important;} }
</style>
