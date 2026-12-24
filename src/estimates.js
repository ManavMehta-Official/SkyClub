// Offline indicative estimates, not a schedule, offer API or quote.
// All times are minutes, costs are INR, and distances are kilometres.
const REVIEWED = '2026-12-24';
const source = (label, href) => ({label,href,checked:REVIEWED});
const BLR_ROAD = source('MakeMyTrip: Bengaluru to Manipal road reference','https://www.makemytrip.com/car-rental/dzire-cabs-from-bangalore-to-manipal.html');
const BLR_BUS = source('redBus: Bengaluru to Manipal coach reference','https://www.redbus.in/bus-tickets/bangalore-to-manipal');
const BLR_RAIL = source('ConfirmTkt: Bengaluru to Udupi rail reference','https://www.confirmtkt.com/trains/bengaluru-to-udupi-train-tickets');
const IXE_AIR = source('IndiGo: Bengaluru to Mangaluru and IXE routes','https://www.goindigo.in/airport-directory/india/mangaluru-ixe.html');
const MANIPAL = source('MAHE: Manipal road transfer reference','https://conference.manipal.edu/ETAP2026/HowToReach');
const BLR_BENCH = source('Rome2Rio: city-to-campus air + ground budget reference','https://www.rome2rio.com/s/Bengaluru/Manipal-Academy-of-Higher-Education');
const SMU = source('SMU: Majitar road links','https://www.smu.edu.in/icc.php');
const DHARWAD_SIKKIM = source('Rome2Rio: broader Dharwad to Sikkim corridor','https://www.rome2rio.com/s/Dharwad/Sikkim');
const SIKKIM = source('Government of Sikkim: regional connections','https://www.ipr.sikkim.gov.in/Home/ReachSikkim');

const airportCoordinates = {
  BLR:[13.1986,77.7066], IXE:[12.9613,74.8901], HBX:[15.3617,75.0849], IXB:[26.6812,88.3286],
  BOM:[19.0887,72.8679], DEL:[28.5562,77.1], HYD:[17.2313,78.4299], CCU:[22.6547,88.4467],
  MAA:[12.994,80.1709], PNQ:[18.5815,73.9197], SIN:[1.3502,103.9944], BKK:[13.6811,100.7473],
};
const cityCoordinates = {
  bengaluru:[12.9716,77.5946], manipal:[13.3525,74.7892], dharwad:[15.4589,75.0078],
  smit:[27.1784,88.5005], mumbai:[19.076,72.8777], delhi:[28.6139,77.209], mangaluru:[12.9141,74.856],
  goa:[15.2993,74.124], hyderabad:[17.385,78.4867], kolkata:[22.5726,88.3639], chennai:[13.0827,80.2707],
  pune:[18.5204,73.8567], singapore:[1.3521,103.8198], london:[51.5072,-0.1276],
};
const rad = v => v * Math.PI / 180;
export function straightLineKm(from,to) {
  if (!from || !to) return null;
  const dlat = rad(to[0]-from[0]);
  const dlon = rad(to[1]-from[1]);
  const n = Math.sin(dlat/2)**2 + Math.cos(rad(from[0]))*Math.cos(rad(to[0]))*Math.sin(dlon/2)**2;
  return 2*6371*Math.asin(Math.sqrt(Math.min(1,Math.max(0,n))));
}
const roundRange = (lo,hi,unit=5) => [Math.floor(lo/unit)*unit, Math.ceil(hi/unit)*unit];
const sum = (...bands) => [0,1].map(i=>bands.reduce((total,band)=>total+band[i],0));
const airportOf = endpoint => airportCoordinates[endpoint?.city?.air?.match(/\(([A-Z]{3})\)/)?.[1]] || null;
function locationOf(endpoint) {
  const pin = /^\s*([+-]?\d+(\.\d+)?),\s*([+-]?\d+(\.\d+)?)\s*$/.test(endpoint?.coords || '') ? endpoint.coords.split(',').map(Number) : null;
  if (pin && Math.abs(pin[0])<=90 && Math.abs(pin[1])<=180) return pin;
  return cityCoordinates[endpoint?.city?.id] || null;
}

function metric({time=null,cost=null,note,timeScope='none',costScope='none',costUnit='person',distance=null,distanceScope=null,status}={}) {
  return {status:status || (time && cost ? 'estimate' : time || cost ? 'partial' : 'unavailable'),
    time,cost,note,timeScope,costScope,costUnit,distance,distanceScope};
}
const un = note => metric({note});
const unavailable = {
  road:'No mapped road distance available to estimate driving time or fuel.',
  bus:'No checked timetable or typical fare for this bus route.',
  train:'No checked timetable or typical fare for this rail route.',
  flight:'No verified airport pair or flight connection for a flight estimate.',
  transit:'No mapped local transit service, timetable or fares for these stops.',
};
const justKnownLocations = (a,b) => ({
  kilometres:straightLineKm(locationOf(a),locationOf(b)),
  airportKilometres:straightLineKm(airportOf(a),airportOf(b)),
});

// Test-only trip planning assumptions, never current fuel prices or fare quotes.
function carFuel(km) {
  const pricePerLitre = [95,110];
  const kmPerLitre = [12,17];
  return roundRange(km[0]/kmPerLitre[1]*pricePerLitre[0],km[1]/kmPerLitre[0]*pricePerLitre[1],100);
}

function blrManipal(metrics) {
  const roadKm = [390,410];
  metrics.road = metric({time:roundRange(roadKm[0]/70*60,roadKm[1]/50*60,15),
    cost:carFuel(roadKm),costUnit:'vehicle',costScope:'fuel-only',timeScope:'door-to-door',
    distance:400,distanceScope:'road-reference',
    note:'City-to-campus model using ~400 km at 50–70 km/h. Fuel assumes ₹95–110/L and 12–17 km/L. Tolls, parking and stops are extra.'});
  metrics.bus = metric({time:sum([490,700],[30,90]),cost:[450,8100],timeScope:'door-to-door',costScope:'ticket-reference',
    status:'partial',distance:410,distanceScope:'road-reference',
    note:'Published coach ranges rounded for planning, with an extra 30–90 min for both ends. Ticket price only; local rides cost extra.'});
  metrics.train = metric({time:sum([525,900],[35,95]),cost:[300,2300],timeScope:'door-to-door',costScope:'ticket-reference',
    status:'partial',
    note:'Sample Bengaluru–Udupi services and classes plus 35–95 min for both ends. Confirm the actual departure station. Local rides are not priced.'});
  // Four separate pieces: road to BLR, pre-departure buffer, flight block, IXE to Manipal.
  metrics.flight = metric({time:sum([45,100],[120,150],[55,80],[90,125]),cost:[4500,7600],
    timeScope:'door-to-door',costScope:'corridor-reference',distance:300,distanceScope:'air-reference',
    note:'Model includes getting to BLR, airport buffer, a nonstop flight and the road ride from IXE. Budget is one published transport example, not today’s price or a guaranteed fare.'});
  return [BLR_ROAD,BLR_BUS,BLR_RAIL,IXE_AIR,MANIPAL,BLR_BENCH];
}

export function estimateTrip(a,b) {
  const metrics = Object.fromEntries(Object.entries(unavailable).map(([id,note])=>[id,un(note)]));
  const pair = [a?.city?.id,b?.city?.id].join(':');
  const {kilometres,airportKilometres} = justKnownLocations(a,b);
  let sources = [];
  if (pair === 'bengaluru:manipal') {
    sources = blrManipal(metrics);
  } else if (pair === 'dharwad:smit') {
    sources = [SMU,DHARWAD_SIKKIM,SIKKIM];
    // The reference terminates at regional gateways, not the exact campus.
    const regional = {status:'partial',timeScope:'regional-reference',costScope:'regional-reference'};
    metrics.road = metric({...regional,time:[2150,2800],cost:carFuel([2250,2400]),costUnit:'vehicle',costScope:'fuel-only',
      note:'Driving benchmark toward Gangtok, based on a roughly 2,332 km corridor at 50–65 km/h. Fuel only; no stops, tolls or exact-campus estimate.'});
    metrics.bus = metric({...regional,time:[4200,4800],cost:[9500,11000],
      note:'Historical Dharwad–Gangtok benchmark with changes via Bengaluru and Patna. No through bus or final campus transfer confirmed.'});
    metrics.train = metric({...regional,time:[2970,3090],cost:[1100,8900],costScope:'ticket-reference',
      note:'Historical rail legs via Khurda Road to New Mal. Time in trains only; actual layovers and the campus transfer are extra.'});
    metrics.flight = metric({...regional,time:[360,435],cost:[9500,23500],costScope:'ticket-reference',
      distance:Math.round(airportKilometres),distanceScope:'airport-airline-distance',
      note:'Historical Hubballi–Bagdogra example with a change in Bengaluru. Airport check-in, transfers and exact travel-day availability are not included.'});
  } else if (airportKilometres != null && airportKilometres >= 100) {
    metrics.flight = metric({status:'partial',distance:Math.round(airportKilometres),distanceScope:'airport-airline-distance',
      note:'Straight-line airport distance only. A flight schedule, aircraft route, connection and fare are not confirmed.'});
  } else if (kilometres != null && kilometres >= 100) {
    metrics.flight = metric({status:'partial',distance:Math.round(kilometres),distanceScope:'place-airline-distance',
      note:'Straight-line distance between reference points only; airports and a flight schedule are not confirmed.'});
  }
  return {metrics,sources,straightLineKm:kilometres == null ? null : Math.round(kilometres)};
}

