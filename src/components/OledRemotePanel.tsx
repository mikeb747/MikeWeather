import React, { useEffect, useState } from 'react';
import { Contrast, Monitor, Moon, RefreshCw, Repeat, RotateCw } from 'lucide-react';
import type { EspDataPayload, OledConfig, OledMode, OledRotation } from '../types/weather';

interface OledRemotePanelProps {
  config: OledConfig;
  liveData: EspDataPayload | null;
  disabled: boolean;
  isSaving: boolean;
  statusMessage: string | null;
  onUpdateConfig: (next: Partial<OledConfig>) => void;
  onRefreshOled: () => void;
}

const OLED_MODES: Array<{ id: OledMode; label: string; hint: string }> = [
  { id: 'all', label: 'All Sensors', hint: 'Classic 5-line readout + AP IP' },
  { id: 'big_temp', label: 'Big Temp', hint: 'Large average temperature' },
  { id: 'temp_rh', label: 'Temp & RH', hint: 'Large avg temp + humidity' },
  { id: 'pressure', label: 'Barometer', hint: 'Sea-level & station hPa' },
  { id: 'custom', label: 'Custom Note', hint: '2 custom lines + sensor footer' },
  { id: 'off', label: 'Screen Off', hint: 'Sleep display to prevent burn-in' },
];

const ROTATION_OPTIONS: Array<{ deg: OledRotation; label: string; aspect: string }> = [
  { deg: 0, label: '0°', aspect: '128×64' },
  { deg: 90, label: '90°', aspect: '64×128' },
  { deg: 180, label: '180°', aspect: '128×64' },
  { deg: 270, label: '270°', aspect: '64×128' },
];

const CYCLE_ORDER: OledMode[] = ['all', 'big_temp', 'temp_rh', 'pressure'];

function fmt(v: number | null | undefined, dec: number): string {
  return typeof v === 'number' && Number.isFinite(v) ? v.toFixed(dec) : '--';
}

export const OledRemotePanel: React.FC<OledRemotePanelProps> = ({
  config,
  liveData,
  disabled,
  isSaving,
  statusMessage,
  onUpdateConfig,
  onRefreshOled,
}) => {
  const [draftLine1, setDraftLine1] = useState(config.line1);
  const [draftLine2, setDraftLine2] = useState(config.line2);
  const [cycleIdx, setCycleIdx] = useState(0);

  useEffect(() => {
    setDraftLine1(config.line1);
    setDraftLine2(config.line2);
  }, [config.line1, config.line2]);

  useEffect(() => {
    if (!config.autoCycle || config.mode === 'off') {
      setCycleIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setCycleIdx((idx) => (idx + 1) % CYCLE_ORDER.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [config.autoCycle, config.mode]);

  const previewMode: OledMode =
    config.autoCycle && config.mode !== 'off' ? CYCLE_ORDER[cycleIdx] : config.mode;
  const isPortrait = config.rotation === 90 || config.rotation === 270;

  const hAvg =
    liveData && liveData.h1 !== null && liveData.h2 !== null
      ? Math.round((liveData.h1 + liveData.h2) / 2)
      : liveData?.h1 ?? liveData?.h2 ?? null;

  const handleSaveCustomText = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateConfig({
      mode: 'custom',
      line1: draftLine1.slice(0, 20),
      line2: draftLine2.slice(0, 20),
    });
  };

  const oledSurfaceStyle: React.CSSProperties = {
    backgroundColor:
      previewMode === 'off' ? '#020408' : config.invert ? '#dff6ff' : '#040914',
    color: previewMode === 'off' ? '#1e293b' : config.invert ? '#040914' : '#7ce8ff',
    opacity: config.dim && previewMode !== 'off' ? 0.55 : 1,
    transform: config.rotation === 180 ? 'rotate(180deg)' : 'none',
  };

  return (
    <section
      id="oled-control"
      aria-label="SSD1306 OLED Display Remote Control"
      className="mw-card scroll-mt-20 p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h2 className="text-base font-semibold tracking-tight">
              ESP-12e OLED Display Control
            </h2>
            <span
              className="font-mono text-xs font-medium"
              style={{ color: config.attached ? 'var(--mw-sync)' : 'var(--mw-ink-muted)' }}
            >
              {config.attached
                ? `● SSD1306 ${isPortrait ? '64×128' : '128×64'} · ${config.rotation}° (0x3C)`
                : 'No OLED detected'}
            </span>
          </div>
          <p className="mw-muted mt-0.5 text-xs">
            Choose what is rendered and how it is rotated on the OLED via{' '}
            <code className="font-mono">POST /oled</code> (persisted in ESP EEPROM)
          </p>
        </div>

        <button
          type="button"
          onClick={onRefreshOled}
          disabled={disabled || isSaving}
          className="mw-btn-secondary inline-flex items-center gap-1.5 self-start px-3 py-1.5 text-xs font-medium whitespace-nowrap disabled:opacity-45 sm:self-center"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isSaving ? 'animate-spin' : ''}`} />
          <span>Read OLED State</span>
        </button>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Live 128x64 / 64x128 Monochrome OLED Preview */}
        <div className="flex flex-col items-center justify-center lg:col-span-5">
          <div
            className={`rounded-xl border-2 border-slate-700 bg-slate-950 p-3 shadow-inner transition-all duration-200 ${
              isPortrait ? 'w-full max-w-[188px]' : 'w-full max-w-[320px]'
            }`}
          >
            <div className="mb-2 flex items-center justify-between gap-2 font-mono text-[10px] text-slate-400">
              <span>
                {isPortrait ? '64×128' : '128×64'} · {config.rotation}°
              </span>
              <span className="truncate">
                {config.autoCycle && config.mode !== 'off'
                  ? `AUTO (${previewMode.toUpperCase()})`
                  : previewMode.toUpperCase()}
              </span>
            </div>

            <div
              className={`relative flex w-full flex-col justify-between overflow-hidden rounded-sm border border-slate-800 font-mono transition-all duration-200 ${
                isPortrait ? 'aspect-1/2 px-2.5 py-2.5' : 'aspect-2/1 px-3 py-2'
              }`}
              style={oledSurfaceStyle}
            >
              {previewMode === 'off' ? (
                <div className="m-auto text-center text-[11px] tracking-wider uppercase text-slate-600">
                  Display sleeping
                </div>
              ) : isPortrait ? (
                /* 64x128 Portrait Layouts (90° & 270°) matching MikeWeather.ino */
                previewMode === 'big_temp' ? (
                  <>
                    <div className="text-[10px] tracking-wider opacity-85">AVG TEMP</div>
                    <div>
                      <div className="text-2xl font-bold leading-none tabular-nums">
                        {fmt(liveData?.tavg, 1)}
                      </div>
                      <div className="mt-0.5 text-[10px] opacity-85">deg C</div>
                    </div>
                    <div className="space-y-1 border-t border-current/40 pt-2 text-[11px] tabular-nums">
                      <div>RH:{fmt(hAvg, 0)}%</div>
                      <div>{fmt(liveData?.sealevel, 1)}</div>
                      <div className="text-[10px] opacity-80">hPa</div>
                    </div>
                  </>
                ) : previewMode === 'temp_rh' ? (
                  <>
                    <div>
                      <div className="text-[10px] opacity-85">TEMP</div>
                      <div className="text-2xl font-bold leading-tight tabular-nums">
                        {fmt(liveData?.tavg, 1)}
                      </div>
                      <div className="text-[10px] opacity-80">deg C</div>
                    </div>
                    <div className="border-t border-current/40 pt-2">
                      <div className="text-[10px] opacity-85">HUMIDITY</div>
                      <div className="text-2xl font-bold leading-tight tabular-nums">
                        {fmt(hAvg, 0)}%
                      </div>
                      <div className="mt-1 text-[10px] tabular-nums opacity-85">
                        1:{fmt(liveData?.h1, 0)}% 2:{fmt(liveData?.h2, 0)}%
                      </div>
                    </div>
                  </>
                ) : previewMode === 'pressure' ? (
                  <>
                    <div>
                      <div className="text-[10px] opacity-85">SEA-LEVEL</div>
                      <div className="text-2xl font-bold leading-tight tabular-nums">
                        {fmt(liveData?.sealevel, 0)}
                      </div>
                      <div className="text-[10px] tabular-nums opacity-85">
                        {fmt(liveData?.sealevel, 1)} hPa
                      </div>
                    </div>
                    <div className="space-y-1.5 border-t border-current/40 pt-2 text-[10px] tabular-nums">
                      <div>
                        <div className="opacity-75">STATION</div>
                        <div>{fmt(liveData?.pressure, 1)}hPa</div>
                      </div>
                      <div>
                        <div className="opacity-75">BMP TEMP</div>
                        <div>{fmt(liveData?.t3, 1)} C</div>
                      </div>
                    </div>
                  </>
                ) : previewMode === 'custom' ? (
                  <>
                    <div className="space-y-2 text-[11px] break-words">
                      <div className="font-semibold">{draftLine1 || 'MikeWeather'}</div>
                      <div className="opacity-90">{draftLine2 || ' '}</div>
                    </div>
                    <div className="space-y-0.5 border-t border-current/40 pt-2 text-[10px] tabular-nums">
                      <div>T:{fmt(liveData?.tavg, 1)}C</div>
                      <div>H:{fmt(hAvg, 0)}%</div>
                      <div>{fmt(liveData?.sealevel, 0)}hPa</div>
                    </div>
                  </>
                ) : (
                  <div className="flex h-full flex-col justify-between text-[11px] leading-tight tabular-nums">
                    <div>T1:{fmt(liveData?.t1, 1)}C</div>
                    <div>T2:{fmt(liveData?.t2, 1)}C</div>
                    <div>T3:{fmt(liveData?.t3, 1)}C</div>
                    <div>AVG:{fmt(liveData?.tavg, 1)}C</div>
                    <div className="border-t border-current/40 pt-1">RH1:{fmt(liveData?.h1, 0)}%</div>
                    <div>RH2:{fmt(liveData?.h2, 0)}%</div>
                    <div>{fmt(liveData?.pressure, 1)}hPa</div>
                    <div className="text-[10px] opacity-80">192.168.4</div>
                  </div>
                )
              ) : /* 128x64 Landscape Layouts (0° & 180°) */
              previewMode === 'big_temp' ? (
                <>
                  <div className="text-[10px] tracking-wider opacity-85">AVG TEMPERATURE</div>
                  <div className="text-3xl font-bold leading-none tracking-tight tabular-nums">
                    {fmt(liveData?.tavg, 1)}C
                  </div>
                  <div className="flex justify-between text-[10px] tabular-nums opacity-90">
                    <span>RH:{fmt(hAvg, 0)}%</span>
                    <span>{fmt(liveData?.sealevel, 1)}hPa</span>
                  </div>
                </>
              ) : previewMode === 'temp_rh' ? (
                <>
                  <div className="text-xl font-bold leading-tight tabular-nums">
                    T {fmt(liveData?.tavg, 1)}C
                  </div>
                  <div className="text-xl font-bold leading-tight tabular-nums">
                    H {fmt(hAvg, 0)}%
                  </div>
                  <div className="text-[10px] tabular-nums opacity-90">
                    RH1:{fmt(liveData?.h1, 0)}% RH2:{fmt(liveData?.h2, 0)}%
                  </div>
                </>
              ) : previewMode === 'pressure' ? (
                <>
                  <div className="text-[10px] tracking-wider opacity-85">SEA-LEVEL PRESSURE</div>
                  <div className="text-xl font-bold leading-tight tabular-nums">
                    {fmt(liveData?.sealevel, 1)}{' '}
                    <span className="text-xs font-normal">hPa</span>
                  </div>
                  <div className="space-y-0.5 text-[10px] tabular-nums opacity-90">
                    <div>Station: {fmt(liveData?.pressure, 1)} hPa</div>
                    <div>BMP Temp: {fmt(liveData?.t3, 1)} C</div>
                  </div>
                </>
              ) : previewMode === 'custom' ? (
                <>
                  <div className="truncate text-xs font-semibold">
                    {draftLine1 || 'MikeWeather'}
                  </div>
                  <div className="truncate text-xs opacity-90">{draftLine2 || ' '}</div>
                  <div className="border-t border-current/40 pt-1 text-[10px] tabular-nums">
                    {fmt(liveData?.tavg, 1)}C &nbsp;{fmt(hAvg, 0)}% &nbsp;
                    {fmt(liveData?.sealevel, 0)}hPa
                  </div>
                </>
              ) : (
                <div className="flex h-full flex-col justify-between text-[11px] leading-tight tabular-nums">
                  <div>
                    T1:{fmt(liveData?.t1, 1)} T2:{fmt(liveData?.t2, 1)}
                  </div>
                  <div>
                    T3:{fmt(liveData?.t3, 1)} Tavg:{fmt(liveData?.tavg, 1)}
                  </div>
                  <div>
                    RH1:{fmt(liveData?.h1, 0)}% RH2:{fmt(liveData?.h2, 0)}%
                  </div>
                  <div>{fmt(liveData?.pressure, 1)}hPa</div>
                  <div className="opacity-80">192.168.4.1</div>
                </div>
              )}
            </div>

            <div className="mt-1.5 flex items-center justify-between font-mono text-[9px] text-slate-500">
              <span>
                {config.rotation === 90
                  ? 'Pins on left (CW 90°)'
                  : config.rotation === 270
                    ? 'Pins on right (CCW 270°)'
                    : config.rotation === 180
                      ? 'Mounted inverted (180°)'
                      : 'Pins on top (0°)'}
              </span>
              <span>I2C 0x3C</span>
            </div>
          </div>

          {statusMessage && (
            <div className="mw-muted mt-2 text-center font-mono text-[11px]">{statusMessage}</div>
          )}
        </div>

        {/* Mode, Rotation & Hardware Controls */}
        <div className="space-y-4 lg:col-span-7">
          <div>
            <div className="mb-2 text-xs font-semibold">Screen Layout</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {OLED_MODES.map((m) => {
                const active = config.mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={disabled || isSaving}
                    onClick={() => onUpdateConfig({ mode: m.id })}
                    className={`flex flex-col items-start gap-0.5 px-3 py-2 text-left transition-all disabled:opacity-45 ${
                      active ? 'mw-btn-primary' : 'mw-btn-secondary'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap">
                      <Monitor className="h-3 w-3 shrink-0" />
                      <span>{m.label}</span>
                    </span>
                    <span className="text-[10px] opacity-80">{m.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-semibold">Screen Rotation</div>
            <div className="grid grid-cols-4 gap-2">
              {ROTATION_OPTIONS.map((opt) => {
                const active = config.rotation === opt.deg;
                return (
                  <button
                    key={opt.deg}
                    type="button"
                    disabled={disabled || isSaving}
                    onClick={() => onUpdateConfig({ rotation: opt.deg, flip: opt.deg === 180 })}
                    className={`flex flex-col items-center gap-0.5 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-all disabled:opacity-45 ${
                      active ? 'mw-btn-primary' : 'mw-btn-secondary'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1 font-mono font-semibold">
                      <RotateCw className="h-3 w-3 shrink-0" />
                      <span>{opt.label}</span>
                    </span>
                    <span className="font-mono text-[10px] opacity-80">{opt.aspect}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-semibold">Hardware Display Options</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={disabled || isSaving}
                onClick={() => onUpdateConfig({ autoCycle: !config.autoCycle })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap disabled:opacity-45 ${
                  config.autoCycle ? 'mw-btn-primary' : 'mw-btn-secondary'
                }`}
              >
                <Repeat className="h-3.5 w-3.5" />
                <span>Auto-Cycle (5s)</span>
              </button>

              <button
                type="button"
                disabled={disabled || isSaving}
                onClick={() => onUpdateConfig({ dim: !config.dim })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap disabled:opacity-45 ${
                  config.dim ? 'mw-btn-primary' : 'mw-btn-secondary'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>Dim Night Mode</span>
              </button>

              <button
                type="button"
                disabled={disabled || isSaving}
                onClick={() => onUpdateConfig({ invert: !config.invert })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap disabled:opacity-45 ${
                  config.invert ? 'mw-btn-primary' : 'mw-btn-secondary'
                }`}
              >
                <Contrast className="h-3.5 w-3.5" />
                <span>Invert Colours</span>
              </button>
            </div>
          </div>

          {config.mode === 'custom' && (
            <form
              onSubmit={handleSaveCustomText}
              className="mw-divider grid grid-cols-1 gap-3 border-t pt-3 sm:grid-cols-12"
            >
              <div className="sm:col-span-5">
                <label htmlFor="oled-line-1" className="mw-muted mb-1 block text-xs font-medium">
                  Line 1 (max 20 chars)
                </label>
                <input
                  id="oled-line-1"
                  type="text"
                  maxLength={20}
                  value={draftLine1}
                  onChange={(e) => setDraftLine1(e.target.value)}
                  className="mw-input w-full px-3 py-1.5 font-mono text-xs"
                />
              </div>
              <div className="sm:col-span-5">
                <label htmlFor="oled-line-2" className="mw-muted mb-1 block text-xs font-medium">
                  Line 2 (max 20 chars)
                </label>
                <input
                  id="oled-line-2"
                  type="text"
                  maxLength={20}
                  value={draftLine2}
                  onChange={(e) => setDraftLine2(e.target.value)}
                  className="mw-input w-full px-3 py-1.5 font-mono text-xs"
                />
              </div>
              <div className="flex items-end sm:col-span-2">
                <button
                  type="submit"
                  disabled={disabled || isSaving}
                  className="mw-btn-primary w-full px-3 py-1.5 text-xs font-medium whitespace-nowrap disabled:opacity-45"
                >
                  Apply
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};
