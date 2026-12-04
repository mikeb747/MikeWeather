#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <Adafruit_BMP085.h>
#include <DHT.h>
#include <ESP8266WiFi.h>
#include <ESP8266WebServer.h>
#include "index_html.h"   // the web page (second tab in the Arduino IDE)

// ---------------- Configuration ----------------
#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
#define OLED_ADDR 0x3C
#define BMP_ADDR 0x77

// WiFi Access Point (password must be 8+ characters)
const char* ssid = "MikeWeather";
const char* password = "weather123";

// DHT11 sensors.
// D5/D6 avoid the boot-strapping pins (D3 = GPIO0, D4 = GPIO2).
// If you don't want to rewire, change these back to D4 and D3.
#define DHTTYPE DHT11
#define DHTPIN1 D5
#define DHTPIN2 D6

// Your height above sea level in metres (used for sea-level pressure)
const float ALTITUDE_M = 33;

const unsigned long UPDATE_INTERVAL = 2000;   // ms between sensor reads
const int MAX_FAILS = 3;                      // failed reads before a sensor is shown as missing

// History kept in RAM for the charts (lost on power-off)
const int HIST_SIZE = 288;                    // 288 x 5 min = 24 h
const unsigned long HIST_INTERVAL = 300000UL; // 5 min in ms

// ---------------- Objects ----------------
ESP8266WebServer server(80);
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);
Adafruit_BMP085 bmp;
DHT dht1(DHTPIN1, DHTTYPE);
DHT dht2(DHTPIN2, DHTTYPE);

// ---------------- State ----------------
// NAN means "no valid reading"
float t1 = NAN, t2 = NAN, t3 = NAN;
float tAvg = NAN;       // average of all valid temperatures
int tCount = 0;         // how many temperatures went into tAvg
float h1 = NAN, h2 = NAN;
float hAvg = NAN;       // average of all valid humidity readings
float pressure = NAN;   // station pressure, hPa
float sealevel = NAN;   // sea-level pressure, hPa

int fail1 = 0, fail2 = 0, failBmp = 0;
bool bmpOk = false;
bool displayOk = false;
unsigned long lastUpdate = 0;

// History ring buffer (values x10, NO_DATA = gap)
const int16_t NO_DATA = INT16_MIN;
int16_t histT[HIST_SIZE];   // average temperature, degC x10
int16_t histP[HIST_SIZE];   // sea-level pressure, hPa x10
int16_t histH[HIST_SIZE];   // average relative humidity, % x10
int histHead = 0;           // next slot to write
int histCount = 0;          // slots in use
uint32_t histSeq = 0;       // monotonic count of history samples recorded since boot
unsigned long lastHist = 0;

// ---------------- Helpers ----------------
String jsonNum(float v, int decimals) {
  return isnan(v) ? "null" : String(v, decimals);
}

String histNum(int16_t v) {
  return v == NO_DATA ? "null" : String(v / 10.0f, 1);
}

void printVal(float v, int decimals) {
  if (isnan(v)) display.print("--");
  else display.print(v, decimals);
}

// ---------------- Web handlers ----------------
void handleRoot() {
  server.send_P(200, "text/html; charset=utf-8", INDEX_HTML);
}

void handleData() {
  String json = "{";
  json += "\"t1\":" + jsonNum(t1, 1) + ",";
  json += "\"t2\":" + jsonNum(t2, 1) + ",";
  json += "\"t3\":" + jsonNum(t3, 1) + ",";
  json += "\"tavg\":" + jsonNum(tAvg, 1) + ",";
  json += "\"tn\":" + String(tCount) + ",";
  json += "\"h1\":" + jsonNum(h1, 0) + ",";
  json += "\"h2\":" + jsonNum(h2, 0) + ",";
  json += "\"pressure\":" + jsonNum(pressure, 1) + ",";
  json += "\"sealevel\":" + jsonNum(sealevel, 1) + ",";
  json += "\"up\":" + String(millis() / 1000);
  json += "}";

  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.send(200, "application/json", json);
}

// Oldest sample first. "since" = seconds since the newest sample was taken.
// Optional query param ?after=<seq> returns only samples recorded after <seq>.
void handleHistory() {
  uint32_t afterSeq = 0;
  if (server.hasArg("after")) {
    afterSeq = strtoul(server.arg("after").c_str(), nullptr, 10);
  }

  uint32_t oldestSeq = (histSeq >= (uint32_t)histCount) ? (histSeq - (uint32_t)histCount + 1) : 1;
  int startOffset = 0;
  if (afterSeq > 0 && afterSeq <= histSeq) {
    if (afterSeq >= histSeq) {
      startOffset = histCount;
    } else if (afterSeq >= oldestSeq) {
      startOffset = (int)(afterSeq - oldestSeq + 1);
    }
  }
  int sendCount = histCount - startOffset;

  String json;
  json.reserve(sendCount * 21 + 220);
  json = "{\"size\":" + String(HIST_SIZE);
  json += ",\"interval\":" + String(HIST_INTERVAL / 1000);
  json += ",\"since\":" + String((millis() - lastHist) / 1000);
  json += ",\"seq\":" + String(histSeq);
  json += ",\"oldestSeq\":" + String(histCount > 0 ? oldestSeq : 0);
  json += ",\"up\":" + String(millis() / 1000);

  int oldest = (histHead - histCount + HIST_SIZE) % HIST_SIZE;

  json += ",\"t\":[";
  for (int i = startOffset; i < histCount; i++) {
    if (i > startOffset) json += ",";
    json += histNum(histT[(oldest + i) % HIST_SIZE]);
  }
  json += "],\"p\":[";
  for (int i = startOffset; i < histCount; i++) {
    if (i > startOffset) json += ",";
    json += histNum(histP[(oldest + i) % HIST_SIZE]);
  }
  json += "],\"h\":[";
  for (int i = startOffset; i < histCount; i++) {
    if (i > startOffset) json += ",";
    json += histNum(histH[(oldest + i) % HIST_SIZE]);
  }
  json += "]}";

  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.send(200, "application/json", json);
}

// ---------------- Sensor reading ----------------
// Keeps the last good value through brief glitches, but after MAX_FAILS
// consecutive failures the values are cleared so stale data isn't shown.
void readDHT(DHT &dht, float &t, float &h, int &fails) {
  float newT = dht.readTemperature();
  float newH = dht.readHumidity();

  if (isnan(newT) || isnan(newH)) {
    if (++fails >= MAX_FAILS) {
      fails = MAX_FAILS;  // stop the counter growing forever
      t = NAN;
      h = NAN;
    }
  } else {
    fails = 0;
    t = newT;
    h = newH;
  }
}

void readBMP() {
  // Is anything answering at the BMP180's I2C address?
  Wire.beginTransmission(BMP_ADDR);
  bool present = (Wire.endTransmission() == 0);

  if (!present) {
    bmpOk = false;  // force re-init when it comes back
  } else if (!bmpOk) {
    bmpOk = bmp.begin();  // plugged in again (or failed at boot)
  }

  bool good = false;
  float newT = NAN, newP = NAN;

  if (present && bmpOk) {
    newT = bmp.readTemperature();
    newP = bmp.readPressure() / 100.0;
    // Sanity check: a dead/disconnected sensor tends to return zeros or garbage
    good = (newT > -40 && newT < 85 && newP > 300 && newP < 1100);
  }

  if (good) {
    failBmp = 0;
    t3 = newT;
    pressure = newP;
    sealevel = newP / pow(1.0 - (ALTITUDE_M / 44330.0), 5.255);
  } else if (++failBmp >= MAX_FAILS) {
    failBmp = MAX_FAILS;
    t3 = NAN;
    pressure = NAN;
    sealevel = NAN;
  }
}

// Average of every temperature that currently has a valid reading
void computeAverage() {
  float sum = 0;
  tCount = 0;
  if (!isnan(t1)) { sum += t1; tCount++; }
  if (!isnan(t2)) { sum += t2; tCount++; }
  if (!isnan(t3)) { sum += t3; tCount++; }
  tAvg = tCount ? sum / tCount : NAN;

  float hSum = 0;
  int hCount = 0;
  if (!isnan(h1)) { hSum += h1; hCount++; }
  if (!isnan(h2)) { hSum += h2; hCount++; }
  hAvg = hCount ? hSum / hCount : NAN;
}

void recordHistory() {
  histT[histHead] = isnan(tAvg)     ? NO_DATA : (int16_t)lroundf(tAvg * 10);
  histP[histHead] = isnan(sealevel) ? NO_DATA : (int16_t)lroundf(sealevel * 10);
  histH[histHead] = isnan(hAvg)     ? NO_DATA : (int16_t)lroundf(hAvg * 10);
  histHead = (histHead + 1) % HIST_SIZE;
  if (histCount < HIST_SIZE) histCount++;
  histSeq++;
}

// ---------------- Display ----------------
void drawDisplay() {
  if (!displayOk) return;

  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);

  display.setCursor(0, 0);
  display.print("T1:");
  printVal(t1, 1);
  display.print(" T2:");
  printVal(t2, 1);

  display.setCursor(0, 14);
  display.print("T3:");
  printVal(t3, 1);
  display.print(" Tavg:");
  printVal(tAvg, 1);

  display.setCursor(0, 28);
  display.print("RH1:");
  printVal(h1, 0);
  display.print("% RH2:");
  printVal(h2, 0);
  display.print("%");

  display.setCursor(0, 42);
  printVal(pressure, 1);
  display.print("hPa");

  display.setCursor(0, 56);
  display.print(WiFi.softAPIP());

  display.display();
}

void updateSensors() {
  readDHT(dht1, t1, h1, fail1);
  readDHT(dht2, t2, h2, fail2);
  readBMP();
  computeAverage();
  drawDisplay();
}

// ---------------- Setup / loop ----------------
void setup() {
  Serial.begin(115200);
  Wire.begin();  // default ESP8266 pins: SDA = D2, SCL = D1

  dht1.begin();
  dht2.begin();

  bmpOk = bmp.begin();
  if (!bmpOk) Serial.println("BMP180 not found - will keep retrying");

  displayOk = display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR);
  if (displayOk) {
    display.clearDisplay();
    display.display();
  } else {
    Serial.println("OLED not found - continuing without display");
  }

  // Start WiFi Access Point
  WiFi.mode(WIFI_AP);
  WiFi.softAP(ssid, password);

  Serial.println();
  Serial.println("Access Point Started");
  Serial.print("IP Address: ");
  Serial.println(WiFi.softAPIP());

  server.on("/", handleRoot);
  server.on("/data", handleData);
  server.on("/history", handleHistory);
  server.begin();
  Serial.println("Web Server Started");

  // Make the first reading (and first history point) happen straight away
  lastUpdate = millis() - UPDATE_INTERVAL;
  lastHist = millis() - HIST_INTERVAL;
}

void loop() {
  server.handleClient();  // runs constantly, so requests are answered quickly

  unsigned long now = millis();

  if (now - lastUpdate >= UPDATE_INTERVAL) {
    lastUpdate = now;
    updateSensors();
  }

  if (now - lastHist >= HIST_INTERVAL) {
    lastHist = now;
    recordHistory();
  }
}
