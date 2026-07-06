/* theme.ts — Diamond Mind mobile token system (frozen).
   Ports the web Clinic light theme verbatim (css/styles.css + DESIGN_SYSTEM.md).
   No dark mode in v1. Elevation = shadow, never lightness; wells go darker.
   Rules encoded here:
   - brand cyan #00AEEF is NON-TEXT only (fails 4.5:1 on white); text links use accent.text
   - red is DANGER ONLY; status is always color + glyph + text
   - Savant percentile ramp is never used for brand chrome (see lib/charts/savant.ts)
   - 4px grid only */

export const color = {
  bg: {
    base: '#F8F9FB',
    sunken: '#F1F3F7', // inputs, chart wells
  },
  surface: {
    card: '#FFFFFF',
    chip: '#F4F6F9',
    pressed: '#EDF0F5',
  },
  track: '#E9EDF2', // ALL meter/ring/bar tracks
  scrim: 'rgba(15,23,42,0.40)',
  ink: {
    hi: '#0F172A',        // headings, hero numbers
    strong: '#1E293B',
    body: '#334155',
    secondary: '#64748B', // labels; 4.76:1 floor
    muted: '#94A3B8',     // captions/placeholders/disabled ONLY — never data
  },
  border: {
    strong: '#CBD5E1', // inputs
    default: 'rgba(15,23,42,0.10)',
    subtle: 'rgba(15,23,42,0.06)',
    divider: 'rgba(15,23,42,0.05)',
  },
  accent: {
    brand: '#00AEEF',   // NON-TEXT only: logo tile, active tab icon, Mound ring, brand chart series
    text: '#0072A8',    // links, active labels, primary button fill w/ white (5.3:1)
    pressed: '#005E8C',
    hover: '#22B8F0',
    soft: '#E6F7FE',
    wash: 'rgba(0,174,239,0.08)',
  },
  ok:     { text: '#15803D', fill: '#16A34A', soft: '#ECFDF3', border: '#ABEFC6' },
  warn:   { text: '#B45309', fill: '#F59E0B', soft: '#FFFAEB', border: '#FEDF89' },
  danger: { text: '#DC2626', fill: '#EF4444', soft: '#FEF3F2', border: '#FECDCA' },
  // Savant percentile ramp endpoints (interpolation lives in lib/charts/savant.ts)
  savant: { cold: '#3D6FB4', mid: '#98A2AE', hot: '#D22D49' },
  chart: { median: '#94A3B8', tooltipBg: '#0F172A', tooltipText: '#F8FAFC' },
} as const;

export const font = {
  sans: 'Geist_400Regular',
  sansMedium: 'Geist_500Medium',
  sansSemiBold: 'Geist_600SemiBold',
  sansBold: 'Geist_700Bold',
  mono: 'GeistMono_400Regular',
  monoMedium: 'GeistMono_500Medium',
} as const;

/* Type scale (phone-adapted). lineHeight: 1.0 hero / 1.25 heading / 1.5 body. */
export const type = {
  eyebrow: { fontSize: 11, fontFamily: font.sansSemiBold, letterSpacing: 0.8, textTransform: 'uppercase' as const },
  label:   { fontSize: 12, fontFamily: font.sansMedium },
  data:    { fontSize: 13, fontFamily: font.sansMedium },
  sm:      { fontSize: 14, fontFamily: font.sans },
  body:    { fontSize: 15, fontFamily: font.sans, lineHeight: 22 },
  h4:      { fontSize: 16, fontFamily: font.sansSemiBold, lineHeight: 20 },
  h3:      { fontSize: 20, fontFamily: font.sansSemiBold, lineHeight: 25 },
  h2:      { fontSize: 24, fontFamily: font.sansSemiBold, lineHeight: 30 },
  title:   { fontSize: 28, fontFamily: font.sansBold, lineHeight: 34 }, // h1 / collapsing large title
  stat:    { fontSize: 36, fontFamily: font.sansBold, lineHeight: 36 }, // 40 only on player grade + ring centers
  statHero:{ fontSize: 40, fontFamily: font.sansBold, lineHeight: 40 },
} as const;

/* 4px grid only. */
export const space = { x1: 4, x2: 8, x3: 12, x4: 16, x5: 20, x6: 24, x8: 32, x10: 40, x12: 48, x16: 64, cardPad: 20 } as const;

export const radius = { chip: 6, control: 8, card: 12, panel: 14, modal: 16, sheetTop: 20, pill: 999 } as const;

/* Elevation (shadowColor #0F172A). */
export const shadow = {
  card:  { shadowColor: '#0F172A', shadowOpacity: 0.06, shadowRadius: 2,  shadowOffset: { width: 0, height: 1 },  elevation: 1 },
  pop:   { shadowColor: '#0F172A', shadowOpacity: 0.10, shadowRadius: 12, shadowOffset: { width: 0, height: 6 },  elevation: 6 },
  modal: { shadowColor: '#0F172A', shadowOpacity: 0.16, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12 },
  mound: { shadowColor: '#0F172A', shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 4 },  elevation: 8 },
} as const;

/* Field-first touch targets. */
export const touch = { min: 44, field: 52, cta: 52, tabBar: 56, mound: 60 } as const;

/* Large-screen content clamp (iPad/large-window). app.json declares
   ios.supportsTablet: true, but every screen is a single flex:1 phone
   layout with no width cap — on a 10"+ iPad that stretches 2-column stat
   grids into ~600pt cards with a lone number floating in white space, and
   leaves sheets (checkin, etc.) roughly half-empty below their inputs.
   Centering scene content at a phone-sane max width (applied once, at the
   navigator level — see (tabs)/_layout.tsx sceneStyle and root _layout.tsx
   Stack contentStyle) turns "phone view stretched wide" into a deliberate
   centered column, the same pattern most non-iPad-optimized apps use.
   Chrome (header, tab bar) stays full width; only body content is clamped. */
export const layout = { maxContentWidth: 560 } as const;

/* Motion budget: micro only, plus exactly two sweep moments (ring, generator reveal). */
export const motion = {
  micro: { fast: 120, base: 150, slow: 200 }, // cubic(.4,0,.2,1)
  ringSweep: 800,                              // DiamondRing mount/value-change only
  revealStagger: 60,                           // generator commit reveal
  spring: { damping: 18, stiffness: 180 },
} as const;

export const theme = { color, font, type, space, radius, shadow, touch, motion };
export default theme;
