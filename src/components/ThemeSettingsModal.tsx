import React, { useEffect } from 'react';
import { Check, Monitor, Moon, RotateCcw, Sun, X } from 'lucide-react';
import {
  ACCENT_PALETTES,
  DEFAULT_APPEARANCE,
  THEME_STYLES,
  type AccentPaletteId,
  type AppearanceSettings,
  type ColorMode,
  type ThemeStyleId,
} from '../lib/themeConfig';

interface ThemeSettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: AppearanceSettings;
  onChange: (next: AppearanceSettings) => void;
}

const ThemePreviewGraphic: React.FC<{ styleId: ThemeStyleId; swatches: [string, string, string] }> = ({
  styleId,
  swatches,
}) => {
  const [c1, c2, c3] = swatches;
  switch (styleId) {
    case 'google-2026':
      return (
        <div
          className="relative h-12 w-full overflow-hidden rounded-lg border border-indigo-200/70 p-2"
          style={{
            background:
              'radial-gradient(circle at 12% 15%, rgba(66,133,244,0.28), transparent 60%), radial-gradient(circle at 88% 20%, rgba(234,67,53,0.22), transparent 55%), #f7f9ff',
          }}
        >
          <div className="flex items-center justify-between">
            <span
              className="h-3.5 w-11 rounded-full"
              style={{ background: `linear-gradient(135deg, ${c1}, ${c3}, ${c2})` }}
            />
            <span className="h-2.5 w-7 rounded-full bg-white/90 shadow-xs" />
          </div>
          <div className="mt-2 h-2 w-16 rounded-full bg-slate-900/15" />
        </div>
      );

    case 'material-you':
      return (
        <div
          className="h-12 w-full rounded-xl p-2"
          style={{ backgroundColor: `${c1}1a`, border: `1px solid ${c1}35` }}
        >
          <div className="flex items-center justify-between">
            <span className="h-4 w-12 rounded-full" style={{ backgroundColor: c1 }} />
            <span className="h-3.5 w-8 rounded-full" style={{ backgroundColor: `${c1}30` }} />
          </div>
          <div className="mt-2 h-2 w-14 rounded-full" style={{ backgroundColor: `${c1}45` }} />
        </div>
      );

    case 'minimalist-line':
      return (
        <div className="h-12 w-full rounded-xs border-[1.5px] border-zinc-900 bg-white p-2 dark:border-zinc-200 dark:bg-zinc-950">
          <div className="flex items-center justify-between">
            <span
              className="h-3.5 w-11 rounded-xs border-[1.5px]"
              style={{ borderColor: c1 }}
            />
            <span className="h-2.5 w-7 rounded-xs border border-zinc-400" />
          </div>
          <div className="mt-2 h-[1.5px] w-16 bg-zinc-900 dark:bg-zinc-200" />
        </div>
      );

    case 'flat-crisp':
      return (
        <div
          className="h-12 w-full rounded-lg border-2 border-slate-300 bg-white p-2"
          style={{ boxShadow: '0 3px 0 0 #cbd5e1' }}
        >
          <div className="flex items-center gap-1.5">
            <span
              className="h-4 w-8 rounded-xs"
              style={{ backgroundColor: c1, boxShadow: '0 2px 0 0 rgba(15,23,42,0.22)' }}
            />
            <span
              className="h-4 w-5 rounded-xs"
              style={{ backgroundColor: c2, boxShadow: '0 2px 0 0 rgba(15,23,42,0.22)' }}
            />
            <span
              className="h-4 w-5 rounded-xs"
              style={{ backgroundColor: c3, boxShadow: '0 2px 0 0 rgba(15,23,42,0.22)' }}
            />
          </div>
          <div className="mt-2 h-1.5 w-14 bg-slate-300" />
        </div>
      );

    case 'tactile-3d':
      return (
        <div
          className="h-12 w-full rounded-2xl p-2"
          style={{
            background: 'linear-gradient(145deg, #f6f8fc 0%, #dfe6f0 100%)',
            boxShadow:
              '4px 5px 10px rgba(148,163,184,0.45), -3px -3px 8px rgba(255,255,255,0.95), inset 0 1px 1px #ffffff',
          }}
        >
          <div className="flex items-center justify-between">
            <span
              className="h-4 w-11 rounded-full"
              style={{
                backgroundColor: c1,
                boxShadow:
                  '2px 3px 6px rgba(15,23,42,0.26), inset 0 2px 2px rgba(255,255,255,0.42), inset 0 -2px 3px rgba(0,0,0,0.22)',
              }}
            />
            <span
              className="h-4 w-4 rounded-full"
              style={{
                backgroundColor: c2,
                boxShadow: 'inset 0 2px 2px rgba(255,255,255,0.45), 1px 2px 4px rgba(15,23,42,0.25)',
              }}
            />
          </div>
          <div className="mt-2 h-1.5 w-14 rounded-full bg-slate-400/40" />
        </div>
      );

    case 'retro-vintage':
      return (
        <div
          className="h-12 w-full rounded-xs border-2 border-[#3b2f23] bg-[#fbf6e8] p-2"
          style={{ boxShadow: '3px 3px 0 0 #3b2f23' }}
        >
          <div className="flex items-center justify-between">
            <span
              className="h-3.5 w-11 rounded-xs border border-[#2a2118]"
              style={{ backgroundColor: c1, boxShadow: '1.5px 1.5px 0 0 #2a2118' }}
            />
            <span className="font-mono text-[9px] font-bold text-[#3b2f23]">1978</span>
          </div>
          <div className="mt-2 h-1.5 w-16 bg-[#3b2f23]/30" />
        </div>
      );
  }
};

export const ThemeSettingsModal: React.FC<ThemeSettingsModalProps> = ({
  open,
  onClose,
  settings,
  onChange,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activePalette =
    ACCENT_PALETTES.find((p) => p.id === settings.accent) ?? ACCENT_PALETTES[0];

  const setMode = (colorMode: ColorMode) => onChange({ ...settings, colorMode });
  const setStyle = (themeStyle: ThemeStyleId) => onChange({ ...settings, themeStyle });
  const setAccent = (accent: AccentPaletteId) => onChange({ ...settings, accent });

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="theme-settings-title"
      onClick={onClose}
    >
      <div
        className="mw-card flex h-full w-full max-w-md flex-col overflow-hidden rounded-none! border-y-0! border-r-0! sm:m-3 sm:h-[calc(100%-1.5rem)] sm:rounded-[var(--mw-radius)]! sm:border!"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mw-divider flex items-center justify-between border-b px-5 py-4">
          <div>
            <h2 id="theme-settings-title" className="text-base font-semibold tracking-tight">
              Theme & Colour Settings
            </h2>
            <p className="mw-muted text-xs">
              Changes apply live across telemetry cards, buttons, and charts
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close theme settings"
            className="mw-btn-secondary inline-flex h-9 w-9 items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {/* Appearance Mode */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold">Appearance</div>
            <div className="mw-segmented grid grid-cols-3 gap-1 p-1">
              {(
                [
                  { id: 'light', label: 'Light', icon: Sun },
                  { id: 'dark', label: 'Dark', icon: Moon },
                  { id: 'system', label: 'System', icon: Monitor },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMode(id)}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                    settings.colorMode === id ? 'mw-segmented-active' : 'mw-muted hover:opacity-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 6 Theme Styles */}
          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold">Theme Style</span>
              <span className="mw-muted text-[11px]">6 visual systems</span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {THEME_STYLES.map((style) => {
                const selected = settings.themeStyle === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => setStyle(style.id)}
                    aria-pressed={selected}
                    className={`flex flex-col items-start gap-2 rounded-xl border p-3 text-left transition-all ${
                      selected
                        ? 'border-[var(--mw-primary)] ring-2 ring-[var(--mw-primary)]/25'
                        : 'mw-divider hover:border-[var(--mw-primary)]/50'
                    }`}
                    style={{ backgroundColor: 'var(--mw-surface-muted)' }}
                  >
                    <ThemePreviewGraphic
                      styleId={style.id}
                      swatches={activePalette.swatches}
                    />
                    <div className="w-full space-y-0.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold leading-snug">{style.name}</span>
                        {selected && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-[var(--mw-primary)]" />
                        )}
                      </div>
                      <p className="mw-muted text-[11px] leading-snug">{style.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Colour Palette */}
          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold">Colour Palette</span>
              <span className="mw-muted text-[11px]">Updates accents & Material You tint</span>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {ACCENT_PALETTES.map((palette) => {
                const selected = settings.accent === palette.id;
                return (
                  <button
                    key={palette.id}
                    type="button"
                    onClick={() => setAccent(palette.id)}
                    aria-pressed={selected}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                      selected
                        ? 'border-[var(--mw-primary)] ring-2 ring-[var(--mw-primary)]/25'
                        : 'mw-divider hover:border-[var(--mw-primary)]/50'
                    }`}
                    style={{ backgroundColor: 'var(--mw-surface-muted)' }}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex items-center -space-x-1">
                        {palette.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="inline-block h-4 w-4 rounded-full border border-white/80 dark:border-slate-900"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      <span className="text-xs font-medium">{palette.name}</span>
                    </div>
                    {selected && <Check className="h-4 w-4 text-[var(--mw-primary)]" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mw-divider flex items-center justify-between border-t px-5 py-3.5">
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_APPEARANCE })}
            className="mw-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Defaults</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="mw-btn-primary px-4 py-2 text-xs font-medium whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
