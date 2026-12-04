import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration mirrored from MikeWeather.ino
const PORT = Number(process.env.PORT) || 3000;
const ALTITUDE_M = 33;
const UPDATE_INTERVAL_MS = 2000;
const HIST_SIZE = 288; // 288 x 5 min = 24 h
const HIST_INTERVAL_MS = 300_000;
const SEA_LEVEL_FACTOR = Math.pow(1.0 - ALTITUDE_M / 44330.0, 5.255);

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

// Simulated clock offset lets users test offline catch-up gaps without waiting hours
let simOffsetMs = 0;
let bootSimTimeMs = Date.now();
let lastHistSimMs = bootSimTimeMs;

function simNowMs(): number {
  return Date.now() + simOffsetMs;
}

// Ring buffers matching MikeWeather.ino (values at 0.1 resolution)
const histT: Array<number | null> = new Array(HIST_SIZE).fill(null);
const histP: Array<number | null> = new Array(HIST_SIZE).fill(null);
const histH: Array<number | null> = new Array(HIST_SIZE).fill(null);
let histHead = 0;
let histCount = 0;
let histSeq = 0;

function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

// Deterministic diurnal weather curve so simulated sensors behave realistically
function sampleEnvironmentAt(timestampMs: number): SensorState {
  const hours = timestampMs / 3_600_000;
  const diurnalPhase = ((hours - 15) / 24) * Math.PI * 2;
  const baseTemp =
    19.4 + 4.1 * Math.cos(diurnalPhase) + 0.45 * Math.sin(hours * 0.63);
  const baseHumidity = Math.min(
    94,
    Math.max(26, 57 - 13 * Math.cos(diurnalPhase) + 2.4 * Math.cos(hours * 0.48))
  );
  const baseSeaLevel =
    1014.6 + 2.7 * Math.sin(hours * 0.21) + 0.95 * Math.cos(hours * 0.62);

  const jitter1 = 0.14 * Math.sin(timestampMs / 7000);
  const jitter2 = 0.14 * Math.cos(timestampMs / 9000);
  const jitter3 = 0.09 * Math.sin(timestampMs / 11000);

  const t1 = roundTo(baseTemp + 0.12 + jitter1, 1);
  const t2 = roundTo(baseTemp - 0.18 + jitter2, 1);
  const t3 = roundTo(baseTemp + 0.08 + jitter3, 1);

  const validTemps = [t1, t2, t3];
  const tn = validTemps.length;
  const tavg = roundTo(validTemps.reduce((acc, v) => acc + v, 0) / tn, 1);

  const h1 = Math.round(baseHumidity + 1 + 0.7 * Math.sin(timestampMs / 13000));
  const h2 = Math.round(baseHumidity - 1 + 0.7 * Math.cos(timestampMs / 15000));
  const havg = roundTo((h1 + h2) / 2, 1);

  const sealevel = roundTo(baseSeaLevel + 0.08 * Math.sin(timestampMs / 17000), 1);
  const pressure = roundTo(sealevel * SEA_LEVEL_FACTOR, 1);

  return { t1, t2, t3, tavg, tn, h1, h2, havg, pressure, sealevel };
}

function recordHistory(sample: SensorState): void {
  histT[histHead] = sample.tavg;
  histP[histHead] = sample.sealevel;
  histH[histHead] = sample.havg;
  histHead = (histHead + 1) % HIST_SIZE;
  if (histCount < HIST_SIZE) {
    histCount += 1;
  }
  histSeq += 1;
}

function seedHistory(nowMs: number, sampleCount = 72): void {
  histT.fill(null);
  histP.fill(null);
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

// Start with 6 hours (72 x 5 min) of ESP RAM history so first connect immediately shows history
seedHistory(simNowMs(), 72);
let currentState: SensorState = sampleEnvironmentAt(simNowMs());

setInterval(() => {
  const now = simNowMs();
  currentState = sampleEnvironmentAt(now);
  while (now - lastHistSimMs >= HIST_INTERVAL_MS) {
    lastHistSimMs += HIST_INTERVAL_MS;
    recordHistory(sampleEnvironmentAt(lastHistSimMs));
  }
}, UPDATE_INTERVAL_MS);

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  // Mirror ESP-12e /data endpoint from MikeWeather.ino
  app.get('/data', (_req, res) => {
    const now = simNowMs();
    currentState = sampleEnvironmentAt(now);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');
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
      up: Math.max(0, Math.floor((now - bootSimTimeMs) / 1000)),
    });
  });

  // Mirror ESP-12e /history endpoint with optional ?after=<seq> incremental sync
  app.get('/history', (req, res) => {
    const now = simNowMs();
    const afterParam = typeof req.query.after === 'string' ? Number.parseInt(req.query.after, 10) : 0;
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
    const p: Array<number | null> = [];
    const h: Array<number | null> = [];

    for (let i = startOffset; i < histCount; i += 1) {
      const idx = (oldest + i) % HIST_SIZE;
      t.push(histT[idx]);
      p.push(histP[idx]);
      h.push(histH[idx]);
    }

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      size: HIST_SIZE,
      interval: Math.floor(HIST_INTERVAL_MS / 1000),
      since: Math.max(0, Math.floor((now - lastHistSimMs) / 1000)),
      seq: histSeq,
      oldestSeq,
      up: Math.max(0, Math.floor((now - bootSimTimeMs) / 1000)),
      t,
      p,
      h,
    });
  });

  // Simulator helper: advance the ESP-12e clock while the user is disconnected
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
    currentState = sampleEnvironmentAt(simNowMs());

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
    seedHistory(now, 3); // 15 min of fresh post-reboot readings
    currentState = sampleEnvironmentAt(now);
    res.json({
      rebooted: true,
      seq: histSeq,
      ringCount: histCount,
      simNowMs: now,
    });
  });

  app.get('/api/sim/status', (_req, res) => {
    const now = simNowMs();
    res.json({
      simNowMs: now,
      seq: histSeq,
      ringCount: histCount,
      ringCapacity: HIST_SIZE,
      uptimeSec: Math.max(0, Math.floor((now - bootSimTimeMs) / 1000)),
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
