import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Moon, Sun, Trash2 } from 'lucide-react';
import { TelemetryChart, type ChartSeriesDef } from './components/TelemetryChart';
import { WifiSyncPanel } from './components/WifiSyncPanel';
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
  parseLivePayload,
  mergeSamples,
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

const TEMPERATURE_SERIES: ChartSeriesDef[] = [
  { key: 'tavg', label: 'Avg Temp', color: '#ea580c', getValue: (s) => s.tavg },
  { key: 't1', label: 'T1 (DHT11)', color: '#d97706', dashed: true, getValue: (s) => s.t1 },
  { key: 't2', label: 'T2 (DHT11)', color: '#0284c7', dashed: true, getValue: (s) => s.t2 },
  { key: 't3', label: 'T3 (BMP180)', color: '#7c3aed', dashed: true, getValue: (s) => s.t3 },
];

const PRESSURE_SERIES: ChartSeriesDef[] = [
  {
    key: 'sealevel',
    label: 'Sea-level Pressure',
    color: '#4f46e5',
    getValue: (s) => s.sealevel ?? s.pressure,
  },
];

const HUMIDITY_SERIES: ChartSeriesDef[] = [
  { key: 'havg', label: 'Avg RH', color: '#0284c7', getValue: (s) => s.havg },
  { key: 'h1', label: 'RH1 (DHT11)', color: '#0891b2', dashed: true, getValue: (s) => s.h1 },
  { key: 'h2', label: 'RH2 (DHT11)', color: '#db2777', dashed: true, getValue: (s) => s.h2 },
];

function formatNum(value: number | null | undefined, decimals: number): string {
  return typeof value === 'number' && Number.isFinite(value) ? value.toFixed(decimals) : '--';
}

export function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });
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
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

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

  // Initial connect & sync on mount
  useEffect(() => {
    void performSync();
  }, [performSync]);

  // Automatic catch-up sync when browser reports Wi-Fi/network reconnects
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

  // Live 2-second sensor polling while connected to the ESP-12e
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

        // Update latest live point smoothly when a 5-minute boundary passes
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
      format === 'csv' ? samplesToCsv(samples) : JSON.stringify({ watermark, samples, sessions }, null, 2);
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
    if (simEspSeq < watermark.lastEspSeq) return simEspSeq; // ESP rebooted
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
  const displaySensorCount = liveData?.tn ?? [displayT1, displayT2, displayT3].filter((v) => v !== null).length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-5 py-3.5">
          <a
            href="#overview"
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100"
          >
            MikeWeather
          </a>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex dark:text-slate-400">
            <a
              href="#overview"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-slate-100"
            >
              Overview
            </a>
            <a
              href="#history"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-slate-100"
            >
              History
            </a>
            <a
              href="#sync-log"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-slate-100"
            >
              Sync Log
            </a>
            <a
              href="#export"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-slate-100"
            >
              Archive
            </a>
          </nav>

          <button
            type="button"
            onClick={wifiConnected ? () => void performSync() : handleConnectAndSync}
            disabled={isSyncing}
            className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-sky-700 disabled:opacity-50"
          >
            {isSyncing ? 'Syncing…' : wifiConnected ? 'Sync Now' : 'Connect & Sync'}
          </button>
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

          {/* Focal Telemetry Row: Average Temperature Anchor + 4 Sensor Cards */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Average Temperature
                </div>
                <div className="mt-2 flex items-baseline font-mono tabular-nums">
                  <span className="text-5xl font-semibold tracking-tight text-orange-600 dark:text-orange-400">
                    {formatNum(displayTempAvg, 1)}
                  </span>
                  <span className="ml-1.5 text-lg font-medium text-slate-400">°C</span>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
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
              <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Sensor 1 · DHT11</span>
                  <span>{displayT1 === null && displayH1 === null ? 'No signal' : 'Nominal'}</span>
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-4">
                  <div className="font-mono text-2xl font-semibold tabular-nums text-orange-600 dark:text-orange-400">
                    {formatNum(displayT1, 1)}
                    <span className="ml-1 text-xs font-normal text-slate-400">°C</span>
                  </div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-sky-600 dark:text-sky-400">
                    <span className="mr-1 text-xs font-normal text-slate-400">RH</span>
                    {formatNum(displayH1, 0)}
                    <span className="ml-0.5 text-xs font-normal text-slate-400">%</span>
                  </div>
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-sky-600 transition-all duration-300 dark:bg-sky-400"
                    style={{ width: `${Math.max(0, Math.min(100, displayH1 ?? 0))}%` }}
                  />
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Sensor 2 · DHT11</span>
                  <span>{displayT2 === null && displayH2 === null ? 'No signal' : 'Nominal'}</span>
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-4">
                  <div className="font-mono text-2xl font-semibold tabular-nums text-orange-600 dark:text-orange-400">
                    {formatNum(displayT2, 1)}
                    <span className="ml-1 text-xs font-normal text-slate-400">°C</span>
                  </div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-sky-600 dark:text-sky-400">
                    <span className="mr-1 text-xs font-normal text-slate-400">RH</span>
                    {formatNum(displayH2, 0)}
                    <span className="ml-0.5 text-xs font-normal text-slate-400">%</span>
                  </div>
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-sky-600 transition-all duration-300 dark:bg-sky-400"
                    style={{ width: `${Math.max(0, Math.min(100, displayH2 ?? 0))}%` }}
                  />
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Sensor 3 · BMP180</span>
                  <span>{displayT3 === null ? 'No signal' : 'Nominal'}</span>
                </div>
                <div className="mt-3 font-mono text-2xl font-semibold tabular-nums text-orange-600 dark:text-orange-400">
                  {formatNum(displayT3, 1)}
                  <span className="ml-1 text-xs font-normal text-slate-400">°C</span>
                </div>
                <div className="mt-2 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  Station pressure: {formatNum(displayStationP, 1)} hPa
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Sea-Level Pressure</span>
                  <span>33 m altitude</span>
                </div>
                <div className="mt-3 font-mono text-2xl font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
                  {formatNum(displaySeaLevelP, 1)}
                  <span className="ml-1 text-xs font-normal text-slate-400">hPa</span>
                </div>
                <div className="mt-2 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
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
              <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                Downloaded Sensor History
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {visibleSamples.length} readings in selected window · Hover or click any chart to
                inspect exact coordinates
              </p>
            </div>

            <div className="inline-flex self-start rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setRangeKey(opt.key);
                    setSelectedSample(null);
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    rangeKey === opt.key
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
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
              series={TEMPERATURE_SERIES}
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
              series={PRESSURE_SERIES}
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
              series={HUMIDITY_SERIES}
              rangeStartMs={rangeStartMs}
              rangeEndMs={referenceNowMs}
              catchUpWindow={lastCatchUpWindow}
              selectedTimestamp={selectedSample?.timestamp ?? null}
              onSelectSample={setSelectedSample}
            />
          </div>

          {selectedSample && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                <span className="font-sans font-semibold text-slate-900 dark:text-slate-100">
                  Selected Reading
                </span>
                <span>{formatTimestamp(selectedSample.timestamp)}</span>
                <span>Tavg {formatNum(selectedSample.tavg, 1)} °C</span>
                <span>RH {formatNum(selectedSample.havg, 0)} %</span>
                <span>Pressure {formatNum(selectedSample.sealevel ?? selectedSample.pressure, 1)} hPa</span>
                <span className="text-slate-400">
                  Source: {selectedSample.source === 'history' ? 'ESP /history' : 'ESP /data'}
                  {selectedSample.seq !== undefined ? ` (#${selectedSample.seq})` : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSample(null)}
                className="text-xs font-medium text-sky-600 hover:underline dark:text-sky-400"
              >
                Clear selection
              </button>
            </div>
          )}

          {/* Period Summary Table */}
          {summaries.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="px-5 py-3 font-medium">Channel ({activeRange.label})</th>
                    <th className="px-4 py-3 text-right font-medium">Average</th>
                    <th className="px-4 py-3 text-right font-medium">Minimum</th>
                    <th className="px-4 py-3 text-right font-medium">Maximum</th>
                    <th className="px-5 py-3 text-right font-medium">Samples</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {summaries.map((row) => (
                    <tr key={row.label} className="text-slate-700 dark:text-slate-300">
                      <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                        {row.label}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {row.avg.toFixed(row.decimals)} {row.unit}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {row.min.toFixed(row.decimals)} {row.unit}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {row.max.toFixed(row.decimals)} {row.unit}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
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
            <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              Wi-Fi Sync Session Log
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Every reconnect records how much history was downloaded from the ESP-12e since the
              previous connection
            </p>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {sessions.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No sync sessions recorded yet. Connect to MikeWeather Wi-Fi to download history.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="px-5 py-3 font-medium">Synced At</th>
                    <th className="px-4 py-3 font-medium">Request</th>
                    <th className="px-4 py-3 font-medium">Sync Type</th>
                    <th className="px-4 py-3 text-right font-medium">Time Away</th>
                    <th className="px-4 py-3 text-right font-medium">Downloaded</th>
                    <th className="px-5 py-3 text-right font-medium">Sequence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {sessions.slice(0, 12).map((session) => (
                    <tr key={session.id} className="text-slate-700 dark:text-slate-300">
                      <td className="px-5 py-2.5 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatTimestamp(session.syncedAtMs)}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-600 dark:text-slate-400">
                        {session.queryPath}
                      </td>
                      <td className="px-4 py-2.5">
                        {session.mode === 'incremental'
                          ? 'Incremental catch-up'
                          : session.mode === 'reboot-recovery'
                            ? 'ESP reboot recovery'
                            : 'Initial full sync'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {session.timeAwaySec !== null ? formatDuration(session.timeAwaySec) : 'First sync'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        <span className="font-medium text-emerald-700 dark:text-emerald-400">
                          +{session.addedCount} new
                        </span>
                        {session.duplicatesSkipped > 0 && (
                          <span className="ml-1.5 text-slate-400">
                            ({session.duplicatesSkipped} skipped)
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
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
          className="scroll-mt-20 flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Local Archive & Export
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              60-day retention policy: full 5-minute detail for 30 days, 4-hour intervals for days
              31–60. Android companion app and ESP-12e firmware share the exact same{' '}
              <code className="font-mono">/history?after=&lt;seq&gt;</code> protocol.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleExport('csv')}
              disabled={samples.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('json')}
              disabled={samples.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{darkMode ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              onClick={handleClearArchive}
              disabled={samples.length === 0 && sessions.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-xs font-medium text-rose-700 whitespace-nowrap transition-colors hover:bg-rose-50 disabled:opacity-45 dark:border-rose-900/60 dark:bg-slate-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Archive</span>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
