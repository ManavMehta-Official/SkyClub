import { isIP } from 'node:net';

const SEARCH_URL = 'https://BusBE.tektravels.com/Busservice.svc/rest/Search';
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL_TIME = /^(\d{4}-\d{2}-\d{2})T(\d\d:\d\d:\d\d)(\.\d{1,3})?(?:\+05:30)?$/;
const normalized = (value) =>
  typeof value === 'string' ? value.trim().toLowerCase().replace(/\s+/g, ' ') : '';

const realDate = (value) => {
  if (typeof value !== 'string' || !DATE.test(value)) return false;
  const time = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
};

function istTime(value) {
  const m = typeof value === 'string' && LOCAL_TIME.exec(value);
  if (!m || !realDate(m[1]) || +m[2].slice(0, 2) > 23 || +m[2].slice(3, 5) > 59 ||
      +m[2].slice(6, 8) > 59) return null;
  const iso = m[1] + 'T' + m[2] + (m[3] || '') + '+05:30';
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? { iso, ms, date: m[1] } : null;
}

function inrMinor(price) {
  if (price?.CurrencyCode !== 'INR') return null;
  const amount = price.PublishedPrice;
  if (typeof amount !== 'number' && typeof amount !== 'string') return null;
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(amount));
  if (!m) return null;
  const minor = Number(m[1]) * 100 + Number((m[2] || '').padEnd(2, '0'));
  return Number.isSafeInteger(minor) && minor > 0 ? minor : null;
}

function cityMap(json) {
  if (typeof json !== 'string') return new Map();
  try {
    const data = JSON.parse(json);
    if (!data || Array.isArray(data) || typeof data !== 'object') return new Map();
    const result = new Map();
    for (const [name, rawId] of Object.entries(data)) {
      const key = normalized(name);
      const id = typeof rawId === 'number' ? rawId :
        typeof rawId === 'string' && /^\d+$/.test(rawId) ? Number(rawId) : NaN;
      if (!key || !Number.isSafeInteger(id) || id <= 0) continue;
      if (result.has(key) && result.get(key) !== id) return new Map();
      result.set(key, id);
    }
    return result;
  } catch {
    return new Map();
  }
}

const clean = (v) => typeof v === 'string' ? v.replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, 180) : '';

function namedPoints(list) {
  if (!Array.isArray(list)) return [];
  return list.flatMap((point) => {
    const name = clean(point?.CityPointName) || clean(point?.CityPointLocation);
    const at = istTime(point?.CityPointTime);
    return name && at ? [{ name, ...at }] : [];
  }).sort((a, b) => a.ms - b.ms);
}

/**
 * Server-only estimate from an authorized TBO Bus Search session. PublishedPrice is
 * the minimum public fare in Search, not a selected seat or final checkout.
 * endUserIp must come from a trusted platform header, only after disclosure;
 * never accept it as an arbitrary query parameter or log it with the fare.
 */
export async function getLiveBusQuote(
  { originCity, destinationCity, date, adultCount = 1, endUserIp, signal } = {},
  { env = process.env, fetcher = globalThis.fetch, now = () => new Date() } = {},
) {
  const token = typeof env.TBO_BUS_TOKEN === 'string' ? env.TBO_BUS_TOKEN.trim() : '';
  const ip = typeof endUserIp === 'string' ? endUserIp.trim() : '';
  if (!token || /[\s\x00-\x1f\x7f]/.test(token) || !isIP(ip) || !realDate(date) ||
      adultCount !== 1 || typeof fetcher !== 'function' || signal?.aborted) return null;
  const clock = () => new Date(typeof now === 'function' ? now() : now);
  const started = clock();
  if (!Number.isFinite(started.getTime()) ||
      date < new Date(started.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10)) return null;
  const cities = cityMap(env.TBO_BUS_CITY_IDS);
  const origin = cities.get(normalized(originCity));
  const destination = cities.get(normalized(destinationCity));
  if (!origin || !destination || origin === destination) return null;

  const abortController = new AbortController();
  const forwardAbort = () => abortController.abort();
  signal?.addEventListener('abort', forwardAbort, { once: true });
  const timer = setTimeout(forwardAbort, 5500);
  try {
    // TBO's JSON sample uses YYYY-MM-DD and explicitly prefers INR.
    const response = await fetcher(SEARCH_URL, {
      method: 'POST',
      redirect: 'error',
      cache: 'no-store',
      signal: abortController.signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        TokenId: token, EndUserIp: ip, DateOfJourney: date,
        OriginId: origin, DestinationId: destination, PreferredCurrency: 'INR',
      }),
    });
    if (!response.ok || abortController.signal.aborted) return null;
    const data = (await response.json())?.BusSearchResult;
    if (abortController.signal.aborted || Number(data?.ResponseStatus) !== 1 ||
        (data.Error && Number(data.Error.ErrorCode) !== 0) ||
        !Array.isArray(data.BusResults)) return null;
    const fetched = clock();
    if (!Number.isFinite(fetched.getTime())) return null;
    const offers = [];
    for (const bus of data.BusResults) {
      const seats = Number(bus?.AvailableSeats);
      const amountMinor = inrMinor(bus?.BusPrice);
      const operator = clean(bus?.TravelName);
      if (!Number.isSafeInteger(seats) || seats < 1 || !amountMinor || !operator) continue;
      const departure = namedPoints(bus.BoardingPointsDetails)
        .find((point) => point.date === date && point.ms >= fetched.getTime());
      if (!departure) continue;
      const arrival = namedPoints(bus.DroppingPointsDetails).find((point) => point.ms > departure.ms);
      if (!arrival) continue;
      offers.push({
        kind: 'live', currency: 'INR', amountMinor, provider: 'TBO Bus',
        label: operator + ' · from price; final seat and fees may vary',
        fetchedAt: fetched.toISOString(), departureAt: departure.iso, arrivalAt: arrival.iso,
        departurePoint: departure.name, arrivalPoint: arrival.name, complete: false,
      });
    }
    return offers.sort((a, b) => a.amountMinor - b.amountMinor ||
      Date.parse(a.departureAt) - Date.parse(b.departureAt))[0] ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
  }
}
