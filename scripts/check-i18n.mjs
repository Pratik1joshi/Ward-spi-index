// Fails if a UI string or data label has no Nepali translation. Run: node scripts/check-i18n.mjs
import assert from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/^\uFEFF/, '');
const known = new Set(Object.keys(JSON.parse(read('lib/ne.json'))).map((key) => key.toLowerCase()));
const used = new Set();

for (const file of ['app/page.tsx', ...readdirSync(new URL('../components', import.meta.url)).filter((f) => f.endsWith('.tsx')).map((f) => `components/${f}`)]) {
  for (const [, text] of read(file).matchAll(/(?:\bt\(|(?:title|note|heading)=)['\"]([^'\"]+)['\"]/g)) used.add(text);
}

const { municipalities, households } = JSON.parse(read('lib/dashboard-data.json'));
const collapse = (name) => (/^other\b/i.test(name.trim()) ? 'Other' : name);
for (const m of municipalities) [m.name, m.district].forEach((name) => used.add(name));
for (const { properties } of JSON.parse(read('lib/ward-shapes.json')).features) used.add(properties.PALIKA);
for (const h of households) {
  used.add(collapse(h.religion)).add(collapse(h.householdType));
  h.hazards.forEach((name) => used.add(name));
  Object.values(h.povertyWeights).flat().forEach((item) => used.add(item.name));
}

Object.values(JSON.parse(read('lib/vulnerability-indicators.json')).labels).flat().forEach((label) => used.add(label));

// Labels kept in code rather than passed to t() directly
for (const label of ['Health', 'Education', 'Living standard', 'Show less', 'Show more', 'Composite SPI', 'Municipality summary', 'Overall summary', 'Principal constraint', 'Most affected households', 'Priority wards', 'Recommended focus', 'No climate hazard', 'Very low', 'Low', 'Moderate', 'High', 'Very high', 'Low / minimal', 'Severe', 'Very severe']) used.add(label);

// The two languages of the About text must have the same structure
const shape = (value) => Array.isArray(value) ? value.map(shape) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, k === 'type' ? v : shape(v)])) : Boolean(value);
const about = JSON.parse(read('lib/about-text.json'));
assert.deepStrictEqual(shape(about.ne), shape(about.en), 'About text differs in structure between languages');

const report = JSON.parse(read('lib/report-data.json'));
const text = JSON.parse(read('lib/report-text.json'));
for (const [id, data] of Object.entries(report)) {
  [data.groups, data.barriers].flat().forEach((item) => used.add(item.name));
  const { panel, summary, recommendations: rec } = text[id];
  assert(['title', 'text', 'constraint', 'affected', 'wards', 'focus'].every((key) => panel[key].en && panel[key].ne), `Panel text incomplete: ${id}`);
  assert(summary.en && summary.ne && rec.en.length > 0 && rec.en.length === rec.ne.length, `Report text incomplete: ${id}`);
}
for (const m of municipalities) assert(report[m.id], `No report for ${m.id}`);

const missing = [...used].filter((text) => !known.has(text.toLowerCase()));
assert.deepStrictEqual(missing, [], 'Missing in lib/ne.json');
console.log(`i18n ok: ${used.size} strings translated`);
