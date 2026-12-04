package com.mikeweather.app

import android.content.Context
import android.util.Log
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import java.net.HttpURLConnection
import java.net.URL

class WeatherWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {
    override suspend fun doWork(): Result {
        return try {
            val sample = fetchWeather()
            WeatherData.append(applicationContext, sample)
            Result.success()
        } catch (e: Exception) {
            if (runAttemptCount < 3) {
                Log.w(TAG, "Weather fetch failed; WorkManager will retry.", e)
                Result.retry()
            } else {
                Log.e(TAG, "Weather fetch failed after retries.", e)
                Result.failure()
            }
        }
    }

    private fun fetchWeather(): WeatherSample {
        val connection = URL(DATA_URL).openConnection() as HttpURLConnection
        try {
            connection.requestMethod = "GET"
            connection.connectTimeout = 8_000
            connection.readTimeout = 8_000
            connection.setRequestProperty("Accept", "application/json")
            val code = connection.responseCode
            check(code in 200..299) { "ESP8266 returned HTTP $code" }
            return WeatherData.parse(connection.inputStream.bufferedReader().use { it.readText() })
        } finally {
            connection.disconnect()
        }
    }

    companion object {
        private const val TAG = "MikeWeatherWorker"
        const val DATA_URL = "http://192.168.4.1/data"
        const val WORK_NAME = "mikeweather-periodic-fetch"
    }
}
