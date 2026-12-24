# Live prices: preview setup

A departure date triggers one read-only quote search. With no connected providers, or when a match is unavailable, estimates stay separate. Live trip totals require a price for the actual first cab, selected ticket and exact final cab. A starting fare, city-only pickup, unconfirmed mandatory fee, expired quote or mismatched transfer cannot become a live total.

Set secrets in **Vercel → sky-club → Settings → Environment Variables → Preview**, then redeploy. Do not put secrets in `VITE_*` variables or in GitHub. Start with protected previews, provider spending caps, and tests on Bengaluru → Manipal and a route with no coverage. The adapters in this PR have been checked using fixtures; no partner credentials, rights, quote accuracy or coverage have yet been verified against live accounts.

| What | Connect | Settings |
| --- | --- | --- |
| Addresses, road times, transfer distances | [Geoapify](https://www.geoapify.com/get-started-with-maps-api/) | `GEOAPIFY_API_KEY`, `VITE_SKYCLUB_ADDRESS_LOOKUP=1`. This is not a fare feed. |
| Flights | [FlightAPI One-way](https://www.flightapi.io/documentation/oneway-trip-api/) | `FLIGHTAPI_KEY`. Test INR pricing and actual domestic carrier coverage. Trial credits are limited; see their pricing and use terms. Fares may not include mandatory fees not confirmed in the response. |
| Alternative flight provider | [Wego affiliate API](https://developers.wego.com/docs/affiliate/get-started/) | Partner approval, then map its response through the SkyClub quote gateway below using `FLIGHT_QUOTE_URL` and `FLIGHT_QUOTE_TOKEN`. No partner key by itself enables an unimplemented native Wego connector. |
| Intercity buses | [TBO Bus Search](https://apidoc.tektravels.com/Bus/BusSearch.aspx) | Approved rotating `TBO_BUS_TOKEN`, `TBO_BUS_CITY_IDS` using account directory IDs, e.g. `{"Bengaluru":123,"Manipal":456}` with real IDs in place of examples. Requires verified end-user IP from Vercel, user-facing disclosure, and display rights. The integration treats results as starting prices, not guaranteed seat totals. Use provider-approved HTTPS auth to refresh tokens in a future connector, not legacy HTTP docs. |
| City↔airport and intercity cabs | [CabBazar B2B](https://cabbazar.com/cab-booking-api), [API guide](https://cabbazar.com/assets/img/api-documentation.pdf) | `CABBAZAR_API_KEY`, `CABBAZAR_AIRPORT_IDS` (IATA→partner directory ID), and optionally `CABBAZAR_CITY_PLACES` (city→`{address,placeId}` from the partner directory). Provider-allowlisted server egress required. City-based quotes do not certify precise-address pickup or mandatory extras; never an all-in total. `CABBAZAR_STAGE=1` prevents stage data appearing as live. |
| Exact door-to-door and station/terminal cabs | Approved taxi provider with exact point-to-point fare rights | A server-side quote bridge is required: `POINT_TO_POINT_CAB_URL`, `POINT_TO_POINT_CAB_TOKEN`. Do not use Geoapify distance as a live price or assume CabBazar airport quotes include station pickups. |
| Reserved-train fares | An IRCTC-approved fare partner, or [IRCTC TIES](https://contents.irctc.co.in/en/TIES_Policy.pdf) if commercial terms work | An approved provider bridge is required: `RAIL_QUOTE_URL`, `RAIL_QUOTE_TOKEN`. No direct IRCTC credentials are accepted. |

## SkyClub's quote gateway contract

The `*_QUOTE_URL` and point-to-point cab URLs above are **your HTTPS bridge endpoints**, not raw merchant endpoints. Build each bridge from the provider’s approved response schema and private access agreement. SkyClub uses a bearer secret and sends a small JSON quote request, never personal contact details or booking commands.

- Rail: `{mode:"train",currency:"INR",date,adultCount,originCity,destinationCity,departureStation,arrivalStation,requestedRailLegs}`. Return the whole reserved journey price if there are multiple rail legs, not only the cheapest segment.
- Flight: `{mode:"flight",from,to,currency:"INR",date,adultCount}`. Use matching IATA codes and preserve the chosen fare’s actual times.
- Cab: `{mode:"cab",from,to,originPoint?,destinationPoint?,pickupAt,arriveBy?,modeOfMainLeg?,currency:"INR",adultCount}`. The optional points use `{lat,lon}`. `pickupAt` and `arriveBy` are offset-aware ISO timestamps. If no exact pin is provided, the bridge should resolve the address without silently substituting a city centre; return no exact quote on ambiguity.

Response:

```json
{
  "quote": {
    "kind": "live",
    "currency": "INR",
    "amountMinor": 42000,
    "provider": "Approved partner",
    "label": "Quoted one-way service",
    "fetchedAt": "2026-12-24T06:45:00Z",
    "expiresAt": "2026-12-24T06:48:00Z",
    "complete": false,
    "exactEndpoints": false,
    "note": "Required pickup fees have not been confirmed."
  }
}
```

Use `{ "quote": null }` when a quote cannot be verified. `amountMinor` is an integer number of paise for the entire requested party. `complete:true` means mandatory charges for that leg are included and the particular itinerary is actually available. For cabs, set `exactEndpoints:true` only for the two requested pickup/drop-off places. The departure cab needs `durationMinutes` so the app can verify arrival before the boarding buffer. Rail and flight need `departureAt`, `arrivalAt`, and actual `departurePoint` / `arrivalPoint`; pass `from` and `to` IATA codes for flight. Optional `bookingUrl` must be an authorized consumer HTTPS deep link, not an admin URL, paid action, or guessed host. SkyClub clips quote lifetime to three minutes and does not store prices or accept cards.

Before a public launch: confirm provider rights to display prices side-by-side, handle quotas and abuse, test toll/parking/booking-fee inclusion, confirm live inventory and quote expiry, keep address and IP disclosures current, and test click-through against the same itinerary and currency. Never represent staging data as live.
