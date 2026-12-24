// Optional address geocoding and road routing. No server key is exposed.
const api = 'https://api.geoapify.com/v1/';
const isPoint = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
const clean = value => typeof value === 'string' && value.trim().length <= 180 ? value.trim() : '';
const pointPattern = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+)),\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))$/;

export function makeRouteDetailsHandler({env = process.env, fetcher = fetch} = {}) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return res.status(405).json({error:'Method not allowed.'});
    }
    const key = env.GEOAPIFY_API_KEY;
    if (!key) return res.status(503).json({error:'Address lookup is not configured.'});
    let body = req.body;
    if (typeof body === 'string') {
      try { body = body.length <= 5000 ? JSON.parse(body) : null; } catch { body = null; }
    }
    const signal = AbortSignal.timeout(body?.action === 'suggest' ? 2500 : 4800);
    async function lookup(path, params) {
      const url = new URL(path, api);
      url.search = new URLSearchParams({...params, apiKey:key}).toString();
      const response = await fetcher(url, {signal, redirect:'error', headers:{accept:'application/json'}});
      if (!response.ok) throw new Error('Lookup unavailable.');
      return response.json();
    }
    if (body?.action === 'suggest') {
      const query = clean(body.query).replace(/\s+/g,' ');
      if (query.length < 3 || query.length > 120) return res.status(400).json({places:[]});
      try {
        const {results} = await lookup('geocode/autocomplete',{text:query,format:'json',limit:'5',lang:'en'});
        const places = new Map();
        for (const item of Array.isArray(results) ? results.slice(0,10) : []) {
          if (!isPoint(item?.lat,item?.lon)) continue;
          const label = clean(item.formatted);
          if (!label || places.has(label.toLowerCase())) continue;
          const detail = clean([item.city,item.state,item.country].filter(Boolean).join(', ')) || 'Map result';
          places.set(label.toLowerCase(),{label,detail,lat:item.lat,lon:item.lon,countryCode:clean(item.country_code),region:clean(item.state)});
          if (places.size === 5) break;
        }
        return res.status(200).json({places:[...places.values()]});
      } catch {
        return res.status(503).json({places:[]});
      }
    }
    const a = clean(body?.origin);
    const b = clean(body?.destination);
    if (!a || !b || a.toLowerCase() === b.toLowerCase()) return res.status(400).json({error:'Enter two different places.'});
    async function resolve(text) {
      const match = pointPattern.exec(text);
      if (match) {
        const lat = Number(match[1]), lon = Number(match[2]);
        return isPoint(lat, lon) ? {lat,lon,label:text} : null;
      }
      const {results} = await lookup('geocode/search',{text,format:'json',limit:'2'});
      const first = results?.[0], second = results?.[1];
      const coarse = ['unknown','district','suburb','postcode','city','county','state','country'];
      const normalized = input => clean(input).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
      const cityName = normalized(text.split(',')[0]);
      const cityMatch = first?.result_type === 'city' && cityName && [first.city,first.name].some(candidate => normalized(candidate) === cityName);
      const exactEnough = !coarse.includes(first?.result_type) || cityMatch;
      if (!first || !exactEnough || Number(first.rank?.confidence ?? 0) < .9 || !isPoint(first.lat, first.lon)) return null;
      if (second && Number(second.rank?.confidence ?? 0) >= Number(first.rank.confidence) - .03 && isPoint(second.lat,second.lon) &&
          Math.hypot(first.lat-second.lat, first.lon-second.lon) > .025) return null;
      return {lat:first.lat,lon:first.lon,label:clean(first.formatted) || text,countryCode:clean(first.country_code),region:clean(first.state)};
    }
    async function drive(from,to) {
      if (!from || !to) return null;
      if (Math.hypot(from.lat-to.lat,from.lon-to.lon) <= .0001) return {km:0,minutes:0};
      const data = await lookup('routing',{
        waypoints: `${from.lat},${from.lon}|${to.lat},${to.lon}`, mode:'drive',units:'metric',
      });
      const result = data.features?.[0]?.properties;
      if (!Number.isFinite(result?.distance) || result.distance <= 0 || !Number.isFinite(result.time) || result.time <= 0) return null;
      return {km:Math.round(result.distance/100)/10, minutes:Math.max(1,Math.round(result.time/60))};
    }
    try {
      const primary = [resolve(a).catch(()=>null), resolve(b).catch(()=>null)];
      const requested = Array.isArray(body?.transfers) ? body.transfers.slice(0,6) : [];
      const byLeg = new Map();
      for (const item of requested) {
        const {side} = item || {};
        const hub = clean(item?.hub);
        const from = clean(item?.from);
        const to = clean(item?.to);
        if (!['start','end'].includes(side) || !hub || !from || !to || hub !== (side==='start' ? to : from)) continue;
        const legKey = side+'|'+hub;
        if (!byLeg.has(legKey)) byLeg.set(legKey,{side,hub,from,to});
      }
      const hubs = new Map();
      for (const {hub} of byLeg.values()) {
        if (!hubs.has(hub)) hubs.set(hub,resolve(hub.replace(/\s*\([A-Z]{2,4}\)$/, '')).catch(()=>null));
      }
      // Exact door-to-door and transfer routes run independently. A bad hub
      // match or timeout cannot erase an otherwise usable road comparison.
      const [origin,destination] = await Promise.all(primary);
      const roadPromise = drive(origin,destination).catch(()=>null);
      const transfersPromise = Promise.all([...byLeg.values()].map(async ({side,hub,from,to})=>{
        try {
          const point = await hubs.get(hub);
          const route = side === 'start' ? await drive(origin,point) : await drive(point,destination);
          if (!route || route.km > 350) return null;
          return {from,to,...route};
        } catch { return null; }
      }));
      const [road,transfers] = await Promise.all([roadPromise,transfersPromise]);
      const validRoad = road?.km > 0 && road?.minutes > 0 ? road : null;
      return res.status(200).json({origin,destination,road:validRoad,transfers:transfers.filter(Boolean)});
    } catch {
      return res.status(503).json({error:'Address lookup temporarily unavailable.'});
    }
  };
}
export default makeRouteDetailsHandler();
