import type { DataHostProbe, KnownHotspot } from '../types/weather';

const STORAGE_HOTSPOTS_KEY = 'mikeweather.hotspots.v1';

export const DEFAULT_KNOWN_HOTSPOTS: KnownHotspot[] = [
  {
    ssid: 'MikeWeather',
    dataUrl: 'http://192.168.4.1/data',
    lastSyncedAtMs: null,
    totalReadingsSynced: 0,
    notes: 'Primary ESP-12e Station',
  },
  {
    ssid: 'GardenWeather-ESP',
    dataUrl: 'http://192.168.4.1/data',
    lastSyncedAtMs: Date.now() - 1000 * 60 * 60 * 14,
    totalReadingsSynced: 48,
    notes: 'Garden Shed ESP-12e Node',
  },
  {
    ssid: 'Greenhouse-ESP12',
    dataUrl: 'http://192.168.4.1/data',
    lastSyncedAtMs: Date.now() - 1000 * 60 * 60 * 38,
    totalReadingsSynced: 112,
    notes: 'Greenhouse Sensor Node',
  },
];

export function loadKnownHotspots(): KnownHotspot[] {
  try {
    const raw = localStorage.getItem(STORAGE_HOTSPOTS_KEY);
    if (!raw) return DEFAULT_KNOWN_HOTSPOTS.map((h) => ({ ...h }));
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as KnownHotspot[])
      : DEFAULT_KNOWN_HOTSPOTS.map((h) => ({ ...h }));
  } catch {
    return DEFAULT_KNOWN_HOTSPOTS.map((h) => ({ ...h }));
  }
}

export function saveKnownHotspots(hotspots: KnownHotspot[]): void {
  try {
    localStorage.setItem(STORAGE_HOTSPOTS_KEY, JSON.stringify(hotspots));
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertKnownHotspot(
  list: KnownHotspot[],
  update: {
    ssid: string;
    dataUrl?: string;
    syncedAtMs?: number | null;
    addedReadings?: number;
    notes?: string;
  }
): KnownHotspot[] {
  const cleanSsid = update.ssid.trim();
  if (!cleanSsid) return list;

  const existingIdx = list.findIndex(
    (item) => item.ssid.toLowerCase() === cleanSsid.toLowerCase()
  );

  const next = [...list];
  if (existingIdx >= 0) {
    const prev = next[existingIdx];
    next[existingIdx] = {
      ...prev,
      ssid: cleanSsid,
      dataUrl: update.dataUrl ?? prev.dataUrl,
      lastSyncedAtMs: update.syncedAtMs !== undefined ? update.syncedAtMs : prev.lastSyncedAtMs,
      totalReadingsSynced: prev.totalReadingsSynced + Math.max(0, update.addedReadings ?? 0),
      notes: update.notes ?? prev.notes,
    };
  } else {
    next.unshift({
      ssid: cleanSsid,
      dataUrl: update.dataUrl ?? 'http://192.168.4.1/data',
      lastSyncedAtMs: update.syncedAtMs ?? null,
      totalReadingsSynced: Math.max(0, update.addedReadings ?? 0),
      notes: update.notes,
    });
  }

  return next.sort((a, b) => (b.lastSyncedAtMs ?? 0) - (a.lastSyncedAtMs ?? 0));
}

export function removeKnownHotspotBySsid(list: KnownHotspot[], ssid: string): KnownHotspot[] {
  return list.filter((item) => item.ssid.toLowerCase() !== ssid.toLowerCase());
}

/**
 * Probes whether the currently active network actually hosts a valid ESP-12e JSON
 * response at `<baseUrl>/data` (defaults to http://192.168.4.1/data in Real ESP mode).
 */
export async function probeEspDataHost(
  fetchBaseUrl: string,
  displayTargetUrl: string,
  connectedSsid: string
): Promise<DataHostProbe> {
  const cleanBase = fetchBaseUrl.replace(/\/+$/, '');
  const probeUrl = `${cleanBase}/data`;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 3500);

  try {
    const response = await fetch(probeUrl, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!response.ok) {
      return {
        checkedAtMs: Date.now(),
        connectedSsid,
        targetUrl: displayTargetUrl,
        hostsData: false,
        reason: `Current Wi-Fi (${connectedSsid}) does not host ${displayTargetUrl} (HTTP ${response.status}).`,
      };
    }

    const payload = (await response.json()) as Record<string, unknown>;
    const hasSensorFields =
      typeof payload === 'object' &&
      payload !== null &&
      ('tavg' in payload ||
        't1' in payload ||
        't2' in payload ||
        't3' in payload ||
        'pressure' in payload ||
        'sealevel' in payload);

    if (!hasSensorFields) {
      return {
        checkedAtMs: Date.now(),
        connectedSsid,
        targetUrl: displayTargetUrl,
        hostsData: false,
        reason: `Endpoint ${displayTargetUrl} did not return valid ESP-12e sensor JSON.`,
      };
    }

    return {
      checkedAtMs: Date.now(),
      connectedSsid,
      targetUrl: displayTargetUrl,
      hostsData: true,
      reason: `Verified ESP-12e sensor feed at ${displayTargetUrl}.`,
    };
  } catch (err) {
    const detail =
      err instanceof Error && err.name === 'AbortError'
        ? 'timed out'
        : err instanceof Error
          ? err.message
          : 'unreachable';
    return {
      checkedAtMs: Date.now(),
      connectedSsid,
      targetUrl: displayTargetUrl,
      hostsData: false,
      reason: `Current Wi-Fi (${connectedSsid}) does not host ${displayTargetUrl} (${detail}).`,
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export function signalQualityLabel(rssiDbm: number): string {
  if (rssiDbm >= -55) return 'Strong';
  if (rssiDbm >= -70) return 'Good';
  if (rssiDbm >= -82) return 'Fair';
  return 'Weak';
}
