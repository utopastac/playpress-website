import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const errors = [];

function listFiles(dir, ext) {
  const full = path.join(root, dir);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full)
    .filter((f) => f.endsWith(ext))
    .map((f) => path.join(dir, f));
}

function stripLeadingBlockComment(raw) {
  return raw.replace(/^\s*\/\*[\s\S]*?\*\/\s*/, '');
}

// 1. Validate all JSON files in config/, locales/, templates/
for (const dir of ['config', 'locales', 'templates']) {
  for (const rel of listFiles(dir, '.json')) {
    try {
      const raw = fs.readFileSync(path.join(root, rel), 'utf8');
      JSON.parse(stripLeadingBlockComment(raw));
    } catch (err) {
      errors.push(`Invalid JSON in ${rel}: ${err.message}`);
    }
  }
}

// 2. Validate all {% schema %} JSON blocks in sections/*.liquid
for (const rel of listFiles('sections', '.liquid')) {
  const content = fs.readFileSync(path.join(root, rel), 'utf8');
  const match = content.match(/\{%-?\s*schema\s*-?%\}([\s\S]*?)\{%-?\s*endschema\s*-?%\}/);
  if (!match) continue;
  try {
    JSON.parse(match[1]);
  } catch (err) {
    errors.push(`Invalid {% schema %} JSON in ${rel}: ${err.message}`);
  }
}

// 3. Validate all literal 'filename' | asset_url references exist in assets/
const assetFiles = new Set(
  fs.existsSync(path.join(root, 'assets')) ? fs.readdirSync(path.join(root, 'assets')) : [],
);

for (const dir of ['layout', 'sections', 'snippets', 'templates']) {
  for (const rel of listFiles(dir, '.liquid')) {
    const content = fs.readFileSync(path.join(root, rel), 'utf8');
    // Strip {% comment %}...{% endcomment %} blocks before scanning
    const active = content.replace(/\{%-?\s*comment\s*-?%\}[\s\S]*?\{%-?\s*endcomment\s*-?%\}/g, '');
    const regex = /['"]([a-zA-Z0-9._-]+)['"]\s*\|\s*asset_url/g;
    let m;
    while ((m = regex.exec(active)) !== null) {
      const filename = m[1];
      if (!assetFiles.has(filename)) {
        errors.push(`Missing asset "${filename}" referenced in ${rel}`);
      }
    }
  }
}

// 4. Performance guardrail: no stylesheet_tag inside per-item loop snippets or gap section
const noStylesheetFiles = [
  'snippets/product-promo.liquid',
  'snippets/product-carousel-item.liquid',
  'snippets/collection-promo.liquid',
  'snippets/review.liquid',
  'snippets/award.liquid',
  'snippets/section-header.liquid',
  'sections/gap.liquid',
];

for (const rel of noStylesheetFiles) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) continue;
  const content = fs.readFileSync(full, 'utf8');
  if (content.includes('stylesheet_tag')) {
    errors.push(`Performance guardrail: ${rel} must not emit stylesheet_tag (causes duplicate <link> tags in <body>)`);
  }
}

// 5. Verify no duplicate templates (e.g. both 404.liquid and 404.json)
const templateBasenames = new Map();
for (const rel of [...listFiles('templates', '.liquid'), ...listFiles('templates', '.json')]) {
  const base = path.basename(rel, path.extname(rel));
  if (templateBasenames.has(base)) {
    errors.push(`Duplicate template basename "${base}": ${templateBasenames.get(base)} and ${rel}`);
  } else {
    templateBasenames.set(base, rel);
  }
}

// 6. Verify all var(--*) references in assets/*.css resolve to a defined CSS custom property
const definedCssVars = new Set();
const cssAssetFiles = listFiles('assets', '.css');

for (const rel of cssAssetFiles) {
  const content = fs.readFileSync(path.join(root, rel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of content.matchAll(/(--[a-zA-Z0-9-]+)\s*:/g)) {
    definedCssVars.add(m[1]);
  }
}

for (const dir of ['layout', 'sections', 'snippets', 'templates']) {
  for (const rel of listFiles(dir, '.liquid')) {
    const content = fs.readFileSync(path.join(root, rel), 'utf8');
    for (const m of content.matchAll(/(--[a-zA-Z0-9-]+)\s*:/g)) {
      definedCssVars.add(m[1]);
    }
  }
}

for (const rel of cssAssetFiles) {
  const content = fs.readFileSync(path.join(root, rel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of content.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)/g)) {
    const token = m[1];
    if (!definedCssVars.has(token)) {
      errors.push(`Undefined CSS token "${token}" referenced in ${rel}`);
    }
  }
}

if (errors.length > 0) {
  console.error(`Theme validation failed with ${errors.length} error(s):\n`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}

console.log('✓ Theme validation passed (JSON, schemas, asset_url references, loop guardrails, templates, CSS tokens)');
