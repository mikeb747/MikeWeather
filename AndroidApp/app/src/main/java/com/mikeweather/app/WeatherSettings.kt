package com.mikeweather.app

import android.content.Context

object WeatherSettings {
    val samplingIntervalsMinutes = listOf(15, 30, 60, 240)

    private const val PREFERENCES = "weather_settings"
    private const val INTERVAL_KEY = "sampling_interval_minutes"
    private const val DEFAULT_INTERVAL_MINUTES = 15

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
}
