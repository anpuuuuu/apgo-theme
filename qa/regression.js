// Regression list (qa/README.md): every bug we fixed once gets a check here,
// so a later change cannot quietly bring it back. Read-only for the store:
// carts are test carts in throwaway browser sessions, no order is placed.
//   node regression.js            all checks
//   node regression.js R5 R6      only these
// Checks tied to a campaign say so in `until`; delete them when it ends.
const fs = require('fs');
const path = require('path');
const { url, THEME_ID, open, sleep, cart, cartPost, clearCart, stickyGap, layout } = require('./lib');

const OUT = path.join(__dirname, 'out', 'regression');
fs.mkdirSync(OUT, { recursive: true });

// An everyday product that stays on sale in both markets (was Pocket-Friendly Deals until 2026-11-23).
const EVERYDAY = '/products/apgo-atomic-car-nano-coating-standard';

async function goto(page, pathname, params) {
  const resp = await page.goto(url(pathname, params), { waitUntil: 'load', timeout: 60000 });
  await sleep(1500);
  return resp;
}

const CHECKS = [
  {
    id: 'R13',
    title: '购物车删除：快速/慢速响应、失败恢复、同规格拆行、抽屉同步（实际主题模块，本地模拟 API）',
    async run() { return require('./cart-row-removal').run(); },
  },
  {
    id: 'R12',
    title: '购物车加购条（主题设定选商品）：条件加购、移除联动、重复请求、MY/SG、倒计时和失败恢复（本地模拟）',
    async run() { return require('./aurora-pwp').run(); },
  },
  {
    id: 'R14',
    title: '限购只来自商品标签和主题设定，代码里没有写死商品（本地）',
    async run() { return require('./order-limits').run(); },
  },
  {
    id: 'R15',
    title: '活动追踪：商品编号用 Google 格式、点过的 banner 记进购物车属性、闲置后不送离开事件（本地）',
    async run() { return require('./campaign-tracking').run(); },
  },
  {
    id: 'R1',
    title: '手机往下滑后，跑马灯紧贴 header（867fa0e）',
    async run() {
      const out = [];
      for (const device of ['iphone15-safari', 'android-chrome']) {
        for (const p of ['/', '/pages/clearance-sale', '/collections/all']) {
          const { browser, page } = await open(device);
          await goto(page, p);
          const g = await stickyGap(page);
          await browser.close();
          if (g.skipped) out.push({ ok: true, detail: `${device} ${p}: 略过（${g.skipped}）` });
          else out.push({ ok: Math.abs(g.gap) <= 1, detail: `${device} ${p}: 缝 ${g.gap}px` });
        }
      }
      return out;
    },
  },
  {
    id: 'R2',
    title: '洗衣精页手机选单横排是米色底、字看得到（05d3a77）',
    async run() {
      const { browser, page } = await open('iphoneSE-safari');
      // Everyday laundry product on the apgo-v1s-plus template (the old promo product is a draft since 11.11).
      await goto(page, '/products/' + encodeURIComponent('apgo-laundry-detergent-oceans海洋晨曦-copy'));
      const r = await page.evaluate(() => {
        const row = document.querySelector('.apgo-menu-row');
        const link = document.querySelector('.apgo-menu-row__link:not(.apgo-menu-row__link--hot)');
        return row && { bg: getComputedStyle(row).backgroundColor, color: link && getComputedStyle(link).color };
      });
      await page.screenshot({ path: path.join(OUT, 'R2.png') });
      await browser.close();
      if (!r) return { ok: false, detail: '找不到选单横排' };
      return { ok: r.bg === 'rgb(246, 241, 231)' && r.color !== r.bg, detail: `底 ${r.bg}，字 ${r.color}` };
    },
  },
  {
    id: 'R3',
    title: 'iPad 的 All Products 分类列不被切掉、整页不横向超出（05d3a77）',
    async run() {
      const out = [];
      for (const [w, h] of [[768, 1024], [820, 1180], [1024, 768]]) {
        const { browser, page } = await open('ipad-safari', { viewport: { width: w, height: h } });
        await goto(page, '/collections/all');
        const r = await page.evaluate(() => {
          const first = document.querySelector('[class*="ai-secondary-menu__list-"] a');
          const vw = innerWidth;
          return { firstLeft: first ? Math.round(first.getBoundingClientRect().left) : null, overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - vw };
        });
        await browser.close();
        out.push({ ok: r.firstLeft !== null && r.firstLeft >= 0 && r.overflow <= 1, detail: `${w}x${h}: 第一个分类 left=${r.firstLeft}，超出 ${r.overflow}px` });
      }
      return out;
    },
  },
  {
    id: 'R7',
    title: '马来西亚：购物车能进到结帐页（不下单）',
    async run() {
      const { browser, page } = await open('android-chrome');
      await goto(page, '/');
      const product = await page.evaluate(async (h) => (await fetch(h + '.js')).json(), EVERYDAY);
      const v = product.variants.find((x) => x.available);
      await cartPost(page, '/cart/add.js', { items: [{ id: v.id, quantity: 1 }] });
      await goto(page, '/cart');
      const btn = page.locator('button[name="checkout"]:visible').first();
      let ok = false;
      let detail = '';
      try {
        await btn.click();
        await page.waitForURL(/\/checkouts\//, { timeout: 45000 });
        await page.waitForLoadState('load');
        await sleep(3000);
        const text = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
        ok = /Contact|Delivery|Payment/.test(text) && !/not available|unavailable/i.test(text);
        detail = '结帐页金额 ' + ((text.match(/(RM|MYR)\s?[\d.,]+/) || ['（没读到）'])[0]);
        await page.screenshot({ path: path.join(OUT, 'R7.png') });
      } catch (e) {
        detail = String(e.message).split('\n')[0].slice(0, 160);
      }
      await goto(page, '/');
      await clearCart(page);
      await browser.close();
      return { ok, detail };
    },
  },
  {
    id: 'R8',
    title: '新加坡运送天数都是 3–5 天，没有旧的 5–7 天（e7a68d1）',
    async run() {
      const out = [];
      const { browser, page } = await open('desktop-chrome');
      for (const p of ['/', '/pages/clearance-sale', EVERYDAY, '/products/' + encodeURIComponent('apgo-laundry-detergent-oceans海洋晨曦-copy')]) {
        await goto(page, p, { country: 'SG' });
        const text = await page.evaluate(() => document.body.innerText);
        const old = text.match(/5\s*[-–~]\s*7\s*(business|working)?\s*days?/i);
        const now = /3\s*[-–~]\s*5\s*(business|working)?\s*days?/i.test(text);
        out.push({ ok: !old && now, detail: `${p}: ${old ? '还有「' + old[0] + '」' : now ? '显示 3–5 天' : '找不到 3–5 天'}` });
      }
      await browser.close();
      return out;
    },
  },
  {
    id: 'R16',
    title: 'v3 商品页：图片 alt 标 [MY]/[SG] 的只在该市场出现，选规格跳到该规格的图（17aee83、c6fde14）',
    async run() {
      // Tagged 2026-12-02: Car Paint Restorer's "Buy 2 Free 2" image [MY];
      // Glass Oil Film Remover's "Buy 2 Free 2" [MY] and "Buy 2 Free 1" [SG].
      // If no image on a product is tagged any more, the hiding part passes with a note.
      const PRODUCTS = {
        'Paint Restorer': '/products/apgo-car-paint-polish-cream-white-restorer',
        'Oil Film': '/products/apgo-car-windshield-oil-film-remover-perfect-glass-restorer',
      };
      const out = [];
      for (const [name, P] of Object.entries(PRODUCTS)) for (const c of ['MY', 'SG']) {
        const { browser, page } = await open('desktop-chrome');
        await goto(page, '/', { country: c });
        await goto(page, P);
        const r = await page.evaluate(async (here) => {
          const p = await (await fetch(location.pathname + '.js')).json();
          const other = p.media.filter((m) => /^\[(MY|SG)\]/i.test(m.alt || '') && !(m.alt || '').toUpperCase().startsWith('[' + here + ']'));
          const html = document.documentElement.outerHTML;
          // With the slash, OilFilm.jpg does not match SGOilFilm.jpg.
          const leaked = other.filter((m) => html.includes('/' + (m.src || m.preview_image.src).split('/').pop().split('?')[0]));
          const slides = [...document.querySelectorAll('#apgoCarouselTrack .apgo-carousel-slide')];
          const counter = document.querySelector('[data-apgo-slide-counter] span:last-child');
          const wrong = [];
          const chips = [...document.querySelectorAll('.apgo-cc-pdp__chip')];
          for (const [ci, chip] of chips.entries()) {
            // Tapping the option already chosen does nothing, so switch away first.
            if (chips.length > 1) {
              chips[(ci + 1) % chips.length].click();
              await new Promise((res) => setTimeout(res, 400));
            }
            chip.click();
            await new Promise((res) => setTimeout(res, 600));
            const id = window.currentVariantId;
            const v = p.variants.find((x) => x.id === id);
            const want = v && v.featured_media && String(v.featured_media.id);
            const at = slides[window.apgoCarousel ? window.apgoCarousel.currentIndex : -1];
            if (want && (!at || at.getAttribute('data-media-id') !== want)) wrong.push(chip.textContent.trim());
          }
          return {
            tagged: other.length, leaked: leaked.length, slides: slides.length,
            ids: slides.every((s) => s.hasAttribute('data-media-id')),
            counter: counter ? Number(counter.textContent) : slides.length, wrong,
          };
        }, c);
        await browser.close();
        const at = `${name} ${c}`;
        out.push({ ok: r.leaked === 0, detail: `${at}: 另一市场的图 ${r.tagged} 张${r.tagged ? '，页面上出现 ' + r.leaked + ' 张' : '（没有标记，略过）'}` });
        out.push({ ok: r.ids && r.counter === r.slides, detail: `${at}: ${r.slides} 张图都有 data-media-id=${r.ids}，计数 ${r.counter}` });
        out.push({ ok: r.wrong.length === 0, detail: `${at}: 选规格跳图${r.wrong.length ? '错：' + r.wrong.join('、') : '都对'}` });
      }
      return out;
    },
  },
  {
    id: 'R17',
    title: 'v3 商品页 Variation 文字：选规格显示后台同位置的那段，中间有规格只在另一市场卖时总表不列它（2026-12-02）',
    async run() {
      // Oil Film Remover: 4th Anniversary is MY-only, Year End SG-only, Bundle sold in neither.
      // Paint Restorer: 4th Anniversary MY-only, Bundle SG-only.
      const PRODUCTS = {
        'Oil Film': '/products/apgo-car-windshield-oil-film-remover-perfect-glass-restorer',
        'Paint Restorer': '/products/apgo-car-paint-polish-cream-white-restorer',
      };
      const out = [];
      for (const [name, P] of Object.entries(PRODUCTS)) for (const c of ['MY', 'SG']) {
        const { browser, page } = await open('desktop-chrome');
        await goto(page, '/', { country: c });
        await goto(page, P);
        const r = await page.evaluate(async () => {
          const wait = (ms) => new Promise((res) => setTimeout(res, ms));
          const j = await (await fetch(location.pathname + '.json')).json();
          const pos = {};
          j.product.variants.forEach((v) => { pos[v.id] = v.position; });
          const srcEl = document.querySelector('[data-apgo-cc-variation-source]');
          if (!srcEl) return { skip: '没有 Variation 文字' };
          const heads = JSON.parse(srcEl.textContent).replace(/\r\n?/g, '\n').trim().split(/\n\s*\n/)
            .map((s) => s.trim()).filter(Boolean).map((s) => s.split('\n')[0].trim());
          const root = document.querySelector('[data-apgo-cc-variation-sections]');
          for (let i = 0; i < 30 && getComputedStyle(root).visibility === 'hidden'; i++) await wait(100);
          const wrong = [];
          const chips = [...document.querySelectorAll('.apgo-cc-pdp__chip')];
          for (const [ci, chip] of chips.entries()) {
            if (chips.length > 1) { chips[(ci + 1) % chips.length].click(); await wait(300); }
            chip.click();
            await wait(300);
            const want = heads[pos[window.currentVariantId] - 1];
            const act = document.querySelector('.apgo-cc-pdp__variation-section.is-active');
            const got = act && act.innerText.split('\n')[0].trim();
            if (want && got !== want) wrong.push(`${chip.textContent.trim()} 显示「${got}」`);
          }
          const sold = Object.values(pos);
          const gap = Math.max(...sold) > sold.length;
          const wantLead = gap ? heads.filter((h, i) => sold.includes(i + 1)) : heads;
          const lead = document.querySelector('.apgo-lead-variation__body');
          const gotLead = lead ? lead.innerText.split(/\n\s*\n/).map((s) => s.trim().split('\n')[0].trim()).filter(Boolean) : [];
          return { wrong, wantLead, gotLead, visible: getComputedStyle(root).visibility };
        });
        await browser.close();
        const at = `${name} ${c}`;
        if (r.skip) { out.push({ ok: true, detail: `${at}: ${r.skip}，略过` }); continue; }
        out.push({ ok: r.wrong.length === 0 && r.visible !== 'hidden', detail: `${at}: 选规格显示的段落${r.wrong.length ? '错：' + r.wrong.join('、') : '都对'}${r.visible === 'hidden' ? '，文字一直没显示' : ''}` });
        out.push({ ok: JSON.stringify(r.wantLead) === JSON.stringify(r.gotLead), detail: `${at}: 总表 ${r.gotLead.join(' | ')}${JSON.stringify(r.wantLead) === JSON.stringify(r.gotLead) ? '' : '（应为 ' + r.wantLead.join(' | ') + '）'}` });
      }
      return out;
    },
  },
  {
    id: 'R18',
    title: '活动页的 Add to cart 加购后，订单属性 apgo_promo_clicked 记下是哪个区块（banner 和商品列各测一个，2026-12-03）',
    until: 'Year End 活动页下架',
    async run() {
      const out = [];
      for (const c of ['MY', 'SG']) {
        const { browser, page } = await open('desktop-chrome');
        await goto(page, '/pages/year-end-mega-celebration', { country: c });
        const picks = await page.evaluate(() => {
          const first = (sel) => [...document.querySelectorAll(sel)].find((b) => !b.disabled);
          return [first('.apgo-event-linked-banner-zone__button--add'), first('.apgo-event-listing-card__btn--add')]
            .filter(Boolean)
            .map((b) => {
              const block = b.closest('[data-apgo-campaign-section]');
              b.setAttribute('data-qa-pick', block.getAttribute('data-section-id'));
              return { section: block.getAttribute('data-section-id'), want: block.getAttribute('data-promotion-id') + '_add' };
            });
        });
        for (const pick of picks) {
          await page.click(`[data-qa-pick="${pick.section}"]`);
          await sleep(3000);
        }
        const got = ((await cart(page)).attributes || {}).apgo_promo_clicked || '';
        await clearCart(page);
        await browser.close();
        if (!picks.length) { out.push({ ok: false, detail: `${c}: 页面上找不到 Add to cart 按钮` }); continue; }
        for (const pick of picks) {
          out.push({ ok: got.split(', ').includes(pick.want), detail: `${c} ${pick.section}: ${got.split(', ').includes(pick.want) ? '记下 ' + pick.want : '没记到（属性是「' + got + '」）'}` });
        }
      }
      return out;
    },
  },
  {
    id: 'R19',
    title: 'FAQ 分类跳转、重载和直接打开链接均避开吸顶栏',
    async run() {
      const out = [];
      for (const device of ['desktop-chrome', 'android-chrome', 'iphone15-safari']) {
        const { browser, page } = await open(device);
        try {
          await goto(page, '/pages/faq', { country: 'MY' });
          const mobile = device !== 'desktop-chrome';
          if (mobile) await page.locator('[data-faq-menu-trigger]').click();
          const nav = mobile ? '[data-faq-drawer-link]' : '[data-faq-desktop-link]';
          await page.locator(nav + '[href$="-application-maintenance"]').click();
          const deepLink = page.url();
          for (const action of ['click', 'reload', 'direct']) {
            if (action === 'reload') await page.reload({ waitUntil: 'load' });
            if (action === 'direct') {
              await page.goto('about:blank');
              await page.goto(deepLink, { waitUntil: 'load' });
            }
            await sleep(1000);
            const r = await page.evaluate(() => {
              const group = document.querySelector('[data-faq-group][id$="-application-maintenance"]');
              const bars = document.querySelectorAll('#header-group > .header-section, #shopify-section-free-shipping-popup');
              const bottom = Math.max(0, ...Array.from(bars, el => el.getBoundingClientRect().bottom));
              const top = group.querySelector('.apgo-faq__group-title').getBoundingClientRect().top;
              const active = document.querySelector('[data-faq-desktop-link].is-active');
              const closed = document.querySelector('[data-faq-menu-trigger]').getAttribute('aria-expanded') === 'false';
              return { gap: Math.round(top - bottom), active: active?.hash === '#' + group.id && location.hash === active.hash, closed };
            });
            const ok = r.active && r.closed && r.gap >= 8 && r.gap <= 16;
            out.push({ ok, detail: `${device} ${action}: gap=${r.gap}px, active=${r.active}, closed=${r.closed}` });
          }
        } finally {
          await browser.close();
        }
      }
      return out;
    },
  },
  {
    id: 'R20',
    title: 'FAQ 比较表保留 Aurora 说明，转往分类时明确标注目的地',
    async run() {
      const out = [];
      for (const country of ['MY', 'SG']) {
        const { browser, page } = await open('android-chrome');
        try {
          await goto(page, '/pages/faq', { country });
          await page.locator('#faq-q-qa_8LkRDQ').click();
          const link = page.locator('.apgo-faq__links--list a').filter({ hasText: 'Aurora' });
          const href = await link.getAttribute('href');
          const text = await link.innerText();
          const label = await link.locator('.apgo-faq__fallback').allTextContents();
          const ok = country === 'SG'
            ? href === '/collections/atomic-coating-series' && label[0] === 'View available coatings in Singapore'
            : href === '/products/apgo-aurora-car-nano-coating-premium' && label.length === 0;
          out.push({ ok: ok && text.includes('Deep gloss') && !(await layout(page)).overflow, detail: `${country}: ${href} ${label.join(' ')}` });
        } finally {
          await browser.close();
        }
      }
      return out;
    },
  },
  {
    id: 'R9',
    title: '清仓页对新加坡开放（10/8 重新开放）',
    async run() {
      const { browser, page } = await open('desktop-chrome');
      const resp = await goto(page, '/pages/clearance-sale', { country: 'SG' });
      const r = await layout(page);
      await browser.close();
      return { ok: resp.status() === 200 && r.headerVisible, detail: `HTTP ${resp.status()}` };
    },
  },
];

(async () => {
  const only = process.argv.slice(2).map((s) => s.toUpperCase());
  const results = [];
  console.log(`对象：${url('/')}${THEME_ID ? '（预览主题 ' + THEME_ID + '）' : ''}\n`);
  for (const c of CHECKS) {
    if (only.length && !only.includes(c.id)) continue;
    let items;
    try {
      const r = await c.run();
      items = Array.isArray(r) ? r : [r];
    } catch (e) {
      items = [{ ok: false, detail: '执行出错：' + String(e.message).split('\n')[0].slice(0, 160) }];
    }
    const ok = items.every((i) => i.ok);
    results.push({ id: c.id, title: c.title, until: c.until, ok, items });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${c.id} ${c.title}${c.until ? '（' + c.until + '后删）' : ''}`);
    for (const i of items) console.log(`     ${i.ok ? '✓' : '✗'} ${i.detail}`);
  }
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 1));
  const failed = results.filter((r) => !r.ok).length;
  console.log(failed ? `\n${failed} 项失败（截图在 qa/out/regression）` : '\n全部通过');
  process.exit(failed ? 1 : 0);
})();
