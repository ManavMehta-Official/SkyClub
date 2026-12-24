import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getLiveFlightQuote,parseLiveFlightQuote} from '../src/live/flight-live.js';
const now = new Date('2026-12-24T06:00:30Z');
const q = {from:'BLR',to:'IXE',date:'2027-01-04',adultCount:2,domestic:true};
const option = (amount,segment,timestamp='2026-12-24T05:59:50') => ({
  pricing_options:[{
    id:'opt-'+segment,agent_ids:['agent'],unpriced_type:'',
    price:{amount,update_status:'current',last_updated:timestamp},
    items:[{agent_id:'agent',url:'/transport_deeplink/4.0/IN/en-IN/INR/agent/2/123.456.2027-01-04/air/airli/flights?passengers=2&ticket_price='+amount,
      segment_ids:[segment],price:{amount,update_status:'current',last_updated:timestamp}}],
  }],
});
const payload = () => ({
  itineraries:[{leg_ids:['a'],...option(8878.42,'s1')},{leg_ids:['b'],...option(7122.99,'s2')}],
  legs:[
    {id:'a',origin_place_id:123,destination_place_id:456,departure:'2027-01-04T05:00:00',arrival:'2027-01-04T06:00:00',segment_ids:['s1'],duration:60},
    {id:'b',origin_place_id:123,destination_place_id:456,departure:'2027-01-04T14:15:00',arrival:'2027-01-04T15:25:00',segment_ids:['s2'],duration:70},
  ],
  places:[{id:123,display_code:'BLR'},{id:456,iata_code:'IXE'}],
  agents:[{id:'agent',name:'Example Air'}],
});
test('matches the cheapest current INR quote to the same dated flight; does not manufacture a booking URL',()=>{
  const r=parseLiveFlightQuote(payload(),q,{now});
  assert.equal(r.amountMinor,712299);
  assert.equal(r.durationMinutes,70);
  assert.equal(r.departureAt,'2027-01-04T14:15:00+05:30');
  assert.equal(r.arrivalAt,'2027-01-04T15:25:00+05:30');
  assert.equal(r.from,'BLR');
  assert.equal(r.to,'IXE');
  assert.equal(r.bookingUrl,undefined);
  assert.equal(r.kind,'live');
});
test('a route without independently known time zones never assumes the destination time',()=>{
  const data=payload();
  data.legs[1].departure='2027-01-04T14:15:00+05:30';
  const r=parseLiveFlightQuote(data,{...q,domestic:false},{now});
  assert.equal(r.departureAt,'2027-01-04T14:15:00+05:30');
  assert.equal(r.arrivalAt,null);
});
test('skips wrong date, bad route, stale quotes and unpriced options',()=>{
  const data=payload();
  data.legs[1].departure='2027-01-05T14:15:00';
  data.itineraries[0].pricing_options[0].price.last_updated='2026-12-24T00:05:00';
  assert.equal(parseLiveFlightQuote(data,q,{now}),null);
  const wrongRoute=payload();
  wrongRoute.places[1].iata_code='BOM';
  assert.equal(parseLiveFlightQuote(wrongRoute,q,{now}),null);
  const unpriced=payload();
  for (const it of unpriced.itineraries) it.pricing_options[0].unpriced_type='UNPUBLISHED';
  assert.equal(parseLiveFlightQuote(unpriced,q,{now}),null);
});
test('refuses foreign or ambiguous currency and mismatched link passenger count',()=>{
  const data=payload();
  for (const trip of data.itineraries) trip.pricing_options[0].items[0].url=trip.pricing_options[0].items[0].url.replace('/INR/','/USD/');
  assert.equal(parseLiveFlightQuote(data,q,{now}),null);
  assert.equal(parseLiveFlightQuote(payload(),{...q,adultCount:1},{now}),null);
  const metadata=payload();
  metadata.currency='USD';
  assert.equal(parseLiveFlightQuote(metadata,q,{now}),null);
});
test('explicit same-option HTTPS booking URL allowed but credentials and raw provider links are refused',()=>{
  const valid=payload();
  valid.itineraries[1].pricing_options[0].deepLink='https://example.org/booking?id=22';
  assert.equal(parseLiveFlightQuote(valid,q,{now}).bookingUrl,'https://example.org/booking?id=22');
  assert.equal(parseLiveFlightQuote(valid,q,{now,secrets:['id=22']}).bookingUrl,undefined);
  valid.itineraries[1].pricing_options[0].deepLink='https://api.flightapi.io/onewaytrip/secret';
  assert.equal(parseLiveFlightQuote(valid,q,{now}).bookingUrl,undefined);
});
test('uses a server-only no-cache request to the documented endpoint and degrades on rate limits',async()=>{
  const data=payload();
  const r=await getLiveFlightQuote(q,{key:'fixture-only-key',now:()=>now,fetcher: async (url,req)=>{
    assert.equal(url.href,'https://api.flightapi.io/onewaytrip/fixture-only-key/BLR/IXE/2027-01-04/2/0/0/Economy/INR?region=IN');
    assert.equal(req.redirect,'error');
    assert.equal(req.cache,'no-store');
    assert.equal(req.signal.aborted,false);
    return {ok:true,json:async()=>data};
  }});
  assert.equal(r.amountMinor,712299);
  assert.ok(!JSON.stringify(r).includes('fixture-only-key'));
  assert.equal(await getLiveFlightQuote(q,{key:'fixture-only-key',fetcher:async()=>({ok:false,status:429})}),null);
  assert.equal(await getLiveFlightQuote({...q,date:'2027-02-30'},{key:'fixture-only-key',fetcher:async()=>{throw new Error('invalid input reached upstream')}}),null);
});

