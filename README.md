# <img src="https://github.com/ManavMehta-Official/SkyClub/blob/main/logo.svg" width="25" title="logo">SkyClub India
> A website for searching cheap flight deals accross the world. <br />

[<kbd> <br> SkyClub India Website <br> </kbd>](https://skyclub-india.vercel.app/)

### 🧑‍💻 Contributors

[<kbd> <br> Manav Mehta (Developer)<br> </kbd>](https://github.com/ManavMehta-Official)
&nbsp;
[<kbd> <br> Srihita Saroj (UI/UX)<br> </kbd>](https://github.com/srihita0206)


## <code>1.</code>&nbsp; Latest Update Features
<ul>
  <li>Added International Routes.</li>
  <li>New UI & UX.</li>
  <li>Better Mobile & Tablet Experience.</li>
  <li>Supports Direct & Layover Flights.</li>
  <li>Recommended & Flight Quality Labels.</li>
  <li>Fixed Calendar Showing Past Dates.</li>
</ul>

## <code>2.</code>&nbsp; Upcoming Update Features
<ul>
  <li>Flight Price Tracking.</li>
  <li>Cheapest Deal Notifier.</li>
  <li>Display upto 2000 Flight Deals.</li>
</ul>

## <code>3.</code>&nbsp; Project Information
<ul>
  <li>Date of Release: <code>11/11/2023</code></li>
  <li>Latest Version Release: <code>20/12/2023</code></li>
  <li>Version: <code>1.1.0 (Stable Release)</code></li>
</ul>




## Running SkyClub

Run `npm ci`, `npm test`, and `npm run build`. Use `npm run dev` for the interface or `vercel dev` to exercise the Vercel API locally.

Configure `FLIGHTS_API_URL` (an HTTPS Tequila-compatible search endpoint) and `FLIGHTS_API_KEY` in the Vercel project’s server environment for live fares. These variables are not sent to the browser. Existing deployments can temporarily use their previous environment variable names, but should migrate to the unprefixed names and rotate any key previously included in a client build. Without a working provider, the search shows an unavailable message rather than mock fares.
