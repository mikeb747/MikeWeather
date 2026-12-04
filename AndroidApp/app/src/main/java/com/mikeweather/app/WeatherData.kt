package com.mikeweather.app

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class WeatherSample(
    val timestamp: Long,
    val t1: Double?,
    val t2: Double?,
    val t3: Double?,
    val tavg: Double?,
    val h1: Double?,
    val h2: Double?,
    val pressure: Double?
)

object WeatherData {
    private const val PREFS = "weather_history"
    private const val SAMPLES = "samples"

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
        val pressure = obj.numberOrNull("pressure")
        require(temperatures.isNotEmpty() || h1 != null || h2 != null || pressure != null) {
            "The response contains no sensor readings."
        }
        return WeatherSample(timestamp, t1, t2, t3, average, h1, h2, pressure)
    }

    fun load(context: Context): List<WeatherSample> {
        val encoded = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(SAMPLES, null) ?: return emptyList()
        val array = JSONArray(encoded)
        return buildList(array.length()) {
            for (i in 0 until array.length()) {
                val item = array.getJSONObject(i)
                add(
                    WeatherSample(
                        timestamp = item.getLong("timestamp"),
                        t1 = item.numberOrNull("t1"),
                        t2 = item.numberOrNull("t2"),
                        t3 = item.numberOrNull("t3"),
                        tavg = item.numberOrNull("tavg"),
                        h1 = item.numberOrNull("h1"),
                        h2 = item.numberOrNull("h2"),
                        pressure = item.numberOrNull("pressure")
                    )
                )
            }
        }
    }

    fun append(context: Context, sample: WeatherSample) {
        val history = WeatherHistoryPolicy.retain(load(context) + sample, System.currentTimeMillis())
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
            array.put(encoded)
        }
        check(
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit()
                .putString(SAMPLES, array.toString())
                .commit()
        ) { "Could not save weather history." }
    }

    private fun JSONObject.numberOrNull(key: String): Double? {
        if (!has(key) || isNull(key)) return null
        return optDouble(key).takeIf { it.isFinite() }
    }

    private fun JSONObject.putNullable(key: String, value: Double?) {
        put(key, value ?: JSONObject.NULL)
    }
}
