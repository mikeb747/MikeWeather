import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, RefreshCw, Wifi, WifiOff, X } from 'lucide-react';
import { formatTimestamp } from '../lib/weatherSync';
import { signalQualityLabel } from '../lib/hotspots';
import type {
  DataHostProbe,
  KnownHotspot,
  ScannedWifiNetwork,
  StationMode,
} from '../types/weather';

interface SwitchWifiPromptModalProps {
  open: boolean;
  stationMode: StationMode;
  probe: DataHostProbe | null;
  knownHotspots: KnownHotspot[];
  scannedNetworks: ScannedWifiNetwork[];
  isSwitching: boolean;
  onSwitchToHotspot: (hotspot: KnownHotspot) => void;
  onRecheckCurrentWifi: () => void;
  onDismiss: () => void;
}

export const SwitchWifiPromptModal: React.FC<SwitchWifiPromptModalProps> = ({
  open,
  stationMode,
  probe,
  knownHotspots,
  scannedNetworks,
  isSwitching,
  onSwitchToHotspot,
  onRecheckCurrentWifi,
  onDismiss,
}) => {
  const [copiedSsid, setCopiedSsid] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onDismiss]);

  if (!open) return null;

  const scanMap = new Map(scannedNetworks.map((n) => [n.ssid.toLowerCase(), n]));

  // Sort currently available hotspots to the top
  const sortedHotspots = [...knownHotspots].sort((a, b) => {
    const aAvail = scanMap.get(a.ssid.toLowerCase())?.available ? 1 : 0;
    const bAvail = scanMap.get(b.ssid.toLowerCase())?.available ? 1 : 0;
    if (bAvail !== aAvail) return bAvail - aAvail;
    return (b.lastSyncedAtMs ?? 0) - (a.lastSyncedAtMs ?? 0);
  });

  const handleCopySsid = async (ssid: string) => {
    try {
      await navigator.clipboard.writeText(ssid);
      setCopiedSsid(ssid);
      window.setTimeout(() => setCopiedSsid(null), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="switch-wifi-title"
      onClick={onDismiss}
    >
      <div
        className="mw-card w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mw-divider flex items-start justify-between gap-4 border-b px-5 py-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
            <div>
              <h2 id="switch-wifi-title" className="text-base font-semibold tracking-tight">
                Switch Wi-Fi to Weather Station?
              </h2>
              <p className="mw-muted mt-0.5 text-xs">
                {probe?.reason ??
                  'The currently connected Wi-Fi does not host http://192.168.4.1/data.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close Wi-Fi switch prompt"
            className="mw-btn-secondary inline-flex h-8 w-8 shrink-0 items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 px-5 py-4">
          <div className="mw-muted text-xs">
            {stationMode === 'simulator'
              ? 'Select an available previously used ESP-12e hotspot below to switch Wi-Fi and download all missed history automatically:'
              : 'Join one of your previously used ESP-12e Wi-Fi hotspots in your device Wi-Fi settings, then tap Re-check & Sync:'}
          </div>

          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {sortedHotspots.map((hotspot) => {
              const scan = scanMap.get(hotspot.ssid.toLowerCase());
              const available = stationMode === 'simulator' ? Boolean(scan?.available) : true;

              return (
                <div
                  key={hotspot.ssid}
                  className="mw-divider flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
                  style={{ backgroundColor: 'var(--mw-surface-muted)' }}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-sm font-semibold">
                      {available ? (
                        <Wifi
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: 'var(--mw-sync)' }}
                        />
                      ) : (
                        <WifiOff className="mw-muted h-3.5 w-3.5 shrink-0" />
                      )}
                      <span className="truncate">{hotspot.ssid}</span>
                    </div>
                    <div className="mw-muted flex flex-wrap items-center gap-x-2 text-[11px] font-mono tabular-nums">
                      <span>
                        {stationMode === 'simulator'
                          ? scan?.available
                            ? `Available · ${scan.rssiDbm} dBm (${signalQualityLabel(scan.rssiDbm)})`
                            : 'Out of range'
                          : hotspot.dataUrl}
                      </span>
                      {hotspot.lastSyncedAtMs && (
                        <>
                          <span>·</span>
                          <span>Last sync {formatTimestamp(hotspot.lastSyncedAtMs)}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {stationMode === 'simulator' ? (
                    <button
                      type="button"
                      disabled={isSwitching || !available}
                      onClick={() => onSwitchToHotspot(hotspot)}
                      className="mw-btn-primary px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {isSwitching ? 'Switching…' : available ? 'Switch & Sync' : 'Out of Range'}
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCopySsid(hotspot.ssid)}
                        className="mw-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs whitespace-nowrap"
                      >
                        {copiedSsid === hotspot.ssid ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedSsid === hotspot.ssid ? 'Copied' : 'Copy SSID'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSwitchToHotspot(hotspot)}
                        className="mw-btn-primary px-2.5 py-1.5 text-xs font-medium whitespace-nowrap"
                      >
                        Probe
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="mw-divider flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3.5">
          <button
            type="button"
            onClick={onRecheckCurrentWifi}
            disabled={isSwitching}
            className="mw-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSwitching ? 'animate-spin' : ''}`} />
            <span>Re-check /data</span>
          </button>

          <button
            type="button"
            onClick={onDismiss}
            className="mw-btn-secondary px-4 py-2 text-xs font-medium whitespace-nowrap"
          >
            Stay on Current Wi-Fi
          </button>
        </div>
      </div>
    </div>
  );
};
