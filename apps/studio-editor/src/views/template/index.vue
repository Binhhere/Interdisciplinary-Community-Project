<!--
 * @Author: 秦少卫
 * @Date: 2024-05-17 15:30:21
 * @LastEditors: 秦少卫
 * @LastEditTime: 2024-10-13 17:21:09
 * @Description: file content
-->
<template>
  <div class="home template-library">
    <Layout>
      <!-- 头部区域 -->
      <Header :style="{ position: 'fixed', width: '100%', zIndex: 99 }">
        <div class="left">
          <logo></logo>
          <!-- 导入 -->
          <Divider type="vertical" />
          <span class="section-name">Thư viện mẫu</span>
        </div>

        <div class="right">
          <Button type="primary" to="/" size="default" target="_blank">Thiết kế mới</Button>
          <Divider type="vertical" />
          <a href="https://pro.kuaitu.cc/" target="_blank">
            <img width="15" :src="proIcon" alt="vue-fbric-editor" />
          </a>
          <!-- 预览 -->
          <login></login>
          <lang></lang>
        </div>
      </Header>

      <!-- banner -->
      <Content class="gallery-content">
        <banner></banner>
        <h1>Thư viện mẫu</h1>
        <div class="search-box">
          <Input
            size="large"
            class="search-input"
            clearable
            search
            v-model="filters.name.$containsi"
            enter-button
            placeholder="Tìm kiếm mẫu..."
            @on-search="search"
          />
          <TagSelect v-if="typeList.length" v-model="filters.templ_type.$in" @on-change="search">
            <TagSelectOption :name="item.id" :key="item.id" v-for="item in typeList">
              {{ item.name }}
            </TagSelectOption>
          </TagSelect>
        </div>

        <!-- grid布局 -->
        <div
          class="img-box grid"
          id="imgBox"
          v-show="templList.length"
        >
          <div class="img-item grid-item" v-for="info in templList" :key="info.id">
            <Tooltip :content="info.name" placement="top">
              <button type="button" class="gallery-tile" @click="toInfo(info)"><img :src="info.src" :alt="info.name" /></button>
            </Tooltip>
          </div>
        </div>
        <div v-if="!loading && !templList.length" class="gallery-empty" role="status">
          <Icon type="ios-images-outline" size="32" aria-hidden="true" />
          <h2>{{ filters.name.$containsi || filters.templ_type.$in.length ? 'Không tìm thấy mẫu' : 'Chưa có mẫu trực tuyến' }}</h2>
          <button v-if="filters.name.$containsi || filters.templ_type.$in.length" type="button" @click="clearFilters">Xóa bộ lọc</button>
          <a v-else :href="router.resolve('/').href">Mở trình thiết kế</a>
        </div>
        <Page v-if="total > pageSize || page > 1"
          class="page"
          :total="total"
          v-model="page"
          @on-change="getTmplListHandel"
          @on-page-size-change="(val) => (pageSize = val)"
          :page-size="pageSize"
          show-sizer
        />
      </Content>
      <Footer class="layout-footer-center">
        {{ year }} &copy; Công ty TNHH Cà phê iLD Việt Nam
      </Footer>
    </Layout>
  </div>
</template>

<script name="Home" setup>
import { toRaw } from 'vue';
import { Spin } from 'view-ui-plus';
import qs from 'qs';
import proIcon from '@/assets/icon/proIcon.png';

import { useRouter } from 'vue-router';
const router = useRouter();
// 路由
import banner from './components/banner.vue';
// 顶部组件
import logo from '@/components/logo.vue';
import lang from '@/components/lang.vue';
import login from '@/components/login';

import { getMaterialPreviewUrl } from '@/hooks/usePageList';
import { getTmplTypes, getTmplList } from '@/api/material';

// 分类列表
const typeList = ref([]);
// 备案年份
const year = ref(new Date().getFullYear());
const getTypeListHandel = async () => {
  const res = await getTmplTypes();
  typeList.value = res.data.data.map((item) => {
    return {
      id: item.id,
      name: item.attributes.name,
    };
  });
};
getTypeListHandel();

// 模板列表
const templList = ref([]);
const total = ref(0);
const loading = ref(true);
const page = ref(1);
const pageSize = ref(20);

const filters = reactive({
  name: {
    $containsi: '',
  },
  templ_type: {
    $in: [],
  },
});

const getTmplListHandel = async () => {
  const params = {
    populate: {
      img: '*',
    },
    filters: toRaw(filters),
    fields: ['name'],
    pagination: {
      page: page.value,
      pageSize: pageSize.value,
    },
  };
  loading.value = true;
  Spin.show();
  try {
    const res = await getTmplList(qs.stringify(params));
    templList.value = [];
    await nextTick();
    total.value = res.data.meta.pagination.total;
    templList.value = res.data.data.map((item) => ({
      id: item.id,
      name: item.attributes.name,
      src: getMaterialPreviewUrl(item.attributes.img),
    }));
  } catch (error) {
    console.log(error);
  }
  loading.value = false;
  Spin.hide();
};

const search = () => {
  page.value = 1;
  getTmplListHandel();
};
getTmplListHandel();

const clearFilters = () => {
  filters.name.$containsi = '';
  filters.templ_type.$in = [];
  search();
};

const toInfo = (info) => {
  const href = router.resolve({
    path: '/',
    query: {
      tempId: info.id,
    },
  });
  console.log(href, 1111);
  // 点击事件
  window.open(href.href, '_blank');
};
</script>
<style lang="less" scoped>
// header
:deep(.ivu-layout-header) {
  --height: 45px;
  padding: 0 0px;
  border-bottom: 1px solid #eef2f8;
  background: #fff;
  height: var(--height);
  line-height: var(--height);
  display: flex;
  justify-content: space-between;

  .left,
  .right {
    display: flex;
    align-items: center;
    img {
      display: block;
      margin-right: 10px;
    }
  }
}

// footer
.layout-footer-center {
  text-align: center;
}

// 搜索弹框
.search-box {
  width: 1200px;
  margin: 20px auto;
  border-radius: 10px;
  background: #ffffffed;
  padding: 20px;
  border: 2px solid #fff;

  :deep(.ivu-tag-select) {
    line-height: 32px;
    max-height: none;
    margin-left: 0;
    margin-top: 20px;
    .ivu-tag {
      font-size: 20px;
      line-height: 32px;
      height: 32px;
    }
  }
}

// 流布局
.img-box {
  width: 1200px;
  margin: 0 auto;
  .grid-item {
    width: 232px;
    cursor: pointer;
    margin-bottom: 5px;

    img {
      width: 100%;
      border-radius: 10px;
      &:hover {
        transform: scale(1.02);
      }
    }
  }
}

// 分页
.page {
  margin: 20px auto;
  text-align: center;
}
.template-library { min-height:100vh;color:#1d2935;background:#f4f6f7; } .template-library :deep(.ivu-layout){min-height:100vh;background:transparent;} .template-library :deep(.ivu-layout-header){height:56px;line-height:normal;padding:0 clamp(12px,3vw,40px);gap:10px;align-items:center;} .right,.left{min-width:0;gap:8px;} .section-name{white-space:nowrap;font-weight:600;} .gallery-content{flex:1;width:min(calc(100% - 32px),1080px);margin:84px auto 40px;min-width:0;} .gallery-content h1{font-size:clamp(24px,3vw,34px);line-height:1.15;letter-spacing:-.035em;margin:0 0 20px;color:#20262a;} .search-box{width:100%;margin:0 auto 12px;padding:16px;border:1px solid #dbe1e5;border-radius:12px;box-shadow:none;} .search-input{width:100%;max-width:560px;} .img-box{width:100%;display:grid;gap:10px;grid-template-columns:repeat(4,minmax(0,1fr));align-items:start;} .img-box .grid-item{width:100%;} .gallery-tile{background:none;border:0;padding:0;width:100%;cursor:pointer;} .gallery-empty{padding:clamp(30px,6vw,76px) 18px;display:grid;justify-items:center;align-content:center;gap:12px;text-align:center;background:#fff;border:1px solid #dde2e7;border-radius:12px;} .gallery-empty i{color:#677988;} .gallery-empty h2{font-size:18px;line-height:1.4;color:#263540;} .gallery-empty a,.gallery-empty button{display:inline-flex;align-items:center;color:#384855;border:1px solid #cbd4dc;padding:8px 12px;background:#fff;border-radius:6px;font:inherit;font-weight:600;cursor:pointer;} .layout-footer-center{margin-top:auto;padding:20px 12px;color:#596575;background:transparent;border-top:1px solid #dce2e7;} @media(max-width:768px){.template-library :deep(.ivu-layout-header){padding:0 10px;height:auto;min-height:60px;flex-wrap:wrap;gap:0;} .section-name,.left :deep(.ivu-divider),.left :deep(.brand-sub){display:none;} .right{gap:4px;} .right :deep(.ivu-btn-primary){min-height:44px;} .gallery-content{width:calc(100% - 28px);margin-top:88px;} .search-box{padding:12px;} .gallery-content :deep(.ivu-input),.gallery-content :deep(.ivu-input-search){min-height:44px;} .img-box{grid-template-columns:repeat(2,minmax(0,1fr));} .gallery-empty a,.gallery-empty button{min-height:44px;}} @media(max-width:460px){.left :deep(.brand-text),.right :deep(.ivu-divider){display:none;}} @media(prefers-reduced-motion:reduce){.img-box .grid-item img:hover{transform:none;}}
</style>
