/*!
 * iLD Together — Student Prototype (ICPC200, Trường ĐH Quốc tế Miền Đông - EIU)
 * © 2026 Trần Khánh Bình & Nhóm Đồ án ICPC200 — Student Copyright.
 * Bản mẫu học thuật (Academic Prototype), không dùng cho mục đích thương mại.
 */
'use strict';
const CUSTOMER_DEMO = typeof document !== 'undefined' && document.documentElement.dataset.portalCustomerDemo === 'true';
const ENV = {
  showDemo:false,
  version:5,
  businessDate:'2026-11-02',
  kioskTimeout:60000,
  closureLimitDays:3,
  cremaApiBase:(typeof window!=='undefined'&&window.__ILD_CREMA_API_BASE__)?window.__ILD_CREMA_API_BASE__:'/api/crema',
  portalAuthBase:(typeof window!=='undefined'&&window.__ILD_PORTAL_AUTH_BASE__)?window.__ILD_PORTAL_AUTH_BASE__:'/api/portal-auth',
  portalApiBase:(typeof window!=='undefined'&&window.__ILD_PORTAL_API_BASE__)?window.__ILD_PORTAL_API_BASE__:'/api/portal'
};
const SYSTEM_CONFIG_DEFAULTS = Object.freeze({
  features: {
    enableLiveHrChat: true,
    enableNewsCcBcc: true,
    enableCardCcBcc: true,
    enableTicketCc: false,
    enableAiPersonalization: true,
    enableRestLock: true
  },
  sla: {
    standardWorkDays: 7,
    maxCalendarDays: 15,
    autoCloseDays: 3
  },
  security: {
    minPasswordLength: 8,
    requireComplexPassword: true,
    sessionTimeoutHours: 8,
    gdprRetentionMonths: 24,
    dualControlRequired: true,
    threatModelNotice: 'RBAC và Dual-Control thực thi ở tầng ứng dụng (API & giao diện). Khi triển khai vận hành thực tế, doanh nghiệp cần kết hợp mã hóa toàn đĩa, KMS và phân tách quyền truy cập hệ điều hành/máy chủ.'
  },
  storage: {
    maxImageMb: 8,
    maxPdfMb: 10,
    storageQuotaGb: 100,
    mode: 'cloud_payg'
  },
  company: {
    name: 'Công ty TNHH Cà phê iLD Việt Nam',
    hrPhone: '0274 3589 110',
    hrEmail: 'hr@ildcoffee.vn',
    hrHours: '08:00 - 17:00 (Thứ 2 - Thứ 6)',
    maintenanceBanner: ''
  },
  ai: {
    preferredProvider: 'gemini',
    azureDeployment: 'gpt-6-luna',
    azureDataZone: 'EU Data Zone',
    geminiModel: 'gemini-3.5-flash-lite',
    tauCosineReject: 0.65,
    rateLimitPerMin: 20,
    freeTierPolicyNotice: 'Gói Gemini miễn phí chỉ dùng cho dữ liệu giả lập/văn bản công khai. Vận hành dữ liệu thật bắt buộc dùng gói trả phí có DPA (Azure OpenAI trong tenant iLD hoặc Vertex AI trả phí).',
    roleDefaultStyles: {
      GENERAL_DIRECTOR: { length: 'short', tone: 'direct', format: 'bullets' },
      HR_MANAGER: { length: 'detailed', tone: 'formal', format: 'bullets' },
      HR_HANDLER: { length: 'detailed', tone: 'formal', format: 'bullets' },
      SUPER_ADMIN: { length: 'balanced', tone: 'direct', format: 'bullets' },
      DEPT_MANAGER: { length: 'balanced', tone: 'direct', format: 'bullets' },
      EMPLOYEE_FACTORY: { length: 'balanced', tone: 'friendly', format: 'bullets' },
      ENGINEER: { length: 'balanced', tone: 'friendly', format: 'bullets' },
      DIGITAL_ADMIN: { length: 'balanced', tone: 'friendly', format: 'bullets' }
    }
  }
});
if (typeof window !== 'undefined') window.SYSTEM_CONFIG_DEFAULTS = SYSTEM_CONFIG_DEFAULTS;
const storagePrefix = CUSTOMER_DEMO ? 'ild-together-customer-preview' : 'ild-together-demo';
const STORAGE = {data:storagePrefix+'-data',session:storagePrefix+'-session',prefs:storagePrefix+'-prefs',draft:storagePrefix+'-draft'};
  const DEMO_LOCK = false;
  const DEMO_BLOCKED_ACTIONS = new Set();
  const DEMO_BLOCKED_FORMS = new Set();
  const DAY = 86400000;
