import { test } from 'node:test';
import assert from 'node:assert/strict';
import { choices, communityIndex, nearbyRegions } from '../web/locations.mjs';
const places = communityIndex([
  ['Halifax','NS',44.64876,-63.60188], ['Langley','BC',49.10378,-122.65883],
  ["St. John's",'NL',47.56375,-52.72577], ['Montréal','QC',45.5,-73.6],
  ['Richmond','BC',49.15,-123.15], ['Richmond','ON',42.76,-80.84], ['Richmond','ON',45.19,-75.83]
], [['BC','British Columbia',11200],['NS','Nova Scotia'],['NL','Newfoundland and Labrador'],['QC','Quebec'],['ON','Ontario']]);

test('community and province are resolved together, including accents and smart punctuation', () => {
  for (const [query,index] of [['Halifax, NS',0], ['Langley BC',1],['Langley, British Columbia',1],['St. John’s, NL',2],['Montreal, Québec',3]]) {
    assert.deepEqual(choices(places,query,'BC'), [places[index]]);
  }
  assert.deepEqual(choices(places,'Halifax, BC','NS'), []);
});

test('do not guess between same-name communities in one province', () => {
  assert.equal(choices(places,'Richmond, ON','BC').length,2);
  assert.deepEqual(choices(places,places[6].text,'BC'), [places[6]]);
  assert.deepEqual(choices(places,'Richmond','BC'), [places[4]]);
});

test('offer nearby provinces on empty searches without asserting service there', () => {
  assert.deepEqual(nearbyRegions(places,[44.65,-63.58],'BC',35),['NS']);
  assert.deepEqual(nearbyRegions(places,[44.65,-63.58],'NS',35),[]);
  assert.deepEqual(nearbyRegions(places,[60,-100],'NS',35),[]);
});
