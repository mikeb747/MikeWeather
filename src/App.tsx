import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Cpu, Smartphone } from 'lucide-react';
import {
  AndroidApkPreview,
  EspIndexHtmlPreview,
  type AndroidPaletteId,
  type AndroidThemeStyleId,
} from './components/DevicePreviews';
import {
  loadKnownHotspots,
  probeEspDataHost,
  saveKnownHotspots,
  upsertKnownHotspot,
} from './lib/hotspots';
import {
  applyAppearanceToDocument,
  type AccentPaletteId,
  type AppearanceSettings,
  type ColorMode,
  type ThemeStyleId,
} from './lib/themeConfig';
import {
  computePressureTrend,
  loadStoredSamples,
  loadWatermark,
  saveStoredSamples,
  saveWatermark,
  syncSinceLastConnection,
} from './lib/weatherSync';
import type {
  DataHostProbe,
  EspDataPayload,
  KnownHotspot,
  OledConfig,
  ScannedWifiNetwork,
  StationConfig,
  SyncWatermark,
  WeatherSample,
} from './types/weather';

type PreviewView = 'android-apk' | 'esp-html';

const ANDROID_STYLE_TO_WEB: Record<AndroidThemeStyleId, ThemeStyleId> = {
  'google-2026': 'google-2026',
  'material-you': 'material-you',
  'minimal-outline': 'minimalist-line',
  'flat-crisp': 'flat-crisp',
  'textile-3d': 'tactile-3d',
  'retro-vintage': 'retro-vintage',
};

const ANDROID_PALETTE_TO_WEB: Record<AndroidPaletteId, AccentPaletteId> = {
  'sky-cobalt': 'cobalt',
  'aurora-iris': 'amethyst',
  'emerald-mint': 'emerald',
  'coral-sunset': 'coral',
  'candy-berry': 'google-spectrum',
  'amber-ochre': 'amber',
  'slate-mono': 'monochrome',
};

export function App() {
  const [previewView, setPreviewView] = useState<PreviewView>('android-apk');
  const [studioAppearance, setStudioAppearance] = useState<AppearanceSettings>({
    themeStyle: 'google-2026',
    accent: 'cobalt',
    colorMode: 'light',
  });
  const [connectedSsid, setConnectedSsid] = useState<string>('MikeWeather');
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const [knownHotspots, setKnownHotspots] = useState<KnownHotspot[]>(() => loadKnownHotspots());
  const [scannedNetworks, setScannedNetworks] = useState<ScannedWifiNetwork[]>([]);
  const [dataHostProbe, setDataHostProbe] = useState<DataHostProbe | null>(null);

  const [samples, setSamples] = useState<WeatherSample[]>(() => loadStoredSamples());
  const [watermark, setWatermark] = useState<SyncWatermark>(() => loadWatermark());
  const [liveData, setLiveData] = useState<EspDataPayload | null>(null);
  const [simClockMs, setSimClockMs] = useState<number>(() => Date.now());
  const [simEspSeq, setSimEspSeq] = useState<number | null>(null);

  const [oledConfig, setOledConfig] = useState<OledConfig>({
    attached: true,
    mode: 'all',
    autoCycle: false,
    invert: false,
    dim: false,
    rotation: 0,
    flip: false,
    line1: 'MikeWeather',
    line2: 'ESP-12e Station',
  });

  const [stationConfig, setStationConfig] = useState<StationConfig>({
    altitude: 33,
    epoch: null,
    timeSynced: false,
  });

  const samplesRef = useRef(samples);
  samplesRef.current = samples;
  const watermarkRef = useRef(watermark);
  watermarkRef.current = watermark;
  const knownHotspotsRef = useRef(knownHotspots);
  knownHotspotsRef.current = knownHotspots;
  const connectedSsidRef = useRef(connectedSsid);
  connectedSsidRef.current = connectedSsid;
  const syncingRef = useRef(false);

  const handleAndroidThemeChange = useCallback(
    (styleId: AndroidThemeStyleId, paletteId: AndroidPaletteId, colorMode: ColorMode) => {
      setStudioAppearance({
        themeStyle: ANDROID_STYLE_TO_WEB[styleId] ?? 'google-2026',
        accent: ANDROID_PALETTE_TO_WEB[paletteId] ?? 'cobalt',
        colorMode,
      });
    },
    []
  );

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const syncTheme = () => {
      const effectiveDark =
        studioAppearance.colorMode === 'dark' ||
        (studioAppearance.colorMode === 'system' && Boolean(media?.matches));
      applyAppearanceToDocument(studioAppearance, effectiveDark);
    };
    syncTheme();
    if (!media) return undefined;
    const listener = () => syncTheme();
    media.addEventListener?.('change', listener);
    return () => media.removeEventListener?.('change', listener);
  }, [studioAppearance]);

  const refreshWifiStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/wifi/status', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        connectedSsid: string;
        networks: ScannedWifiNetwork[];
      };
      setConnectedSsid(data.connectedSsid);
      setScannedNetworks(data.networks);
    } catch {
      // Ignore transient simulator errors
    }
  }, []);

  const fetchOledState = useCallback(async () => {
    try {
      const res = await fetch('/oled', { cache: 'no-store' });
      if (!res.ok) return;
      const raw = (await res.json()) as Partial<OledConfig>;
      setOledConfig((prev) => ({
        attached: raw.attached ?? prev.attached,
        mode: raw.mode ?? prev.mode,
        autoCycle: raw.autoCycle ?? prev.autoCycle,
        invert: raw.invert ?? prev.invert,
        dim: raw.dim ?? prev.dim,
        rotation:
          raw.rotation === 0 || raw.rotation === 90 || raw.rotation === 180 || raw.rotation === 270
            ? raw.rotation
            : raw.flip
              ? 180
              : prev.rotation,
        flip: raw.flip ?? prev.flip,
        line1: typeof raw.line1 === 'string' ? raw.line1 : prev.line1,
        line2: typeof raw.line2 === 'string' ? raw.line2 : prev.line2,
      }));
    } catch {
      // Ignore when disconnected
    }
  }, []);

  const fetchStationConfig = useCallback(async () => {
    try {
      const res = await fetch('/config', { cache: 'no-store' });
      if (!res.ok) return;
      const raw = (await res.json()) as Partial<StationConfig>;
      setStationConfig((prev) => ({
        altitude: typeof raw.altitude === 'number' && Number.isFinite(raw.altitude) ? raw.altitude : prev.altitude,
        epoch: typeof raw.epoch === 'number' && Number.isFinite(raw.epoch) ? raw.epoch : prev.epoch,
        timeSynced: Boolean(raw.timeSynced),
      }));
    } catch {
      // Ignore when disconnected
    }
  }, []);

  const pushStationConfig = useCallback(async (altitudeMeters: number) => {
    const cleanAlt = Math.max(-500, Math.min(9000, Math.round(altitudeMeters * 10) / 10));
    const epochSec = Math.floor(Date.now() / 1000);
    try {
      const res = await fetch(
        `/config?altitude=${encodeURIComponent(cleanAlt.toFixed(1))}&epoch=${encodeURIComponent(String(epochSec))}`,
        { method: 'POST', cache: 'no-store' }
      );
      if (!res.ok) return;
      const raw = (await res.json()) as Partial<StationConfig>;
      setStationConfig({
        altitude: typeof raw.altitude === 'number' ? raw.altitude : cleanAlt,
        epoch: typeof raw.epoch === 'number' ? raw.epoch : epochSec,
        timeSynced: true,
      });
    } catch {
      // Ignore transient errors
    }
  }, []);

  const handleUpdateOled = useCallback(async (patch: Partial<OledConfig>) => {
    // Optimistically reflect rotation/mode changes right away so the hardware mirror feels instant
    setOledConfig((prev) => ({
      ...prev,
      ...patch,
      flip: patch.rotation !== undefined ? patch.rotation === 180 : (patch.flip ?? prev.flip),
    }));

    const params = new URLSearchParams();
    if (patch.mode !== undefined) params.set('mode', patch.mode);
    if (patch.autoCycle !== undefined) params.set('autoCycle', patch.autoCycle ? '1' : '0');
    if (patch.invert !== undefined) params.set('invert', patch.invert ? '1' : '0');
    if (patch.dim !== undefined) params.set('dim', patch.dim ? '1' : '0');
    if (patch.rotation !== undefined) {
      params.set('rotation', String(patch.rotation));
    } else if (patch.flip !== undefined) {
      params.set('flip', patch.flip ? '1' : '0');
    }
    if (patch.line1 !== undefined) params.set('line1', patch.line1);
    if (patch.line2 !== undefined) params.set('line2', patch.line2);

    try {
      const res = await fetch(`/oled?${params.toString()}`, { method: 'POST', cache: 'no-store' });
      if (!res.ok) return;
      const raw = (await res.json()) as Partial<OledConfig>;
      setOledConfig((prev) => ({
        attached: raw.attached ?? prev.attached,
        mode: raw.mode ?? patch.mode ?? prev.mode,
        autoCycle: raw.autoCycle ?? patch.autoCycle ?? prev.autoCycle,
        invert: raw.invert ?? patch.invert ?? prev.invert,
        dim: raw.dim ?? patch.dim ?? prev.dim,
        rotation:
          raw.rotation === 0 || raw.rotation === 90 || raw.rotation === 180 || raw.rotation === 270
            ? raw.rotation
            : patch.rotation ?? prev.rotation,
        flip: raw.flip ?? patch.flip ?? prev.flip,
        line1: typeof raw.line1 === 'string' ? raw.line1 : patch.line1 ?? prev.line1,
        line2: typeof raw.line2 === 'string' ? raw.line2 : patch.line2 ?? prev.line2,
      }));
    } catch {
      // Ignore transient OLED errors
    }
  }, []);

  const performSync = useCallback(async () => {
    if (syncingRef.current) return;
    syncingRef.current = true;
    setIsSyncing(true);

    try {
      const probe = await probeEspDataHost('', 'http://192.168.4.1/data', connectedSsidRef.current);
      setDataHostProbe(probe);
      if (!probe.hostsData) return;

      let simNowMs: number | undefined;
      const statusRes = await fetch('/api/sim/status', { cache: 'no-store' });
      if (statusRes.ok) {
        const simStatus = (await statusRes.json()) as { seq: number; simNowMs: number };
        setSimEspSeq(simStatus.seq);
        setSimClockMs(simStatus.simNowMs);
        simNowMs = simStatus.simNowMs;
      }

      const result = await syncSinceLastConnection(
        '',
        samplesRef.current,
        watermarkRef.current,
        simNowMs
      );

      setSamples(result.samples);
      saveStoredSamples(result.samples);
      setWatermark(result.watermark);
      saveWatermark(result.watermark);
      setLiveData(result.liveData);

      const updatedHotspots = upsertKnownHotspot(knownHotspotsRef.current, {
        ssid: connectedSsidRef.current,
        dataUrl: 'http://192.168.4.1/data',
        syncedAtMs: result.session.syncedAtMs,
        addedReadings: result.session.addedCount,
      });
      setKnownHotspots(updatedHotspots);
      saveKnownHotspots(updatedHotspots);

      void fetchOledState();
      void fetchStationConfig();
    } catch {
      // Ignore transient errors
    } finally {
      syncingRef.current = false;
      setIsSyncing(false);
    }
  }, [fetchOledState, fetchStationConfig]);

  useEffect(() => {
    void (async () => {
      await refreshWifiStatus();
      await performSync();
    })();
  }, [refreshWifiStatus, performSync]);

  useEffect(() => {
    const timer = window.setInterval(async () => {
      if (dataHostProbe?.hostsData === false) return;
      try {
        const res = await fetch('/data', { cache: 'no-store' });
        if (!res.ok) return;
        const payload = (await res.json()) as EspDataPayload;
        setLiveData(payload);
      } catch {
        // Ignore transient polling failures
      }
    }, 6000);
    return () => window.clearInterval(timer);
  }, [dataHostProbe?.hostsData]);

  const handleSwitchHotspot = async (spot: KnownHotspot) => {
    try {
      const res = await fetch('/api/wifi/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ssid: spot.ssid }),
      });
      if (!res.ok) return;
      connectedSsidRef.current = spot.ssid;
      setConnectedSsid(spot.ssid);
      await refreshWifiStatus();
      await performSync();
    } catch {
      // Ignore transient switch error
    }
  };

  const handleSimulateNonEspWifi = async () => {
    try {
      const res = await fetch('/api/wifi/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ssid: 'HomeWiFi-5G' }),
      });
      if (!res.ok) return;
      connectedSsidRef.current = 'HomeWiFi-5G';
      setConnectedSsid('HomeWiFi-5G');
      await refreshWifiStatus();
      const probe = await probeEspDataHost('', 'http://192.168.4.1/data', 'HomeWiFi-5G');
      setDataHostProbe(probe);
    } catch {
      // Ignore
    }
  };

  const handleSimulateGap = async (minutes: number) => {
    try {
      const res = await fetch('/api/sim/advance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ minutes }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { seq: number; simNowMs: number };
      setSimEspSeq(data.seq);
      setSimClockMs(data.simNowMs);
      await performSync();
    } catch {
      // Ignore
    }
  };

  const handleSimulateReboot = async () => {
    try {
      const res = await fetch('/api/sim/reboot', { method: 'POST' });
      if (!res.ok) return;
      const data = (await res.json()) as { seq: number; simNowMs: number };
      setSimEspSeq(data.seq);
      setSimClockMs(data.simNowMs);
      await performSync();
    } catch {
      // Ignore
    }
  };

  const referenceNowMs = useMemo(() => {
    const latestTs = samples.length ? samples[samples.length - 1].timestamp : Date.now();
    return Math.max(latestTs, simClockMs);
  }, [samples, simClockMs]);

  const pressureTrend = useMemo(
    () => computePressureTrend(samples, referenceNowMs),
    [samples, referenceNowMs]
  );

  return (
    <div className="mw-canvas min-h-screen">
      <header className="mw-header sticky top-0 z-20">
        <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-4 px-5 py-3">
          <span className="text-base font-bold tracking-tight whitespace-nowrap shrink-0">
            MikeWeather
          </span>

          <div
            role="tablist"
            aria-label="Target device preview"
            className="mw-segmented flex items-center p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={previewView === 'android-apk'}
              onClick={() => setPreviewView('android-apk')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                previewView === 'android-apk' ? 'mw-segmented-active' : 'mw-muted'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5 shrink-0" />
              <span>Android APK</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={previewView === 'esp-html'}
              onClick={() => setPreviewView('esp-html')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                previewView === 'esp-html' ? 'mw-segmented-active' : 'mw-muted'
              }`}
            >
              <Cpu className="h-3.5 w-3.5 shrink-0" />
              <span>index_html.h</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => void performSync()}
            disabled={isSyncing}
            className="mw-btn-primary px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {isSyncing ? 'Syncing…' : 'Sync Now'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1100px] px-5 py-7">
        {previewView === 'esp-html' ? (
          <EspIndexHtmlPreview
            connectedSsid={connectedSsid}
            hostsEspData={dataHostProbe?.hostsData ?? null}
          />
        ) : (
          <AndroidApkPreview
            liveData={liveData}
            samples={samples}
            knownHotspots={knownHotspots}
            scannedNetworks={scannedNetworks}
            connectedSsid={connectedSsid}
            hostsEspData={dataHostProbe?.hostsData ?? null}
            pressureTrendLabel={pressureTrend.label}
            stationConfig={stationConfig}
            oledConfig={oledConfig}
            isSyncing={isSyncing}
            simEspSeq={simEspSeq}
            onSyncNow={() => void performSync()}
            onSwitchHotspot={(spot) => void handleSwitchHotspot(spot)}
            onSimulateNonEspWifi={() => void handleSimulateNonEspWifi()}
            onSimulateGap={(mins) => void handleSimulateGap(mins)}
            onSimulateReboot={() => void handleSimulateReboot()}
            onSaveAltitude={(meters) => void pushStationConfig(meters)}
            onUpdateOled={(patch) => void handleUpdateOled(patch)}
            onThemeChange={handleAndroidThemeChange}
          />
        )}
      </main>
    </div>
  );
}

export default App;
