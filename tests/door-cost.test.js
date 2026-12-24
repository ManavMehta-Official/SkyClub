import {test} from 'node:test';
import assert from 'node:assert/strict';
import {composeTripCosts,tripCostSources} from '../src/door-cost.js';
const pt = (label,id,extra={})=>({label,city:id?{id}:null,...extra});
const leg=(from,to)=>({from,to});
const start=pt('Mahadevapura, Bengaluru','bengaluru');
const end=pt('MIT Manipal','manipal');
const mode=(id,firstHub,lastHub,estimate={})=>({
  id,estimate,legs:[leg(start.label,firstHub),leg(firstHub,lastHub),leg(lastHub,end.label)],
});
const flight=mode('flight','Kempegowda International Airport (BLR)','Mangaluru International Airport (IXE)',
  {time:[310,380],timeScope:'door-to-door',cost:[4500,7600],costScope:'corridor-reference'});
const bus=mode('bus','Kempegowda Bus Station, Bengaluru','Manipal Bus Stand, Karnataka');
const train=mode('train','KSR Bengaluru Railway Station','Udupi Railway Station');
const calc=option=>option.estimate.costBreakdown.reduce((s,r)=>[s[0]+r.range[0],s[1]+r.range[1]],[0,0]);
test('every seeded Bengaluru–Manipal paid mode includes first cab, fare, and last cab',()=>{
  const result=composeTripCosts([flight,bus,train],start,end);
  for(const option of result){
    assert.equal(option.estimate.costScope,'door-to-door');
    assert.deepEqual(option.estimate.costBreakdown.map(r=>r.unit),['vehicle','person','vehicle']);
    assert.ok(option.estimate.costBreakdown.every(r=>r.range[0]>0));
    assert.deepEqual(option.estimate.cost,calc(option));
  }
  assert.deepEqual(result[0].estimate.costBreakdown[1].range,[4500,9200]); // no old bundled fare
  assert.ok(tripCostSources(result).some(source=>source.href.includes('airindia.com')));
});
test('uses matched measured miles, ignores reverse or missing directions',()=>{
  const first=flight.legs[0];
  const before=composeTripCosts([flight],start,end)[0].estimate;
  const provider={transfers:[{...first,from:first.to,to:first.from,km:200},{...first,km:17.3,minutes:25}]};
  const after=composeTripCosts([flight],start,end,provider)[0].estimate;
  assert.notDeepEqual(before.costBreakdown[0].range,after.costBreakdown[0].range);
  assert.match(after.costBreakdown[0].basis,/17.3 km/);
  assert.deepEqual(before.costBreakdown[2].range,after.costBreakdown[2].range);
});
test('Dharwad bus never combines overlapping historical trip and cab budgets',()=>{
  const a=pt('Dharwad','dharwad'), b=pt('SMIT','smit');
  const bus={id:'bus',estimate:{cost:[9500,11000],costScope:'regional-reference'},
    legs:[leg(a.label,'Dharwad Central Bus Stand'),leg('Dharwad Central Bus Stand','Siliguri'),leg('Siliguri',b.label)]};
  const o=composeTripCosts([bus],a,b)[0].estimate;
  assert.equal(o.cost,null);
  assert.equal(o.costScope,'priced-legs');
  assert.equal(o.costBreakdown[1].range,null);
  assert.deepEqual(o.knownCost,o.costBreakdown[0].range);
});
test('Dharwad air shows a composed budget only when the historical fare is explicitly unbundled',()=>{
  const a=pt('Dharwad','dharwad'), b=pt('SMIT','smit');
  const f={id:'flight',estimate:{cost:[9500,23500],costScope:'ticket-reference',timeScope:'regional-reference'},
    legs:[leg(a.label,'Hubballi Airport (HBX)'),leg('Hubballi Airport (HBX)','Bagdogra Airport (IXB)'),leg('Bagdogra Airport (IXB)',b.label)]};
  const result=composeTripCosts([f],a,b)[0];
  assert.deepEqual(result.estimate.cost,[13100,29100]);
  assert.equal(result.estimate.status,'partial');
  assert.equal(composeTripCosts([{...f,estimate:{...f.estimate,costScope:'corridor-reference'}}],a,b)[0].estimate.cost,null);
});
test('foreign or unresolved locations do not inherit domestic cash fares',()=>{
  for (const a of [pt('Singapore','singapore'),pt('Unknown place')]) {
    const o=composeTripCosts([flight],a,end)[0].estimate;
    assert.equal(o.cost,null);
    assert.ok(o.costBreakdown.every(row=>!row.range));
  }
});
test('mapped road estimates own-car fuel as a priced part only',()=>{
  const road={id:'road',estimate:{time:[60,60]}};
  const result=composeTripCosts([road],pt('Dharwad','dharwad'),end,{road:{km:100,minutes:60}})[0].estimate;
  assert.equal(result.cost,null);
  assert.deepEqual(result.knownCost,[500,1000]);
  assert.equal(result.costBreakdown[1].range,null);
  assert.equal(result.costUnit,'vehicle');
});

