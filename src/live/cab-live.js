
const PROD = 'https://api.cabbazar.com/partner/api';
const STAGE = 'https://api.stage.cabbazar.com/partner/api';
// Conservative passenger limits for known classes; provider does not return seat count.
const MAX_PASSENGERS = new Map([['hatchback',3],['sedan',4],['suv',5],['innova',6],['crysta',6]]);
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
function providerAirportId(value, iata) {
  if (!value || typeof value !== 'string') return null;
  const map = JSON.parse(value);
  if (!map || Array.isArray(map) || typeof map !== 'object' || !own(map, iata)) return null;
  const id = map[iata];
  return typeof id === 'string' && /^[a-z0-9_-]{1,100}$/i.test(id) ? id : null;
}
function providerDate(value) {
  const m = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d{1,3})?)?\+05:30$/.exec(value);
  if (!m) return null;
  const date = Date.parse(value);
  if (!Number.isFinite(date)) return null;
  if (new Date(date + 19_800_000).toISOString().slice(0,16) !== value.slice(0,16)) return null;
  return m[3]+'/'+m[2]+'/'+m[1]+' '+m[4]+':'+m[5];
}
function paise(v) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return null;
  const n = Math.round(v * 100);
  return Number.isSafeInteger(n) && Math.abs(v * 100 - n) < 1e-6 ? n : null;
}
function included(terms, re) {
  return terms.some(x => re.test(x) && /\bincluded\b/i.test(x)
    && !/\b(?:not|un|extra|excluding?|separate(?:ly)?|if applicable)\b/i.test(x));
}
export async function fetchCabQuote(input = {}, options = {}) {
  const { airportIata, city, side, departureAt, adultCount } = input;
  const { env = process.env, fetcher = globalThis.fetch, signal, now=()=>new Date() } = options;
  const key = env.CABBAZAR_API_KEY?.trim();
  const stage = env.CABBAZAR_STAGE === '1';
  if (!key || signal?.aborted || !/^[A-Z]{3}$/.test(airportIata || '') ||
      typeof city !== 'string' || !city.trim() || city.length > 100 ||
      !['start','end'].includes(side) || !Number.isSafeInteger(adultCount) || adultCount < 1) return null;
  const base = stage ? STAGE : PROD;
  const when = providerDate(departureAt);
  if (!when) return null;
  try {
    const airportId = providerAirportId(env.CABBAZAR_AIRPORT_IDS, airportIata);
    if (!airportId) return null;
    const fareType = side === 'start' ? 'to-airport' : 'from-airport';
    const request = async (path, init = {}) => {
      const res = await fetcher(base + path, {...init, signal, redirect:'error', cache:'no-store'});
      if (!res.ok) throw new Error('Cab quote provider unavailable');
      return res.json();
    };
    const post = (path, data) => request(path, {method:'POST',
      headers:{'Content-Type':'application/json','Accept':'application/json'}, body:JSON.stringify(data)});
    const cities = await request('/airport/destination?' + new URLSearchParams({key,airportId,fareType}));
    const normalize = value => value.trim().normalize('NFKC').toLowerCase();
    const matches = Array.isArray(cities)
      ? [...new Set(cities.filter(x => typeof x === 'string' && normalize(x) === normalize(city)))] : [];
    if (matches.length !== 1) return null;
    const destinationCity = matches[0];
    const fields = {key,airportId,destinationCity,fareType,departureAt:when};
    const data = await post('/fare/airport', fields);
    const d = data?.details;
    if (!d || d.airportId !== airportId || d.destinationCity !== destinationCity ||
        d.fareType !== fareType || d.departureAt !== when || !Array.isArray(data.fareChart)) return null;
    const candidates = data.fareChart.flatMap(row => {
      if (!row || typeof row.carType !== 'string' ||
        (MAX_PASSENGERS.get(row.carType) ?? 0) < adultCount) return [];
      const baseFare = paise(row.estimatedPrice), tax = paise(row.estimatedGst);
      if (!(baseFare > 0) || tax === null || !Number.isSafeInteger(baseFare + tax)) return [];
      return [{ carType: row.carType, amountMinor: baseFare + tax }];
    });
    candidates.sort((a,b) => a.amountMinor-b.amountMinor);
    if (!candidates.length) return null;
    const {amountMinor,carType} = candidates[0];
    const terms = Array.isArray(d.terms) ? d.terms.filter(x => typeof x === 'string') : [];
    const parkingIncluded = included(terms, /\bparking\b/i)
      && !terms.some(x => /\bparking\b/i.test(x) && /\b(?:extra|not included|excluding|if applicable)\b/i.test(x));
    const complete = d.isFixedRoute === true && parkingIncluded;
    const fetchedAt = now().toISOString();
    return {amountMinor,currency:'INR',fetchedAt,provider:'CabBazar',
      label:'CabBazar '+carType+' airport transfer',
      kind:'live',complete,...(!complete ? {note: d.isFixedRoute === true
        ? 'Includes GST and toll/state tax; parking or extras may apply.'
        : 'Includes GST; tolls, state tax, parking or extras may apply.'} : {note:'Provider airport-to-city transfer quote; confirm exact pickup/drop-off with CabBazar.'})};
  } catch { return null; }
}

// City-to-city outstation quotes use CabBazar directory IDs, not Google place IDs.
// https://cabbazar.com/assets/img/api-documentation.pdf#page=5
export async function fetchOutstationQuote(input = {}, options = {}) {
  const {originCity,destinationCity,departureAt,adultCount} = input;
  const {env=process.env,fetcher=globalThis.fetch,signal,now=()=>new Date()} = options;
  const key=env.CABBAZAR_API_KEY?.trim(),when=providerDate(departureAt);
  if (!key || !when || signal?.aborted || !Number.isSafeInteger(adultCount) || adultCount<1 || originCity===destinationCity) return null;
  try {
    const map=JSON.parse(env.CABBAZAR_CITY_PLACES || '{}');
    const locations=[originCity,destinationCity].map(city=>{
      if (typeof city!=='string' || !own(map,city)) return null;
      const item=map[city];
      if (!item || typeof item.address!=='string' || !item.address.trim() || item.address.length>180 ||
        typeof item.placeId!=='string' || !/^CABBAZAR_[a-z0-9_-]{1,100}$/i.test(item.placeId)) return null;
      return {address:item.address,placeId:item.placeId};
    });
    if (locations.some(x=>!x) || locations[0].placeId===locations[1].placeId) return null;
    const response=await fetcher((env.CABBAZAR_STAGE==='1'?STAGE:PROD)+'/fare',{
      method:'POST',signal,cache:'no-store',redirect:'error',
      headers:{'Content-Type':'application/json',Accept:'application/json'},
      body:JSON.stringify({key,departureAt:when,isReturn:false,itinerary:locations}),
    });
    if (!response.ok) return null;
    const data=await response.json();
    if (data.details?.departureAt!==when || data.details?.isReturn!==false ||
        data.details?.itinerary?.length!==2 || !locations.every((p,i)=>data.details.itinerary[i]?.placeId===p.placeId) ||
        !Array.isArray(data.fareChart)) return null;
    const results=data.fareChart.flatMap(row=>{
      if (!row || (MAX_PASSENGERS.get(row.carType) || 0)<adultCount) return [];
      const selected=data.details.isFixedRoute===true?row:(row.tollInclusivePrice||row);
      const base=paise(selected.estimatedPrice),tax=paise(selected.estimatedGst);
      if (!(base>0)||tax===null || !Number.isSafeInteger(base+tax)) return [];
      return [{amountMinor:base+tax,carType:row.carType,tolls:data.details.isFixedRoute===true||selected!==row}];
    }).sort((a,b)=>a.amountMinor-b.amountMinor);
    const result=results[0];
    return result ? {kind:'live',currency:'INR',amountMinor:result.amountMinor,fetchedAt:now().toISOString(),
      provider:'CabBazar',label:'Outstation '+result.carType+' · city-to-city',
      complete:false,exactEndpoints:false,note:result.tolls?'GST and route tolls included in this provider price. Parking, extras and your exact address aren’t confirmed.':'GST included; tolls, parking, extras and your exact address aren’t confirmed.'} : null;
  } catch { return null; }
}
