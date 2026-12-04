package com.mikeweather.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.concurrent.TimeUnit

class WeatherHistoryPolicyTest {
    private val now = TimeUnit.DAYS.toMillis(100)

    @Test
    fun retainsRecentSamplesButKeepsOnlyLatestSamplePerOldFourHourWindow() {
        val recentA = sample(now - TimeUnit.DAYS.toMillis(1))
        val recentB = sample(now - TimeUnit.DAYS.toMillis(1) + TimeUnit.MINUTES.toMillis(15))
        val oldA = sample(now - TimeUnit.DAYS.toMillis(31))
        val oldB = sample(oldA.timestamp + TimeUnit.HOURS.toMillis(1))
        val oldNextWindow = sample(oldA.timestamp + TimeUnit.HOURS.toMillis(4))

        val retained = WeatherHistoryPolicy.retain(
            listOf(recentA, recentB, oldA, oldB, oldNextWindow),
            now
        )

        assertEquals(listOf(oldB, oldNextWindow, recentA, recentB), retained)
    }

    @Test
    fun dropsSamplesOlderThanSixtyDays() {
        val expired = sample(now - TimeUnit.DAYS.toMillis(60) - 1)
        val boundary = sample(now - TimeUnit.DAYS.toMillis(60))

        val retained = WeatherHistoryPolicy.retain(listOf(expired, boundary), now)

        assertTrue(expired !in retained)
        assertTrue(boundary in retained)
    }

    private fun sample(timestamp: Long) = WeatherSample(
        timestamp = timestamp,
        t1 = 20.0,
        t2 = 21.0,
        t3 = 22.0,
        tavg = 21.0,
        h1 = 50.0,
        h2 = 51.0,
        pressure = 1011.0
    )
}
