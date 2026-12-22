const airportCode = /^[A-Z]{3}$/;
const unavailable = 'Live fares are temporarily unavailable. Please try again later.';

function calendarDate(input) {
  if (typeof input !== 'string' || !/^\d{2}\/\d{2}\/\d{4}$/.test(input)) return null;
  const [d, m, y] = input.split('/').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
    ? date.getTime()
    : null;
}

function comparisonDate(now) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric',
  }).format(now);
  return calendarDate(parts);
}

export function validateSearch({ fly_from, fly_to, date_from, date_to }, now = new Date()) {
  if (typeof fly_from !== 'string' || typeof fly_to !== 'string' ||
      !airportCode.test(fly_from) || !airportCode.test(fly_to)) {
    return 'Select a departure and arrival airport from the suggestions.';
  }
  if (fly_from === fly_to) return 'Choose two different airports.';
  const start = calendarDate(date_from);
  const end = calendarDate(date_to);
  if (start === null || end === null) return 'Enter a valid start and end date.';
  if (start < comparisonDate(now)) return 'Choose a start date that is today or later.';
  if (end < start) return 'The end date cannot be before the start date.';
  return null;
}

function isHttps(value) {
  if (typeof value !== 'string') return false;
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
}

export function normalizeFlightResults(payload) {
  if (!Array.isArray(payload?.data)) throw new Error('Invalid flight data');
  const usable = payload.data.filter(flight => {
    const amount = flight?.conversion?.INR;
    return typeof amount === 'number' && Number.isFinite(amount) && amount >= 0
      && Number.isFinite(flight?.duration?.total)
      && typeof flight?.airlines?.[0] === 'string'
      && isHttps(flight?.deep_link)
      && typeof flight?.local_departure === 'string' && Number.isFinite(Date.parse(flight.local_departure))
      && typeof flight?.local_arrival === 'string' && Number.isFinite(Date.parse(flight.local_arrival))
      && Array.isArray(flight?.route) && flight.route.length > 0 && flight.route.every(Boolean);
  });
  if (payload.data.length && !usable.length) throw new Error('Unusable flight data');
  return usable.map(flight => ({
    ...flight,
    baglimit: flight.baglimit ?? {},
  })).sort((a, b) => a.conversion.INR - b.conversion.INR);
}

export async function requestFlights(query, fetcher = fetch) {
  const response = await fetcher('/api/flights?' + new URLSearchParams(query), {
    headers: { accept: 'application/json' }, signal: AbortSignal.timeout(14000),
  });
  if (response.status === 429) throw new Error('Too many requests. Please wait a moment and try again.');
  if (!response.ok) throw new Error(unavailable);
  return normalizeFlightResults(await response.json());
}

export function flightErrorMessage(error) {
  return error?.message === 'Too many requests. Please wait a moment and try again.'
    ? error.message
    : unavailable;
}
