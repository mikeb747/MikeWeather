import React, { useMemo, useState } from 'react';
import { Monitor, RefreshCw, RotateCcw, Settings, Smartphone, Wifi, WifiOff } from 'lucide-react';
import type {
  EspDataPayload,
  KnownHotspot,
  OledConfig,
  OledMode,
  OledRotation,
  ScannedWifiNetwork,
  StationConfig,
  WeatherSample,
} from '../types/weather';
import type { ColorMode } from '../lib/themeConfig';

interface EspIndexHtmlPreviewProps {
  connectedSsid: string;
  hostsEspData: boolean | null;
}

export const EspIndexHtmlPreview: React.FC<EspIndexHtmlPreviewProps> = ({
  connectedSsid,
  hostsEspData,
}) => {
  const [viewport, setViewport] = useState<'phone' | 'desktop'>('phone');
  const [reloadKey, setReloadKey] = useState<number>(0);

  return (
    <section className="space-y-4">
      <div className="mw-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold tracking-tight">
            ESP-12e On-Device Web Page (<code className="font-mono text-sm">index_html.h</code>)
          </h2>
          <p className="mw-muted mt-0.5 text-xs">
            Served directly from <code className="font-mono">/index_html.h</code> against the
            built-in station simulator — identical to{' '}
            <code className="font-mono">http://192.168.4.1/</code> after reflashing.
            {hostsEspData === false && (
              <span className="ml-1 font-medium text-rose-500">
                (Currently on {connectedSsid} — switch back to MikeWeather for live sensor data.)
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setViewport('phone')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              viewport === 'phone' ? 'mw-btn-primary' : 'mw-btn-secondary'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>Phone (390px)</span>
          </button>
          <button
            type="button"
            onClick={() => setViewport('desktop')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              viewport === 'desktop' ? 'mw-btn-primary' : 'mw-btn-secondary'
            }`}
          >
            <Monitor className="h-3.5 w-3.5" />
            <span>Tablet / Wide</span>
          </button>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="mw-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Reload</span>
          </button>
        </div>
      </div>

      <div className="flex justify-center">
        <div
          className={`overflow-hidden border transition-all duration-200 ${
            viewport === 'phone'
              ? 'w-full max-w-[404px] rounded-[36px] border-[6px] border-slate-800 bg-slate-900 shadow-2xl'
              : 'w-full rounded-2xl border-slate-300 shadow-md dark:border-slate-700'
          }`}
        >
          {viewport === 'phone' && (
            <div className="flex items-center justify-between bg-slate-900 px-5 py-2 font-mono text-[11px] text-slate-300">
              <span>192.168.4.1</span>
              <span className="h-3 w-14 rounded-full bg-slate-800" />
              <span>ESP-12e</span>
            </div>
          )}
          <iframe
            key={reloadKey}
            src="/esp-preview"
            title="ESP-12e index_html.h Live Preview"
            className="block w-full bg-white"
            style={{ height: viewport === 'phone' ? '760px' : '820px' }}
          />
        </div>
      </div>
    </section>
  );
};

// -------------------- Interactive Android APK Preview --------------------

type AndroidThemeStyleId =
  | 'google-2026'
  | 'material-you'
  | 'minimal-outline'
  | 'flat-crisp'
  | 'textile-3d'
  | 'retro-vintage';

type AndroidPaletteId =
  | 'sky-cobalt'
  | 'aurora-iris'
  | 'emerald-mint'
  | 'coral-sunset'
  | 'candy-berry'
  | 'amber-ochre'
  | 'slate-mono';

interface AndroidThemeSpec {
  id: AndroidThemeStyleId;
  name: string;
  subtitle: string;
}

const ANDROID_THEMES: AndroidThemeSpec[] = [
  { id: 'google-2026', name: '2026 Google Gradient', subtitle: 'Luminous multi-stop gradients & airy glass' },
  { id: 'material-you', name: 'Material You', subtitle: 'Tonal adaptive surfaces & rounded geometry' },
  { id: 'minimal-outline', name: 'Minimalist Outline', subtitle: 'Crisp hairline borders, zero fill clutter' },
  { id: 'flat-crisp', name: 'Flat Crisp', subtitle: 'Borealis & CandyCons vivid flat contrast' },
  { id: 'textile-3d', name: '3D Textile & Plush', subtitle: 'Soft pillowy elevation & warm tactile depth' },
  { id: 'retro-vintage', name: 'Retro & Vintage', subtitle: 'Warm paper stock, crisp ink & analog meter feel' },
];

interface AndroidPaletteSpec {
  id: AndroidPaletteId;
  name: string;
  primary: string;
  secondary: string;
  temp: string;
  humidity: string;
  pressure: string;
}

const ANDROID_PALETTES: AndroidPaletteSpec[] = [
  { id: 'sky-cobalt', name: 'Sky Cobalt', primary: '#1a73e8', secondary: '#4285f4', temp: '#e8590c', humidity: '#1c7ed6', pressure: '#7048e8' },
  { id: 'aurora-iris', name: 'Aurora Iris', primary: '#6d28d9', secondary: '#06b6d4', temp: '#f97316', humidity: '#0284c7', pressure: '#7c3aed' },
  { id: 'emerald-mint', name: 'Emerald Mint', primary: '#059669', secondary: '#10b981', temp: '#ea580c', humidity: '#0d9488', pressure: '#4f46e5' },
  { id: 'coral-sunset', name: 'Coral Sunset', primary: '#e11d48', secondary: '#f97316', temp: '#dc2626', humidity: '#0284c7', pressure: '#9333ea' },
  { id: 'candy-berry', name: 'Candy Berry', primary: '#db2777', secondary: '#8b5cf6', temp: '#ea580c', humidity: '#2563eb', pressure: '#9333ea' },
  { id: 'amber-ochre', name: 'Amber Ochre', primary: '#b45309', secondary: '#d97706', temp: '#c2410c', humidity: '#0f766e', pressure: '#6d28d9' },
  { id: 'slate-mono', name: 'Slate Mono', primary: '#334155', secondary: '#64748b', temp: '#d9480f', humidity: '#1971c2', pressure: '#5f3dc4' },
];

interface AndroidApkPreviewProps {
  liveData: EspDataPayload | null;
  samples: WeatherSample[];
  knownHotspots: KnownHotspot[];
  scannedNetworks: ScannedWifiNetwork[];
  connectedSsid: string;
  hostsEspData: boolean | null;
  pressureTrendLabel: string;
  stationConfig: StationConfig;
  oledConfig: OledConfig;
  isSyncing: boolean;
  simEspSeq: number | null;
  onSyncNow: () => void;
  onSwitchHotspot: (spot: KnownHotspot) => void;
  onSimulateNonEspWifi: () => void;
  onSimulateGap: (minutes: number) => void;
  onSimulateReboot: () => void;
  onSaveAltitude: (meters: number) => void;
  onUpdateOled: (patch: Partial<OledConfig>) => void;
}

function fmt(v: number | null | undefined, dec: number): string {
  return typeof v === 'number' && Number.isFinite(v) ? v.toFixed(dec) : '--';
}

interface ChartLineDef {
  label: string;
  color: string;
  strokeWidth?: number;
  getValue: (sample: WeatherSample) => number | null | undefined;
}

interface MultiLineChartProps {
  title: string;
  unit: string;
  samples: WeatherSample[];
  series: ChartLineDef[];
  rangeDays: number;
  mutedColor: string;
  borderColor: string;
}

function formatAxisTick(tsMs: number, spanDays: number): string {
  const d = new Date(tsMs);
  if (spanDays <= 1) {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

const MultiLineChart: React.FC<MultiLineChartProps> = ({
  title,
  unit,
  samples,
  series,
  rangeDays,
  mutedColor,
  borderColor,
}) => {
  const allValues = useMemo(() => {
    const vals: number[] = [];
    for (const s of samples) {
      for (const line of series) {
        const v = line.getValue(s);
        if (typeof v === 'number' && Number.isFinite(v)) vals.push(v);
      }
    }
    return vals;
  }, [samples, series]);

  const minTs = samples.length ? samples[0].timestamp : Date.now() - rangeDays * 86_400_000;
  const maxTs = samples.length ? samples[samples.length - 1].timestamp : Date.now();
  const tsSpan = Math.max(1, maxTs - minTs);

  const minVal = allValues.length ? Math.min(...allValues) : 0;
  const maxVal = allValues.length ? Math.max(...allValues) : 1;
  const span = Math.max(1.2, maxVal - minVal);
  const lo = minVal - span * 0.1;
  const hi = maxVal + span * 0.1;
  const mid = (lo + hi) / 2;

  const w = 296;
  const h = 110;
  const padL = 34;
  const padR = 6;
  const padT = 8;
  const padB = 20;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const renderedSeries = useMemo(() => {
    return series.map((line) => {
      const pts: Array<{ x: number; y: number }> = [];
      for (const s of samples) {
        const v = line.getValue(s);
        if (typeof v !== 'number' || !Number.isFinite(v)) continue;
        const fracX = samples.length === 1 ? 1 : (s.timestamp - minTs) / tsSpan;
        const x = padL + fracX * plotW;
        const y = padT + (1 - (v - lo) / (hi - lo || 1)) * plotH;
        pts.push({ x, y });
      }
      return {
        line,
        pts,
        polyline: pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
      };
    });
  }, [samples, series, minTs, tsSpan, lo, hi, plotW, plotH]);

  const primaryLine = series[series.length - 1];
  const latestPrimary = useMemo(() => {
    for (let i = samples.length - 1; i >= 0; i -= 1) {
      const v = primaryLine?.getValue(samples[i]);
      if (typeof v === 'number' && Number.isFinite(v)) return v;
    }
    return null;
  }, [samples, primaryLine]);

  const xTicks = useMemo(() => {
    return [0, 1 / 3, 2 / 3, 1].map((f, idx) => ({
      x: padL + f * plotW,
      label: idx === 3 ? 'Now' : formatAxisTick(minTs + f * tsSpan, rangeDays),
      anchor: idx === 0 ? 'start' : idx === 3 ? 'end' : 'middle',
    }));
  }, [minTs, tsSpan, rangeDays, plotW]);

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-semibold">{title}</span>
        <span
          className="font-mono text-[11px] font-semibold tabular-nums"
          style={{ color: primaryLine?.color }}
        >
          {latestPrimary !== null ? `${latestPrimary.toFixed(1)} ${unit}` : '--'}
        </span>
      </div>
      {allValues.length === 0 ? (
        <div
          className="flex h-[106px] items-center justify-center rounded-lg border text-[11px]"
          style={{ borderColor, color: mutedColor }}
        >
          Collecting readings…
        </div>
      ) : (
        <svg viewBox={`0 0 ${w} ${h}`} className="h-[112px] w-full overflow-visible">
          {[hi, mid, lo].map((val, idx) => {
            const y = padT + (idx / 2) * plotH;
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={y}
                  x2={w - padR}
                  y2={y}
                  stroke={borderColor}
                  strokeDasharray={idx === 2 ? undefined : '2 3'}
                  strokeWidth="1"
                />
                <text
                  x={padL - 4}
                  y={y + 3}
                  textAnchor="end"
                  fill={mutedColor}
                  fontSize="8.5"
                  fontFamily="ui-monospace, monospace"
                >
                  {val.toFixed(1)}
                </text>
              </g>
            );
          })}

          {renderedSeries.map(({ line, pts, polyline }) =>
            pts.length >= 2 ? (
              <polyline
                key={line.label}
                fill="none"
                stroke={line.color}
                strokeWidth={line.strokeWidth ?? 1.8}
                strokeLinejoin="round"
                strokeLinecap="round"
                points={polyline}
              />
            ) : pts.length === 1 ? (
              <circle
                key={line.label}
                cx={pts[0].x}
                cy={pts[0].y}
                r="2.8"
                fill={line.color}
              />
            ) : null
          )}

          {xTicks.map((t, idx) => (
            <text
              key={idx}
              x={t.x}
              y={h - 4}
              textAnchor={t.anchor as 'start' | 'middle' | 'end'}
              fill={mutedColor}
              fontSize="8.5"
              fontFamily="ui-monospace, monospace"
            >
              {t.label}
            </text>
          ))}
        </svg>
      )}
      {series.length > 1 && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px]">
          {series.map((line) => (
            <span key={line.label} className="inline-flex items-center gap-1 font-medium">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: line.color }}
              />
              <span>{line.label}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

interface OledHardwareMirrorProps {
  oledConfig: OledConfig;
  tavg: number | null;
  h1: number | null;
  sealevel: number | null;
}

const OledHardwareMirror: React.FC<OledHardwareMirrorProps> = ({
  oledConfig,
  tavg,
  h1,
  sealevel,
}) => {
  const isPortrait = oledConfig.rotation === 90 || oledConfig.rotation === 270;
  const inverted = oledConfig.invert;
  const off = oledConfig.mode === 'off';

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className="flex flex-col justify-between overflow-hidden rounded-lg border-2 border-slate-700 font-mono transition-all duration-200"
        style={{
          width: isPortrait ? '104px' : '208px',
          height: isPortrait ? '208px' : '104px',
          padding: '8px',
          backgroundColor: off ? '#05070a' : inverted ? '#d8f3ff' : '#07111a',
          color: off ? '#334155' : inverted ? '#07111a' : '#7dd3fc',
          opacity: oledConfig.dim && !off ? 0.55 : 1,
        }}
      >
        {off ? (
          <div className="flex h-full items-center justify-center text-[10px] tracking-wide">
            OLED OFF
          </div>
        ) : oledConfig.mode === 'big_temp' ? (
          <div className="flex h-full flex-col items-center justify-center">
            <span className="text-[9px] opacity-75">AVG TEMP</span>
            <span className={isPortrait ? 'text-xl font-bold' : 'text-3xl font-bold'}>
              {fmt(tavg, 1)}C
            </span>
          </div>
        ) : oledConfig.mode === 'temp_rh' ? (
          <div className="flex h-full flex-col justify-center gap-1">
            <div className="text-[10px] opacity-75">TEMP / RH</div>
            <div className="text-lg font-bold leading-none">{fmt(tavg, 1)}C</div>
            <div className="text-sm font-semibold leading-none">RH {fmt(h1, 0)}%</div>
          </div>
        ) : oledConfig.mode === 'pressure' ? (
          <div className="flex h-full flex-col justify-center gap-1">
            <div className="text-[10px] opacity-75">SEA LEVEL</div>
            <div className="text-lg font-bold leading-none">{fmt(sealevel, 1)}</div>
            <div className="text-[10px] opacity-80">hPa</div>
          </div>
        ) : oledConfig.mode === 'custom' ? (
          <div className="flex h-full flex-col justify-center gap-1 text-center">
            <div className="truncate text-xs font-bold">{oledConfig.line1 || 'MikeWeather'}</div>
            <div className="truncate text-[10px] opacity-80">{oledConfig.line2 || 'ESP-12e'}</div>
          </div>
        ) : (
          <div className="flex h-full flex-col justify-between text-[10px] leading-tight">
            <div className="flex justify-between border-b border-current/30 pb-0.5 font-bold">
              <span>MW</span>
              <span>{oledConfig.rotation}°</span>
            </div>
            <div className="text-base font-bold">{fmt(tavg, 1)}C</div>
            <div className="flex justify-between opacity-90">
              <span>RH {fmt(h1, 0)}%</span>
              {!isPortrait && <span>{fmt(sealevel, 0)}hPa</span>}
            </div>
            {isPortrait && <div className="opacity-90">{fmt(sealevel, 1)} hPa</div>}
          </div>
        )}
      </div>
      <div className="mw-muted text-center font-mono text-[11px]">
        128×64 SSD1306 · {oledConfig.mode} · {oledConfig.rotation}°
        {oledConfig.dim ? ' · dim' : ''}
        {oledConfig.invert ? ' · inv' : ''}
      </div>
    </div>
  );
};

export const AndroidApkPreview: React.FC<AndroidApkPreviewProps> = ({
  liveData,
  samples,
  knownHotspots,
  scannedNetworks,
  connectedSsid,
  hostsEspData,
  pressureTrendLabel,
  stationConfig,
  oledConfig,
  isSyncing,
  simEspSeq,
  onSyncNow,
  onSwitchHotspot,
  onSimulateNonEspWifi,
  onSimulateGap,
  onSimulateReboot,
  onSaveAltitude,
  onUpdateOled,
}) => {
  const [styleId, setStyleId] = useState<AndroidThemeStyleId>('google-2026');
  const [paletteId, setPaletteId] = useState<AndroidPaletteId>('sky-cobalt');
  const [colorMode, setColorMode] = useState<ColorMode>('light');
  const [themeDialogOpen, setThemeDialogOpen] = useState(false);
  const [switchDialogOpen, setSwitchDialogOpen] = useState(false);
  const [intervalMin, setIntervalMin] = useState<number>(15);
  const [rangeLabel, setRangeLabel] = useState<'24 hours' | '7 days' | '30 days' | '60 days'>('24 hours');
  const [statusText, setStatusText] = useState<string>('Synced · ready');

  const [savedPasswords, setSavedPasswords] = useState<Record<string, string>>({
    MikeWeather: 'weather123',
  });
  const [wifiSsid, setWifiSsid] = useState<string>(connectedSsid || 'MikeWeather');
  const hasSavedPw = Boolean(savedPasswords[wifiSsid.trim()]);
  const [usingRemembered, setUsingRemembered] = useState<boolean>(hasSavedPw);
  const [passwordInput, setPasswordInput] = useState<string>(hasSavedPw ? '********' : '');
  const [passwordVisible, setPasswordVisible] = useState<boolean>(false);

  const [altInput, setAltInput] = useState<string>(stationConfig.altitude.toFixed(1));
  const [autoSyncCfg, setAutoSyncCfg] = useState<boolean>(true);
  const [useGpsAlt, setUseGpsAlt] = useState<boolean>(true);

  const palette = useMemo(
    () => ANDROID_PALETTES.find((p) => p.id === paletteId) ?? ANDROID_PALETTES[0],
    [paletteId]
  );

  const activeThemeSpec = useMemo(
    () => ANDROID_THEMES.find((t) => t.id === styleId) ?? ANDROID_THEMES[0],
    [styleId]
  );

  const isDark =
    colorMode === 'dark' ||
    (colorMode === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  const phoneTokens = useMemo(() => {
    switch (styleId) {
      case 'material-you':
        return {
          bg: isDark ? '#12151c' : '#f2eff9',
          cardBg: isDark ? '#1e232e' : '#fcfbff',
          border: isDark ? `${palette.primary}44` : `${palette.primary}30`,
          bw: '1px',
          radius: '22px',
          shadow: isDark ? 'none' : '0 2px 6px rgba(15,23,42,0.06)',
          ink: isDark ? '#ebe8f2' : '#1a1b24',
          muted: isDark ? '#a0a5b8' : '#5d6175',
          mono: false,
        };
      case 'minimal-outline':
        return {
          bg: isDark ? '#0a0d12' : '#ffffff',
          cardBg: isDark ? '#0d1117' : '#ffffff',
          border: isDark ? '#30363d' : '#1e293b',
          bw: '1.5px',
          radius: '8px',
          shadow: 'none',
          ink: isDark ? '#f0f6fc' : '#0f172a',
          muted: isDark ? '#8b949e' : '#475569',
          mono: false,
        };
      case 'flat-crisp':
        return {
          bg: isDark ? '#10131c' : '#edf2f8',
          cardBg: isDark ? '#1a2030' : '#ffffff',
          border: palette.primary,
          bw: '2px',
          radius: '14px',
          shadow: 'none',
          ink: isDark ? '#f8fafc' : '#0f172a',
          muted: isDark ? '#94a3b8' : '#475569',
          mono: false,
        };
      case 'textile-3d':
        return {
          bg: isDark ? '#1b1917' : '#f4eee6',
          cardBg: isDark ? '#292421' : '#fffbf7',
          border: isDark ? '#443c36' : '#e2d6c8',
          bw: '1.5px',
          radius: '24px',
          shadow: isDark
            ? '0 6px 14px rgba(0,0,0,0.4)'
            : '0 8px 18px rgba(72,52,32,0.12), inset 0 1px 0 rgba(255,255,255,0.9)',
          ink: isDark ? '#f7efe6' : '#2b2118',
          muted: isDark ? '#b5a798' : '#736252',
          mono: false,
        };
      case 'retro-vintage':
        return {
          bg: isDark ? '#1a1612' : '#f4ebd9',
          cardBg: isDark ? '#241e18' : '#fbf5e6',
          border: isDark ? '#d6b98c' : '#3e3122',
          bw: '2px',
          radius: '4px',
          shadow: isDark ? '3px 3px 0 #090705' : '3px 3px 0 #3e3122',
          ink: isDark ? '#f2e6d0' : '#2a2118',
          muted: isDark ? '#c2ae8e' : '#6b5944',
          mono: true,
        };
      default:
        return {
          bg: isDark
            ? 'linear-gradient(155deg,#0c1222,#121c34,#16132b)'
            : `linear-gradient(155deg,#f3f7ff,${palette.primary}16,${palette.secondary}18)`,
          cardBg: isDark ? '#161f33' : '#ffffff',
          border: isDark ? `${palette.primary}45` : `${palette.primary}30`,
          bw: '1px',
          radius: '20px',
          shadow: isDark ? 'none' : '0 3px 10px rgba(15,23,42,0.06)',
          ink: isDark ? '#f1f5f9' : '#101828',
          muted: isDark ? '#94a3b8' : '#526074',
          mono: false,
        };
    }
  }, [styleId, palette, isDark]);

  const cardStyle: React.CSSProperties = {
    backgroundColor: phoneTokens.cardBg,
    border: `${phoneTokens.bw} solid ${phoneTokens.border}`,
    borderRadius: phoneTokens.radius,
    boxShadow: phoneTokens.shadow,
    color: phoneTokens.ink,
  };

  const handleSelectSsid = (nextSsid: string) => {
    setWifiSsid(nextSsid);
    const saved = savedPasswords[nextSsid.trim()];
    setUsingRemembered(Boolean(saved));
    setPasswordInput(saved ? '********' : '');
    setPasswordVisible(false);
  };

  const handleConnect = (targetSsid: string) => {
    const clean = targetSsid.trim();
    const effective =
      clean === wifiSsid.trim() && !usingRemembered
        ? passwordInput
        : savedPasswords[clean] || '';
    if (effective.length < 8) {
      setStatusText(`Enter the Wi-Fi password for ${clean} below, then tap Connect.`);
      return;
    }
    setSavedPasswords((prev) => ({ ...prev, [clean]: effective }));
    setWifiSsid(clean);
    setUsingRemembered(true);
    setPasswordInput('********');
    setPasswordVisible(false);
    setStatusText(`Connected to ${clean} · password remembered`);
    const found = knownHotspots.find((h) => h.ssid === clean);
    if (found) onSwitchHotspot(found);
    else onSyncNow();
  };

  const latest = samples[samples.length - 1] ?? null;
  const tavg = liveData?.tavg ?? latest?.tavg ?? null;
  const t1 = liveData?.t1 ?? latest?.t1 ?? null;
  const t2 = liveData?.t2 ?? latest?.t2 ?? null;
  const t3 = liveData?.t3 ?? latest?.t3 ?? null;
  const h1 = liveData?.h1 ?? latest?.h1 ?? null;
  const h2 = liveData?.h2 ?? latest?.h2 ?? null;
  const havg =
    h1 !== null && h2 !== null
      ? (h1 + h2) / 2
      : h1 ?? h2 ?? latest?.havg ?? null;
  const stationPressure = liveData?.pressure ?? latest?.pressure ?? null;
  const sealevel = liveData?.sealevel ?? latest?.sealevel ?? null;
  const co2 = liveData?.co2 ?? latest?.co2 ?? null;
  const sensorCount = [t1, t2, t3].filter((v) => v !== null).length;

  const rangeDays =
    rangeLabel === '24 hours' ? 1 : rangeLabel === '7 days' ? 7 : rangeLabel === '30 days' ? 30 : 60;

  const filteredSamples = useMemo(() => {
    if (!samples.length) return [];
    const endMs = samples[samples.length - 1].timestamp;
    const startMs = endMs - rangeDays * 24 * 60 * 60 * 1000;
    return samples.filter((s) => s.timestamp >= startMs);
  }, [samples, rangeDays]);

  const tempChartSeries = useMemo<ChartLineDef[]>(
    () => [
      { label: 'T1', color: '#E8590C', strokeWidth: 1.4, getValue: (s) => s.t1 },
      { label: 'T2', color: '#1C7ED6', strokeWidth: 1.4, getValue: (s) => s.t2 },
      { label: 'T3', color: '#9C36B5', strokeWidth: 1.4, getValue: (s) => s.t3 },
      { label: 'T(avg)', color: '#2B8A3E', strokeWidth: 2.4, getValue: (s) => s.tavg },
    ],
    []
  );

  const pressureChartSeries = useMemo<ChartLineDef[]>(
    () => [
      { label: 'Sea-level', color: palette.pressure, strokeWidth: 2.1, getValue: (s) => s.sealevel },
    ],
    [palette.pressure]
  );

  const displayedPw =
    usingRemembered && passwordVisible ? savedPasswords[wifiSsid.trim()] ?? '' : passwordInput;

  return (
    <div className="mx-auto grid max-w-[1040px] grid-cols-1 items-start gap-8 lg:grid-cols-[416px_minmax(0,1fr)]">
      {/* Left: Interactive Android Phone Frame */}
      <div className="flex justify-center">
        <div className="relative w-full max-w-[408px] rounded-[42px] border-[6px] border-slate-800 bg-slate-950 p-2 shadow-2xl">
          {/* Android Status Bar */}
          <div className="flex items-center justify-between px-5 pt-1.5 pb-2 font-mono text-[11px] text-slate-300">
            <span>09:41</span>
            <div className="h-3.5 w-16 rounded-full bg-slate-900" />
            <span className="flex items-center gap-1.5">
              <span>{connectedSsid.slice(0, 12)}</span>
              <span className="rounded bg-emerald-500 px-1 text-[9px] font-bold text-slate-950">
                84
              </span>
            </span>
          </div>

          {/* Scrollable Compose Viewport */}
          <div
            className="relative h-[760px] overflow-y-auto rounded-[28px] p-3.5 transition-all duration-200"
            style={{
              background: phoneTokens.bg,
              color: phoneTokens.ink,
              fontFamily: phoneTokens.mono
                ? 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
                : 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
            }}
          >
            {/* Header Row */}
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-lg font-bold tracking-tight">MikeWeather</div>
                <div className="truncate text-[11px]" style={{ color: phoneTokens.muted }}>
                  {statusText}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setThemeDialogOpen(true)}
                  aria-label="Android theme settings"
                  className="flex h-10 w-10 items-center justify-center rounded-full transition-transform active:scale-95"
                  style={{
                    backgroundColor: phoneTokens.cardBg,
                    border: `${phoneTokens.bw} solid ${phoneTokens.border}`,
                    color: phoneTokens.ink,
                  }}
                >
                  <Settings className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSyncNow();
                    setStatusText('Downloaded latest readings');
                  }}
                  disabled={isSyncing}
                  className="rounded-full px-4 py-2 text-xs font-semibold text-white"
                  style={{ backgroundColor: palette.primary }}
                >
                  {isSyncing ? 'Syncing…' : 'Sync'}
                </button>
              </div>
            </div>

            {hostsEspData === false && (
              <div className="mb-3 rounded-2xl bg-rose-100 p-3.5 text-rose-950">
                <div className="text-xs font-bold">Not connected to a weather station Wi-Fi</div>
                <div className="mt-1 text-[11px]">
                  Connected Wi-Fi ({connectedSsid}) does not host http://192.168.4.1/data.
                </div>
                <button
                  type="button"
                  onClick={() => setSwitchDialogOpen(true)}
                  className="mt-2 rounded-full bg-rose-700 px-3.5 py-1.5 text-[11px] font-semibold text-white"
                >
                  Switch Wi-Fi
                </button>
              </div>
            )}

            <div className="space-y-3">
              {/* Top Station Averages Card */}
              <div className="space-y-2.5 p-4" style={cardStyle}>
                <div className="flex items-center justify-between text-[11px]" style={{ color: phoneTokens.muted }}>
                  <span className="font-medium">Station Averages</span>
                  <span>Updated just now</span>
                </div>

                <div className="flex items-end justify-between gap-3">
                  <div className="flex items-baseline font-mono tabular-nums">
                    <span className="text-4xl font-bold leading-none" style={{ color: palette.temp }}>
                      {fmt(tavg, 1)}
                    </span>
                    <span className="ml-1 text-base" style={{ color: phoneTokens.muted }}>
                      °C
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px]" style={{ color: phoneTokens.muted }}>
                      Elevation
                    </div>
                    <div className="font-mono text-sm font-semibold tabular-nums">
                      {Math.round(stationConfig.altitude)} m
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-0.5">
                  <div>
                    <div className="text-[10px]" style={{ color: phoneTokens.muted }}>
                      Avg Humidity
                    </div>
                    <div className="font-mono text-sm font-bold tabular-nums" style={{ color: palette.humidity }}>
                      {fmt(havg, 1)} %
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px]" style={{ color: phoneTokens.muted }}>
                      Avg Pressure
                    </div>
                    <div className="font-mono text-sm font-bold tabular-nums" style={{ color: palette.pressure }}>
                      {fmt(stationPressure, 1)} hPa
                    </div>
                  </div>
                  {co2 !== null && (
                    <div>
                      <div className="text-[10px]" style={{ color: phoneTokens.muted }}>
                        CO₂
                      </div>
                      <div className="font-mono text-sm font-bold tabular-nums text-emerald-600">
                        {fmt(co2, 0)} ppm
                      </div>
                    </div>
                  )}
                </div>

                <div className="text-[10px]" style={{ color: phoneTokens.muted }}>
                  Averaged across {sensorCount} of 3 sensors · Station (uncorrected) pressure
                </div>
              </div>

              {/* 2x2 Individual Sensor Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3" style={cardStyle}>
                  <div className="text-[10px]" style={{ color: phoneTokens.muted }}>
                    Sensor 1 · DHT11
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold tabular-nums" style={{ color: palette.temp }}>
                    {fmt(t1, 1)} °C
                  </div>
                  <div className="font-mono text-sm font-semibold tabular-nums" style={{ color: palette.humidity }}>
                    RH {fmt(h1, 0)} %
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: phoneTokens.border }}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.min(100, Math.max(0, h1 ?? 0))}%`, backgroundColor: palette.humidity }}
                    />
                  </div>
                </div>

                <div className="p-3" style={cardStyle}>
                  <div className="text-[10px]" style={{ color: phoneTokens.muted }}>
                    Sensor 2 · DHT11
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold tabular-nums" style={{ color: palette.temp }}>
                    {fmt(t2, 1)} °C
                  </div>
                  <div className="font-mono text-sm font-semibold tabular-nums" style={{ color: palette.humidity }}>
                    RH {fmt(h2, 0)} %
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: phoneTokens.border }}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.min(100, Math.max(0, h2 ?? 0))}%`, backgroundColor: palette.humidity }}
                    />
                  </div>
                </div>

                <div className="p-3" style={cardStyle}>
                  <div className="text-[10px]" style={{ color: phoneTokens.muted }}>
                    Sensor 3 · BMP180
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold tabular-nums" style={{ color: palette.temp }}>
                    {fmt(t3, 1)} °C
                  </div>
                  <div className="font-mono text-sm font-semibold tabular-nums" style={{ color: palette.pressure }}>
                    {fmt(stationPressure, 1)} hPa
                  </div>
                  <div className="mt-0.5 text-[10px]" style={{ color: phoneTokens.muted }}>
                    Uncorrected pressure
                  </div>
                </div>

                <div className="p-3" style={cardStyle}>
                  <div className="text-[10px]" style={{ color: phoneTokens.muted }}>
                    Sea-Level Pressure
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold tabular-nums" style={{ color: palette.pressure }}>
                    {fmt(sealevel, 1)} hPa
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium">
                    Altitude {Math.round(stationConfig.altitude)} m
                  </div>
                  <div className="truncate text-[10px]" style={{ color: phoneTokens.muted }}>
                    {pressureTrendLabel}
                  </div>
                </div>
              </div>

              {/* History Charts Card */}
              <div className="space-y-3 p-3.5" style={cardStyle}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">History</span>
                  <span className="font-mono text-[10px]" style={{ color: phoneTokens.muted }}>
                    {filteredSamples.length} pts
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['24 hours', '7 days', '30 days', '60 days'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRangeLabel(r)}
                      className="rounded-lg border px-2 py-1 text-[11px] font-medium"
                      style={{
                        borderColor: rangeLabel === r ? palette.primary : phoneTokens.border,
                        backgroundColor: rangeLabel === r ? `${palette.primary}20` : 'transparent',
                      }}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <MultiLineChart
                  title="Temperature · Avg & Sensors"
                  unit="°C"
                  samples={filteredSamples}
                  series={tempChartSeries}
                  rangeDays={rangeDays}
                  mutedColor={phoneTokens.muted}
                  borderColor={phoneTokens.border}
                />
                <MultiLineChart
                  title="Sea-Level Pressure"
                  unit="hPa"
                  samples={filteredSamples}
                  series={pressureChartSeries}
                  rangeDays={rangeDays}
                  mutedColor={phoneTokens.muted}
                  borderColor={phoneTokens.border}
                />
              </div>

              {/* Previously Used Hotspots */}
              <div className="p-3.5" style={cardStyle}>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-semibold">Previously used hotspots</span>
                  <span className="text-xs font-medium" style={{ color: palette.primary }}>
                    Scan
                  </span>
                </div>
                <div className="space-y-2">
                  {knownHotspots.map((spot) => {
                    const scanned = scannedNetworks.find((n) => n.ssid === spot.ssid);
                    const hasPw = Boolean(savedPasswords[spot.ssid]);
                    return (
                      <div key={spot.ssid} className="flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold">{spot.ssid}</div>
                          <div className="truncate text-[10px]" style={{ color: phoneTokens.muted }}>
                            {scanned?.available ? `Available (${scanned.rssiDbm} dBm)` : 'Out of range'}
                            {hasPw ? ' · saved pw' : ''} · {spot.totalReadingsSynced} readings
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleConnect(spot.ssid)}
                          className="shrink-0 text-xs font-semibold"
                          style={{ color: palette.primary }}
                        >
                          {hasPw ? 'Connect' : 'Use'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Wi-Fi Connection with Remembered ******** Password */}
              <div className="space-y-2.5 p-3.5" style={cardStyle}>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">Wi-Fi connection</span>
                  {hasSavedPw && (
                    <button
                      type="button"
                      onClick={() => {
                        setSavedPasswords((prev) => {
                          const next = { ...prev };
                          delete next[wifiSsid.trim()];
                          return next;
                        });
                        setUsingRemembered(false);
                        setPasswordInput('');
                        setStatusText(`Cleared remembered password for ${wifiSsid}`);
                      }}
                      className="text-[11px] font-medium"
                      style={{ color: palette.primary }}
                    >
                      Forget password
                    </button>
                  )}
                </div>

                <div>
                  <div className="mb-1 text-[10px]" style={{ color: phoneTokens.muted }}>
                    Wi-Fi name
                  </div>
                  <input
                    type="text"
                    value={wifiSsid}
                    onChange={(e) => handleSelectSsid(e.target.value)}
                    className="w-full rounded-lg border px-2.5 py-2 text-xs outline-none"
                    style={{
                      backgroundColor: 'transparent',
                      borderColor: phoneTokens.border,
                      color: phoneTokens.ink,
                    }}
                  />
                </div>

                <div>
                  <div className="mb-1 text-[10px]" style={{ color: phoneTokens.muted }}>
                    {usingRemembered ? 'Wi-Fi password (remembered)' : 'Wi-Fi password'}
                  </div>
                  <div
                    className="flex items-center rounded-lg border px-2.5 py-1.5"
                    style={{ borderColor: phoneTokens.border }}
                  >
                    <input
                      type={passwordVisible || usingRemembered ? 'text' : 'password'}
                      value={displayedPw}
                      onChange={(e) => {
                        const incoming = e.target.value;
                        if (usingRemembered) {
                          setUsingRemembered(false);
                          if (passwordVisible) {
                            setPasswordInput(incoming);
                          } else if (incoming.startsWith('********')) {
                            setPasswordInput(incoming.slice(8));
                          } else if (incoming.length < 8) {
                            setPasswordInput('');
                          } else {
                            setPasswordInput(incoming);
                          }
                        } else {
                          setPasswordInput(incoming);
                        }
                      }}
                      className="w-full bg-transparent font-mono text-xs outline-none"
                      style={{ color: phoneTokens.ink }}
                    />
                    <button
                      type="button"
                      onClick={() => setPasswordVisible((v) => !v)}
                      className="ml-2 text-[11px] font-semibold"
                      style={{ color: palette.primary }}
                    >
                      {passwordVisible ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleConnect(wifiSsid)}
                    className="rounded-full px-4 py-2 text-xs font-semibold text-white"
                    style={{ backgroundColor: palette.primary }}
                  >
                    Connect
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusText(`Auto-connect registered for ${wifiSsid}`)}
                    className="rounded-full border px-3 py-2 text-xs font-medium"
                    style={{ borderColor: phoneTokens.border, color: phoneTokens.ink }}
                  >
                    Enable auto-connect
                  </button>
                </div>
              </div>

              {/* Altitude & Clock Sync */}
              <div className="space-y-2 p-3.5" style={cardStyle}>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">Altitude &amp; clock sync</span>
                  <span className="font-mono text-xs font-semibold">
                    {stationConfig.altitude.toFixed(1)} m
                  </span>
                </div>
                <input
                  type="number"
                  step="0.5"
                  value={altInput}
                  onChange={(e) => setAltInput(e.target.value)}
                  className="w-full rounded-lg border px-2.5 py-1.5 font-mono text-xs outline-none"
                  style={{ backgroundColor: 'transparent', borderColor: phoneTokens.border, color: phoneTokens.ink }}
                />
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const val = Number(altInput);
                      if (Number.isFinite(val)) {
                        onSaveAltitude(val);
                        setStatusText(`Saved ${val.toFixed(1)} m & synced clock`);
                      }
                    }}
                    className="rounded-full px-3 py-1.5 text-[11px] font-semibold text-white"
                    style={{ backgroundColor: palette.primary }}
                  >
                    Save &amp; sync
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoSyncCfg((v) => !v)}
                    className="rounded-lg border px-2.5 py-1 text-[11px] font-medium"
                    style={{
                      borderColor: autoSyncCfg ? palette.primary : phoneTokens.border,
                      backgroundColor: autoSyncCfg ? `${palette.primary}1a` : 'transparent',
                    }}
                  >
                    Auto-sync: {autoSyncCfg ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setUseGpsAlt((v) => !v)}
                    className="rounded-lg border px-2.5 py-1 text-[11px] font-medium"
                    style={{
                      borderColor: useGpsAlt ? palette.primary : phoneTokens.border,
                      backgroundColor: useGpsAlt ? `${palette.primary}1a` : 'transparent',
                    }}
                  >
                    GPS: {useGpsAlt ? 'On' : 'Off'}
                  </button>
                </div>
              </div>

              {/* OLED Display Control */}
              <div className="space-y-2 p-3.5" style={cardStyle}>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">OLED display</span>
                  <span className="font-mono text-[11px]" style={{ color: phoneTokens.muted }}>
                    {oledConfig.mode} · {oledConfig.rotation}°
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['all', 'big_temp', 'temp_rh', 'pressure', 'custom', 'off'] as OledMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onUpdateOled({ mode: m, autoCycle: false })}
                      className="rounded-lg border px-2 py-1 text-[11px] font-medium"
                      style={{
                        borderColor: oledConfig.mode === m ? palette.primary : phoneTokens.border,
                        backgroundColor: oledConfig.mode === m ? `${palette.primary}20` : 'transparent',
                      }}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {([0, 90, 180, 270] as OledRotation[]).map((deg) => (
                    <button
                      key={deg}
                      type="button"
                      onClick={() => onUpdateOled({ rotation: deg, flip: deg === 180 })}
                      className="rounded-lg border px-2.5 py-1 font-mono text-[11px] font-medium"
                      style={{
                        borderColor: oledConfig.rotation === deg ? palette.primary : phoneTokens.border,
                        backgroundColor: oledConfig.rotation === deg ? `${palette.primary}20` : 'transparent',
                      }}
                    >
                      {deg}°
                    </button>
                  ))}
                </div>
              </div>

              {/* Background Interval */}
              <div className="space-y-2 p-3.5" style={cardStyle}>
                <div className="text-sm font-semibold">Background interval</div>
                <div className="flex flex-wrap gap-1.5">
                  {[15, 30, 60, 240].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setIntervalMin(m)}
                      className="rounded-lg border px-2.5 py-1 text-[11px] font-medium"
                      style={{
                        borderColor: intervalMin === m ? palette.primary : phoneTokens.border,
                        backgroundColor: intervalMin === m ? `${palette.primary}20` : 'transparent',
                      }}
                    >
                      {m < 60 ? `${m} min` : `${m / 60} h`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* In-Phone Android Theme Picker Dialog */}
            {themeDialogOpen && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/55 p-3">
                <div
                  className="max-h-[90%] w-full overflow-y-auto rounded-2xl p-4 shadow-xl"
                  style={{ backgroundColor: phoneTokens.cardBg, color: phoneTokens.ink, border: `1px solid ${phoneTokens.border}` }}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-sm font-bold">Theme &amp; Colour Style</span>
                    <button
                      type="button"
                      onClick={() => setThemeDialogOpen(false)}
                      className="text-xs font-semibold"
                      style={{ color: palette.primary }}
                    >
                      Done
                    </button>
                  </div>

                  <div className="mb-2 text-[11px] font-semibold">Mode</div>
                  <div className="mb-3 flex gap-1.5">
                    {(['system', 'light', 'dark'] as ColorMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setColorMode(m)}
                        className="rounded-lg border px-2.5 py-1 text-[11px] font-medium capitalize"
                        style={{
                          borderColor: colorMode === m ? palette.primary : phoneTokens.border,
                          backgroundColor: colorMode === m ? `${palette.primary}22` : 'transparent',
                        }}
                      >
                        {m}
                      </button>
                    ))}
                  </div>

                  <div className="mb-2 text-[11px] font-semibold">Visual Theme</div>
                  <div className="mb-3 space-y-1.5">
                    {ANDROID_THEMES.map((t) => {
                      const active = t.id === styleId;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setStyleId(t.id)}
                          className="flex w-full items-center justify-between rounded-xl border px-2.5 py-2 text-left"
                          style={{
                            borderColor: active ? palette.primary : phoneTokens.border,
                            backgroundColor: active ? `${palette.primary}1a` : 'transparent',
                          }}
                        >
                          <div>
                            <div className="text-xs font-semibold">{t.name}</div>
                            <div className="text-[10px]" style={{ color: phoneTokens.muted }}>
                              {t.subtitle}
                            </div>
                          </div>
                          {active && (
                            <span className="text-[10px] font-bold" style={{ color: palette.primary }}>
                              Active
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mb-2 text-[11px] font-semibold">Colour Palette</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ANDROID_PALETTES.map((p) => {
                      const active = p.id === paletteId;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setPaletteId(p.id)}
                          className="flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-[11px]"
                          style={{
                            borderColor: active ? p.primary : phoneTokens.border,
                          }}
                        >
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full"
                            style={{ background: `linear-gradient(135deg,${p.primary},${p.secondary})` }}
                          />
                          <span className="truncate font-medium">{p.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* In-Phone Android Switch Wi-Fi Dialog */}
            {switchDialogOpen && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/55 p-4">
                <div
                  className="w-full rounded-2xl p-4 shadow-xl"
                  style={{ backgroundColor: phoneTokens.cardBg, color: phoneTokens.ink, border: `1px solid ${phoneTokens.border}` }}
                >
                  <div className="text-sm font-bold">Switch Wi-Fi to Weather Station?</div>
                  <div className="mt-1.5 text-xs" style={{ color: phoneTokens.muted }}>
                    The current Wi-Fi does not host http://192.168.4.1/data.
                  </div>
                  <div className="mt-3 space-y-2">
                    {knownHotspots.map((spot) => {
                      const hasPw = Boolean(savedPasswords[spot.ssid]);
                      return (
                        <div key={spot.ssid} className="flex items-center justify-between text-xs">
                          <div>
                            <div className="font-semibold">{spot.ssid}</div>
                            <div className="text-[10px]" style={{ color: phoneTokens.muted }}>
                              {hasPw ? 'Password saved (********)' : 'Password required once'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSwitchDialogOpen(false);
                              handleConnect(spot.ssid);
                            }}
                            className="font-semibold"
                            style={{ color: palette.primary }}
                          >
                            {hasPw ? 'Connect' : 'Select'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-4 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setSwitchDialogOpen(false)}
                      className="px-3 py-1.5 text-xs font-medium"
                      style={{ color: phoneTokens.muted }}
                    >
                      Not now
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSwitchDialogOpen(false);
                        handleConnect(knownHotspots[0]?.ssid || 'MikeWeather');
                      }}
                      className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-white"
                      style={{ backgroundColor: palette.primary }}
                    >
                      Switch Wi-Fi
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right: Compact Android Design & Simulator Workbench */}
      <aside className="space-y-5">
        <section className="mw-card space-y-3 p-5">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Android APK Design Studio</h1>
            <p className="mw-muted mt-1 text-xs leading-relaxed">
              Live preview of <code className="font-mono">MainActivity.kt</code> and{' '}
              <code className="font-mono">WeatherTheme.kt</code> connected to the simulated ESP-12e.
              Any layout or styling changes we make here will be synced directly into the Android
              project for your GitHub APK build.
            </p>
          </div>

          <div className="mw-muted flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span>Theme: {activeThemeSpec.name}</span>
            <span aria-hidden="true">·</span>
            <span>Palette: {palette.name}</span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">Mode: {colorMode}</span>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => setThemeDialogOpen(true)}
              className="mw-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium whitespace-nowrap"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Theme Picker</span>
            </button>
            <button
              type="button"
              onClick={() => setSwitchDialogOpen(true)}
              className="mw-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium whitespace-nowrap"
            >
              <Wifi className="h-3.5 w-3.5" />
              <span>Switch Wi-Fi Dialog</span>
            </button>
          </div>
        </section>

        <section className="mw-card space-y-3 p-5">
          <div>
            <h2 className="text-sm font-semibold">ESP-12e Test Scenarios</h2>
            <p className="mw-muted mt-0.5 text-xs">
              Network: <span className="font-mono font-medium">{connectedSsid}</span>
              {' · '}
              {hostsEspData === false ? 'No /data endpoint' : 'Hosting /data'}
              {simEspSeq !== null ? ` · Seq #${simEspSeq}` : ''}
              {' · '}
              {samples.length} stored
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {hostsEspData === false ? (
              <button
                type="button"
                onClick={() => {
                  const primary = knownHotspots[0];
                  if (primary) onSwitchHotspot(primary);
                }}
                className="mw-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap"
              >
                <Wifi className="h-3.5 w-3.5" />
                <span>Reconnect MikeWeather</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSimulateNonEspWifi}
                className="mw-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap"
              >
                <WifiOff className="h-3.5 w-3.5" />
                <span>Test Non-ESP Wi-Fi</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onSimulateGap(120)}
              className="mw-btn-secondary px-3 py-1.5 text-xs font-medium whitespace-nowrap"
            >
              +2h Offline Gap
            </button>
            <button
              type="button"
              onClick={() => onSimulateGap(1080)}
              className="mw-btn-secondary px-3 py-1.5 text-xs font-medium whitespace-nowrap"
            >
              +18h Gap
            </button>
            <button
              type="button"
              onClick={onSimulateReboot}
              className="mw-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>ESP Reboot</span>
            </button>
          </div>
        </section>

        <section className="mw-card space-y-3 p-5">
          <div>
            <h2 className="text-sm font-semibold">Live Station OLED Mirror</h2>
            <p className="mw-muted mt-0.5 text-xs">
              Tap the OLED controls inside the Android phone preview to verify mode and 0° / 90° /
              180° / 270° rotation live.
            </p>
          </div>
          <OledHardwareMirror
            oledConfig={oledConfig}
            tavg={tavg}
            h1={h1}
            sealevel={sealevel}
          />
        </section>
      </aside>
    </div>
  );
};
