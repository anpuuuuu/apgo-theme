// 4th Anniversary page discounts, checked in a live test cart (2026-12-17).
// - AIOD "4th Anniversary Coating PWP" + "4th Anniversary CoatingPWP" (qa/aiod-4th-anniversary-coating-pwp.md)
// - Shopify "4th Anniversary Detergent ..." automatic discounts (MY only)
// Runs from /pages/contact: on /cart, AIOD reloads the page after every cart change.
// Test cart only, emptied after every case; no order is placed.
//
//   node qa/anniv-discounts.js              all cases
//   node qa/anniv-discounts.js appreciation only cases whose name contains the word
const { url, open, sleep, cart, cartPost, clearCart } = require('./lib');

const V = {
  titanium: 68487510917274, glaze: 68487225082010, aurora: 68488981184666,
  glassSetAnniv: 68487562920090, // Oil Film + Quartz set, "4th Year Anniversary Promotion"
  appreciation: 68876919701658, // 4th Anniversary Appreciation Bundle (12/17), MY RM238 / SG $88
  glassHardSet: 46971481260186, interior: 68489429942426, wiper: 46516524417178,
  shampoo: 46516355006618, glassCleaner: 46901363081370,
  detergent: [48952581488794, 48952581587098, 48952581619866, 48952581652634, 48995858120858, 48995858153626],
};

// expect: variant id -> unit price after discounts (presentment currency)
const CASES = [
  { country: 'MY', name: 'Titanium + every PWP item', add: [V.titanium, V.glassHardSet, V.interior, V.wiper, V.shampoo, V.glassCleaner],
    expect: { [V.titanium]: 179, [V.glassHardSet]: 88, [V.interior]: 35, [V.wiper]: 7.5, [V.shampoo]: 8.8, [V.glassCleaner]: 19.9 } },
  { country: 'MY', name: 'Glaze unlocks Glass Hard Set', add: [V.glaze, V.glassHardSet],
    expect: { [V.glaze]: 130, [V.glassHardSet]: 88 } },
  { country: 'MY', name: 'Glass set alone: Glass Hard Set stays full price, Interior PWP on', add: [V.glassSetAnniv, V.glassHardSet, V.interior],
    expect: { [V.glassSetAnniv]: 139, [V.glassHardSet]: 119, [V.interior]: 35 } },
  { country: 'MY', name: 'Nothing bought: PWP items full price', add: [V.interior, V.wiper],
    expect: { [V.interior]: 49, [V.wiper]: 15 } },
  { country: 'MY', name: 'Detergent any 3 = RM88', add: V.detergent.slice(0, 3), total: 88 },
  { country: 'MY', name: 'Detergent 6+1 = RM168', add: [...V.detergent, V.detergent[0]], total: 168 },
  { country: 'SG', name: 'Aurora + every PWP item', add: [V.aurora, V.glassHardSet, V.interior, V.wiper, V.shampoo, V.glassCleaner],
    expect: { [V.aurora]: 55, [V.glassHardSet]: 39.9, [V.interior]: 16.9, [V.wiper]: 3.5, [V.shampoo]: 3.9, [V.glassCleaner]: 9.9 } },
  // Appreciation Bundle: in every tier of both AIOD rules (Glass Hard Set too), and opens the cart tab.
  { country: 'MY', name: 'Appreciation alone opens the cart PWP tab', add: [V.appreciation], expect: { [V.appreciation]: 238 },
    cartTab: { group: 'tab_bHyPrh', cards: [V.glassHardSet, V.interior, V.wiper, V.shampoo, V.glassCleaner] } },
  { country: 'MY', name: 'Appreciation + every PWP item', add: [V.appreciation, V.glassHardSet, V.interior, V.wiper, V.shampoo, V.glassCleaner],
    expect: { [V.appreciation]: 238, [V.glassHardSet]: 88, [V.interior]: 35, [V.wiper]: 7.5, [V.shampoo]: 8.8, [V.glassCleaner]: 19.9 } },
  { country: 'SG', name: 'Appreciation alone opens the cart PWP tab', add: [V.appreciation], expect: { [V.appreciation]: 88 },
    cartTab: { group: 'tab_bHyPrh', cards: [V.glassHardSet, V.interior, V.wiper, V.shampoo, V.glassCleaner] } },
  { country: 'SG', name: 'Appreciation + every PWP item', add: [V.appreciation, V.glassHardSet, V.interior, V.wiper, V.shampoo, V.glassCleaner],
    expect: { [V.appreciation]: 88, [V.glassHardSet]: 39.9, [V.interior]: 16.9, [V.wiper]: 3.5, [V.shampoo]: 3.9, [V.glassCleaner]: 9.9 } },
];
const ONLY = (process.argv[2] || '').toLowerCase();

async function goto(page, p, params) {
  const r = await page.goto(url(p, params), { waitUntil: 'load', timeout: 60000 });
  await sleep(1200);
  if (r.status() === 429 || /Verifying your connection/i.test(await page.content())) throw new Error('rate limited / bot check — stop');
}

async function run() {
  const fails = [];
  const ok = (cond, msg) => { console.log((cond ? '  ok   ' : '  FAIL ') + msg); if (!cond) fails.push(msg); };
  const { browser, page } = await open('desktop-chrome');
  let country = '';
  try {
    for (const c of CASES.filter((x) => !ONLY || x.name.toLowerCase().includes(ONLY))) {
      if (c.country !== country) { await goto(page, '/pages/contact', { country: c.country }); country = c.country; }
      console.log(`\n== ${c.country} · ${c.name}`);
      await clearCart(page);
      const items = Object.entries(c.add.reduce((m, id) => ((m[id] = (m[id] || 0) + 1), m), {})).map(([id, quantity]) => ({ id: +id, quantity }));
      const st = await cartPost(page, '/cart/add.js', { items });
      if (st === 429) throw new Error('rate limited — stop');
      ok(st === 200, `add to cart (${st})`);
      await sleep(2500);
      const ct = await cart(page);
      ok(ct.currency === (c.country === 'MY' ? 'MYR' : 'SGD'), `currency ${ct.currency}`);
      for (const it of ct.items) {
        const unit = it.final_line_price / it.quantity / 100;
        const want = c.expect && c.expect[it.variant_id];
        const label = `${it.product_title.slice(0, 38)} / ${it.variant_title || ''} ×${it.quantity} = ${unit.toFixed(2)}`;
        if (want !== undefined) ok(Math.abs(unit - want) < 0.005, `${label} (want ${want.toFixed(2)})`);
        else if (!c.total) ok(false, `${label} (unexpected line)`);
        else console.log('       ' + label);
      }
      if (c.cartTab) {
        // /cart renders the tab server-side from the cart; AIOD may reload it once.
        await goto(page, '/cart', { country: c.country });
        await sleep(3000);
        const tab = await page.evaluate((g) => {
          const el = document.querySelector('[data-offer-group][data-group-id="' + g + '"]');
          if (!el) return null;
          const shown = (n) => !n.closest('[hidden]') && getComputedStyle(n).display !== 'none';
          return { visible: shown(el), cards: [...el.querySelectorAll('[data-offer-card]')].filter(shown).map((n) => +(n.querySelector('[data-offer-add]') || {}).dataset?.variantId || 0) };
        }, c.cartTab.group);
        ok(tab && tab.visible, 'cart page shows the 4th Anniversary PWP tab');
        for (const v of c.cartTab.cards) ok(tab && tab.cards.includes(v), 'card for variant ' + v + ' shown');
        await goto(page, '/pages/contact', { country: c.country });
      }
      if (c.total !== undefined) ok(Math.abs(ct.total_price / 100 - c.total) < 0.005, `cart total ${(ct.total_price / 100).toFixed(2)} (want ${c.total.toFixed(2)})`);
      await clearCart(page);
    }
  } finally {
    await clearCart(page).catch(() => {});
    await browser.close();
  }
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed');
  process.exit(fails.length ? 1 : 0);
}

run().catch((e) => { console.error(e.message); process.exit(2); });
