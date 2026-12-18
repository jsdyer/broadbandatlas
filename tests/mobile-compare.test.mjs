import assert from 'node:assert/strict';
import test from 'node:test';
import {compare, nearbyProviders, roadCSV} from '../web/mobile-compare.mjs';
import {decode} from '../web/mobile.mjs';

const rows = [['A','B','C'],['A','C'],['B'],['C'],['C','A']].map(
  (providers,i)=>({id:500+i,providers,metres:100+i})
);
test('four disjoint groups count segments once and retain all other providers',()=>{
  assert.deepEqual([...nearbyProviders(rows)], [['A',3],['B',2],['C',4]]);
  const view = compare(rows,'A','B');
  assert.equal(view.total,5);
  assert.deepEqual([...view.groups.values()].map(i=>i.count), [5,1,2,1,1]);
  assert.deepEqual(compare(rows,'A','B','first').matches.map(i=>i.id), [501,504]);
  assert.deepEqual(compare(rows,'B','A','second').matches.map(i=>i.id), [501,504]);
  assert.deepEqual(compare(rows,'B').matches.map(i=>i.id), [500,502]);
  assert.deepEqual(compare(rows,'A','B','other').matches[0].providers,['C']);
  assert.equal(compare(rows,'A','D','both').matches.length,0);
  assert.equal(compare([], 'A','B','other').matches.length,0);
});
test('invalid pair selection and corrupt tiles are rejected',()=>{
  assert.throws(()=>compare(rows,'A','A'));
  assert.throws(()=>compare(rows,'A','B','toString'));
  assert.throws(()=>nearbyProviders([...rows,rows[0]]));
  for (const encoded of ['[1,[0,0],[4200000,-12000000,4200001,-12000000]]',
    '[1,[0],[4200000,-12000000,4200001]]','[1,["0"],[1,2,3,4]]','[1,[0],[1,2,null,4]]']) {
    assert.throws(()=>decode(encoded,['A'],[42,-120]));
  }
});
test('shareable export names the region, source, coverage denominator and selected matched roads',()=>{
  const meta = {source:'https://example.test', sha256:'abcd',regions:{BC:{fileDate:'2026-05-13'}}};
  const csv = roadCSV(compare(rows,'A','B','first'),meta,'BC');
  assert.equal(csv.trim().split('\r\n').length,3);
  assert.match(csv,/"BC",501,"Mobile Wireless","A \| C",101,"A","B","A without B",5,"2026-05-13","abcd"/);
  assert.match(csv,/Open Government Licence/);
  assert.doesNotMatch(csv,/500,|speed|household/i);
  const unsafe = [{id:1,metres:0,providers:['=formula']}];
  assert.match(roadCSV(compare(unsafe),meta,'BC'),/"'=formula"/);
});
