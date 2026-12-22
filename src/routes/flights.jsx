import { Alert, Container, Grid, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import {
  ResultBox, FlightDeal, MobileSearchContainer, MobileResultBox, MobileResultDeals,
  FlightSearchContainer, MobileFlightNotFound, Filler,
} from '../components';
import MobileTicket from '../components/Mobile/MobileTickets/mobileticket';
import { flightErrorMessage, requestFlights, validateSearch } from '../functions/flightSearch';
import './css/flights.css';

function Flights() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState(null);
  const [departure, setDeparture] = useState(null);
  const [arrival, setArrival] = useState(null);
  const [dates, setDates] = useState({ date_from: null, date_to: null });
  const submitting = useRef(false);

  useEffect(() => { document.title = 'Flights | SkyClub India'; }, []);

  const change = ({ target: { name, value } }) => setDates(previous => ({ ...previous, [name]: value }));
  const form = {
    buttonLoading: loading, change, departure, arrival, dates,
    depChange: (_event, value) => setDeparture(value),
    arrChange: (_event, value) => setArrival(value),
  };

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting.current) return;
    const format = value => value?.isValid() ? value.format('DD/MM/YYYY') : '';
    const query = {
      fly_from: departure?.code, fly_to: arrival?.code,
      date_from: format(dates.date_from), date_to: format(dates.date_to),
    };
    const issue = validateSearch(query);
    if (issue) {
      setError(issue);
      setResults(null);
      return;
    }
    submitting.current = true;
    setError('');
    setResults(null);
    setLoading(true);
    try {
      setResults(await requestFlights(query));
    } catch (problem) {
      setError(flightErrorMessage(problem));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <>
      <section style={{ padding: '1%' }}>
        <Container className="search-container" sx={{ display: { xs: 'none', md: 'block' } }}>
          <Container fixed className="search-wrapper" sx={{ mt: 0, pr: 2, pl: 2 }}>
            <form onSubmit={handleSubmit}><FlightSearchContainer {...form} /></form>
          </Container>
        </Container>
      </section>

      {results === null && (
        <section style={{ paddingInline: '5%' }}>
          <Container fixed sx={{ display: { xs: 'block', md: 'none' }, bgcolor: 'var(--gray2)', borderRadius: '0.4em', px: 2, py: 1, mt: 2 }}>
            <Typography variant="h6">Search Flights</Typography>
          </Container>
          <Container fixed sx={{ display: { xs: 'block', md: 'none' }, backgroundColor: 'var(--text)', p: '4%', borderRadius: '0.5em', mt: 1 }}>
            <form onSubmit={handleSubmit}><MobileSearchContainer {...form} /></form>
          </Container>
        </section>
      )}

      {error && <Container sx={{ mt: 2 }}><Alert severity="error" onClose={() => setError('')}>{error}</Alert></Container>}
      {results?.length === 0 && <MobileFlightNotFound onReset={() => setResults(null)} />}
      {results?.length > 0 && (
        <>
          <Container sx={{ pt: 2, pb: 2, px: 4, display: { xs: 'block', md: 'none' } }}>
            <MobileResultBox flight={results} loadStatus={() => setResults(null)} />
          </Container>
          <Container sx={{ mt: '7%', backgroundColor: '#f5f7fa', display: { xs: 'block', md: 'none' }, pb: 1 }}>
            <MobileResultDeals flight={results} />
            <div style={{ marginTop: '5%' }}>
              {results.map((flight, index) => <MobileTicket key={flight.id ?? index} flight={flight} index={index} />)}
            </div>
          </Container>
          <Container fixed>
            <Grid container sx={{ mt: 2, display: { xs: 'none', md: 'flex' } }}>
              <Grid item xs={8} sx={{ paddingInline: '5%', paddingBlock: '2%' }}>
                {results.map((flight, index) => <FlightDeal key={flight.id ?? index} flight={flight} index={index} />)}
              </Grid>
              <Grid item xs={4}><ResultBox flight={results} index={results} /></Grid>
            </Grid>
          </Container>
        </>
      )}
      {results === null && !loading && !error && <Container fixed><Filler /></Container>}
    </>
  );
}

export default Flights;
