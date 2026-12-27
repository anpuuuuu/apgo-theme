// Offline checks for the guide, its original description and the search metadata.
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
  .replace(/    capture guide_enabled[\s\S]*?endcapture/, '');
const headTest = "{% liquid\n  assign apgo_page_title = page_title" + head +
  "\n%}{{ apgo_page_title }}|{{ apgo_page_description }}|{{ og_title | escape }}";
const field = value => ({ value });
const example = {
  settings: { apgo_product_guides_enabled: true },
  theme: { id: 150443032730, role: 'main' },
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
  data.guide_enabled = engine.parseAndRenderSync(gate, data);
  assert.equal(data.guide_enabled, enabled ? '1' : '');
  const html = engine.parseAndRenderSync(body, data);
  assert.equal(html.includes('id="product-guide"'), enabled);
  const seo = engine.parseAndRenderSync(headTest, data).trim();
  assert.equal(seo, enabled ? 'Clean &amp; coat|Guide summary|Clean &amp; coat' : 'Old title|Old summary|Old title');
  assert.doesNotMatch(html, /data-guide-question|apgo-guide__link|First\?|id="product-guide-links"/);
  const questions = data.product.metafields.apgo_guide?.faqs.value;
  return {
    html,
    cards: enabled ? engine.parseAndRenderSync(faq, { ...data, questions, is_guide: true }).trim() : '',
    links: enabled ? engine.parseAndRenderSync(related, data).trim() : ''
  };
}
assert.match(render(d => { d.theme = { id: 123, role: 'unpublished' }; }, true).html, /id="product-guide"/);
assert.match(render(() => {}, true).html, /id="product-guide"/);
for (const off of [
  (d, g) => { g.intro = field(''); },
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
// Exercise the same optional copy and fallbacks the two product templates render.
const carFields = v3.slice(v3.indexOf("      if guide_enabled == '1'"), v3.indexOf('      assign customer_review_image'));
const carCopy = "{% liquid\n" + carFields + "\n%}{{ how_to_use_raw }}|{{ precautions_text }}|{{ guide_fields.box_contents.value | default: insidebox_subline | escape }}";
const car = { product: { metafields: {
  custom: { how_to_use: field('Original use'), precautions: field('Original caution') },
  apgo_guide: { how_to_use: field('Sponge'), precautions: field('No screens'), box_contents: field('Bottle & sponge') }
} } };
const carText = enabled => engine.parseAndRenderSync(carCopy, { ...car, guide_enabled: enabled });
assert.equal(carText(''), 'Original use|Original caution|' + language.product.whats_included_subline);
assert.equal(carText('1'), 'Sponge|No screens|Bottle &amp; sponge');
delete car.product.metafields.apgo_guide.how_to_use;
delete car.product.metafields.apgo_guide.precautions;
assert.equal(carText('1'), 'Original use|Original caution|Bottle &amp; sponge');

const specStart = household.indexOf('assign mf_spec_rows =');
const specs = '{% liquid\n' + household.slice(specStart, household.indexOf('-%}', specStart)) + '%}';
const reports = snippet('apgo-sgs-results').replace(/{% render 'apgo-richtext'.*?%}/g, 'Original explanation');
const report = { report_image: 'report.jpg', test_name: field('pH Value'), test_result: field('6.4'), why_we_test: 'Old' };
const householdData = {
  product: { metafields: {
    apgo: { spec_rows: field([{ key: field('pH Value'), value: field('Neutral (pH 7.0 ± 0.5)') }]) },
    apgo_guide: { sgs_note: field('Specific sample <only>') }
  } },
  sgs_reports: [report, { test_name: field('No report image'), test_result: field('Unlinked') }]
};
const reportHTML = enabled => engine.parseAndRenderSync(specs + reports, { ...householdData, guide_enabled: enabled });
const sample = reportHTML('1');
assert.match(sample, /Specific sample &lt;only&gt;/);
assert.match(sample, /Product specifications[\s\S]*Neutral \(pH 7\.0 ± 0\.5\)/);
assert.match(sample, /apgo-sgs-chips--reports[\s\S]*>6\.4<\/span>/);
assert.doesNotMatch(sample, /Five complete|Coliform bacteria|Unlinked|Original explanation/);
report.test_result = field('6.8');
assert.match(reportHTML('1'), /apgo-sgs-chips--reports[\s\S]*>6\.8<\/span>/);
assert.doesNotMatch(reportHTML(''), /Specific sample|apgo-sgs-chips--reports|7\.0/);
delete householdData.product.metafields.apgo_guide.sgs_note;
assert.equal(reportHTML('1'), reportHTML(''));
console.log('PASS product guides: live theme, market and settings checks, original descriptions, FAQs, related links, usage, box contents and SGS samples');
