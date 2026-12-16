<template>
  <div class="canva-ribbon" @click.stop>
    <!-- LEFT: Contextual Properties -->
    <div class="ribbon-left">
      <!-- 1. MULTIPLE SELECTION CONTROLS (Group / Ungroup) -->
      <template v-if="isMultiple">
        <button
          type="button"
          class="ribbon-text-btn active"
          title="Gộp nhóm các phần tử đã chọn (Ctrl+G)"
          @click="groupElements"
        >
          <Icon type="md-grid" size="14" />
          <span>Gộp nhóm</span>
        </button>
        <div class="ribbon-sep"></div>
        <button
          type="button"
          class="ribbon-text-btn"
          title="Căn chính giữa bảng vẽ"
          @click="centerElement"
        >
          <Icon type="md-locate" size="14" />
          <span>Căn giữa</span>
        </button>
      </template>

      <!-- 2. GROUP SELECTED (Ungroup) -->
      <template v-else-if="isGroup">
        <button
          type="button"
          class="ribbon-text-btn"
          title="Rã nhóm phần tử (Ctrl+Shift+G)"
          @click="ungroupElements"
        >
          <Icon type="md-git-compare" size="14" />
          <span>Rã nhóm</span>
        </button>
        <div class="ribbon-sep"></div>
        <button
          type="button"
          class="ribbon-text-btn"
          title="Căn chính giữa bảng vẽ"
          @click="centerElement"
        >
          <Icon type="md-locate" size="14" />
          <span>Căn giữa</span>
        </button>
      </template>

      <!-- 3. TEXT CONTROLS -->
      <template v-else-if="isText">
        <!-- Font Family Selector -->
        <div class="ribbon-item">
          <select
            v-model="activeFontFamily"
            class="canva-font-select"
            title="Phông chữ (Font Family)"
            @change="onFontFamilyChange"
          >
            <option value="Plus Jakarta Sans">Plus Jakarta Sans (Hiện đại)</option>
            <option value="Inter">Inter (Chuẩn mực)</option>
            <option value="Playfair Display">Playfair Display (Trang trọng)</option>
            <option value="Lora">Lora (Cổ điển ấm áp)</option>
            <option value="Dancing Script">Dancing Script (Viết tay)</option>
          </select>
        </div>

        <div class="ribbon-sep"></div>

        <!-- Font Size Stepper -->
        <div class="ribbon-item font-size-stepper">
          <button
            type="button"
            class="ribbon-icon-btn"
            title="Giảm cỡ chữ"
            @click="changeFontSize(-2)"
          >
            <Icon type="md-remove" size="14" />
          </button>
          <input
            type="number"
            v-model.number="currentFontSize"
            class="font-size-input"
            title="Cỡ chữ"
            @change="onFontSizeInput"
          />
          <button
            type="button"
            class="ribbon-icon-btn"
            title="Tăng cỡ chữ"
            @click="changeFontSize(2)"
          >
            <Icon type="md-add" size="14" />
          </button>
        </div>

        <div class="ribbon-sep"></div>

        <!-- Text Color with Canva Brand Palette Popover -->
        <div class="ribbon-item popover-anchor">
          <div
            class="text-color-btn"
            title="Màu chữ (Bảng màu thương hiệu)"
            @click="toggleColorPicker('text')"
          >
            <span class="a-symbol">A</span>
            <span class="a-color-bar" :style="{ background: activeTextColor }"></span>
          </div>

          <!-- Color Popover -->
          <div v-if="activePopover === 'text-color'" class="canva-popover color-popover">
            <div class="popover-title">Màu thương hiệu iLD</div>
            <div class="brand-swatches-grid">
              <span
                v-for="c in brandColors"
                :key="c.hex"
                class="brand-swatch"
                :style="{ background: c.hex }"
                :title="c.name"
                @click="applyColor(c.hex, 'text')"
              ></span>
            </div>
            <div class="custom-color-row">
              <span class="custom-label">Màu tùy chỉnh:</span>
              <input
                type="color"
                :value="activeTextColor"
                class="mini-native-picker"
                @input="onTextColorInput"
              />
              <span class="hex-text">{{ activeTextColor }}</span>
            </div>
          </div>
        </div>

        <div class="ribbon-sep"></div>

        <!-- Formatting: Bold, Italic, Underline -->
        <div class="ribbon-item btn-group">
          <button
            type="button"
            :class="['ribbon-icon-btn', isBold && 'active']"
            title="In đậm (Bold - Ctrl+B)"
            @click="toggleBold"
          >
            <span style="font-weight: 800; font-size: 13px">B</span>
          </button>
          <button
            type="button"
            :class="['ribbon-icon-btn', isItalic && 'active']"
            title="In nghiêng (Italic - Ctrl+I)"
            @click="toggleItalic"
          >
            <span style="font-style: italic; font-size: 13px; font-family: serif">I</span>
          </button>
          <button
            type="button"
            :class="['ribbon-icon-btn', isUnderline && 'active']"
            title="Gạch chân (Underline - Ctrl+U)"
            @click="toggleUnderline"
          >
            <span style="text-decoration: underline; font-size: 13px">U</span>
          </button>
        </div>

        <div class="ribbon-sep"></div>

        <!-- Alignment: Left, Center, Right -->
        <div class="ribbon-item btn-group">
          <button
            type="button"
            :class="['ribbon-icon-btn', textAlign === 'left' && 'active']"
            title="Căn lề trái"
            @click="setAlignment('left')"
          >
            <Icon type="md-reorder" size="14" />
          </button>
          <button
            type="button"
            :class="['ribbon-icon-btn', textAlign === 'center' && 'active']"
            title="Căn giữa"
            @click="setAlignment('center')"
          >
            <Icon type="md-menu" size="14" />
          </button>
          <button
            type="button"
            :class="['ribbon-icon-btn', textAlign === 'right' && 'active']"
            title="Căn lề phải"
            @click="setAlignment('right')"
          >
            <Icon type="ios-reorder" size="14" style="transform: scaleX(-1)" />
          </button>
        </div>

        <div class="ribbon-sep"></div>

        <!-- Spacing Popover (Giãn cách chữ & dòng) -->
        <div class="ribbon-item popover-anchor">
          <button
            type="button"
            :class="['ribbon-icon-btn', activePopover === 'spacing' && 'active']"
            title="Giãn cách chữ & khoảng cách dòng"
            @click="togglePopover('spacing')"
          >
            <Icon type="md-reorder" size="15" />
          </button>

          <!-- Spacing Popover Content -->
          <div v-if="activePopover === 'spacing'" class="canva-popover spacing-popover">
            <div class="popover-title">Giãn cách văn bản</div>
            <div class="popover-row">
              <span class="row-label">Khoảng cách chữ:</span>
              <input
                type="range"
                min="-50"
                max="250"
                step="5"
                v-model.number="currentCharSpacing"
                class="range-slider"
                @input="onCharSpacingChange"
              />
              <span class="row-val">{{ currentCharSpacing }}</span>
            </div>
            <div class="popover-row">
              <span class="row-label">Khoảng cách dòng:</span>
              <input
                type="range"
                min="0.8"
                max="2.5"
                step="0.05"
                v-model.number="currentLineHeight"
                class="range-slider"
                @input="onLineHeightChange"
              />
              <span class="row-val">{{ currentLineHeight }}</span>
            </div>
          </div>
        </div>

        <div class="ribbon-sep"></div>

        <!-- Effects Popover (Hiệu ứng chữ: Đổ bóng, Viền, Neon) -->
        <div class="ribbon-item popover-anchor">
          <button
            type="button"
            :class="['ribbon-text-btn', activePopover === 'effects' && 'active']"
            title="Hiệu ứng chữ nghệ thuật (Shadow, Glow, Stroke)"
            @click="togglePopover('effects')"
          >
            <Icon type="md-color-wand" size="14" />
            <span>Hiệu ứng</span>
          </button>

          <!-- Effects Popover Content -->
          <div v-if="activePopover === 'effects'" class="canva-popover effects-popover">
            <div class="popover-title">Kiểu hiệu ứng văn bản</div>
            <div class="effects-grid">
              <div class="effect-card" @click="applyTextEffect('none')">
                <span class="eff-preview">Aa</span>
                <span class="eff-name">Bình thường</span>
              </div>
              <div class="effect-card" @click="applyTextEffect('gold-shadow')">
                <span class="eff-preview eff-shadow">Aa</span>
                <span class="eff-name">Bóng Vàng VIP</span>
              </div>
              <div class="effect-card" @click="applyTextEffect('depth-3d')">
                <span class="eff-preview eff-3d">Aa</span>
                <span class="eff-name">Nổi 3D</span>
              </div>
              <div class="effect-card" @click="applyTextEffect('neon')">
                <span class="eff-preview eff-neon">Aa</span>
                <span class="eff-name">Neon Sáng</span>
              </div>
              <div class="effect-card" @click="applyTextEffect('stroke')">
                <span class="eff-preview eff-stroke">Aa</span>
                <span class="eff-name">Viền nét</span>
              </div>
            </div>
          </div>
        </div>
      </template>

      <!-- 4. IMAGE CONTROLS -->
      <template v-else-if="isImage">
        <!-- Edit Photo (Filters) Popover -->
        <div class="ribbon-item popover-anchor">
          <button
            type="button"
            :class="['ribbon-text-btn', activePopover === 'image-filters' && 'active']"
            title="Sửa ảnh & Áp dụng bộ lọc màu nghệ thuật (Canva Photo Filters)"
            @click="togglePopover('image-filters')"
          >
            <Icon type="md-color-wand" size="14" />
            <span>Sửa ảnh</span>
          </button>

          <!-- Filters Popover -->
          <div v-if="activePopover === 'image-filters'" class="canva-popover filters-popover">
            <div class="popover-title">Bộ lọc ảnh nghệ thuật</div>
            <div class="filters-grid">
              <div
                :class="['filter-card', currentImageFilter === 'none' && 'active']"
                @click="applyImageFilter('none')"
              >
                <span class="filter-thumb f-none">Gốc</span>
                <span class="filter-label">Mặc định</span>
              </div>
              <div
                :class="['filter-card', currentImageFilter === 'grayscale' && 'active']"
                @click="applyImageFilter('grayscale')"
              >
                <span class="filter-thumb f-gray">B&W</span>
                <span class="filter-label">Trắng đen</span>
              </div>
              <div
                :class="['filter-card', currentImageFilter === 'vintage' && 'active']"
                @click="applyImageFilter('vintage')"
              >
                <span class="filter-thumb f-vintage">Cổ điển</span>
                <span class="filter-label">Vintage</span>
              </div>
              <div
                :class="['filter-card', currentImageFilter === 'sepia' && 'active']"
                @click="applyImageFilter('sepia')"
              >
                <span class="filter-thumb f-sepia">Nâu ấm</span>
                <span class="filter-label">Sepia</span>
              </div>
              <div
                :class="['filter-card', currentImageFilter === 'polaroid' && 'active']"
                @click="applyImageFilter('polaroid')"
              >
                <span class="filter-thumb f-polaroid">Ánh vàng</span>
                <span class="filter-label">Polaroid</span>
              </div>
              <div
                :class="['filter-card', currentImageFilter === 'kodachrome' && 'active']"
                @click="applyImageFilter('kodachrome')"
              >
                <span class="filter-thumb f-koda">Điện ảnh</span>
                <span class="filter-label">Kodachrome</span>
              </div>
              <div
                :class="['filter-card', currentImageFilter === 'invert' && 'active']"
                @click="applyImageFilter('invert')"
              >
                <span class="filter-thumb f-invert">Âm bản</span>
                <span class="filter-label">Đảo màu</span>
              </div>
              <div
                :class="['filter-card', currentImageFilter === 'brightness' && 'active']"
                @click="applyImageFilter('brightness')"
              >
                <span class="filter-thumb f-bright">Sáng rực</span>
                <span class="filter-label">Tươi tắn</span>
              </div>
            </div>
          </div>
        </div>

        <div class="ribbon-sep"></div>

        <!-- Image Border / Stroke Popover -->
        <div class="ribbon-item popover-anchor">
          <button
            type="button"
            :class="['ribbon-text-btn', activePopover === 'image-border' && 'active']"
            title="Đường viền hình ảnh (Border)"
            @click="togglePopover('image-border')"
          >
            <Icon type="md-square-outline" size="14" />
            <span>Viền ảnh</span>
          </button>

          <!-- Image Border Popover -->
          <div v-if="activePopover === 'image-border'" class="canva-popover border-popover">
            <div class="popover-title">Đường viền hình ảnh</div>
            <div class="popover-row">
              <span class="row-label">Độ dày viền:</span>
              <input
                type="range"
                min="0"
                max="20"
                step="1"
                v-model.number="currentStrokeWidth"
                class="range-slider"
                @input="onStrokeWidthChange(currentStrokeWidth)"
              />
              <span class="row-val">{{ currentStrokeWidth }}px</span>
            </div>
            <div class="popover-title" style="margin-top: 10px">Màu viền</div>
            <div class="brand-swatches-grid">
              <span
                v-for="c in brandColors"
                :key="c.hex"
                class="brand-swatch"
                :style="{ background: c.hex }"
                :title="c.name"
                @click="applyStrokeColor(c.hex)"
              ></span>
            </div>
          </div>
        </div>

        <div class="ribbon-sep"></div>

        <!-- Image Corner Rounding Popover -->
        <div class="ribbon-item popover-anchor">
          <button
            type="button"
            :class="['ribbon-text-btn', activePopover === 'image-corner' && 'active']"
            title="Bo tròn góc hình ảnh (Corner Rounding)"
            @click="togglePopover('image-corner')"
          >
            <Icon type="ios-crop" size="14" />
            <span>Bo góc</span>
          </button>

          <!-- Corner Rounding Popover -->
          <div v-if="activePopover === 'image-corner'" class="canva-popover corner-popover">
            <div class="popover-title">Bán kính bo góc</div>
            <div class="popover-row">
              <span class="row-label">Độ bo góc:</span>
              <input
                type="range"
                min="0"
                max="100"
                step="2"
                v-model.number="currentCornerRadius"
                class="range-slider"
                @input="onCornerRadiusChange(currentCornerRadius)"
              />
              <span class="row-val">{{ currentCornerRadius }}px</span>
            </div>
          </div>
        </div>

        <div class="ribbon-sep"></div>

        <!-- Replace Image Button -->
        <button
          type="button"
          class="ribbon-text-btn"
          title="Thay thế bằng hình ảnh khác từ máy tính"
          @click="triggerReplaceImage"
        >
          <Icon type="md-images" size="14" />
          <span>Thay ảnh</span>
        </button>
        <input
          type="file"
          ref="imageReplaceInputRef"
          accept="image/*"
          style="display: none"
          @change="onReplaceImageFile"
        />

        <div class="ribbon-sep"></div>

        <!-- Flip Controls -->
        <div class="ribbon-item btn-group">
          <button
            type="button"
            class="ribbon-text-btn"
            title="Lật ngang (Flip Horizontal)"
            @click="flip('X')"
          >
            <Icon type="md-swap" size="14" />
            <span>Lật ngang</span>
          </button>
          <button
            type="button"
            class="ribbon-text-btn"
            title="Lật dọc (Flip Vertical)"
            @click="flip('Y')"
          >
            <Icon type="md-repeat" size="14" />
            <span>Lật dọc</span>
          </button>
        </div>

        <div class="ribbon-sep"></div>

        <!-- Center In Canvas -->
        <button
          type="button"
          class="ribbon-text-btn"
          title="Căn chính giữa bảng vẽ"
          @click="centerElement"
        >
          <Icon type="md-locate" size="14" />
          <span>Chính giữa</span>
        </button>
      </template>

      <!-- 5. SHAPE / VECTOR GRAPHIC CONTROLS -->
      <template v-else-if="isShape">
        <!-- Fill Color with Canva Brand Palette Popover -->
        <div v-if="hasFill" class="ribbon-item popover-anchor">
          <div
            class="swatch-wrapper"
            title="Màu sắc phần tử (Bảng màu thương hiệu)"
            @click="toggleColorPicker('shape')"
          >
            <span class="color-tile" :style="{ background: activeFillColor }"></span>
            <span class="swatch-label">Màu sắc</span>
          </div>

          <!-- Color Popover -->
          <div v-if="activePopover === 'shape-color'" class="canva-popover color-popover">
            <div class="popover-title">Màu thương hiệu iLD</div>
            <div class="brand-swatches-grid">
              <span
                v-for="c in brandColors"
                :key="c.hex"
                class="brand-swatch"
                :style="{ background: c.hex }"
                :title="c.name"
                @click="applyColor(c.hex, 'shape')"
              ></span>
            </div>
            <div class="custom-color-row">
              <span class="custom-label">Màu tùy chỉnh:</span>
              <input
                type="color"
                :value="activeFillColor"
                class="mini-native-picker"
                @input="onFillColorInput"
              />
              <span class="hex-text">{{ activeFillColor }}</span>
            </div>
          </div>
        </div>

        <div class="ribbon-sep"></div>

        <!-- Shape Border Popover -->
        <div class="ribbon-item popover-anchor">
          <button
            type="button"
            :class="['ribbon-text-btn', activePopover === 'shape-border' && 'active']"
            title="Đường viền hình học (Border)"
            @click="togglePopover('shape-border')"
          >
            <Icon type="md-square-outline" size="14" />
            <span>Đường viền</span>
          </button>

          <!-- Shape Border Popover -->
          <div v-if="activePopover === 'shape-border'" class="canva-popover border-popover">
            <div class="popover-title">Đường viền hình học</div>
            <div class="popover-row">
              <span class="row-label">Độ dày viền:</span>
              <input
                type="range"
                min="0"
                max="20"
                step="1"
                v-model.number="currentStrokeWidth"
                class="range-slider"
                @input="onStrokeWidthChange(currentStrokeWidth)"
              />
              <span class="row-val">{{ currentStrokeWidth }}px</span>
            </div>
            <div class="popover-title" style="margin-top: 10px">Màu viền</div>
            <div class="brand-swatches-grid">
              <span
                v-for="c in brandColors"
                :key="c.hex"
                class="brand-swatch"
                :style="{ background: c.hex }"
                :title="c.name"
                @click="applyStrokeColor(c.hex)"
              ></span>
            </div>
          </div>
        </div>

        <!-- Corner Rounding (For Rectangles) -->
        <template v-if="isRect">
          <div class="ribbon-sep"></div>

          <div class="ribbon-item popover-anchor">
            <button
              type="button"
              :class="['ribbon-text-btn', activePopover === 'shape-corner' && 'active']"
              title="Bo tròn góc hình chữ nhật"
              @click="togglePopover('shape-corner')"
            >
              <Icon type="ios-crop" size="14" />
              <span>Bo góc</span>
            </button>

            <div v-if="activePopover === 'shape-corner'" class="canva-popover corner-popover">
              <div class="popover-title">Bán kính bo góc</div>
              <div class="popover-row">
                <span class="row-label">Độ bo góc:</span>
                <input
                  type="range"
                  min="0"
                  max="60"
                  step="2"
                  v-model.number="currentCornerRadius"
                  class="range-slider"
                  @input="onCornerRadiusChange(currentCornerRadius)"
                />
                <span class="row-val">{{ currentCornerRadius }}px</span>
              </div>
            </div>
          </div>
        </template>

        <div class="ribbon-sep"></div>

        <!-- Flip Controls -->
        <div class="ribbon-item btn-group">
          <button
            type="button"
            class="ribbon-text-btn"
            title="Lật ngang (Flip Horizontal)"
            @click="flip('X')"
          >
            <Icon type="md-swap" size="14" />
            <span>Lật ngang</span>
          </button>
          <button
            type="button"
            class="ribbon-text-btn"
            title="Lật dọc (Flip Vertical)"
            @click="flip('Y')"
          >
            <Icon type="md-repeat" size="14" />
            <span>Lật dọc</span>
          </button>
        </div>

        <div class="ribbon-sep"></div>

        <!-- Center In Canvas -->
        <button
          type="button"
          class="ribbon-text-btn"
          title="Căn chính giữa bảng vẽ"
          @click="centerElement"
        >
          <Icon type="md-locate" size="14" />
          <span>Chính giữa</span>
        </button>
      </template>

      <!-- 6. GENERAL FALLBACK SELECT -->
      <template v-else-if="isSelect">
        <div v-if="hasFill" class="ribbon-item popover-anchor">
          <div
            class="swatch-wrapper"
            title="Màu sắc phần tử (Bảng màu thương hiệu)"
            @click="toggleColorPicker('shape')"
          >
            <span class="color-tile" :style="{ background: activeFillColor }"></span>
            <span class="swatch-label">Màu sắc</span>
          </div>

          <div v-if="activePopover === 'shape-color'" class="canva-popover color-popover">
            <div class="popover-title">Màu thương hiệu iLD</div>
            <div class="brand-swatches-grid">
              <span
                v-for="c in brandColors"
                :key="c.hex"
                class="brand-swatch"
                :style="{ background: c.hex }"
                :title="c.name"
                @click="applyColor(c.hex, 'shape')"
              ></span>
            </div>
          </div>
        </div>

        <div class="ribbon-sep"></div>

        <!-- Flip Controls -->
        <div class="ribbon-item btn-group">
          <button
            type="button"
            class="ribbon-text-btn"
            title="Lật ngang (Flip Horizontal)"
            @click="flip('X')"
          >
            <Icon type="md-swap" size="14" />
            <span>Lật ngang</span>
          </button>
          <button
            type="button"
            class="ribbon-text-btn"
            title="Lật dọc (Flip Vertical)"
            @click="flip('Y')"
          >
            <Icon type="md-repeat" size="14" />
            <span>Lật dọc</span>
          </button>
        </div>

        <div class="ribbon-sep"></div>

        <!-- Center In Canvas -->
        <button
          type="button"
          class="ribbon-text-btn"
          title="Căn chính giữa bảng vẽ"
          @click="centerElement"
        >
          <Icon type="md-locate" size="14" />
          <span>Chính giữa</span>
        </button>
      </template>

      <!-- 7. CANVAS / DEFAULT (When Nothing is Selected) -->
      <template v-else>
        <!-- Canvas Background Color -->
        <div class="ribbon-item popover-anchor">
          <div
            class="swatch-wrapper"
            title="Màu nền thiệp (Bảng màu thương hiệu)"
            @click="toggleColorPicker('canvas')"
          >
            <span class="color-tile" :style="{ background: canvasBgColor }"></span>
            <span class="swatch-label">Màu nền thiệp</span>
          </div>

          <!-- Color Popover -->
          <div v-if="activePopover === 'canvas-color'" class="canva-popover color-popover">
            <div class="popover-title">Màu nền chuẩn iLD</div>
            <div class="brand-swatches-grid">
              <span
                v-for="c in brandColors"
                :key="c.hex"
                class="brand-swatch"
                :style="{ background: c.hex }"
                :title="c.name"
                @click="applyColor(c.hex, 'canvas')"
              ></span>
            </div>
            <div class="custom-color-row">
              <span class="custom-label">Màu tùy chỉnh:</span>
              <input
                type="color"
                :value="canvasBgColor"
                class="mini-native-picker"
                @input="onCanvasBgInput"
              />
              <span class="hex-text">{{ canvasBgColor }}</span>
            </div>
          </div>
        </div>

        <div class="ribbon-sep"></div>

        <!-- Canvas Dimensions Popover (native DOM, avoids ViewUIPlus _erd unmount crash) -->
        <div class="ribbon-item popover-anchor">
          <button
            type="button"
            :class="['ribbon-text-btn', activePopover === 'canvas-size' && 'active']"
            title="Đổi kích thước khung thiệp chuẩn Canva"
            @click="togglePopover('canvas-size')"
          >
            <Icon type="ios-card" size="14" color="#1F385C" />
            <span>{{ currentDimensionLabel }}</span>
            <Icon type="ios-arrow-down" size="11" />
          </button>

          <div v-if="activePopover === 'canvas-size'" class="canva-popover size-popover">
            <div class="popover-title">Kích thước khung thiệp</div>
            <button
              type="button"
              class="size-option-btn"
              @click="onSelectCanvasPreset('standard')"
            >
              <strong>Chuẩn Doanh Nghiệp</strong>
              <span>1200 × 630 px</span>
            </button>
            <button
              type="button"
              class="size-option-btn"
              @click="onSelectCanvasPreset('compact')"
            >
              <strong>Thiệp Tiêu Chuẩn</strong>
              <span>900 × 600 px</span>
            </button>
            <button
              type="button"
              class="size-option-btn"
              @click="onSelectCanvasPreset('square')"
            >
              <strong>Thiệp Vuông Đồng Đội</strong>
              <span>1080 × 1080 px</span>
            </button>
            <button
              type="button"
              class="size-option-btn"
              @click="onSelectCanvasPreset('a5')"
            >
              <strong>Thư Khen Thưởng A5</strong>
              <span>1748 × 1240 px</span>
            </button>
          </div>
        </div>

        <div class="ribbon-sep"></div>

        <div class="ribbon-item">
          <span class="tip-msg">
            <Icon type="ios-bulb-outline" size="15" color="#D4AF37" />
            <span>Mẹo Canva: Nhấp đúp vào văn bản trên thiệp để chỉnh sửa nội dung tức thì</span>
          </span>
        </div>
      </template>
    </div>

    <!-- RIGHT: Universal Actions (Opacity, Position, Clone, Lock, Delete) -->
    <div class="ribbon-right">
      <!-- Opacity / Transparency Popover (When Object Selected) -->
      <div v-if="isSelect" class="ribbon-item popover-anchor">
        <button
          type="button"
          :class="['ribbon-icon-btn', activePopover === 'opacity' && 'active']"
          title="Độ trong suốt (Transparency)"
          @click="togglePopover('opacity')"
        >
          <Icon type="ios-contrast" size="16" />
        </button>

        <div v-if="activePopover === 'opacity'" class="canva-popover opacity-popover">
          <div class="popover-title">Độ trong suốt</div>
          <div class="popover-row">
            <input
              type="range"
              min="0"
              max="100"
              v-model.number="currentOpacity"
              class="range-slider"
              @input="onOpacityChange"
            />
            <span class="row-val">{{ currentOpacity }}%</span>
          </div>
        </div>
      </div>

      <!-- Toggle Position & Layers Drawer -->
      <button
        type="button"
        :class="['ribbon-action-pill', rightBarShow && 'active']"
        title="Mở bảng Vị trí & Lớp phần tử (Canva Position Panel)"
        @click="toggleRightPanel"
      >
        <Icon type="md-reorder" size="14" />
        <span>Vị trí & Lớp</span>
      </button>

      <!-- Element Specific Quick Actions -->
      <template v-if="isSelect">
        <div class="ribbon-sep"></div>

        <!-- Duplicate -->
        <button
          type="button"
          class="ribbon-icon-btn"
          title="Nhân bản (Ctrl+D)"
          @click="cloneElement"
        >
          <Icon type="md-copy" size="15" />
        </button>

        <!-- Lock/Unlock -->
        <button
          type="button"
          :class="['ribbon-icon-btn', isLocked && 'locked']"
          :title="isLocked ? 'Mở khóa phần tử' : 'Khóa vị trí'"
          @click="toggleLock"
        >
          <Icon :type="isLocked ? 'md-lock' : 'md-unlock'" size="15" />
        </button>

        <!-- Delete -->
        <button
          type="button"
          class="ribbon-icon-btn btn-danger"
          title="Xóa phần tử (Delete)"
          @click="deleteElement"
        >
          <Icon type="md-trash" size="15" />
        </button>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts" name="CanvaPropertyRibbon">
import { ref, computed, onMounted, onBeforeUnmount, inject } from 'vue';
import { fabric } from 'fabric';
import useSelect from '@/hooks/select';

const { canvasEditor, isSelect, isMultiple } = useSelect() as {
  canvasEditor: any;
  isSelect: any;
  isMultiple: any;
};

const rightBarShow: any = inject('rightBarShow', ref(false));
const toggleRightBar: any = inject('toggleRightBar', () => undefined);

const activeObj = ref<any>(null);
const activePopover = ref<string | null>(null);

// Text States
const activeFontFamily = ref('Plus Jakarta Sans');
const currentFontSize = ref(24);
const currentCharSpacing = ref(0);
const currentLineHeight = ref(1.2);
const isBold = ref(false);
const isItalic = ref(false);
const isUnderline = ref(false);
const textAlign = ref('center');
const activeTextColor = ref('#1F385C');

// Shape & General States
const activeFillColor = ref('#1F385C');
const hasFill = ref(true);
const currentOpacity = ref(100);
const isLocked = ref(false);
const canvasBgColor = ref('#0B1728');
const currentDimensionLabel = ref('Khung thiệp: 900 × 600 px');

const onSelectCanvasPreset = (name: string) => {
  activePopover.value = null;
  if (!canvasEditor) return;
  const presets: Record<string, { w: number; h: number; label: string }> = {
    standard: { w: 1200, h: 630, label: 'Khung thiệp: 1200 × 630 px' },
    compact: { w: 900, h: 600, label: 'Khung thiệp: 900 × 600 px' },
    square: { w: 1080, h: 1080, label: 'Khung thiệp: 1080 × 1080 px' },
    a5: { w: 1748, h: 1240, label: 'Khung thiệp: 1748 × 1240 px' },
  };
  const target = presets[name];
  if (target) {
    canvasEditor.setSize(target.w, target.h);
    currentDimensionLabel.value = target.label;
    setTimeout(() => {
      if (typeof canvasEditor.auto === 'function') canvasEditor.auto();
    }, 120);
  }
};

// Border & Corner States
const currentStrokeWidth = ref(0);
const activeStrokeColor = ref('#D4AF37');
const currentCornerRadius = ref(0);

// Image States
const currentImageFilter = ref('none');
const imageReplaceInputRef = ref<any>(null);

// iLD Corporate Brand Colors
const brandColors = [
  { hex: '#1F385C', name: 'Navy Đậm iLD (Chính)' },
  { hex: '#0B1728', name: 'Midnight Navy (Nền VIP)' },
  { hex: '#D4AF37', name: 'Vàng Kim Hoàng Gia (Gold)' },
  { hex: '#E5C07B', name: 'Vàng Nhũ Champagne' },
  { hex: '#2D6A4F', name: 'Xanh An Toàn HSE' },
  { hex: '#8C5824', name: 'Nâu Cà Phê Espresso' },
  { hex: '#FFFFFF', name: 'Trắng Tinh Khiết' },
  { hex: '#DC2626', name: 'Đỏ Vinh Danh' },
  { hex: '#9333EA', name: 'Tím Hoàng Gia' },
  { hex: '#2563EB', name: 'Xanh Công Nghệ' },
];

const isText = computed(() => {
  if (!activeObj.value) return false;
  const type = activeObj.value.type;
  return type === 'i-text' || type === 'textbox' || type === 'text';
});

const isImage = computed(() => {
  if (!activeObj.value) return false;
  return activeObj.value.type === 'image';
});

const isShape = computed(() => {
  if (!activeObj.value) return false;
  const t = activeObj.value.type;
  return t === 'rect' || t === 'circle' || t === 'triangle' || t === 'polygon' || t === 'path';
});

const isRect = computed(() => {
  if (!activeObj.value) return false;
  return activeObj.value.type === 'rect';
});

const isGroup = computed(() => {
  if (!activeObj.value) return false;
  return activeObj.value.type === 'group';
});

const alignIcon = computed(() => {
  if (textAlign.value === 'left') return 'md-reorder';
  if (textAlign.value === 'right') return 'md-reorder';
  return 'md-menu';
});

const togglePopover = (name: string) => {
  activePopover.value = activePopover.value === name ? null : name;
};

const toggleColorPicker = (type: string) => {
  const popName = `${type}-color`;
  activePopover.value = activePopover.value === popName ? null : popName;
};

const applyColor = (hex: string, target: 'text' | 'shape' | 'canvas') => {
  if (target === 'text') {
    activeTextColor.value = hex;
    if (activeObj.value) {
      activeObj.value.set('fill', hex);
      canvasEditor.canvas.renderAll();
    }
  } else if (target === 'shape') {
    activeFillColor.value = hex;
    if (activeObj.value) {
      activeObj.value.set('fill', hex);
      canvasEditor.canvas.renderAll();
    }
  } else if (target === 'canvas') {
    canvasBgColor.value = hex;
    if (canvasEditor && typeof canvasEditor.setWorkspaseBg === 'function') {
      canvasEditor.setWorkspaseBg(hex);
    }
  }
  activePopover.value = null;
};

const onStrokeWidthChange = (val: number) => {
  if (!activeObj.value) return;
  currentStrokeWidth.value = val;
  activeObj.value.set('strokeWidth', val);
  if (val > 0 && !activeObj.value.stroke) {
    activeObj.value.set('stroke', activeStrokeColor.value);
  }
  canvasEditor.canvas.renderAll();
};

const applyStrokeColor = (hex: string) => {
  if (!activeObj.value) return;
  activeStrokeColor.value = hex;
  activeObj.value.set('stroke', hex);
  if (!activeObj.value.strokeWidth || activeObj.value.strokeWidth === 0) {
    activeObj.value.set('strokeWidth', 2);
    currentStrokeWidth.value = 2;
  }
  canvasEditor.canvas.renderAll();
};

const onCornerRadiusChange = (val: number) => {
  if (!activeObj.value) return;
  currentCornerRadius.value = val;
  if (activeObj.value.type === 'rect') {
    activeObj.value.set({ rx: val, ry: val });
  } else if (activeObj.value.type === 'image') {
    const imgW = activeObj.value.width || 300;
    const imgH = activeObj.value.height || 300;
    if (val > 0) {
      activeObj.value.set({
        clipPath: new fabric.Rect({
          width: imgW,
          height: imgH,
          rx: val,
          ry: val,
          originX: 'center',
          originY: 'center',
        }),
      });
    } else {
      activeObj.value.set({ clipPath: undefined });
    }
  }
  canvasEditor.canvas.renderAll();
};

const applyImageFilter = (type: string) => {
  if (!activeObj.value || activeObj.value.type !== 'image') return;
  activeObj.value.filters = [];
  currentImageFilter.value = type;

  const filters = (fabric.Image as any).filters;
  if (filters) {
    if (type === 'grayscale' && filters.Grayscale) {
      activeObj.value.filters.push(new filters.Grayscale());
    } else if (type === 'sepia' && filters.Sepia) {
      activeObj.value.filters.push(new filters.Sepia());
    } else if (type === 'invert' && filters.Invert) {
      activeObj.value.filters.push(new filters.Invert());
    } else if (type === 'vintage' && filters.Vintage) {
      activeObj.value.filters.push(new filters.Vintage());
    } else if (type === 'polaroid' && filters.Polaroid) {
      activeObj.value.filters.push(new filters.Polaroid());
    } else if (type === 'kodachrome' && filters.Kodachrome) {
      activeObj.value.filters.push(new filters.Kodachrome());
    } else if (type === 'brightness' && filters.Brightness) {
      activeObj.value.filters.push(new filters.Brightness({ brightness: 0.15 }));
    }
  }

  activeObj.value.applyFilters();
  canvasEditor.canvas.renderAll();
};

const triggerReplaceImage = () => {
  if (imageReplaceInputRef.value) {
    imageReplaceInputRef.value.click();
  }
};

const onReplaceImageFile = (e: any) => {
  const file = e.target.files && e.target.files[0];
  if (!file || !activeObj.value) return;
  const reader = new FileReader();
  reader.onload = (f: any) => {
    const dataUrl = f.target?.result as string;
    fabric.Image.fromURL(dataUrl, (newImg: any) => {
      if (!activeObj.value) return;
      const cur = activeObj.value;
      const curW = (cur.width || 1) * (cur.scaleX || 1);
      const curH = (cur.height || 1) * (cur.scaleY || 1);
      newImg.set({
        left: cur.left,
        top: cur.top,
        scaleX: curW / (newImg.width || 1),
        scaleY: curH / (newImg.height || 1),
        angle: cur.angle,
        opacity: cur.opacity,
        originX: cur.originX,
        originY: cur.originY,
        stroke: cur.stroke,
        strokeWidth: cur.strokeWidth,
        clipPath: cur.clipPath,
      });
      canvasEditor.canvas.remove(cur);
      canvasEditor.canvas.add(newImg);
      canvasEditor.canvas.setActiveObject(newImg);
      canvasEditor.canvas.renderAll();
      updateActiveState();
    });
  };
  reader.readAsDataURL(file);
  e.target.value = '';
};

const updateActiveState = () => {
  if (!canvasEditor || !canvasEditor.canvas) return;
  const obj = canvasEditor.canvas.getActiveObject();
  activeObj.value = obj;

  if (obj) {
    isLocked.value = !obj.selectable;
    currentOpacity.value = Math.round((obj.opacity !== undefined ? obj.opacity : 1) * 100);

    if (obj.fill && typeof obj.fill === 'string') {
      if (obj.fill.startsWith('#')) {
        activeTextColor.value = obj.fill.slice(0, 7);
        activeFillColor.value = obj.fill.slice(0, 7);
      }
    }

    if (obj.type === 'i-text' || obj.type === 'textbox' || obj.type === 'text') {
      activeFontFamily.value = (obj.fontFamily || 'Plus Jakarta Sans').split(',')[0].replace(/['"]/g, '').trim();
      currentFontSize.value = Math.round(obj.fontSize || 24);
      currentCharSpacing.value = obj.charSpacing || 0;
      currentLineHeight.value = obj.lineHeight || 1.2;
      isBold.value = obj.fontWeight === 'bold' || obj.fontWeight >= 700;
      isItalic.value = obj.fontStyle === 'italic';
      isUnderline.value = !!obj.underline;
      textAlign.value = obj.textAlign || 'center';
    } else if (obj.type === 'image') {
      currentStrokeWidth.value = Math.round(obj.strokeWidth || 0);
      if (obj.stroke && typeof obj.stroke === 'string' && obj.stroke.startsWith('#')) {
        activeStrokeColor.value = obj.stroke.slice(0, 7);
      }
      currentCornerRadius.value = (obj.clipPath as any)?.rx || 0;
    } else if (isShape.value) {
      hasFill.value = true;
      currentStrokeWidth.value = Math.round(obj.strokeWidth || 0);
      if (obj.stroke && typeof obj.stroke === 'string' && obj.stroke.startsWith('#')) {
        activeStrokeColor.value = obj.stroke.slice(0, 7);
      }
      if (obj.type === 'rect') {
        currentCornerRadius.value = Math.round(obj.rx || 0);
      }
    } else {
      hasFill.value = obj.type !== 'image';
    }
  } else {
    // Check canvas workspace background color
    const ws = canvasEditor.canvas.getObjects().find((o: any) => o.id === 'workspace');
    if (ws && ws.fill && typeof ws.fill === 'string' && ws.fill.startsWith('#')) {
      canvasBgColor.value = ws.fill.slice(0, 7);
    }
  }
};

let pollTimer: any = null;
const handleDocClick = () => {
  activePopover.value = null;
};

onMounted(() => {
  if (canvasEditor && canvasEditor.canvas) {
    canvasEditor.canvas.on('selection:created', updateActiveState);
    canvasEditor.canvas.on('selection:updated', updateActiveState);
    canvasEditor.canvas.on('selection:cleared', updateActiveState);
    canvasEditor.canvas.on('object:modified', updateActiveState);
  }
  pollTimer = setInterval(updateActiveState, 350);
  document.addEventListener('click', handleDocClick);
});

onBeforeUnmount(() => {
  if (pollTimer) clearInterval(pollTimer);
  document.removeEventListener('click', handleDocClick);
});

const toggleRightPanel = () => {
  if (typeof toggleRightBar === 'function') {
    toggleRightBar();
  }
};

const onFontFamilyChange = () => {
  if (!activeObj.value) return;
  activeObj.value.set('fontFamily', activeFontFamily.value);
  canvasEditor.canvas.renderAll();
};

const changeFontSize = (delta: number) => {
  if (!activeObj.value) return;
  const next = Math.max(8, Math.min(240, (activeObj.value.fontSize || 24) + delta));
  activeObj.value.set('fontSize', next);
  currentFontSize.value = next;
  canvasEditor.canvas.renderAll();
};

const onFontSizeInput = () => {
  if (!activeObj.value) return;
  const next = Math.max(8, Math.min(240, currentFontSize.value || 24));
  activeObj.value.set('fontSize', next);
  currentFontSize.value = next;
  canvasEditor.canvas.renderAll();
};

const onCharSpacingChange = () => {
  if (!activeObj.value) return;
  activeObj.value.set('charSpacing', currentCharSpacing.value);
  canvasEditor.canvas.renderAll();
};

const onLineHeightChange = () => {
  if (!activeObj.value) return;
  activeObj.value.set('lineHeight', currentLineHeight.value);
  canvasEditor.canvas.renderAll();
};

const onOpacityChange = () => {
  if (!activeObj.value) return;
  activeObj.value.set('opacity', currentOpacity.value / 100);
  canvasEditor.canvas.renderAll();
};

const applyTextEffect = (mode: string) => {
  if (!activeObj.value) return;
  if (mode === 'none') {
    activeObj.value.set({
      shadow: null,
      stroke: null,
      strokeWidth: 0,
    });
  } else if (mode === 'gold-shadow') {
    activeObj.value.set({
      shadow: new fabric.Shadow({
        color: '#D4AF37',
        blur: 10,
        offsetX: 3,
        offsetY: 3,
      }),
      stroke: null,
      strokeWidth: 0,
    });
  } else if (mode === 'depth-3d') {
    activeObj.value.set({
      shadow: new fabric.Shadow({
        color: 'rgba(0, 0, 0, 0.5)',
        blur: 12,
        offsetX: 4,
        offsetY: 6,
      }),
      stroke: null,
      strokeWidth: 0,
    });
  } else if (mode === 'neon') {
    activeObj.value.set({
      shadow: new fabric.Shadow({
        color: '#38BDF8',
        blur: 16,
        offsetX: 0,
        offsetY: 0,
      }),
      stroke: '#0284C7',
      strokeWidth: 1,
    });
  } else if (mode === 'stroke') {
    activeObj.value.set({
      shadow: null,
      stroke: '#D4AF37',
      strokeWidth: 2,
    });
  }
  canvasEditor.canvas.renderAll();
  activePopover.value = null;
};

const toggleBold = () => {
  if (!activeObj.value) return;
  const next = isBold.value ? 'normal' : 'bold';
  activeObj.value.set('fontWeight', next);
  isBold.value = !isBold.value;
  canvasEditor.canvas.renderAll();
};

const toggleItalic = () => {
  if (!activeObj.value) return;
  const next = isItalic.value ? 'normal' : 'italic';
  activeObj.value.set('fontStyle', next);
  isItalic.value = !isItalic.value;
  canvasEditor.canvas.renderAll();
};

const toggleUnderline = () => {
  if (!activeObj.value) return;
  const next = !isUnderline.value;
  activeObj.value.set('underline', next);
  isUnderline.value = next;
  canvasEditor.canvas.renderAll();
};

const setAlignment = (mode: string) => {
  if (!activeObj.value) return;
  activeObj.value.set('textAlign', mode);
  textAlign.value = mode;
  canvasEditor.canvas.renderAll();
};

const cycleAlignment = () => {
  if (!activeObj.value) return;
  const modes = ['left', 'center', 'right'];
  const curIdx = modes.indexOf(textAlign.value);
  const next = modes[(curIdx + 1) % modes.length];
  activeObj.value.set('textAlign', next);
  textAlign.value = next;
  canvasEditor.canvas.renderAll();
};

const onTextColorInput = (e: any) => {
  if (!activeObj.value) return;
  const val = e.target.value;
  activeTextColor.value = val;
  activeObj.value.set('fill', val);
  canvasEditor.canvas.renderAll();
};

const onFillColorInput = (e: any) => {
  if (!activeObj.value) return;
  const val = e.target.value;
  activeFillColor.value = val;
  activeObj.value.set('fill', val);
  canvasEditor.canvas.renderAll();
};

const onCanvasBgInput = (e: any) => {
  const val = e.target.value;
  canvasBgColor.value = val;
  if (canvasEditor && typeof canvasEditor.setWorkspaseBg === 'function') {
    canvasEditor.setWorkspaseBg(val);
  }
};

const flip = (type: 'X' | 'Y') => {
  if (!canvasEditor) return;
  if (typeof canvasEditor.flip === 'function') {
    canvasEditor.flip(type);
  }
};

const centerElement = () => {
  if (!canvasEditor) return;
  if (typeof canvasEditor.position === 'function') {
    canvasEditor.position('center');
  }
};

const cloneElement = () => {
  if (canvasEditor && typeof canvasEditor.clone === 'function') {
    canvasEditor.clone();
  }
};

const groupElements = () => {
  if (canvasEditor && typeof canvasEditor.group === 'function') {
    canvasEditor.group();
  }
};

const ungroupElements = () => {
  if (canvasEditor && typeof canvasEditor.unGroup === 'function') {
    canvasEditor.unGroup();
  }
};

const toggleLock = () => {
  if (!activeObj.value) return;
  const lock = !isLocked.value;
  activeObj.value.set({
    selectable: !lock,
    hasControls: !lock,
    lockMovementX: lock,
    lockMovementY: lock,
    lockRotation: lock,
    lockScalingX: lock,
    lockScalingY: lock,
  });
  isLocked.value = lock;
  canvasEditor.canvas.renderAll();
};

const deleteElement = () => {
  if (canvasEditor && typeof canvasEditor.delete === 'function') {
    canvasEditor.delete();
  }
};
</script>

<style scoped lang="less">
.canva-ribbon {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 44px;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 10px;
  z-index: 35;
  user-select: none;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  overflow: visible;
}

.ribbon-left {
  display: flex;
  align-items: center;
  gap: 3px;
  flex-shrink: 0;
}

.ribbon-right {
  display: flex;
  align-items: center;
  gap: 3px;
  flex-shrink: 0;
  margin-left: 8px;
}

.ribbon-item {
  display: flex;
  align-items: center;
}

.ribbon-sep {
  width: 1px;
  height: 20px;
  background: #e2e8f0;
  margin: 0 6px;
}

.canva-font-select {
  height: 32px;
  padding: 0 10px;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #1e293b;
  cursor: pointer;
  outline: none;
  transition: all 0.15s ease;

  &:hover {
    background: #f1f5f9;
    border-color: #94a3b8;
  }
}

.font-size-stepper {
  display: flex;
  align-items: center;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  overflow: hidden;

  .font-size-input {
    width: 42px;
    height: 32px;
    border: none;
    background: transparent;
    text-align: center;
    font-size: 13px;
    font-weight: 700;
    color: #1e293b;
    outline: none;
    -moz-appearance: textfield;

    &::-webkit-outer-spin-button,
    &::-webkit-inner-spin-button {
      -webkit-appearance: none;
      margin: 0;
    }
  }
}

.ribbon-icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  min-width: 32px;
  min-height: 32px;
  border: none;
  background: transparent;
  border-radius: 6px;
  color: #334155;
  cursor: pointer;
  transition: all 0.12s cubic-bezier(0.16, 1, 0.3, 1);

  &:hover {
    background: #f1f5f9;
    color: #1f385c;
  }

  &:active {
    transform: scale(0.91);
  }

  &.active {
    background: #ede9fe;
    color: #7d2ae8;
  }

  &.locked {
    color: #dc2626;
    background: #fee2e2;
  }

  &.btn-danger:hover {
    background: #fee2e2;
    color: #dc2626;
  }
}

.ribbon-text-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 0 10px;
  height: 32px;
  border: none;
  background: transparent;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #334155;
  cursor: pointer;
  transition: all 0.12s cubic-bezier(0.16, 1, 0.3, 1);

  &:hover {
    background: #f1f5f9;
    color: #1f385c;
  }

  &:active {
    transform: scale(0.95);
  }

  &.active {
    background: #ede9fe;
    color: #7d2ae8;
  }
}

.btn-group {
  display: flex;
  align-items: center;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  padding: 1px;
}

.text-color-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s ease;

  &:hover {
    background: #f1f5f9;
  }

  .a-symbol {
    font-size: 15px;
    font-weight: 800;
    color: #1e293b;
    line-height: 1;
  }

  .a-color-bar {
    width: 16px;
    height: 3px;
    border-radius: 1px;
    margin-top: 2px;
  }
}

.swatch-wrapper {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s ease;

  &:hover {
    background: #f1f5f9;
  }

  .color-tile {
    width: 20px;
    height: 20px;
    border-radius: 4px;
    border: 1px solid rgba(0, 0, 0, 0.15);
    box-shadow: inset 0 0 2px rgba(0, 0, 0, 0.1);
  }

  .swatch-label {
    font-size: 12px;
    font-weight: 600;
    color: #334155;
  }
}

.dim-badge {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 600;
  color: #475569;
  background: #f1f5f9;
  padding: 4px 10px;
  border-radius: 6px;
}

.tip-msg {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: #64748b;
  font-weight: 500;
}

.ribbon-action-pill {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 12px;
  height: 32px;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #1e293b;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: #f1f5f9;
    border-color: #94a3b8;
  }

  &.active {
    background: #ede9fe;
    border-color: #7d2ae8;
    color: #7d2ae8;
  }
}

/* CANVA POPOVERS */
.popover-anchor {
  position: relative;
}

.canva-popover {
  position: absolute;
  top: 40px;
  left: 0;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 12px;
  box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.15), 0 8px 10px -6px rgba(15, 23, 42, 0.1);
  z-index: 99;
  animation: popoverFadeIn 0.15s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes popoverFadeIn {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.popover-title {
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: #64748b;
  margin-bottom: 8px;
}

.color-popover {
  width: 250px;

  .brand-swatches-grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 8px;
    margin-bottom: 12px;

    .brand-swatch {
      width: 34px;
      height: 34px;
      border-radius: 6px;
      cursor: pointer;
      border: 1px solid rgba(0, 0, 0, 0.12);
      transition: transform 0.15s ease, box-shadow 0.15s ease;

      &:hover {
        transform: scale(1.15);
        box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
      }
    }
  }

  .custom-color-row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-top: 8px;
    border-top: 1px solid #f1f5f9;

    .custom-label {
      font-size: 11px;
      font-weight: 600;
      color: #64748b;
    }

    .mini-native-picker {
      width: 28px;
      height: 28px;
      border: none;
      padding: 0;
      background: transparent;
      cursor: pointer;
    }

    .hex-text {
      font-size: 11px;
      font-weight: 700;
      color: #334155;
      font-family: var(--studio-font-mono);
    }
  }
}

.spacing-popover,
.border-popover,
.corner-popover {
  width: 260px;

  .popover-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 10px;

    .row-label {
      font-size: 11px;
      font-weight: 600;
      color: #475569;
      width: 100px;
    }

    .range-slider {
      flex: 1;
      accent-color: #7d2ae8;
      cursor: pointer;
    }

    .row-val {
      font-size: 11px;
      font-weight: 700;
      color: #1e293b;
      width: 36px;
      text-align: right;
    }
  }

  .brand-swatches-grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 6px;
    margin-top: 6px;

    .brand-swatch {
      width: 32px;
      height: 32px;
      border-radius: 6px;
      cursor: pointer;
      border: 1px solid rgba(0, 0, 0, 0.12);
      transition: transform 0.15s ease;

      &:hover {
        transform: scale(1.15);
      }
    }
  }
}

.effects-popover {
  width: 300px;

  .effects-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;

    .effect-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 10px 4px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.15s ease;

      &:hover {
        background: #ede9fe;
        border-color: #7d2ae8;
      }

      .eff-preview {
        font-size: 20px;
        font-weight: 800;
        color: #1f385c;
        margin-bottom: 4px;
      }

      .eff-shadow {
        color: #d4af37;
        text-shadow: 2px 2px 4px rgba(212, 175, 55, 0.6);
      }

      .eff-3d {
        color: #ffffff;
        text-shadow: 0 1px 0 #ccc, 0 2px 0 #c9c9c9, 0 3px 0 #bbb, 0 4px 6px rgba(0, 0, 0, 0.4);
      }

      .eff-neon {
        color: #ffffff;
        text-shadow: 0 0 5px #00f0ff, 0 0 10px #00f0ff;
      }

      .eff-stroke {
        -webkit-text-stroke: 1px #d4af37;
        color: transparent;
      }

      .eff-name {
        font-size: 10px;
        font-weight: 600;
        color: #64748b;
        text-align: center;
      }
    }
  }
}

/* Image Filters Popover */
.filters-popover {
  width: 320px;

  .filters-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;

    .filter-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 6px 4px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.15s ease;

      &:hover {
        border-color: #7d2ae8;
        background: #ede9fe;
      }

      &.active {
        border-color: #7d2ae8;
        background: #f3e8ff;
      }

      .filter-thumb {
        width: 100%;
        height: 38px;
        border-radius: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 11px;
        font-weight: 800;
        color: #fff;
        margin-bottom: 4px;
      }

      .f-none {
        background: linear-gradient(135deg, #1f385c, #d4af37);
      }
      .f-gray {
        background: #64748b;
      }
      .f-vintage {
        background: #b45309;
      }
      .f-sepia {
        background: #78350f;
      }
      .f-polaroid {
        background: #f59e0b;
      }
      .f-koda {
        background: #dc2626;
      }
      .f-invert {
        background: #0f172a;
        border: 1px solid #fff;
      }
      .f-bright {
        background: #38bdf8;
      }

      .filter-label {
        font-size: 10px;
        font-weight: 600;
        color: #475569;
        text-align: center;
      }
    }
  }
}

.opacity-popover {
  width: 220px;
  right: 0;
  left: auto;

  .popover-row {
    display: flex;
    align-items: center;
    gap: 8px;

    .range-slider {
      flex: 1;
      accent-color: #7d2ae8;
      cursor: pointer;
    }

    .row-val {
      font-size: 12px;
      font-weight: 700;
      color: #1e293b;
      min-width: 36px;
      text-align: right;
    }
  }
}

.size-popover {
  width: 240px;
  display: flex;
  flex-direction: column;
  gap: 4px;

  .size-option-btn {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 7px 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    cursor: pointer;
    font-size: 12px;
    color: #1e293b;
    transition: all 0.12s ease;

    span {
      font-size: 11px;
      color: #64748b;
    }

    &:hover {
      background: #ede9fe;
      border-color: #7d2ae8;
    }
  }
}
</style>
