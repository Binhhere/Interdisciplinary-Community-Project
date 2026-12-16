const fs = require('fs');
const path = require('path');

const htmlPath = path.join(__dirname, '..', '..', 'apps', 'portal', 'index.demo.html');
const content = fs.readFileSync(htmlPath, 'utf8');

const scriptMatch = content.match(/<script>([\s\S]*?)<\/script>/);
if (!scriptMatch) {
  console.error('No script tag found in index.demo.html');
  process.exit(1);
}

const scriptCode = scriptMatch[1];

const mockEl = () => ({
  style: { setProperty: () => {} },
  setAttribute: () => {},
  classList: { add: () => {}, remove: () => {}, toggle: () => {} },
  append: () => {},
  appendChild: () => {},
  innerHTML: '',
  outerHTML: '',
  querySelector: () => mockEl(),
  querySelectorAll: () => []
});

global.window = global;
global.window.addEventListener = () => {};
global.window.crypto = {
  getRandomValues: (arr) => arr.map(() => Math.floor(Math.random() * 256))
};
global.window.matchMedia = () => ({ matches: false, addEventListener: () => {} });
global.document = {
  title: '',
  documentElement: {
    dataset: {},
    style: { setProperty: () => {} },
    setAttribute: () => {},
    classList: { add: () => {}, remove: () => {}, toggle: () => {} }
  },
  addEventListener: () => {},
  querySelector: () => mockEl(),
  querySelectorAll: () => [],
  createElement: (tag) => {
    let _text = '';
    return {
      style: { setProperty: () => {} },
      setAttribute: () => {},
      classList: { add: () => {}, remove: () => {}, toggle: () => {} },
      append: () => {},
      appendChild: () => {},
      set textContent(v) { _text = v; },
      get textContent() { return _text; },
      get innerHTML() { return _text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    };
  },
  getElementById: () => mockEl()
};
global.localStorage = {
  _data: {},
  getItem(k) { return this._data[k] || null; },
  setItem(k, v) { this._data[k] = v; },
  removeItem(k) { delete this._data[k]; }
};
global.location = { hash: '#home' };
global.navigator = { clipboard: {} };

const vm = require('vm');

try {
  vm.runInThisContext(scriptCode);
  const tests = runLogicTests();
  console.log('==================================================');
  console.log('  iLD Together — Prototype Automated Test Suite  ');
  console.log('==================================================');
  const passedCount = tests.filter(t => t.passed).length;
  console.log(`Passed: ${passedCount} / ${tests.length} tests (${Math.round(passedCount/tests.length*100)}%)`);
  console.log('--------------------------------------------------');
  tests.forEach((t, i) => {
    console.log(`  ${t.passed ? '✓ [PASS]' : '✗ [FAIL]'} Test ${String(i+1).padStart(2, '0')}: ${t.name}`);
  });
  console.log('==================================================');
  if (passedCount !== tests.length) {
    process.exit(1);
  }
  process.exit(0);
} catch (err) {
  console.error('Execution error during test verification:', err);
  process.exit(1);
}
