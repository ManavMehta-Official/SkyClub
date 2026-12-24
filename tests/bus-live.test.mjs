import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getLiveBusQuote } from '../src/live/bus-live.js';

const args = {
  originCity: ' Bengaluru ', destinationCity: 'MANIPAL', date: '2027-01-20',
  endUserIp: '203.0.113.20',
};
const env = {
  TBO_BUS_TOKEN: 'authorized-test-token',
  TBO_BUS_CITY_IDS: '{"Bengaluru":100,"Manipal":"200"}',
};
const now = () => new Date('2027-01-19T18:31:00.000Z');
const service = (patch = {}) => ({
  TravelName: 'Example Coach', AvailableSeats: 3,
  BusPrice: { PublishedPrice: 1234.56, OfferedPrice: 950, CurrencyCode: 'INR' },
  BoardingPointsDetails: [{
    CityPointName: 'Actual pickup', CityPointTime: '2027-01-20T21:45:00',
  }],
  DroppingPointsDetails: [{
    CityPointName: 'Actual drop', CityPointTime: '2027-01-21T06:00:00',
  }],
  ...patch,
});
const payload = (rows) => ({ BusSearchResult: {
  ResponseStatus: 1, Error: { ErrorCode: 0 }, BusResults: rows,
} });
const search = (rows, query = args, options = {}) => getLiveBusQuote(query, {
  env, now,
  fetcher: async () => ({ ok: true, json: async () => payload(rows) }), ...options,
});

test('uses only the HTTPS search route and documented body; returns public min INR with no checkout claim', async () => {
  const quote = await getLiveBusQuote(args, {
    env, now,
    fetcher: async (url, req) => {
      assert.equal(url, 'https://BusBE.tektravels.com/Busservice.svc/rest/Search');
      assert.equal(req.method, 'POST');
      assert.equal(req.redirect, 'error');
      assert.deepEqual(JSON.parse(req.body), {
        TokenId: 'authorized-test-token', EndUserIp: '203.0.113.20', DateOfJourney: '2027-01-20',
        OriginId: 100, DestinationId: 200, PreferredCurrency: 'INR',
      });
      return { ok: true, json: async () => payload([service()]) };
    },
  });
  assert.deepEqual(quote, {
    kind: 'live', currency: 'INR', amountMinor: 123456, provider: 'TBO Bus',
    label: 'Example Coach · from price; final seat and fees may vary',
    fetchedAt: '2027-01-19T18:31:00.000Z',
    departureAt: '2027-01-20T21:45:00+05:30', arrivalAt: '2027-01-21T06:00:00+05:30',
    departurePoint: 'Actual pickup', arrivalPoint: 'Actual drop', complete: false,
  });
});

test('ignores other currencies, sold-out rows, missing public quote, fake calendar and missing exact stops', async () => {
  const rows = [
    service({ BusPrice: { CurrencyCode: 'USD', PublishedPrice: 1 } }),
    service({ AvailableSeats: 0 }),
    service({ BusPrice: { CurrencyCode: 'INR', OfferedPrice: 1 } }),
    service({ BoardingPointsDetails: [{ CityPointName: 'Invalid', CityPointTime: '2027-01-20T25:00:00' }] }),
    service({ DroppingPointsDetails: [] }),
  ];
  assert.equal(await search(rows), null);
  const quote = await search([...rows, service(), service({
    TravelName: 'Low coach', BusPrice: { CurrencyCode: 'INR', PublishedPrice: '1200.50' },
  })]);
  assert.equal(quote.amountMinor, 120050);
  assert.match(quote.label, /^Low coach/);
});

test('does not contact provider on missing token, unapproved city, invalid date, missing/forged-list IP, group or abort', async () => {
  let calls = 0;
  const fetcher = async () => { calls += 1; };
  for (const query of [
    { ...args, originCity: 'not configured' },
    { ...args, date: '2027-02-30' },
    { ...args, date: '2027-01-19' }, // past in IST, even while same UTC day
    { ...args, endUserIp: '' },
    { ...args, endUserIp: '203.0.113.20, 192.0.2.1' },
    { ...args, adultCount: 2 },
    { ...args, signal: AbortSignal.abort() },
  ]) assert.equal(await search([], query, { fetcher }), null);
  assert.equal(await search([], args, { env: {}, fetcher }), null);
  assert.equal(calls, 0);
});

test('ignores departed pickups and drops before the selected boarding time', async () => {
  const query = { ...args, date: '2027-01-20' };
  const quote = await search([service({
    BoardingPointsDetails: [
      { CityPointName: 'Already left', CityPointTime: '2027-01-20T00:00:00' },
      { CityPointLocation: 'Still available', CityPointTime: '2027-01-20T01:00:00+05:30' },
    ],
    DroppingPointsDetails: [
      { CityPointLocation: 'Wrong date', CityPointTime: '2027-01-20T00:55:00' },
      { CityPointLocation: 'Good stop', CityPointTime: '2027-01-20T07:25:00' },
    ],
  })], query);
  assert.equal(quote.departurePoint, 'Still available');
  assert.equal(quote.arrivalPoint, 'Good stop');
});

test('degrades to null on expired session, provider failures, malformed response or abort', async () => {
  for (const fetcher of [
    async () => ({ ok: false }),
    async () => { throw Error('unavailable'); },
    async () => ({ ok: true, json: async () => {
      throw Error('invalid JSON');
    } }),
    async () => ({ ok: true, json: async () => ({ BusSearchResult: {
      ResponseStatus: 2, Error: { ErrorCode: 1 }, BusResults: [service()],
    } }) }),
  ]) assert.equal(await search([], args, { fetcher }), null);
  const ac = new AbortController();
  assert.equal(await search([], { ...args, signal: ac.signal }, { fetcher: async (_url, req) => {
    ac.abort();
    assert.equal(req.signal.aborted, true);
    return { ok: true, json: async () => payload([service()]) };
  } }), null);
});
