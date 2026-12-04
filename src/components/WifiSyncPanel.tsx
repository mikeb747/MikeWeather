import React from 'react';
import { Clock, RefreshCw, RotateCcw, Wifi, WifiOff } from 'lucide-react';
import type { StationMode, SyncSession, SyncWatermark } from '../types/weather';
import { formatDuration, formatTimestamp } from '../lib/weatherSync';

interface WifiSyncPanelProps {
  stationMode: StationMode;
  onChangeStationMode: (mode: StationMode) => void;
  espUrl: string;
  onChangeEspUrl: (url: string) => void;
  connectedSsid: string;
  hostsEspData: boolean | null;
  wifiConnected: boolean;
  isSyncing: boolean;
  autoSyncOnReconnect: boolean;
  onToggleAutoSync: (enabled: boolean) => void;
  watermark: SyncWatermark;
  lastSession: SyncSession | null;
  storedCount: number;
  simPendingCount: number | null;
  errorMessage: string | null;
  onConnectAndSync: () => void;
  onDisconnect: () => void;
  onSyncNow: () => void;
  onSimulateGap: (minutes: number) => void;
  onSimulateReboot: () => void;
}

export const WifiSyncPanel: React.FC<WifiSyncPanelProps> = ({
  stationMode,
  onChangeStationMode,
  espUrl,
  onChangeEspUrl,
  connectedSsid,
  hostsEspData,
  wifiConnected,
  isSyncing,
  autoSyncOnReconnect,
  onToggleAutoSync,
  watermark,
  lastSession,
  storedCount,
  simPendingCount,
  errorMessage,
  onConnectAndSync,
  onDisconnect,
  onSyncNow,
  onSimulateGap,
  onSimulateReboot,
}) => {
  return (
    <section
      aria-label="Wi-Fi Connection and Incremental History Sync"
      className="mw-card p-5"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2.5">
          <div className="mw-muted flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span
              className="inline-flex items-center gap-1.5 font-medium"
              style={{ color: 'var(--mw-ink)' }}
            >
              {wifiConnected && hostsEspData !== false ? (
                <Wifi className="h-3.5 w-3.5" style={{ color: 'var(--mw-sync)' }} />
              ) : (
                <WifiOff className="h-3.5 w-3.5" style={{ color: 'var(--mw-temp)' }} />
              )}
              <span>
                {isSyncing
                  ? 'Syncing missed history…'
                  : !wifiConnected
                    ? `Disconnected from ${connectedSsid}`
                    : hostsEspData === false
                      ? `Connected to ${connectedSsid} (No /data host)`
                      : `Connected to ${connectedSsid}`}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {stationMode === 'simulator' ? 'Simulated ESP-12e' : espUrl}
            </span>
            {watermark.lastEspSeq !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Watermark seq #{watermark.lastEspSeq}
                </span>
              </>
            )}
          </div>

          <h2 className="text-lg font-semibold tracking-tight">
            Automatic History Catch-Up on Wi-Fi Connect
          </h2>

          <p className="mw-muted max-w-2xl text-sm">
            Each time this app connects to the ESP-12e access point, it queries{' '}
            <code className="font-mono text-xs" style={{ color: 'var(--mw-ink)' }}>
              /history?after=&lt;seq&gt;
            </code>{' '}
            and{' '}
            <code className="font-mono text-xs" style={{ color: 'var(--mw-ink)' }}>
              /data
            </code>{' '}
            to download only the sensor readings recorded since your last connection, deduplicate
            them, and retain up to 60 days locally.
          </p>

          <div className="mw-muted flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs">
            <span>
              Last sync:{' '}
              <strong
                className="font-mono font-medium"
                style={{ color: 'var(--mw-ink)' }}
              >
                {watermark.lastSyncedAtMs ? formatTimestamp(watermark.lastSyncedAtMs) : 'Never'}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Local archive:{' '}
              <strong
                className="font-mono font-medium tabular-nums"
                style={{ color: 'var(--mw-ink)' }}
              >
                {storedCount} readings
              </strong>
            </span>
            {lastSession && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Last catch-up:{' '}
                  <strong
                    className="font-mono font-medium tabular-nums"
                    style={{ color: 'var(--mw-sync)' }}
                  >
                    +{lastSession.addedCount} new
                  </strong>
                  {lastSession.timeAwaySec !== null && (
                    <span> ({formatDuration(lastSession.timeAwaySec)} away)</span>
                  )}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:min-w-[300px] lg:items-end">
          <div className="mw-segmented inline-flex p-1">
            <button
              type="button"
              onClick={() => onChangeStationMode('simulator')}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                stationMode === 'simulator' ? 'mw-segmented-active' : 'mw-muted'
              }`}
            >
              Built-in ESP-12e
            </button>
            <button
              type="button"
              onClick={() => onChangeStationMode('esp-wifi')}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                stationMode === 'esp-wifi' ? 'mw-segmented-active' : 'mw-muted'
              }`}
            >
              Real ESP Wi-Fi
            </button>
          </div>

          {stationMode === 'esp-wifi' && (
            <div className="w-full max-w-xs">
              <label
                htmlFor="esp-endpoint-input"
                className="mw-muted mb-1 block text-xs font-medium"
              >
                ESP-12e Station URL
              </label>
              <input
                id="esp-endpoint-input"
                type="url"
                value={espUrl}
                onChange={(e) => onChangeEspUrl(e.target.value)}
                placeholder="http://192.168.4.1"
                className="mw-input w-full px-3 py-2 font-mono text-xs"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {wifiConnected ? (
              <>
                <button
                  type="button"
                  onClick={onSyncNow}
                  disabled={isSyncing}
                  className="mw-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium whitespace-nowrap disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>{isSyncing ? 'Syncing…' : 'Sync History Now'}</span>
                </button>
                <button
                  type="button"
                  onClick={onDisconnect}
                  disabled={isSyncing}
                  className="mw-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium whitespace-nowrap disabled:opacity-50"
                >
                  <WifiOff className="h-3.5 w-3.5" />
                  <span>Disconnect Wi-Fi</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onConnectAndSync}
                disabled={isSyncing}
                className="mw-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium whitespace-nowrap disabled:opacity-50"
              >
                <Wifi className="h-3.5 w-3.5" />
                <span>
                  {isSyncing
                    ? 'Connecting & Downloading…'
                    : simPendingCount && simPendingCount > 0
                      ? `Connect & Download ${simPendingCount} Missed`
                      : 'Connect to MikeWeather & Sync'}
                </span>
              </button>
            )}
          </div>

          <label className="mw-muted inline-flex cursor-pointer items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={autoSyncOnReconnect}
              onChange={(e) => onToggleAutoSync(e.target.checked)}
              className="h-3.5 w-3.5 rounded"
              style={{ accentColor: 'var(--mw-primary)' }}
            />
            <span>Auto-download history whenever Wi-Fi reconnects</span>
          </label>
        </div>
      </div>

      {stationMode === 'simulator' && (
        <div className="mw-divider mt-5 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="mw-muted flex items-center gap-2 text-xs">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span>
              {wifiConnected
                ? 'Disconnect Wi-Fi to simulate leaving range while the ESP-12e keeps logging every 5 minutes.'
                : simPendingCount && simPendingCount > 0
                  ? `ESP-12e has ${simPendingCount} new readings buffered since your last connection. Click Connect to download them.`
                  : 'While disconnected, advance the ESP-12e clock to queue missed readings, then reconnect.'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { label: '+30 min', mins: 30 },
              { label: '+2 hours', mins: 120 },
              { label: '+6 hours', mins: 360 },
              { label: '+18 hours', mins: 1080 },
            ].map((step) => (
              <button
                key={step.mins}
                type="button"
                disabled={wifiConnected || isSyncing}
                onClick={() => onSimulateGap(step.mins)}
                className="mw-btn-secondary px-2.5 py-1.5 font-mono text-xs whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45"
              >
                {step.label}
              </button>
            ))}
            <button
              type="button"
              disabled={wifiConnected || isSyncing}
              onClick={onSimulateReboot}
              title="Simulate ESP-12e losing power so its RAM ring buffer resets"
              className="mw-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-3 w-3" />
              <span>ESP Reboot</span>
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {errorMessage}
        </div>
      )}
    </section>
  );
};
