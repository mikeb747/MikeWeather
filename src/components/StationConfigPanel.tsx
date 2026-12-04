import React, { useEffect, useState } from 'react';
import { Clock, Compass, Mountain, RefreshCw } from 'lucide-react';
import type { StationConfig } from '../types/weather';

interface StationConfigPanelProps {
  config: StationConfig;
  savedAltitude: number;
  autoSyncOnConnect: boolean;
  disabled: boolean;
  isSaving: boolean;
  statusMessage: string | null;
  onSaveAltitude: (meters: number) => void;
  onSyncClockNow: () => void;
  onToggleAutoSync: (enabled: boolean) => void;
  onRefreshConfig: () => void;
}

function formatEpoch(epochSec: number | null): string {
  if (!epochSec) return 'Not synced yet';
  try {
    return new Date(epochSec * 1000).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return `${epochSec}`;
  }
}

export const StationConfigPanel: React.FC<StationConfigPanelProps> = ({
  config,
  savedAltitude,
  autoSyncOnConnect,
  disabled,
  isSaving,
  statusMessage,
  onSaveAltitude,
  onSyncClockNow,
  onToggleAutoSync,
  onRefreshConfig,
}) => {
  const [draftAlt, setDraftAlt] = useState<string>(savedAltitude.toFixed(1));
  const [gpsBusy, setGpsBusy] = useState<boolean>(false);
  const [gpsNote, setGpsNote] = useState<string | null>(null);

  useEffect(() => {
    setDraftAlt(savedAltitude.toFixed(1));
  }, [savedAltitude]);

  const parsedDraft = Number(draftAlt);
  const draftValid =
    draftAlt.trim() !== '' &&
    Number.isFinite(parsedDraft) &&
    parsedDraft >= -500 &&
    parsedDraft <= 9000;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftValid) return;
    setGpsNote(null);
    onSaveAltitude(parsedDraft);
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsNote('Browser geolocation is unavailable — enter your elevation in metres manually.');
      return;
    }
    setGpsBusy(true);
    setGpsNote('Requesting device GPS altitude…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsBusy(false);
        const alt = pos.coords.altitude;
        if (typeof alt === 'number' && Number.isFinite(alt)) {
          const rounded = Math.round(alt * 10) / 10;
          setDraftAlt(rounded.toFixed(1));
          setGpsNote(
            `GPS altitude ${rounded.toFixed(1)} m${
              pos.coords.altitudeAccuracy ? ` (±${Math.round(pos.coords.altitudeAccuracy)} m)` : ''
            }`
          );
          onSaveAltitude(rounded);
        } else {
          setGpsNote(
            'This device returned coordinates without GPS altitude (common on desktops). Enter metres manually.'
          );
        }
      },
      (err) => {
        setGpsBusy(false);
        setGpsNote(`GPS unavailable (${err.message}). Enter altitude in metres manually.`);
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 }
    );
  };

  return (
    <section
      id="station-config"
      aria-label="Altitude and Clock Sync"
      className="mw-card scroll-mt-20 p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h2 className="text-base font-semibold tracking-tight">
              Station Altitude &amp; Clock Sync
            </h2>
            <span
              className="font-mono text-xs font-medium tabular-nums"
              style={{ color: config.timeSynced ? 'var(--mw-sync)' : 'var(--mw-ink-muted)' }}
            >
              {config.altitude.toFixed(1)} m ·{' '}
              {config.timeSynced ? `Clock ${formatEpoch(config.epoch)}` : 'Clock unsynced'}
            </span>
          </div>
          <p className="mw-muted mt-0.5 text-xs">
            Calibrates sea-level pressure in station EEPROM and sets the exact wall clock via{' '}
            <code className="font-mono">POST /config</code> whenever you connect
          </p>
        </div>

        <button
          type="button"
          onClick={onRefreshConfig}
          disabled={disabled || isSaving}
          className="mw-btn-secondary inline-flex items-center gap-1.5 self-start px-3 py-1.5 text-xs font-medium whitespace-nowrap disabled:opacity-45 sm:self-center"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isSaving ? 'animate-spin' : ''}`} />
          <span>Read Config</span>
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-2.5 lg:col-span-7">
          <div className="min-w-[160px] flex-1">
            <label
              htmlFor="station-altitude-input"
              className="mw-muted mb-1 flex items-center gap-1.5 text-xs font-medium"
            >
              <Mountain className="h-3.5 w-3.5" />
              <span>Elevation above sea level (metres)</span>
            </label>
            <input
              id="station-altitude-input"
              type="number"
              step="0.5"
              min={-500}
              max={9000}
              value={draftAlt}
              onChange={(e) => setDraftAlt(e.target.value)}
              className="mw-input w-full px-3 py-1.5 font-mono text-xs tabular-nums"
            />
          </div>

          <button
            type="submit"
            disabled={!draftValid || isSaving}
            className="mw-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium whitespace-nowrap disabled:opacity-45"
          >
            <span>Save &amp; Sync</span>
          </button>

          <button
            type="button"
            onClick={handleUseGps}
            disabled={gpsBusy || isSaving}
            className="mw-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap disabled:opacity-45"
          >
            <Compass className={`h-3.5 w-3.5 ${gpsBusy ? 'animate-spin' : ''}`} />
            <span>{gpsBusy ? 'Reading GPS…' : 'Use Device GPS'}</span>
          </button>
        </form>

        <div className="flex flex-wrap items-end justify-start gap-2 lg:col-span-5 lg:justify-end">
          <button
            type="button"
            onClick={onSyncClockNow}
            disabled={disabled || isSaving}
            className="mw-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap disabled:opacity-45"
          >
            <Clock className="h-3.5 w-3.5" />
            <span>Sync Clock Now</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleAutoSync(!autoSyncOnConnect)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              autoSyncOnConnect ? 'mw-btn-primary' : 'mw-btn-secondary'
            }`}
          >
            <span>Auto-Sync on Connect: {autoSyncOnConnect ? 'On' : 'Off'}</span>
          </button>
        </div>
      </div>

      {(gpsNote || statusMessage) && (
        <div className="mw-muted mt-3 font-mono text-[11px]">
          {gpsNote ?? statusMessage}
        </div>
      )}
    </section>
  );
};
