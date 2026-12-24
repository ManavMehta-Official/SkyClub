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
