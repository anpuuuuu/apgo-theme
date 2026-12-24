// SEO/GEO batch 2 (FAQ, Golden Bull award page, About Us story): screenshots
// and head checks for the report (qa/seo-report/batch2-<mode>/).
//   node seo-batch2-shots.js before              live site, before the change
//   THEME_ID=188964503706 node seo-batch2-shots.js staging
//   node seo-batch2-shots.js after               live site, after release
// Read-only: opens public pages only. COUNTRY=SG checks the Singapore market.
const fs = require('fs');
const path = require('path');
const { url, open, sleep, layout } = require('./lib');

const MODE = process.argv[2];
if (!['before', 'staging', 'after'].includes(MODE)) throw new Error('usage: node seo-batch2-shots.js before|staging|after');
const COUNTRY = process.env.COUNTRY || 'MY';
const OUT = path.join(__dirname, 'seo-report', `batch2-${MODE}`);
fs.mkdirSync(OUT, { recursive: true });

const PAGES = [
  { id: 'faq', path: '/pages/faq' },
  { id: 'golden-bull-award', path: '/pages/golden-bull-award' },
  { id: 'about-us', path: '/pages/about-us', shot: '#apgo-about-story' },
];
const DEVICES = (process.env.DEVICES || 'desktop-chrome,iphone15-safari,android-chrome').split(',');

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
  const report = {};
  for (const deviceId of DEVICES) {
    const { browser, page } = await open(deviceId);
    for (const p of PAGES) {
      const target = url(p.path, { country: COUNTRY });
      await page.goto(target, { waitUntil: 'load', timeout: 60000 });
      // The admin preview bar (preview themes only) would cover part of the shot.
      await page.addStyleTag({ content: '#preview-bar-iframe,#PBarNextFrameWrapper{display:none!important}' }).catch(() => {});
      const title = await page.title();
      if (/captcha|challenge|too many requests|verifying/i.test(title)) throw new Error(`Blocked (${title}), stopping: ${target}`);
      const info = await page.evaluate(() => ({
        title: document.title,
        description: document.querySelector('meta[name=description]')?.content || null,
        canonical: document.querySelector('link[rel=canonical]')?.href || null,
        h1: [...document.querySelectorAll('h1')].map((e) => e.textContent.trim().replace(/\s+/g, ' ')),
        h2: [...document.querySelectorAll('main h2')].map((e) => e.textContent.trim().replace(/\s+/g, ' ')).slice(0, 30),
        faqQuestions: document.querySelectorAll('[data-faq-question]').length,
        faqCategories: document.querySelectorAll('[data-faq-group]').length,
        faqOpen: [...document.querySelectorAll('[data-faq-question][aria-expanded=true]')].map((b) => b.textContent.trim()),
        faqLinks: [...document.querySelectorAll('.apgo-faq__links a')].map((a) => ({ text: a.textContent.trim().replace(/\s+/g, ' '), href: a.getAttribute('href') })),
        awardLinks: [...document.querySelectorAll('#award-recognition a')].map((a) => ({ text: a.textContent.trim(), href: a.getAttribute('href'), target: a.target, rel: a.rel })),
        heroLink: document.querySelector('.apgo-event-banner a, [class*=event-banner] a')?.getAttribute('href') || null,
        storyLinks: [...document.querySelectorAll('#apgo-about-story a')].map((a) => ({ text: a.textContent.trim(), href: a.getAttribute('href') })),
        awardWidth: (() => { const p = document.querySelector('.apgo-award-rec__panel'); const h = document.querySelector('.apgo-event-banner__frame, .apgo-event-banner'); const g = document.querySelector('.apgo-gallery'); return p ? { panel: Math.round(p.getBoundingClientRect().width), hero: h && Math.round(h.getBoundingClientRect().width), gallery: g && Math.round(g.getBoundingClientRect().width) } : null; })(),
        emptyAlts: [...document.querySelectorAll('main img')].filter((i) => !i.getAttribute('alt')).length,
      }));
      info.layout = await layout(page);
      report[`${deviceId} ${p.path}`] = info;
      await scrollThrough(page);
      const base = `${p.id}-${COUNTRY.toLowerCase()}-${deviceId}`;
      if (p.shot) {
        const el = await page.$(p.shot);
        if (el) await el.screenshot({ path: path.join(OUT, `${base}.jpg`), type: 'jpeg', quality: 80 });
      } else {
        await page.evaluate(() => window.scrollTo(0, 0));
        await sleep(600);
        await page.screenshot({ path: path.join(OUT, `${base}-full.jpg`), type: 'jpeg', quality: 75, fullPage: true });
      }
      console.log(MODE, COUNTRY, deviceId, p.id, 'ok');
      await sleep(4000);
    }
    await browser.close();
  }
  fs.writeFileSync(path.join(OUT, `head-${COUNTRY.toLowerCase()}.json`), JSON.stringify(report, null, 2));
})().catch((e) => { console.error(e); process.exit(1); });
