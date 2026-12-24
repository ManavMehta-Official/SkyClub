# SkyClub India

SkyClub helps people plan the trip between two places, including the ride to a departure hub and the final ride to an exact address. It does not sell tickets, quote live fares, or assume a connection is available.

## Door-to-door preview

- Enter a place name, a full address with city, or latitude and longitude. Suggestions cover a small set of places; unmatched text stays usable.
- Try **Bengaluru → Manipal Institute of Technology** or **Dharwad → Sikkim Manipal Institute of Technology**. The planner shows options to check, their legs, and reference links where available.
- Test an arbitrary address, two places in the same city, and a coordinate pair. Unknown hubs are labeled as a lookup, not a known station.
- Booking and routing checks are outbound links. Partners receive the fields needed for a search when a traveller opens a link. There are no affiliate tracking codes, payments, accounts, or third-party page analytics in this preview.

```sh
npm ci
npm test
npm run build
npm run dev
```

The revamp uses the repository's React and Vite setup. No API key is needed for the planner. The previous flight API and its regression tests remain in the repo; the new interface does not call it. A future live fare provider must be licensed, tested for the target routes, and explicitly separate live from indicative or unavailable data.

## Credits

SkyClub was originally developed by [Manav Mehta](https://github.com/ManavMehta-Official), with UI/UX by [Srihita Saroj](https://github.com/srihita0206). The historical flight-search releases remain in the repository history.

## Automatic comparison and optional road routing

The results compare all relevant modes in one view. The site works with no provider credentials; its built-in estimates are indicative, not fares, schedules, or booking availability. Estimates driven by known city or campus reference points are not exact address calculations. If a number is not supported, the page leaves it unavailable instead of substituting a guess. The assumptions and any route sources display with the results.

Optional deployment setup for precise-address geocoding and road directions: set the public build flag `VITE_SKYCLUB_ADDRESS_LOOKUP=1` and the **server-only** `GEOAPIFY_API_KEY` in Vercel, with an account quota appropriate for the expected traffic, then redeploy. When enabled and disclosed in the form, submission sends the two places to Geoapify. The UI shows the matched locations and attribution when provider road data is used. A timeout, ambiguous match, unavailable route or provider failure leaves the built-in comparison usable. There is no live train, bus or flight inventory feed.

## Place search

When the optional Geoapify provider is enabled, city, address and landmark searches use live suggestions, including outside the bundled list. A selected match keeps its full label and sends its map coordinates for road routing. Search terms are disclosed, not saved in the browser URL, and the endpoint does not log request bodies. Search is debounced and bounded. Geoapify Free credits are shared between suggestions and routing; if the service is unavailable or a place is not covered, the planner still accepts manually typed addresses, bundled locations, or pasted coordinates.

## Door-to-door budgets

Flight, bus and train comparison cards separate the ride to the departure hub, the main fare and the ride to the destination. For one traveller, a cab’s per-vehicle fare is counted once. A known subtotal is not a full budget. Airport or station estimates are based on the displayed hub, which may differ from a ticket's actual boarding point. Extra baggage, surge, tolls and booking fees are not silently treated as free.

With Preview Geoapify enabled, a request can check up to six deduplicated first/last-mile road transfers as well as the direct driving route. The resulting distance is used for a clearly labeled planning estimate, not a live cab quote; this can use multiple credits per trip. Partial or missing transfer data keeps other options usable. The app does not scrape flight, rail or bus listings and does not infer bookings or departures from the existence of a road transfer. Date-specific inventory needs approved providers by mode.

Before enabling date-specific ticket pricing, confirm commercial display rights and test the Indian routes in the provider account. Candidates: [FlightAPI](https://www.flightapi.io/documentation/flight-price-api/) for prepaid flight data, [12Go](https://agent.12go.com/) or [Busbud Distribution](https://www.busbud.com/en/distribution) for approved bus inventory, and an [IRCTC-authorized rail provider](https://contents.irctc.co.in/en/TIES_Policy.pdf) for rail. Affiliate linking is separate from fare data access. A fare may omit bags, charges, or transfers, and a clickout is not automatically attributed.

## Live prices

A departure date enables the quote query. See [Live price setup](docs/live-price-setup.md) for the provider-by-provider settings and the approved quote bridge contract. Search-only: no checkout, booking, payment, or automatic affiliate attribution.
