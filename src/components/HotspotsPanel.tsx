import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Plus,
  Radio,
  RefreshCw,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { formatTimestamp } from '../lib/weatherSync';
import { signalQualityLabel } from '../lib/hotspots';
import type {
  DataHostProbe,
  KnownHotspot,
  ScannedWifiNetwork,
  StationMode,
} from '../types/weather';

interface HotspotsPanelProps {
  stationMode: StationMode;
  connectedSsid: string;
  knownHotspots: KnownHotspot[];
  scannedNetworks: ScannedWifiNetwork[];
  probe: DataHostProbe | null;
  isScanning: boolean;
  isSwitching: boolean;
  onScan: () => void;
  onSwitchToHotspot: (hotspot: KnownHotspot) => void;
  onSimulateNonEspWifi: () => void;
  onToggleSimAvailability: (ssid: string) => void;
  onAddHotspot: (ssid: string, dataUrl: string) => void;
  onRemoveHotspot: (ssid: string) => void;
  onOpenSwitchPrompt: () => void;
}

export const HotspotsPanel: React.FC<HotspotsPanelProps> = ({
  stationMode,
  connectedSsid,
  knownHotspots,
  scannedNetworks,
  probe,
  isScanning,
  isSwitching,
  onScan,
  onSwitchToHotspot,
  onSimulateNonEspWifi,
  onToggleSimAvailability,
  onAddHotspot,
  onRemoveHotspot,
  onOpenSwitchPrompt,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newSsid, setNewSsid] = useState('');
  const [newUrl, setNewUrl] = useState('http://192.168.4.1/data');

  const scanMap = new Map(scannedNetworks.map((n) => [n.ssid.toLowerCase(), n]));
  const flaggedNoDataHost = probe !== null && !probe.hostsData;

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSsid.trim()) return;
    onAddHotspot(newSsid.trim(), newUrl.trim() || 'http://192.168.4.1/data');
    setNewSsid('');
    setNewUrl('http://192.168.4.1/data');
    setShowAddForm(false);
  };

  return (
    <section
      id="hotspots"
      aria-label="Previously Used Wi-Fi Hotspots and /data Host Verification"
      className="mw-card scroll-mt-20 p-5"
    >
      {/* Flagged banner when current Wi-Fi does NOT host http://192.168.4.1/data */}
      {flaggedNoDataHost && (
        <div
          role="alert"
          className="mb-5 flex flex-col gap-3 rounded-xl border border-amber-400/70 bg-amber-50/90 p-4 text-amber-950 sm:flex-row sm:items-center sm:justify-between dark:border-amber-500/40 dark:bg-amber-950/35 dark:text-amber-100"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="space-y-0.5">
              <div className="text-xs font-semibold">
                Flagged: Current Wi-Fi does not host http://192.168.4.1/data
              </div>
              <p className="text-xs opacity-90">{probe.reason}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenSwitchPrompt}
            className="mw-btn-primary inline-flex items-center gap-1.5 self-start px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 sm:self-center"
          >
            <ArrowRightLeft className="h-3.5 w-3.5" />
            <span>Switch Wi-Fi</span>
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h2 className="text-base font-semibold tracking-tight">
              Previously Used Wi-Fi Hotspots
            </h2>
            {probe && (
              <span
                className="font-mono text-xs font-medium"
                style={{ color: probe.hostsData ? 'var(--mw-sync)' : 'var(--mw-temp)' }}
              >
                {probe.hostsData ? '● Current Wi-Fi hosts /data' : '▲ No /data on current Wi-Fi'}
              </span>
            )}
          </div>
          <p className="mw-muted mt-0.5 text-xs">
            Hotspots that have delivered ESP-12e readings · Current network:{' '}
            <span className="font-mono font-medium" style={{ color: 'var(--mw-ink)' }}>
              {connectedSsid}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {stationMode === 'simulator' && (
            <button
              type="button"
              onClick={onSimulateNonEspWifi}
              disabled={isSwitching || connectedSsid === 'HomeWiFi-5G'}
              className="mw-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap disabled:opacity-45"
            >
              <WifiOff className="h-3.5 w-3.5" />
              <span>Test HomeWiFi-5G (No /data)</span>
            </button>
          )}
          <button
            type="button"
            onClick={onScan}
            disabled={isScanning}
            className="mw-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isScanning ? 'animate-spin' : ''}`} />
            <span>{isScanning ? 'Scanning…' : 'Scan Wi-Fi'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="mw-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Hotspot</span>
          </button>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="mw-divider mt-4 grid grid-cols-1 gap-3 border-t pt-4 sm:grid-cols-12"
        >
          <div className="sm:col-span-5">
            <label htmlFor="new-hotspot-ssid" className="mw-muted mb-1 block text-xs font-medium">
              Hotspot SSID
            </label>
            <input
              id="new-hotspot-ssid"
              type="text"
              required
              value={newSsid}
              onChange={(e) => setNewSsid(e.target.value)}
              placeholder="e.g. MikeWeather-Barn"
              className="mw-input w-full px-3 py-1.5 font-mono text-xs"
            />
          </div>
          <div className="sm:col-span-5">
            <label htmlFor="new-hotspot-url" className="mw-muted mb-1 block text-xs font-medium">
              Data Endpoint URL
            </label>
            <input
              id="new-hotspot-url"
              type="url"
              required
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="http://192.168.4.1/data"
              className="mw-input w-full px-3 py-1.5 font-mono text-xs"
            />
          </div>
          <div className="flex items-end gap-2 sm:col-span-2">
            <button
              type="submit"
              className="mw-btn-primary w-full px-3 py-1.5 text-xs font-medium whitespace-nowrap"
            >
              Save
            </button>
          </div>
        </form>
      )}

      <div className="mw-divider mt-4 divide-y border-t">
        {knownHotspots.length === 0 ? (
          <div className="mw-muted py-6 text-center text-xs">
            No previously used hotspots saved yet. Connect to an ESP-12e Wi-Fi network and sync to
            record it automatically.
          </div>
        ) : (
          knownHotspots.map((hotspot) => {
            const scan = scanMap.get(hotspot.ssid.toLowerCase());
            const isCurrent = connectedSsid.toLowerCase() === hotspot.ssid.toLowerCase();
            const isAvailable =
              stationMode === 'simulator'
                ? Boolean(scan?.available)
                : isCurrent && Boolean(probe?.hostsData);

            const availabilityText =
              stationMode === 'simulator'
                ? isCurrent
                  ? `Connected · ${scan ? `${scan.rssiDbm} dBm (${signalQualityLabel(scan.rssiDbm)})` : 'Active'}`
                  : scan?.available
                    ? `Available now · ${scan.rssiDbm} dBm (${signalQualityLabel(scan.rssiDbm)})`
                    : 'Currently out of range'
                : isCurrent && probe?.hostsData
                  ? 'Connected · Hosting /data'
                  : 'Switch OS Wi-Fi to verify /data';

            return (
              <div
                key={hotspot.ssid}
                className="mw-divider flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                      {isAvailable || isCurrent ? (
                        <Wifi
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: isCurrent ? 'var(--mw-sync)' : 'var(--mw-primary)' }}
                        />
                      ) : (
                        <WifiOff className="mw-muted h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>{hotspot.ssid}</span>
                    </span>
                    <span className="mw-muted font-mono text-xs">{hotspot.dataUrl}</span>
                  </div>

                  <div className="mw-muted flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                    <span
                      className="font-medium"
                      style={{
                        color: isCurrent
                          ? 'var(--mw-sync)'
                          : isAvailable
                            ? 'var(--mw-primary)'
                            : 'var(--mw-ink-muted)',
                      }}
                    >
                      {availabilityText}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {hotspot.lastSyncedAtMs
                        ? `Last sync ${formatTimestamp(hotspot.lastSyncedAtMs)}`
                        : 'Not synced yet'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {hotspot.totalReadingsSynced} readings
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {stationMode === 'simulator' && scan && !isCurrent && (
                    <button
                      type="button"
                      onClick={() => onToggleSimAvailability(hotspot.ssid)}
                      title="Simulate this hotspot moving in or out of Wi-Fi range"
                      className="mw-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs whitespace-nowrap"
                    >
                      <Radio className="h-3 w-3" />
                      <span>{scan.available ? 'Set Out of Range' : 'Set In Range'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isSwitching || (stationMode === 'simulator' && !isAvailable)}
                    onClick={() => onSwitchToHotspot(hotspot)}
                    className={`${
                      isCurrent ? 'mw-btn-secondary' : 'mw-btn-primary'
                    } px-3 py-1.5 text-xs font-medium whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45`}
                  >
                    {isCurrent
                      ? 'Sync Again'
                      : stationMode === 'simulator'
                        ? isAvailable
                          ? 'Switch & Sync'
                          : 'Unavailable'
                        : 'Select & Probe'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onRemoveHotspot(hotspot.ssid)}
                    aria-label={`Remove ${hotspot.ssid} from previously used hotspots`}
                    className="mw-btn-secondary inline-flex h-8 w-8 items-center justify-center text-rose-600 dark:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
