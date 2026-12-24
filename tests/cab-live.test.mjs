
import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchCabQuote, fetchOutstationQuote } from '../src/live/cab-live.js';
const when='2027-01-02T04:15:00+05:30', id='airport-id';
const input={airportIata:'IXE',city:'udupi',side:'end',departureAt:when,adultCount:4};
const env={CABBAZAR_API_KEY:'server-key',CABBAZAR_AIRPORT_IDS:JSON.stringify({IXE:id})};
const terms=['Vehicle and fuel charges included','Driver Night Charges included','Toll and state tax included','Parking charges extra if applicable'];
const rows=[
  {carType:'hatchback',estimatedPrice:700,estimatedGst:35},
  {carType:'sedan',estimatedPrice:1000,estimatedGst:50,advanceAmount:150},
  {carType:'suv',estimatedPrice:1390,estimatedGst:69.50}
];
function mocked({cities=['Udupi'],options=rows,fixed=true,providerTerms=terms,wrongDetails=false}={}) {
  const calls=[];
  const fetcher=async (url,init)=>{
    calls.push({url,init});
    if (new URL(url).pathname.endsWith('/airport/destination')) return {ok:true,json:async()=>cities};
    const req=JSON.parse(init.body);
    return {ok:true,json:async()=>({
      details:{...req,airportId:wrongDetails?'wrong-id':req.airportId,isFixedRoute:fixed,terms:providerTerms},fareChart:options})};
  };
  return {calls,fetcher};
}
test('uses exact provider city and fare endpoint, IST date, capacity, full fare plus GST',async()=>{
  const {calls,fetcher}=mocked();
  const result=await fetchCabQuote(input,{env,fetcher});
  assert.equal(result.amountMinor,105000);
  assert.equal(result.currency,'INR');
  assert.equal(result.kind,'live');
  assert.equal(result.complete,false);
  assert.match(result.note,/parking/i);
  assert.ok(!JSON.stringify(result).includes('server-key'));
  assert.equal(calls.length,2);
  assert.equal(new URL(calls[0].url).pathname,'/partner/api/airport/destination');
  assert.equal(new URL(calls[0].url).searchParams.get('fareType'),'from-airport');
  assert.deepEqual(JSON.parse(calls[1].init.body),{key:'server-key',airportId:id,destinationCity:'Udupi',fareType:'from-airport',departureAt:'02/01/2027 04:15'});
  assert.equal(calls[1].init.redirect,'error');
});
test('only marks a fixed route complete when parking is expressly included',async()=>{
  const {fetcher}=mocked({providerTerms:['Parking included','Toll and state tax included']});
  const result=await fetchCabQuote(input,{env,fetcher});
  assert.equal(result.complete,true);
  const conflicting=mocked({providerTerms:['Parking included','Parking extra if applicable']});
  assert.equal((await fetchCabQuote(input,{env,fetcher:conflicting.fetcher})).complete,false);
  const nonfixed=mocked({fixed:false,providerTerms:['Parking included']});
  assert.equal((await fetchCabQuote(input,{env,fetcher:nonfixed.fetcher})).complete,false);
});
test('stage switch, start side, no lead or payment',async()=>{
  const {calls,fetcher}=mocked();
  assert.ok(await fetchCabQuote({...input,side:'start'},{env:{...env,CABBAZAR_STAGE:'1'},fetcher}));
  assert.equal(calls.length,2);
  assert.ok(calls.every(call=>new URL(call.url).hostname==='api.stage.cabbazar.com'));
  assert.equal(JSON.parse(calls[1].init.body).fareType,'to-airport');
});
test('fails closed without key or city/map/time match or with malformed price',async()=>{
  for(const failedEnv of [{},{...env,CABBAZAR_AIRPORT_IDS:'{}'},{...env,CABBAZAR_AIRPORT_IDS:'bad'}])
    assert.equal(await fetchCabQuote(input,{env:failedEnv,fetcher:()=>assert.fail()}),null);
  for(const departureAt of ['2027-02-30T04:15:00+05:30','2027-01-02T04:15','2027-01-02T04:15Z'])
    assert.equal(await fetchCabQuote({...input,departureAt},{env,fetcher:()=>assert.fail()}),null);
  for(const fixture of [{cities:['Udupi District']},{cities:['UDUPI','Udupi']},{wrongDetails:true},
    {options:[{carType:'sedan',estimatedPrice:1000}]},{options:[{carType:'sedan',estimatedPrice:'1000',estimatedGst:50}]}])
    assert.equal(await fetchCabQuote(input,{env,fetcher:mocked(fixture).fetcher}),null);
});

test('outstation fare uses authenticated directory IDs and never claims exact addresses',async()=>{
  const a={address:'Bengaluru, India',placeId:'CABBAZAR_from'};
  const b={address:'Manipal, India',placeId:'CABBAZAR_to'};
  const env={CABBAZAR_API_KEY:'secret',CABBAZAR_CITY_PLACES:JSON.stringify({Bengaluru:a,Manipal:b})};
  const quote=await fetchOutstationQuote({originCity:'Bengaluru',destinationCity:'Manipal',departureAt:'2027-01-03T09:00:00+05:30',adultCount:1},{
    env,now:()=>new Date('2027-01-02T05:00:00Z'),
    fetcher:async(url,req)=>{
      assert.match(url,/\/fare$/);
      const fields=JSON.parse(req.body);
      assert.deepEqual(fields.itinerary,[a,b]); assert.equal(fields.isReturn,false);
      return {ok:true,json:async()=>({details:{departureAt:fields.departureAt,isReturn:false,itinerary:[a,b],isFixedRoute:false},
        fareChart:[{carType:'sedan',estimatedPrice:5000,estimatedGst:250,tollInclusivePrice:{estimatedPrice:6000,estimatedGst:300}}]})};
    }
  });
  assert.equal(quote.amountMinor,630000);
  assert.equal(quote.complete,false);
  assert.equal(quote.exactEndpoints,false);
});
