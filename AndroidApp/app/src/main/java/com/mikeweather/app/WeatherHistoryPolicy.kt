package com.mikeweather.app

internal object WeatherHistoryPolicy {
    private const val FULL_DETAIL_DAYS = 30L
    private const val RETENTION_DAYS = 60L
    private const val COARSE_INTERVAL_HOURS = 4L

    fun retain(samples: List<WeatherSample>, now: Long): List<WeatherSample> {
        val fullDetailCutoff = now - FULL_DETAIL_DAYS * 24 * 60 * 60 * 1000
        val retentionCutoff = now - RETENTION_DAYS * 24 * 60 * 60 * 1000
        val recent = samples.filter { it.timestamp >= fullDetailCutoff }
        val coarse = samples
            .asSequence()
            .filter { it.timestamp >= retentionCutoff && it.timestamp < fullDetailCutoff }
            .groupBy { it.timestamp / (COARSE_INTERVAL_HOURS * 60 * 60 * 1000) }
            .values
            .map { bucket -> bucket.maxBy { it.timestamp } }
        return (recent + coarse).sortedBy { it.timestamp }
    }
}
