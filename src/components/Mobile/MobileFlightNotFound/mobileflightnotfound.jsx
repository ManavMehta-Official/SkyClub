/* eslint-disable react/prop-types */
import { Button, Container, Typography } from '@mui/material';

export default function MobileFlightNotFound({ onReset }) {
  return (
    <Container maxWidth="sm" sx={{ textAlign: 'center', py: 6 }} role="status">
      <Typography variant="h5" sx={{ fontWeight: 700 }}>No flights found</Typography>
      <Typography sx={{ mt: 2, mb: 3 }}>Try a different route or date range.</Typography>
      <Button className="indigo-btn" sx={{ px: 5, display: { xs: 'inline-flex', md: 'none' } }} onClick={onReset}>Edit Search</Button>
    </Container>
  );
}
