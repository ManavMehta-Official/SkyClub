import test from 'node:test';
import assert from 'node:assert/strict';
import {combineSegments,makeLiveQuotesHandler,validateQuote} from '../api/live-quotes.js';

const now=()=>new Date('2027-01-02T05:30:00Z');
const base={amountMinor:375000,currency:'INR',kind:'live',provider:'Fake partner fixture',label:'Dated fare',fetchedAt:now().toISOString(),expiresAt:'2027-01-02T05:35:00Z',complete:true};
const flight={...base,from:'BLR',to:'IXE',departureAt:'2027-01-03T05:30:00Z',arrivalAt:'2027-01-03T06:45:00Z'};
function res(){return {code:0,headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},json(body){this.body=body;return this}};}
const payload={origin:'Mahadevapura',destination:'Manipal Institute of Technology',date:'2027-01-03'};
const price=(n,extra={})=>({...base,amountMinor:n,exactEndpoints:true,...extra});

test('no credentials returns disconnected per-mode results without calling providers',async()=>{
 const r=res(), fail=()=>assert.fail('Unexpected provider use');
 const handler=makeLiveQuotesHandler({env:{},fetcher:fail,flightQuote:fail,busQuote:fail,cabQuote:fail,now});
 await handler({method:'POST',body:payload},r);
 assert.equal(r.code,200); assert.equal(r.headers['Cache-Control'],'no-store');
 assert.equal(r.body.providerStates.flight,'not-connected');
 assert(Object.values(r.body.modes).every(m=>m.kind==='unavailable'&&m.totalMinor===null));
 const bad=res(); await handler({method:'POST',body:{...payload,date:'2027-02-30'}},bad);
 assert.equal(bad.code,400);
});

test('requires all three live fees, exact cab endpoints, and nonexpired INR',()=>{
 const segments=[{key:'first',label:'Outbound cab',quote:price(65000)},{key:'ticket',label:'Flight',quote:base},{key:'last',label:'Final cab',quote:price(124000)}];
 assert.equal(combineSegments(segments,+now()).totalMinor,564000);
 assert.equal(combineSegments(segments,+now()).expiresAt,'2027-01-02T05:33:00.000Z');
 assert.equal(combineSegments(segments.map((s,i)=>i===2?{...s,quote:price(124000,{complete:false})}:s),+now()).totalMinor,null);
 assert.equal(combineSegments(segments.map((s,i)=>i===0?{...s,quote:price(65000,{exactEndpoints:false})}:s),+now()).totalMinor,null);
 assert.equal(combineSegments(segments,+now()+181000).totalMinor,null);
 assert.equal(validateQuote({...base,currency:'USD'},+now()),null);
 assert.equal(validateQuote({...base,bookingUrl:'javascript:alert(1)'},+now()).bookingUrl,null);
});

test('uses the ticket actual schedule to price both precise transfers',async()=>{
 const calls=[];
 const handler=makeLiveQuotesHandler({env:{FLIGHTAPI_KEY:'server-key',POINT_TO_POINT_CAB_URL:'https://partner.example.com/quote',POINT_TO_POINT_CAB_TOKEN:'server-token'},now,
  flightQuote:async(args)=>{assert.equal(args.domestic,true);assert.equal(args.from,'BLR');return flight},
  fetcher:async(url,req)=>{
   assert.equal(req.redirect,'error');
   const p=JSON.parse(req.body);calls.push(p);
   return {ok:true,json:async()=>({quote:p.modeOfMainLeg==='flight'?price(p.arriveBy?65000:124000,{durationMinutes:55}):null})};
  },
 });
 const r=res(); await handler({method:'POST',body:payload,headers:{}},r);
 assert.equal(r.body.modes.flight.totalMinor,564000);
 const first=calls.find(c=>c.arriveBy); const last=calls.find(c=>c.modeOfMainLeg==='flight'&&!c.arriveBy);
 assert.equal(first.pickupAt,'2027-01-03T02:00:00.000Z');
 assert.equal(first.arriveBy,'2027-01-03T03:30:00.000Z');
 assert.equal(last.pickupAt,'2027-01-03T07:30:00.000Z');
 assert.match(first.to,/Kempegowda/);
 assert.match(last.from,/Mangaluru/);
});

test('CabBazar city-only results never produce exact totals, stage is not fetched',async()=>{
 let count=0;
 const init={env:{FLIGHTAPI_KEY:'server-key',CABBAZAR_API_KEY:'server-cab-key',CABBAZAR_AIRPORT_IDS:'{"BLR":"city","IXE":"city"}'},now,flightQuote:async()=>flight,
  cabQuote:async(input)=>{count++;assert.match(input.departureAt,/\+05:30$/);return price(50000);}};
 const r=res();await makeLiveQuotesHandler(init)({method:'POST',body:payload},r);
 assert.equal(count,2); assert.equal(r.body.modes.flight.kind,'partial');assert.equal(r.body.modes.flight.totalMinor,null);
 assert.equal(r.body.modes.flight.segments[0].quote.exactEndpoints,false);
 const staged=res();
 await makeLiveQuotesHandler({...init,env:{...init.env,CABBAZAR_STAGE:'1'}})({method:'POST',body:payload},staged);
 assert.equal(count,2);assert.equal(staged.body.modes.flight.segments[0].quote,null);
});

test('rail gateway uses authorized endpoint, actual stops, no fabricated fare when no contract',async()=>{
 const calls=[];
 const handler=makeLiveQuotesHandler({env:{RAIL_QUOTE_URL:'https://partner.example.com/rail',RAIL_QUOTE_TOKEN:'rail-secret'},now,
  fetcher:async(url,req)=>{
   const p=JSON.parse(req.body);calls.push(p);
   assert.match(p.departureStation,/KSR/);assert.match(p.arrivalStation,/Udupi/);
   assert.equal(req.headers.authorization,'Bearer rail-secret');
   return {ok:true,json:async()=>({quote:{...base,amountMinor:56000,departurePoint:'Yeshwanthpur Junction',arrivalPoint:'Udupi Railway Station',departureAt:flight.departureAt,arrivalAt:flight.arrivalAt}})};
  },
 });
 const r=res();await handler({method:'POST',body:payload},r);
 assert.equal(calls.length,1);
 assert.equal(r.body.modes.train.segments[1].quote.amountMinor,56000);
 assert.equal(r.body.modes.train.totalMinor,null);
 assert(!JSON.stringify(r.body).includes('rail-secret'));
});
