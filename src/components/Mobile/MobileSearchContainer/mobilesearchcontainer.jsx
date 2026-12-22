/* eslint-disable react/prop-types */
import { Button, CircularProgress, Grid } from '@mui/material';
import AutoComplete from '../../SearchFields/AutoComplete/autocomplete';
import DateField from '../../SearchFields/DateField/datefield';

export default function MobileSearchContainer({ departure, arrival, depChange, arrChange, change, dates, buttonLoading }) {
  return (
    <>
      <AutoComplete type="Departure" value={departure} changeType={depChange} />
      <br />
      <AutoComplete type="Arrival" value={arrival} changeType={arrChange} />
      <br />
      <Grid container spacing={2}>
        <Grid item xs={6}><DateField label="Search From" value={dates.date_from} changeType={change} name="date_from" /></Grid>
        <Grid item xs={6}><DateField label="Search To" value={dates.date_to} changeType={change} name="date_to" /></Grid>
      </Grid>
      <br />
      <Button type="submit" className="indigo-btn" size="large" disabled={buttonLoading} fullWidth
        startIcon={buttonLoading ? <CircularProgress size={16} color="inherit" /> : null}>
        {buttonLoading ? 'Searching…' : 'Search Flights'}
      </Button>
    </>
  );
}
