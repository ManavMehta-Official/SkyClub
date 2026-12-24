import { isIP } from 'node:net';
import { planTrip } from '../src/planner.js';
import { getLiveFlightQuote } from '../src/live/flight-live.js';
import { fetchCabQuote, fetchOutstationQuote } from '../src/live/cab-live.js';
import { getLiveBusQuote } from '../src/live/bus-live.js';

const MINUTE = 60000;
const QUOTE_WINDOW = 3 * MINUTE;
const safeText = (value, max = 180) => typeof value === 'string' ? value.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, max) : '';
const zoned = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
function parseTime(s) { return zoned.test(s || '') ? Date.parse(s) : NaN; }
const iso = n => new Date(n).toISOString();
const ist = n => iso(n+330*MINUTE).slice(0,19)+'+05:30';
const indiaDate = time => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(time);
const indiaCities = new Set(['Bengaluru','Manipal','Dharwad','Majitar','Mumbai','New Delhi','Mangaluru','Goa','Hyderabad','Kolkata','Chennai','Pune']);
const airport = (value) => /\(([A-Z]{3})\)\s*$/.exec(value || '')?.[1] || '';
function validDate(date,now) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return false;
  const parsed = Date.parse(date+'T00:00:00Z');
  return Number.isFinite(parsed) && iso(parsed).slice(0,10) === date &&
    date >= indiaDate(now) && date <= indiaDate(now+330*86400000);
}
function publicHttps(value) {
  if (typeof value !== 'string' || value.length > 2000) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return url.protocol === 'https:' && !url.username && !url.password && 
      host.includes('.') && !isIP(host) && !/\.(?:localhost|local|internal|test)$/.test(host) ? url.href : null;
  } catch { return null; }
}
function point(point) {
  if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lon) || Math.abs(point.lat)>90 || Math.abs(point.lon)>180) return null;
  return {lat:point.lat,lon:point.lon};
}
const same = (a,b) => typeof a==='string' && typeof b==='string' && a.trim().toLowerCase()===b.trim().toLowerCase();
const inr = value => typeof value === 'string' && value.toUpperCase() === 'INR';
export function validateQuote(quote, nowMs) {
  if (!quote || quote.kind!=='live' || !inr(quote.currency) || !Number.isSafeInteger(quote.amountMinor) ||
      quote.amountMinor < 0 || quote.amountMinor > 100000000) return null;
  const fetched = parseTime(quote.fetchedAt);
  const expiry = quote.expiresAt == null ? fetched+QUOTE_WINDOW : Math.min(parseTime(quote.expiresAt),fetched+QUOTE_WINDOW);
  if (!Number.isFinite(fetched) || fetched > nowMs+30000 || fetched < nowMs-QUOTE_WINDOW ||
      !Number.isFinite(expiry) || expiry <= nowMs || expiry <= fetched) return null;
  const provider=safeText(quote.provider,80), label=safeText(quote.label,120);
  if (!provider || !label) return null;
  const depart = parseTime(quote.departureAt), arrive = parseTime(quote.arrivalAt);
  const duration = Number.isFinite(quote.durationMinutes) && quote.durationMinutes > 0 && quote.durationMinutes <= 10080 ? quote.durationMinutes : null;
  return {kind:'live',amountMinor:quote.amountMinor,currency:'INR',fetchedAt:iso(fetched),expiresAt:iso(expiry),
    provider,label,complete:quote.complete===true, exactEndpoints:quote.exactEndpoints===true,
    note:safeText(quote.note,250),durationMinutes:duration,departureAt:Number.isFinite(depart)?iso(depart):null,
    arrivalAt:Number.isFinite(arrive)?iso(arrive):null,departurePoint:safeText(quote.departurePoint),
    arrivalPoint:safeText(quote.arrivalPoint),bookingUrl:publicHttps(quote.bookingUrl)};
}
const segment = (key,label,quote=null) => ({key,label,quote});
export function combineSegments(segments,nowMs) {
  const refreshed = segments.map(({key,label,quote})=>segment(key,label,validateQuote(quote,nowMs)));
  const priced=refreshed.filter(s=>s.quote).length;
  const all=refreshed.length>0 && refreshed.every(s=>s.quote?.complete && (s.key==='ticket' || s.quote.exactEndpoints));
  return {kind:all?'live':priced?'partial':'unavailable',totalMinor:all?refreshed.reduce((n,s)=>n+s.quote.amountMinor,0):null,
    expiresAt:all?refreshed.map(s=>s.quote.expiresAt).sort()[0]:null,segments:refreshed};
}
function providerConfig(env) {
  return {
    flight:env.FLIGHTAPI_KEY || publicHttps(env.FLIGHT_QUOTE_URL) && env.FLIGHT_QUOTE_TOKEN?'configured':'not-connected',
    bus:env.TBO_BUS_TOKEN && env.TBO_BUS_CITY_IDS?'configured':'not-connected',
    rail:publicHttps(env.RAIL_QUOTE_URL) && env.RAIL_QUOTE_TOKEN?'configured':'not-connected',
    cab:publicHttps(env.POINT_TO_POINT_CAB_URL) && env.POINT_TO_POINT_CAB_TOKEN || env.CABBAZAR_STAGE!=='1' && env.CABBAZAR_API_KEY && (env.CABBAZAR_AIRPORT_IDS || env.CABBAZAR_CITY_PLACES)?'configured':'not-connected',
  };
}

async function gateway({url,token,body,fetcher,signal}) {
  const destination=publicHttps(url);
  if (!destination || !token) return null;
  const r=await fetcher(destination,{method:'POST',redirect:'error',signal,headers:{
    'content-type':'application/json',accept:'application/json',authorization:'Bearer '+token,
  },body:JSON.stringify(body)});
  if (!r.ok) return null;
  const result=await r.json();
  return result?.quote || null;
}
const anyResult = async fn => {try { return await fn(); } catch { return null; }};
function transferTiming(mode,quote,side,nowMs) {
  const depart=parseTime(quote?.departureAt), arrive=parseTime(quote?.arrivalAt);
  if (!Number.isFinite(depart)||!Number.isFinite(arrive)||arrive <= depart || arrive-depart > 14*86400000) return null;
  const buffer = (mode==='flight'?120:30)*MINUTE;
  let pickup = side==='start' ? depart-buffer-90*MINUTE : arrive+(mode==='flight'?45:20)*MINUTE;
  if (pickup <= nowMs+10*MINUTE) return null;
  return {pickupAt:iso(pickup),arriveBy:side==='start'?iso(depart-buffer):null};
}
function itineraryPoints(mode,estimate,option) {
  const first=option.legs?.[0],last=option.legs?.at(-1);
  if (mode==='flight') {
    if (!first?.transfer || !last?.transfer) return null;
    return {departure:estimate.departurePoint || first.to,arrival:estimate.arrivalPoint || last.from,
      departureAirport:airport(first.to),arrivalAirport:airport(last.from)};
  }
  if (!estimate.departurePoint || !estimate.arrivalPoint) return null;
  return {departure:estimate.departurePoint,arrival:estimate.arrivalPoint};
}
const hint = state => state==='configured'?'No matching current quote':'Provider not connected';

export function makeLiveQuotesHandler({env=process.env,fetcher=fetch,now=()=>new Date(),
  flightQuote=getLiveFlightQuote,busQuote=getLiveBusQuote,cabQuote=fetchCabQuote}={}) {
  return async (req,res) => {
    res.setHeader('Cache-Control','no-store');
    if (req.method!=='POST') { res.setHeader('Allow','POST'); return res.status(405).json({error:'Method not allowed.'}); }
    if (typeof req.body==='string' && req.body.length>5000) return res.status(400).json({error:'Invalid trip.'});
    let body;
    try { body=typeof req.body==='string'?JSON.parse(req.body):req.body; } catch { body=null; }
    const a=safeText(body?.origin),b=safeText(body?.destination),date=body?.date;
    const ms=now().getTime();
    if (!a || !b || typeof date!=='string' || !validDate(date,ms)) return res.status(400).json({error:'Enter two places and a valid departure date.'});
    let trip;
    try { trip=planTrip(a,b); } catch { return res.status(400).json({error:'Choose two different, valid locations.'}); }
    const states=providerConfig(env);
    const signal=AbortSignal.timeout(7200);
    const ipRaw=safeText(req.headers?.['x-vercel-forwarded-for'],80);
    const endUserIp=isIP(ipRaw)?ipRaw:undefined;
    const adultCount=1;
    const originPoint=point(body.originPoint),destinationPoint=point(body.destinationPoint);
    const originCity=trip.quoteContext?.originCity,destinationCity=trip.quoteContext?.destinationCity;
    const domestic=indiaCities.has(originCity)&&indiaCities.has(destinationCity);

    const pointToPoint=payload=>gateway({url:env.POINT_TO_POINT_CAB_URL,token:env.POINT_TO_POINT_CAB_TOKEN,body:{
      mode:'cab',currency:'INR',adultCount,...payload,
    },fetcher,signal});

    async function fare(option) {
      const id=option.id;
      if (!domestic) return null;
      if(id==='flight' && states.flight==='configured'){
        const from=airport(option.legs[0]?.to),to=airport(option.legs.at(-1)?.from);
        if (!from||!to || from===to) return null;
        const licensed = await anyResult(()=>gateway({url:env.FLIGHT_QUOTE_URL,token:env.FLIGHT_QUOTE_TOKEN,fetcher,signal,body:{
          mode:'flight',from,to,currency:'INR',date,adultCount,
        }}));
        const quote=licensed || await flightQuote({from,to,date,adultCount,signal,domestic:true},{key:env.FLIGHTAPI_KEY,fetcher,now});
        if (!quote || quote.from && quote.from!==from || quote.to && quote.to!==to) return null;
        return {...quote,complete:quote.complete===true};
      }
      if(id==='bus' && states.bus==='configured' && endUserIp)
        return busQuote({originCity,destinationCity,date,adultCount,endUserIp,signal},{env,fetcher,now});
      if(id==='train' && states.rail==='configured'){
        if (!option.legs[0]?.transfer || !option.legs.at(-1)?.transfer) return null;
        return gateway({url:env.RAIL_QUOTE_URL,token:env.RAIL_QUOTE_TOKEN,fetcher,signal,body:{
          mode:'train',currency:'INR',originCity,destinationCity,date,adultCount,
          departureStation:option.legs[0].to,arrivalStation:option.legs.at(-1).from,
          requestedRailLegs:option.legs.slice(1,-1).map(({from,to})=>({from,to})),
        }});
      }
      return null;
    }

    async function forMode(option) {
      if(option.id==='road'){
        const pickupAt=body?.date===indiaDate(ms) ? ist(ms+60*MINUTE):date+'T09:00:00+05:30';
        const exact=await anyResult(()=>pointToPoint({from:a,to:b,originPoint,destinationPoint,pickupAt}));
        const quote=exact || (domestic && env.CABBAZAR_STAGE!=='1' && env.CABBAZAR_CITY_PLACES
          ? await anyResult(()=>fetchOutstationQuote({originCity,destinationCity,departureAt:pickupAt,adultCount},{env,fetcher,signal,now})):null);
        return {...combineSegments([segment('direct','Private cab for the entire trip',quote)],now().getTime()),
          note:quote?'Pickup example: '+ pickupAt.slice(0,10)+' at '+pickupAt.slice(11,16)+' IST.':hint(states.cab)};
      }
      if(!['train','flight','bus'].includes(option.id)) return combineSegments([segment('ticket','Scheduled public transport')],now().getTime());
      const id=option.id;
      let ticket=validateQuote(await anyResult(()=>fare(option)),now().getTime());
      if (ticket?.amountMinor===0 || ticket?.departureAt && (indiaDate(Date.parse(ticket.departureAt))!==date || Date.parse(ticket.departureAt)<=ms)) ticket=null;
      const points=ticket && itineraryPoints(id,ticket,option);
      if(ticket && !points) ticket={...ticket,complete:false,note:ticket.note||'Exact boarding and arrival points were not returned.'};
      async function cab(side) {
        if(!points || !ticket) return null;
        const times=transferTiming(id,ticket,side,ms);
        if(!times) return null;
        const first=side==='start',hub=first?points.departure:points.arrival;
        const quote=validateQuote(await anyResult(()=>pointToPoint({
          from:first?a:hub,to:first?hub:b,originPoint:first?originPoint:null,destinationPoint:first?null:destinationPoint,
          pickupAt:times.pickupAt,arriveBy:times.arriveBy,modeOfMainLeg:id,
        })),now().getTime());
        if(quote){
          if(first && (!quote.durationMinutes || Date.parse(times.pickupAt)+quote.durationMinutes*MINUTE>Date.parse(times.arriveBy))) {
            return {...quote,complete:false,note:'Transfer timing is not confirmed against the departure buffer.'};
          }
          return quote;
        }
        const iata=first?points.departureAirport:points.arrivalAirport;
        if(id!=='flight'||!iata||!env.CABBAZAR_API_KEY||env.CABBAZAR_STAGE==='1') return null;
        const cabCity=first?originCity:destinationCity;
        const airportQuote=await anyResult(()=>cabQuote({airportIata:iata,city:cabCity,side,
          departureAt:ist(Date.parse(times.pickupAt)),adultCount},{env,fetcher,signal,now}));
        // City-level airport products do not verify an exact address pickup.
        return airportQuote ? {...airportQuote,exactEndpoints:false,complete:false,
          note:safeText(airportQuote.note,190)||'City-to-airport quote; exact address and extras not confirmed.'} : null;
      }
      const [first,last]=await Promise.all([cab('start'),cab('end')]);
      const statusKey=id==='train'?'rail':id;
      return {...combineSegments([
        segment('first','Cab to departure point',first),
        segment('ticket',id==='flight'?'Flight ticket':id==='bus'?'Bus ticket':'Train ticket',ticket),
        segment('last','Cab to destination',last),
      ],now().getTime()),note:ticket?null:hint(states[statusKey])};
    }

    const modes=Object.fromEntries(await Promise.all(trip.options.map(async o=>[o.id,await forMode(o)])));
    return res.status(200).json({date,currency:'INR',providerStates:states,modes});
  };
}
export default makeLiveQuotesHandler();
