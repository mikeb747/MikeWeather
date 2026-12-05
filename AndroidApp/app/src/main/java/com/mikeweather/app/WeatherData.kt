package com.mikeweather.app

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.abs

data class WeatherSample(
    val timestamp: Long,
    val t1: Double?,
    val t2: Double?,
    val t3: Double?,
    val tavg: Double?,
    val h1: Double?,
    val h2: Double?,
    val pressure: Double?,
    val havg: Double? = null,
    val stationPressure: Double? = null,
    val co2: Double? = null
)

data class ParsedHistoryBatch(
    val samples: List<WeatherSample>,
    val espSeq: Long?,
    val espUptimeSec: Long?,
    val intervalSeconds: Long
)

object WeatherData {
    private const val PREFS = "weather_history"
    private const val SAMPLES = "samples"
    private const val DEDUP_WINDOW_MS = 120_000L // 2 minutes (history interval is 5 minutes)

    fun parse(json: String, timestamp: Long = System.currentTimeMillis()): WeatherSample {
        val obj = JSONObject(json)
        val t1 = obj.numberOrNull("t1")
        val t2 = obj.numberOrNull("t2")
        val t3 = obj.numberOrNull("t3")
        val temperatures = listOfNotNull(t1, t2, t3)
        val average = obj.numberOrNull("tavg")
            ?: temperatures.takeIf { it.isNotEmpty() }?.average()
        val h1 = obj.numberOrNull("h1")
        val h2 = obj.numberOrNull("h2")
        val humidities = listOfNotNull(h1, h2)
        val havg = humidities.takeIf { it.isNotEmpty() }?.average()
        val stationPressure = obj.numberOrNull("pressure")
        val seaLevelPressure = obj.numberOrNull("sealevel") ?: stationPressure
        val co2 = obj.numberOrNull("co2")
        require(temperatures.isNotEmpty() || h1 != null || h2 != null || seaLevelPressure != null || co2 != null) {
            "The response contains no sensor readings."
        }
        return WeatherSample(
            timestamp = timestamp,
            t1 = t1,
            t2 = t2,
            t3 = t3,
            tavg = average,
            h1 = h1,
            h2 = h2,
            pressure = seaLevelPressure,
            havg = havg,
            stationPressure = stationPressure,
            co2 = co2
        )
    }

    /**
     * Parses the ESP8266 /history JSON payload ({size, interval, since, seq?, up?, t[], p[], h[]})
     * and filters to readings recorded after [lastSyncedAtMs] so reconnecting to MikeWeather Wi-Fi
     * downloads only the history missed since the previous connection.
     */
    fun parseHistory(
        json: String,
        nowMs: Long = System.currentTimeMillis(),
        lastSyncedAtMs: Long? = null
    ): ParsedHistoryBatch {
        val obj = JSONObject(json)
        val interval = obj.optLong("interval", 300L).coerceAtLeast(1L)
        val since = obj.optLong("since", 0L).coerceAtLeast(0L)
        val espSeq = if (obj.has("seq") && !obj.isNull("seq")) obj.optLong("seq") else null
        val espUptime = if (obj.has("up") && !obj.isNull("up")) obj.optLong("up") else null

        val temps = obj.optJSONArray("t") ?: JSONArray()
        val t1s = obj.optJSONArray("t1") ?: JSONArray()
        val t2s = obj.optJSONArray("t2") ?: JSONArray()
        val t3s = obj.optJSONArray("t3") ?: JSONArray()
        val pressures = obj.optJSONArray("p") ?: JSONArray()
        val rawPressures = obj.optJSONArray("praw") ?: JSONArray()
        val humidities = obj.optJSONArray("h") ?: JSONArray()
        val co2s = obj.optJSONArray("co2") ?: JSONArray()
        val count = maxOf(temps.length(), pressures.length(), humidities.length())

        val cutoffMs = lastSyncedAtMs?.let { it - 15_000L }
        val result = buildList {
            for (i in 0 until count) {
                val tVal = temps.numberOrNull(i)
                val t1Val = t1s.numberOrNull(i)
                val t2Val = t2s.numberOrNull(i)
                val t3Val = t3s.numberOrNull(i)
                val pVal = pressures.numberOrNull(i)
                val pRawVal = rawPressures.numberOrNull(i)
                val hVal = humidities.numberOrNull(i)
                val co2Val = co2s.numberOrNull(i)
                if (tVal == null && pVal == null && hVal == null && co2Val == null) continue

                val ageSeconds = (count - 1 - i) * interval + since
                val sampleTs = nowMs - ageSeconds * 1000L
                if (cutoffMs != null && sampleTs <= cutoffMs) continue

                add(
                    WeatherSample(
                        timestamp = sampleTs,
                        t1 = t1Val,
                        t2 = t2Val,
                        t3 = t3Val,
                        tavg = tVal,
                        h1 = null,
                        h2 = null,
                        pressure = pVal,
                        havg = hVal,
                        stationPressure = pRawVal,
                        co2 = co2Val
                    )
                )
            }
        }
        return ParsedHistoryBatch(result, espSeq, espUptime, interval)
    }

    fun load(context: Context): List<WeatherSample> {
        val encoded = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(SAMPLES, null) ?: return emptyList()
        val array = JSONArray(encoded)
        return buildList(array.length()) {
            for (i in 0 until array.length()) {
                val item = array.getJSONObject(i)
                val h1 = item.numberOrNull("h1")
                val h2 = item.numberOrNull("h2")
                val havg = item.numberOrNull("havg")
                    ?: listOfNotNull(h1, h2).takeIf { it.isNotEmpty() }?.average()
                add(
                    WeatherSample(
                        timestamp = item.getLong("timestamp"),
                        t1 = item.numberOrNull("t1"),
                        t2 = item.numberOrNull("t2"),
                        t3 = item.numberOrNull("t3"),
                        tavg = item.numberOrNull("tavg"),
                        h1 = h1,
                        h2 = h2,
                        pressure = item.numberOrNull("pressure"),
                        havg = havg,
                        stationPressure = item.numberOrNull("stationPressure"),
                        co2 = item.numberOrNull("co2")
                    )
                )
            }
        }
    }

    fun append(context: Context, sample: WeatherSample) {
        mergeAll(context, listOf(sample))
    }

    /**
     * Merges a batch of downloaded history + live samples into stored history,
     * deduplicating points within [DEDUP_WINDOW_MS] while preferring richer live readings.
     * Returns the number of newly added readings.
     */
    fun mergeAll(context: Context, incoming: List<WeatherSample>, nowMs: Long = System.currentTimeMillis()): Int {
        if (incoming.isEmpty()) return 0
        val existing = load(context).toMutableList()
        var addedCount = 0

        for (candidate in incoming.sortedBy { it.timestamp }) {
            val matchIndex = existing.indexOfFirst { abs(it.timestamp - candidate.timestamp) <= DEDUP_WINDOW_MS }
            if (matchIndex >= 0) {
                val current = existing[matchIndex]
                if (candidate.detailScore() > current.detailScore()) {
                    existing[matchIndex] = candidate
                }
            } else {
                existing.add(candidate)
                addedCount++
            }
        }

        val retained = WeatherHistoryPolicy.retain(existing, nowMs)
        saveAll(context, retained)
        return addedCount
    }

    private fun saveAll(context: Context, history: List<WeatherSample>) {
        val array = JSONArray()
        history.forEach { item ->
            val encoded = JSONObject().put("timestamp", item.timestamp)
            encoded.putNullable("t1", item.t1)
            encoded.putNullable("t2", item.t2)
            encoded.putNullable("t3", item.t3)
            encoded.putNullable("tavg", item.tavg)
            encoded.putNullable("h1", item.h1)
            encoded.putNullable("h2", item.h2)
            encoded.putNullable("pressure", item.pressure)
            encoded.putNullable("havg", item.havg)
            encoded.putNullable("stationPressure", item.stationPressure)
            encoded.putNullable("co2", item.co2)
            array.put(encoded)
        }
        check(
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit()
                .putString(SAMPLES, array.toString())
                .commit()
        ) { "Could not save weather history." }
    }

    private fun WeatherSample.detailScore(): Int {
        var score = 0
        if (t1 != null) score += 2
        if (t2 != null) score += 2
        if (t3 != null) score += 2
        if (h1 != null) score += 2
        if (h2 != null) score += 2
        if (stationPressure != null) score += 2
        if (co2 != null) score += 2
        if (tavg != null) score += 1
        if (havg != null) score += 1
        if (pressure != null) score += 1
        return score
    }

    private fun JSONObject.numberOrNull(key: String): Double? {
        if (!has(key) || isNull(key)) return null
        return optDouble(key).takeIf { it.isFinite() }
    }

    private fun JSONArray.numberOrNull(index: Int): Double? {
        if (index >= length() || isNull(index)) return null
        return optDouble(index).takeIf { it.isFinite() }
    }

    private fun JSONObject.putNullable(key: String, value: Double?) {
        put(key, value ?: JSONObject.NULL)
    }
}
