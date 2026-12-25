const test = require('node:test');
const assert = require('node:assert/strict');
const { Element } = require('domhandler');
const { is } = require('css-select');
const { parse } = require('postcss');
const { loader } = require('./helpers.cjs');

// Match the actual injected selectors, including :has(), against the same
// role and data attributes React Native Web renders.
function hoverRules() {
  const { syncLiquidGloss } = loader()('./src/components/ui/liquidGloss.web.ts');
  const previous = global.document;
  let style;
  global.document = {
    documentElement: { dataset: {} },
    head: { appendChild: node => { style = node; } },
    getElementById: () => style,
    createElement: () => ({}),
  };
  try {
    syncLiquidGloss(false);
    const rules = [];
    parse(style.textContent).walkDecls('transform', declaration => {
      const rule = declaration.parent;
      if (rule.selector.endsWith('::before')) {
        rules.push([rule.selector.replace(/::before$/, ''), declaration.value]);
      }
    });
    return rules;
  } finally {
    if (previous === undefined) delete global.document;
    else global.document = previous;
  }
}

const rules = hoverRules();
function element(name, attributes = {}, parent = new Element('html', { 'data-liquid-gloss': 'light' })) {
  const node = new Element(name, attributes);
  node.parent = parent;
  parent.children.push(node);
  return node;
}

function fill(node, pointer = node) {
  const hovered = new Set();
  for (let current = pointer; current; current = current.parent) hovered.add(current);
  let value;
  for (const [selector, transform] of rules) {
    if (is(node, selector, { pseudos: { hover: el => hovered.has(el) } })) value = transform;
  }
  return value;
}

test('only actionable elements get a fill layer', () => {
  for (const node of [
    element('button'), element('a', { href: '/' }),
    element('div', { role: 'tab' }), element('div', { role: 'checkbox' }),
    element('div', { role: 'button', 'data-liquid-surface': 'true' }),
  ]) {
    assert.equal(fill(node, null), 'scaleX(0)');
    assert.equal(fill(node), 'scaleX(1)');
  }
  for (const node of [
    element('a'), element('tr', {}, element('tbody')), element('input'), element('select'),
    element('div', { tabindex: '0' }), element('div', { 'data-field-frame': 'true' }),
    element('div', { 'data-liquid-surface': 'true' }), element('div', { 'data-liquid-row': 'true', tabindex: '0' }),
    element('div', { role: 'button', 'data-liquid-backdrop': 'true' }),
    element('button', { disabled: '' }), element('button', { 'aria-busy': 'true' }),
    element('div', { role: 'button', 'aria-disabled': 'true' }),
  ]) assert.equal(fill(node), undefined, JSON.stringify(node.attribs));
});

test('a nested action owns the hover while a plain label belongs to its row', () => {
  const row = element('div', { role: 'button', 'data-liquid-row': 'true' });
  const action = element('button', {}, row);
  const icon = element('svg', {}, action);
  assert.equal(fill(row, element('span', {}, row)), 'scaleX(1)');
  assert.equal(fill(row, icon), 'scaleX(0)');
  assert.equal(fill(action, icon), 'scaleX(1)');
  assert.equal(fill(row, element('input', {}, row)), 'scaleX(0)');
  assert.equal(fill(row, element('button', { disabled: '' }, row)), 'scaleX(0)');
});
