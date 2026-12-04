import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Settings, Trash2 } from 'lucide-react';
import { TelemetryChart, type ChartSeriesDef } from './components/TelemetryChart';
import { ThemeSettingsModal } from './components/ThemeSettingsModal';
import { WifiSyncPanel } from './components/WifiSyncPanel';
import {
  applyAppearanceToDocument,
  getAccentPalette,
  loadAppearance,
  saveAppearance,
  THEME_STYLES,
  type AppearanceSettings,
} from './lib/themeConfig';
import {
  clearLocalArchive,
  computePressureTrend,
  computeSummaries,
  EMPTY_WATERMARK,
  formatDuration,
  formatTimestamp,
  loadStoredSamples,
  loadSyncSessions,
  loadWatermark,
  mergeSamples,
  parseLivePayload,
  samplesToCsv,
  saveStoredSamples,
  saveSyncSessions,
  saveWatermark,
  syncSinceLastConnection,
} from './lib/weatherSync';
import type {
  EspDataPayload,
  HistoryRangeKey,
  RangeOption,
  StationMode,
  SyncSession,
  SyncWatermark,
  WeatherSample,
} from './types/weather';

const RANGE_OPTIONS: RangeOption[] = [
  { key: '24h', label: '24 hours', days: 1 },
  { key: '7d', label: '7 days', days: 7 },
  { key: '30d', label: '30 days', days: 30 },
  { key: '60d', label: '60 days', days: 60 },
];

function formatNum(value: number | null | undefined, decimals: number): string {
  return typeof value === 'number' && Number.isFinite(value) ? value.toFixed(decimals) : '--';
}

export function App() {
  const [appearance, setAppearance] = useState<AppearanceSettings>(() => loadAppearance());
  const [systemDark, setSystemDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  const [stationMode, setStationMode] = useState<StationMode>('simulator');
  const [espUrl, setEspUrl] = useState<string>('http://192.168.4.1');
  const [wifiConnected, setWifiConnected] = useState<boolean>(true);
  const [autoSyncOnReconnect, setAutoSyncOnReconnect] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [samples, setSamples] = useState<WeatherSample[]>(() => loadStoredSamples());
  const [watermark, setWatermark] = useState<SyncWatermark>(() => loadWatermark());
  const [sessions, setSessions] = useState<SyncSession[]>(() => loadSyncSessions());
  const [liveData, setLiveData] = useState<EspDataPayload | null>(null);

  const [simClockMs, setSimClockMs] = useState<number>(() => Date.now());
  const [simEspSeq, setSimEspSeq] = useState<number | null>(null);

  const [rangeKey, setRangeKey] = useState<HistoryRangeKey>('24h');
  const [selectedSample, setSelectedSample] = useState<WeatherSample | null>(null);
  const [lastCatchUpWindow, setLastCatchUpWindow] = useState<{
    startMs: number;
    endMs: number;
  } | null>(null);

  const samplesRef = useRef(samples);
  samplesRef.current = samples;
  const watermarkRef = useRef(watermark);
  watermarkRef.current = watermark;
  const sessionsRef = useRef(sessions);
  sessionsRef.current = sessions;
  const syncingRef = useRef(false);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return;
    const listener = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, []);

  const isDark =
    appearance.colorMode === 'dark' || (appearance.colorMode === 'system' && systemDark);

  useEffect(() => {
    applyAppearanceToDocument(appearance, isDark);
    saveAppearance(appearance);
  }, [appearance, isDark]);

  const activePalette = useMemo(() => getAccentPalette(appearance.accent), [appearance.accent]);
  const activeThemeMeta = useMemo(
    () => THEME_STYLES.find((t) => t.id === appearance.themeStyle) ?? THEME_STYLES[0],
    [appearance.themeStyle]
  );

  const temperatureSeries = useMemo<ChartSeriesDef[]>(
    () => [
      { key: 'tavg', label: 'Avg Temp', color: activePalette.temp, getValue: (s) => s.tavg },
      { key: 't1', label: 'T1 (DHT11)', color: activePalette.t1, dashed: true, getValue: (s) => s.t1 },
      { key: 't2', label: 'T2 (DHT11)', color: activePalette.t2, dashed: true, getValue: (s) => s.t2 },
      { key: 't3', label: 'T3 (BMP180)', color: activePalette.t3, dashed: true, getValue: (s) => s.t3 },
    ],
    [activePalette]
  );

  const pressureSeries = useMemo<ChartSeriesDef[]>(
    () => [
      {
        key: 'sealevel',
        label: 'Sea-level Pressure',
        color: activePalette.pressure,
        getValue: (s) => s.sealevel ?? s.pressure,
      },
    ],
    [activePalette]
  );

  const humiditySeries = useMemo<ChartSeriesDef[]>(
    () => [
      { key: 'havg', label: 'Avg RH', color: activePalette.humidity, getValue: (s) => s.havg },
      { key: 'h1', label: 'RH1 (DHT11)', color: activePalette.h1, dashed: true, getValue: (s) => s.h1 },
      { key: 'h2', label: 'RH2 (DHT11)', color: activePalette.h2, dashed: true, getValue: (s) => s.h2 },
    ],
    [activePalette]
  );

  const activeBaseUrl = stationMode === 'simulator' ? '' : espUrl.trim();

  const refreshSimStatus = useCallback(async (): Promise<{ simNowMs: number; seq: number } | null> => {
    if (stationMode !== 'simulator') return null;
    try {
      const res = await fetch('/api/sim/status', { cache: 'no-store' });
      if (!res.ok) return null;
      const data = (await res.json()) as { simNowMs: number; seq: number };
      setSimClockMs(data.simNowMs);
      setSimEspSeq(data.seq);
      return data;
    } catch {
      return null;
    }
  }, [stationMode]);

  const performSync = useCallback(async () => {
    if (syncingRef.current) return;
    syncingRef.current = true;
    setIsSyncing(true);
    setErrorMessage(null);

    try {
      let refNowMs = Date.now();
      if (stationMode === 'simulator') {
        const status = await refreshSimStatus();
        if (status) refNowMs = status.simNowMs;
      }

      const result = await syncSinceLastConnection(
        activeBaseUrl,
        samplesRef.current,
        watermarkRef.current,
        refNowMs
      );

      setLiveData(result.liveData);
      setSamples(result.samples);
      setWatermark(result.watermark);
      const nextSessions = [result.session, ...sessionsRef.current].slice(0, 50);
      setSessions(nextSessions);

      saveStoredSamples(result.samples);
      saveWatermark(result.watermark);
      saveSyncSessions(nextSessions);

      if (result.session.windowStartMs !== null && result.session.windowEndMs !== null) {
        setLastCatchUpWindow({
          startMs: result.session.windowStartMs,
          endMs: result.session.windowEndMs,
        });
      }

      if (stationMode === 'simulator' && result.watermark.lastEspSeq !== null) {
        setSimEspSeq(result.watermark.lastEspSeq);
      }

      setWifiConnected(true);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach the ESP-12e weather station.';
      setErrorMessage(
        stationMode === 'esp-wifi'
          ? `Could not reach ${activeBaseUrl}. Connect this device to the MikeWeather Wi-Fi access point and verify the ESP-12e IP address. (${message})`
          : `Sync failed: ${message}`
      );
    } finally {
      syncingRef.current = false;
      setIsSyncing(false);
    }
  }, [activeBaseUrl, refreshSimStatus, stationMode]);

  useEffect(() => {
    void performSync();
  }, [performSync]);

  useEffect(() => {
    if (!autoSyncOnReconnect) return;
    const handleOnline = () => {
      if (wifiConnected || stationMode === 'esp-wifi') {
        void performSync();
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [autoSyncOnReconnect, performSync, stationMode, wifiConnected]);

  useEffect(() => {
    if (!wifiConnected) return;

    const timer = window.setInterval(async () => {
      if (syncingRef.current) return;
      try {
        const res = await fetch(`${activeBaseUrl.replace(/\/+$/, '')}/data`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = (await res.json()) as EspDataPayload;
        setLiveData(data);

        let nowMs = Date.now();
        if (stationMode === 'simulator') {
          const status = await refreshSimStatus();
          if (status) nowMs = status.simNowMs;
        }

        const latestStored = samplesRef.current[samplesRef.current.length - 1];
        if (!latestStored || nowMs - latestStored.timestamp >= 300_000) {
          const liveSample = parseLivePayload(data, nowMs);
          const merged = mergeSamples(samplesRef.current, [liveSample], nowMs).merged;
          setSamples(merged);
          saveStoredSamples(merged);
        }
      } catch {
        // Silent retry on next poll
      }
    }, 2000);

    return () => window.clearInterval(timer);
  }, [activeBaseUrl, refreshSimStatus, stationMode, wifiConnected]);

  const handleDisconnect = () => {
    setWifiConnected(false);
    setErrorMessage(null);
  };

  const handleConnectAndSync = () => {
    setWifiConnected(true);
    void performSync();
  };

  const handleSimulateGap = async (minutes: number) => {
    setErrorMessage(null);
    try {
      const res = await fetch('/api/sim/advance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ minutes }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { seq: number; simNowMs: number };
      setSimEspSeq(data.seq);
      setSimClockMs(data.simNowMs);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to advance simulator clock.');
    }
  };

  const handleSimulateReboot = async () => {
    setErrorMessage(null);
    try {
      const res = await fetch('/api/sim/reboot', { method: 'POST' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { seq: number; simNowMs: number };
      setSimEspSeq(data.seq);
      setSimClockMs(data.simNowMs);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to simulate ESP reboot.');
    }
  };

  const handleClearArchive = () => {
    clearLocalArchive();
    setSamples([]);
    setWatermark({ ...EMPTY_WATERMARK });
    setSessions([]);
    setSelectedSample(null);
    setLastCatchUpWindow(null);
  };

  const handleExport = (format: 'csv' | 'json') => {
    const content =
      format === 'csv'
        ? samplesToCsv(samples)
        : JSON.stringify({ watermark, samples, sessions }, null, 2);
    const mime = format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `mikeweather-history-${new Date().toISOString().slice(0, 10)}.${format}`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const activeRange = RANGE_OPTIONS.find((r) => r.key === rangeKey) ?? RANGE_OPTIONS[0];
  const referenceNowMs = useMemo(() => {
    const latestTs = samples.length ? samples[samples.length - 1].timestamp : Date.now();
    return Math.max(latestTs, stationMode === 'simulator' ? simClockMs : Date.now());
  }, [samples, simClockMs, stationMode]);

  const rangeStartMs = referenceNowMs - activeRange.days * 24 * 60 * 60 * 1000;
  const visibleSamples = useMemo(
    () => samples.filter((s) => s.timestamp >= rangeStartMs && s.timestamp <= referenceNowMs),
    [samples, rangeStartMs, referenceNowMs]
  );

  const pressureTrend = useMemo(
    () => computePressureTrend(samples, referenceNowMs),
    [samples, referenceNowMs]
  );
  const summaries = useMemo(() => computeSummaries(visibleSamples), [visibleSamples]);

  const simPendingCount = useMemo(() => {
    if (stationMode !== 'simulator' || wifiConnected || simEspSeq === null) return null;
    if (watermark.lastEspSeq === null) return simEspSeq;
    if (simEspSeq < watermark.lastEspSeq) return simEspSeq;
    return Math.max(0, simEspSeq - watermark.lastEspSeq);
  }, [stationMode, wifiConnected, simEspSeq, watermark.lastEspSeq]);

  const latestReading = samples[samples.length - 1] ?? null;
  const displayTempAvg = liveData?.tavg ?? latestReading?.tavg ?? null;
  const displayT1 = liveData?.t1 ?? latestReading?.t1 ?? null;
  const displayT2 = liveData?.t2 ?? latestReading?.t2 ?? null;
  const displayT3 = liveData?.t3 ?? latestReading?.t3 ?? null;
  const displayH1 = liveData?.h1 ?? latestReading?.h1 ?? null;
  const displayH2 = liveData?.h2 ?? latestReading?.h2 ?? null;
  const displayStationP = liveData?.pressure ?? latestReading?.pressure ?? null;
  const displaySeaLevelP = liveData?.sealevel ?? latestReading?.sealevel ?? null;
  const displaySensorCount =
    liveData?.tn ?? [displayT1, displayT2, displayT3].filter((v) => v !== null).length;

  return (
    <div className="mw-canvas min-h-screen">
      {/* Top Bar */}
      <header className="mw-header sticky top-0 z-20">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-5 py-3.5">
          <a
            href="#overview"
            className="text-base font-bold tracking-tight whitespace-nowrap shrink-0"
          >
            MikeWeather
          </a>

          <nav className="mw-muted hidden items-center gap-6 text-sm font-medium md:flex">
            <a
              href="#overview"
              className="whitespace-nowrap shrink-0 transition-opacity hover:opacity-100"
            >
              Overview
            </a>
            <a
              href="#history"
              className="whitespace-nowrap shrink-0 transition-opacity hover:opacity-100"
            >
              History
            </a>
            <a
              href="#sync-log"
              className="whitespace-nowrap shrink-0 transition-opacity hover:opacity-100"
            >
              Sync Log
            </a>
            <a
              href="#export"
              className="whitespace-nowrap shrink-0 transition-opacity hover:opacity-100"
            >
              Archive
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open theme and colour settings"
              title="Theme & colour settings"
              className="mw-btn-secondary inline-flex h-9 w-9 items-center justify-center shrink-0"
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={wifiConnected ? () => void performSync() : handleConnectAndSync}
              disabled={isSyncing}
              className="mw-btn-primary px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {isSyncing ? 'Syncing…' : wifiConnected ? 'Sync Now' : 'Connect & Sync'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] space-y-8 px-5 py-7">
        {/* Section 1: Wi-Fi Connection & Catch-Up Sync Control */}
        <div id="overview" className="scroll-mt-20 space-y-5">
          <WifiSyncPanel
            stationMode={stationMode}
            onChangeStationMode={(mode) => {
              setStationMode(mode);
              setErrorMessage(null);
            }}
            espUrl={espUrl}
            onChangeEspUrl={setEspUrl}
            wifiConnected={wifiConnected}
            isSyncing={isSyncing}
            autoSyncOnReconnect={autoSyncOnReconnect}
            onToggleAutoSync={setAutoSyncOnReconnect}
            watermark={watermark}
            lastSession={sessions[0] ?? null}
            storedCount={samples.length}
            simPendingCount={simPendingCount}
            errorMessage={errorMessage}
            onConnectAndSync={handleConnectAndSync}
            onDisconnect={handleDisconnect}
            onSyncNow={() => void performSync()}
            onSimulateGap={(mins) => void handleSimulateGap(mins)}
            onSimulateReboot={() => void handleSimulateReboot()}
          />

          {/* Focal Telemetry Row */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <section className="mw-card flex flex-col justify-between p-6 lg:col-span-4">
              <div>
                <div className="mw-muted text-xs font-medium">Average Temperature</div>
                <div className="mt-2 flex items-baseline font-mono tabular-nums">
                  <span
                    className="text-5xl font-semibold tracking-tight"
                    style={{ color: 'var(--mw-temp)' }}
                  >
                    {formatNum(displayTempAvg, 1)}
                  </span>
                  <span className="mw-muted ml-1.5 text-lg font-medium">°C</span>
                </div>
              </div>

              <div className="mw-divider mw-muted mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 border-t pt-3 text-xs">
                <span>
                  {displaySensorCount > 0
                    ? `Averaged across ${displaySensorCount} of 3 sensors`
                    : 'Waiting for live sensor reading'}
                </span>
                {liveData && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      ESP uptime {formatDuration(liveData.up)}
                    </span>
                  </>
                )}
              </div>
            </section>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-8">
              <section className="mw-card p-5">
                <div className="mw-muted flex items-center justify-between text-xs">
                  <span>Sensor 1 · DHT11</span>
                  <span>{displayT1 === null && displayH1 === null ? 'No signal' : 'Nominal'}</span>
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-4">
                  <div
                    className="font-mono text-2xl font-semibold tabular-nums"
                    style={{ color: 'var(--mw-temp)' }}
                  >
                    {formatNum(displayT1, 1)}
                    <span className="mw-muted ml-1 text-xs font-normal">°C</span>
                  </div>
                  <div
                    className="font-mono text-xl font-semibold tabular-nums"
                    style={{ color: 'var(--mw-humidity)' }}
                  >
                    <span className="mw-muted mr-1 text-xs font-normal">RH</span>
                    {formatNum(displayH1, 0)}
                    <span className="mw-muted ml-0.5 text-xs font-normal">%</span>
                  </div>
                </div>
                <div className="mw-progress-track mt-3 h-1.5 w-full overflow-hidden rounded-full">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(0, Math.min(100, displayH1 ?? 0))}%`,
                      backgroundColor: 'var(--mw-humidity)',
                    }}
                  />
                </div>
              </section>

              <section className="mw-card p-5">
                <div className="mw-muted flex items-center justify-between text-xs">
                  <span>Sensor 2 · DHT11</span>
                  <span>{displayT2 === null && displayH2 === null ? 'No signal' : 'Nominal'}</span>
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-4">
                  <div
                    className="font-mono text-2xl font-semibold tabular-nums"
                    style={{ color: 'var(--mw-temp)' }}
                  >
                    {formatNum(displayT2, 1)}
                    <span className="mw-muted ml-1 text-xs font-normal">°C</span>
                  </div>
                  <div
                    className="font-mono text-xl font-semibold tabular-nums"
                    style={{ color: 'var(--mw-humidity)' }}
                  >
                    <span className="mw-muted mr-1 text-xs font-normal">RH</span>
                    {formatNum(displayH2, 0)}
                    <span className="mw-muted ml-0.5 text-xs font-normal">%</span>
                  </div>
                </div>
                <div className="mw-progress-track mt-3 h-1.5 w-full overflow-hidden rounded-full">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(0, Math.min(100, displayH2 ?? 0))}%`,
                      backgroundColor: 'var(--mw-humidity)',
                    }}
                  />
                </div>
              </section>

              <section className="mw-card p-5">
                <div className="mw-muted flex items-center justify-between text-xs">
                  <span>Sensor 3 · BMP180</span>
                  <span>{displayT3 === null ? 'No signal' : 'Nominal'}</span>
                </div>
                <div
                  className="mt-3 font-mono text-2xl font-semibold tabular-nums"
                  style={{ color: 'var(--mw-temp)' }}
                >
                  {formatNum(displayT3, 1)}
                  <span className="mw-muted ml-1 text-xs font-normal">°C</span>
                </div>
                <div className="mw-muted mt-2 font-mono text-xs tabular-nums">
                  Station pressure: {formatNum(displayStationP, 1)} hPa
                </div>
              </section>

              <section className="mw-card p-5">
                <div className="mw-muted flex items-center justify-between text-xs">
                  <span>Sea-Level Pressure</span>
                  <span>33 m altitude</span>
                </div>
                <div
                  className="mt-3 font-mono text-2xl font-semibold tabular-nums"
                  style={{ color: 'var(--mw-pressure)' }}
                >
                  {formatNum(displaySeaLevelP, 1)}
                  <span className="mw-muted ml-1 text-xs font-normal">hPa</span>
                </div>
                <div className="mw-muted mt-2 font-mono text-xs tabular-nums">
                  Trend: {pressureTrend.label}
                </div>
              </section>
            </div>
          </div>
        </div>

        {/* Section 2: Downloaded Sensor History Charts */}
        <section id="history" className="scroll-mt-20 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Downloaded Sensor History</h2>
              <p className="mw-muted text-xs">
                {visibleSamples.length} readings in selected window · Hover or click any chart to
                inspect exact coordinates
              </p>
            </div>

            <div className="mw-segmented inline-flex self-start p-1">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setRangeKey(opt.key);
                    setSelectedSample(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    rangeKey === opt.key ? 'mw-segmented-active' : 'mw-muted'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <TelemetryChart
              title={`Temperature · ${activeRange.label}`}
              unit="°C"
              decimals={1}
              minSpan={3}
              samples={visibleSamples}
              series={temperatureSeries}
              rangeStartMs={rangeStartMs}
              rangeEndMs={referenceNowMs}
              catchUpWindow={lastCatchUpWindow}
              selectedTimestamp={selectedSample?.timestamp ?? null}
              onSelectSample={setSelectedSample}
            />

            <TelemetryChart
              title={`Sea-Level Pressure · ${activeRange.label}`}
              unit="hPa"
              decimals={1}
              minSpan={4}
              samples={visibleSamples}
              series={pressureSeries}
              rangeStartMs={rangeStartMs}
              rangeEndMs={referenceNowMs}
              catchUpWindow={lastCatchUpWindow}
              selectedTimestamp={selectedSample?.timestamp ?? null}
              onSelectSample={setSelectedSample}
            />

            <TelemetryChart
              title={`Relative Humidity · ${activeRange.label}`}
              unit="% RH"
              decimals={0}
              minSpan={10}
              bounds={[0, 100]}
              samples={visibleSamples}
              series={humiditySeries}
              rangeStartMs={rangeStartMs}
              rangeEndMs={referenceNowMs}
              catchUpWindow={lastCatchUpWindow}
              selectedTimestamp={selectedSample?.timestamp ?? null}
              onSelectSample={setSelectedSample}
            />
          </div>

          {selectedSample && (
            <div className="mw-card flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
                <span className="font-sans font-semibold">Selected Reading</span>
                <span>{formatTimestamp(selectedSample.timestamp)}</span>
                <span>Tavg {formatNum(selectedSample.tavg, 1)} °C</span>
                <span>RH {formatNum(selectedSample.havg, 0)} %</span>
                <span>
                  Pressure {formatNum(selectedSample.sealevel ?? selectedSample.pressure, 1)} hPa
                </span>
                <span className="mw-muted">
                  Source: {selectedSample.source === 'history' ? 'ESP /history' : 'ESP /data'}
                  {selectedSample.seq !== undefined ? ` (#${selectedSample.seq})` : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSample(null)}
                className="text-xs font-medium hover:underline"
                style={{ color: 'var(--mw-primary)' }}
              >
                Clear selection
              </button>
            </div>
          )}

          {/* Period Summary Table */}
          {summaries.length > 0 && (
            <div className="mw-card overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="mw-divider mw-muted border-b">
                    <th className="px-5 py-3 font-medium">Channel ({activeRange.label})</th>
                    <th className="px-4 py-3 text-right font-medium">Average</th>
                    <th className="px-4 py-3 text-right font-medium">Minimum</th>
                    <th className="px-4 py-3 text-right font-medium">Maximum</th>
                    <th className="px-5 py-3 text-right font-medium">Samples</th>
                  </tr>
                </thead>
                <tbody>
                  {summaries.map((row) => (
                    <tr key={row.label} className="mw-divider border-t first:border-t-0">
                      <td className="px-5 py-2.5 font-medium">{row.label}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {row.avg.toFixed(row.decimals)} {row.unit}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {row.min.toFixed(row.decimals)} {row.unit}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {row.max.toFixed(row.decimals)} {row.unit}
                      </td>
                      <td className="mw-muted px-5 py-2.5 text-right font-mono tabular-nums">
                        {row.count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Section 3: Wi-Fi Sync Session Log */}
        <section id="sync-log" className="scroll-mt-20 space-y-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Wi-Fi Sync Session Log</h2>
            <p className="mw-muted text-xs">
              Every reconnect records how much history was downloaded from the ESP-12e since the
              previous connection
            </p>
          </div>

          <div className="mw-card overflow-x-auto">
            {sessions.length === 0 ? (
              <div className="mw-muted px-5 py-8 text-center text-xs">
                No sync sessions recorded yet. Connect to MikeWeather Wi-Fi to download history.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="mw-divider mw-muted border-b">
                    <th className="px-5 py-3 font-medium">Synced At</th>
                    <th className="px-4 py-3 font-medium">Request</th>
                    <th className="px-4 py-3 font-medium">Sync Type</th>
                    <th className="px-4 py-3 text-right font-medium">Time Away</th>
                    <th className="px-4 py-3 text-right font-medium">Downloaded</th>
                    <th className="px-5 py-3 text-right font-medium">Sequence</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.slice(0, 12).map((session) => (
                    <tr key={session.id} className="mw-divider border-t first:border-t-0">
                      <td className="px-5 py-2.5 font-mono tabular-nums">
                        {formatTimestamp(session.syncedAtMs)}
                      </td>
                      <td className="mw-muted px-4 py-2.5 font-mono">{session.queryPath}</td>
                      <td className="px-4 py-2.5">
                        {session.mode === 'incremental'
                          ? 'Incremental catch-up'
                          : session.mode === 'reboot-recovery'
                            ? 'ESP reboot recovery'
                            : 'Initial full sync'}
                      </td>
                      <td className="mw-muted px-4 py-2.5 text-right font-mono tabular-nums">
                        {session.timeAwaySec !== null
                          ? formatDuration(session.timeAwaySec)
                          : 'First sync'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        <span className="font-medium" style={{ color: 'var(--mw-sync)' }}>
                          +{session.addedCount} new
                        </span>
                        {session.duplicatesSkipped > 0 && (
                          <span className="mw-muted ml-1.5">
                            ({session.duplicatesSkipped} skipped)
                          </span>
                        )}
                      </td>
                      <td className="mw-muted px-5 py-2.5 text-right font-mono tabular-nums">
                        {session.fromSeq !== null && session.toSeq !== null
                          ? `#${session.fromSeq} → #${session.toSeq}`
                          : session.toSeq !== null
                            ? `#${session.toSeq}`
                            : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Section 4: Archive & Export */}
        <section
          id="export"
          className="mw-card scroll-mt-20 flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
        >
          <div className="space-y-1">
            <h2 className="text-sm font-semibold">Local Archive & Export</h2>
            <p className="mw-muted text-xs">
              60-day retention policy · Active theme: {activeThemeMeta.name} ·{' '}
              {activePalette.name}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleExport('csv')}
              disabled={samples.length === 0}
              className="mw-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium whitespace-nowrap disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('json')}
              disabled={samples.length === 0}
              className="mw-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium whitespace-nowrap disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={handleClearArchive}
              disabled={samples.length === 0 && sessions.length === 0}
              className="mw-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-rose-600 whitespace-nowrap disabled:opacity-45 dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Archive</span>
            </button>
          </div>
        </section>
      </main>

      <ThemeSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={appearance}
        onChange={setAppearance}
      />
    </div>
  );
}

export default App;
