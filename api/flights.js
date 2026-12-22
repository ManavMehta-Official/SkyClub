import { normalizeFlightResults, validateSearch } from '../src/functions/flightSearch.js';

export function makeFlightHandler({ env = process.env, fetcher = fetch, now = () => new Date() } = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      return res.status(405).json({ error: 'Method not allowed.' });
    }
    const q = req.query ?? {};
    const problem = validateSearch(q, now());
    if (problem) return res.status(400).json({ error: problem });

    // Legacy Vercel deployments can retain their existing variable names.
    const provider = env.FLIGHTS_API_URL || env.VITE_REACT_APP_API_URL;
    const key = env.FLIGHTS_API_KEY || env.VITE_REACT_APP_API_KEY;
    const unavailable = (status = 503) => res.status(status).json({ error: 'Live fares are temporarily unavailable.' });
    if (!provider || !key) return unavailable();

    try {
      const url = new URL(provider);
      if (url.protocol !== 'https:' || url.username || url.password) return unavailable();
      for (const name of ['fly_from', 'fly_to', 'date_from', 'date_to']) url.searchParams.set(name, q[name]);
      for (const [name, value] of Object.entries({ curr: 'INR', limit: '50', sort: 'price', max_stopovers: '5' })) {
        url.searchParams.set(name, value);
      }
      const result = await fetcher(url, {
        headers: { apikey: key, accept: 'application/json' },
        signal: AbortSignal.timeout(10000),
        redirect: 'error',
      });
      if (!result.ok) return unavailable(result.status === 429 ? 429 : 503);
      return res.status(200).json({ data: normalizeFlightResults(await result.json()) });
    } catch {
      return unavailable();
    }
  };
}

export default makeFlightHandler();
