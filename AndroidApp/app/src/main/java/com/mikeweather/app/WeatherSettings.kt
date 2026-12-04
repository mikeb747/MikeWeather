package com.mikeweather.app

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class SyncWatermark(
    val lastSyncedAtMs: Long?,
    val lastEspSeq: Long?,
    val lastEspUptimeSec: Long?,
    val lastSummary: String?
)

data class KnownHotspot(
    val ssid: String,
    val dataUrl: String = EspSyncClient.DATA_URL,
    val lastSyncedAtMs: Long,
    val totalReadingsSynced: Int
)

object WeatherSettings {
    val samplingIntervalsMinutes = listOf(15, 30, 60, 240)

    private const val PREFERENCES = "weather_settings"
    private const val INTERVAL_KEY = "sampling_interval_minutes"
    private const val DEFAULT_INTERVAL_MINUTES = 15
    private const val LAST_SYNCED_AT_KEY = "last_synced_at_ms"
    private const val LAST_ESP_SEQ_KEY = "last_esp_seq"
    private const val LAST_ESP_UPTIME_KEY = "last_esp_uptime_sec"
    private const val LAST_SYNC_SUMMARY_KEY = "last_sync_summary"
    private const val KNOWN_HOTSPOTS_KEY = "known_hotspots"

    fun samplingIntervalMinutes(context: Context): Int {
        val saved = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
            .getInt(INTERVAL_KEY, DEFAULT_INTERVAL_MINUTES)
        return saved.takeIf { it in samplingIntervalsMinutes } ?: DEFAULT_INTERVAL_MINUTES
    }

    fun saveSamplingIntervalMinutes(context: Context, minutes: Int) {
        require(minutes in samplingIntervalsMinutes) { "Unsupported sampling interval: $minutes" }
        check(
            context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
                .edit()
                .putInt(INTERVAL_KEY, minutes)
                .commit()
        ) { "Could not save the sampling interval." }
    }

    fun syncWatermark(context: Context): SyncWatermark {
        val prefs = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
        val syncedAt = if (prefs.contains(LAST_SYNCED_AT_KEY)) prefs.getLong(LAST_SYNCED_AT_KEY, 0L) else null
        val espSeq = if (prefs.contains(LAST_ESP_SEQ_KEY)) prefs.getLong(LAST_ESP_SEQ_KEY, 0L) else null
        val espUptime = if (prefs.contains(LAST_ESP_UPTIME_KEY)) prefs.getLong(LAST_ESP_UPTIME_KEY, 0L) else null
        val summary = prefs.getString(LAST_SYNC_SUMMARY_KEY, null)
        return SyncWatermark(syncedAt, espSeq, espUptime, summary)
    }

    fun saveSyncWatermark(
        context: Context,
        syncedAtMs: Long,
        espSeq: Long?,
        espUptimeSec: Long?,
        summary: String
    ) {
        val editor = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE).edit()
            .putLong(LAST_SYNCED_AT_KEY, syncedAtMs)
            .putString(LAST_SYNC_SUMMARY_KEY, summary)
        if (espSeq != null) editor.putLong(LAST_ESP_SEQ_KEY, espSeq) else editor.remove(LAST_ESP_SEQ_KEY)
        if (espUptimeSec != null) editor.putLong(LAST_ESP_UPTIME_KEY, espUptimeSec) else editor.remove(LAST_ESP_UPTIME_KEY)
        check(editor.commit()) { "Could not save sync state." }
    }

    fun knownHotspots(context: Context): List<KnownHotspot> {
        val raw = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
            .getString(KNOWN_HOTSPOTS_KEY, null) ?: return emptyList()
        return try {
            val array = JSONArray(raw)
            buildList(array.length()) {
                for (i in 0 until array.length()) {
                    val obj = array.getJSONObject(i)
                    val ssid = obj.optString("ssid", "").trim()
                    if (ssid.isNotEmpty()) {
                        add(
                            KnownHotspot(
                                ssid = ssid,
                                dataUrl = obj.optString("dataUrl", EspSyncClient.DATA_URL),
                                lastSyncedAtMs = obj.optLong("lastSyncedAtMs", 0L),
                                totalReadingsSynced = obj.optInt("totalReadingsSynced", 0)
                            )
                        )
                    }
                }
            }.sortedByDescending { it.lastSyncedAtMs }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun recordHotspotSync(
        context: Context,
        ssid: String,
        syncedAtMs: Long,
        addedReadings: Int,
        dataUrl: String = EspSyncClient.DATA_URL
    ) {
        val cleanSsid = ssid.trim().removeSurrounding("\"")
        if (cleanSsid.isEmpty() || cleanSsid == "<unknown ssid>") return
        val existing = knownHotspots(context).toMutableList()
        val idx = existing.indexOfFirst { it.ssid.equals(cleanSsid, ignoreCase = true) }
        val updated = if (idx >= 0) {
            val prev = existing[idx]
            prev.copy(
                ssid = cleanSsid,
                dataUrl = dataUrl,
                lastSyncedAtMs = syncedAtMs,
                totalReadingsSynced = prev.totalReadingsSynced + addedReadings.coerceAtLeast(0)
            )
        } else {
            KnownHotspot(
                ssid = cleanSsid,
                dataUrl = dataUrl,
                lastSyncedAtMs = syncedAtMs,
                totalReadingsSynced = addedReadings.coerceAtLeast(0)
            )
        }
        if (idx >= 0) existing[idx] = updated else existing.add(updated)
        saveKnownHotspots(context, existing.sortedByDescending { it.lastSyncedAtMs })
    }

    fun removeKnownHotspot(context: Context, ssid: String) {
        val remaining = knownHotspots(context).filterNot { it.ssid.equals(ssid, ignoreCase = true) }
        saveKnownHotspots(context, remaining)
    }

    private fun saveKnownHotspots(context: Context, hotspots: List<KnownHotspot>) {
        val array = JSONArray()
        hotspots.forEach { spot ->
            array.put(
                JSONObject()
                    .put("ssid", spot.ssid)
                    .put("dataUrl", spot.dataUrl)
                    .put("lastSyncedAtMs", spot.lastSyncedAtMs)
                    .put("totalReadingsSynced", spot.totalReadingsSynced)
            )
        }
        context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
            .edit()
            .putString(KNOWN_HOTSPOTS_KEY, array.toString())
            .commit()
    }
}
