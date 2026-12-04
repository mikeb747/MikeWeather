package com.mikeweather.app

import android.content.Context
import android.net.Network
import android.util.Log
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import java.net.HttpURLConnection
import java.net.URL

data class EspSyncOutcome(
    val historyAdded: Int,
    val liveAdded: Int,
    val totalNewSamples: Int,
    val summary: String
)

object EspSyncClient {
    const val DATA_URL = "http://192.168.4.1/data"
    const val HISTORY_URL = "http://192.168.4.1/history"

    fun syncSinceLastConnection(context: Context, network: Network? = null): EspSyncOutcome {
        val nowMs = System.currentTimeMillis()
        val watermark = WeatherSettings.syncWatermark(context)

        val historyQueryUrl = if (watermark.lastEspSeq != null && watermark.lastEspSeq > 0L) {
            "$HISTORY_URL?after=${watermark.lastEspSeq}"
        } else {
            HISTORY_URL
        }

        var espSeq = watermark.lastEspSeq
        var espUptime = watermark.lastEspUptimeSec
        val incomingHistory = mutableListOf<WeatherSample>()

        // 1. Download missed history from /history (falls back cleanly if /history is unavailable)
        try {
            val historyJson = httpGet(historyQueryUrl, network)
            val parsed = WeatherData.parseHistory(
                json = historyJson,
                nowMs = nowMs,
                lastSyncedAtMs = if (watermark.lastEspSeq != null) null else watermark.lastSyncedAtMs
            )
            incomingHistory.addAll(parsed.samples)
            if (parsed.espSeq != null) espSeq = parsed.espSeq
            if (parsed.espUptimeSec != null) espUptime = parsed.espUptimeSec
        } catch (e: Exception) {
            Log.w("EspSyncClient", "Could not download /history; continuing with live /data.", e)
        }

        // 2. Download current live 3-sensor reading from /data
        val liveJson = httpGet(DATA_URL, network)
        val liveSample = WeatherData.parse(liveJson, nowMs)

        val historyAdded = WeatherData.mergeAll(context, incomingHistory, nowMs)
        val liveAdded = WeatherData.mergeAll(context, listOf(liveSample), nowMs)
        val totalNew = historyAdded + liveAdded

        val summary = when {
            historyAdded > 0 -> "Downloaded $historyAdded missed history readings + live snapshot"
            liveAdded > 0 -> "Up to date · captured latest live reading"
            else -> "Already up to date · 0 new readings"
        }

        WeatherSettings.saveSyncWatermark(
            context = context,
            syncedAtMs = nowMs,
            espSeq = espSeq,
            espUptimeSec = espUptime,
            summary = summary
        )

        return EspSyncOutcome(
            historyAdded = historyAdded,
            liveAdded = liveAdded,
            totalNewSamples = totalNew,
            summary = summary
        )
    }

    private fun httpGet(urlString: String, network: Network?): String {
        val connection = (network?.openConnection(URL(urlString))
            ?: URL(urlString).openConnection()) as HttpURLConnection
        try {
            connection.requestMethod = "GET"
            connection.connectTimeout = 8_000
            connection.readTimeout = 8_000
            connection.setRequestProperty("Accept", "application/json")
            val code = connection.responseCode
            check(code in 200..299) { "ESP8266 returned HTTP $code for $urlString" }
            return connection.inputStream.bufferedReader().use { it.readText() }
        } finally {
            connection.disconnect()
        }
    }
}

class WeatherWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {
    override suspend fun doWork(): Result {
        return try {
            EspSyncClient.syncSinceLastConnection(applicationContext)
            Result.success()
        } catch (e: Exception) {
            if (runAttemptCount < 3) {
                Log.w(TAG, "Weather sync failed; WorkManager will retry.", e)
                Result.retry()
            } else {
                Log.e(TAG, "Weather sync failed after retries.", e)
                Result.failure()
            }
        }
    }

    companion object {
        private const val TAG = "MikeWeatherWorker"
        const val DATA_URL = EspSyncClient.DATA_URL
        const val WORK_NAME = "mikeweather-periodic-fetch"
    }
}
