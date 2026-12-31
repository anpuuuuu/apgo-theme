// Free-shipping variants (snippets/apgo-free-ship-variants, 2026-12-12).
// MY and SG: event-page cards show "Free shipping" only for listed variants;
// the v3 product page shows nothing (removed 2026-12-12); the cart bar unlocks for a listed variant and not for another variant of the
// same product. Test cart only, emptied at the end; no order is placed.
//
//   node qa/free-ship-variants.js
//   THEME_ID=188964503706 node qa/free-ship-variants.js   (staging)
//   COUNTRIES=SG SKIP_PDP=1 node qa/free-ship-variants.js   (fewer requests after a 429)
const fs = require('fs');
const path = require('path');
const { url, THEME_ID, open, sleep, cart, cartPost, clearCart } = require('./lib');

const LIST = fs.readFileSync(path.join(__dirname, '../snippets/apgo-free-ship-variants.liquid'), 'utf8')
  .match(/echo '(,[\d,]+,)'/)[1];
const listed = (id) => LIST.includes(',' + id + ',');

const PAINT = '/products/apgo-car-paint-polish-cream-white-restorer';
const PAINT_FREE = 68487842627738; // 4th Anniversary Special Promotion (listed)
const PAINT_PLAIN = 46971396391066; // Car Paint Restorer Bottle (not listed)
// SG-only variants added to the AIOD rule and the list on 2026-12-16
const SG_ONLY = [[68488736538778, /Oil Film/], [68504940740762, /Prewash|Iron|Bundle/i]];
// Taken off free shipping by the owner (AIOD and the list), 2026-12-31
const REMOVED = [68489429942426]; // APGO Car Interior Bundle — Interior Essential Set

async function goto(page, p, params) {
  let r;
  try {
    r = await page.goto(url(p, params), { waitUntil: 'load', timeout: 60000 });
  } catch (e) {
    // AIOD reloads /cart after a cart change, which can abort our navigation
    if (!/ERR_ABORTED/.test(e.message)) throw e;
    await sleep(3000);
    r = await page.goto(url(p, params), { waitUntil: 'load', timeout: 60000 });
  }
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
    for (const country of (process.env.COUNTRIES || 'MY,SG').split(',')) {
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

      // 2. v3 product page: no free-shipping line (owner had it taken off, 2026-12-12)
      if (!process.env.SKIP_PDP) {
        await goto(page, PAINT, { country, variant: PAINT_FREE });
        ok(!(await page.$('[data-apgo-cc-free-ship]')), 'PDP: no free-shipping line under the price');
      }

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
      for (const vid of REMOVED) {
        await clearCart(page);
        await cartPost(page, '/cart/add.js', { items: [{ id: vid, quantity: 1 }] });
        await goto(page, '/cart', { country });
        const t = await page.evaluate(async () => window.apgoFreeShippingTitle ? window.apgoFreeShippingTitle(await (await fetch('/cart.js')).json()) : 'NO_FN');
        const txt = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
        ok(!listed(vid) && t === null && !/free shipping with/i.test(txt), `cart, removed variant ${vid} only: JS title = ${t}, no "free shipping with"`);
      }
      if (country === 'SG') {
        for (const [vid, re] of SG_ONLY) {
          await clearCart(page);
          await cartPost(page, '/cart/add.js', { items: [{ id: vid, quantity: 1 }] });
          await goto(page, '/cart', { country });
          const t = await page.evaluate(async () => window.apgoFreeShippingTitle ? window.apgoFreeShippingTitle(await (await fetch('/cart.js')).json()) : 'NO_FN');
          ok(listed(vid) && re.test(t || ''), `cart, SG-only listed variant ${vid}: JS title = ${t}`);
        }
      }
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
