const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const Module = require('node:module');

const loaded = new Module('memo-scroll-test.cjs');
loaded._compile(
  buildSync({
    entryPoints: ['src/memo-scroll.ts'],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
  }).outputFiles[0].text,
  'memo-scroll-test.cjs',
);
const { findScrollContainer, scrollMemo } = loaded.exports;

function makeEl({
  classes = [],
  hidden = false,
  display = 'block',
  overflowY = 'auto',
  scrollHeight = 1200,
  clientHeight = 400,
  rects = [{}],
  reducedMotion = false,
  children = [],
} = {}) {
  const calls = [];
  const doc = {
    defaultView: {
      getComputedStyle: target => ({ display: target._display, visibility: 'visible', overflowY: target._overflowY }),
      matchMedia: () => ({ matches: reducedMotion }),
    },
  };
  const el = {
    nodeType: 1,
    hidden,
    _display: display,
    _overflowY: overflowY,
    scrollHeight,
    clientHeight,
    scrollTop: 300,
    children,
    ownerDocument: doc,
    getClientRects: () => (hidden || display === 'none' ? [] : rects),
    matches: selector => selector.split(',').some(part => classes.includes(part.trim().replace(/^\./, ''))),
    scrollTo(opts) {
      calls.push(opts);
      this.scrollTop = opts.top;
    },
    _calls: calls,
  };
  return el;
}

function makeRoot(map, viewContent = null) {
  return {
    querySelectorAll: selector => map[selector] ?? [],
    querySelector: selector => (selector === '.view-content' ? viewContent : (map[selector]?.[0] ?? null)),
    children: viewContent ? [viewContent] : [],
  };
}

test('prefers visible Blo Editor scroller and scrolls smoothly to top and bottom', () => {
  const blo = makeEl({ classes: ['wysimark-editor-container'], scrollHeight: 2000, clientHeight: 500 });
  const root = makeRoot({ '.wysimark-editor-container': [blo] });
  assert.equal(findScrollContainer(root), blo);
  assert.equal(scrollMemo(root, 'bottom'), true);
  assert.deepEqual(blo._calls.at(-1), { top: 1500, behavior: 'smooth' });
  assert.equal(scrollMemo(root, 'top'), true);
  assert.deepEqual(blo._calls.at(-1), { top: 0, behavior: 'smooth' });
});

test('skips hidden Markdown source view and scrolls visible reading view instead', () => {
  const hiddenCm = makeEl({ classes: ['cm-scroller'], display: 'none' });
  const preview = makeEl({ classes: ['markdown-preview-view'], scrollHeight: 1600, clientHeight: 400, reducedMotion: true });
  const root = makeRoot({
    '.markdown-source-view .cm-scroller': [hiddenCm],
    '.markdown-preview-view': [preview],
  });
  assert.equal(findScrollContainer(root), preview);
  assert.equal(scrollMemo(root, 'bottom'), true);
  assert.deepEqual(preview._calls.at(-1), { top: 1200, behavior: 'auto' });
});

test('falls back to outermost scrollable container inside view-content and ignores chrome', () => {
  const bar = makeEl({ classes: ['glimmer-memo-bar'], overflowY: 'auto', scrollHeight: 500, clientHeight: 38 });
  const custom = makeEl({ classes: ['custom-scroller'], overflowY: 'scroll', scrollHeight: 900, clientHeight: 300 });
  const content = makeEl({ classes: ['view-content'], overflowY: 'hidden', scrollHeight: 300, clientHeight: 300, children: [bar, custom] });
  const root = makeRoot({}, content);
  assert.equal(findScrollContainer(root), custom);
  assert.equal(scrollMemo(root, 'top'), true);
  assert.equal(custom.scrollTop, 0);
});

test('returns false cleanly when no scroll container is present', () => {
  assert.equal(scrollMemo(null, 'top'), false);
  assert.equal(scrollMemo(makeRoot({}), 'bottom'), false);
});
