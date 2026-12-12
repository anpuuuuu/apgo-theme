// Free-shipping variants (snippets/apgo-free-ship-variants, 2026-12-12).
// MY and SG: event-page cards show "Free shipping" only for listed variants;
// the v3 product page shows it only while a listed variant is selected; the
// cart bar unlocks for a listed variant and not for another variant of the
// same product. Test cart only, emptied at the end; no order is placed.
//
//   node qa/free-ship-variants.js
//   THEME_ID=188964503706 node qa/free-ship-variants.js   (staging)
const fs = require('fs');
const path = require('path');
const { url, THEME_ID, open, sleep, cart, cartPost, clearCart } = require('./lib');

const LIST = fs.readFileSync(path.join(__dirname, '../snippets/apgo-free-ship-variants.liquid'), 'utf8')
  .match(/echo '(,[\d,]+,)'/)[1];
const listed = (id) => LIST.includes(',' + id + ',');

const PAINT = '/products/apgo-car-paint-polish-cream-white-restorer';
const PAINT_FREE = 68487842627738; // 4th Anniversary Special Promotion (listed)
const PAINT_PLAIN = 46971396391066; // Car Paint Restorer Bottle (not listed)

async function goto(page, p, params) {
  const r = await page.goto(url(p, params), { waitUntil: 'load', timeout: 60000 });
  await sleep(1500);
  const body = await page.content();
  if (r.status() === 429 || /Verifying your connection/i.test(body)) throw new Error('rate limited / bot check — stop');
  return r;
}

async function run() {
  const fails = [];
  const ok = (cond, msg) => { console.log((cond ? '  ok   ' : '  FAIL ') + msg); if (!cond) fails.push(msg); };
  const { browser, page } = await open(process.env.DEVICE || 'desktop-chrome');
  const errors = [];
  page.on('pageerror', (e) => { if (!/tiktok|facebook|google/i.test(e.message)) errors.push(e.message); }); // blocked trackers are expected
  try {
    for (const country of ['MY', 'SG']) {
      console.log(`\n== ${country}`);

      // 1. Event page cards
      await goto(page, '/pages/4th-anniversary', { country });
      const cards = await page.$$eval('.apgo-event-listing-card', (els) => els.map((c) => ({
        vid: c.getAttribute('data-variant-id'),
        title: (c.querySelector('[class*="title"]') || {}).textContent?.trim().slice(0, 45),
        free: !!c.querySelector('.apgo-event-listing-card__free-ship'),
        color: c.querySelector('.apgo-event-listing-card__free-ship') && getComputedStyle(c.querySelector('.apgo-event-listing-card__free-ship')).color,
      })));
      ok(cards.length > 0, `event page has cards (${cards.length})`);
      for (const c of cards) ok(c.free === listed(c.vid), `card ${c.title} [${c.vid}] free=${c.free}${c.color ? ' ' + c.color : ''}`);

      // 2. v3 product page
      await goto(page, PAINT, { country, variant: PAINT_FREE });
      const shown = () => page.evaluate(() => {
        const el = document.querySelector('[data-apgo-cc-free-ship]');
        return !!(el && !el.hidden && el.offsetParent !== null);
      });
      ok(typeof (await page.evaluate(() => window.APGO_FREE_SHIP_VARIANTS)) === 'string', 'PDP has window.APGO_FREE_SHIP_VARIANTS');
      ok(await shown(), 'PDP: listed variant selected → line shown');
      await page.goto(url(PAINT, { country, variant: PAINT_PLAIN }), { waitUntil: 'load' }); await sleep(1500);
      ok(!(await shown()), 'PDP: other variant selected → line hidden');
      // switch with a chip click back to the listed variant
      const chip = await page.$(`[data-apgo-cc-option-input][value="4th Anniversary Special Promotion"]`);
      if (chip) {
        await page.evaluate((el) => { el.click(); el.dispatchEvent(new Event('change', { bubbles: true })); }, chip);
        await sleep(600);
        ok(await shown(), 'PDP: chip switch back → line shown');
      } else ok(false, 'PDP: chip for the listed variant found');

      // 3. Cart
      await clearCart(page);
      await cartPost(page, '/cart/add.js', { items: [{ id: PAINT_PLAIN, quantity: 1 }] });
      await goto(page, '/cart', { country });
      const t1 = await page.evaluate(async () => window.apgoFreeShippingTitle ? window.apgoFreeShippingTitle(await (await fetch('/cart.js')).json()) : 'NO_FN');
      const txt1 = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
      ok(t1 === null, `cart, plain variant only: JS title = ${t1}`);
      ok(!/free shipping with/i.test(txt1), 'cart, plain variant only: no "free shipping with"');
      await cartPost(page, '/cart/add.js', { items: [{ id: PAINT_FREE, quantity: 1 }] });
      await goto(page, '/cart', { country });
      const t2 = await page.evaluate(async () => window.apgoFreeShippingTitle ? window.apgoFreeShippingTitle(await (await fetch('/cart.js')).json()) : 'NO_FN');
      const txt2 = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
      ok(/Paint Restorer/.test(t2 || ''), `cart + listed variant: JS title = ${t2}`);
      const m = txt2.match(/[^.!]{0,40}free shipping with[^.!]{0,50}/i);
      ok(!!m, `cart + listed variant: server text "${m ? m[0].trim() : ''}"`);
      if (process.env.SHOTS) await page.screenshot({ path: path.join(__dirname, `out/free-ship-cart-${country}.png`) });
      await clearCart(page);
      const c = await cart(page);
      ok(c.item_count === 0, 'cart emptied');
    }
  } finally {
    try { await clearCart(page); } catch (_) {}
    await browser.close();
  }
  console.log(errors.length ? `\nJS errors:\n  ${errors.join('\n  ')}` : '\nno JS errors');
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed');
  process.exitCode = fails.length ? 1 : 0;
}

if (require.main === module) {
  console.log(`target: ${url('/')}${THEME_ID ? ' (preview theme ' + THEME_ID + ')' : ''}`);
  run().catch((e) => { console.error(e); process.exitCode = 1; });
}
module.exports = { run };
