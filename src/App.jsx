import { useEffect, useId, useRef, useState } from 'react';
import { examples, planTrip, suggestPlaces } from './planner.js';
import './App.css';
import './places.css';
import './door-cost.css';
import './live-quotes.css';

const icons = {
  arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
  external: <path d="M6 18 18 6M8 6h10v10" />,
  swap: <path d="M7 4v15m-4-4 4 4 4-4M17 20V5m-4 4 4-4 4 4" />,
  dot: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" /></>,
  pin: <><path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.3"/></>,
  road: <><path d="M9 4 5 20m10-16 4 16m-7-16v3m0 4v2m0 4v3"/></>,
  plane: <><path d="M22 3c-1-1-3 0-4 1l-4 4L4 6l-2 2 8 4-4 4-3-.5L2 17l4 2 1 3 2-1v-3l4-4 4 8 2-2-2-10 4-4c1-1 2-2 1-3Z"/></>,
  train: <><rect x="5" y="3" width="14" height="15" rx="4"/><path d="M5 11h14M12 3v8M8 18l-2 3m10-3 2 3"/><path d="M9 14h.01M15 14h.01" strokeWidth="2.8"/></>,
  bus: <><rect x="4" y="4" width="16" height="15" rx="3"/><path d="M4 12h16M7 19v2m10-2v2m-9-6h.01m8 0h.01"/></>,
  list: <path d="M8 5h12M8 12h12M8 19h12M4 5h.01M4 12h.01M4 19h.01" />,
  calc: <><rect x="5" y="3" width="14" height="18" rx="3"/><path d="M8 8h8m-8 5h.01m4 0h.01m4 0h.01m-8 4h.01m4 0h.01m4 0h.01"/></>,
  location: <path d="M20 4 10 21l-1-7-7-1L20 4Z" />,
  chevron: <path d="m7 10 5 5 5-5" />,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></>,
  shield: <><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z"/><path d="m9 12 2 2 4-4"/></>,
};

function Icon({ name, size = 22, ...props }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{icons[name] || icons.arrow}</svg>;
}

function Brand() {
  return <a href="#top" className="sc-brand" aria-label="SkyClub India home">
    <span className="sc-brand-mark"><Icon name="location" size={19}/></span>
    <span>SkyClub <small>India</small></span>
  </a>;
}

function JourneyArt() {
  const contour = 'M-37 116C24 155 54 106 119 107c62 0 67 83 123 97 55 14 83-64 154-48 44 10 53 55 132 66 45 5 100-69 146-58';
  const path = 'M110 304C152 292 141 254 181 230s63 28 99 4c35-23 30-63 63-78 22-10 57-6 89-34';
  return <div className="sc-art" aria-hidden="true">
    <svg className="sc-map" viewBox="0 0 530 428" preserveAspectRatio="xMidYMid slice">
      <defs>
        <pattern id="sc-check" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.1" fill="#758f82" opacity=".25"/></pattern>
        <linearGradient id="sc-map-paper" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#eaf2e8"/><stop offset="1" stopColor="#dbe9df"/></linearGradient>
        <filter id="sc-map-shadow" x="-60%" width="220%" y="-60%" height="220%"><feDropShadow dx="0" dy="7" stdDeviation="8" floodColor="#294739" floodOpacity=".15"/></filter>
      </defs>
      <rect width="530" height="428" fill="url(#sc-map-paper)"/>
      <path d="M-32 44C69 31 117 5 181 41c61 34 70 76 127 67 49-8 53-56 116-74 50-14 72 9 139-17v-30H-32Zm551 347c-113 1-84-72-149-73-58-1-53 75-128 69-45-4-47-33-94-33-58 0-39 48-150 65v23h540Z" fill="#c5dcd3" opacity=".78"/>
      <path d="M540 292c-31 18-60 11-84 29-19 15-18 37-47 50-18 8-35 3-48 24-7 11-9 26-15 37h190Z" fill="#cfe1e6"/>
      <path d="M540 311c-31 14-52 11-71 27-18 15-15 31-46 48-18 10-29 9-41 26" fill="none" stroke="#edf4f2" strokeWidth="2.5"/>
      <rect width="530" height="428" fill="url(#sc-check)"/>
      {[0, 28, 57, 84, 111, -85, -55, -28].map(d => <path key={d} d={contour} transform={'translate(0 '+d+')'} fill="none" stroke="#b8ccc0" strokeWidth="1.07" opacity=".75"/>)}
      <g fill="none" stroke="#fcfbf5" strokeWidth="3" opacity=".92">
        <path d="M-17 293c88 7 87-51 153-69 61-18 91 49 142 45s75-57 115-49c52 10 58 43 148 19"/>
        <path d="M38-14c17 95 58 114 66 176 5 50-48 64-64 108s46 101 27 171M270-10c-30 63-24 107 21 141s89 11 118 46c36 42 16 90 65 138 17 16 47 21 71 17M164 430c27-28 64-62 60-114-4-39-32-67-11-103s41-22 52-75"/>
      </g>
      <path d={path} fill="none" stroke="#fdfbf5" strokeWidth="11" strokeLinecap="round"/>
      <path d={path} fill="none" stroke="#c95036" strokeWidth="4" strokeLinecap="round" strokeDasharray="5 9"/>
      <g transform="translate(110 304)" filter="url(#sc-map-shadow)"><circle r="18" fill="#fdfcf5"/><circle r="9" fill="#263b33"/><circle r="3" fill="#fdfcf5"/></g>
      <g transform="translate(280 233)" filter="url(#sc-map-shadow)"><circle r="23" fill="#fdfcf5"/><path d="M-8 1 10-9 2 10 0 2Z" fill="#254639" stroke="#254639" strokeWidth="2" strokeLinejoin="round"/></g>
      <g transform="translate(432 112)" filter="url(#sc-map-shadow)"><path d="M0 22c-4-4-20-17-20-29a20 20 0 0 1 40 0c0 12-16 25-20 29Z" fill="#b6412a" stroke="#fff8ee" strokeWidth="3"/><circle cy="-7" r="7" fill="#fff8ee"/></g>
      <g transform="translate(465 52)" fill="none" stroke="#576f62" opacity=".7"><circle r="19"/><path d="M0-12v24m-12-12h24"/><path d="m0-10 2 10H-2Z" fill="#576f62"/><text x="-3" y="-24" fill="#576f62" stroke="none" fontSize="8" fontFamily="sans-serif" fontWeight="700">N</text></g>
    </svg>
    <span className="sc-art-label sc-art-start"><span/> Start here</span>
    <span className="sc-art-label sc-art-end"><span/> Your destination</span>
    <div className="sc-art-caption"><span><Icon name="road" size={19}/></span><div><strong>Every leg, in one place</strong><small>Door to door, not just airport to airport.</small></div></div>
  </div>;
}

const placeKey = place => [place.label, place.detail || '', place.lat ?? '', place.lon ?? ''].join('|');
const placeNameKey = label => label.trim().toLocaleLowerCase();
const providerPoint = place => place &&
  Number.isFinite(place.lat) && Math.abs(place.lat) <= 90 &&
  Number.isFinite(place.lon) && Math.abs(place.lon) <= 180;
const selectedPoint = (place, text) => providerPoint(place) && place.label === text ? place : null;
const pointQuery = place => place.lat + ',' + place.lon;
const PLACE_MIN_CHARS = 3;
const PLACE_DEBOUNCE_MS = 400;

function getRemotePlaces(payload) {
  return (Array.isArray(payload?.places) ? payload.places : [])
    .slice(0, 10)
    .filter(place => providerPoint(place) && typeof place.label === 'string')
    .map(({label, detail, lat, lon, countryCode, region}) => ({
      label:label.trim(), detail:typeof detail === 'string' ? detail.trim().slice(0, 150) : '', lat, lon,
      ...(typeof countryCode === 'string' ? {countryCode:countryCode.slice(0,2)} : {}),
      ...(typeof region === 'string' ? {region:region.slice(0,90)} : {}),
    }))
    .filter(place => place.label.length > 0 && place.label.length <= 180);
}

function mergePlaceSuggestions(local, remote) {
  const exactRemoteNames = new Set(remote.map(place => placeNameKey(place.label)));
  const unmatchedLocal = local.filter(place => !exactRemoteNames.has(placeNameKey(place.label)));
  return [...new Map([...unmatchedLocal.slice(0, 2), ...remote, ...unmatchedLocal.slice(2)]
    .map(place => [placeKey(place), place])).values()].slice(0, 7);
}

function PlaceField({ id, label, value, onChange, onSelect, selected, placeholder, icon, invalid }) {
  const [focused, setFocused] = useState(false);
  const [composing, setComposing] = useState(false);
  const [activeKey, setActiveKey] = useState(null);
  const [lookup, setLookup] = useState(null);
  const query = value.trim();
  const isSelection = selected?.label === query;
  const canSearch = focused && !composing && !isSelection;
  const searchRemote = providerEnabled && canSearch && query.length >= PLACE_MIN_CHARS && !/^[\d+.,\s-]+$/.test(query);

  useEffect(() => {
    if (!searchRemote) return;
    const controller = new AbortController();
    let timeout;
    setLookup({ query, phase:'loading', places:[] });
    const debounce = setTimeout(async () => {
      timeout = setTimeout(() => {
        setLookup({ query, phase:'error', places:[] });
        controller.abort();
      }, 4500);
      try {
        const response = await fetch('/api/route-details', {
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({action:'suggest',query}),
          signal:controller.signal,
        });
        if (!response.ok) throw new Error('Place search unavailable');
        const places = getRemotePlaces(await response.json());
        if (!controller.signal.aborted) setLookup({ query, phase:'done', places });
      } catch {
        if (!controller.signal.aborted) setLookup({ query, phase:'error', places:[] });
      } finally {
        clearTimeout(timeout);
      }
    }, PLACE_DEBOUNCE_MS);
    return () => {
      clearTimeout(debounce);
      clearTimeout(timeout);
      controller.abort();
    };
  }, [searchRemote, query]);

  const currentLookup = searchRemote && lookup?.query === query ? lookup : null;
  const loading = searchRemote && (!currentLookup || currentLookup.phase === 'loading');
  const local = canSearch && query.length >= 2
    ? suggestPlaces(query).filter(place => placeNameKey(place.label) !== placeNameKey(query))
    : [];
  const suggestions = mergePlaceSuggestions(local, currentLookup?.places || []);
  const active = suggestions.findIndex(place => placeKey(place) === activeKey);
  const listOpen = suggestions.length > 0;
  const status = loading ? 'Looking up places…'
    : currentLookup?.phase === 'error'
      ? 'Map suggestions unavailable. You can still enter a full address.'
      : currentLookup?.phase === 'done' && !suggestions.length
        ? 'No matching places. Try adding a city or postcode.'
        : '';
  const panelOpen = listOpen || Boolean(status);

  function close() {
    setFocused(false);
    setActiveKey(null);
    setLookup(null);
  }
  function choose(place) {
    onSelect(place);
    close();
  }
  function keyDown(event) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape' && panelOpen) {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!listOpen) {
        setFocused(true);
        return;
      }
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      const index = active < 0 ? (direction > 0 ? 0 : suggestions.length - 1)
        : (active + direction + suggestions.length) % suggestions.length;
      setActiveKey(placeKey(suggestions[index]));
      document.getElementById(id + '-option-' + index)?.scrollIntoView({block:'nearest'});
    }
    if (event.key === 'Enter' && listOpen && active >= 0) {
      event.preventDefault();
      choose(suggestions[active]);
    }
  }

  return <div className="sc-place" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) close(); }}>
    <span className={'sc-field-icon sc-field-' + icon}><Icon name={icon} size={20}/></span>
    <div className="sc-field-body">
      <label htmlFor={id}>{label}</label>
      <input id={id} name={id} role="combobox" aria-expanded={listOpen} aria-autocomplete="list"
        aria-controls={listOpen ? id + '-places' : undefined}
        aria-activedescendant={listOpen && active >= 0 ? id + '-option-' + active : undefined}
        aria-describedby={providerEnabled ? 'sc-place-search-disclosure' : undefined}
        aria-invalid={invalid || undefined} value={value}
        placeholder={placeholder} autoComplete="off" maxLength={180} spellCheck={false}
        onFocus={() => setFocused(true)}
        onCompositionStart={() => setComposing(true)} onCompositionEnd={() => setComposing(false)}
        onChange={event => { onChange(event.target.value); setActiveKey(null); setFocused(true); }}
        onKeyDown={keyDown}/>
    </div>
    <span className="sc-place-sr" role="status" aria-live="polite" aria-atomic="true">
      {status || (listOpen ? suggestions.length + ' place suggestions available.' : '')}
    </span>
    {panelOpen && <div className="sc-place-panel">
      {listOpen && <ul id={id + '-places'} role="listbox" aria-label={label + ' suggestions'} className="sc-places">
        {suggestions.map((place, index) => <li key={placeKey(place)} role="option" id={id + '-option-' + index} aria-selected={active === index}
          onMouseDown={event => event.preventDefault()} onClick={() => choose(place)} className={active === index ? 'is-active' : ''}>
          <Icon name="pin" size={17}/><span><strong>{place.label}</strong>{place.detail && <small>{place.detail}</small>}</span>
        </li>)}
      </ul>}
      {status && <p className="sc-place-status" aria-hidden="true">{status}</p>}
      {currentLookup?.places.length > 0 && <p className="sc-place-credit">Map results by <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer">Geoapify</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a></p>}
    </div>}
  </div>;
}

function modeIcon(label) {
  if (/flight|fly|air/i.test(label)) return 'plane';
  if (/rail|train/i.test(label)) return 'train';
  if (/bus|coach/i.test(label)) return 'bus';
  return 'road';
}

function LegLink({ leg }) {
  if (!/^https:\/\//i.test(leg.href || '')) return <span className="sc-no-link">Check separately</span>;
  return <a className="sc-leg-link" href={leg.href} target="_blank" rel="noopener noreferrer">
    {leg.action || 'Check this leg'} <Icon name="external" size={15}/>
  </a>;
}

const inrFormat = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const costFields = [['ticket', 'Ticket'], ['transfer', 'Transfers'], ['bags', 'Luggage']];

function CostCalculator() {
  const [costs, setCosts] = useState({ ticket: '', transfer: '', bags: '' });
  const values = Object.values(costs);
  const totalPaise = values.reduce((sum, value) => {
    const number = Number(value);
    return Number.isFinite(number) && number >= 0 ? sum + Math.round(number * 100) : sum;
  }, 0);
  return <details className="sc-calculator">
    <summary>
      <span className="sc-mode-icon"><Icon name="calc"/></span>
      <span className="sc-option-copy"><strong>Estimate the total cost</strong><small>Add your own prices, including the bits around the ticket.</small></span>
      <span className="sc-disclosure"><Icon name="chevron" size={20}/></span>
    </summary>
    <div className="sc-calc-inner">
      <div className="sc-calc-fields">
        {costFields.map(([id, label]) => <label key={id}>{label} (₹)
          <input type="number" inputMode="decimal" min="0" max="10000000" step="0.01" placeholder="0"
            value={costs[id]} onChange={event => {
              const value = event.target.value;
              if (value === '' || (Number(value) >= 0 && Number(value) <= 10000000)) {
                setCosts(previous => ({ ...previous, [id]: value }));
              }
            }}/>
        </label>)}
      </div>
      <p className="sc-calc-total"><span>Your estimated total</span><output aria-live="polite">{values.some(Boolean) ? inrFormat.format(totalPaise / 100) : '—'}</output></p>
    </div>
  </details>;
}

const providerEnabled = import.meta.env.VITE_SKYCLUB_ADDRESS_LOOKUP === '1';

const roundedINR = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const estimatedStatuses = {
  estimate: ['Planning estimate', 'estimate'],
  partial: ['Partial estimate', 'partial'],
  unavailable: ['Estimate unavailable', 'unavailable'],
};

function formatMinutes(minutes) {
  const total = Math.round(minutes);
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const mins = total % 60;
  return [days && days + 'd', hours && hours + 'h', mins && mins + 'm'].filter(Boolean).join(' ') || '0 min';
}

function formatRange(values, format) {
  if (!Array.isArray(values) || values.length !== 2) return null;
  const [low, high] = values;
  if (![low, high].every(Number.isFinite) || low < 0 || high < low) return null;
  return low === high ? format(low) : format(low) + ' – ' + format(high);
}


function costParts(estimate) {
  const breakdown = (Array.isArray(estimate?.costBreakdown) ? estimate.costBreakdown : [])
    .filter(leg => typeof leg?.label === 'string' && leg.label.trim())
    .map(leg => ({ ...leg, formatted:formatRange(leg.range, roundedINR.format) }));
  const missing = breakdown.filter(leg => !leg.formatted);
  const scoped = estimate?.costScope === 'door-to-door';
  const scopeCost = formatRange(estimate?.cost, roundedINR.format);
  return {
    breakdown,
    missing,
    total:scoped && !missing.length ? scopeCost : null,
    subtotal:formatRange(estimate?.knownCost, roundedINR.format) || (!scoped ? scopeCost : null),
    legacySubtotalLabel:estimate?.costScope === 'fuel-only' ? 'Fuel only'
      : estimate?.costScope === 'ticket-reference' ? 'Ticket only'
      : estimate?.costScope === 'regional-reference' ? 'Regional reference only'
      : 'Known subtotal',
  };
}

function CostBreakdown({ costs }) {
  if (!costs.breakdown.length && !costs.subtotal) return null;
  return <div className="sc-cost-breakdown">
    {costs.breakdown.length > 0 && <>
      <p className="sc-cost-breakdown-title">Cost breakdown</p>
      <dl className="sc-cost-parts">
        {costs.breakdown.map((leg, index) => <div className="sc-cost-part" key={leg.label + '|' + index}>
          <dt>
            <span className="sc-cost-part-label">{leg.label}</span>
            {leg.basis && <span className="sc-cost-basis">{leg.basis}</span>}
          </dt>
          <dd>
            <span className={leg.formatted ? 'sc-cost-value' : 'sc-cost-missing'}>{leg.formatted || 'Not estimated'}</span>
            {leg.formatted && (leg.unit === 'person' || leg.unit === 'vehicle') && <span className="sc-cost-unit">per {leg.unit}</span>}
          </dd>
        </div>)}
      </dl>
    </>}
    {!costs.total && costs.subtotal && <p className="sc-known-cost">
      <span>{costs.legacySubtotalLabel}</span><strong>{costs.subtotal}</strong>
    </p>}
    {!costs.total && costs.missing.length > 0 &&
      <p className="sc-incomplete-cost">Still missing for a total: {costs.missing.map(leg => leg.label).join(', ')}.</p>}
    {!costs.total && costs.subtotal && costs.missing.length === 0 &&
      <p className="sc-incomplete-cost">This is only part of the trip, not a door-to-door total.</p>}
  </div>;
}

function ComparisonCard({ option }) {
  const time = formatRange(option.estimate?.time, formatMinutes);
  const costs = costParts(option.estimate);
  const status = time && costs.total ? (option.estimate?.status || 'estimate') : time || costs.total || costs.subtotal ? 'partial' : 'unavailable';
  const [statusLabel, statusClass] = estimatedStatuses[status] || estimatedStatuses.unavailable;
  const scope = option.estimate?.timeScope;
  const timeLabel = scope === 'door-to-door' ? 'Estimated door-to-door time'
    : scope === 'in-air-model' ? 'Estimated time in the air'
    : scope === 'main-leg' ? 'Estimated main-leg time'
    : scope === 'regional-reference' ? 'Regional reference time'
    : 'Estimated travel time';
  const headingId = useId();
  return <article className="sc-comparison" aria-labelledby={headingId}>
    <div className="sc-comparison-main">
      <header className="sc-comparison-head">
        <span className={'sc-mode-icon sc-transport-' + modeIcon(option.label)}><Icon name={modeIcon(option.label)}/></span>
        <h3 id={headingId}>{option.label}</h3>
        <span className={'sc-estimate-status sc-status-' + statusClass}>{statusLabel}</span>
      </header>
      <dl className="sc-comparison-metrics">
        <div>
          <dt>{timeLabel}</dt>
          <dd className={time ? '' : 'sc-metric-empty'}>{time || 'Not available'}</dd>
        </div>
        <div>
          <dt>Total for 1 traveller</dt>
          <dd className={costs.total ? '' : 'sc-metric-empty'}>{costs.total || (costs.subtotal || costs.missing.length ? 'Not fully priced' : 'Not available')}</dd>
        </div>
      </dl>
      <CostBreakdown costs={costs}/>
      {option.estimate?.costAlternative && <p className="sc-estimate-note">{option.estimate.costAlternative.label}: <strong>{formatRange(option.estimate.costAlternative.range,roundedINR.format)}</strong> per vehicle, excluding tolls and parking.</p>}
      {costs.total && option.estimate?.costNote && <p className="sc-estimate-note">{option.estimate.costNote}</p>}
      {option.caption && <p className="sc-comparison-caption">{option.caption}</p>}
      <p className="sc-estimate-note">{option.estimate?.note || (!time && !costs.total && !costs.subtotal ? 'SkyClub doesn’t have time or cost estimates for this option yet.' : 'For planning only. Prices and travel times can vary.')}</p>
    </div>
    {option.legs?.length > 0 && <details className="sc-verify">
      <summary>Trip legs and verification links <span className="sc-disclosure"><Icon name="chevron" size={17}/></span></summary>
      <ol className="sc-leg-list">
        {option.legs.map((leg, legIndex) => <li key={leg.label + '-' + legIndex}>
          <span className="sc-leg-index">{legIndex + 1}</span>
          <div><strong>{leg.label}</strong><p>{[leg.from, leg.to].filter(Boolean).join(' → ')}</p>{leg.detail && <small className="sc-leg-detail">{leg.detail}</small>}</div>
          <LegLink leg={leg}/>
        </li>)}
      </ol>
    </details>}
  </article>;
}


const liveModes = [['flight','Flight','plane'],['train','Train','train'],['bus','Bus','bus'],['road','Cab / road','road']];
const liveTimeFormat = new Intl.DateTimeFormat('en-IN', {timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
const departureFormat = new Intl.DateTimeFormat('en-IN', {timeZone:'UTC',weekday:'short',day:'numeric',month:'short',year:'numeric'});

function localDateInput(now = new Date()) {
  const pad = value => String(value).padStart(2, '0');
  return now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
}
function validDeparture(value, earliest) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < earliest) return false;
  const time = new Date(value + 'T00:00:00Z');
  return Number.isFinite(time.valueOf()) && time.toISOString().slice(0,10) === value;
}
const isMoney = amount => Number.isSafeInteger(amount) && amount >= 0;

function activeLiveQuote(quote, now) {
  if (quote?.kind !== 'live' || quote.currency !== 'INR' || !isMoney(quote.amountMinor)) return null;
  const expires = quote.expiresAt && Date.parse(quote.expiresAt);
  return expires && expires <= now ? null : quote;
}
function safeBookingLink(link) {
  if (typeof link !== 'string' || !link.startsWith('https://')) return null;
  try {
    const url = new URL(link);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
function providerDisconnected(state) {
  return typeof state === 'string' && /not[_ -]?(?:connected|configured)|disabled|unconfigured|missing|unconnected/i.test(state);
}

function LiveQuoteCard({ mode, result, state, now }) {
  const [id,label,icon] = mode;
  const segments = Array.isArray(result?.segments) ? result.segments : [];
  const rows = segments.map(segment => ({...segment, live:activeLiveQuote(segment.quote, now)}));
  const hasExpiredOrInvalid = rows.some(row => row.quote && !row.live);
  const includesIncomplete = rows.some(row => row.live?.complete === false);
  const hasQuote = rows.some(row => row.live);
  const total = result?.kind === 'live' && isMoney(result.totalMinor) && hasQuote && !hasExpiredOrInvalid && !includesIncomplete ? result.totalMinor : null;
  return <article className="sc-live-card">
    <header><span className={'sc-mode-icon sc-transport-' + icon}><Icon name={icon} size={18}/></span><h4>{label}</h4></header>
    {total !== null ? <p className="sc-live-total"><span>Live total</span><strong>{inrFormat.format(total / 100)}</strong></p>
      : <p className="sc-live-incomplete">{providerDisconnected(state) && !hasQuote ? 'Live prices not connected' : hasQuote ? 'Partial quote · no live total' : hasExpiredOrInvalid ? 'Quote expired or unavailable' : 'No live price returned'}</p>}
    {rows.length > 0 && <ul className="sc-live-rows">
      {rows.map((row,index) => {
        const bookingLink = safeBookingLink(row.live?.bookingUrl);
        return <li key={row.key || index}>
          <div><strong>{row.label || (id === 'road' ? 'Cab ride' : 'Journey')}</strong>
            {row.live?.provider && <small>{row.live.provider}{Number.isFinite(row.live.durationMinutes) && row.live.durationMinutes > 0 ? ' · ' + formatMinutes(row.live.durationMinutes) : ''}</small>}{row.live?.complete === false && <small>{row.live.note || 'Provider price only. Other charges may apply.'}</small>}
          </div>
          <div className="sc-live-price">{row.live ? <strong>{inrFormat.format(row.live.amountMinor / 100)}</strong> : <span>No quote</span>}
            {bookingLink && <a href={bookingLink} target="_blank" rel="noopener noreferrer">Open offer <Icon name="external" size={12}/></a>}
          </div>
        </li>;
      })}
    </ul>}
  </article>;
}

function LiveQuoteSection({ live, onAddDate }) {
  const [now, setNow] = useState(Date.now);
  const modeData = live?.data?.modes;
  useEffect(() => {
    if (!modeData) return;
    setNow(Date.now());
    const refresh = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(refresh);
  }, [modeData]);
  if (!live?.date) return <div className="sc-live-empty">
    <div><strong>Planning estimates only</strong><p>Add a departure date to check for live prices.</p></div>
    <button type="button" className="sc-quiet-button" onClick={onAddDate}>Add date</button>
  </div>;
  const latestPriceAt = Math.max(0, ...liveModes.flatMap(([key]) =>
    (Array.isArray(modeData?.[key]?.segments) ? modeData[key].segments : [])
      .map(segment => Date.parse(activeLiveQuote(segment.quote, now)?.fetchedAt) || 0)));
  const disconnected = liveModes.every(([key]) => providerDisconnected(live?.data?.providerStates?.[key === 'road' ? 'cab' : key]));
  return <section className="sc-live-section" aria-labelledby="sc-live-title" aria-busy={live.phase === 'loading'}>
    <div className="sc-live-heading">
      <div><h3 id="sc-live-title">Live prices <span>· {departureFormat.format(new Date(live.date + 'T00:00:00Z'))}</span></h3>
      <p>{latestPriceAt ? 'Latest quote: ' + liveTimeFormat.format(latestPriceAt) + ' IST. Prices may change before checkout.' : 'One-way departure. Prices are for the selected date.'}</p></div>
    </div>
    {live.phase === 'loading' && <p className="sc-live-message" role="status">Checking available live fares…</p>}
    {live.phase === 'error' && <p className="sc-live-message" role="status">Live prices couldn’t be checked right now. Planning estimates are below.</p>}
    {live.phase === 'ready' && <>
      {disconnected && <p className="sc-live-message">Live prices not connected. Planning estimates below aren’t real-time prices.</p>}
      {!disconnected && <div className="sc-live-grid">
        {liveModes.map(mode => <LiveQuoteCard key={mode[0]} mode={mode} result={modeData?.[mode[0]]} state={live.data?.providerStates?.[mode[0] === 'road' ? 'cab' : mode[0]]} now={now}/>)}
      </div>}
    </>}
  </section>;
}

function TripResults({ trip, headingRef, onEdit, refining, live, onAddDate }) {
  const hasFigures = trip.options.some(option => {
    const costs = costParts(option.estimate);
    return option.estimate?.time || costs.total || costs.subtotal || costs.breakdown.some(leg => leg.formatted);
  });
  const cards = <div className="sc-comparison-grid sc-door-cost-grid">
    {trip.options.map(option => <ComparisonCard key={option.id} option={option}/>)}
  </div>;
  return <section className="sc-results sc-shell" aria-labelledby="sc-results-title" id="trip-plan">
    <div className="sc-result-heading">
      <div>
        <p className="sc-kicker">TRIP COMPARISON</p>
        <h2 id="sc-results-title" tabIndex="-1" ref={headingRef}>Compare your ways to travel</h2>
        <p className="sc-result-description">{trip.origin} → {trip.destination}</p>
      </div>
      <button type="button" className="sc-quiet-button" onClick={onEdit}>Edit trip</button>
    </div>
    <LiveQuoteSection live={live} onAddDate={onAddDate}/>
    <h3 className="sc-estimates-title">Planning estimates</h3>
    <div className="sc-comparison-intro"><Icon name="info" size={18}/><span>See the first ride, main journey and last ride where priced. Totals are for one traveller and aren’t live quotes. Some times cover only one leg.</span></div>
    {refining && <p className="sc-trip-context" role="status">Checking road and transfer distances for your exact locations…</p>}
    {trip.straightLineKm !== null && trip.straightLineKm !== undefined && <p className="sc-trip-context">About {trip.straightLineKm.toLocaleString('en-IN')} km in a straight line. The actual route can be longer.</p>}
    {!hasFigures && !refining && <div className="sc-no-estimates">
      <h3>No figures for this route yet</h3>
      <p>Try adding the city to each address. SkyClub can compare journeys where it has route data, but doesn’t guess times or prices.</p>
      <button type="button" className="sc-quiet-button" onClick={onEdit}>Edit places</button>
    </div>}
    {hasFigures ? cards : !refining && <details className="sc-sources sc-unsupported">
      <summary>Options without estimates ({trip.options.length})</summary>
      {cards}
    </details>}
    {trip.note && <p className="sc-trip-context"><Icon name="info" size={17}/><span>{trip.note}</span></p>}
    {trip.matchedPlaces && <p className="sc-trip-context">Matched places: {trip.matchedPlaces.join(' → ')}</p>}
    {(trip.roadProvider || trip.transferProvider || trip.matchedPlaces) && <p className="sc-trust">Address and road data: <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer">Geoapify</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a></p>}
    <CostCalculator/>
    {trip.sources?.length > 0 && <details className="sc-sources"><summary>Where these route details come from</summary>
      <ul>{trip.sources.map(source => <li key={source.href}><a href={source.href} target="_blank" rel="noopener noreferrer">{source.label}</a> <span> · Checked {source.checked}</span></li>)}</ul>
    </details>}
    <p className="sc-trust"><Icon name="shield" size={17}/> Check current schedules, fares and connection time with the provider before booking.</p>
  </section>;
}

const steps = [
  ['pin', 'Pin both ends', 'Enter a street address, landmark, station or latitude and longitude. Use the exact place when you know it.'],
  ['list', 'Compare your options', 'See available time and cost estimates together, plus what’s included on each route.'],
  ['external', 'Verify when you’re ready', 'Open a route link to check live details or book directly with a provider.'],
];

export default function App() {
  const uid = useId().replace(/:/g, '');
  const originId = 'sc-origin-' + uid;
  const destinationId = 'sc-destination-' + uid;
  const dateId = 'sc-departure-' + uid;
  const earliest = localDateInput();
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [departureDate, setDepartureDate] = useState('');
  const [live, setLive] = useState(null);
  const liveRequestRef = useRef(null);
  const [pins, setPins] = useState({ origin:null, destination:null });
  const [error, setError] = useState(null);
  const [trip, setTrip] = useState(null);
  const headingRef = useRef(null);
  const requestRef = useRef(null);
  const [refining, setRefining] = useState(false);
  useEffect(() => () => { requestRef.current?.abort(); liveRequestRef.current?.abort(); }, []);
  useEffect(() => {
    if (trip) headingRef.current?.focus();
  }, [trip?.origin, trip?.destination]);

  function focusPlace(id) {
    document.getElementById(id)?.focus();
  }

  function clearLiveRequest() {
    const current = liveRequestRef.current;
    liveRequestRef.current = null;
    current?.abort();
    setLive(null);
  }

  function fetchLive(next, a, b, date, originPin, destinationPin) {
    const controller = new AbortController();
    liveRequestRef.current = controller;
    setLive({phase:'loading', date});
    const timer = setTimeout(() => controller.abort(), 11000);
    fetch('/api/live-quotes', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({
        origin:originPin ? a : next.locations.origin,
        destination:destinationPin ? b : next.locations.destination,
        date,
        ...(originPin ? {originPoint:{lat:originPin.lat, lon:originPin.lon}} : {}),
        ...(destinationPin ? {destinationPoint:{lat:destinationPin.lat, lon:destinationPin.lon}} : {}),
      }),
      signal:controller.signal,
    }).then(async response => {
      if (!response.ok) throw new Error('Live prices unavailable');
      const data = await response.json();
      if (!data || typeof data !== 'object' || !data.modes || typeof data.modes !== 'object') throw new Error('Quote unavailable');
      if (liveRequestRef.current === controller && !controller.signal.aborted) setLive({phase:'ready',date,data});
    }).catch(() => {
      if (liveRequestRef.current === controller) setLive({phase:'error',date});
    }).finally(() => {
      clearTimeout(timer);
      if (liveRequestRef.current === controller) liveRequestRef.current = null;
    });
  }

  function buildTrip(from, to, selected = pins, date = departureDate) {
    const a = from.trim();
    const b = to.trim();
    if (!a || !b) {
      setError({ field: !a ? 'origin' : 'destination', text: !a ? 'Add a starting point to plan your trip.' : 'Add a destination to plan your trip.' });
      focusPlace(!a ? originId : destinationId);
      return;
    }
    if (a.toLowerCase() === b.toLowerCase()) {
      setError({ field: 'destination', text: 'Choose a destination different from your starting point.' });
      focusPlace(destinationId);
      return;
    }
    if (date && !validDeparture(date, localDateInput())) {
      setError({ field:'date', text:'Choose a departure date that is today or later.' });
      focusPlace(dateId);
      return;
    }
    const originPin = selectedPoint(selected.origin, a);
    const destinationPin = selectedPoint(selected.destination, b);
    requestRef.current?.abort();
    clearLiveRequest();
    setRefining(false);
    try {
      const next = planTrip(a, b);
      if (!next?.options?.length) throw new Error('No plan');
      setTrip(next);
      setError(null);
      if (date) fetchLive(next, a, b, date, originPin, destinationPin);
      if (providerEnabled) {
        const controller = new AbortController();
        requestRef.current = controller;
        setRefining(true);
        fetch('/api/route-details', {
          method: 'POST',
          headers: {'Content-Type':'application/json'},
          body: JSON.stringify({
            origin:originPin ? pointQuery(originPin) : next.locations.origin,
            destination:destinationPin ? pointQuery(destinationPin) : next.locations.destination,
            transfers:next.transferRequests?.length ? next.transferRequests : undefined,
          }),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(6500)]),
        }).then(response => response.ok ? response.json() : null)
          .then(result => {
            if (!result || controller.signal.aborted || !result.road && !result.transfers?.length && (!result.origin || !result.destination)) return;
            setTrip(previous => {
              if (previous !== next) return previous;
              const mapped = {
                ...result,
                origin:originPin || result.origin,
                destination:destinationPin || result.destination,
              };
              try { return planTrip(a,b,mapped); } catch { return previous; }
            });
          }).catch(() => {}).finally(() => {
            if (requestRef.current === controller) setRefining(false);
          });
      }
    } catch (error) {
      const safeMessage = ['Use a valid latitude and longitude.', 'Choose a destination different from where you’re starting.'].includes(error?.message);
      setError({ field: null, text: safeMessage ? error.message : 'SkyClub couldn’t prepare this trip. Try a more specific place name or address.' });
    }
  }

  function onExample(example) {
    setOrigin(example.origin);
    setDestination(example.destination);
    setPins({ origin:null, destination:null });
    buildTrip(example.origin, example.destination, {});
  }

  return <div id="top" className="sc-site">
    <a href="#plan" className="sc-skip">Skip to trip planner</a>
    <header className="sc-header">
      <div className="sc-shell sc-header-inner">
        <Brand/>
        <nav aria-label="Main navigation">
          <a className="sc-how-link" href="#how-it-works">How it works</a>
          <a className="sc-header-cta" href="#plan">Plan a trip <Icon name="arrow" size={16}/></a>
        </nav>
      </div>
    </header>
    <main>
      <section className="sc-hero sc-shell" aria-labelledby="sc-home-title">
        <div className="sc-intro">
          <p className="sc-kicker"><span></span> DOOR-TO-DOOR TRIP PLANNER</p>
          <h1 id="sc-home-title">Plan your trip.<br/> <em>Every step of it.</em></h1>
          <p className="sc-hero-copy">From your front door to the final stop. Compare the time and cost of travelling by flight, train, bus or road where estimates are available.</p>
          <form id="plan" className="sc-plan-form" onSubmit={event => { event.preventDefault(); buildTrip(origin, destination); }} noValidate>
            <div className="sc-fields">
              <PlaceField id={originId} label="Starting from" value={origin} placeholder="City, building or address" icon="dot"
                invalid={error?.field === 'origin'} selected={pins.origin} onChange={value => { setOrigin(value); setPins(previous => ({...previous, origin:null})); setError(null); clearLiveRequest(); }}
                onSelect={place => { setOrigin(place.label); setPins(previous => ({...previous, origin:place})); setError(null); clearLiveRequest(); }}/>
              <PlaceField id={destinationId} label="Going to" value={destination} placeholder="City, building or address" icon="pin"
                invalid={error?.field === 'destination'} selected={pins.destination} onChange={value => { setDestination(value); setPins(previous => ({...previous, destination:null})); setError(null); clearLiveRequest(); }}
                onSelect={place => { setDestination(place.label); setPins(previous => ({...previous, destination:place})); setError(null); clearLiveRequest(); }}/>
              <button type="button" className="sc-swap" aria-label="Swap starting point and destination" title="Swap places"
                onClick={() => { setOrigin(destination); setDestination(origin); setPins(previous => ({origin:previous.destination, destination:previous.origin})); setError(null); clearLiveRequest(); }}><Icon name="swap" size={18}/></button>
            </div>
            <div className="sc-departure">
              <label htmlFor={dateId}>Departure date <span>(optional)</span></label>
              <input id={dateId} name="departureDate" type="date" min={earliest} value={departureDate}
                aria-invalid={error?.field === 'date' || undefined} aria-describedby={dateId + '-help'}
                onChange={event => { setDepartureDate(event.target.value); setError(null); clearLiveRequest(); }}/>
              <small id={dateId + '-help'}>Add a date to check live prices, or leave it blank for estimates. Checking live prices sends trip details to connected providers; the bus provider may also receive your IP address.</small>
            </div>
            {error && <p className="sc-error" role="alert">{error.text}</p>}
            <button className="sc-submit" type="submit">Plan my trip <Icon name="arrow" size={21}/></button>
            {providerEnabled && <p className="sc-provider-note" id="sc-place-search-disclosure">SkyClub sends what you type to <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer">Geoapify</a> for place suggestions and uses your trip locations to estimate road travel.</p>}
          </form>
          {examples.length > 0 && <div className="sc-examples">
            <span>Try an example</span>
            <div className="sc-example-list">
              {examples.map(example => <button type="button" key={example.origin + ' → ' + example.destination}
                onClick={() => onExample(example)}>{example.shortLabel || example.origin + ' → ' + example.destination} <Icon name="external" size={13}/></button>)}
            </div>
          </div>}
        </div>
        <JourneyArt/>
      </section>
      {trip && <TripResults key={trip.origin + '|' + trip.destination} trip={trip} headingRef={headingRef} refining={refining} live={live} onAddDate={() => focusPlace(dateId)} onEdit={() => focusPlace(originId)}/>}
      <section className="sc-how" id="how-it-works" aria-labelledby="sc-how-title">
        <div className="sc-shell">
          <p className="sc-kicker">HOW SKYCLUB WORKS</p>
          <h2 id="sc-how-title">See more than the main ride.</h2>
          <div className="sc-how-grid">
            {steps.map(([icon, title, body], index) => <article key={title} className="sc-step">
              <div className="sc-step-top"><span><Icon name={icon}/></span><small>0{index + 1}</small></div>
              <h3>{title}</h3><p>{body}</p>
            </article>)}
          </div>
        </div>
      </section>
    </main>
    <footer className="sc-footer">
      <div className="sc-shell sc-footer-inner">
        <Brand/>
        <p>SkyClub India helps you plan. Travel providers handle bookings, payments and support.</p>
        <a href="#plan">Plan another trip <Icon name="arrow" size={16}/></a>
      </div>
    </footer>
  </div>;
}
