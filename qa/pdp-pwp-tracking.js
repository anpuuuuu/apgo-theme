// Offline check of the PWP card events on v3 product pages
// (assets/apgo-pdp-pwp.js, rules in qa/tracking-spec.md). No network.
//
//   node qa/pdp-pwp-tracking.js
//
// apgo_pwp_view (half on screen for 1s, once), apgo_pwp_scroll_start /
// apgo_pwp_scroll_end (only when the row is wider than the screen, once each),
// apgo_pwp_add (each press, with its result). Each goes to GA4 and to Shopify
// customer events, without GA4's traffic-source names (2026-12-28).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const privacyScript = read('snippets/apgo-telemetry-privacy.liquid').match(/<script>([\s\S]*?)<\/script>/)[1];
const pwpScript = read('assets/apgo-pdp-pwp.js');
const RESERVED = ['source', 'medium', 'campaign', 'term', 'content', 'campaign_id', 'campaign_name',
  'campaign_source', 'campaign_medium', 'campaign_term', 'campaign_content'];

const TRIGGER = 9001; // the coating's product id
const CARD_W = 180;
const GAP = 10;

function page({ cards = 5, viewport = 400, gtagReady = true, pwpInCart = 0 } = {}) {
  const ga = [];
  const shopify = [];
  let timers = [];
  let now = 0;
  let frames = [];
  let observer = null;
  const cartLines = [{ product_id: TRIGGER, variant_id: 1, quantity: 1, properties: {} }];
  if (pwpInCart) cartLines.push({ product_id: 501, variant_id: 601, quantity: pwpInCart, properties: { _apgo_pwp_max: '2' } });

  const el = (attrs = {}) => ({
    attrs, handlers: {}, children: {}, disabled: false, textContent: '', hidden: false,
    classList: { toggle() {} },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    removeAttribute(k) { delete this.attrs[k]; },
    addEventListener(name, fn) { this.handlers[name] = fn; },
    querySelector(sel) { return (this.children[sel] || [])[0] || null; },
    querySelectorAll(sel) { return this.children[sel] || []; },
    closest(sel) { let e = this; while (e) { if (e.matchSel && e.matchSel.includes(sel)) return e; e = e.parent; } return null; },
  });

  const grid = el();
  grid.scrollLeft = 0;
  grid.clientWidth = viewport;
  grid.scrollWidth = cards * CARD_W + (cards - 1) * GAP;
  grid.getBoundingClientRect = () => ({ left: 0, right: viewport, width: viewport });

  const root = el({ 'data-product-id': String(TRIGGER), 'data-product-handle': 'titanium-set', 'data-market': 'MY' });
  const cardEls = Array.from({ length: cards }, (_, i) => {
    const card = el({
      'data-variant-id': String(601 + i), 'data-item-product-id': String(501 + i), 'data-max': '2',
      'data-title': `PWP ${i + 1}`, 'data-needs': String(TRIGGER), 'data-needs-variants': '',
    });
    card.matchSel = ['[data-apgo-pwp-card]'];
    card.getBoundingClientRect = () => {
      const left = i * (CARD_W + GAP) - grid.scrollLeft;
      return { left, right: left + CARD_W, width: CARD_W };
    };
    const btn = el();
    btn.matchSel = ['[data-apgo-pwp-add]'];
    btn.parent = card;
    card.children['[data-apgo-pwp-add]'] = [btn];
    card.children['[data-apgo-pwp-count]'] = [el()];
    return card;
  });
  root.children['[data-apgo-pwp-card]'] = cardEls;
  root.children['.apgo-pdp-pwp__grid'] = [grid];

  const document = {
    querySelector: (sel) => (sel === '[data-apgo-pdp-pwp]' ? root : null),
    addEventListener() {},
    dispatchEvent() {},
  };
  const win = {
    document, URL, JSON, Math, Object, Array, String, Number, Promise, console,
    location: { origin: 'https://store.invalid', pathname: '/products/titanium-set', href: 'https://store.invalid/products/titanium-set' },
    setTimeout: (fn, ms) => { const t = { fn, at: now + (ms || 0) }; timers.push(t); return timers.length; },
    clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].fn = null; },
    requestAnimationFrame: (fn) => { frames.push(fn); return frames.length; },
    IntersectionObserver: class {
      constructor(cb) { this.cb = cb; observer = this; this.on = false; }
      observe() { this.on = true; }
      disconnect() { this.on = false; }
    },
    CustomEvent: class {},
    Shopify: { analytics: { publish: (name, data) => { shopify.push({ name, data }); return Promise.resolve(); } } },
    apgoSyncCartUi() {},
    apgoShowCartToast() {},
    apgoShowCartErrorToast() {},
    fetch: (url, init) => {
      if (url === '/cart/add.js') {
        const item = JSON.parse(init.body).items[0];
        cartLines.push({ product_id: 0, variant_id: item.id, quantity: 1, properties: item.properties });
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ item_count: cartLines.length, items: cartLines.map((l) => ({ ...l })) }) });
    },
  };
  if (gtagReady) win.gtag = (type, name, params) => { if (type === 'event') ga.push({ name, params }); };
  win.window = win;
  vm.createContext(win);
  vm.runInContext(privacyScript, win);
  vm.runInContext(pwpScript, win);

  const settle = () => new Promise((r) => setImmediate(r));
  return {
    ga, shopify, win, grid, cardEls,
    see: (ratio) => observer.on && observer.cb([{ isIntersecting: ratio > 0, intersectionRatio: ratio }]),
    tick: (ms) => {
      now += ms;
      const due = timers.filter((t) => t.fn && t.at <= now);
      due.forEach((t) => { const fn = t.fn; t.fn = null; fn(); });
    },
    swipeTo: (left, type = 'touch') => {
      grid.handlers.pointerdown({ pointerType: type });
      grid.scrollLeft = left;
      grid.handlers.scroll();
      const run = frames; frames = []; run.forEach((fn) => fn());
    },
    press: async (i) => {
      const btn = cardEls[i].children['[data-apgo-pwp-add]'][0];
      root.handlers.click({ target: btn });
      for (let n = 0; n < 10; n += 1) await settle();
    },
    settle,
    names: () => ga.map((e) => e.name),
  };
}

async function run() {
  const results = [];
  const check = (detail, fn) => {
    try { fn(); results.push({ ok: true, detail }); } catch (error) { results.push({ ok: false, detail: `${detail}：${error.message}` }); }
  };

  const p = page();
  await p.settle();
  p.see(0.6);
  p.tick(500);
  p.see(0.2);
  p.tick(1000);
  check('PWP 区出现不到 1 秒就离开：不送 apgo_pwp_view', () => assert.deepEqual(p.names(), []));
  p.see(0.6);
  p.tick(1000);
  check('PWP 区一半以上停 1 秒：送 apgo_pwp_view，带主商品、市场、卡片数、看得到几张', () => {
    const view = p.ga.find((e) => e.name === 'apgo_pwp_view');
    assert.ok(view, 'no apgo_pwp_view');
    assert.equal(view.params.section_id, 'pdp_pwp');
    assert.equal(view.params.product_id, String(TRIGGER));
    assert.equal(view.params.product_handle, 'titanium-set');
    assert.equal(view.params.market, 'MY');
    assert.equal(view.params.cards_total, 5);
    assert.equal(view.params.cards_visible, 2);
  });
  p.see(0.6);
  p.tick(2000);
  check('apgo_pwp_view 每次浏览只送一次', () => assert.equal(p.names().filter((n) => n === 'apgo_pwp_view').length, 1));

  p.swipeTo(3);
  check('只动了 3px（手指抖动）：不算开始滑', () => assert.ok(!p.names().includes('apgo_pwp_scroll_start')));
  p.swipeTo(120);
  p.swipeTo(200);
  check('手指横向滑：送一次 apgo_pwp_scroll_start，input_method=swipe', () => {
    const starts = p.ga.filter((e) => e.name === 'apgo_pwp_scroll_start');
    assert.equal(starts.length, 1);
    assert.equal(starts[0].params.input_method, 'swipe');
    assert.ok(!p.names().includes('apgo_pwp_scroll_end'), 'end sent too early');
  });
  p.swipeTo(540);
  p.swipeTo(100);
  p.swipeTo(540);
  check('最后一张卡露出大半：送一次 apgo_pwp_scroll_end（来回滑不重复）', () => {
    assert.equal(p.names().filter((n) => n === 'apgo_pwp_scroll_end').length, 1);
  });

  await p.press(1);
  check('按 + Add 成功：apgo_pwp_add 带第几张卡、Google 格式 item_id、result=added', () => {
    const add = p.ga.find((e) => e.name === 'apgo_pwp_add');
    assert.ok(add, 'no apgo_pwp_add');
    assert.equal(add.params.card_position, 2);
    assert.equal(add.params.item_id, 'shopify_ZZ_502_602');
    assert.equal(add.params.item_name, 'PWP 2');
    assert.equal(add.params.result, 'added');
  });
  check('每个事件也送 Shopify 自订事件，内容跟 GA4 一样', () => {
    assert.deepEqual(p.shopify.map((e) => e.name), p.names());
    assert.deepEqual(p.shopify.map((e) => e.data), p.ga.map((e) => e.params));
  });
  check('送出的参数没有 GA4 来源字段（source / campaign_id 等）', () => {
    const leaked = p.ga.filter((e) => RESERVED.some((k) => k in e.params) || Object.keys(e.params).some((k) => /^(google_|ga_|firebase_)/.test(k)));
    assert.deepEqual(leaked.map((e) => e.name), []);
  });
  check('事件名都在 40 字元内、参数不超过 25 个', () => {
    p.ga.forEach((e) => {
      assert.ok(e.name.length <= 40, e.name);
      assert.ok(Object.keys(e.params).length <= 25, e.name);
    });
  });

  const full = page({ pwpInCart: 2 });
  await full.settle();
  const fullBtn = full.cardEls[0].children['[data-apgo-pwp-add]'][0];
  fullBtn.disabled = false; // another tab filled the limit after this page rendered
  await full.press(0);
  check('已到上限还按：apgo_pwp_add 的 result=limit', () => {
    const add = full.ga.find((e) => e.name === 'apgo_pwp_add');
    assert.ok(add, 'no apgo_pwp_add');
    assert.equal(add.params.result, 'limit');
  });

  const fits = page({ cards: 2 });
  await fits.settle();
  fits.swipeTo(30, 'mouse');
  check('卡片没超出画面（不能滑）：不送滑动事件', () => {
    assert.ok(!fits.names().some((n) => n.startsWith('apgo_pwp_scroll')));
  });

  const late = page({ gtagReady: false });
  await late.settle();
  late.see(1);
  late.tick(1000);
  check('GA4 还没载入：Shopify 事件照送，GA4 事件先排队', () => {
    assert.deepEqual(late.shopify.map((e) => e.name), ['apgo_pwp_view']);
    assert.deepEqual(late.ga, []);
  });
  late.win.gtag = (type, name, params) => { if (type === 'event') late.ga.push({ name, params }); };
  late.tick(500);
  check('GA4 载入后补送排队的事件', () => assert.deepEqual(late.names(), ['apgo_pwp_view']));

  return results;
}

module.exports = { run };
if (require.main === module) {
  run().then((r) => {
    r.forEach((i) => console.log(`${i.ok ? 'PASS' : 'FAIL'} ${i.detail}`));
    process.exit(r.every((i) => i.ok) ? 0 : 1);
  });
}
