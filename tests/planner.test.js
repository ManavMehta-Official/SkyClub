import {test} from 'node:test';
import assert from 'node:assert/strict';
import { examples, suggestPlaces, planTrip, parseCoordinates } from '../src/planner.js';

test('Bengaluru to MIT offers genuine named air and rail hubs and links to the final address', () => {
  const result = planTrip('Bangalore', 'MIT Manipal');
  assert.equal(result.verifiedGuide,true);
  assert.deepEqual(result.options.map(x=>x.id),['bus','train','flight','road']);
  const air = result.options.find(x=>x.id === 'flight');
  const rail = result.options.find(x=>x.id === 'train');
  assert.match(air.legs[1].to,/IXE/);
  assert.match(rail.legs[1].to,/Udupi/);
  const params = new URL(air.legs[2].href).searchParams;
  assert.equal(params.get('origin'),'Mangaluru International Airport (IXE)');
  assert.equal(params.get('destination'),'MIT Manipal');
  assert.ok(result.sources.length);
});

test('Dharwad to SMIT uses Bagdogra and New Mal and does not imply a direct service', () => {
  const result = planTrip('Dharwad','MIT Sikkim');
  assert.equal(result.verifiedGuide,true);
  assert.match(result.note,/direct service is not assumed/i);
  assert.match(result.options[0].legs[1].from,/HBX/);
  assert.match(result.options[0].legs[1].to,/IXB/);
  assert.ok(result.options[1].legs.some(leg=>leg.to.includes('NMZ')));
  assert.deepEqual(result.options.map(x=>x.id),['flight','train','bus','road']);
  assert.ok(result.options.every(x=>x.estimate.time?.length===2));
  assert.ok(result.sources.some(x=>x.href.includes('smu.edu.in')));
});

test('an unlisted exact address or building is kept and checked rather than marked verified', () => {
  const origin = 'No. 4, Example Road, Hyderabad';
  const dest = 'A & B Convention Hall, Downtown';
  const result = planTrip(origin,dest);
  assert.equal(result.verifiedGuide,false);
  assert.match(result.note,/not live fares/);
  assert.equal(result.destination,dest);
  assert.ok(result.options.every(opt=>opt.legs.every(leg => new URL(leg.href).protocol === 'https:')));
  const params = new URL(result.directions).searchParams;
  assert.equal(params.get('origin'),origin);
  assert.equal(params.get('destination'),dest);
  const air = result.options.find(x=>x.id === 'flight');
  assert.match(air.legs[0].to,/HYD/);
  assert.equal(new URL(air.legs[2].href).searchParams.get('query'),'airport near ' + dest);
});

test('international endpoints retain an honest outbound flight check', () => {
  const result = planTrip('Bengaluru','Marina Bay Sands, Singapore');
  const air = result.options.find(x=>x.id === 'flight');
  assert.match(air.legs[1].to,/SIN/);
  assert.match(air.legs[1].from,/BLR/);
  assert.equal(new URL(air.legs[2].href).searchParams.get('destination'), 'Marina Bay Sands, Singapore');
});

test('accepts valid map coordinates and rejects out-of-range pins', () => {
  assert.equal(parseCoordinates(' 12.98, 77.60 '),'12.98,77.6');
  assert.equal(parseCoordinates('180, 180'),null);
  assert.throws(()=>planTrip('91,180','Bengaluru'),/valid latitude/i);
  assert.equal(new URL(planTrip('12.98,77.6','SMIT').directions).searchParams.get('origin'),'12.98,77.6');
});

test('same-city addresses get local options, and missing or duplicate input is rejected', () => {
  const travel = planTrip('Café A, Bengaluru','Office B, Bengaluru');
  assert.deepEqual(travel.options.map(x=>x.id),['road','transit']);
  assert.throws(()=>planTrip('  ','Bengaluru'),/Enter both/);
  assert.throws(()=>planTrip('Bangalore','Bengaluru'),/different/);
});

test('suggestions match aliases, examples are usable, and unknown destinations still plan', () => {
  assert.equal(suggestPlaces('smit')[0].label,'Sikkim Manipal Institute of Technology');
  assert.equal(suggestPlaces('bangalore')[0].label,'Bengaluru');
  assert.deepEqual(suggestPlaces(''),[]);
  assert.deepEqual(suggestPlaces('No known destination 017'),[]);
  for (const {origin,destination} of examples) assert.ok(planTrip(origin,destination).options.length >= 2);
});


test('all mode results include estimates and optional mapped road overrides only driving', () => {
  const original = planTrip('Bengaluru','MIT Manipal');
  assert.ok(original.options.every(x => x.estimate.time?.length === 2));
  const result = planTrip('Bengaluru','MIT Manipal',{
    origin:{lat:12.9,lon:77.6,label:'Bengaluru'},
    destination:{lat:13.35,lon:74.79,label:'MIT Manipal, Manipal'},
    road:{km:401.8,minutes:385}
  });
  assert.deepEqual(result.options.find(x=>x.id==='road').estimate.time,[385,385]);
  assert.deepEqual(result.options.find(x=>x.id==='road').estimate.cost,[6200,7600]);
  assert.deepEqual(result.options.find(x=>x.id==='road').estimate.costAlternative.range,[2200,3700]);
  assert.equal(result.roadProvider,true);
  assert.deepEqual(result.options.find(x=>x.id==='bus').estimate,original.options.find(x=>x.id==='bus').estimate);
});

test('Mahadevapura activates Bengaluru–Manipal comparisons without losing the actual pickup',()=>{
  for(const place of ['mahadevapura','Mahadevapura, Bengaluru','Whitefield','Marathahalli']){
    const trip=planTrip(place,'Manipal Institute of Technology');
    assert.equal(trip.verifiedGuide,true);
    assert.equal(trip.options.length,4);
    assert.ok(trip.options.every(option=>option.estimate.time?.length===2));
    assert.match(new URL(trip.directions).searchParams.get('origin'),/bengaluru/i);
  }
  assert.notEqual(planTrip('Mahadevapura, Mysuru','Manipal').verifiedGuide,true);
  assert.equal(suggestPlaces('mahadeva')[0].label,'Mahadevapura');
  assert.equal(suggestPlaces('mahadeva')[0].detail,'Bengaluru, Karnataka, India');
});

test('sends named first and last mile hubs for each mode to the routing provider',()=>{
  const result=planTrip('mahadevapura','Manipal Institute of Technology');
  assert.equal(result.transferRequests.length,6);
  assert.ok(result.transferRequests.some(v=>v.side==='start'&&/BLR/.test(v.hub)&&/Mahadevapura/.test(v.from)));
  assert.ok(result.transferRequests.some(v=>v.side==='end'&&/IXE/.test(v.hub)&&/Manipal/.test(v.to)));
  assert.deepEqual(planTrip('Unknown House','Unknown Building').transferRequests,[]);
});
