import { createTheme } from '@mui/material/styles';

/** The board's palette (see tools/tiles/draw_tiles.py), shared across the app. */
export const FESTIVE = {
  red: '#a82026',
  green: '#1c623c',
  gold: '#d4af5a',
  cream: '#faf5e8',
  page: '#fdfaf3',
} as const;

const headings = {
  fontFamily: '"Montserrat", "Roboto", system-ui, sans-serif',
  fontWeight: 800,
};

const theme = createTheme({
  palette: {
    primary: { main: FESTIVE.green },
    secondary: { main: FESTIVE.red },
    warning: { main: '#b8860b' },
    background: { default: FESTIVE.page },
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: '"Roboto", system-ui, sans-serif',
    h1: headings,
    h2: headings,
    h3: headings,
    h4: headings,
    h5: headings,
    h6: { ...headings, fontWeight: 700 },
    button: {
      fontFamily: headings.fontFamily,
      fontWeight: 700,
      letterSpacing: 0.5,
    },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 10 } },
    },
    MuiChip: { styleOverrides: { root: { fontWeight: 600 } } },
    MuiLinearProgress: {
      styleOverrides: {
        root: { height: 10, borderRadius: 5 },
        bar: { borderRadius: 5 },
      },
    },
    MuiAlert: { styleOverrides: { root: { borderRadius: 10 } } },
  },
});

export default theme;
