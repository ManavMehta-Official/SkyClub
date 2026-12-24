// Budget composition only. No availability is inferred and no partner price is an offer.
// Amounts are one-way INR planning ranges for one person taking private cabs at both ends.
const checked = '2026-12-24';
const src = (label,href) => ({label,href,checked});
const sources = {
  blrDrive:src('MakeMyTrip: Bengaluru to Manipal one-way sedan examples','https://www.makemytrip.com/car-rental/dzire-cabs-from-bangalore-to-manipal.html'),
  blrAir:src('Air India: Bengaluru to Mangaluru fares','https://www.airindia.com/en-in/book-flights/bangalore-to-mangalore-flights'),
  bomAir:src('Air India: Mumbai to Mangaluru fares','https://www.airindia.com/en/book-flights/mumbai-to-mangalore-flights'),
  bomAirOther:src('IndiGo: Mumbai to Mangaluru price range','https://www.goindigo.in/domestic-flights/mumbai-to-mangalore-flights.html'),
  blrAirport:src('Uber: Bengaluru airport drop-off averages','https://www.uber.com/global/en/r/airports/blr/?amp='),
  bomAirport:src('Uber: Mumbai airport drop-off averages','https://www.uber.com/global/en/r/airports/bom/?valueOf=0c80a3'),
  eastRail:src('Rome2Rio: Mahadevapura to KSR road distance','https://www.rome2rio.com/s/Mahadevapura/Ksr-Bengaluru'),
  eastAirport:src('Rome2Rio: Mahadevapura to BLR road distance','https://www.rome2rio.com/s/Mahadevapura/Bengaluru-Airport-BLR'),
  karnatakaModel:src('Karnataka taxi fare context, Indian Express (2024)','https://indianexpress.com/article/cities/bangalore/karnataka-govt-ola-uber-fares-9143828/'),
  ixeTaxi:src('Gozo: IXE to Manipal benchmark','https://www.gozocabs.com/book-taxi/bajpe_international_airport_ixe_mangaluru-manipal'),
  ixeMIT:src('Rome2Rio: IXE to MIT Manipal cab estimate','https://www.rome2rio.com/s/Mangalore-Airport-IXE/Manipal-Institute-of-Technology'),
  udTaxi:src('Rome2Rio: Udupi station to Manipal cab estimate','https://www.rome2rio.com/s/Udupi-Station/Manipal'),
  mahe:src('MAHE: railway station and last-mile transfer','https://conference.manipal.edu/indecarb2026/HowToReach'),
  blrBus:src('redBus: Bengaluru to Manipal tickets','https://www.redbus.in/bus-tickets/bangalore-to-manipal'),
  blrRail:src('ConfirmTkt: Bengaluru to Udupi fare examples','https://www.confirmtkt.com/trains/bengaluru-to-udupi-train-tickets'),
  bomRail:src('ixigo: Mumbai to Udupi fare examples','https://www.ixigo.com/by-train-rail/mumbai-to-udupi-by-train'),
  hbxTaxi:src('MakeMyTrip: Dharwad to Hubballi Airport cab examples','https://www.makemytrip.com/car-rental/mega-cabs-services-in-dharwad.html'),
  ixbTaxi:src('MakeMyTrip: Bagdogra airport to Rangpo fare example','https://www.gozocabs.com/book-taxi/bagdogra_airport-rangpo'),
  newMalTaxi:src('Rome2Rio: New Mal Junction cab to Rangpo','https://www.rome2rio.com/s/New-Mal-Jn/Rangpo'),
  smit:src('SMIT: campus is near Rangpo','https://www.smu.edu.in/smit/img/documents/notice/Information-Booklet-4.pdf#page=10'),
  sikkim:src('Rome2Rio: historical Dharwad to Sikkim corridor','https://www.rome2rio.com/s/Dharwad/Sikkim'),
};
const indiaCities = new Set(['bengaluru','manipal','dharwad','smit','mumbai','delhi','mangaluru','goa','hyderabad','kolkata','chennai','pune']);
const karnatakaCities = new Set(['bengaluru','manipal','dharwad','mangaluru']);
const domesticEndpoint = p => indiaCities.has(p?.city?.id) || p?.countryCode === 'in' ||
  p?.countryCode === 'IN' || p?.country === 'India' || /\bIndia\s*$/i.test(p?.city?.detail ?? '');
const norm = str => typeof str === 'string' ? str.trim().replace(/\s+/g,' ').toLowerCase() : '';
const sameLabel = (a,b) => norm(a) && norm(a) === norm(b);
const valid = range => Array.isArray(range) && range.length === 2 &&
  range.every(n=>Number.isFinite(n)&&n>=0) && range[0]<=range[1];
const band = (range,basis,ref=[]) => ({range,basis,refs:ref});
const round = (lo,hi,k=50) => [Math.floor(lo/k)*k,Math.ceil(hi/k)*k];
const sum = (entries) => entries.reduce((sum,entry)=>[sum[0]+entry.range[0],sum[1]+entry.range[1]],[0,0]);
const fuel = km => round(km/17*95,km/12*110,100);
function row(label,unit,quote) {
  return {label,unit,range:valid(quote?.range)?quote.range:null,basis:quote?.basis || 'No reliable price available for this leg.',
    sources:quote?.refs || []};
}
function mappedTransfer(provider,leg) {
  if (!leg?.from||!leg?.to || !Array.isArray(provider?.transfers)) return null;
  return provider.transfers.find(t=>sameLabel(t?.from,leg.from) && sameLabel(t?.to,leg.to) &&
    Number.isFinite(t.km) && t.km>=0 && t.km<=250) || null;
}
function karnatakaModel(km, reason) {
  const [lo,hi] = Array.isArray(km) ? km : [km,km];
  return band(round(100+Math.max(0,lo-4)*24,130+Math.max(0,hi-4)*32),
    reason+' SkyClub model: ₹100–130 for the first 4 km, then ₹24–32/km. Tolls, taxes, pickup and night fees may be extra.',[sources.karnatakaModel]);
}
function cityCabs(side,id,place,leg,provider,other) {
  if (!leg) return null;
  if (sameLabel(leg.from,leg.to)) return band([0,0],'Same location as the connecting leg; no separate cab budget.');
  const city = place?.city?.id;
  const region = karnatakaCities.has(city) || /\bkarnataka\b/i.test(place?.region ?? '') ||
    /\bkarnataka\b/i.test(place?.city?.detail ?? '');
  const mapped = mappedTransfer(provider,leg);
  // Use a measured route, not a straight line, and only where the model has regional context.
  if (mapped?.km === 0) return band([0,0],'Selected location is the mapped transfer hub; no separate cab is included.');
  if (mapped && region) return karnatakaModel(mapped.km,'Mapped cab leg: '+Math.round(mapped.km*10)/10+' km.');
  if (side === 'first' && city === 'bengaluru') {
    if (id==='flight') {
      if (!/\bblr\b|kempegowda/i.test(leg.to)) return null;
      if (/maha\s?dev[ae]?pura/i.test(place?.locality?.label || place?.label || '')) {
        const quote = karnatakaModel([35,45],'Mahadevapura area to BLR, 35–45 km road references.');
        return {...quote,refs:[...quote.refs,sources.eastAirport,sources.blrAirport]};
      }
      return band([650,1550],'Bengaluru city–BLR planning range from published airport ride averages; not an exact pickup quote.',[sources.blrAirport]);
    }
    if (id==='bus' || id==='train') {
      if (!/kempegowda bus|majestic|ksr bengaluru/i.test(leg.to)) return null;
      if (other?.city?.id!=='manipal') return null;
      if (/maha\s?dev[ae]?pura/i.test(place?.locality?.label || place?.label || '')) {
        const quote=karnatakaModel([15,18],'Mahadevapura to Majestic/KSR, about 16 km by road.');
        return {...quote,refs:[...quote.refs,sources.eastRail]};
      }
      return karnatakaModel([4,15],'City pickup assumption: 4–15 km to the terminal; exact address route not measured.');
    }
  }
  if (side==='last' && city==='manipal') {
    if (id==='flight' && /\bixe\b|mangaluru international airport/i.test(leg.from)) {
      return band([1300,2100],'IXE to Manipal published cash cab examples, rounded above the entry estimate for planning.',[sources.ixeMIT,sources.ixeTaxi]);
    }
    if (id==='train' && /udupi.*(station|railway)/i.test(leg.from)) {
      return band([180,300],'Udupi railway station to Manipal published taxi estimate, with planning allowance.',[sources.udTaxi,sources.mahe]);
    }
    if (id==='bus' && /manipal.*(bus stand|bus stop|tiger|syndicate)/i.test(leg.from)) {
      return karnatakaModel([1,6],'Local drop-off assumption: 1–6 km around Manipal; exact stop depends on the bus booked.');
    }
  }
  if (side==='first' && city==='dharwad' && other?.city?.id==='smit') {
    if(id==='flight' && /\bhbx\b|hubballi airport/i.test(leg.to)) {
      return band([800,1400],'Dharwad to HBX published taxi examples including displayed charges, rounded for planning.',[sources.hbxTaxi]);
    }
    if ((id==='bus' && /dharwad.*bus/i.test(leg.to)) || (id==='train' && /dharwad.*railway/i.test(leg.to))) {
      return karnatakaModel([2,8],'Dharwad city pickup assumption: 2–8 km to the terminal; exact address route not measured.');
    }
  }
  if (side==='last' && city==='smit' && other?.city?.id==='dharwad') {
    if (id==='flight' && /\bixb\b|bagdogra airport/i.test(leg.from)) {
      return band([2800,4200],'Bagdogra–Rangpo published cab benchmark plus a planning allowance for the nearby Majitar entrance; not a separate second taxi.',[sources.ixbTaxi,sources.smit]);
    }
    if (id==='train' && /\bnmz\b|new mal/i.test(leg.from)) {
      return band([3000,4100],'New Mal Junction–Rangpo taxi estimate plus a planning allowance for the nearby Majitar entrance.',[sources.newMalTaxi,sources.smit]);
    }
    // The regional bus aggregate may already enter Sikkim. Never add a conjectural cab to it.
  }
  if (side==='first' && city==='mumbai' && other?.city?.id==='manipal') {
    if (id==='flight' && /\bbom\b|shivaji.*international airport/i.test(leg.to)) {
      return band([300,950],'Mumbai suburban airport ride reference with planning allowance, not an exact pickup quote.',[sources.bomAirport]);
    }
    if (id==='train' && /lokmanya tilak|\bltt\b|csm?t|kalyan|panvel|dadar/i.test(leg.to)) {
      return band([200,800],'City-cab scenario for the Mumbai departure hub. Area and train station can change the price.',[sources.bomAirport]);
    }
  }
  return null;
}
function mainQuote(option,a,b) {
  const id=option.id;
  const pair=[a?.city?.id,b?.city?.id].join(':');
  const existing=option.estimate || {};
  if(pair==='bengaluru:manipal') {
    if(id==='flight') return band([4500,9200],'Air India example range for BLR–IXE economy. No local transport included; checked dates and final fare may differ.',[sources.blrAir]);
    if(id==='bus') return band([450,8100],'Rounded redBus Bengaluru–Manipal ticket examples across operators and travel dates.',[sources.blrBus]);
    if(id==='train') return band([300,2300],'Rounded Bengaluru–Udupi train ticket examples across classes.',[sources.blrRail]);
  }
  if(pair==='dharwad:smit') {
    if(id==='bus') return band(null,'Published Dharwad–Gangtok bus journey is a different, potentially overlapping bundle. Ticket budget to the correct transfer hub is unverified.',[sources.sikkim]);
    if ((id==='flight'||id==='train') && existing.costScope==='ticket-reference' && valid(existing.cost)) {
      return band(existing.cost,'Historical '+(id==='train'?'combined rail-leg':'connecting-flight')+' budget only; no cab included or availability verified.',[sources.sikkim]);
    }
  }
  if(pair==='mumbai:manipal') {
    if(id==='flight') return band([5700,10000],'Mumbai–Mangaluru economy benchmarks from Air India and IndiGo, not a same-day offer.',[sources.bomAir,sources.bomAirOther]);
    if(id==='train' && /lokmanya tilak|\bltt\b|csm?t|kalyan|panvel|dadar/i.test(option.legs?.[0]?.to ?? '')) {
      return band([530,3505],'Mumbai–Udupi ticket examples across classes and stations. Use the actual station for your train.',[sources.bomRail]);
    }
  }
  if(existing.costScope==='ticket-reference' && valid(existing.cost)) return band(existing.cost,'Existing unbundled ticket reference.');
  return null;
}
function blankEstimate(estimate,breakdown) {
  return {...estimate,cost:null,knownCost:null,costScope:'none',costBreakdown:breakdown,
    costNote:'No reliable total for these legs. Missing prices are not counted as zero.'};
}
function composeRoad(option,a,b,provider) {
  const estimate = option.estimate || {};
  if(!domesticEndpoint(a) || !domesticEndpoint(b)) return {...option,estimate:blankEstimate(estimate,
    [row('Driving budget','vehicle',band(null,'No verified local cost reference for this road trip.'))])};
  const mapped = provider?.road;
  const km = Number.isFinite(mapped?.km) && mapped.km>0 ? mapped.km : null;
  const hasFuel = estimate.costScope==='fuel-only' && valid(estimate.cost);
  const fuelBudget = km ? band(fuel(km),'Mapped road distance · ₹95–110/L and 12–17 km/L assumed.') :
    hasFuel ? band(estimate.cost,estimate.timeScope==='regional-reference'?'Regional driving scenario only; not the exact destination route.':'Existing driving fuel scenario; not a taxi fare.') : null;
  if (a?.city?.id === 'bengaluru' && b?.city?.id === 'manipal') {
    const cab = band([6200,7600],'One-way sedan corridor benchmark, rounded from published examples plus their shown taxes. Exact pickup, time and vehicle can change the price.',[sources.blrDrive]);
    return {...option,estimate:{...estimate, cost:cab.range, knownCost:cab.range, costScope:'door-to-door',costUnit:'vehicle',
      costBreakdown:[row('Private cab for the entire trip','vehicle',cab)],
      costAlternative:fuelBudget ? {label:'Own car · fuel only',range:fuelBudget.range} : null,
      costNote:'The total is for one hired car from start to finish. Own-car fuel is an alternative, not an extra charge.'}};
  }
  const costBreakdown = [
    row('Own-car fuel','vehicle',fuelBudget),
    row('Tolls and parking','vehicle',band(null,'Tolls and parking are not priced; the fuel figure is not a full driving total.')),
  ];
  return {...option,estimate:{...estimate,cost:null,knownCost:fuelBudget?.range ?? null,
    costScope:fuelBudget?'fuel-only':'none',costUnit:'vehicle',costBreakdown,
    costNote:'No cab transfers needed if you drive the whole trip. The subtotal is fuel only, per vehicle.'}};
}
export function composeTripCosts(options,a,b,provider=null) {
  return options.map(option=>{
    if(option.id==='road') return composeRoad(option,a,b,provider);
    const old=option.estimate || {};
    if(option.id==='transit') return {...option,estimate:blankEstimate(old,[row('Public transit fares','person',null)])};
    if(!['bus','train','flight'].includes(option.id)) return option;
    const legs=Array.isArray(option.legs) ? option.legs : [];
    const [first,last] = legs.length>=3 ? [legs[0],legs.at(-1)] : [null,null];
    const main = option.id==='flight'?'Air fare':option.id==='train'?'Train ticket(s)':'Bus ticket(s)';
    const labels = ['Cab to departure point',main,'Cab to destination'];
    if(!domesticEndpoint(a) || !domesticEndpoint(b)) return {...option,estimate:blankEstimate(old,
      labels.map((label,i)=>row(label,i===1?'person':'vehicle',band(null,'No verified fare in local currency for this leg.'))))};
    const calc = [
      row(labels[0],'vehicle',cityCabs('first',option.id,a,first,provider,b)),
      row(labels[1],'person',mainQuote(option,a,b)),
      row(labels[2],'vehicle',cityCabs('last',option.id,b,last,provider,a)),
    ];
    const priced = calc.filter(x=>x.range);
    const all = priced.length===calc.length;
    const known = priced.length?sum(priced):null;
    return {...option,estimate:{
      ...old,
      status:all ? (old.timeScope==='door-to-door' && old.time?'estimate':'partial') :
        (known || old.time || old.distance ? 'partial':'unavailable'),
      cost:all?known:null, knownCost:known, costScope:all?'door-to-door':known?'priced-legs':'none',
      costUnit:'person', costBreakdown:calc,
      costNote:all?'One traveler with a private cab at each end. Cab prices are per vehicle; the main ticket is per traveler. Baggage, tolls or special fees may cost extra.':
        'Only priced legs are included in the known subtotal. Unpriced legs are not counted as zero.',
    }};
  });
}
export function tripCostSources(options) {
  return [...new Map(options.flatMap(o=>o.estimate?.costBreakdown || []).flatMap(row=>row.sources || []).map(s=>[s.href,s])).values()];
}

