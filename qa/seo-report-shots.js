// Screenshots for the SEO/GEO report (qa/seo-report/).
//   node seo-report-shots.js before   改版前（分类页的新标题和介绍会从页面拿掉，还原改版前）
//   node seo-report-shots.js after    改版后
// Read-only: opens public pages only. "after" also writes head.json with each
// page's <title>, meta description, og:image, h1 and JSON-LD types; the
// "before" values are in seo-report/before-after.md (the SEO fields were
// written before the before shots, so they can't be read back from the site).
const fs = require('fs');
const path = require('path');
const { url, open, sleep } = require('./lib');

const MODE = process.argv[2];
if (!['before', 'after'].includes(MODE)) throw new Error('usage: node seo-report-shots.js before|after');
const OUT = path.join(__dirname, 'seo-report', MODE);
fs.mkdirSync(OUT, { recursive: true });

// Each page gets a "top" shot (first screen); collection pages also get a
// "bottom" shot (end of the product list, where the intro now sits).
const PAGES = [
  { id: 'collection-car-coatings', path: '/collections/atomic-coating-series', bottom: true },
  { id: 'collection-pre-wash', path: '/collections/pre-wash-car-wash', bottom: true },
  { id: 'all-products', path: '/collections/all', bottom: false },
  { id: 'about-us', path: '/pages/about-us', bottom: false },
  // Only their <head> changed, so they are recorded after the change only.
  { id: 'home', path: '/', bottom: false, afterOnly: true },
  { id: 'product-atomic', path: '/products/apgo-atomic-car-nano-coating-standard', bottom: false, afterOnly: true },
];
const DEVICES = ['desktop-chrome', 'iphone15-safari'];

// The collection change only added these two elements; removing them gives
// the page as it was before 12/10.
const stripNew = (page) =>
  page.evaluate(() =>
    document.querySelectorAll('h1.apgo-collection-title, .apgo-collection-about').forEach((e) => e.remove())
  );

async function scrollThrough(page) {
  await page.evaluate(async () => {
    const step = Math.max(300, innerHeight * 0.8);
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 150));
    }
  });
  await sleep(500);
}

(async () => {
  const head = {};
  for (const deviceId of DEVICES) {
    const { browser, page } = await open(deviceId);
    for (const p of PAGES.filter((x) => MODE === 'after' || !x.afterOnly)) {
      const target = url(p.path, { country: 'MY' });
      const reconstructed = MODE === 'before' && p.path.startsWith('/collections/');
      await page.goto(target, { waitUntil: 'load', timeout: 60000 });
      const title = await page.title();
      if (/captcha|challenge|too many requests/i.test(title)) throw new Error(`Blocked (${title}), stopping: ${target}`);
      if (deviceId === 'desktop-chrome') {
        head[p.path] = await page.evaluate(() => ({
          title: document.title,
          description: document.querySelector('meta[name=description]')?.content || null,
          ogImage: document.querySelector('meta[property="og:image"]')?.content || null,
          h1: [...document.querySelectorAll('h1')].map((e) => e.textContent.trim()),
          jsonLd: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => {
            try { return JSON.parse(s.textContent)['@type']; } catch (e) { return 'invalid'; }
          }),
        }));
      }
      await scrollThrough(page);
      if (reconstructed) await stripNew(page);
      const base = `${p.id}-${deviceId.startsWith('desktop') ? 'desktop' : 'mobile'}`;
      const tag = reconstructed ? '-还原' : '';
      await page.evaluate(() => window.scrollTo(0, 0));
      await sleep(600);
      await page.screenshot({ path: path.join(OUT, `${base}-top${tag}.jpg`), type: 'jpeg', quality: 85 });
      if (p.bottom) {
        await page.evaluate(() => {
          const grid = document.querySelector('results-list') || document.querySelector('main');
          const end = grid.getBoundingClientRect().bottom + scrollY;
          window.scrollTo(0, Math.max(0, end - innerHeight + 160));
        });
        await sleep(800);
        await page.screenshot({ path: path.join(OUT, `${base}-bottom${tag}.jpg`), type: 'jpeg', quality: 85 });
      }
      console.log(MODE, deviceId, p.id, 'ok');
      await sleep(5000);
    }
    await browser.close();
  }
  if (MODE === 'after') fs.writeFileSync(path.join(OUT, 'head.json'), JSON.stringify(head, null, 2));
})().catch((e) => { console.error(e); process.exit(1); });
