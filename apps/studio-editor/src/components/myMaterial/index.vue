<template>
  <div class="my-material-panel">
    <div class="upload-action-card">
      <Button
        type="primary"
        long
        icon="md-cloud-upload"
        size="large"
        class="btn-upload-local"
        @click="triggerUpload"
      >
        Tải ảnh từ máy tính lên
      </Button>
      <input
        type="file"
        ref="fileInputRef"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        style="display: none"
        @change="handleFileUpload"
      />
      <p class="upload-help-text">Hỗ trợ PNG trong suốt, JPG, SVG và ảnh chụp kỷ niệm.</p>
    </div>

    <Divider plain orientation="left"><h4>Ảnh của bạn</h4></Divider>

    <!-- Uploaded List -->
    <div class="uploaded-grid" v-if="localImages.length">
      <div
        v-for="(img, idx) in localImages"
        :key="idx"
        class="uploaded-card"
        @click="addImageToCanvas(img)"
      >
        <img :src="img" alt="Tài nguyên" class="thumb-img" />
        <div class="card-overlay">
          <span>Chèn vào thiệp</span>
        </div>
        <button type="button" class="btn-delete" title="Xóa ảnh này" @click.stop="removeImage(idx)">
          <Icon type="md-trash" size="14" />
        </button>
      </div>
    </div>

    <!-- Empty State -->
    <div class="empty-box" v-else>
      <Icon type="ios-cloud-upload-outline" size="52" color="#94A3B8" />
      <p class="empty-title">Chưa có ảnh nào được tải lên</p>
      <p class="empty-desc">
        Bạn có thể tải lên logo phân xưởng, ảnh đồng đội hoặc hình chụp kỷ niệm để trang trí thiệp.
      </p>
    </div>
  </div>
</template>

<script setup name="MyMaterial">
import { ref, onMounted } from 'vue';
import { fabric } from 'fabric';
import useSelect from '@/hooks/select';
import { Message } from 'view-ui-plus';

const { canvasEditor } = useSelect();
const fileInputRef = ref(null);
const localImages = ref([]);

const STORAGE_KEY = 'ild_user_uploaded_materials';

onMounted(() => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      localImages.value = JSON.parse(saved);
    }
  } catch (e) {
    console.error(e);
  }
});

const saveToStorage = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(localImages.value));
  } catch (e) {
    console.warn('Storage limit reached', e);
  }
};

const triggerUpload = () => {
  if (fileInputRef.value) {
    fileInputRef.value.click();
  }
};

const handleFileUpload = (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    const dataUrl = event.target.result;
    localImages.value.unshift(dataUrl);
    saveToStorage();
    addImageToCanvas(dataUrl);
    Message.success('Đã tải ảnh lên và chèn vào thiệp!');
  };
  reader.readAsDataURL(file);
  e.target.value = '';
};

const addImageToCanvas = (dataUrl) => {
  if (!canvasEditor) return;
  const imgEl = new Image();
  imgEl.src = dataUrl;
  imgEl.onload = () => {
    const fabricImage = new fabric.Image(imgEl, {
      left: 100,
      top: 100,
      scaleX: Math.min(200 / imgEl.width, 1),
      scaleY: Math.min(200 / imgEl.width, 1),
    });
    canvasEditor.canvas.add(fabricImage);
    canvasEditor.canvas.setActiveObject(fabricImage);
    canvasEditor.canvas.renderAll();
  };
};

const removeImage = (idx) => {
  localImages.value.splice(idx, 1);
  saveToStorage();
  Message.info('Đã xóa ảnh khỏi danh sách tải lên.');
};
</script>

<style scoped lang="less">
.my-material-panel {
  padding: 14px 12px;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow-y: auto;
}

.upload-action-card {
  background: #f8fafc;
  border: 1.5px dashed #cbd5e1;
  border-radius: 10px;
  padding: 16px 12px;
  text-align: center;
  margin-bottom: 12px;
  transition: all 0.2s ease;

  &:hover {
    border-color: #1f385c;
    background: #f1f5f9;
  }
}

.btn-upload-local {
  background: #1f385c !important;
  border-color: #1f385c !important;
  color: #ffd700 !important;
  font-weight: 700 !important;
  font-size: 13px !important;
  border-radius: 8px !important;
  height: 42px !important;
  box-shadow: 0 4px 12px rgba(31, 56, 92, 0.15);
}

.upload-help-text {
  font-size: 11px;
  color: #64748b;
  margin: 8px 0 0 0;
}

.uploaded-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.uploaded-card {
  position: relative;
  aspect-ratio: 1 / 1;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.04);
  transition: all 0.2s ease;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.1);
    border-color: #cbd5e1;

    .card-overlay {
      opacity: 1;
    }
    .btn-delete {
      opacity: 1;
    }
  }
}

.thumb-img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  padding: 6px;
}

.card-overlay {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.2s ease;

  span {
    color: #ffffff;
    font-size: 11px;
    font-weight: 700;
    background: rgba(255, 255, 255, 0.2);
    padding: 3px 8px;
    border-radius: 12px;
    backdrop-filter: blur(2px);
  }
}

.btn-delete {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: rgba(239, 68, 68, 0.9);
  color: #ffffff;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.2s ease;
  z-index: 2;

  &:hover {
    background: #dc2626;
  }
}

.empty-box {
  padding: 36px 16px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.empty-title {
  font-size: 13px;
  font-weight: 700;
  color: #334155;
  margin: 10px 0 4px 0;
}

.empty-desc {
  font-size: 11px;
  color: #64748b;
  margin: 0;
  line-height: 1.4;
}
</style>
