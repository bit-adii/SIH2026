import { createTheme } from '@mui/material/styles';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary:    { main: '#FF6F00', dark: '#E65100', contrastText: '#fff' },
    secondary:  { main: '#1A2332', contrastText: '#fff' },
    background: { default: '#F7F8FA', paper: '#FFFFFF' },
    text:       { primary: '#1A2332', secondary: '#5C6879' },
    success:    { main: '#2E7D32' },
    warning:    { main: '#F57F17' },
    error:      { main: '#C62828' },
    info:       { main: '#1565C0' },
    divider:    '#DDE2EB',
  },
  typography: {
    fontFamily: '"Roboto", "Helvetica Neue", Arial, sans-serif',
    h4: { fontWeight: 600, letterSpacing: '-0.5px' },
    h5: { fontWeight: 600 },
    h6: { fontWeight: 600 },
    subtitle2: { fontWeight: 600, letterSpacing: '0.02em' },
    body2:  { fontSize: '0.8125rem' },
    caption: { fontSize: '0.72rem', color: '#5C6879' },
  },
  shape: { borderRadius: 8 },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { textTransform: 'none', fontWeight: 600, borderRadius: 6 },
      },
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: { border: '1px solid #DDE2EB', borderRadius: 8 },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: { root: { border: '1px solid #DDE2EB' } },
    },
    MuiTableHead: {
      styleOverrides: {
        root: { '& th': { backgroundColor: '#F0F4F8', fontWeight: 700, fontSize: '0.75rem', letterSpacing: '0.06em', textTransform: 'uppercase', color: '#5C6879' } },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: { '&:last-child td': { border: 0 } },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 600, fontSize: '0.72rem' },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: { borderRight: '1px solid #DDE2EB', backgroundColor: '#FFFFFF' },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: { backgroundColor: '#1A2332' },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: { textTransform: 'none', fontWeight: 600, fontSize: '0.8125rem' },
      },
    },
  },
});

export default theme;
