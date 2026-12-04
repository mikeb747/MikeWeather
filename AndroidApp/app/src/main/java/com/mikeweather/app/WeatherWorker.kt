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

data class DataHostProbeResult(
    val hostsData: Boolean,
    val detail: String
)

data class OledConfigState(
    val attached: Boolean = true,
    val mode: String = "all",
    val autoCycle: Boolean = false,
    val invert: Boolean = false,
    val dim: Boolean = false,
    val rotation: Int = 0,
    val flip: Boolean = false,
    val line1: String = "MikeWeather",
    val line2: String = "ESP-12e Station"
)

data class StationConfigState(
    val altitude: Double = 33.0,
    val epoch: Long? = null,
    val timeSynced: Boolean = false
)

object EspSyncClient {
    const val DATA_URL = "http://192.168.4.1/data"
    const val HISTORY_URL = "http://192.168.4.1/history"
    const val OLED_URL = "http://192.168.4.1/oled"
    const val CONFIG_URL = "http://192.168.4.1/config"

    /**
     * Checks whether the currently active Wi-Fi network actually hosts a valid
     * ESP-12e JSON response at http://192.168.4.1/data.
     */
    fun probeDataHost(network: Network? = null): DataHostProbeResult {
        return try {
            val body = httpGet(DATA_URL, network, timeoutMs = 3_000)
            WeatherData.parse(body)
            DataHostProbeResult(true, "Hosting $DATA_URL")
        } catch (e: Exception) {
            DataHostProbeResult(
                false,
                "Current Wi-Fi does not host $DATA_URL (${e.message ?: "unreachable"})"
            )
        }
    }

    fun syncSinceLastConnection(
        context: Context,
        network: Network? = null,
        connectedSsid: String? = null,
        altitudeOverrideMeters: Double? = null
    ): EspSyncOutcome {
        val nowMs = System.currentTimeMillis()
        val watermark = WeatherSettings.syncWatermark(context)

        // 0. Automatically push altitude + exact phone clock time to the station when enabled
        if (WeatherSettings.autoSyncAltitudeAndClock(context)) {
            val altToSend = altitudeOverrideMeters ?: WeatherSettings.savedAltitudeMeters(context)
            try {
                updateStationConfig(
                    altitudeMeters = altToSend,
                    epochSec = nowMs / 1000L,
                    network = network
                )
            } catch (e: Exception) {
                Log.w("EspSyncClient", "Could not auto-sync /config; continuing with readings.", e)
            }
        }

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

        if (!connectedSsid.isNullOrBlank()) {
            WeatherSettings.recordHotspotSync(
                context = context,
                ssid = connectedSsid,
                syncedAtMs = nowMs,
                addedReadings = totalNew.coerceAtLeast(1)
            )
        }

        return EspSyncOutcome(
            historyAdded = historyAdded,
            liveAdded = liveAdded,
            totalNewSamples = totalNew,
            summary = summary
        )
    }

    fun fetchOledConfig(network: Network? = null): OledConfigState {
        val body = httpGet(OLED_URL, network, timeoutMs = 4_000)
        val obj = org.json.JSONObject(body)
        val flip = obj.optBoolean("flip", false)
        val rotation = if (obj.has("rotation")) obj.optInt("rotation", 0) else if (flip) 180 else 0
        return OledConfigState(
            attached = obj.optBoolean("attached", true),
            mode = obj.optString("mode", "all"),
            autoCycle = obj.optBoolean("autoCycle", false),
            invert = obj.optBoolean("invert", false),
            dim = obj.optBoolean("dim", false),
            rotation = rotation,
            flip = rotation == 180,
            line1 = obj.optString("line1", "MikeWeather"),
            line2 = obj.optString("line2", "ESP-12e Station")
        )
    }

    fun updateOledConfig(config: OledConfigState, network: Network? = null): OledConfigState {
        val formBody = buildString {
            append("mode=").append(java.net.URLEncoder.encode(config.mode, "UTF-8"))
            append("&autoCycle=").append(if (config.autoCycle) "1" else "0")
            append("&invert=").append(if (config.invert) "1" else "0")
            append("&dim=").append(if (config.dim) "1" else "0")
            append("&rotation=").append(config.rotation)
            append("&flip=").append(if (config.rotation == 180) "1" else "0")
            append("&line1=").append(java.net.URLEncoder.encode(config.line1.take(20), "UTF-8"))
            append("&line2=").append(java.net.URLEncoder.encode(config.line2.take(20), "UTF-8"))
        }
        val connection = (network?.openConnection(URL(OLED_URL))
            ?: URL(OLED_URL).openConnection()) as HttpURLConnection
        try {
            connection.requestMethod = "POST"
            connection.doOutput = true
            connection.connectTimeout = 5_000
            connection.readTimeout = 5_000
            connection.setRequestProperty("Content-Type", "application/x-www-form-urlencoded")
            connection.outputStream.use { it.write(formBody.toByteArray(Charsets.UTF_8)) }
            val code = connection.responseCode
            check(code in 200..299) { "ESP8266 returned HTTP $code for $OLED_URL" }
            val obj = org.json.JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
            val flip = obj.optBoolean("flip", config.rotation == 180)
            val rotation = if (obj.has("rotation")) obj.optInt("rotation", config.rotation) else if (flip) 180 else 0
            return OledConfigState(
                attached = obj.optBoolean("attached", true),
                mode = obj.optString("mode", config.mode),
                autoCycle = obj.optBoolean("autoCycle", config.autoCycle),
                invert = obj.optBoolean("invert", config.invert),
                dim = obj.optBoolean("dim", config.dim),
                rotation = rotation,
                flip = rotation == 180,
                line1 = obj.optString("line1", config.line1),
                line2 = obj.optString("line2", config.line2)
            )
        } finally {
            connection.disconnect()
        }
    }

    fun fetchStationConfig(network: Network? = null): StationConfigState {
        val body = httpGet(CONFIG_URL, network, timeoutMs = 4_000)
        val obj = org.json.JSONObject(body)
        val epochVal = if (obj.has("epoch") && !obj.isNull("epoch")) obj.optLong("epoch") else null
        return StationConfigState(
            altitude = obj.optDouble("altitude", 33.0),
            epoch = epochVal,
            timeSynced = obj.optBoolean("timeSynced", epochVal != null)
        )
    }

    fun updateStationConfig(
        altitudeMeters: Double? = null,
        epochSec: Long? = null,
        network: Network? = null
    ): StationConfigState {
        val parts = mutableListOf<String>()
        if (altitudeMeters != null && altitudeMeters.isFinite()) {
            parts.add("altitude=%.1f".format(java.util.Locale.US, altitudeMeters.coerceIn(-500.0, 9000.0)))
        }
        if (epochSec != null && epochSec >= 1_700_000_000L) {
            parts.add("epoch=$epochSec")
        }
        val formBody = parts.joinToString("&")
        val connection = (network?.openConnection(URL(CONFIG_URL))
            ?: URL(CONFIG_URL).openConnection()) as HttpURLConnection
        try {
            connection.requestMethod = "POST"
            connection.doOutput = true
            connection.connectTimeout = 5_000
            connection.readTimeout = 5_000
            connection.setRequestProperty("Content-Type", "application/x-www-form-urlencoded")
            connection.outputStream.use { it.write(formBody.toByteArray(Charsets.UTF_8)) }
            val code = connection.responseCode
            check(code in 200..299) { "ESP8266 returned HTTP $code for $CONFIG_URL" }
            val obj = org.json.JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
            val epochVal = if (obj.has("epoch") && !obj.isNull("epoch")) obj.optLong("epoch") else null
            return StationConfigState(
                altitude = obj.optDouble("altitude", altitudeMeters ?: 33.0),
                epoch = epochVal,
                timeSynced = obj.optBoolean("timeSynced", epochVal != null)
            )
        } finally {
            connection.disconnect()
        }
    }

    private fun httpGet(urlString: String, network: Network?, timeoutMs: Int = 8_000): String {
        val connection = (network?.openConnection(URL(urlString))
            ?: URL(urlString).openConnection()) as HttpURLConnection
        try {
            connection.requestMethod = "GET"
            connection.connectTimeout = timeoutMs
            connection.readTimeout = timeoutMs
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
