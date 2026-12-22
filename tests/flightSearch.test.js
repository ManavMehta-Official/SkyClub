import assert from 'node:assert/strict';
import test from 'node:test';
import { validateSearch, normalizeFlightResults, requestFlights, flightErrorMessage } from '../src/functions/flightSearch.js';
import { makeFlightHandler } from '../api/flights.js';

const now = new Date('2030-01-01T06:00:00Z');
const query = { fly_from: 'BOM', fly_to: 'DEL', date_from: '02/01/2030', date_to: '03/01/2030' };
const flight = {
  id: 'demo', airlines: ['AI'], route: [{}], conversion: { INR: 5200 }, duration: { total: 7600 },
  local_departure: '2030-01-02T09:00:00Z', local_arrival: '2030-01-02T11:00:00Z',
  deep_link: 'https://example.com/demo',
};

test('checks selected airports and real calendar dates in the correct order', () => {
  assert.equal(validateSearch(query, now), null);
  assert.match(validateSearch({ ...query, fly_from: undefined }, now), /airport/);
  assert.match(validateSearch({ ...query, fly_to: 'BOM' }, now), /different/);
  assert.match(validateSearch({ ...query, date_from: '31/02/2030' }, now), /valid/);
  assert.match(validateSearch({ ...query, date_from: '31/12/2029' }, now), /today/);
  assert.match(validateSearch({ ...query, date_to: '01/01/2030' }, now), /before/);
});

test('distinguishes no flights from provider errors, and sorts valid fares', () => {
  assert.deepEqual(normalizeFlightResults({ data: [] }), []);
  assert.throws(() => normalizeFlightResults({ message: 'error' }), /Invalid/);
  assert.throws(() => normalizeFlightResults({ data: [null] }), /Unusable/);
  const data = normalizeFlightResults({ data: [flight, { ...flight, conversion: { INR: 4400 } }, null] });
  assert.equal(data[0].conversion.INR, 4400);
  assert.deepEqual(data[0].baglimit, {});
});

function response() {
  return {
    statusCode: 200,
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(statusCode) { this.statusCode = statusCode; return this; },
    json(body) { this.body = body; return this; },
  };
}

test('API validates inputs, gives a safe unavailable response, and sends no key to the browser', async () => {
  const emptyHandler = makeFlightHandler({ env: {}, now: () => now, fetcher: () => assert.fail() });
  const missing = await emptyHandler({ method: 'GET', query }, response());
  assert.equal(missing.statusCode, 503);
  assert.match(missing.body.error, /unavailable/);
  const invalid = await emptyHandler({ method: 'GET', query: {} }, response());
  assert.equal(invalid.statusCode, 400);
  assert.equal((await emptyHandler({ method: 'POST', query }, response())).statusCode, 405);
  const handler = makeFlightHandler({
    env: { FLIGHTS_API_URL: 'https://example.com/search', FLIGHTS_API_KEY: 'fixture-key' },
    now: () => now,
    fetcher: async (url, options) => {
      assert.equal(url.hostname, 'example.com');
      assert.equal(url.searchParams.get('fly_from'), 'BOM');
      assert.equal(url.searchParams.get('curr'), 'INR');
      assert.equal(options.headers.apikey, 'fixture-key');
      return new Response(JSON.stringify({ data: [flight] }));
    },
  });
  const res = await handler({ method: 'GET', query }, response());
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['Cache-Control'], 'no-store');
  assert.equal(res.body.data.length, 1);
  assert.doesNotMatch(JSON.stringify(res.body), /fixture-key/);
});

test('network, parse, and HTTP failures get human-readable messages', async () => {
  for (const fetcher of [
    async () => { throw new TypeError('Failed to fetch'); },
    async () => new Response('<html>Oops</html>'),
    async () => new Response(null, {status: 503}),
  ]) {
    await assert.rejects(() => requestFlights(query, fetcher), error => {
      assert.match(flightErrorMessage(error), /unavailable/);
      return true;
    });
  }
});
