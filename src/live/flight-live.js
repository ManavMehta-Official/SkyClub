// FlightAPI one-way quote adapter. Server only.
// Documentation: https://www.flightapi.io/documentation/oneway-trip-api/
const BASE = 'https://api.flightapi.io';
const TTL = 10 * 60_000;
const MAX_SAFE_RUPEES = 10_000_000;
const name = value => typeof value === 'string' ? value.trim() : '';
const upper = value => name(value).toUpperCase();
const list = value => Array.isArray(value) ? value : [];
const id = value => typeof value === 'number' || typeof value === 'string' ? String(value) : '';

function endpoint(value) {
  const code = upper(value);
  return /^[A-Z]{3}$/.test(code) ? code : '';
}
function queryInputs(input={}) {
  const from = endpoint(input.from);
  const to = endpoint(input.to);
  const date = name(input.date);
  const adultCount = input.adultCount ?? 1;
  if (!from || !to || from === to || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isInteger(adultCount) || adultCount < 1 || adultCount > 9) return null;
  const dateValue = new Date(date+'T00:00:00.000Z');
  if (!Number.isFinite(dateValue.valueOf()) || dateValue.toISOString().slice(0,10) !== date) return null;
  return {from,to,date,adultCount,domestic:input.domestic===true};
}
function majorToMinor(value) {
  const valid = typeof value==='number' || (typeof value==='string' && /^\d+(\.\d{1,2})?$/.test(value.trim()));
  if (!valid) return null;
  const major = +value;
  const scaled = major*100;
  const minor = Math.round(scaled);
  return major>0 && major<=MAX_SAFE_RUPEES && Number.isSafeInteger(minor) &&
    Math.abs(minor-scaled)<=0.0000001 && minor>0 ? minor : null;
}
function placeCode(place) {
  return endpoint(place?.iata_code ?? place?.iata ?? place?.display_code ?? place?.code);
}
function timestamp(value) {
  const raw = name(value);
  // The provider’s documented quote timestamp may be UTC without an offset.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:?\d{2})?$/.test(raw)) return null;
  const localDate = new Date(raw.slice(0,10)+'T00:00:00.000Z');
  if (!Number.isFinite(localDate.valueOf()) || localDate.toISOString().slice(0,10)!==raw.slice(0,10)) return null;
  const ms = Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/.test(raw) ? raw : raw+'Z');
  return Number.isFinite(ms) ? ms : null;
}
function currencies(...values) {
  return values.map(upper).filter(Boolean);
}
function uniqueIdSet(values) {
  const opts = list(values).map(id);
  return opts.length && opts.every(Boolean) ? new Set(opts) : null;
}
function sameSegments(a,b) {
  const aa = uniqueIdSet(a);
  const bb = uniqueIdSet(b);
  return Boolean(aa&&bb&&aa.size===bb.size&&[...aa].every(x=>bb.has(x)));
}
function relativePriceLink(item, count, minor) {
  const link = name(item?.url);
  // Currency encoded in the documentation’s service path is evidence only, not
  // a destination a consumer can safely use without the provider’s host contract.
  const match = link.match(/^\/transport_deeplink\/[^/]+\/[^/]+\/[^/]+\/([A-Za-z]{3})\/[^/]+\/(\d+)\//);
  if (!match) return '';
  try {
    const url = new URL(link, BASE);
    const impliedTotal = majorToMinor(url.searchParams.get('ticket_price'));
    if (Number(match[2])!==count || impliedTotal!==minor ||
        (url.searchParams.has('passengers') && url.searchParams.get('passengers')!==String(count))) return '';
    return upper(match[1]);
  } catch { return ''; }
}
function safeBookingLink(value, secrets=[]) {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value) || value.length>6000) return;
  try {
    const url=new URL(value);
    const host=url.hostname;
    if (url.protocol!=='https:' || url.username || url.password || url.port || url.hash ||
      url.pathname.startsWith('/transport_deeplink/') ||
      !/^[a-z\d-]+(?:\.[a-z\d-]+)+$/i.test(host) ||
      /^\d+(?:\.\d+)+$/.test(host) || host.endsWith('.internal') || host.endsWith('.local') ||
      host==='flightapi.io' || host.endsWith('.flightapi.io')) return;
    const decoded=decodeURIComponent(value);
    if (secrets.some(credential=>credential && (value.includes(credential)||decoded.includes(credential)))) return;
    return url.href;
  } catch { return; }
}
function toDatedInstant(value, domestic) {
  const text=name(value);
  const m=text.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(:\d{2})?(Z|[+-]\d{2}:\d{2})?$/);
  if (!m || (!m[3] && !domestic)) return null;
  const iso=m[1]+(m[2]||':00')+(m[3]||'+05:30');
  return timestamp(iso)!=null ? iso : null;
}
function selectedVendor(data,option) {
  const agentIDs=list(option?.agent_ids).map(id).filter(Boolean);
  if(agentIDs.length!==1) return '';
  const vendor=list(data?.agents).find(a=>id(a.id)===agentIDs[0]);
  const nick=name(vendor?.name);
  return nick.length<=45 && /^[\p{L}\p{N} .&'()-]+$/u.test(nick) ? nick : '';
}

export function parseLiveFlightQuote(data,input,{now=new Date(),secrets=[]}={}) {
  const q=queryInputs(input);
  const nowMS=now instanceof Date ? now.valueOf() : Number.NaN;
  if(!q||!data||!Number.isFinite(nowMS)) return null;
  const places=new Map(list(data.places).map(x=>[id(x?.id),x]));
  const legs=new Map(list(data.legs).map(x=>[id(x?.id),x]));
  const metaCurrencies=currencies(data.currency,data.currency_code,data.meta?.currency,data.query?.currency);
  let best=null;

  for(const itinerary of list(data.itineraries)) {
    if(list(itinerary?.leg_ids).length!==1) continue;
    const leg=legs.get(id(itinerary.leg_ids[0]));
    if(!leg || name(leg.departure).slice(0,10)!==q.date ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(name(leg.departure))) continue;
    const from=endpoint(leg.origin_iata_code) || placeCode(places.get(id(leg.origin_place_id)));
    const to=endpoint(leg.destination_iata_code) || placeCode(places.get(id(leg.destination_place_id)));
    if ((from&&from!==q.from)||(to&&to!==q.to)) continue;
    for(const option of list(itinerary.pricing_options)) {
      const price=option?.price;
      if(!price || name(price.update_status).toLowerCase()!=='current' || name(option.unpriced_type)) continue;
      const minor=majorToMinor(price.amount);
      const updated=timestamp(price.last_updated);
      if(minor===null || updated===null || updated<nowMS-TTL || updated>nowMS+60_000) continue;

      const items=list(option.items);
      const single=items.length===1 ? items[0] : null;
      // If there is a single provider item, require the same amount and legs
      // before we use the item URL as currency proof or a booking action.
      const itemAmount=majorToMinor(single?.price?.amount);
      const mapped = single && sameSegments(leg.segment_ids,single.segment_ids) && itemAmount===minor;
      const currenciesSeen=currencies(...metaCurrencies,itinerary.currency,option.currency,price.currency,price.currency_code,price.currencyCode,
        ...(mapped ? [single.price.currency,single.price.currency_code,relativePriceLink(single,q.adultCount,minor)] : []));
      if(!currenciesSeen.length || currenciesSeen.some(c=>c!=='INR')) continue;
      if(single && itemAmount!==null && itemAmount!==minor) continue;
      if(items.length>1) continue; // Cannot guarantee a single purchasable booking across split items.
      if(best && best.amountMinor<=minor) continue;

      const duration=leg.duration;
      const bookingUrl=safeBookingLink(option.deepLink ?? option.deep_link ?? (mapped ? single.url : undefined),secrets);
      const vendor=selectedVendor(data,option);
      let departureAt=toDatedInstant(leg.departure,q.domestic);
      let arrivalAt=toDatedInstant(leg.arrival,q.domestic);
      if (departureAt && arrivalAt && Date.parse(arrivalAt) <= Date.parse(departureAt)) {
        departureAt=null;
        arrivalAt=null;
      }
      best={
        amountMinor:minor,currency:'INR',
        fetchedAt:now.toISOString(),expiresAt:new Date(Math.min(updated+TTL,nowMS+TTL)).toISOString(),
        provider:'FlightAPI',label:vendor?'Economy fare · '+vendor:'One-way economy fare',
        ...(bookingUrl ? {bookingUrl}: {}),
        ...(Number.isInteger(duration)&&duration>0&&duration<=48*60?{durationMinutes:duration}:{}),
        departureAt,arrivalAt,
        ...(from ? {from}: {}), ...(to ? {to}: {}),
        kind:'live',
      };
    }
  }
  return best;
}

export async function getLiveFlightQuote(input={}, {key=process.env.FLIGHTAPI_KEY,fetcher=fetch,now=()=>new Date(),signal=input.signal}={}) {
  const q=queryInputs(input);
  const credential=name(key);
  if (!q || !/^[A-Za-z0-9_-]{6,128}$/.test(credential) || signal?.aborted) return null;
  const url=new URL('/onewaytrip/'+[credential,q.from,q.to,q.date,q.adultCount,0,0,'Economy','INR'].join('/'), BASE);
  // The docs list region ISO separately; the documented currency is a path component.
  url.searchParams.set('region','IN');
  const timeout=AbortSignal.timeout(5500);
  try {
    const response=await fetcher(url,{
      method:'GET',headers:{accept:'application/json'},cache:'no-store',redirect:'error',
      signal:signal ? AbortSignal.any([timeout,signal]) : timeout,
    });
    if(!response.ok) return null;
    return parseLiveFlightQuote(await response.json(),q,{now:now(),secrets:[credential]});
  } catch {
    // Never log a fetch error containing a provider URL; the secret is in its path.
    return null;
  }
}

