import type { PaletteMode } from '@mui/material';
import { alpha, createTheme, type Theme } from '@mui/material/styles';

/**
 * HCLTech brand palette. Every colour below is taken from the HCLTech presentation template theme
 * (HCL blue 0F5FDC, violet 8C69F0, deep violet 411482, purple 5F1EBE, light blue 3C91FF / 8CC8FA, lilac B9C8FF, mist DCE6F0)
 * or is a plain tint/shade of one of them. Only the traffic-light status colours (green, amber, red) sit outside the brand
 * family, because status must stay recognisable.
 */
export const brand = {
  // template theme colours
  blue: '#0F5FDC', // accent3 / hyperlink
  blueLight: '#3C91FF', // accent4
  sky: '#8CC8FA', // accent5
  lilac: '#B9C8FF', // accent2
  mist: '#DCE6F0', // accent6
  violet: '#8C69F0', // accent1
  purple: '#5F1EBE', // dark 2
  violetDeep: '#411482', // light 2
  // derived tints and shades
  blueDark: '#0A44A0',
  indigo: '#3A3AD6',
  orchid: '#B28CF5',
  ink: '#17122E', // text on light
  navy: '#17122E', // kept as an alias of ink for older pages
  navyDeep: '#0F0A26',
  night: '#1B0F4A', // deepest brand surface
  slate: '#6B6890', // neutral greys carry a hint of violet
  // status colours (traffic lights)
  green: '#12A06B',
  amber: '#F2B01E',
  orange: '#E8820C',
  red: '#D92D4A',
  // legacy names mapped onto the palette so older pages follow the theme
  teal: '#3C91FF',
};

/** HCLTech signature gradients: HCL blue into violet, as on the template covers. */
export const gradient = {
  signature: `linear-gradient(135deg, ${brand.blue} 0%, ${brand.purple} 100%)`,
  hero: `linear-gradient(120deg, ${brand.night} 0%, ${brand.violetDeep} 48%, ${brand.blue} 135%)`,
  side: `linear-gradient(176deg, ${brand.night} 0%, ${brand.violetDeep} 46%, #1D3FBC 112%)`,
  soft: `linear-gradient(135deg, ${brand.lilac} 0%, ${brand.mist} 100%)`,
  softer: `linear-gradient(135deg, rgba(185,200,255,.38) 0%, rgba(220,230,240,.5) 100%)`,
  text: `linear-gradient(90deg, ${brand.purple} 0%, ${brand.violet} 48%, #12BFC8 100%)`,
  ambient: 'linear-gradient(135deg, rgba(95,30,190,.10) 0%, rgba(140,105,240,.06) 48%, rgba(18,191,200,.10) 100%)',
};

/** Colour per O-RAN interface, used consistently across diagrams, chips and charts. */
export const ifaceColor: Record<string, string> = {
  R1: brand.violet,
  A1: brand.violetDeep,
  O1: brand.blue,
  O2: brand.blueLight,
  'M-PLANE': brand.purple,
  E2: brand.indigo,
  MCP: brand.orchid,
  KAFKA: brand.slate,
  OTHER: brand.slate,
};

/** Categorical series colours for charts: the template accents in a fixed, colour-blind-friendly order. */
export const SERIES = [brand.blue, brand.violet, brand.blueLight, brand.purple, brand.indigo, brand.sky, brand.orchid, brand.violetDeep];

export function makeTheme(mode: PaletteMode): Theme {
  const dark = mode === 'dark';
  const t = createTheme({
    palette: {
      mode,
      primary: { main: dark ? brand.blueLight : brand.blue, dark: brand.blueDark, light: brand.blueLight, contrastText: '#fff' },
      secondary: { main: dark ? brand.violet : brand.purple, dark: brand.violetDeep, light: brand.violet, contrastText: '#fff' },
      success: { main: brand.green },
      warning: { main: brand.orange },
      error: { main: brand.red },
      info: { main: brand.blueLight },
      background: dark ? { default: '#0E0A26', paper: '#18123F' } : { default: '#F3F5FC', paper: '#FFFFFF' },
      text: dark ? { primary: '#EEEBFF', secondary: '#B3ABDD' } : { primary: brand.ink, secondary: '#55527A' },
      divider: dark ? '#2C2563' : '#E1E5F4',
    },
    shape: { borderRadius: 12 },
    typography: {
      // Aptos is the HCLTech corporate font; the stack falls back gracefully where it is not installed. 11 pt = 14.67 px.
      fontFamily: '"Aptos", "Aptos Display", "Segoe UI Variable", "Segoe UI", Calibri, Roboto, Helvetica, Arial, sans-serif',
      fontSize: 14.67,
      htmlFontSize: 16,
      h4: { fontWeight: 700, letterSpacing: '-0.02em' },
      h5: { fontWeight: 700, letterSpacing: '-0.01em' },
      h6: { fontWeight: 650 },
      subtitle1: { fontWeight: 600 },
      subtitle2: { fontWeight: 600 },
      button: { textTransform: 'none', fontWeight: 600 },
    },
  });
  return createTheme(t, {
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          html: { fontSize: '14.667px' },
          'em, i, cite, address, dfn': { fontStyle: 'normal' },
          body: { fontSize: '1rem', backgroundImage: dark ? 'radial-gradient(ellipse at 8% 0%, rgba(140,105,240,.14), transparent 42%), radial-gradient(ellipse at 100% 100%, rgba(0,190,210,.10), transparent 45%)' : 'radial-gradient(ellipse at 4% 0%, rgba(140,105,240,.10), transparent 38%), radial-gradient(ellipse at 100% 100%, rgba(0,190,210,.11), transparent 42%)', backgroundAttachment: 'fixed', scrollbarColor: `${alpha(t.palette.text.secondary, 0.4)} transparent` },
          '::-webkit-scrollbar': { width: 10, height: 10 },
          '::-webkit-scrollbar-thumb': { background: alpha(dark ? '#B3ABDD' : brand.slate, 0.35), borderRadius: 8, border: '2px solid transparent', backgroundClip: 'content-box' },
          '::selection': { background: alpha(brand.violet, 0.35) },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { borderRadius: 10 },
          containedPrimary: { background: gradient.signature, '&:hover': { background: `linear-gradient(135deg, ${brand.blueDark} 0%, ${brand.violetDeep} 100%)` }, '&.Mui-disabled': { background: undefined } },
        },
      },
      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: { root: { border: `1px solid ${t.palette.divider}`, boxShadow: dark ? 'none' : '0 1px 2px rgba(65,20,130,0.04), 0 6px 18px rgba(65,20,130,0.05)', backgroundImage: 'none' } },
      },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiChip: { styleOverrides: { root: { fontWeight: 600 } } },
      MuiTab: { styleOverrides: { root: { minHeight: 44, fontWeight: 600 } } },
      MuiTabs: { styleOverrides: { indicator: { height: 3, borderRadius: 3, background: gradient.signature } } },
      MuiLinearProgress: { styleOverrides: { bar: { borderRadius: 6 } } },
      MuiTableCell: {
        styleOverrides: {
          head: { fontWeight: 700, fontSize: 12, letterSpacing: '0.04em', textTransform: 'uppercase', color: t.palette.text.secondary, background: dark ? '#150F38' : '#F6F7FD', whiteSpace: 'nowrap' },
        },
      },
      MuiTooltip: { styleOverrides: { tooltip: { fontSize: 12, borderRadius: 8, background: brand.night } } },
      MuiDialog: { styleOverrides: { paper: { borderRadius: 16 } } },
      MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 10 } } },
    },
  });
}
