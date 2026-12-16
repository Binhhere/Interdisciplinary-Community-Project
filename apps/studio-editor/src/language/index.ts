import { createI18n } from 'vue-i18n';
import zh from 'view-ui-plus/dist/locale/zh-CN';
import en from 'view-ui-plus/dist/locale/en-US';
import US from './en.json';
import CN from './zh.json';
import VI from './vi.json';
import { getLocal, setLocal } from '@/utils/local';
import { LANG } from '@/config/constants/app';

const messages = {
  vi: Object.assign({}, US, en, VI),
  en: Object.assign({}, US, en),
  zh: Object.assign({}, CN, zh),
};

function getLocalLang() {
  let localLang = getLocal(LANG);
  if (!localLang || localLang === 'zh') {
    localLang = 'vi';
    setLocal(LANG, 'vi');
  }
  return localLang;
}
const lang = getLocalLang();

const i18n = createI18n({
  allowComposition: true,
  globalInjection: true,
  legacy: false,
  locale: lang,
  messages,
});

export default i18n;
export const t = (key: any) => {
  return i18n.global.t(key);
};
