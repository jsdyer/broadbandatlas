import test from 'node:test';
import assert from 'node:assert/strict';
import {nearbyTiles,distance,decode} from '../web/mobile.mjs';
test('distance uses the nearest edge, including a repeated vertex',()=>{
 const line=[[49,-123],[49,-123],[49,-122.99]];
 assert.ok(distance([49,-122.995],line)<1e-7);
 assert.ok(Math.abs(distance([49.001,-122.995],line)-111)<1);
 assert.ok(distance([49,-122.98],line)>700)
});
test('negative longitudes and neighbouring tiles across a boundary',()=>{
 assert.deepEqual(nearbyTiles([49,-122.999],['-493_391','-492_392','-490_392']),['-493_391','-492_392'])
});
test('provider lists are sorted and distant lines are excluded',()=>{
 const line=[4900000,-12300000,4900001,-12300001];
 const s=JSON.stringify([7,[0,1],line]);
 assert.deepEqual(decode(s,['New','Another'],[49,-123])[0].providers,['Another','New']);
 assert.deepEqual(decode(s,['New','Another'],[50,-123]),[]);
 assert.throws(()=>decode(s,['New'],[49,-123]))
});
