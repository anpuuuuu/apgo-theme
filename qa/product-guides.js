// Offline checks for the guide, its original description and the search preview.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Liquid } = require('liquidjs');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replaceAll('\r\n', '\n');
const language = JSON.parse(read('locales/en.default.json').replace(/^\s*\/\*[\s\S]*?\*\//, ''));
const engine = new Liquid();
engine.registerFilter('t', key => key.split('.').reduce((a, k) => a[k], language));
engine.registerFilter('metafield_tag', field => field.value);
const snippet = name => read('snippets/' + name + '.liquid')
  .replace(/{% doc %}[\s\S]*?{% enddoc -?%}\s*/, '')
  .replace(/{% stylesheet %}[\s\S]*?{% endstylesheet %}/, '');
const gate = snippet('apgo-guide-enabled');
const faq = snippet('apgo-guide-faq');
const related = snippet('apgo-guide-links');
const body = snippet('apgo-product-description').replace(/{% render 'apgo-product-guide'.*?%}/,
  '{% assign description = original %}' + snippet('apgo-product-guide'));
const head = snippet('meta-tags').split('  assign apgo_page_title = page_title')[1].split('  assign og_url')[0]
  .replace(/    capture guide_preview[\s\S]*?endcapture/, '');
const headTest = "{% liquid\n  assign apgo_page_title = page_title" + head +
  "\n%}{{ apgo_page_title }}|{{ apgo_page_description }}|{{ og_title | escape }}";
const field = value => ({ value });
const example = {
  settings: { apgo_product_guides_enabled: true },
  theme: { id: 188964503706, role: 'unpublished' },
  request: { page_type: 'product', locale: { iso_code: 'en' } },
  template: { suffix: 'v3' }, localization: { country: { iso_code: 'MY' } },
  product: { id: 123, description: '<article>Original</article>', metafields: { apgo_guide: {
    intro: field('Opening line\nDetails <text>'), markets: field(['MY', 'SG']),
    faqs: field([{ question: field('Empty'), answer: field('') },
      { question: field('First?'), answer: field('Answer <one>') }]),
    links: field([{ label: field('Missing product') },
      { label: field('Self'), target_product: field({ id: 123, url: '/products/self' }) },
      { label: field('Bottle'), target_variant: field({ product: { id: 124 }, url: '/products/b?variant=456' }) },
      { label: field('Help'), target_page: field({ url: '/pages/contact' }) }]),
    title: field('Clean & coat'), description: field('Guide summary')
  } } },
  page_title: 'Old title', page_description: 'Old summary'
};
function render(configure, enabled) {
  const data = structuredClone(example);
  configure(data, data.product.metafields.apgo_guide);
  data.light = data.template.suffix === 'apgo-v1s-plus';
  data.preview = data.guide_preview = engine.parseAndRenderSync(gate, data);
  assert.equal(data.preview, enabled ? '1' : '');
  const html = engine.parseAndRenderSync(body, data);
  assert.equal(html.includes('id="product-guide"'), enabled);
  const seo = engine.parseAndRenderSync(headTest, data).trim();
  assert.equal(seo, enabled ? 'Clean &amp; coat|Guide summary|Clean &amp; coat' : 'Old title|Old summary|Old title');
  assert.doesNotMatch(html, /data-guide-question|apgo-guide__link|First\?|id="product-guide-links"/);
  const questions = data.product.metafields.apgo_guide?.faqs.value;
  return {
    html,
    cards: enabled ? engine.parseAndRenderSync(faq, { ...data, questions }).trim() : '',
    links: enabled ? engine.parseAndRenderSync(related, data).trim() : ''
  };
}
for (const off of [
  d => { d.theme.role = 'main'; }, d => { d.theme.id = 222; },
  d => { d.settings.apgo_product_guides_enabled = false; },
  d => { d.request.locale.iso_code = 'zh-TW'; }, d => { d.template.suffix = 'other'; },
  d => { d.localization.country.iso_code = 'US'; }, d => { d.request.page_type = 'page'; },
  d => { delete d.product.metafields.apgo_guide; },
  (d, g) => { d.localization.country.iso_code = 'SG'; g.markets = field(['MY']); }
]) assert.match(render(off, false).html, /<article>Original<\/article>/);
for (const suffix of ['v3', 'apgo-v1s-plus']) {
  const { html, cards, links } = render(d => { d.template.suffix = suffix; d.localization.country.iso_code = 'SG'; }, true);
  assert.equal(html.split('Original').length, 2);
  assert.match(html, /Opening line<\/p>[\s\S]*Details &lt;text&gt;[\s\S]*__original" open>[\s\S]*Original/);
  assert.match(cards, /data-guide-question id="product-faq" open[\s\S]*First\?[\s\S]*Answer &lt;one&gt;/);
  assert.doesNotMatch(cards, /Empty/);
  assert.match(links, /id="product-guide-links"/);
  assert.match(links, /href="\/products\/b\?variant=456"/);
  assert.match(links, /href="\/pages\/contact"/);
  assert.doesNotMatch(links, /Missing product|>Self</);
  assert.equal(html.includes('apgo-guide--light'), suffix === 'apgo-v1s-plus');
  assert.equal(cards.includes('apgo-mpdp-faq'), suffix === 'apgo-v1s-plus');
  assert.equal(links.includes('apgo-guide-links--light'), suffix === 'apgo-v1s-plus');
}
const empty = render((d, g) => { g.links = field([]); g.faqs = field([]); d.product.description = ''; }, true);
assert.doesNotMatch(empty.html, /<details|<h3/);
assert.equal(empty.cards + empty.links, '');
const fallback = engine.parseAndRenderSync(faq, { questions: [{ question: 'Original?', answer: 'Yes' }] });
assert.match(fallback, /apgo-pdp-faq-card[\s\S]*Original\?[\s\S]*Yes/);
assert.doesNotMatch(fallback, /data-guide-question| open/);
const v3 = read('sections/apgo_product_page_v3.liquid');
assert.match(v3, /if faq_cards == blank[\s\S]*product.metafields.custom.product_faq.value/);
assert.match(v3, /apgo-tab-panel--faq[\s\S]*{{ faq_cards }}[\s\S]*apgo-tab-panel--review[\s\S]*<\/section>[\s\S]*render 'apgo-guide-links'/);
const household = read('sections/apgo-mobile-pdp.liquid');
assert.match(household, /data-apgo-mpanel="faq"[\s\S]*render 'apgo-guide-faq'[\s\S]*if mf_faqs[\s\S]*<\/div>[\s\S]*render 'apgo-guide-links'/);
console.log('PASS product guides: staging isolation, original descriptions, FAQ panels, fallback and related links');
