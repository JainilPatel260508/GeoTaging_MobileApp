const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, writeFile, readFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { locationCollection, shareCollection } = require('../src/geojson');

test('writes parseable GeoJSON, preserves coincident IDs and omits invalid fixes and local paths', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'plantation-export-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const site = { id: 'a', species: 'Neem', catchment: 'Upper Basin', count: 3,
    createdAt: '2026-11-29T10:00:00Z', latitude: 18.52, longitude: 73.86, photoUri: 'file:///private/photo.jpg' };
  const records = [site, { ...site, id: 'b' }, { ...site, id: 'zero', latitude: 0, longitude: 0 },
    { id: 'missing' }, { ...site, latitude: '18.52' }, { ...site, longitude: 181 }, { ...site, latitude: -91 }];
  const collection = locationCollection(records);
  let parsed;
  await shareCollection(collection, async json => {
    const path = join(dir, 'locations.geojson');
    await writeFile(path, json);
    return path;
  }, async path => { parsed = JSON.parse(await readFile(path, 'utf8')); });
  assert.equal(parsed.type, 'FeatureCollection');
  assert.deepEqual(parsed.features.map(f => [f.type, f.id, f.geometry.type, f.geometry.coordinates]), [
    ['Feature', 'a', 'Point', [73.86, 18.52]], ['Feature', 'b', 'Point', [73.86, 18.52]],
    ['Feature', 'zero', 'Point', [0, 0]],
  ]);
  assert.deepEqual(parsed.features[0].properties, { catchment: site.catchment, species: site.species,
    count: site.count, createdAt: site.createdAt });
  assert.equal(records.length - parsed.features.length, 4);
  assert.ok(!JSON.stringify(parsed).includes('file:///'));
});

test('empty and invalid-only collections do not write or share', async () => {
  for (const records of [[], [{ longitude: 0 }]]) {
    await shareCollection(locationCollection(records), assert.fail, assert.fail);
  }
});

test('chooser dismissal or failure leaves the source record intact', async () => {
  const record = Object.freeze({ id: 'a', latitude: 1, longitude: 2, catchment: 'Basin',
    species: 'Oak', count: 1, createdAt: '2026-11-29', photoUri: 'file:///local.jpg' });
  const records = Object.freeze([record]);
  const collection = locationCollection(records);
  await shareCollection(collection, () => 'cache.geojson', () => {});
  await assert.rejects(shareCollection(collection, () => 'cache.geojson', () => { throw Error('Unavailable'); }), /Unavailable/);
  assert.strictEqual(records[0], record);
});
