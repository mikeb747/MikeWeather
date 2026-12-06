import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration mirrored from MikeWeather.ino
const PORT = Number(process.env.PORT) || 3000;
const DEFAULT_ALTITUDE_M = 33;
const UPDATE_INTERVAL_MS = 2000;
const HIST_SIZE = 288; // 288 x 5 min = 24 h
const HIST_INTERVAL_MS = 300_000;
const BASE_STATION_FACTOR = Math.pow(1.0 - DEFAULT_ALTITUDE_M / 44330.0, 5.255);

interface SensorState {
  t1: number | null;
  t2: number | null;
  t3: number | null;
  tavg: number | null;
  tn: number;
  h1: number | null;
  h2: number | null;
  havg: number | null;
  pressure: number | null;
  sealevel: number | null;
}

interface SimulatedWifiNetwork {
  ssid: string;
  hostsEspData: boolean;
  dataUrl: string;
  available: boolean;
  rssiDbm: number;
  tempOffsetC: number;
  pressureOffsetHpa: number;
  description: string;
}

// Simulated nearby Wi-Fi landscape for testing hotspot discovery, availability,
// non-ESP Wi-Fi flagging, and automatic Wi-Fi switching in preview.
const wifiNetworks: SimulatedWifiNetwork[] = [
  {
    ssid: 'MikeWeather',
    hostsEspData: true,
    dataUrl: 'http://192.168.4.1/data',
    available: true,
    rssiDbm: -51,
    tempOffsetC: 0,
    pressureOffsetHpa: 0,
    description: 'Primary ESP-12e Weather Station',
  },
  {
    ssid: 'GardenWeather-ESP',
    hostsEspData: true,
    dataUrl: 'http://192.168.4.1/data',
    available: true,
    rssiDbm: -67,
    tempOffsetC: -1.4,
    pressureOffsetHpa: 0.4,
    description: 'Garden Shed ESP-12e Node',
  },
  {
    ssid: 'Greenhouse-ESP12',
    hostsEspData: true,
    dataUrl: 'http://192.168.4.1/data',
    available: false,
    rssiDbm: -92,
    tempOffsetC: 3.1,
    pressureOffsetHpa: -0.2,
    description: 'Greenhouse Sensor Node',
  },
  {
    ssid: 'HomeWiFi-5G',
    hostsEspData: false,
    dataUrl: 'http://192.168.4.1/data',
    available: true,
    rssiDbm: -44,
    tempOffsetC: 0,
    pressureOffsetHpa: 0,
    description: 'Home Internet Router (No ESP /data)',
  },
];

let connectedSsid = 'MikeWeather';

type OledMode = 'all' | 'big_temp' | 'temp_rh' | 'pressure' | 'custom' | 'off';
type OledRotation = 0 | 90 | 180 | 270;

interface OledState {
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

const VALID_OLED_MODES: OledMode[] = ['all', 'big_temp', 'temp_rh', 'pressure', 'custom', 'off'];

let oledState: OledState = {
  attached: true,
  mode: 'all',
  autoCycle: false,
  invert: false,
  dim: false,
  rotation: 0,
  flip: false,
  line1: 'MikeWeather',
  line2: 'ESP-12e Station',
};

let stationAltitudeM = DEFAULT_ALTITUDE_M;
let syncedEpochAnchorSec: number | null = null;
let syncedAtRealMs = 0;

function currentStationEpochSec(): number | null {
  if (syncedEpochAnchorSec === null) return null;
  return syncedEpochAnchorSec + Math.floor((Date.now() - syncedAtRealMs) / 1000);
}

function getActiveNetwork(): SimulatedWifiNetwork | undefined {
  return wifiNetworks.find((n) => n.ssid === connectedSsid);
}

// Simulated clock offset lets users test offline catch-up gaps without waiting hours
let simOffsetMs = 0;
let bootSimTimeMs = Date.now();
let lastHistSimMs = bootSimTimeMs;

function simNowMs(): number {
  return Date.now() + simOffsetMs;
}

// Ring buffers matching MikeWeather.ino (values at 0.1 resolution)
const histT: Array<number | null> = new Array(HIST_SIZE).fill(null);
const histT1: Array<number | null> = new Array(HIST_SIZE).fill(null);
const histT2: Array<number | null> = new Array(HIST_SIZE).fill(null);
const histT3: Array<number | null> = new Array(HIST_SIZE).fill(null);
const histP: Array<number | null> = new Array(HIST_SIZE).fill(null);
const histRawP: Array<number | null> = new Array(HIST_SIZE).fill(null);
const histH: Array<number | null> = new Array(HIST_SIZE).fill(null);
let histHead = 0;
let histCount = 0;
let histSeq = 0;

function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

function sampleEnvironmentAt(timestampMs: number, network?: SimulatedWifiNetwork): SensorState {
  const tempOffset = network?.tempOffsetC ?? 0;
  const pressOffset = network?.pressureOffsetHpa ?? 0;

  const hours = timestampMs / 3_600_000;
  const diurnalPhase = ((hours - 15) / 24) * Math.PI * 2;
  const baseTemp =
    19.4 + tempOffset + 4.1 * Math.cos(diurnalPhase) + 0.45 * Math.sin(hours * 0.63);
  const baseHumidity = Math.min(
    94,
    Math.max(26, 57 - 13 * Math.cos(diurnalPhase) + 2.4 * Math.cos(hours * 0.48))
  );
  const baseSeaLevel =
    1014.6 + pressOffset + 2.7 * Math.sin(hours * 0.21) + 0.95 * Math.cos(hours * 0.62);

  const jitter1 = 0.22 * Math.sin(timestampMs / 7000);
  const jitter2 = 0.22 * Math.cos(timestampMs / 9000);
  const jitter3 = 0.14 * Math.sin(timestampMs / 11000);

  const t1 = roundTo(baseTemp + 0.35 + jitter1, 1);
  const t2 = roundTo(baseTemp - 0.42 + jitter2, 1);
  const t3 = roundTo(baseTemp + 0.08 + jitter3, 1);

  const validTemps = [t1, t2, t3];
  const tn = validTemps.length;
  const tavg = roundTo(validTemps.reduce((acc, v) => acc + v, 0) / tn, 1);

  const h1 = Math.round(baseHumidity + 1 + 0.7 * Math.sin(timestampMs / 13000));
  const h2 = Math.round(baseHumidity - 1 + 0.7 * Math.cos(timestampMs / 15000));
  const havg = roundTo((h1 + h2) / 2, 1);

  const rawStationBase =
    (baseSeaLevel + 0.08 * Math.sin(timestampMs / 17000)) * BASE_STATION_FACTOR;
  const pressure = roundTo(rawStationBase, 1);
  const altFactor = Math.pow(1.0 - stationAltitudeM / 44330.0, 5.255);
  const sealevel = roundTo(pressure / altFactor, 1);

  return { t1, t2, t3, tavg, tn, h1, h2, havg, pressure, sealevel };
}

function recordHistory(sample: SensorState): void {
  histT[histHead] = sample.tavg;
  histT1[histHead] = sample.t1;
  histT2[histHead] = sample.t2;
  histT3[histHead] = sample.t3;
  histP[histHead] = sample.sealevel;
  histRawP[histHead] = sample.pressure;
  histH[histHead] = sample.havg;
  histHead = (histHead + 1) % HIST_SIZE;
  if (histCount < HIST_SIZE) {
    histCount += 1;
  }
  histSeq += 1;
}

function seedHistory(nowMs: number, sampleCount = 72): void {
  histT.fill(null);
  histT1.fill(null);
  histT2.fill(null);
  histT3.fill(null);
  histP.fill(null);
  histRawP.fill(null);
  histH.fill(null);
  histHead = 0;
  histCount = 0;
  histSeq = 0;

  const clamped = Math.max(1, Math.min(HIST_SIZE, sampleCount));
  for (let i = clamped - 1; i >= 0; i -= 1) {
    const sampleTime = nowMs - i * HIST_INTERVAL_MS;
    recordHistory(sampleEnvironmentAt(sampleTime));
  }
  bootSimTimeMs = nowMs - clamped * HIST_INTERVAL_MS;
  lastHistSimMs = nowMs;
}

seedHistory(simNowMs(), 72);
let currentState: SensorState = sampleEnvironmentAt(simNowMs(), getActiveNetwork());

setInterval(() => {
  const now = simNowMs();
  currentState = sampleEnvironmentAt(now, getActiveNetwork());
  while (now - lastHistSimMs >= HIST_INTERVAL_MS) {
    lastHistSimMs += HIST_INTERVAL_MS;
    recordHistory(sampleEnvironmentAt(lastHistSimMs, getActiveNetwork()));
  }
}, UPDATE_INTERVAL_MS);

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  // Live preview of the actual ESP-12e PROGMEM page extracted directly from index_html.h
  app.get('/esp-preview', (_req, res) => {
    try {
      const headerPath = path.join(__dirname, 'index_html.h');
      const source = fs.readFileSync(headerPath, 'utf8');
      const startMarker = 'R"rawliteral(';
      const endMarker = ')rawliteral"';
      const startIdx = source.indexOf(startMarker);
      const endIdx = source.lastIndexOf(endMarker);
      if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
        res.status(500).send('Could not locate rawliteral HTML inside index_html.h');
        return;
      }
      const html = source.slice(startIdx + startMarker.length, endIdx);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(html);
    } catch (err) {
      res
        .status(500)
        .send(`Failed to read index_html.h: ${err instanceof Error ? err.message : 'error'}`);
    }
  });

  // Mirror ESP-12e /data endpoint from MikeWeather.ino
  // Returns 404 when the simulated device is connected to a non-ESP Wi-Fi network
  app.get('/data', (_req, res) => {
    const active = getActiveNetwork();
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');

    if (!active || !active.hostsEspData) {
      res.status(404).json({
        error: `Connected Wi-Fi "${connectedSsid}" does not host http://192.168.4.1/data`,
        ssid: connectedSsid,
        hostsEspData: false,
      });
      return;
    }

    const now = simNowMs();
    currentState = sampleEnvironmentAt(now, active);
    res.json({
      t1: currentState.t1,
      t2: currentState.t2,
      t3: currentState.t3,
      tavg: currentState.tavg,
      tn: currentState.tn,
      h1: currentState.h1,
      h2: currentState.h2,
      pressure: currentState.pressure,
      sealevel: currentState.sealevel,
      altitude: roundTo(stationAltitudeM, 1),
      epoch: currentStationEpochSec(),
      oled: oledState.attached,
      oledMode: VALID_OLED_MODES.indexOf(oledState.mode),
      up: Math.max(0, Math.floor((now - bootSimTimeMs) / 1000)),
    });
  });

  // Mirror ESP-12e /config GET/POST endpoints for altitude (EEPROM) & wall-clock time sync
  app.options('/config', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.status(204).end();
  });

  app.get('/config', (_req, res) => {
    const active = getActiveNetwork();
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');
    if (!active || !active.hostsEspData) {
      res.status(404).json({ error: `Connected Wi-Fi "${connectedSsid}" does not host /config` });
      return;
    }
    const epochNow = currentStationEpochSec();
    res.json({
      altitude: roundTo(stationAltitudeM, 1),
      epoch: epochNow,
      timeSynced: epochNow !== null,
      up: Math.max(0, Math.floor((simNowMs() - bootSimTimeMs) / 1000)),
    });
  });

  app.post('/config', express.urlencoded({ extended: false }), (req, res) => {
    const active = getActiveNetwork();
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');
    if (!active || !active.hostsEspData) {
      res.status(404).json({ error: `Connected Wi-Fi "${connectedSsid}" does not host /config` });
      return;
    }

    const src = {
      ...req.query,
      ...(req.body && typeof req.body === 'object' ? req.body : {}),
    } as Record<string, unknown>;

    if (src.altitude !== undefined) {
      const parsedAlt = Number(src.altitude);
      if (Number.isFinite(parsedAlt) && parsedAlt >= -500 && parsedAlt <= 9000) {
        stationAltitudeM = roundTo(parsedAlt, 1);
        currentState = sampleEnvironmentAt(simNowMs(), active);
      }
    }

    if (src.epoch !== undefined) {
      const parsedEpoch = Number(src.epoch);
      if (Number.isFinite(parsedEpoch) && parsedEpoch >= 1_700_000_000) {
        syncedEpochAnchorSec = Math.floor(parsedEpoch);
        syncedAtRealMs = Date.now();
      }
    }

    const epochNow = currentStationEpochSec();
    res.json({
      altitude: roundTo(stationAltitudeM, 1),
      epoch: epochNow,
      timeSynced: epochNow !== null,
      up: Math.max(0, Math.floor((simNowMs() - bootSimTimeMs) / 1000)),
    });
  });

  // Mirror ESP-12e /oled GET/POST endpoints (supports both URL query params & JSON/form body)
  app.options('/oled', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.status(204).end();
  });

  app.get('/oled', (_req, res) => {
    const active = getActiveNetwork();
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');
    if (!active || !active.hostsEspData) {
      res.status(404).json({ error: `Connected Wi-Fi "${connectedSsid}" does not host /oled` });
      return;
    }
    res.json(oledState);
  });

  app.post('/oled', express.urlencoded({ extended: false }), (req, res) => {
    const active = getActiveNetwork();
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');
    if (!active || !active.hostsEspData) {
      res.status(404).json({ error: `Connected Wi-Fi "${connectedSsid}" does not host /oled` });
      return;
    }

    const src = { ...req.query, ...(req.body && typeof req.body === 'object' ? req.body : {}) } as Record<
      string,
      unknown
    >;

    const parseBool = (val: unknown, fallback: boolean): boolean => {
      if (typeof val === 'boolean') return val;
      if (val === '1' || val === 'true') return true;
      if (val === '0' || val === 'false') return false;
      return fallback;
    };

    if (typeof src.mode === 'string' && VALID_OLED_MODES.includes(src.mode as OledMode)) {
      oledState.mode = src.mode as OledMode;
    }
    const rawCycle = src.autoCycle !== undefined ? src.autoCycle : src.cycle;
    oledState.autoCycle = parseBool(rawCycle, oledState.autoCycle);
    oledState.invert = parseBool(src.invert, oledState.invert);
    oledState.dim = parseBool(src.dim, oledState.dim);
    const rawRot = src.rotation !== undefined ? src.rotation : src.rot;
    if (rawRot !== undefined) {
      const raw = Number(rawRot);
      if (raw === 90 || raw === 1) oledState.rotation = 90;
      else if (raw === 180 || raw === 2) oledState.rotation = 180;
      else if (raw === 270 || raw === 3) oledState.rotation = 270;
      else oledState.rotation = 0;
      oledState.flip = oledState.rotation === 180;
    } else if (src.flip !== undefined) {
      const flipped = parseBool(src.flip, oledState.flip);
      oledState.flip = flipped;
      oledState.rotation = flipped ? 180 : 0;
    }
    if (typeof src.line1 === 'string') {
      oledState.line1 = src.line1.slice(0, 20);
    }
    if (typeof src.line2 === 'string') {
      oledState.line2 = src.line2.slice(0, 20);
    }

    res.json(oledState);
  });

  // Mirror ESP-12e /history endpoint with optional ?after=<seq> incremental sync
  app.get('/history', (req, res) => {
    const active = getActiveNetwork();
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');

    if (!active || !active.hostsEspData) {
      res.status(404).json({
        error: `Connected Wi-Fi "${connectedSsid}" does not host http://192.168.4.1/history`,
        ssid: connectedSsid,
        hostsEspData: false,
      });
      return;
    }

    const now = simNowMs();
    const afterParam =
      typeof req.query.after === 'string' ? Number.parseInt(req.query.after, 10) : 0;
    const afterSeq = Number.isFinite(afterParam) && afterParam > 0 ? afterParam : 0;

    const oldestSeq = histCount > 0 ? histSeq - histCount + 1 : 0;
    let startOffset = 0;

    if (afterSeq > 0 && afterSeq <= histSeq) {
      if (afterSeq >= histSeq) {
        startOffset = histCount;
      } else if (afterSeq >= oldestSeq) {
        startOffset = afterSeq - oldestSeq + 1;
      }
    }

    const oldest = (histHead - histCount + HIST_SIZE) % HIST_SIZE;
    const t: Array<number | null> = [];
    const t1: Array<number | null> = [];
    const t2: Array<number | null> = [];
    const t3: Array<number | null> = [];
    const p: Array<number | null> = [];
    const praw: Array<number | null> = [];
    const h: Array<number | null> = [];

    for (let i = startOffset; i < histCount; i += 1) {
      const idx = (oldest + i) % HIST_SIZE;
      t.push(histT[idx]);
      t1.push(histT1[idx]);
      t2.push(histT2[idx]);
      t3.push(histT3[idx]);
      p.push(histP[idx]);
      praw.push(histRawP[idx]);
      h.push(histH[idx]);
    }

    res.json({
      size: HIST_SIZE,
      interval: Math.floor(HIST_INTERVAL_MS / 1000),
      since: Math.max(0, Math.floor((now - lastHistSimMs) / 1000)),
      seq: histSeq,
      oldestSeq,
      up: Math.max(0, Math.floor((now - bootSimTimeMs) / 1000)),
      t,
      t1,
      t2,
      t3,
      p,
      praw,
      h,
    });
  });

  // Simulated Wi-Fi hotspot discovery, availability & network switching
  app.get('/api/wifi/status', (_req, res) => {
    const active = getActiveNetwork();
    res.json({
      connectedSsid,
      hostsEspData: Boolean(active?.hostsEspData),
      expectedDataUrl: 'http://192.168.4.1/data',
      networks: wifiNetworks.map((n) => ({
        ssid: n.ssid,
        hostsEspData: n.hostsEspData,
        dataUrl: n.dataUrl,
        available: n.available,
        rssiDbm: n.rssiDbm,
        description: n.description,
      })),
    });
  });

  app.post('/api/wifi/scan', (_req, res) => {
    // Slightly jitter RSSI on available networks so scans feel alive
    for (const net of wifiNetworks) {
      if (net.available) {
        const delta = Math.round((Math.random() - 0.5) * 4);
        net.rssiDbm = Math.max(-85, Math.min(-38, net.rssiDbm + delta));
      }
    }
    const active = getActiveNetwork();
    res.json({
      scannedAtMs: simNowMs(),
      connectedSsid,
      hostsEspData: Boolean(active?.hostsEspData),
      networks: wifiNetworks.map((n) => ({
        ssid: n.ssid,
        hostsEspData: n.hostsEspData,
        dataUrl: n.dataUrl,
        available: n.available,
        rssiDbm: n.rssiDbm,
        description: n.description,
      })),
    });
  });

  app.post('/api/wifi/switch', (req, res) => {
    const targetSsid = typeof req.body?.ssid === 'string' ? req.body.ssid.trim() : '';
    const target = wifiNetworks.find((n) => n.ssid === targetSsid);
    if (!target) {
      res.status(404).json({ error: `Wi-Fi network "${targetSsid}" not found.` });
      return;
    }
    if (!target.available) {
      res.status(409).json({ error: `Wi-Fi network "${targetSsid}" is currently out of range.` });
      return;
    }
    connectedSsid = target.ssid;
    currentState = sampleEnvironmentAt(simNowMs(), target);
    res.json({
      connectedSsid,
      hostsEspData: target.hostsEspData,
      expectedDataUrl: 'http://192.168.4.1/data',
    });
  });

  app.post('/api/wifi/toggle-availability', (req, res) => {
    const targetSsid = typeof req.body?.ssid === 'string' ? req.body.ssid.trim() : '';
    const target = wifiNetworks.find((n) => n.ssid === targetSsid);
    if (!target) {
      res.status(404).json({ error: `Wi-Fi network "${targetSsid}" not found.` });
      return;
    }
    target.available = !target.available;
    target.rssiDbm = target.available ? -62 : -95;
    res.json({
      ssid: target.ssid,
      available: target.available,
      rssiDbm: target.rssiDbm,
    });
  });

  // Simulator helper: advance the ESP-12e clock while the user is disconnected / on another Wi-Fi
  app.post('/api/sim/advance', (req, res) => {
    const rawMinutes = Number(req.body?.minutes);
    if (!Number.isFinite(rawMinutes) || rawMinutes < 5 || rawMinutes > 1440) {
      res.status(400).json({ error: 'Minutes must be between 5 and 1440.' });
      return;
    }

    const advanceMs = Math.round(rawMinutes) * 60_000;
    const targetNow = simNowMs() + advanceMs;
    let addedPoints = 0;

    while (targetNow - lastHistSimMs >= HIST_INTERVAL_MS) {
      lastHistSimMs += HIST_INTERVAL_MS;
      recordHistory(sampleEnvironmentAt(lastHistSimMs));
      addedPoints += 1;
    }

    simOffsetMs += advanceMs;
    currentState = sampleEnvironmentAt(simNowMs(), getActiveNetwork());

    res.json({
      advancedMinutes: Math.round(rawMinutes),
      addedPoints,
      seq: histSeq,
      ringCount: histCount,
      simNowMs: simNowMs(),
    });
  });

  // Simulator helper: simulate an ESP-12e power cycle (RAM history resets)
  app.post('/api/sim/reboot', (_req, res) => {
    const now = simNowMs();
    seedHistory(now, 3);
    currentState = sampleEnvironmentAt(now, getActiveNetwork());
    res.json({
      rebooted: true,
      seq: histSeq,
      ringCount: histCount,
      simNowMs: now,
    });
  });

  app.get('/api/sim/status', (_req, res) => {
    const now = simNowMs();
    const active = getActiveNetwork();
    res.json({
      simNowMs: now,
      seq: histSeq,
      ringCount: histCount,
      ringCapacity: HIST_SIZE,
      uptimeSec: Math.max(0, Math.floor((now - bootSimTimeMs) / 1000)),
      connectedSsid,
      hostsEspData: Boolean(active?.hostsEspData),
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MikeWeather server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MikeWeather server:', err);
  process.exit(1);
});
