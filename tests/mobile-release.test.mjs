// The monthly workflow builds before testing. A source checkout also has unit tests
// that need no downloads, credentials or live network connection.
import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync, readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {decode, nearbyTiles} from '../web/mobile.mjs';
import {compare, nearbyProviders} from '../web/mobile-compare.mjs';

const root = new URL('../dist/data/mobile/',import.meta.url);
const path = name => new URL(name,root);

test('the deployed mobile index agrees with its last edition and the example road tiles',
     {skip:!existsSync(path('index.json'))},()=>{
  const meta = JSON.parse(readFileSync(path('index.json')));
  assert.equal(Object.keys(meta.regions).length,13);
  assert.equal(meta.editions.at(-1).sha256,meta.sha256);
  for (const [region, info] of Object.entries(meta.regions)) {
    const {rows,segments,fileDate,providerSegments} = info;
    assert.deepEqual(meta.editions.at(-1).regions[region],{rows,segments,fileDate,providerSegments});
    assert.deepEqual(Object.keys(providerSegments).sort(),info.providers.slice().sort());
    assert.ok(segments>0 && segments<=rows);
  }
  const ns=meta.regions.NS, centre=[45.04708,-65.06342];
  const rows=nearbyTiles(centre,ns.tiles).flatMap(t=>
    decode(gunzipSync(readFileSync(path('NS/'+t+'.ndjson.gz'))).toString(),ns.providers,centre));
  const counts=nearbyProviders(rows);
  const view=compare(rows,'Eastlink','Rogers');
  const totals=[...view.groups.values()].map(g=>g.count);
  assert.equal(totals.slice(1).reduce((a,b)=>a+b),rows.length);
  assert.equal(totals[1]+totals[2],counts.get('Eastlink')??0);
  assert.equal(totals[1]+totals[3],counts.get('Rogers')??0);
  if (meta.sha256==='ac8a62a726cbbb9edfbc30f8ed54af7bb8df60245feeef609916f6a7aaac4566') {
    assert.deepEqual(totals,[50,5,12,17,16]);
    assert.deepEqual(rows.find(r=>r.id===606760).providers,['Bell','Eastlink','Rogers','Telus']);
  }
});
