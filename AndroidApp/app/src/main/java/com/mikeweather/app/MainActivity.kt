package com.mikeweather.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.location.Location
import android.location.LocationManager
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.wifi.WifiManager
import android.net.wifi.WifiNetworkSuggestion
import android.net.wifi.WifiNetworkSpecifier
import android.os.Build
import android.os.Bundle
import android.os.CancellationSignal
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.concurrent.TimeUnit
import kotlin.math.abs

class MainActivity : ComponentActivity() {
    private val samples = mutableStateListOf<WeatherSample>()
    private val knownHotspots = mutableStateListOf<KnownHotspot>()
    private var availableHotspotRssi by mutableStateOf<Map<String, Int>>(emptyMap())
    private var currentWifiHostsData by mutableStateOf<Boolean?>(null)
    private var dataHostFlagMessage by mutableStateOf<String?>(null)
    private var showSwitchWifiPrompt by mutableStateOf(false)
    private var promptDismissedForSession by mutableStateOf(false)
    private var status by mutableStateOf("Ready")
    private var isBusy by mutableStateOf(false)
    private var lastUpdated by mutableStateOf<Long?>(null)
    private var samplingIntervalMinutes by mutableStateOf(15)
    private var oledConfig by mutableStateOf(OledConfigState())
    private var oledBusy by mutableStateOf(false)
    private var oledStatus by mutableStateOf<String?>(null)
    private var stationConfig by mutableStateOf(StationConfigState())
    private var savedAltitudeMeters by mutableStateOf(33.0)
    private var autoSyncAltitudeClock by mutableStateOf(true)
    private var useGpsAltitude by mutableStateOf(true)
    private var configBusy by mutableStateOf(false)
    private var configStatus by mutableStateOf<String?>(null)
    private var themeStyleId by mutableStateOf("google-2026")
    private var accentPaletteId by mutableStateOf("sky-cobalt")
    private var colorModeId by mutableStateOf("system")
    private var initialWifiSsid by mutableStateOf("MikeWeather")
    private var passwordRevision by mutableStateOf(0)
    private lateinit var connectivityManager: ConnectivityManager
    private lateinit var wifiManager: WifiManager
    private lateinit var locationManager: LocationManager

    private var connectedNetwork: Network?
        get() = EspNetworkSession.connectedNetwork
        set(value) { EspNetworkSession.connectedNetwork = value }

    private var networkCallback: ConnectivityManager.NetworkCallback?
        get() = EspNetworkSession.networkCallback
        set(value) { EspNetworkSession.networkCallback = value }
    private var pendingSsid = "MikeWeather"
    private var pendingPassword = ""
    private var permissionAction: (() -> Unit)? = null
    private var locationPermissionAction: (() -> Unit)? = null

    private val permissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { results ->
            val action = permissionAction
            permissionAction = null
            val permissionGranted = if (Build.VERSION.SDK_INT >= 33) {
                results[Manifest.permission.NEARBY_WIFI_DEVICES] == true
            } else {
                results[Manifest.permission.ACCESS_FINE_LOCATION] == true &&
                    results[Manifest.permission.ACCESS_COARSE_LOCATION] == true
            }
            if (permissionGranted) action?.invoke()
            else {
                pendingPassword = ""
                status = "Allow nearby Wi-Fi access to use MikeWeather."
            }
        }

    private val locationPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { results ->
            val action = locationPermissionAction
            locationPermissionAction = null
            val granted = results[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
                results[Manifest.permission.ACCESS_COARSE_LOCATION] == true
            if (granted) {
                action?.invoke()
            } else {
                configStatus = "Allow location access to read GPS altitude, or enter metres manually."
            }
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        connectivityManager = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        wifiManager = applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
        locationManager = getSystemService(Context.LOCATION_SERVICE) as LocationManager
        samples.addAll(WeatherData.load(this))
        knownHotspots.addAll(WeatherSettings.knownHotspots(this))
        lastUpdated = samples.lastOrNull()?.timestamp
        WeatherSettings.syncWatermark(this).lastSummary?.let { status = it }
        samplingIntervalMinutes = WeatherSettings.samplingIntervalMinutes(this)
        savedAltitudeMeters = WeatherSettings.savedAltitudeMeters(this)
        autoSyncAltitudeClock = WeatherSettings.autoSyncAltitudeAndClock(this)
        useGpsAltitude = WeatherSettings.useGpsAltitude(this)
        stationConfig = stationConfig.copy(altitude = savedAltitudeMeters)
        themeStyleId = WeatherSettings.themeStyleId(this)
        accentPaletteId = WeatherSettings.accentPaletteId(this)
        colorModeId = WeatherSettings.colorModeId(this)
        initialWifiSsid = WeatherSettings.lastWifiSsid(this)
        pendingSsid = initialWifiSsid
        scheduleBackgroundFetch(samplingIntervalMinutes)
        setContent {
            MikeWeatherTheme(
                styleId = themeStyleId,
                accentId = accentPaletteId,
                colorModeId = colorModeId
            ) {
                WeatherScreen(
                    samples = samples,
                    knownHotspots = knownHotspots,
                    availableHotspotRssi = availableHotspotRssi,
                    currentWifiHostsData = currentWifiHostsData,
                    dataHostFlagMessage = dataHostFlagMessage,
                    showSwitchWifiPrompt = showSwitchWifiPrompt,
                    onDismissSwitchPrompt = {
                        showSwitchWifiPrompt = false
                        promptDismissedForSession = true
                    },
                    onOpenSwitchPrompt = {
                        scanNearbyHotspots()
                        showSwitchWifiPrompt = true
                    },
                    themeStyleId = themeStyleId,
                    accentPaletteId = accentPaletteId,
                    colorModeId = colorModeId,
                    onSelectThemeStyle = {
                        themeStyleId = it
                        WeatherSettings.saveThemeStyleId(this, it)
                    },
                    onSelectAccentPalette = {
                        accentPaletteId = it
                        WeatherSettings.saveAccentPaletteId(this, it)
                    },
                    onSelectColorMode = {
                        colorModeId = it
                        WeatherSettings.saveColorModeId(this, it)
                    },
                    onScanHotspots = ::scanNearbyHotspots,
                    onRemoveHotspot = ::removeKnownHotspot,
                    initialSsid = initialWifiSsid,
                    passwordRevision = passwordRevision,
                    getSavedPassword = { WeatherSettings.savedWifiPassword(this, it) },
                    onForgetSavedPassword = { targetSsid ->
                        WeatherSettings.removeWifiPassword(this, targetSsid)
                        passwordRevision++
                        status = "Cleared remembered password for $targetSsid."
                    },
                    onStatusMessage = { msg -> status = msg },
                    status = status,
                    busy = isBusy,
                    lastUpdated = lastUpdated,
                    onConnect = { ssid, password ->
                        connectToEsp(ssid, password)
                    },
                    onSuggest = { ssid, password ->
                        enableAutoConnect(ssid, password)
                    },
                    onRefresh = ::refresh,
                    onReload = ::refreshHistory,
                    samplingIntervalMinutes = samplingIntervalMinutes,
                    onSamplingIntervalChanged = ::changeSamplingInterval,
                    oledConfig = oledConfig,
                    oledBusy = oledBusy,
                    oledStatus = oledStatus,
                    onLoadOled = ::loadOledConfig,
                    onUpdateOled = ::updateOledConfig,
                    stationConfig = stationConfig,
                    savedAltitudeMeters = savedAltitudeMeters,
                    autoSyncAltitudeClock = autoSyncAltitudeClock,
                    useGpsAltitude = useGpsAltitude,
                    configBusy = configBusy,
                    configStatus = configStatus,
                    onSaveManualAltitude = ::saveAndSyncAltitude,
                    onGrabGpsAltitude = ::grabGpsAltitudeAndSync,
                    onSyncClockNow = ::syncStationClockNow,
                    onToggleAutoSyncConfig = { enabled ->
                        autoSyncAltitudeClock = enabled
                        WeatherSettings.setAutoSyncAltitudeAndClock(this, enabled)
                    },
                    onToggleUseGpsAltitude = { enabled ->
                        useGpsAltitude = enabled
                        WeatherSettings.setUseGpsAltitude(this, enabled)
                    }
                )
            }
        }
    }

    override fun onResume() {
        super.onResume()
        refreshHistory()
        scanNearbyHotspots()
        probeCurrentWifiForDataHost()
    }

    override fun onDestroy() {
        if (isFinishing) {
            networkCallback?.let {
                try {
                    connectivityManager.unregisterNetworkCallback(it)
                } catch (_: Exception) {
                    // Already unregistered
                }
            }
            networkCallback = null
            connectedNetwork = null
        }
        super.onDestroy()
    }

    private fun scheduleBackgroundFetch(intervalMinutes: Int) {
        val constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build()
        val request = PeriodicWorkRequestBuilder<WeatherWorker>(intervalMinutes.toLong(), TimeUnit.MINUTES)
            .setConstraints(constraints)
            .build()
        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
            WeatherWorker.WORK_NAME,
            ExistingPeriodicWorkPolicy.UPDATE,
            request
        )
    }

    private fun changeSamplingInterval(minutes: Int) {
        try {
            WeatherSettings.saveSamplingIntervalMinutes(this, minutes)
            samplingIntervalMinutes = minutes
            scheduleBackgroundFetch(minutes)
            status = "Background interval set to ${formatInterval(minutes)}."
        } catch (e: Exception) {
            status = "Could not update the background interval: ${e.message ?: "unknown error"}"
        }
    }

    private fun connectToEsp(ssid: String, password: String) {
        if (!validWifiCredentials(ssid, password)) {
            return
        }
        pendingSsid = ssid.trim()
        pendingPassword = password
        WeatherSettings.saveWifiPassword(this, pendingSsid, password)
        initialWifiSsid = pendingSsid
        passwordRevision++
        val permissions = wifiPermissions()
        if (permissions.any {
                ContextCompat.checkSelfPermission(this, it) !=
                    android.content.pm.PackageManager.PERMISSION_GRANTED
            }
        ) {
            permissionAction = ::requestEspNetwork
            permissionLauncher.launch(permissions)
        } else {
            requestEspNetwork()
        }
    }

    private fun requestEspNetwork() {
        try {
            networkCallback?.let {
                connectivityManager.unregisterNetworkCallback(it)
                networkCallback = null
            }
            val specifier = WifiNetworkSpecifier.Builder()
                .setSsid(pendingSsid)
                .setWpa2Passphrase(pendingPassword)
                .build()
            pendingPassword = ""
            val request = NetworkRequest.Builder()
                .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
                .setNetworkSpecifier(specifier)
                .build()
            val callback = object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) {
                    connectedNetwork = network
                    runOnUiThread {
                        status = "Connected to $pendingSsid · downloading missed history…"
                        refresh()
                    }
                }

                override fun onLost(network: Network) {
                    if (connectedNetwork == network) connectedNetwork = null
                    runOnUiThread { status = "Wi-Fi disconnected" }
                }

                override fun onUnavailable() {
                    runOnUiThread { status = "Connection was not approved or the ESP is out of range." }
                }
            }
            networkCallback = callback
            status = "Approve the Android Wi-Fi connection prompt."
            connectivityManager.requestNetwork(request, callback, 30_000)
        } catch (e: Exception) {
            pendingPassword = ""
            status = "Could not request the Wi-Fi connection: ${e.message ?: "unknown error"}"
        }
    }

    private fun enableAutoConnect(ssid: String, password: String) {
        if (!validWifiCredentials(ssid, password)) {
            return
        }
        pendingSsid = ssid.trim()
        pendingPassword = password
        WeatherSettings.saveWifiPassword(this, pendingSsid, password)
        initialWifiSsid = pendingSsid
        passwordRevision++
        val permissions = wifiPermissions()
        if (permissions.any {
                ContextCompat.checkSelfPermission(this, it) !=
                    android.content.pm.PackageManager.PERMISSION_GRANTED
            }
        ) {
            permissionAction = ::addAutoConnectSuggestion
            permissionLauncher.launch(permissions)
        } else {
            addAutoConnectSuggestion()
        }
    }

    private fun addAutoConnectSuggestion() {
        try {
            val builder = WifiNetworkSuggestion.Builder()
                .setSsid(pendingSsid)
                .setWpa2Passphrase(pendingPassword)
                .setIsAppInteractionRequired(false)
            if (Build.VERSION.SDK_INT >= 30) {
                builder.setIsInitialAutojoinEnabled(true)
            }
            val suggestion = builder.build()
            pendingPassword = ""
            val result = wifiManager.addNetworkSuggestions(listOf(suggestion))
            status = when (result) {
                WifiManager.STATUS_NETWORK_SUGGESTIONS_SUCCESS ->
                    "Auto-connect request added. Approve the Android Wi-Fi suggestion if prompted."
                WifiManager.STATUS_NETWORK_SUGGESTIONS_ERROR_ADD_DUPLICATE ->
                    "MikeWeather is already registered for auto-connect."
                else -> "Android rejected the Wi-Fi suggestion (code $result)."
            }
        } catch (e: Exception) {
            pendingPassword = ""
            status = "Could not register Wi-Fi auto-connect: ${e.message ?: "unknown error"}"
        }
    }

    private fun scanNearbyHotspots() {
        val hasPerm = wifiPermissions().all {
            ContextCompat.checkSelfPermission(this, it) ==
                android.content.pm.PackageManager.PERMISSION_GRANTED
        }
        if (!hasPerm) return
        try {
            @Suppress("DEPRECATION")
            val results = wifiManager.scanResults.orEmpty()
            val map = mutableMapOf<String, Int>()
            for (result in results) {
                @Suppress("DEPRECATION")
                val ssid = result.SSID?.trim().orEmpty()
                if (ssid.isNotEmpty()) {
                    val prev = map[ssid]
                    if (prev == null || result.level > prev) {
                        map[ssid] = result.level
                    }
                }
            }
            availableHotspotRssi = map
        } catch (_: SecurityException) {
            // Permission revoked
        }
    }

    private fun probeCurrentWifiForDataHost() {
        val network = connectedNetwork
        lifecycleScope.launch {
            val probe = withContext(Dispatchers.IO) {
                EspSyncClient.probeDataHost(network)
            }
            currentWifiHostsData = probe.hostsData
            if (probe.hostsData) {
                dataHostFlagMessage = null
                showSwitchWifiPrompt = false
                promptDismissedForSession = false
                loadOledConfig()
                loadStationConfig()
            } else {
                dataHostFlagMessage = "Connected Wi-Fi does not host ${EspSyncClient.DATA_URL}."
                if (!promptDismissedForSession) {
                    showSwitchWifiPrompt = true
                }
            }
        }
    }

    private fun hasLocationPermission(): Boolean =
        ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) ==
            android.content.pm.PackageManager.PERMISSION_GRANTED

    @SuppressLint("MissingPermission")
    private fun cachedGpsAltitudeMeters(): Double? {
        if (!hasLocationPermission()) return null
        val providers = listOf(
            LocationManager.GPS_PROVIDER,
            LocationManager.NETWORK_PROVIDER,
            LocationManager.PASSIVE_PROVIDER
        )
        var best: Location? = null
        for (provider in providers) {
            val loc = try {
                locationManager.getLastKnownLocation(provider)
            } catch (_: Exception) {
                null
            }
            if (loc != null && loc.hasAltitude()) {
                if (best == null || loc.time > best.time) {
                    best = loc
                }
            }
        }
        val alt = best?.altitude ?: return null
        return if (alt in -500.0..9000.0) alt else null
    }

    private fun loadStationConfig() {
        val network = connectedNetwork
        lifecycleScope.launch {
            try {
                val cfg = withContext(Dispatchers.IO) {
                    EspSyncClient.fetchStationConfig(network)
                }
                stationConfig = cfg
                val clockText = cfg.epoch?.let {
                    DateTimeFormatter.ofPattern("HH:mm:ss")
                        .withZone(ZoneId.systemDefault())
                        .format(Instant.ofEpochSecond(it))
                } ?: "not synced"
                configStatus = "Station: %.1f m · clock %s".format(cfg.altitude, clockText)
            } catch (_: Exception) {
                // Firmware without /config falls back cleanly
            }
        }
    }

    private fun saveAndSyncAltitude(meters: Double) {
        val clamped = meters.coerceIn(-500.0, 9000.0)
        savedAltitudeMeters = clamped
        WeatherSettings.saveAltitudeMeters(this, clamped)
        val network = connectedNetwork
        lifecycleScope.launch {
            configBusy = true
            try {
                val updated = withContext(Dispatchers.IO) {
                    EspSyncClient.updateStationConfig(
                        altitudeMeters = clamped,
                        epochSec = System.currentTimeMillis() / 1000L,
                        network = network
                    )
                }
                stationConfig = updated
                configStatus = "Saved %.1f m & synced phone clock to station EEPROM.".format(updated.altitude)
            } catch (e: Exception) {
                configStatus = "Saved %.1f m locally; will push to station on next connect.".format(clamped)
            } finally {
                configBusy = false
            }
        }
    }

    private fun syncStationClockNow() {
        val network = connectedNetwork
        lifecycleScope.launch {
            configBusy = true
            try {
                val updated = withContext(Dispatchers.IO) {
                    EspSyncClient.updateStationConfig(
                        altitudeMeters = savedAltitudeMeters,
                        epochSec = System.currentTimeMillis() / 1000L,
                        network = network
                    )
                }
                stationConfig = updated
                configStatus = "Synced phone clock & altitude (%.1f m) to station.".format(updated.altitude)
            } catch (e: Exception) {
                configStatus = "Could not reach station /config: ${e.message ?: "offline"}"
            } finally {
                configBusy = false
            }
        }
    }

    @SuppressLint("MissingPermission")
    private fun grabGpsAltitudeAndSync() {
        if (!hasLocationPermission()) {
            locationPermissionAction = ::grabGpsAltitudeAndSync
            locationPermissionLauncher.launch(
                arrayOf(
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION
                )
            )
            return
        }
        configBusy = true
        configStatus = "Reading phone GPS altitude…"
        if (Build.VERSION.SDK_INT >= 30 && locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
            val signal = CancellationSignal()
            lifecycleScope.launch {
                delay(8_000)
                signal.cancel()
            }
            try {
                locationManager.getCurrentLocation(
                    LocationManager.GPS_PROVIDER,
                    signal,
                    ContextCompat.getMainExecutor(this)
                ) { location ->
                    val alt = location?.takeIf { it.hasAltitude() }?.altitude ?: cachedGpsAltitudeMeters()
                    if (alt != null) {
                        saveAndSyncAltitude(alt)
                    } else {
                        configBusy = false
                        configStatus = "GPS altitude unavailable indoors. Enter metres manually."
                    }
                }
                return
            } catch (_: Exception) {
                // Fall back to cached location
            }
        }
        val cached = cachedGpsAltitudeMeters()
        if (cached != null) {
            saveAndSyncAltitude(cached)
        } else {
            configBusy = false
            configStatus = "No GPS altitude fix yet. Step near a window or enter metres manually."
        }
    }

    private fun loadOledConfig() {
        val network = connectedNetwork
        lifecycleScope.launch {
            oledBusy = true
            try {
                val cfg = withContext(Dispatchers.IO) {
                    EspSyncClient.fetchOledConfig(network)
                }
                oledConfig = cfg
                oledStatus = if (cfg.attached) "OLED connected · mode: ${cfg.mode}" else "No OLED detected on ESP"
            } catch (e: Exception) {
                oledStatus = "Could not read OLED state: ${e.message ?: "unreachable"}"
            } finally {
                oledBusy = false
            }
        }
    }

    private fun updateOledConfig(next: OledConfigState) {
        val network = connectedNetwork
        lifecycleScope.launch {
            oledBusy = true
            try {
                val updated = withContext(Dispatchers.IO) {
                    EspSyncClient.updateOledConfig(next, network)
                }
                oledConfig = updated
                oledStatus = "OLED updated (${updated.mode}) and saved to EEPROM"
            } catch (e: Exception) {
                oledStatus = "Could not update OLED: ${e.message ?: "unreachable"}"
            } finally {
                oledBusy = false
            }
        }
    }

    private fun removeKnownHotspot(ssid: String) {
        WeatherSettings.removeKnownHotspot(this, ssid)
        knownHotspots.clear()
        knownHotspots.addAll(WeatherSettings.knownHotspots(this))
    }

    private fun refresh() {
        if (isBusy) return
        isBusy = true
        status = "Syncing history since last connection…"
        val network = connectedNetwork
        val gpsAlt = if (useGpsAltitude) cachedGpsAltitudeMeters() else null
        if (gpsAlt != null) {
            savedAltitudeMeters = gpsAlt
            WeatherSettings.saveAltitudeMeters(this, gpsAlt)
        }
        lifecycleScope.launch {
            try {
                val outcome = withContext(Dispatchers.IO) {
                    EspSyncClient.syncSinceLastConnection(
                        context = this@MainActivity,
                        network = network,
                        connectedSsid = pendingSsid,
                        altitudeOverrideMeters = gpsAlt ?: savedAltitudeMeters
                    )
                }
                refreshHistory()
                currentWifiHostsData = true
                dataHostFlagMessage = null
                showSwitchWifiPrompt = false
                status = outcome.summary
                loadOledConfig()
                loadStationConfig()
            } catch (e: Exception) {
                currentWifiHostsData = false
                dataHostFlagMessage = "Connected Wi-Fi does not host ${EspSyncClient.DATA_URL}."
                if (!promptDismissedForSession) showSwitchWifiPrompt = true
                status = "Sync failed: ${e.message ?: "unknown network or JSON error"}"
            } finally {
                isBusy = false
            }
        }
    }

    private fun refreshHistory() {
        lifecycleScope.launch(Dispatchers.IO) {
            val stored = WeatherData.load(this@MainActivity)
            val hotspots = WeatherSettings.knownHotspots(this@MainActivity)
            withContext(Dispatchers.Main) {
                samples.clear()
                samples.addAll(stored)
                knownHotspots.clear()
                knownHotspots.addAll(hotspots)
                lastUpdated = stored.lastOrNull()?.timestamp
            }
        }
    }

    private fun validWifiCredentials(ssid: String, password: String): Boolean {
        if (ssid.isBlank() || ssid.length > 32) {
            status = "Enter a Wi-Fi name between 1 and 32 characters."
            return false
        }
        if (password.length !in 8..63) {
            status = "Enter the WPA2 password (8 to 63 characters)."
            return false
        }
        return true
    }

    private fun wifiPermissions(): Array<String> =
        if (Build.VERSION.SDK_INT >= 33) {
            arrayOf(Manifest.permission.NEARBY_WIFI_DEVICES)
        } else {
            arrayOf(
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION
            )
        }
}

private object EspNetworkSession {
    var connectedNetwork: Network? = null
    var networkCallback: ConnectivityManager.NetworkCallback? = null
}

private data class ChartSeries(
    val label: String,
    val color: Color,
    val strokeWidthDp: Float = 2f,
    val value: (WeatherSample) -> Double?
)

private data class HistoryRange(val days: Int, val label: String)

private val historyRanges = listOf(
    HistoryRange(1, "24 hours"),
    HistoryRange(7, "7 days"),
    HistoryRange(30, "30 days"),
    HistoryRange(60, "60 days")
)

private enum class AppTab(val label: String) {
    DATA("Data"),
    WIFI("Wi-Fi"),
    SETTINGS("Settings")
}

@Composable
private fun WeatherScreen(
    samples: List<WeatherSample>,
    knownHotspots: List<KnownHotspot>,
    availableHotspotRssi: Map<String, Int>,
    currentWifiHostsData: Boolean?,
    dataHostFlagMessage: String?,
    showSwitchWifiPrompt: Boolean,
    onDismissSwitchPrompt: () -> Unit,
    onOpenSwitchPrompt: () -> Unit,
    themeStyleId: String,
    accentPaletteId: String,
    colorModeId: String,
    onSelectThemeStyle: (String) -> Unit,
    onSelectAccentPalette: (String) -> Unit,
    onSelectColorMode: (String) -> Unit,
    onScanHotspots: () -> Unit,
    onRemoveHotspot: (String) -> Unit,
    initialSsid: String,
    passwordRevision: Int,
    getSavedPassword: (String) -> String?,
    onForgetSavedPassword: (String) -> Unit,
    onStatusMessage: (String) -> Unit,
    status: String,
    busy: Boolean,
    lastUpdated: Long?,
    onConnect: (String, String) -> Unit,
    onSuggest: (String, String) -> Unit,
    onRefresh: () -> Unit,
    onReload: () -> Unit,
    samplingIntervalMinutes: Int,
    onSamplingIntervalChanged: (Int) -> Unit,
    oledConfig: OledConfigState,
    oledBusy: Boolean,
    oledStatus: String?,
    onLoadOled: () -> Unit,
    onUpdateOled: (OledConfigState) -> Unit,
    stationConfig: StationConfigState,
    savedAltitudeMeters: Double,
    autoSyncAltitudeClock: Boolean,
    useGpsAltitude: Boolean,
    configBusy: Boolean,
    configStatus: String?,
    onSaveManualAltitude: (Double) -> Unit,
    onGrabGpsAltitude: () -> Unit,
    onSyncClockNow: () -> Unit,
    onToggleAutoSyncConfig: (Boolean) -> Unit,
    onToggleUseGpsAltitude: (Boolean) -> Unit
) {
    val tokens = LocalWeatherThemeTokens.current
    val maskedSentinel = "********"
    var activeTab by androidx.compose.runtime.remember { mutableStateOf(AppTab.DATA) }
    var ssid by androidx.compose.runtime.remember { mutableStateOf(initialSsid) }
    val savedPasswordForCurrentSsid = androidx.compose.runtime.remember(ssid, passwordRevision) {
        getSavedPassword(ssid)
    }
    var usingRememberedPassword by androidx.compose.runtime.remember(ssid, passwordRevision) {
        mutableStateOf(savedPasswordForCurrentSsid != null)
    }
    var password by androidx.compose.runtime.remember(ssid, passwordRevision) {
        mutableStateOf(if (savedPasswordForCurrentSsid != null) maskedSentinel else "")
    }
    var passwordVisible by androidx.compose.runtime.remember { mutableStateOf(false) }
    var historyRange by androidx.compose.runtime.remember { mutableStateOf(historyRanges.first()) }
    var selectedReading by androidx.compose.runtime.remember { mutableStateOf<WeatherSample?>(null) }

    fun resolvePasswordFor(targetSsid: String): String? {
        if (targetSsid.equals(ssid.trim(), ignoreCase = true) && !usingRememberedPassword && password.length in 8..63) {
            return password
        }
        return getSavedPassword(targetSsid)
    }

    fun attemptQuickSwitch(targetSsid: String) {
        ssid = targetSsid
        onDismissSwitchPrompt()
        val effectivePw = resolvePasswordFor(targetSsid)
        if (effectivePw != null) {
            onConnect(targetSsid, effectivePw)
        } else {
            usingRememberedPassword = false
            password = ""
            activeTab = AppTab.WIFI
            onStatusMessage("Enter the Wi-Fi password for $targetSsid below, then tap Connect (it will be remembered next time).")
        }
    }

    val latest = samples.lastOrNull()
    val latestDetailed = samples.lastOrNull {
        it.t1 != null || it.t2 != null || it.t3 != null || it.stationPressure != null
    } ?: latest
    val now = System.currentTimeMillis()
    val rangeStart = now - TimeUnit.DAYS.toMillis(historyRange.days.toLong())
    val visible = samples.filter {
        it.timestamp in rangeStart..now
    }
    val temperatureSeries = listOf(
        ChartSeries("T1", Color(0xFFE8590C), strokeWidthDp = 1.6f) { it.t1 },
        ChartSeries("T2", Color(0xFF1C7ED6), strokeWidthDp = 1.6f) { it.t2 },
        ChartSeries("T3", Color(0xFF9C36B5), strokeWidthDp = 1.6f) { it.t3 },
        ChartSeries("T(avg)", Color(0xFF2B8A3E), strokeWidthDp = 2.8f) { it.tavg }
    )
    val humiditySeries = listOf(
        ChartSeries("RH1", tokens.palette.humidity, strokeWidthDp = 1.6f) { it.h1 },
        ChartSeries("RH2", Color(0xFFE64980), strokeWidthDp = 1.6f) { it.h2 },
        ChartSeries("RH(avg)", Color(0xFF0CA678), strokeWidthDp = 2.6f) { it.havg }
    )

    LaunchedEffect(onReload) {
        while (true) {
            delay(60_000)
            onReload()
        }
    }
    LaunchedEffect(historyRange) {
        selectedReading = null
    }

    if (showSwitchWifiPrompt) {
        val bestSpot = knownHotspots.firstOrNull { availableHotspotRssi.containsKey(it.ssid) }
            ?: knownHotspots.firstOrNull()
        val bestTargetSsid = bestSpot?.ssid ?: ssid
        val hasBestSavedPw = resolvePasswordFor(bestTargetSsid) != null

        AlertDialog(
            onDismissRequest = onDismissSwitchPrompt,
            title = { Text("Switch Wi-Fi to Weather Station?") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        dataHostFlagMessage
                            ?: "The current Wi-Fi does not host ${EspSyncClient.DATA_URL}."
                    )
                    if (!hasBestSavedPw) {
                        Text(
                            "No password is saved for $bestTargetSsid yet. Enter it once in Wi-Fi connection and it will be remembered for one-tap switching.",
                            style = MaterialTheme.typography.bodySmall,
                            color = tokens.mutedColor
                        )
                    }
                    if (knownHotspots.isNotEmpty()) {
                        Text("Previously used hotspots:", fontWeight = FontWeight.SemiBold)
                        knownHotspots.forEach { spot ->
                            val rssi = availableHotspotRssi[spot.ssid]
                            val savedTag = if (getSavedPassword(spot.ssid) != null) " · password saved" else ""
                            val availability = if (rssi != null) "Available ($rssi dBm)$savedTag" else "Not in range$savedTag"
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(Modifier.weight(1f)) {
                                    Text(spot.ssid, fontWeight = FontWeight.Medium)
                                    Text(availability, style = MaterialTheme.typography.bodySmall, color = tokens.mutedColor)
                                }
                                TextButton(onClick = { attemptQuickSwitch(spot.ssid) }) {
                                    Text(if (getSavedPassword(spot.ssid) != null) "Connect" else "Select")
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = {
                ThemedButton(onClick = { attemptQuickSwitch(bestTargetSsid) }) {
                    Text(if (hasBestSavedPw) "Switch Wi-Fi" else "Enter Password")
                }
            },
            dismissButton = {
                TextButton(onClick = onDismissSwitchPrompt) {
                    Text("Not now")
                }
            }
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
    ) {
        // Pinned Header with MikeWeather brand + Sync button
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(Modifier.weight(1f)) {
                Text(
                    "MikeWeather",
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold,
                    fontFamily = if (tokens.useMonospaceHeaders) FontFamily.Monospace else FontFamily.Default,
                    color = tokens.inkColor
                )
                Text(
                    status,
                    style = MaterialTheme.typography.bodySmall,
                    color = tokens.mutedColor
                )
            }
            ThemedButton(onClick = onRefresh, enabled = !busy) {
                Text(if (busy) "Syncing…" else "Sync")
            }
        }

        // Scrollable Tab Content
        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 4.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            if (currentWifiHostsData == false && dataHostFlagMessage != null) {
                ThemedCard(containerColor = MaterialTheme.colorScheme.errorContainer) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            "Not connected to a weather station Wi-Fi",
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onErrorContainer
                        )
                        Text(
                            dataHostFlagMessage,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onErrorContainer
                        )
                        ThemedButton(onClick = onOpenSwitchPrompt) {
                            Text("Switch Wi-Fi")
                        }
                    }
                }
            }

            when (activeTab) {
                AppTab.DATA -> {
                    // 1 Large Box: Station Averages (Temp, Uncorrected Pressure, Humidity, Elevation + optional CO2)
                    ThemedCard {
                        Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    "Station Averages",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = tokens.mutedColor
                                )
                                Text(
                                    lastUpdated?.let { "Updated ${formatAge(it)}" } ?: "No readings yet",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = tokens.mutedColor
                                )
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.Bottom
                            ) {
                                Row(verticalAlignment = Alignment.Bottom) {
                                    Text(
                                        latest?.tavg.display(1),
                                        fontSize = 44.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = tokens.palette.temp,
                                        fontFamily = FontFamily.Monospace
                                    )
                                    Spacer(Modifier.width(4.dp))
                                    Text(
                                        "°C",
                                        fontSize = 18.sp,
                                        fontWeight = FontWeight.Medium,
                                        color = tokens.mutedColor,
                                        modifier = Modifier.padding(bottom = 7.dp)
                                    )
                                }
                                Column(horizontalAlignment = Alignment.End) {
                                    Text(
                                        "Elevation",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = tokens.mutedColor
                                    )
                                    Text(
                                        "%.0f m".format(stationConfig.altitude),
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.SemiBold,
                                        fontFamily = FontFamily.Monospace,
                                        color = tokens.inkColor
                                    )
                                }
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                Column(Modifier.weight(1f)) {
                                    Text(
                                        "Avg Humidity",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = tokens.mutedColor
                                    )
                                    Text(
                                        "${latest?.havg.display(1)} %",
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = tokens.palette.humidity,
                                        fontFamily = FontFamily.Monospace
                                    )
                                }
                                Column(Modifier.weight(1f)) {
                                    Text(
                                        "Avg Pressure",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = tokens.mutedColor
                                    )
                                    Text(
                                        "${latestDetailed?.stationPressure.display(1)} hPa",
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = tokens.palette.pressure,
                                        fontFamily = FontFamily.Monospace
                                    )
                                }
                                if (latest?.co2 != null) {
                                    Column(Modifier.weight(1f)) {
                                        Text(
                                            "CO₂",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = tokens.mutedColor
                                        )
                                        Text(
                                            "${latest.co2.display(0)} ppm",
                                            style = MaterialTheme.typography.titleMedium,
                                            fontWeight = FontWeight.Bold,
                                            color = Color(0xFF2B8A3E),
                                            fontFamily = FontFamily.Monospace
                                        )
                                    }
                                }
                            }
                            val activeSensorCount = listOf(latestDetailed?.t1, latestDetailed?.t2, latestDetailed?.t3).count { it != null }
                            Text(
                                if (activeSensorCount > 0) "Averaged across $activeSensorCount of 3 sensors · Station (uncorrected) pressure"
                                else "Connect to ESP-12e Wi-Fi to load readings",
                                style = MaterialTheme.typography.bodySmall,
                                color = tokens.mutedColor
                            )
                        }
                    }

                    // 4 Small Sensor Boxes (Sensor 1, Sensor 2, Sensor 3 + Sea-Level Pressure w/ Altitude)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        ThemedCard(modifier = Modifier.weight(1f)) {
                            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text("Sensor 1 · DHT11", style = MaterialTheme.typography.labelSmall, color = tokens.mutedColor)
                                Text(
                                    "${latestDetailed?.t1.display(1)} °C",
                                    style = MaterialTheme.typography.titleLarge,
                                    fontWeight = FontWeight.Bold,
                                    color = tokens.palette.temp,
                                    fontFamily = FontFamily.Monospace
                                )
                                Text(
                                    "RH ${latestDetailed?.h1.display(0)} %",
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.SemiBold,
                                    color = tokens.palette.humidity,
                                    fontFamily = FontFamily.Monospace
                                )
                                val h1Frac = ((latestDetailed?.h1 ?: 0.0) / 100.0).toFloat().coerceIn(0f, 1f)
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(5.dp)
                                        .clip(RoundedCornerShape(3.dp))
                                        .background(tokens.cardBorderColor)
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth(h1Frac)
                                            .height(5.dp)
                                            .clip(RoundedCornerShape(3.dp))
                                            .background(tokens.palette.humidity)
                                    )
                                }
                            }
                        }
                        ThemedCard(modifier = Modifier.weight(1f)) {
                            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text("Sensor 2 · DHT11", style = MaterialTheme.typography.labelSmall, color = tokens.mutedColor)
                                Text(
                                    "${latestDetailed?.t2.display(1)} °C",
                                    style = MaterialTheme.typography.titleLarge,
                                    fontWeight = FontWeight.Bold,
                                    color = tokens.palette.temp,
                                    fontFamily = FontFamily.Monospace
                                )
                                Text(
                                    "RH ${latestDetailed?.h2.display(0)} %",
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.SemiBold,
                                    color = tokens.palette.humidity,
                                    fontFamily = FontFamily.Monospace
                                )
                                val h2Frac = ((latestDetailed?.h2 ?: 0.0) / 100.0).toFloat().coerceIn(0f, 1f)
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(5.dp)
                                        .clip(RoundedCornerShape(3.dp))
                                        .background(tokens.cardBorderColor)
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth(h2Frac)
                                            .height(5.dp)
                                            .clip(RoundedCornerShape(3.dp))
                                            .background(tokens.palette.humidity)
                                    )
                                }
                            }
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        ThemedCard(modifier = Modifier.weight(1f)) {
                            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text("Sensor 3 · BMP180", style = MaterialTheme.typography.labelSmall, color = tokens.mutedColor)
                                Text(
                                    "${latestDetailed?.t3.display(1)} °C",
                                    style = MaterialTheme.typography.titleLarge,
                                    fontWeight = FontWeight.Bold,
                                    color = tokens.palette.temp,
                                    fontFamily = FontFamily.Monospace
                                )
                                Text(
                                    "${latestDetailed?.stationPressure.display(1)} hPa",
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.SemiBold,
                                    color = tokens.palette.pressure,
                                    fontFamily = FontFamily.Monospace
                                )
                                Text(
                                    "Uncorrected pressure",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = tokens.mutedColor
                                )
                            }
                        }
                        ThemedCard(modifier = Modifier.weight(1f)) {
                            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text("Sea-Level Pressure", style = MaterialTheme.typography.labelSmall, color = tokens.mutedColor)
                                Text(
                                    "${latest?.pressure.display(1)} hPa",
                                    style = MaterialTheme.typography.titleLarge,
                                    fontWeight = FontWeight.Bold,
                                    color = tokens.palette.pressure,
                                    fontFamily = FontFamily.Monospace
                                )
                                Text(
                                    "Altitude %.0f m".format(stationConfig.altitude),
                                    style = MaterialTheme.typography.bodySmall,
                                    fontWeight = FontWeight.Medium,
                                    color = tokens.inkColor
                                )
                                Text(
                                    pressureTrend(samples, now, samplingIntervalMinutes),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = tokens.mutedColor
                                )
                            }
                        }
                    }

                    // Altitude & Clock Sync
                    StationConfigCard(
                        config = stationConfig,
                        savedAltitudeMeters = savedAltitudeMeters,
                        autoSyncEnabled = autoSyncAltitudeClock,
                        useGpsEnabled = useGpsAltitude,
                        busy = configBusy,
                        statusMessage = configStatus,
                        onSaveManualAltitude = onSaveManualAltitude,
                        onGrabGpsAltitude = onGrabGpsAltitude,
                        onSyncClockNow = onSyncClockNow,
                        onToggleAutoSync = onToggleAutoSyncConfig,
                        onToggleUseGps = onToggleUseGpsAltitude
                    )

                    // History Section
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        historyRanges.forEach { range ->
                            FilterChip(
                                selected = range == historyRange,
                                onClick = { historyRange = range },
                                label = { Text(range.label) }
                            )
                        }
                    }

                    Text("Tap a graph to inspect its nearest reading.", style = MaterialTheme.typography.bodySmall)
                    ChartCard(
                        "Temperature · ${historyRange.label}",
                        visible,
                        temperatureSeries,
                        rangeStart,
                        now,
                        selectedReading?.timestamp,
                        onSampleSelected = { selectedReading = it }
                    )
                    ChartCard(
                        "Relative humidity · ${historyRange.label}",
                        visible,
                        humiditySeries,
                        rangeStart,
                        now,
                        selectedReading?.timestamp,
                        humidity = true,
                        onSampleSelected = { selectedReading = it }
                    )
                    ChartCard(
                        "Sea-level pressure · ${historyRange.label}",
                        visible,
                        listOf(ChartSeries("Sea-level", Color(0xFF7048E8)) { it.pressure }),
                        rangeStart,
                        now,
                        selectedReading?.timestamp,
                        onSampleSelected = { selectedReading = it }
                    )
                    selectedReading?.let { SelectedReadingCard(it) }
                    RangeSummaryCard(visible, temperatureSeries + humiditySeries + ChartSeries("Pressure", Color(0xFF7048E8)) { it.pressure })
                    SensorHealthCard(latest, now, samplingIntervalMinutes)
                    Text(
                        "${samples.size} readings stored on this device for up to 60 days; " +
                            "readings older than 30 days are kept at 4-hour intervals.",
                        style = MaterialTheme.typography.bodySmall,
                        color = tokens.mutedColor
                    )
                }

                AppTab.WIFI -> {
                    ThemedCard {
                        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("Previously used hotspots", style = MaterialTheme.typography.titleMedium)
                                TextButton(onClick = onScanHotspots) {
                                    Text("Scan")
                                }
                            }
                            if (knownHotspots.isEmpty()) {
                                Text(
                                    "Connect and sync with an ESP-12e hotspot to save it here.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = tokens.mutedColor
                                )
                            } else {
                                knownHotspots.forEach { spot ->
                                    val rssi = availableHotspotRssi[spot.ssid]
                                    val hasPw = getSavedPassword(spot.ssid) != null
                                    val availableText = if (rssi != null) "Available now ($rssi dBm)" else "Not currently in range"
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Column(Modifier.weight(1f)) {
                                            Text(spot.ssid, fontWeight = FontWeight.SemiBold)
                                            Text(
                                                "$availableText${if (hasPw) " · saved pw" else ""} · ${spot.totalReadingsSynced} readings · ${formatAge(spot.lastSyncedAtMs)}",
                                                style = MaterialTheme.typography.bodySmall,
                                                color = tokens.mutedColor
                                            )
                                        }
                                        TextButton(onClick = { attemptQuickSwitch(spot.ssid) }) {
                                            Text(if (hasPw) "Connect" else "Use")
                                        }
                                        TextButton(onClick = { onRemoveHotspot(spot.ssid) }) {
                                            Text("Remove")
                                        }
                                    }
                                }
                            }
                        }
                    }

                    ThemedCard {
                        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("Wi-Fi connection", style = MaterialTheme.typography.titleMedium)
                                if (savedPasswordForCurrentSsid != null) {
                                    TextButton(onClick = { onForgetSavedPassword(ssid) }) {
                                        Text("Forget password")
                                    }
                                }
                            }
                            OutlinedTextField(
                                value = ssid,
                                onValueChange = { ssid = it },
                                label = { Text("Wi-Fi name") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            val displayedPassword = if (usingRememberedPassword && passwordVisible) {
                                savedPasswordForCurrentSsid ?: ""
                            } else {
                                password
                            }
                            OutlinedTextField(
                                value = displayedPassword,
                                onValueChange = { incoming ->
                                    if (usingRememberedPassword) {
                                        usingRememberedPassword = false
                                        password = if (passwordVisible) {
                                            incoming
                                        } else {
                                            when {
                                                incoming.startsWith(maskedSentinel) -> incoming.removePrefix(maskedSentinel)
                                                incoming.length < maskedSentinel.length -> ""
                                                else -> incoming
                                            }
                                        }
                                    } else {
                                        password = incoming
                                    }
                                },
                                label = {
                                    Text(
                                        if (usingRememberedPassword) "Wi-Fi password (remembered)"
                                        else "Wi-Fi password"
                                    )
                                },
                                singleLine = true,
                                visualTransformation = if (passwordVisible || usingRememberedPassword) {
                                    VisualTransformation.None
                                } else {
                                    PasswordVisualTransformation('*')
                                },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                                trailingIcon = {
                                    TextButton(onClick = { passwordVisible = !passwordVisible }) {
                                        Text(if (passwordVisible) "Hide" else "Show")
                                    }
                                },
                                modifier = Modifier.fillMaxWidth()
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                ThemedButton(onClick = {
                                    val effectivePw = if (usingRememberedPassword) {
                                        savedPasswordForCurrentSsid ?: ""
                                    } else {
                                        password
                                    }
                                    onConnect(ssid, effectivePw)
                                }) {
                                    Text("Connect")
                                }
                                ThemedOutlinedButton(onClick = {
                                    val effectivePw = if (usingRememberedPassword) {
                                        savedPasswordForCurrentSsid ?: ""
                                    } else {
                                        password
                                    }
                                    onSuggest(ssid, effectivePw)
                                }) {
                                    Text("Enable auto-connect")
                                }
                            }
                            Text(
                                "Passwords are remembered per Wi-Fi name and shown as ********. " +
                                    "Android asks permission once before connecting; background readings run every " +
                                    "${formatInterval(samplingIntervalMinutes)} when reachable.",
                                style = MaterialTheme.typography.bodySmall,
                                color = tokens.mutedColor
                            )
                        }
                    }
                }

                AppTab.SETTINGS -> {
                    OledControlCard(
                        config = oledConfig,
                        busy = oledBusy,
                        statusMessage = oledStatus,
                        onRefresh = onLoadOled,
                        onUpdate = onUpdateOled
                    )

                    ThemedCard {
                        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text("Background interval", style = MaterialTheme.typography.titleMedium)
                            Text(
                                "Android's minimum periodic interval is 15 minutes; actual runs may be delayed by battery settings.",
                                style = MaterialTheme.typography.bodySmall,
                                color = tokens.mutedColor
                            )
                            Row(
                                modifier = Modifier.horizontalScroll(rememberScrollState()),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                WeatherSettings.samplingIntervalsMinutes.forEach { interval ->
                                    FilterChip(
                                        selected = interval == samplingIntervalMinutes,
                                        onClick = { onSamplingIntervalChanged(interval) },
                                        label = { Text(formatInterval(interval)) }
                                    )
                                }
                            }
                        }
                    }

                    ThemeSettingsCard(
                        selectedStyleId = themeStyleId,
                        selectedAccentId = accentPaletteId,
                        selectedColorModeId = colorModeId,
                        onSelectStyle = onSelectThemeStyle,
                        onSelectAccent = onSelectAccentPalette,
                        onSelectColorMode = onSelectColorMode
                    )
                }
            }

            Spacer(Modifier.height(12.dp))
        }

        // Bottom Navigation Bar (Data · Wi-Fi · Settings)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(tokens.cardColor)
                .border(tokens.cardBorderWidth, tokens.cardBorderColor)
                .navigationBarsPadding()
                .padding(horizontal = 8.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.SpaceEvenly,
            verticalAlignment = Alignment.CenterVertically
        ) {
            AppTab.values().forEach { tab ->
                val selected = activeTab == tab
                val tint = if (selected) tokens.palette.primary else tokens.mutedColor
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(14.dp))
                        .background(
                            if (selected) tokens.palette.primary.copy(alpha = 0.14f)
                            else Color.Transparent
                        )
                        .clickable { activeTab = tab }
                        .padding(vertical = 8.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(3.dp)
                ) {
                    when (tab) {
                        AppTab.DATA -> DataTabIcon(tint = tint, modifier = Modifier.size(20.dp))
                        AppTab.WIFI -> WifiTabIcon(tint = tint, modifier = Modifier.size(20.dp))
                        AppTab.SETTINGS -> CogIcon(tint = tint, modifier = Modifier.size(20.dp))
                    }
                    Text(
                        tab.label,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                        color = tint
                    )
                }
            }
        }
    }
}

@Composable
private fun DataTabIcon(tint: Color, modifier: Modifier = Modifier.size(20.dp)) {
    Canvas(modifier = modifier) {
        val sw = size.minDimension * 0.10f
        val barW = size.width * 0.16f
        val baseY = size.height * 0.86f
        val heights = listOf(0.36f, 0.68f, 0.50f)
        val xs = listOf(0.20f, 0.50f, 0.80f)
        xs.forEachIndexed { idx, fx ->
            val x = size.width * fx
            val topY = baseY - size.height * heights[idx]
            drawLine(
                color = tint,
                start = Offset(x, baseY),
                end = Offset(x, topY),
                strokeWidth = barW,
                cap = StrokeCap.Round
            )
        }
        drawLine(
            color = tint,
            start = Offset(size.width * 0.10f, baseY + sw * 0.6f),
            end = Offset(size.width * 0.90f, baseY + sw * 0.6f),
            strokeWidth = sw,
            cap = StrokeCap.Round
        )
    }
}

@Composable
private fun WifiTabIcon(tint: Color, modifier: Modifier = Modifier.size(20.dp)) {
    Canvas(modifier = modifier) {
        val sw = size.minDimension * 0.10f
        val cx = size.width / 2f
        val bottomY = size.height * 0.82f
        listOf(0.84f, 0.56f, 0.28f).forEach { frac ->
            val d = size.minDimension * frac
            drawArc(
                color = tint,
                startAngle = 225f,
                sweepAngle = 90f,
                useCenter = false,
                topLeft = Offset(cx - d / 2f, bottomY - d / 2f),
                size = Size(d, d),
                style = Stroke(width = sw, cap = StrokeCap.Round)
            )
        }
        drawCircle(
            color = tint,
            radius = sw * 0.75f,
            center = Offset(cx, bottomY)
        )
    }
}

@Composable
private fun SensorHealthCard(
    sample: WeatherSample?,
    now: Long,
    samplingIntervalMinutes: Int
) {
    val staleAfter = maxOf(
        TimeUnit.MINUTES.toMillis(45),
        TimeUnit.MINUTES.toMillis(samplingIntervalMinutes.toLong()) * 2
    )
    val stale = sample?.let { now - it.timestamp > staleAfter } ?: false
    val sensors = listOf(
        Triple("DHT11 · Sensor 1", sample?.let { it.t1 != null && it.h1 != null } == true, stale),
        Triple("DHT11 · Sensor 2", sample?.let { it.t2 != null && it.h2 != null } == true, stale),
        Triple("BMP180", sample?.let { it.t3 != null && it.pressure != null } == true, stale)
    )
    ThemedCard {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("Sensor health", style = MaterialTheme.typography.titleMedium)
            sensors.forEach { (name, hasReading, isStale) ->
                val color = when {
                    sample == null || !hasReading -> MaterialTheme.colorScheme.error
                    isStale -> Color(0xFFE09F00)
                    else -> Color(0xFF2F9E44)
                }
                val state = when {
                    sample == null -> "No data"
                    isStale -> "Stale · ${formatAge(sample.timestamp)}"
                    hasReading -> "OK"
                    else -> "No reading"
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("●", color = color)
                    Spacer(Modifier.width(8.dp))
                    Text("$name: $state", style = MaterialTheme.typography.bodyMedium)
                }
            }
        }
    }
}

@Composable
private fun StationConfigCard(
    config: StationConfigState,
    savedAltitudeMeters: Double,
    autoSyncEnabled: Boolean,
    useGpsEnabled: Boolean,
    busy: Boolean,
    statusMessage: String?,
    onSaveManualAltitude: (Double) -> Unit,
    onGrabGpsAltitude: () -> Unit,
    onSyncClockNow: () -> Unit,
    onToggleAutoSync: (Boolean) -> Unit,
    onToggleUseGps: (Boolean) -> Unit
) {
    var altitudeText by androidx.compose.runtime.remember(savedAltitudeMeters) {
        mutableStateOf("%.1f".format(java.util.Locale.US, savedAltitudeMeters))
    }
    val parsedAltitude = altitudeText.trim().replace(',', '.').toDoubleOrNull()

    ThemedCard {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Altitude & clock sync", style = MaterialTheme.typography.titleMedium)
                Text(
                    "%.1f m".format(config.altitude),
                    style = MaterialTheme.typography.labelLarge,
                    fontWeight = FontWeight.SemiBold
                )
            }
            Text(
                statusMessage ?: "Sea-level pressure is calibrated from this altitude and saved to station EEPROM.",
                style = MaterialTheme.typography.bodySmall
            )
            OutlinedTextField(
                value = altitudeText,
                onValueChange = { altitudeText = it },
                label = { Text("Altitude above sea level (metres)") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                modifier = Modifier.fillMaxWidth()
            )
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                ThemedButton(
                    onClick = {
                        parsedAltitude?.let(onSaveManualAltitude)
                    },
                    enabled = !busy && parsedAltitude != null
                ) {
                    Text("Save & sync")
                }
                ThemedOutlinedButton(onClick = onGrabGpsAltitude, enabled = !busy) {
                    Text("Use phone GPS")
                }
                ThemedOutlinedButton(onClick = onSyncClockNow, enabled = !busy) {
                    Text("Sync clock")
                }
            }
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                FilterChip(
                    selected = autoSyncEnabled,
                    onClick = { onToggleAutoSync(!autoSyncEnabled) },
                    label = { Text("Auto-sync on connect") }
                )
                FilterChip(
                    selected = useGpsEnabled,
                    onClick = { onToggleUseGps(!useGpsEnabled) },
                    label = { Text("Use GPS when available") }
                )
            }
        }
    }
}

@Composable
private fun OledControlCard(
    config: OledConfigState,
    busy: Boolean,
    statusMessage: String?,
    onRefresh: () -> Unit,
    onUpdate: (OledConfigState) -> Unit
) {
    var line1 by androidx.compose.runtime.remember(config.line1) { mutableStateOf(config.line1) }
    var line2 by androidx.compose.runtime.remember(config.line2) { mutableStateOf(config.line2) }
    val modes = listOf(
        "all" to "All sensors",
        "big_temp" to "Big temp",
        "temp_rh" to "Temp & RH",
        "pressure" to "Pressure",
        "custom" to "Custom note",
        "off" to "Sleep (Off)"
    )

    ThemedCard {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("OLED display", style = MaterialTheme.typography.titleMedium)
                TextButton(onClick = onRefresh, enabled = !busy) {
                    Text(if (busy) "Syncing…" else "Read state")
                }
            }
            Text(
                statusMessage ?: "Choose what appears on the 128×64 OLED attached to the ESP-12e.",
                style = MaterialTheme.typography.bodySmall
            )
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                modes.forEach { (id, label) ->
                    FilterChip(
                        selected = config.mode == id,
                        enabled = !busy,
                        onClick = { onUpdate(config.copy(mode = id, autoCycle = false)) },
                        label = { Text(label) }
                    )
                }
            }
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                listOf(0, 90, 180, 270).forEach { deg ->
                    FilterChip(
                        selected = config.rotation == deg,
                        enabled = !busy,
                        onClick = { onUpdate(config.copy(rotation = deg, flip = deg == 180)) },
                        label = { Text("$deg°") }
                    )
                }
            }
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                FilterChip(
                    selected = config.autoCycle,
                    enabled = !busy,
                    onClick = { onUpdate(config.copy(autoCycle = !config.autoCycle)) },
                    label = { Text("Auto-cycle") }
                )
                FilterChip(
                    selected = config.dim,
                    enabled = !busy,
                    onClick = { onUpdate(config.copy(dim = !config.dim)) },
                    label = { Text("Dim") }
                )
                FilterChip(
                    selected = config.invert,
                    enabled = !busy,
                    onClick = { onUpdate(config.copy(invert = !config.invert)) },
                    label = { Text("Invert") }
                )
            }
            if (config.mode == "custom") {
                OutlinedTextField(
                    value = line1,
                    onValueChange = { line1 = it.take(20) },
                    label = { Text("OLED line 1 (max 20 chars)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = line2,
                    onValueChange = { line2 = it.take(20) },
                    label = { Text("OLED line 2 (max 20 chars)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                ThemedButton(
                    onClick = { onUpdate(config.copy(mode = "custom", line1 = line1, line2 = line2)) },
                    enabled = !busy
                ) {
                    Text("Send note to OLED")
                }
            }
        }
    }
}

@Composable
private fun SelectedReadingCard(sample: WeatherSample) {
    val formatter = DateTimeFormatter.ofPattern("MMM d, yyyy · HH:mm")
        .withZone(ZoneId.systemDefault())
    Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer)) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("Selected reading", style = MaterialTheme.typography.titleMedium)
            Text(formatter.format(Instant.ofEpochMilli(sample.timestamp)))
            Text(
                "T1 ${sample.t1.display(1)} °C · T2 ${sample.t2.display(1)} °C · " +
                    "T3 ${sample.t3.display(1)} °C · T(avg) ${sample.tavg.display(1)} °C"
            )
            Text(
                "RH1 ${sample.h1.display(0)} % · RH2 ${sample.h2.display(0)} % · RH(avg) ${sample.havg.display(1)} %"
            )
            Text(
                "Sea-level ${sample.pressure.display(1)} hPa" +
                    (sample.stationPressure?.let { " · Uncorrected ${it.display(1)} hPa" } ?: "") +
                    (sample.co2?.let { " · CO₂ ${it.display(0)} ppm" } ?: "")
            )
        }
    }
}

private data class ReadingSummary(
    val average: Double,
    val minimum: Double,
    val maximum: Double
)

private fun summarize(
    samples: List<WeatherSample>,
    value: (WeatherSample) -> Double?
): ReadingSummary? {
    val values = samples.mapNotNull(value)
    if (values.isEmpty()) return null
    val minimum = values.minOrNull() ?: return null
    val maximum = values.maxOrNull() ?: return null
    return ReadingSummary(
        average = values.average(),
        minimum = minimum,
        maximum = maximum
    )
}

@Composable
private fun RangeSummaryCard(samples: List<WeatherSample>, series: List<ChartSeries>) {
    ThemedCard {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("Range summary", style = MaterialTheme.typography.titleMedium)
            if (samples.isEmpty()) {
                Text("No readings in this time range.", style = MaterialTheme.typography.bodySmall)
            } else {
                series.forEach { metric ->
                    val stats = summarize(samples, metric.value)
                    if (stats != null) {
                        val decimals = if (metric.label.startsWith("RH")) 0 else 1
                        Text(
                            "${metric.label} · avg ${stats.average.display(decimals)} · " +
                                "min ${stats.minimum.display(decimals)} · max ${stats.maximum.display(decimals)}",
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                }
            }
        }
    }
}

private fun pressureTrend(
    samples: List<WeatherSample>,
    now: Long,
    samplingIntervalMinutes: Int
): String {
    val expectedInterval = TimeUnit.MINUTES.toMillis(samplingIntervalMinutes.toLong())
    val minimumSpan = maxOf(TimeUnit.HOURS.toMillis(1), expectedInterval)
    val lookback = minimumSpan * 3
    val staleAfter = maxOf(TimeUnit.MINUTES.toMillis(45), expectedInterval * 2)
    val recent = samples
        .filter {
            it.pressure != null &&
                it.timestamp >= now - lookback &&
                it.timestamp <= now
        }
        .mapNotNull { sample -> sample.pressure?.let { sample.timestamp to it } }
        .sortedBy { it.first }
    val latest = recent.lastOrNull() ?: return "Waiting for data"
    if (now - latest.first > staleAfter) return "Stale"
    val oldest = recent.firstOrNull {
        latest.first - it.first >= minimumSpan
    } ?: return "Collecting trend data"
    val elapsed = latest.first - oldest.first
    val rate = (latest.second - oldest.second) *
        TimeUnit.HOURS.toMillis(3).toDouble() / elapsed
    val direction = when {
        rate > 1.0 -> "↗ Rising"
        rate < -1.0 -> "↘ Falling"
        else -> "→ Steady"
    }
    return "$direction · ${if (rate > 0) "+" else ""}${rate.display(1)} hPa/3h"
}

private fun formatInterval(minutes: Int): String = when {
    minutes < 60 -> "$minutes min"
    minutes % 60 == 0 -> "${minutes / 60} h"
    else -> "$minutes min"
}

@Composable
private fun ChartCard(
    title: String,
    samples: List<WeatherSample>,
    series: List<ChartSeries>,
    rangeStart: Long,
    rangeEnd: Long,
    selectedTimestamp: Long?,
    onSampleSelected: (WeatherSample) -> Unit,
    humidity: Boolean = false
) {
    ThemedCard {
        Column(Modifier.padding(16.dp)) {
            Text(title, style = MaterialTheme.typography.titleMedium)
            Spacer(Modifier.height(8.dp))
            WeatherChart(
                samples,
                series,
                rangeStart,
                rangeEnd,
                selectedTimestamp,
                onSampleSelected,
                humidity
            )
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                series.forEach { item ->
                    Row {
                        Text("●", color = item.color)
                        Spacer(Modifier.width(4.dp))
                        Text(item.label, style = MaterialTheme.typography.labelMedium)
                    }
                }
            }
        }
    }
}

@Composable
private fun WeatherChart(
    samples: List<WeatherSample>,
    series: List<ChartSeries>,
    rangeStart: Long,
    rangeEnd: Long,
    selectedTimestamp: Long?,
    onSampleSelected: (WeatherSample) -> Unit,
    humidity: Boolean
) {
    val grid = MaterialTheme.colorScheme.outlineVariant
    val label = MaterialTheme.colorScheme.onSurfaceVariant
    val selectedColor = MaterialTheme.colorScheme.primary
    val density = LocalDensity.current
    Canvas(
        Modifier
            .fillMaxWidth()
            .height(210.dp)
            .pointerInput(samples, rangeStart, rangeEnd) {
                detectTapGestures { offset ->
                    val left = with(density) { 44.dp.toPx() }
                    val right = with(density) { 10.dp.toPx() }
                    val plotWidth = size.width - left - right
                    if (plotWidth > 0 && offset.x in left..(left + plotWidth)) {
                        val fraction = ((offset.x - left) / plotWidth).coerceIn(0f, 1f)
                        val target = rangeStart + ((rangeEnd - rangeStart) * fraction).toLong()
                        samples
                            .filter { sample -> series.any { it.value(sample) != null } }
                            .minByOrNull { abs(it.timestamp - target) }
                            ?.let(onSampleSelected)
                    }
                }
            }
    ) {
        val left = 44.dp.toPx()
        val right = 10.dp.toPx()
        val top = 14.dp.toPx()
        val bottom = 28.dp.toPx()
        val plotWidth = size.width - left - right
        val plotHeight = size.height - top - bottom
        if (samples.isEmpty()) {
            drawContext.canvas.nativeCanvas.drawText(
                "Waiting for readings",
                left,
                size.height / 2,
                android.graphics.Paint().apply { color = label.toArgb(); textSize = 13.sp.toPx() }
            )
            return@Canvas
        }
        val allValues = series.flatMap { line -> samples.mapNotNull(line.value) }
        if (allValues.isEmpty()) {
            drawContext.canvas.nativeCanvas.drawText(
                "No readings in range",
                left,
                size.height / 2,
                android.graphics.Paint().apply { color = label.toArgb(); textSize = 13.sp.toPx() }
            )
            return@Canvas
        }
        var low = if (humidity) 0.0 else allValues.min()
        var high = if (humidity) 100.0 else allValues.max()
        if (!humidity) {
            if (high - low < 2.0) {
                low -= 1.0
                high += 1.0
            }
            val padding = (high - low) * 0.1
            low -= padding
            high += padding
        }
        val paint = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply {
            color = label.toArgb()
            textSize = 10.sp.toPx()
            textAlign = android.graphics.Paint.Align.RIGHT
        }
        for (i in 0..2) {
            val fraction = i / 2.0
            val y = top + plotHeight * fraction.toFloat()
            drawLine(grid, androidx.compose.ui.geometry.Offset(left, y), androidx.compose.ui.geometry.Offset(size.width - right, y))
            val value = high - (high - low) * fraction
            val formattedY = if (humidity) value.toInt().toString() else "%.1f".format(value)
            drawContext.canvas.nativeCanvas.drawText(
                formattedY,
                left - 6.dp.toPx(),
                y + 4.dp.toPx(),
                paint
            )
        }
        val rangeDuration = (rangeEnd - rangeStart).coerceAtLeast(1L).toDouble()
        series.forEach { line ->
            val pts = samples.mapNotNull { sample ->
                val value = line.value(sample) ?: return@mapNotNull null
                val fraction = ((sample.timestamp - rangeStart).coerceIn(0L, rangeEnd - rangeStart).toDouble() / rangeDuration).toFloat()
                val x = left + plotWidth * fraction
                val y = top + plotHeight * (1.0 - (value - low) / (high - low)).toFloat()
                androidx.compose.ui.geometry.Offset(x, y)
            }
            if (pts.size >= 2) {
                val path = Path()
                pts.forEachIndexed { idx, pt ->
                    if (idx == 0) path.moveTo(pt.x, pt.y) else path.lineTo(pt.x, pt.y)
                }
                drawPath(path, line.color, style = Stroke(width = line.strokeWidthDp.dp.toPx()))
            } else if (pts.size == 1) {
                drawCircle(color = line.color, radius = 3.5.dp.toPx(), center = pts.first())
            }
        }
        selectedTimestamp
            ?.takeIf { it in rangeStart..rangeEnd }
            ?.let { timestamp ->
                val fraction = ((timestamp - rangeStart).toDouble() / rangeDuration).toFloat()
                val x = left + plotWidth * fraction
                drawLine(
                    selectedColor,
                    androidx.compose.ui.geometry.Offset(x, top),
                    androidx.compose.ui.geometry.Offset(x, top + plotHeight),
                    strokeWidth = 1.5.dp.toPx()
                )
            }
        val spanDays = TimeUnit.MILLISECONDS.toDays(rangeEnd - rangeStart)
        val xFmt = DateTimeFormatter.ofPattern(if (spanDays <= 1) "HH:mm" else "MMM d")
            .withZone(ZoneId.systemDefault())
        val tickCount = 4
        for (i in 0 until tickCount) {
            val frac = i / (tickCount - 1).toDouble()
            val tickTs = rangeStart + ((rangeEnd - rangeStart) * frac).toLong()
            val tickX = left + plotWidth * frac.toFloat()
            val tickText = if (i == tickCount - 1) "Now" else xFmt.format(Instant.ofEpochMilli(tickTs))
            val axisPaint = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply {
                color = label.toArgb()
                textSize = 10.sp.toPx()
                textAlign = when (i) {
                    0 -> android.graphics.Paint.Align.LEFT
                    tickCount - 1 -> android.graphics.Paint.Align.RIGHT
                    else -> android.graphics.Paint.Align.CENTER
                }
            }
            drawContext.canvas.nativeCanvas.drawText(
                tickText,
                tickX,
                size.height - 4.dp.toPx(),
                axisPaint
            )
        }
    }
}

private fun Double?.display(decimals: Int): String =
    this?.let { "%.${decimals}f".format(it) } ?: "--"

private fun formatAge(timestamp: Long): String {
    val minutes = ((System.currentTimeMillis() - timestamp).coerceAtLeast(0) / 60_000).toInt()
    return when {
        minutes < 1 -> "just now"
        minutes < 60 -> "$minutes min ago"
        else -> "${minutes / 60}h ${minutes % 60}m ago"
    }
}

private fun Color.toArgb(): Int = android.graphics.Color.argb(
    (alpha * 255).toInt(),
    (red * 255).toInt(),
    (green * 255).toInt(),
    (blue * 255).toInt()
)
