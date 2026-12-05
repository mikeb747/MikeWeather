export interface EspDataPayload {
  t1: number | null;
  t2: number | null;
  t3: number | null;
  tavg: number | null;
  tn: number;
  h1: number | null;
  h2: number | null;
  pressure: number | null;
  sealevel: number | null;
  co2?: number | null;
  altitude?: number | null;
  epoch?: number | null;
  oled?: boolean;
  oledMode?: number;
  up: number;
}

export interface EspHistoryPayload {
  size: number;
  interval: number;
  since: number;
  seq?: number;
  oldestSeq?: number;
  up?: number;
  t: Array<number | null>;
  t1?: Array<number | null>;
  t2?: Array<number | null>;
  t3?: Array<number | null>;
  p: Array<number | null>;
  praw?: Array<number | null>;
  h?: Array<number | null>;
}

export interface WeatherSample {
  timestamp: number;
  t1: number | null;
  t2: number | null;
  t3: number | null;
  tavg: number | null;
  h1: number | null;
  h2: number | null;
  havg: number | null;
  pressure: number | null;
  sealevel: number | null;
  co2?: number | null;
  source: 'history' | 'live';
  seq?: number;
}

export interface SyncWatermark {
  lastSyncedAtMs: number | null;
  lastEspSeq: number | null;
  lastEspUptimeSec: number | null;
  espRebootDetected: boolean;
}

export interface SyncSession {
  id: string;
  syncedAtMs: number;
  timeAwaySec: number | null;
  endpoint: string;
  queryPath: string;
  mode: 'incremental' | 'full-catchup' | 'reboot-recovery';
  fetchedCount: number;
  addedCount: number;
  duplicatesSkipped: number;
  fromSeq: number | null;
  toSeq: number | null;
  windowStartMs: number | null;
  windowEndMs: number | null;
}

export type StationMode = 'simulator' | 'esp-wifi';

export type HistoryRangeKey = '24h' | '7d' | '30d' | '60d';

export interface RangeOption {
  key: HistoryRangeKey;
  label: string;
  days: number;
}

export interface ReadingSummary {
  label: string;
  unit: string;
  decimals: number;
  avg: number;
  min: number;
  max: number;
  count: number;
}

export interface KnownHotspot {
  ssid: string;
  dataUrl: string;
  lastSyncedAtMs: number | null;
  totalReadingsSynced: number;
  notes?: string;
}

export interface ScannedWifiNetwork {
  ssid: string;
  hostsEspData: boolean;
  dataUrl: string;
  available: boolean;
  rssiDbm: number;
  description: string;
}

export interface DataHostProbe {
  checkedAtMs: number;
  connectedSsid: string;
  targetUrl: string;
  hostsData: boolean;
  reason: string;
}

export type OledMode = 'all' | 'big_temp' | 'temp_rh' | 'pressure' | 'custom' | 'off';
export type OledRotation = 0 | 90 | 180 | 270;

export interface OledConfig {
  attached: boolean;
  mode: OledMode;
  autoCycle: boolean;
  invert: boolean;
  dim: boolean;
  rotation: OledRotation;
  flip: boolean;
  line1: string;
  line2: string;
}

export interface StationConfig {
  altitude: number;
  epoch: number | null;
  timeSynced: boolean;
  up?: number;
}

