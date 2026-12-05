import type {
  EspDataPayload,
  EspHistoryPayload,
  ReadingSummary,
  SyncSession,
  SyncWatermark,
  WeatherSample,
} from '../types/weather';

const STORAGE_SAMPLES_KEY = 'mikeweather.samples.v1';
const STORAGE_WATERMARK_KEY = 'mikeweather.watermark.v1';
const STORAGE_SESSIONS_KEY = 'mikeweather.sessions.v1';

const FULL_DETAIL_MS = 30 * 24 * 60 * 60 * 1000;
const RETENTION_MS = 60 * 24 * 60 * 60 * 1000;
const COARSE_BUCKET_MS = 4 * 60 * 60 * 1000;
const DEDUP_WINDOW_MS = 120_000; // 2 minutes (ESP records history every 5 minutes)

export const EMPTY_WATERMARK: SyncWatermark = {
  lastSyncedAtMs: null,
  lastEspSeq: null,
  lastEspUptimeSec: null,
  espRebootDetected: false,
};

function finiteOrNull(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function detailScore(s: WeatherSample): number {
  let score = 0;
  if (s.t1 !== null) score += 2;
  if (s.t2 !== null) score += 2;
  if (s.t3 !== null) score += 2;
  if (s.h1 !== null) score += 2;
  if (s.h2 !== null) score += 2;
  if (s.tavg !== null) score += 1;
  if (s.havg !== null) score += 1;
  if (s.sealevel !== null || s.pressure !== null) score += 1;
  return score;
}

/**
 * Mirrors WeatherHistoryPolicy.retain from AndroidApp:
 * Keeps 30 days at full resolution, days 31-60 downsampled to latest per 4-hour window,
 * and drops readings older than 60 days.
 */
export function retainSamples(samples: WeatherSample[], nowMs: number): WeatherSample[] {
  const fullCutoff = nowMs - FULL_DETAIL_MS;
  const retentionCutoff = nowMs - RETENTION_MS;

  const recent: WeatherSample[] = [];
  const coarseBuckets = new Map<number, WeatherSample>();

  for (const sample of samples) {
    if (sample.timestamp >= fullCutoff) {
      recent.push(sample);
    } else if (sample.timestamp >= retentionCutoff) {
      const bucket = Math.floor(sample.timestamp / COARSE_BUCKET_MS);
      const prev = coarseBuckets.get(bucket);
      if (!prev || sample.timestamp > prev.timestamp) {
        coarseBuckets.set(bucket, sample);
      }
    }
  }

  return [...coarseBuckets.values(), ...recent].sort((a, b) => a.timestamp - b.timestamp);
}

export function loadStoredSamples(): WeatherSample[] {
  try {
    const raw = localStorage.getItem(STORAGE_SAMPLES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WeatherSample[]) : [];
  } catch {
    return [];
  }
}

export function saveStoredSamples(samples: WeatherSample[]): void {
  try {
    localStorage.setItem(STORAGE_SAMPLES_KEY, JSON.stringify(samples));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function loadWatermark(): SyncWatermark {
  try {
    const raw = localStorage.getItem(STORAGE_WATERMARK_KEY);
    if (!raw) return { ...EMPTY_WATERMARK };
    return { ...EMPTY_WATERMARK, ...(JSON.parse(raw) as Partial<SyncWatermark>) };
  } catch {
    return { ...EMPTY_WATERMARK };
  }
}

export function saveWatermark(watermark: SyncWatermark): void {
  try {
    localStorage.setItem(STORAGE_WATERMARK_KEY, JSON.stringify(watermark));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSyncSessions(): SyncSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SyncSession[]) : [];
  } catch {
    return [];
  }
}

export function saveSyncSessions(sessions: SyncSession[]): void {
  try {
    localStorage.setItem(STORAGE_SESSIONS_KEY, JSON.stringify(sessions.slice(0, 50)));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLocalArchive(): void {
  try {
    localStorage.removeItem(STORAGE_SAMPLES_KEY);
    localStorage.removeItem(STORAGE_WATERMARK_KEY);
    localStorage.removeItem(STORAGE_SESSIONS_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function parseLivePayload(payload: EspDataPayload, timestampMs: number): WeatherSample {
  const t1 = finiteOrNull(payload.t1);
  const t2 = finiteOrNull(payload.t2);
  const t3 = finiteOrNull(payload.t3);
  const temps = [t1, t2, t3].filter((v): v is number => v !== null);
  const tavg =
    finiteOrNull(payload.tavg) ??
    (temps.length ? Math.round((temps.reduce((a, b) => a + b, 0) / temps.length) * 10) / 10 : null);

  const h1 = finiteOrNull(payload.h1);
  const h2 = finiteOrNull(payload.h2);
  const hums = [h1, h2].filter((v): v is number => v !== null);
  const havg = hums.length
    ? Math.round((hums.reduce((a, b) => a + b, 0) / hums.length) * 10) / 10
    : null;

  const pressure = finiteOrNull(payload.pressure);
  const sealevel = finiteOrNull(payload.sealevel) ?? pressure;

  return {
    timestamp: timestampMs,
    t1,
    t2,
    t3,
    tavg,
    h1,
    h2,
    havg,
    pressure,
    sealevel,
    source: 'live',
  };
}

export function parseHistoryPayload(
  payload: EspHistoryPayload,
  nowMs: number,
  lastSyncedAtMs: number | null,
  usedIncrementalQuery: boolean
): WeatherSample[] {
  const intervalSec = Math.max(1, Number(payload.interval) || 300);
  const sinceSec = Math.max(0, Number(payload.since) || 0);
  const temps = Array.isArray(payload.t) ? payload.t : [];
  const t1s = Array.isArray(payload.t1) ? payload.t1 : [];
  const t2s = Array.isArray(payload.t2) ? payload.t2 : [];
  const t3s = Array.isArray(payload.t3) ? payload.t3 : [];
  const pressures = Array.isArray(payload.p) ? payload.p : [];
  const rawPressures = Array.isArray(payload.praw) ? payload.praw : [];
  const humidities = Array.isArray(payload.h) ? payload.h : [];
  const count = Math.max(temps.length, pressures.length, humidities.length);
  const newestSeq = typeof payload.seq === 'number' ? payload.seq : undefined;

  const cutoffMs = !usedIncrementalQuery && lastSyncedAtMs !== null ? lastSyncedAtMs - 15_000 : null;
  const samples: WeatherSample[] = [];

  for (let i = 0; i < count; i += 1) {
    const tavg = finiteOrNull(temps[i]);
    const t1 = finiteOrNull(t1s[i]);
    const t2 = finiteOrNull(t2s[i]);
    const t3 = finiteOrNull(t3s[i]);
    const sealevel = finiteOrNull(pressures[i]);
    const rawPressure = finiteOrNull(rawPressures[i]) ?? sealevel;
    const havg = finiteOrNull(humidities[i]);
    if (tavg === null && sealevel === null && havg === null) continue;

    const ageSec = (count - 1 - i) * intervalSec + sinceSec;
    const timestamp = nowMs - ageSec * 1000;
    if (cutoffMs !== null && timestamp <= cutoffMs) continue;

    const sampleSeq = newestSeq !== undefined ? newestSeq - (count - 1 - i) : undefined;
    samples.push({
      timestamp,
      t1,
      t2,
      t3,
      tavg,
      h1: null,
      h2: null,
      havg,
      pressure: rawPressure,
      sealevel,
      source: 'history',
      seq: sampleSeq,
    });
  }

  return samples;
}

export function mergeSamples(
  existing: WeatherSample[],
  incoming: WeatherSample[],
  nowMs: number
): { merged: WeatherSample[]; added: WeatherSample[]; duplicatesSkipped: number } {
  const working = [...existing];
  const added: WeatherSample[] = [];
  let duplicatesSkipped = 0;

  for (const candidate of [...incoming].sort((a, b) => a.timestamp - b.timestamp)) {
    const matchIdx = working.findIndex(
      (item) => Math.abs(item.timestamp - candidate.timestamp) <= DEDUP_WINDOW_MS
    );
    if (matchIdx >= 0) {
      if (detailScore(candidate) > detailScore(working[matchIdx])) {
        working[matchIdx] = candidate;
      }
      duplicatesSkipped += 1;
    } else {
      working.push(candidate);
      added.push(candidate);
    }
  }

  return {
    merged: retainSamples(working, nowMs),
    added,
    duplicatesSkipped,
  };
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 5000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Station returned HTTP ${response.status}`);
    }
    return (await response.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export interface SyncExecutionResult {
  liveData: EspDataPayload;
  samples: WeatherSample[];
  watermark: SyncWatermark;
  session: SyncSession;
  newlyAddedSamples: WeatherSample[];
}

export async function syncSinceLastConnection(
  baseUrl: string,
  existingSamples: WeatherSample[],
  watermark: SyncWatermark,
  referenceNowMs?: number
): Promise<SyncExecutionResult> {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const useIncremental = watermark.lastEspSeq !== null && watermark.lastEspSeq > 0;
  const queryPath = useIncremental ? `/history?after=${watermark.lastEspSeq}` : '/history';
  const historyUrl = `${cleanBase}${queryPath}`;
  const dataUrl = `${cleanBase}/data`;

  const [historyPayload, liveData] = await Promise.all([
    fetchJsonWithTimeout<EspHistoryPayload>(historyUrl, 6000),
    fetchJsonWithTimeout<EspDataPayload>(dataUrl, 6000),
  ]);

  const nowMs = referenceNowMs ?? Date.now();
  const espSeq = typeof historyPayload.seq === 'number' ? historyPayload.seq : null;
  const espUptime =
    typeof historyPayload.up === 'number' ? historyPayload.up : finiteOrNull(liveData.up);

  const rebootDetected =
    watermark.lastEspSeq !== null && espSeq !== null && espSeq < watermark.lastEspSeq;

  const historySamples = parseHistoryPayload(
    historyPayload,
    nowMs,
    rebootDetected ? null : watermark.lastSyncedAtMs,
    useIncremental && !rebootDetected && espSeq !== null
  );
  const liveSample = parseLivePayload(liveData, nowMs);

  const histMerge = mergeSamples(existingSamples, historySamples, nowMs);
  const finalMerge = mergeSamples(histMerge.merged, [liveSample], nowMs);

  const newlyAddedSamples = [...histMerge.added, ...finalMerge.added].sort(
    (a, b) => a.timestamp - b.timestamp
  );

  const timeAwaySec =
    watermark.lastSyncedAtMs !== null
      ? Math.max(0, Math.round((nowMs - watermark.lastSyncedAtMs) / 1000))
      : null;

  const mode: SyncSession['mode'] = rebootDetected
    ? 'reboot-recovery'
    : useIncremental
      ? 'incremental'
      : 'full-catchup';

  const session: SyncSession = {
    id: `${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
    syncedAtMs: nowMs,
    timeAwaySec,
    endpoint: cleanBase || window.location.origin,
    queryPath,
    mode,
    fetchedCount: historySamples.length,
    addedCount: newlyAddedSamples.length,
    duplicatesSkipped: histMerge.duplicatesSkipped + finalMerge.duplicatesSkipped,
    fromSeq: watermark.lastEspSeq,
    toSeq: espSeq,
    windowStartMs: newlyAddedSamples.length ? newlyAddedSamples[0].timestamp : null,
    windowEndMs: newlyAddedSamples.length
      ? newlyAddedSamples[newlyAddedSamples.length - 1].timestamp
      : null,
  };

  const nextWatermark: SyncWatermark = {
    lastSyncedAtMs: nowMs,
    lastEspSeq: espSeq ?? watermark.lastEspSeq,
    lastEspUptimeSec: espUptime,
    espRebootDetected: rebootDetected,
  };

  return {
    liveData,
    samples: finalMerge.merged,
    watermark: nextWatermark,
    session,
    newlyAddedSamples,
  };
}

export function computePressureTrend(samples: WeatherSample[], nowMs: number): {
  label: string;
  rate: number | null;
  direction: 'rising' | 'falling' | 'steady' | 'collecting';
} {
  const threeHoursMs = 3 * 60 * 60 * 1000;
  const oneHourMs = 60 * 60 * 1000;

  const recent = samples
    .filter((s) => (s.sealevel ?? s.pressure) !== null && s.timestamp <= nowMs)
    .sort((a, b) => a.timestamp - b.timestamp);

  const latest = recent[recent.length - 1];
  if (!latest) {
    return { label: 'Collecting data', rate: null, direction: 'collecting' };
  }

  const latestPressure = latest.sealevel ?? latest.pressure!;
  const targetOldestMs = latest.timestamp - threeHoursMs;
  const candidate = recent.find(
    (s) => s.timestamp >= targetOldestMs && latest.timestamp - s.timestamp >= oneHourMs
  );

  if (!candidate) {
    return { label: 'Collecting data', rate: null, direction: 'collecting' };
  }

  const elapsedMs = latest.timestamp - candidate.timestamp;
  const candidatePressure = candidate.sealevel ?? candidate.pressure!;
  const rate = ((latestPressure - candidatePressure) * threeHoursMs) / elapsedMs;

  if (rate >= 1.0) {
    return { label: `Rising · +${rate.toFixed(1)} hPa/3h`, rate, direction: 'rising' };
  }
  if (rate <= -1.0) {
    return { label: `Falling · ${rate.toFixed(1)} hPa/3h`, rate, direction: 'falling' };
  }
  return {
    label: `Steady · ${rate > 0 ? '+' : ''}${rate.toFixed(1)} hPa/3h`,
    rate,
    direction: 'steady',
  };
}

export function computeSummaries(samples: WeatherSample[]): ReadingSummary[] {
  const defs: Array<{
    label: string;
    unit: string;
    decimals: number;
    getter: (s: WeatherSample) => number | null;
  }> = [
    { label: 'Average Temperature', unit: '°C', decimals: 1, getter: (s) => s.tavg },
    { label: 'Sensor 1 (DHT11)', unit: '°C', decimals: 1, getter: (s) => s.t1 },
    { label: 'Sensor 2 (DHT11)', unit: '°C', decimals: 1, getter: (s) => s.t2 },
    { label: 'Sensor 3 (BMP180)', unit: '°C', decimals: 1, getter: (s) => s.t3 },
    { label: 'Average Humidity', unit: '% RH', decimals: 0, getter: (s) => s.havg },
    {
      label: 'Sea-Level Pressure',
      unit: 'hPa',
      decimals: 1,
      getter: (s) => s.sealevel ?? s.pressure,
    },
  ];

  const results: ReadingSummary[] = [];
  for (const def of defs) {
    const vals = samples.map(def.getter).filter((v): v is number => v !== null);
    if (!vals.length) continue;
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    results.push({
      label: def.label,
      unit: def.unit,
      decimals: def.decimals,
      avg,
      min,
      max,
      count: vals.length,
    });
  }
  return results;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}

export function formatTimestamp(ms: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}

export function samplesToCsv(samples: WeatherSample[]): string {
  const header = [
    'timestamp_iso',
    'tavg_c',
    't1_c',
    't2_c',
    't3_c',
    'havg_pct',
    'h1_pct',
    'h2_pct',
    'sealevel_hpa',
    'station_hpa',
    'source',
    'seq',
  ].join(',');

  const rows = samples.map((s) =>
    [
      new Date(s.timestamp).toISOString(),
      s.tavg ?? '',
      s.t1 ?? '',
      s.t2 ?? '',
      s.t3 ?? '',
      s.havg ?? '',
      s.h1 ?? '',
      s.h2 ?? '',
      s.sealevel ?? '',
      s.pressure ?? '',
      s.source,
      s.seq ?? '',
    ].join(',')
  );

  return [header, ...rows].join('\n');
}
