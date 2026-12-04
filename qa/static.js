// Tier 0 (qa/README.md): checks that need no browser, run before every push.
//   - every JSON file of the theme parses (Shopify's comment header allowed);
//   - every JS asset and {% javascript %} block parses. One syntax error in a
//     {% javascript %} block breaks compiled_assets/snippet-scripts.js, and
//     with it the scripts of every section, so this matters more than it looks;
//   - no Liquid file grows past the Shopify size limit.
const fs = require('fs');
const path = require('path');
const acorn = require('acorn');

const ROOT = path.join(__dirname, '..');
const LIQUID_LIMIT = 256 * 1024; // Shopify's per-file limit (checked in bytes, see below)
const LIQUID_WARN = 250 * 1000;

const failures = [];
const warnings = [];
let counts = { json: 0, js: 0, blocks: 0, liquid: 0 };

const files = (dir, ext) => {
  // dir starts in the literal list below and recurses only through local Dirent names, not request data.
  // nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap((d) => {
    // Both path components come from this repository walk; no external caller supplies either.
    // nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
    const rel = path.join(dir, d.name);
    if (d.isDirectory()) return files(rel, ext);
    return d.name.endsWith(ext) ? [rel] : [];
  });
};
// All callers pass paths returned by files(); this CLI is not a request handler.
// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function parseJs(src) {
  try {
    acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module' });
    return null;
  } catch (moduleError) {
    try {
      acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script' });
      return null;
    } catch (scriptError) {
      return /\b(import|export)\b/.test(src) ? moduleError : scriptError;
    }
  }
}

for (const dir of ['config', 'locales', 'templates', 'sections']) {
  for (const rel of files(dir, '.json')) {
    counts.json++;
    const text = read(rel).replace(/^﻿?\s*\/\*[\s\S]*?\*\/\s*/, '');
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      failures.push(`${rel}: JSON 格式错误 — ${e.message}`);
      continue;
    }
    if (dir === 'templates' || dir === 'sections') checkBlockOrder(rel, data.sections || {});
  }
}

// Shopify silently drops a JSON template whose "blocks" and "block_order"
// disagree: the GitHub sync skips the file and the theme keeps the old copy
// (templates/collection.json was stuck from 6/25 to 12/4 because a block was
// taken out of block_order but left in blocks). Static blocks stay out of
// block_order; every other block must be listed exactly once.
function checkBlockOrder(rel, nodes, trail = '') {
  for (const [id, node] of Object.entries(nodes)) {
    const where = `${trail}${id}`;
    const blocks = node.blocks || {};
    const order = node.block_order || [];
    for (const [bid, b] of Object.entries(blocks)) {
      if (!b.static && !order.includes(bid)) failures.push(`${rel}: ${where} 的区块 "${bid}" 不在 block_order 里（Shopify 会拒收整个档）`);
    }
    for (const bid of order) {
      if (!blocks[bid]) failures.push(`${rel}: ${where} 的 block_order 列了不存在的区块 "${bid}"`);
      else if (blocks[bid].static) failures.push(`${rel}: ${where} 的 block_order 不该列静态区块 "${bid}"`);
    }
    if (new Set(order).size !== order.length) failures.push(`${rel}: ${where} 的 block_order 有重复`);
    checkBlockOrder(rel, blocks, `${where} > `);
  }
}

for (const rel of files('assets', '.js')) {
  counts.js++;
  const err = parseJs(read(rel));
  if (err) failures.push(`${rel}:${err.loc ? err.loc.line : '?'}: JS 语法错误 — ${err.message}`);
}

for (const dir of ['layout', 'sections', 'snippets', 'blocks', 'templates']) {
  for (const rel of files(dir, '.liquid')) {
    counts.liquid++;
    const src = read(rel);
    // Counted the way Shopify stores the file: LF line endings, UTF-8 bytes.
    // Bytes are never fewer than characters, so this covers either reading
    // of the limit (Chinese text takes 3 bytes a character).
    const bytes = Buffer.byteLength(src.replace(/\r\n/g, '\n'), 'utf8');
    if (bytes > LIQUID_LIMIT) failures.push(`${rel}: ${bytes} 字节，超过 Shopify 单档上限 ${LIQUID_LIMIT}`);
    else if (bytes > LIQUID_WARN) warnings.push(`${rel}: ${bytes} 字节，接近单档上限 ${LIQUID_LIMIT}（别再加长）`);

    const re = /{%-?\s*javascript\s*-?%}([\s\S]*?){%-?\s*endjavascript\s*-?%}/g;
    let m;
    while ((m = re.exec(src))) {
      counts.blocks++;
      const err = parseJs(m[1]);
      if (err) {
        const startLine = src.slice(0, m.index).split('\n').length;
        const line = err.loc ? startLine + err.loc.line - 1 : startLine;
        failures.push(`${rel}:${line}: {% javascript %} 语法错误 — ${err.message}`);
      }
    }

    // Liquid is not rendered inside {% stylesheet %} / {% javascript %}, and
    // the GitHub sync refuses the whole file when it finds any: the theme keeps
    // its old copy and a theme made from the branch has none
    // (sections/_blocks.liquid, 4/17 to 12/4). {% %} is only checked in
    // stylesheets: a JS comment in main-collection quotes it and is accepted.
    const assetRe = /{%-?\s*(stylesheet|javascript)\s*-?%}([\s\S]*?){%-?\s*end\1\s*-?%}/g;
    while ((m = assetRe.exec(src))) {
      if (/{{/.test(m[2]) || (m[1] === 'stylesheet' && /{%/.test(m[2]))) {
        const line = src.slice(0, m.index).split('\n').length;
        failures.push(`${rel}:${line}: {% ${m[1]} %} 里有 Liquid（Shopify 会拒收整个档）`);
      }
    }
  }
}

console.log(`检查了 ${counts.json} 个 JSON、${counts.js} 个 JS 档、${counts.blocks} 个 {% javascript %} 区块、${counts.liquid} 个 Liquid 档`);
for (const w of warnings) console.log('WARN', w);
for (const f of failures) console.log('FAIL', f);
console.log(failures.length ? `\n${failures.length} 项失败` : '\n全部通过');
process.exit(failures.length ? 1 : 0);
