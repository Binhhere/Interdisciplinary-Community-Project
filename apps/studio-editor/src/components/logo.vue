<template>
  <div class="logo">
    <div class="brand-wrap">
      <div class="brand-icon">
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#FFD700"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M18 8h1a4 4 0 0 1 0 8h-1"></path>
          <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"></path>
          <line x1="6" y1="1" x2="6" y2="4"></line>
          <line x1="10" y1="1" x2="10" y2="4"></line>
          <line x1="14" y1="1" x2="14" y2="4"></line>
        </svg>
      </div>
      <div class="brand-text">
        <span class="brand-title">iLD Design</span>
        <span class="brand-sub">Xưởng thiết kế tự do</span>
      </div>
    </div>
  </div>
</template>

<script setup name="Logo"></script>

<style scoped lang="less">
.logo {
  display: inline-flex;
  align-items: center;
  height: 44px;
  margin-right: 14px;
  margin-left: 4px;
  user-select: none;
  .brand-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    .brand-icon {
      width: 32px;
      height: 32px;
      background: #1f385c;
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 6px rgba(31, 56, 92, 0.2);
    }
    .brand-text {
      display: flex;
      flex-direction: column;
      line-height: 1.2;
      white-space: nowrap;
      .brand-title {
        font-size: 15px;
        font-weight: 700;
        color: #1f385c;
        letter-spacing: 0.5px;
      }
      .brand-sub {
        font-size: 10px;
        color: #8c6d53;
        font-weight: 500;
      }
    }
  }
}
</style>
