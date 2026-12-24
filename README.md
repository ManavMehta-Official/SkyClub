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
