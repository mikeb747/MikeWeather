export type ThemeStyleId =
  | 'google-2026'
  | 'material-you'
  | 'minimalist-line'
  | 'flat-crisp'
  | 'tactile-3d'
  | 'retro-vintage';

export type AccentPaletteId =
  | 'cobalt'
  | 'google-spectrum'
  | 'emerald'
  | 'coral'
  | 'amethyst'
  | 'amber'
  | 'monochrome';

export type ColorMode = 'light' | 'dark' | 'system';

export interface AppearanceSettings {
  themeStyle: ThemeStyleId;
  accent: AccentPaletteId;
  colorMode: ColorMode;
}

export interface ThemeStyleOption {
  id: ThemeStyleId;
  name: string;
  subtitle: string;
  inspiration: string;
}

export interface AccentPaletteOption {
  id: AccentPaletteId;
  name: string;
  swatches: [string, string, string];
  primaryLight: string;
  primaryDark: string;
  primaryHoverLight: string;
  primaryHoverDark: string;
  primaryTextLight: string;
  primaryTextDark: string;
  // Material You dynamic tonal seeds
  myCanvasLight: string;
  mySurfaceLight: string;
  mySurfaceAltLight: string;
  myBorderLight: string;
  myCanvasDark: string;
  mySurfaceDark: string;
  mySurfaceAltDark: string;
  myBorderDark: string;
  // Telemetry channel colours
  temp: string;
  t1: string;
  t2: string;
  t3: string;
  pressure: string;
  humidity: string;
  h1: string;
  h2: string;
  sync: string;
  gradientCss: string;
}

export const THEME_STYLES: ThemeStyleOption[] = [
  {
    id: 'google-2026',
    name: 'Gradient',
    subtitle: 'Soft light-to-palette gradient & airy glass',
    inspiration: 'Gradient',
  },
  {
    id: 'material-you',
    name: 'Material You',
    subtitle: 'Dynamic colour-tinted tonal surfaces & pill controls',
    inspiration: 'Material Design 3',
  },
  {
    id: 'minimalist-line',
    name: 'Minimalist Outline',
    subtitle: 'Crisp hairline wireframes with sharp architectural geometry',
    inspiration: 'Line & Outline',
  },
  {
    id: 'flat-crisp',
    name: 'Flat Crisp Vector',
    subtitle: 'Punchy flat surfaces with stepped paper-layer edges',
    inspiration: 'Borealis · CandyCons · Moonshine',
  },
  {
    id: 'tactile-3d',
    name: '3D Textile & Plush',
    subtitle: 'Sculpted pillow depth, soft woven grain & raised keys',
    inspiration: 'Plush · Fluffy · Tigad Pro',
  },
  {
    id: 'retro-vintage',
    name: 'Retro & Vintage',
    subtitle: 'Warm archival instrument parchment & hard offset shadows',
    inspiration: 'Analog Weather Station',
  },
];

export const ACCENT_PALETTES: AccentPaletteOption[] = [
  {
    id: 'cobalt',
    name: 'Cobalt Sky',
    swatches: ['#0284C7', '#EA580C', '#4F46E5'],
    primaryLight: '#0284C7',
    primaryDark: '#38BDF8',
    primaryHoverLight: '#0369A1',
    primaryHoverDark: '#0EA5E9',
    primaryTextLight: '#FFFFFF',
    primaryTextDark: '#082F49',
    myCanvasLight: '#F3F7FC',
    mySurfaceLight: '#E8F0FA',
    mySurfaceAltLight: '#DCE7F6',
    myBorderLight: '#C5D8F0',
    myCanvasDark: '#0E151F',
    mySurfaceDark: '#162131',
    mySurfaceAltDark: '#1E2D42',
    myBorderDark: '#2B3F5C',
    temp: '#EA580C',
    t1: '#D97706',
    t2: '#0284C7',
    t3: '#7C3AED',
    pressure: '#4F46E5',
    humidity: '#0284C7',
    h1: '#0891B2',
    h2: '#DB2777',
    sync: '#059669',
    gradientCss: 'linear-gradient(135deg, #2563EB 0%, #0EA5E9 52%, #6366F1 100%)',
  },
  {
    id: 'google-spectrum',
    name: 'Google Spectrum',
    swatches: ['#4285F4', '#EA4335', '#34A853'],
    primaryLight: '#1A73E8',
    primaryDark: '#8AB4F8',
    primaryHoverLight: '#1557B0',
    primaryHoverDark: '#669DF6',
    primaryTextLight: '#FFFFFF',
    primaryTextDark: '#0B1B36',
    myCanvasLight: '#F4F7FF',
    mySurfaceLight: '#EAEFFF',
    mySurfaceAltLight: '#DFE7FF',
    myBorderLight: '#C7D6FE',
    myCanvasDark: '#0F131F',
    mySurfaceDark: '#171E30',
    mySurfaceAltDark: '#202942',
    myBorderDark: '#313F63',
    temp: '#EA4335',
    t1: '#F29900',
    t2: '#4285F4',
    t3: '#9334E6',
    pressure: '#4285F4',
    humidity: '#129EAF',
    h1: '#4285F4',
    h2: '#E52592',
    sync: '#34A853',
    gradientCss: 'linear-gradient(135deg, #4285F4 0%, #8B5CF6 42%, #EA4335 76%, #FBBC04 100%)',
  },
  {
    id: 'emerald',
    name: 'Botanical Sage',
    swatches: ['#059669', '#D97706', '#0D9488'],
    primaryLight: '#059669',
    primaryDark: '#34D399',
    primaryHoverLight: '#047857',
    primaryHoverDark: '#10B981',
    primaryTextLight: '#FFFFFF',
    primaryTextDark: '#022C22',
    myCanvasLight: '#F2F9F6',
    mySurfaceLight: '#E4F3EC',
    mySurfaceAltLight: '#D4EBDF',
    myBorderLight: '#B6DFC9',
    myCanvasDark: '#0D1714',
    mySurfaceDark: '#14241F',
    mySurfaceAltDark: '#1B312A',
    myBorderDark: '#28473D',
    temp: '#D97706',
    t1: '#EA580C',
    t2: '#059669',
    t3: '#0D9488',
    pressure: '#0F766E',
    humidity: '#0284C7',
    h1: '#0D9488',
    h2: '#65A30D',
    sync: '#059669',
    gradientCss: 'linear-gradient(135deg, #059669 0%, #0D9488 55%, #16A34A 100%)',
  },
  {
    id: 'coral',
    name: 'Sunset Coral',
    swatches: ['#E11D48', '#F97316', '#8B5CF6'],
    primaryLight: '#E11D48',
    primaryDark: '#FB7185',
    primaryHoverLight: '#BE123C',
    primaryHoverDark: '#F43F5E',
    primaryTextLight: '#FFFFFF',
    primaryTextDark: '#4C0519',
    myCanvasLight: '#FDF4F5',
    mySurfaceLight: '#FAE8EB',
    mySurfaceAltLight: '#F6D8DE',
    myBorderLight: '#F0BCC6',
    myCanvasDark: '#1B1014',
    mySurfaceDark: '#28171D',
    mySurfaceAltDark: '#361F27',
    myBorderDark: '#4E2C38',
    temp: '#E11D48',
    t1: '#F97316',
    t2: '#EC4899',
    t3: '#8B5CF6',
    pressure: '#9333EA',
    humidity: '#0EA5E9',
    h1: '#06B6D4',
    h2: '#F43F5E',
    sync: '#10B981',
    gradientCss: 'linear-gradient(135deg, #E11D48 0%, #F97316 55%, #A855F7 100%)',
  },
  {
    id: 'amethyst',
    name: 'Amethyst Prism',
    swatches: ['#7C3AED', '#EC4899', '#2563EB'],
    primaryLight: '#7C3AED',
    primaryDark: '#A78BFA',
    primaryHoverLight: '#6D28D9',
    primaryHoverDark: '#8B5CF6',
    primaryTextLight: '#FFFFFF',
    primaryTextDark: '#2E1065',
    myCanvasLight: '#F7F5FD',
    mySurfaceLight: '#EFEAFA',
    mySurfaceAltLight: '#E4DCF6',
    myBorderLight: '#D0C2EE',
    myCanvasDark: '#13101D',
    mySurfaceDark: '#1D182C',
    mySurfaceAltDark: '#27213B',
    myBorderDark: '#3B3259',
    temp: '#EC4899',
    t1: '#F97316',
    t2: '#8B5CF6',
    t3: '#3B82F6',
    pressure: '#7C3AED',
    humidity: '#06B6D4',
    h1: '#3B82F6',
    h2: '#D946EF',
    sync: '#10B981',
    gradientCss: 'linear-gradient(135deg, #6366F1 0%, #9333EA 50%, #EC4899 100%)',
  },
  {
    id: 'amber',
    name: 'Solar Ochre',
    swatches: ['#D97706', '#B45309', '#0F766E'],
    primaryLight: '#B45309',
    primaryDark: '#FBBF24',
    primaryHoverLight: '#92400E',
    primaryHoverDark: '#F59E0B',
    primaryTextLight: '#FFFFFF',
    primaryTextDark: '#451A03',
    myCanvasLight: '#FCF8F0',
    mySurfaceLight: '#F7EFE0',
    mySurfaceAltLight: '#EFE2CB',
    myBorderLight: '#DFCCA8',
    myCanvasDark: '#19140E',
    mySurfaceDark: '#261F16',
    mySurfaceAltDark: '#33291D',
    myBorderDark: '#4B3C2A',
    temp: '#C2410C',
    t1: '#D97706',
    t2: '#0F766E',
    t3: '#7C2D12',
    pressure: '#0F766E',
    humidity: '#0369A1',
    h1: '#0D9488',
    h2: '#B45309',
    sync: '#15803D',
    gradientCss: 'linear-gradient(135deg, #D97706 0%, #EA580C 52%, #0F766E 100%)',
  },
  {
    id: 'monochrome',
    name: 'Graphite Ink',
    swatches: ['#18181B', '#52525B', '#71717A'],
    primaryLight: '#18181B',
    primaryDark: '#F4F4F5',
    primaryHoverLight: '#27272A',
    primaryHoverDark: '#E4E4E7',
    primaryTextLight: '#FFFFFF',
    primaryTextDark: '#09090B',
    myCanvasLight: '#F7F7F8',
    mySurfaceLight: '#EFEFF1',
    mySurfaceAltLight: '#E4E4E7',
    myBorderLight: '#D4D4D8',
    myCanvasDark: '#0E0E10',
    mySurfaceDark: '#18181B',
    mySurfaceAltDark: '#232327',
    myBorderDark: '#323238',
    temp: '#D97706',
    t1: '#EA580C',
    t2: '#52525B',
    t3: '#71717A',
    pressure: '#3F3F46',
    humidity: '#0284C7',
    h1: '#0891B2',
    h2: '#6366F1',
    sync: '#059669',
    gradientCss: 'linear-gradient(135deg, #18181B 0%, #3F3F46 55%, #52525B 100%)',
  },
];

const STORAGE_APPEARANCE_KEY = 'mikeweather.appearance.v1';

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  themeStyle: 'google-2026',
  accent: 'cobalt',
  colorMode: 'system',
};

export function loadAppearance(): AppearanceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_APPEARANCE_KEY);
    if (!raw) return { ...DEFAULT_APPEARANCE };
    const parsed = JSON.parse(raw) as Partial<AppearanceSettings>;
    const validStyle = THEME_STYLES.some((t) => t.id === parsed.themeStyle)
      ? (parsed.themeStyle as ThemeStyleId)
      : DEFAULT_APPEARANCE.themeStyle;
    const validAccent = ACCENT_PALETTES.some((a) => a.id === parsed.accent)
      ? (parsed.accent as AccentPaletteId)
      : DEFAULT_APPEARANCE.accent;
    const validMode =
      parsed.colorMode === 'light' || parsed.colorMode === 'dark' || parsed.colorMode === 'system'
        ? parsed.colorMode
        : DEFAULT_APPEARANCE.colorMode;
    return { themeStyle: validStyle, accent: validAccent, colorMode: validMode };
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

export function saveAppearance(settings: AppearanceSettings): void {
  try {
    localStorage.setItem(STORAGE_APPEARANCE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function getAccentPalette(id: AccentPaletteId): AccentPaletteOption {
  return ACCENT_PALETTES.find((p) => p.id === id) ?? ACCENT_PALETTES[0];
}

function tintHexOverWhite(hex: string, fraction: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#f5f8ff';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const f = Math.max(0, Math.min(1, fraction));
  const outR = Math.round(255 - (255 - r) * f);
  const outG = Math.round(255 - (255 - g) * f);
  const outB = Math.round(255 - (255 - b) * f);
  return `rgb(${outR}, ${outG}, ${outB})`;
}

export function applyAppearanceToDocument(
  settings: AppearanceSettings,
  isDark: boolean
): AccentPaletteOption {
  const palette = getAccentPalette(settings.accent);
  const root = document.documentElement;
  root.classList.toggle('dark', isDark);
  root.setAttribute('data-theme-style', settings.themeStyle);
  root.setAttribute('data-accent', settings.accent);

  root.style.setProperty('--mw-primary', isDark ? palette.primaryDark : palette.primaryLight);
  root.style.setProperty(
    '--mw-primary-hover',
    isDark ? palette.primaryHoverDark : palette.primaryHoverLight
  );
  root.style.setProperty(
    '--mw-primary-text',
    isDark ? palette.primaryTextDark : palette.primaryTextLight
  );
  root.style.setProperty('--mw-gradient', palette.gradientCss);
  root.style.setProperty('--mw-temp', palette.temp);
  root.style.setProperty('--mw-pressure', palette.pressure);
  root.style.setProperty('--mw-humidity', palette.humidity);
  root.style.setProperty('--mw-sync', palette.sync);

  // Light-mode Gradient theme: clean light-to-palette-tinted opaque gradient stops
  root.style.setProperty('--mw-grad-light-start', '#ffffff');
  root.style.setProperty('--mw-grad-light-mid', tintHexOverWhite(palette.primaryLight, 0.08));
  root.style.setProperty('--mw-grad-light-end', tintHexOverWhite(palette.primaryLight, 0.16));

  // Material You dynamic colour-tinted surfaces
  root.style.setProperty('--mw-my-canvas', isDark ? palette.myCanvasDark : palette.myCanvasLight);
  root.style.setProperty('--mw-my-surface', isDark ? palette.mySurfaceDark : palette.mySurfaceLight);
  root.style.setProperty(
    '--mw-my-surface-alt',
    isDark ? palette.mySurfaceAltDark : palette.mySurfaceAltLight
  );
  root.style.setProperty('--mw-my-border', isDark ? palette.myBorderDark : palette.myBorderLight);

  return palette;
}
