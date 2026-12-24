// Cuts the dashboard's wards out of the all-Nepal shapefile, once, so visitors
// download a small file instead of the 28 MB zip.
// Rerun after changing municipalities or boundaries: node scripts/build-ward-geojson.mjs
import assert from 'node:assert';
import { readFileSync, writeFileSync } from 'node:fs';
import shp from 'shpjs';

const root = new URL('../', import.meta.url);
const zip = readFileSync(new URL('public/shp/ward_shp.zip', root));
const { municipalities } = JSON.parse(
  readFileSync(new URL('lib/dashboard-data.json', root), 'utf8').replace(/^\uFEFF/, '')
);

const normalize = (value) => (value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// 5 decimals is about 1 metre, far finer than the map can show.
const round = (value) => (Array.isArray(value) ? value.map(round) : Number(value.toFixed(5)));

const parsed = await shp(zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.length));
const features = [parsed]
  .flat()
  .flatMap((collection) => collection.features)
  .filter(({ properties: p }) =>
    municipalities.some(
      (m) => normalize(m.district) === normalize(p.DISTRICT) && normalize(m.mapPalika || m.name) === normalize(p.PALIKA)
    )
  )
  .map(({ properties: { DISTRICT, PALIKA, WARD, area, AREA }, geometry }) => ({
    type: 'Feature',
    properties: { DISTRICT, PALIKA, WARD, area: area ?? AREA },
    geometry: { type: geometry.type, coordinates: round(geometry.coordinates) },
  }));

// Every ward with scores must have a shape, or it silently disappears from the map.
for (const m of municipalities) {
  for (const ward of m.wards) {
    assert(
      features.some(
        ({ properties: p }) =>
          normalize(p.DISTRICT) === normalize(m.district) &&
          normalize(p.PALIKA) === normalize(m.mapPalika || m.name) &&
          String(p.WARD) === String(ward.wardNumber)
      ),
      `No shape for ${m.name} ${ward.name}`
    );
  }
}

writeFileSync(new URL('lib/ward-shapes.json', root), JSON.stringify({ type: 'FeatureCollection', features }));
console.log(`Wrote ${features.length} ward shapes to lib/ward-shapes.json`);
