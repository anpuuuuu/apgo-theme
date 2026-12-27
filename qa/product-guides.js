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
  return html;
}
for (const off of [
  d => { d.theme.role = 'main'; }, d => { d.theme.id = 222; },
  d => { d.settings.apgo_product_guides_enabled = false; },
  d => { d.request.locale.iso_code = 'zh-TW'; }, d => { d.template.suffix = 'other'; },
  d => { d.localization.country.iso_code = 'US'; }, d => { d.request.page_type = 'page'; },
  d => { delete d.product.metafields.apgo_guide; },
  (d, g) => { d.localization.country.iso_code = 'SG'; g.markets = field(['MY']); }
]) assert.match(render(off, false), /<article>Original<\/article>/);
for (const suffix of ['v3', 'apgo-v1s-plus']) {
  const html = render(d => { d.template.suffix = suffix; d.localization.country.iso_code = 'SG'; }, true);
  assert.equal(html.split('Original').length, 2);
  assert.match(html, /Opening line<\/p>[\s\S]*Details &lt;text&gt;[\s\S]*__original" open>[\s\S]*Original[\s\S]*>FAQ<[\s\S]*__item" open>[\s\S]*First\?[\s\S]*Answer &lt;one&gt;/);
  assert.match(html, /href="\/products\/b\?variant=456"/);
  assert.match(html, /href="\/pages\/contact"/);
  assert.doesNotMatch(html, /Missing product|>Self<|>Empty</);
  assert.equal(html.includes('apgo-guide--light'), suffix === 'apgo-v1s-plus');
}
const empty = render((d, g) => { g.links = field([]); g.faqs = field([]); d.product.description = ''; }, true);
assert.doesNotMatch(empty, /<details|<h3/);
console.log('PASS product guides: staging isolation, markets, both templates, copy, safe text and links');
