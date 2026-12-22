/* eslint-disable react/prop-types */
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';

export default function DateField({ name, changeType, label, value }) {
  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <DatePicker disablePast format="DD/MM/YYYY" label={label}
        value={value ?? null}
        onChange={date => changeType({ target: { value: date, name } })}
        slotProps={{ textField: { fullWidth: true } }}
      />
    </LocalizationProvider>
  );
}
