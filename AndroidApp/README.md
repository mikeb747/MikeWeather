# DataLogger Android app

Open this folder in Android Studio and run the `app` configuration. The app
targets Android 10 and newer.

## Use

1. Enter the `MikeWeather` Wi-Fi password in the app.
2. Tap **Connect** and approve Android's Wi-Fi connection prompt to fetch live
   readings. Use **Refresh now** whenever you want another sample.
3. Tap **Enable auto-connect** to register the network with Android's Wi-Fi
   suggestion API. Android may ask you to approve the suggestion.

The app connects to `http://192.168.4.1/history` (using `?after=<seq>` when supported, or timestamp watermarking otherwise) and `http://192.168.4.1/data` so each time you reconnect to `MikeWeather` Wi-Fi it automatically downloads all missed history readings since your previous connection, deduplicates them, and appends the live snapshot.
Samples are stored on-device for 60 days. Readings less than 30 days old are
kept in full; older readings are reduced to the latest sample in each 4-hour
window. The temperature chart plots T1, T2, T3 and T(avg); the humidity chart
plots RH1, RH2, and RH(avg); and the pressure chart plots sea-level pressure in hPa. All charts can
show 24 hours, 7 days, 30 days, or 60 days. Tap a chart to inspect the nearest
reading. Period summaries report average, minimum, and maximum values. The app
also shows sensor freshness and a pressure trend.

## Background and Wi-Fi behavior

WorkManager schedules a fetch every 15 minutes by default. You can choose 15
minutes, 30 minutes, 1 hour, or 4 hours. Android's battery and scheduling
limits can delay runs, and its minimum periodic interval is 15 minutes. It can
fetch only while the ESP endpoint is reachable.
The Wi-Fi suggestion asks Android to auto-join MikeWeather; Android owns
network selection and decides when to switch back to another saved network.
Current Android versions do not let an app silently force Wi-Fi changes on a
repeating background schedule, so automatic switching and exact fetch times
cannot be guaranteed. Use the in-app **Connect** action for an immediate,
user-approved connection.

The password is entered in the app and passed to Android's Wi-Fi APIs; it is
not stored in the app's sample history or source code.
