import { composeTripCosts, tripCostSources } from './door-cost.js';
import { estimateTrip } from './estimates.js';
// SkyClub plans paths to check. It never treats static reference data as inventory.
const date = '2026-12-24';
const source = (label, href) => ({ label, href, checked: date });
const MAHE = source('MAHE travel directions', 'https://conference.manipal.edu/ETAP2026/HowToReach');
const BBMP = source('BBMP: Bengaluru locality references', 'https://site.bbmp.gov.in/zonalclassification.html');
const SMU = source('Sikkim Manipal University', 'https://www.smu.edu.in/icc.php');
const SIKKIM = source('Government of Sikkim travel guide', 'https://www.ipr.sikkim.gov.in/Home/ReachSikkim');
const DHARWAD = source('Incredible India: Dharwad', 'https://www.incredibleindia.gov.in/en/karnataka/dharwad');

const cities = [
  {id:'bengaluru', label:'Bengaluru', detail:'Karnataka, India', names:['bangalore','bengaluru','blr'], air:'Kempegowda International Airport (BLR)', rail:'KSR Bengaluru Railway Station', bus:'Kempegowda Bus Station, Bengaluru', market:'Bengaluru'},
  {id:'manipal', label:'Manipal Institute of Technology', detail:'Manipal, Karnataka, India', names:['manipal','mit manipal','manipal institute of technology','mit campus manipal'], air:'Mangaluru International Airport (IXE)', rail:'Udupi Railway Station', bus:'Manipal Bus Stand, Karnataka', market:'Manipal', sources:[MAHE]},
  {id:'dharwad', label:'Dharwad', detail:'Karnataka, India', names:['dharwad','dharwar','dwr'], air:'Hubballi Airport (HBX)', rail:'Dharwad Railway Station', bus:'Dharwad Central Bus Stand', market:'Dharwad', sources:[DHARWAD]},
  {id:'smit', label:'Sikkim Manipal Institute of Technology', detail:'Majitar, Sikkim, India', names:['smit','mit sikkim','sikkim manipal institute of technology','majitar','sikkim manipal institute of technology majitar'], air:'Bagdogra Airport (IXB)', rail:'New Jalpaiguri Junction (NJP)', bus:'Siliguri Tenzing Norgay Bus Terminus', market:'Majitar', sources:[SMU,SIKKIM]},
  {id:'mumbai', label:'Mumbai', detail:'Maharashtra, India', names:['mumbai','bombay','bom'], air:'Chhatrapati Shivaji Maharaj International Airport (BOM)', rail:'Mumbai Central Railway Station', market:'Mumbai'},
  {id:'delhi', label:'New Delhi', detail:'Delhi, India', names:['new delhi','delhi','del'], air:'Indira Gandhi International Airport (DEL)', rail:'New Delhi Railway Station', market:'New Delhi'},
  {id:'mangaluru', label:'Mangaluru', detail:'Karnataka, India', names:['mangaluru','mangalore','ixe'], air:'Mangaluru International Airport (IXE)', rail:'Mangaluru Central Railway Station', market:'Mangaluru'},
  {id:'goa', label:'Goa', detail:'India', names:['goa'], market:'Goa'},
  {id:'hyderabad', label:'Hyderabad', detail:'Telangana, India', names:['hyderabad','hyd'], air:'Rajiv Gandhi International Airport (HYD)', rail:'Secunderabad Junction', market:'Hyderabad'},
  {id:'kolkata', label:'Kolkata', detail:'West Bengal, India', names:['kolkata','calcutta','ccu'], air:'Netaji Subhas Chandra Bose International Airport (CCU)', rail:'Howrah Junction', market:'Kolkata'},
  {id:'chennai', label:'Chennai', detail:'Tamil Nadu, India', names:['chennai','madras','maa'], air:'Chennai International Airport (MAA)', rail:'Chennai Central Railway Station', market:'Chennai'},
  {id:'pune', label:'Pune', detail:'Maharashtra, India', names:['pune','pnq'], air:'Pune Airport (PNQ)', rail:'Pune Junction', market:'Pune'},
  {id:'singapore', label:'Singapore', detail:'Singapore', names:['singapore','sin'], air:'Singapore Changi Airport (SIN)', market:'Singapore'},
  {id:'london', label:'London', detail:'United Kingdom', names:['london'], market:'London'},
];

export const examples = [
  {origin:'Bengaluru', destination:'Manipal Institute of Technology', shortLabel:'Bengaluru → Manipal'},
  {origin:'Dharwad', destination:'Sikkim Manipal Institute of Technology', shortLabel:'Dharwad → SMIT'},
  {origin:'Mumbai', destination:'Manipal Institute of Technology', shortLabel:'Mumbai → Manipal'},
];

const clean = value => typeof value === 'string' ? value.trim().slice(0, 180).replace(/\s+/g, ' ') : '';
const normalized = value => clean(value).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const citiesById = Object.fromEntries(cities.map(city => [city.id, city]));
const exact = query => cities.find(city => city.names.includes(normalized(query)));
const localityLabels = [
  ['Mahadevapura', 'mahadevpura'], ['Whitefield'], ['Marathahalli', 'marathalli', 'marath halli'],
  ['Hoodi'], ['Bellandur', 'bellanduru'], ['KR Puram', 'k r puram', 'kr pura', 'krishnarajapura'],
  ['Kadugodi'], ['Varthur', 'varthuru'], ['AECS Layout'], ['Doddanekkundi', 'dodda nekkundi'],
  ['Basavanapura'], ['Horamavu'], ['Ramamurthy Nagar', 'ramamurthy nagara'],
];
const localities = localityLabels.map(([label, ...aliases]) => ({
  label, detail:'Bengaluru, Karnataka, India', cityId:'bengaluru',
  names:[label,...aliases].map(normalized), source:BBMP,
}));
const localityFor = query => localities.find(locality => locality.names.includes(normalized(query)));
const inAddress = query => {
  const words = ' ' + normalized(query) + ' ';
  return cities
    .flatMap(city => city.names.filter(n => n.length > 4).map(name => ({ city, name })))
    .filter(({name}) => words.includes(' ' + name + ' '))
    .sort((a,b) => b.name.length - a.name.length)[0]?.city;
};

const coordRE = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+)),\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))$/;
export function parseCoordinates(query) {
  const match = clean(query).match(coordRE);
  if (!match) return null;
  const [lat, lon] = match.slice(1).map(Number);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? lat + ',' + lon : null;
}

export function suggestPlaces(query) {
  const text = normalized(query);
  if (!text) return [];
  return [...cities,...localities]
    .map(city => {
      const words = [city.label, ...city.names].map(normalized);
      const score = words.some(w => w === text) ? 3 : words.some(w => w.startsWith(text)) ? 2 : words.some(w => w.includes(text)) ? 1 : 0;
      return {city, score};
    })
    .filter(x => x.score)
    .sort((a,b) => b.score - a.score)
    .slice(0, 5)
    .map(({city}) => ({label:city.label, detail:city.detail}));
}

function resolve(value) {
  const raw = clean(value);
  const precise = parseCoordinates(raw);
  const city = exact(raw);
  // Only expand a bare locality or one explicitly qualified with Bengaluru.
  // E.g. 'Mahadevapura, Mysuru' should never inherit a Bengaluru itinerary.
  const parts = raw.split(',').map(part => part.trim());
  const bareLocality = localityFor(raw);
  const explicitlyBengaluru = /(?:^| )(?:bangalore|bengaluru)(?: |$)/.test(normalized(raw));
  const locality = bareLocality || (explicitlyBengaluru && localityFor(parts[0]));
  const regional = city || (!precise && inAddress(raw)) || (locality && citiesById[locality.cityId]) || null;
  const exactCity = city && parts.length === 1 && normalized(raw) === normalized(city.label);
  const named = bareLocality ? bareLocality.label + ', Bengaluru' : exactCity ? city.label : raw;
  const query = precise || (bareLocality ? bareLocality.label + ', ' + bareLocality.detail
    : exactCity && city.detail ? named + ', ' + city.detail : raw);
  return { label:named, query, coords:precise, city:regional, market:regional?.market || named, locality:locality || null };
}

function link(base, params) {
  const url = new URL(base);
  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, value);
  }
  return url.href;
}
const mapsDir = (origin, destination, travelmode) => link('https://www.google.com/maps/dir/', {api:'1',origin,destination,travelmode});
const mapsSearch = query => link('https://www.google.com/maps/search/', {api:'1',query});
const web = q => link('https://www.google.com/search', {q});
const flightSearch = (from,to) => link('https://www.google.com/travel/flights', {q:'Flights from ' + from + ' to ' + to});

const leg = (label, from, to, href, action, detail) => ({label,from,to,href,action,...(detail ? {detail} : {})});

const modes = {
  flight:{label:'Flight',hub:'air',kind:'airport',main:'Check flight options',action:'Check flights',search:flightSearch},
  train:{label:'Train',hub:'rail',kind:'railway station',main:'Check trains and connections',action:'Check trains',
    search:(from,to)=>web('trains from ' + from + ' to ' + to + ' rail operator schedules and connections')},
  bus:{label:'Bus',hub:'bus',kind:'intercity bus terminal',main:'Check intercity buses',action:'Check buses',
    search:(from,to)=>web('intercity bus from ' + from + ' to ' + to)},
};

function endpoint(place, hub, kind, starting) {
  const known = place.city?.[hub];
  const location = known || (starting ? 'Departure ' : 'Arrival ') + kind;
  const href = known
    ? (starting ? mapsDir(place.query, known) : mapsDir(known, place.query))
    : mapsSearch(kind + ' near ' + place.query);
  const transfer = !known ? null : {
    side:starting ? 'start' : 'end', hub:known,
    from:starting ? place.label : known, to:starting ? known : place.label,
  };
  return {
    known, location,
    leg:{...(starting
      ? leg(known ? 'Get to your departure point' : 'Find a departure ' + kind, place.label, location, href, known ? 'View directions' : 'Find on map')
      : leg(known ? 'Reach your final address' : 'Find an arrival ' + kind, location, place.label, href, known ? 'View directions' : 'Find on map')), ...(transfer ? {transfer} : {})},
  };
}

function byMode(id, a, b, caption) {
  const mode = modes[id];
  const from = endpoint(a, mode.hub, mode.kind, true);
  const to = endpoint(b, mode.hub, mode.kind, false);
  const same = from.known && from.known === to.known;
  if (same) return null;
  return {
    id, label:mode.label, caption,
    legs:[
      from.leg,
      leg(mode.main, from.location, to.location, mode.search(from.known || a.market, to.known || b.market), mode.action,
        id === 'flight' ? 'Compare connections and confirm baggage before booking.' : 'Check service, dates, and availability with the operator.'),
      to.leg,
    ],
  };
}

function byRoad(a, b) {
  return {id:'road',label:'Road',caption:'See door-to-door driving directions before considering a car or taxi.',
    legs:[leg('Check the road route', a.label,b.label,mapsDir(a.query,b.query,'driving'),'View directions',
      'Travel times, restrictions, and road availability come from the map.')]};
}

function busViaManipal(a,b) {
  const start = endpoint(a,'bus','intercity bus terminal',true);
  const end = endpoint(b,'bus','intercity bus terminal',false);
  return {
    id:'bus',label:'Bus',caption:'Check for a coach to Manipal, then check the short ride to your exact stop.',
    legs:[
      start.leg,
      leg('Check buses to Manipal',a.market,b.market,web('Bengaluru to Manipal bus tickets KSRTC redBus'),'Check buses',
        'Use the pickup and drop locations shown by your operator. The bus stand is only a starting point to check.'),
      end.leg,
    ],
  };
}

export function planTrip(origin, destination, provider = null) {
  const a = resolve(origin);
  const b = resolve(destination);
  if ([a, b].some(p => coordRE.test(p.label) && !p.coords)) throw new Error('Use a valid latitude and longitude.');
  if (!a.label || !b.label) throw new Error('Enter both a starting point and a destination.');
  const sameInput = a.coords && b.coords ? a.coords === b.coords : normalized(a.label) === normalized(b.label);
  const sameKnown = exact(a.label) && exact(b.label) && a.city?.id === b.city?.id;
  if (sameInput || sameKnown) throw new Error('Choose a destination different from where you’re starting.');

  function useProviderPoint(place, point) {
    if (!point || typeof point.label !== 'string') return;
    const coords = parseCoordinates(point.lat + ',' + point.lon);
    if (!coords) return;
    place.coords = coords;
    place.query = coords;
    const qualified = point.label || place.label;
    const countryCode = point.countryCode || (/\bIndia\s*$/i.test(qualified) ? 'in' : null);
    if (/^[a-z]{2}$/i.test(countryCode ?? '')) place.countryCode = countryCode.toLowerCase();
    place.region = clean(point.region) || (/\bkarnataka\b/i.test(qualified) ? 'Karnataka' : '');
  }
  if (provider) {
    useProviderPoint(a, provider.origin);
    useProviderPoint(b, provider.destination);
  }
  const pair = a.city?.id + ':' + b.city?.id;
  let title = 'Choose a way to travel';
  let note = 'These are not live fares or schedules. Places outside the reference data can use a known city or coordinates; an exact road route needs a connected routing provider.';
  let options;
  if (pair === 'bengaluru:manipal') {
    title = 'Three ways to reach Manipal';
    note = 'Udupi is the campus rail gateway. Flights arrive in Mangaluru and need a road transfer. Times use city-to-campus reference points, not exact pickup addresses.';
    options = [
      busViaManipal(a,b),
      byMode('train',a,b,'Check rail to Udupi, then an auto or taxi to campus.'),
      byMode('flight',a,b,'Check flights to Mangaluru, then plan the ride to campus.'),
      byRoad(a,b),
    ];
  } else if (pair === 'dharwad:smit') {
    title = 'Getting to SMIT in Majitar';
    note = 'These are regional planning benchmarks, not a dated itinerary to the campus entrance. A direct service is not assumed. Allow extra time for transfers.';
    options = [
      byMode('flight',a,b,'Check Hubballi to Bagdogra, then plan a road transfer to the exact address.'),
      (() => {
        const rail = 'New Mal Junction (NMZ)';
        const via = 'Khurda Road Junction';
        return {id:'train',label:'Train',caption:'Historic example via Khurda Road. New Mal and New Jalpaiguri are different stations.', legs:[
          endpoint(a,'rail','railway station',true).leg,
          leg('Rail to Khurda Road',a.city.rail,via,web('Dharwad to Khurda Road train IRCTC'),'Check trains'),
          leg('Change trains to New Mal',via,rail,web('Khurda Road to New Mal Junction train IRCTC'),'Check trains'),
          {...leg('Road transfer to campus',rail,b.label,mapsDir(rail,b.query),'View directions'),
            transfer:{side:'end',hub:rail,from:rail,to:b.label}},
        ]};
      })(),
      byMode('bus',a,b,'Bus-based journey with multiple changes; there is no verified through bus to campus.'),
      byRoad(a,b),
    ];
  } else if (pair === 'mumbai:manipal') {
    const fromLtt = {...a,city:{...a.city,rail:'Lokmanya Tilak Terminus, Mumbai'}};
    title = 'Getting from Mumbai to Manipal';
    options = [
      byMode('flight',a,b,'Fly into Mangaluru if available, with a road ride on either end.'),
      byMode('train',fromLtt,b,'Selected train examples depart from Lokmanya Tilak Terminus and arrive in Udupi.'),
      byMode('bus',a,b,'Check coach routes and their actual boarding and drop-off points.'),
      byRoad(a,b),
    ];
  } else if ((a.city?.id === b.city?.id && a.city) || (a.city?.air && a.city.air === b.city?.air)) {
    title = 'Ways to get there locally';
    options = [
      byRoad(a,b),
      { id:'transit',label:'Public transit',caption:'Check whether local buses or trains serve your exact addresses.',
        legs:[leg('Check nearby services',a.label,b.label,mapsDir(a.query,b.query,'transit'),'View transit options')] },
    ];
  } else if (a.city && b.city && a.city.detail.split(', ').at(-1) !== b.city.detail.split(', ').at(-1)) {
    title = 'Check an international flight';
    note = 'Check travel documents, airline rules and any onward connections before booking.';
    options = [byMode('flight',a,b,'Compare possible flights and check the ride to each airport separately.')];
  } else {
    options = [
      byRoad(a,b),
      byMode('train',a,b,'Check railway connections; availability varies by location.'),
      byMode('bus',a,b,'Check bus operators and pickup points for your trip.'),
      byMode('flight',a,b,'Look up nearby airports and check possible flights.'),
    ];
  }

  const comparison = estimateTrip(a,b);
  const mappedRoad = provider?.road;
  const roadProvider = Boolean(a.coords && b.coords && Number.isFinite(mappedRoad?.minutes) && mappedRoad.minutes > 0 &&
    Number.isFinite(mappedRoad?.km) && mappedRoad.km > 0);
  if (roadProvider) {
    const time = mappedRoad.minutes;
    comparison.metrics.road = {status:'partial',time:[time,time],timeScope:'door-to-door',cost:null,distance:mappedRoad.km,distanceScope:'mapped-road',
      note:'Mapped driving time, excluding stops and traffic delays. Fuel, tolls and parking aren’t priced.'};
  }
  const pricedOptions = composeTripCosts(options.filter(Boolean).map(option => ({...option,estimate:comparison.metrics[option.id]})), a,b,provider);
  const sources = [...new Map([...(a.city?.sources || []),...(b.city?.sources || []), ...comparison.sources, ...tripCostSources(pricedOptions),
    ...[a.locality?.source,b.locality?.source].filter(Boolean)].map(s=>[s.href,s])).values()];
  const transferRequests = [...new Map(options.filter(Boolean).flatMap(option=>option.legs)
    .filter(leg=>leg.transfer).map(({transfer})=>[transfer.side+'|'+transfer.hub,transfer])).values()].slice(0,6);
  return {
    origin:a.label, destination:b.label, title,note,transferRequests,options:pricedOptions,
    straightLineKm:comparison.straightLineKm, roadProvider,
    quoteContext:{originCity:a.city?.market || null,destinationCity:b.city?.market || null},
    transferProvider: Boolean(provider?.transfers?.length),
    matchedPlaces: provider?.origin && provider?.destination && a.coords && b.coords ? [provider.origin.label,provider.destination.label] : null,
    sources, verifiedGuide:['bengaluru:manipal','dharwad:smit'].includes(pair),
    directions:mapsDir(a.query,b.query), locations:{origin:a.query,destination:b.query},
  };
}

export const plannerGuideSources = {
  manipal: citiesById.manipal.sources,
  smit: citiesById.smit.sources,
};

