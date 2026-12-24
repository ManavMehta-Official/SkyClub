import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRouteDetailsHandler } from '../api/route-details.js';

function mockedRes(){
  return { code:0, headers:{}, setHeader(k,v){this.headers[k]=v}, status(n){this.code=n;return this}, json(body){this.body=body;return this} };
}
const env = {GEOAPIFY_API_KEY:'only-server-test-key'};
const response = data => ({ok:true,json:async()=>data});

test('no provider calls without a server key or valid POST body',async()=>{
  const fetcher=()=>{throw new Error('unexpected request')};
  const h=makeRouteDetailsHandler({env:{},fetcher});
  const r=mockedRes(); await h({method:'POST',body:{origin:'Delhi',destination:'Mumbai'}},r);
  assert.equal(r.code,503); assert.equal(r.headers['Cache-Control'],'no-store');
  const get=mockedRes(); await h({method:'GET'},get); assert.equal(get.code,405);
  const invalid=mockedRes(); await makeRouteDetailsHandler({env,fetcher})({method:'POST',body:{origin:'   ',destination:'Mumbai'}},invalid);
  assert.equal(invalid.code,400);
});
test('coordinates need no geocoding and produce a converted road estimate',async()=>{
  const requests=[];const h=makeRouteDetailsHandler({env,fetcher:async(url)=>{requests.push(url);return response({features:[{properties:{distance:24500,time:2100}}]})}});
  const r=mockedRes();await h({method:'POST',body:{origin:'12.9,77.6',destination:'13.2,77.7'}},r);
  assert.equal(r.code,200);assert.deepEqual(r.body.road,{km:24.5,minutes:35});
  assert.equal(requests.length,1);assert.equal(requests[0].hostname,'api.geoapify.com');assert(!JSON.stringify(r.body).includes(env.GEOAPIFY_API_KEY));
});
test('ambiguous geocodes do not produce a driving time',async()=>{
  const calls=[]; const h=makeRouteDetailsHandler({env,fetcher:async(url)=>{
    calls.push(url.pathname);return response({results:[{lat:12,lon:77,result_type:'building',rank:{confidence:.98}},{lat:13,lon:78,result_type:'building',rank:{confidence:.97}}]});
  }});
  const r=mockedRes();await h({method:'POST',body:{origin:'College of Engineering',destination:'13.2,77.7'}},r);
  assert.equal(r.code,200);assert.equal(r.body.road,null);assert.equal(r.body.origin,null);assert.deepEqual(calls,['/v1/geocode/search']);
});

test('place search returns bounded exact coordinates, without exposing provider keys',async()=>{
  const calls=[];
  const h=makeRouteDetailsHandler({env,fetcher:async(url)=>{
    calls.push(url);
    return response({results:[
      {lat:13.05,lon:77.68,formatted:'An example building, Bengaluru',city:'Bengaluru',state:'Karnataka',country:'India'},
      {lat:13.05,lon:77.68,formatted:'An example building, Bengaluru'},
      {lat:700,lon:77.68,formatted:'Not a real location'},
    ]});
  }});
  const r=mockedRes();await h({method:'POST',body:{action:'suggest',query:'An example building'}},r);
  assert.equal(r.code,200);
  assert.equal(r.body.places.length,1);
  assert.equal(r.body.places[0].lat,13.05);
  assert.equal(r.body.places[0].lon,77.68);
  assert.equal(calls[0].pathname,'/v1/geocode/autocomplete');
  assert.equal(calls[0].searchParams.get('text'),'An example building');
  assert(!JSON.stringify(r.body).includes(env.GEOAPIFY_API_KEY));
  const short=mockedRes();await h({method:'POST',body:{action:'suggest',query:'A'}},short);
  assert.equal(short.code,400);
  assert.equal(calls.length,1);
});

test('qualified city queries resolve without taking an unrecognized building as a city',async()=>{
  const h=makeRouteDetailsHandler({env,fetcher:async(url)=>{
    if(url.pathname.endsWith('routing')) return response({features:[{properties:{distance:65000,time:4800}}]});
    return response({results:[{lat:13,lon:77,result_type:'city',city:'Bengaluru',formatted:'Bengaluru, India',rank:{confidence:.99}}]});
  }});
  const city=mockedRes();await h({method:'POST',body:{origin:'Bengaluru, Karnataka, India',destination:'13.2,77.7'}},city);
  assert.equal(city.body.road.minutes,80);
  const building=mockedRes();await h({method:'POST',body:{origin:'An unknown house, Bengaluru',destination:'13.2,77.7'}},building);
  assert.equal(building.body.origin,null);
});

test('returns capped, deduplicated transfer distances alongside the main road option',async()=>{
  const calls=[];
  const h=makeRouteDetailsHandler({env,fetcher:async(url)=>{
    calls.push(url);
    if(url.pathname.endsWith('search')){
      const text=url.searchParams.get('text');
      if(text==='Station A')return response({results:[{result_type:'amenity',lat:12.94,lon:77.61,formatted:'Station A',rank:{confidence:.99}}]});
      return {ok:false};
    }
    return response({features:[{properties:{distance:10000,time:1200}}]});
  }});
  const start={side:'start',hub:'Station A',from:'My home',to:'Station A'};
  const r=mockedRes();await h({method:'POST',body:{origin:'12.9,77.6',destination:'13.2,77.7',transfers:[
    start,start,{side:'end',hub:'Unknown terminal',from:'Unknown terminal',to:'Final place'}
  ]}},r);
  assert.deepEqual(r.body.road,{km:10,minutes:20});
  assert.deepEqual(r.body.transfers,[{from:'My home',to:'Station A',km:10,minutes:20}]);
  assert.equal(calls.filter(url=>url.searchParams.get('text')==='Station A').length,1);
});
