import {test} from 'node:test';
import assert from 'node:assert/strict';
import {estimateTrip,straightLineKm} from '../src/estimates.js';
const end = (label,id,air,coords=null) => ({label,query:label,coords,city:id?{id,air}:null});
const blr = end('Bengaluru','bengaluru','Kempegowda International Airport (BLR)');
const mit = end('MIT Manipal','manipal','Mangaluru International Airport (IXE)');
const dhar = end('Dharwad','dharwad','Hubballi Airport (HBX)');
const smit = end('SMIT','smit','Bagdogra Airport (IXB)');
test('all four Manipal modes have useful, clearly scoped numbers',()=>{
  const p=estimateTrip(blr,mit);
  for(const mode of ['road','bus','train','flight']){
    const m=p.metrics[mode];
    assert.ok(m.time[0]>0&&m.time[1]>m.time[0],mode);
    assert.ok(m.cost[0]>0&&m.cost[1]>m.cost[0],mode);
    assert.equal(m.timeScope,'door-to-door');
  }
  assert.equal(p.metrics.road.costUnit,'vehicle');
  assert.equal(p.metrics.road.costScope,'fuel-only');
  assert.equal(p.metrics.bus.costScope,'ticket-reference');
  assert.equal(p.metrics.bus.status,'partial');
  assert.equal(p.metrics.flight.costScope,'corridor-reference');
  assert.ok(p.sources.length >= 5);
});
test('Dharwad to SMIT shows indicative regional comparison without promising direct service',()=>{
  const p=estimateTrip(dhar,smit);
  for(const m of ['road','bus','train','flight']){
    assert.equal(p.metrics[m].status,'partial');
    assert.equal(p.metrics[m].timeScope,'regional-reference');
    assert.ok(p.metrics[m].time[0] > 0);
  }
  assert.match(p.metrics.bus.note,/No through bus/);
  assert.match(p.metrics.train.note,/layovers/);
});
test('unknown places fail open without inventing mapped roads or flights',()=>{
  const p=estimateTrip(end('Building X'),end('House Y'));
  assert.equal(p.straightLineKm,null);
  assert.ok(Object.values(p.metrics).every(x=>!x.cost&&!x.time&&x.status==='unavailable'));
});
test('pasted positive, negative and zero coordinates give distance only',()=>{
  const p=estimateTrip(end('Origin',null,null,'-1,0'),end('Destination',null,null,'1,0'));
  assert.ok(p.straightLineKm>=222 && p.straightLineKm<=223);
  assert.equal(p.metrics.flight.distanceScope,'place-airline-distance');
  assert.equal(p.metrics.road.distance,null);
  assert.equal(p.metrics.transit.time,null);
});
test('antipodal distance remains finite',()=>assert.ok(straightLineKm([90,0],[-90,0])>20000));

