package com.mikeweather.app

import android.content.Context

data class SyncWatermark(
    val lastSyncedAtMs: Long?,
    val lastEspSeq: Long?,
    val lastEspUptimeSec: Long?,
    val lastSummary: String?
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
}
