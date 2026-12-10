// Records what Google sees on product pages: <title> and meta description.
//   node seo-product-heads.js <handles.json> <out.json>
// handles.json is a list of { handle, title }. Read-only, public pages only;
// one page at a time with a pause, and it stops if Shopify shows a bot check.
const fs = require('fs');
const { url, open, sleep } = require('./lib');

const [, , input, output] = process.argv;
if (!input || !output) throw new Error('usage: node seo-product-heads.js <handles.json> <out.json>');
const items = JSON.parse(fs.readFileSync(input, 'utf8'));

(async () => {
  const { browser, page } = await open('desktop-chrome');
  const out = [];
  for (const it of items) {
    const target = url('/products/' + encodeURI(it.handle), { country: 'MY' });
    await page.goto(target, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const title = await page.title();
    if (/captcha|challenge|too many requests|verifying/i.test(title)) {
      console.log('Blocked, stopping:', title, target);
      break;
    }
    const description = await page.evaluate(() => document.querySelector('meta[name=description]')?.content || null);
    out.push({ handle: it.handle, product: it.title, title, description });
    console.log(out.length, it.handle);
    await sleep(4000);
  }
  await browser.close();
  fs.writeFileSync(output, JSON.stringify({ recordedAt: new Date().toISOString(), pages: out }, null, 1));
  console.log('saved', out.length, 'of', items.length, '→', output);
})();
