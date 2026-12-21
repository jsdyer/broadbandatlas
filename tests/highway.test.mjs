import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {analyse,changes,signalAtZero,distance} from '../web/highway-101/route.mjs';
const route=JSON.parse(readFileSync(new URL('../web/highway-101/baseline.json',import.meta.url)));
test('reference edition follows both carriageways at exit 5',()=>{
  for (const [d,metres,unmatched,added,exit] of [['WB',308789,8025,2200,44274],['EB',308755,6825,2175,263395]]) {
    const result=analyse(route[d],'Eastlink','Rogers');
    assert.equal(route[d].exits.find(e=>e[1]==='5')[0],exit);
    assert.equal(Object.values(result.lengths).reduce((a,b)=>a+b),metres);
    assert.equal(result.lengths.unknown,unmatched);
    assert.equal(result.lengths.second,added);
    assert.equal(result.pairLongest,0);
    assert.equal(analyse(route[d],'Rogers','Eastlink').lengths.first,added);
  }
  assert.equal(distance(2175),'2.18 km');
});
test('unknowns end both gaps and are excluded from change totals',()=>{
  const r={metres:120,matched:95,runs:[[0,1,['Z']],[25,2,['B']],[50,null,[]],[75,3,['Z']]]};
  const report=analyse(r,'A','B');
  assert.equal(report.longest,50);
  assert.equal(report.pairLongest,45);
  assert.deepEqual(changes(r,{metres:120,runs:[[0,4,['Z']],[90,5,['A']]]},'A','B'),{changed:55,uncertain:25});
  assert.equal(changes(r,{metres:125},'A','B'),null);
  assert.throws(()=>analyse(r,'A','A'));
});
test('Signal Walk uses the nearest serving cell, excluding neighbours and distant readings',()=>{
  const reading={record:'LTE',role:'PRIMARY_SERVING',seconds:-1,rsrpDbm:-101};
  const report={format:'Signal Walk 1',walks:[[{...reading,role:'NEIGHBOR',seconds:0},reading],[{...reading,seconds:17}]]};
  assert.deepEqual(signalAtZero(report),['LTE -101 dBm at -1 s','No serving measurement within 15 s']);
  assert.throws(()=>signalAtZero({}));
});
