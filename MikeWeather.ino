#include <Wire.h>
#include <EEPROM.h>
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

// Default height above sea level in metres (can be updated via /config and saved to EEPROM)
const float DEFAULT_ALTITUDE_M = 33.0f;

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

// Station + OLED configuration (persisted in EEPROM)
// mode: 0 = all, 1 = big_temp, 2 = temp_rh, 3 = pressure, 4 = custom, 5 = off
// rotation: 0 = 0 deg, 1 = 90 deg (portrait), 2 = 180 deg, 3 = 270 deg (portrait)
struct OledConfig {
  uint16_t magic;
  uint8_t mode;
  uint8_t autoCycle;
  uint8_t invert;
  uint8_t dim;
  uint8_t rotation;
  char line1[21];
  char line2[21];
  float altitudeM;
};
const uint16_t OLED_MAGIC = 0x4D59;
OledConfig oledCfg = { OLED_MAGIC, 0, 0, 0, 0, 0, "MikeWeather", "ESP-12e Station", DEFAULT_ALTITUDE_M };
unsigned long lastCycleMs = 0;
uint8_t cycleIndex = 0;

// Wall-clock time synced from connected phone/app (Unix seconds)
uint64_t syncedEpochSec = 0;
unsigned long syncedAtMillis = 0;

uint64_t currentEpochSec() {
  if (syncedEpochSec == 0) return 0;
  return syncedEpochSec + (uint64_t)((millis() - syncedAtMillis) / 1000UL);
}

String u64ToString(uint64_t v) {
  if (v == 0) return "0";
  char buf[24];
  int pos = 0;
  while (v > 0 && pos < 23) {
    buf[pos++] = (char)('0' + (v % 10));
    v /= 10;
  }
  String out;
  for (int i = pos - 1; i >= 0; i--) out += buf[i];
  return out;
}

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
  uint64_t epochNow = currentEpochSec();
  json += "\"pressure\":" + jsonNum(pressure, 1) + ",";
  json += "\"sealevel\":" + jsonNum(sealevel, 1) + ",";
  json += "\"altitude\":" + jsonNum(oledCfg.altitudeM, 1) + ",";
  json += "\"epoch\":" + (epochNow > 0 ? u64ToString(epochNow) : String("null")) + ",";
  json += "\"oled\":" + String(displayOk ? "true" : "false") + ",";
  json += "\"oledMode\":" + String(oledCfg.mode) + ",";
  json += "\"up\":" + String(millis() / 1000);
  json += "}";

  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.send(200, "application/json", json);
}

String jsonEscape(const char* s) {
  String out;
  for (size_t i = 0; s[i] != '\0'; i++) {
    char c = s[i];
    if (c == '"' || c == '\\') { out += '\\'; out += c; }
    else if (c >= 32 && c <= 126) out += c;
  }
  return out;
}

const char* oledModeName(uint8_t m) {
  switch (m) {
    case 1: return "big_temp";
    case 2: return "temp_rh";
    case 3: return "pressure";
    case 4: return "custom";
    case 5: return "off";
    default: return "all";
  }
}

uint8_t parseOledMode(const String& s) {
  if (s == "1" || s == "big_temp") return 1;
  if (s == "2" || s == "temp_rh") return 2;
  if (s == "3" || s == "pressure") return 3;
  if (s == "4" || s == "custom") return 4;
  if (s == "5" || s == "off") return 5;
  return 0;
}

uint8_t parseOledRotation(const String& s) {
  int val = s.toInt();
  if (val == 90 || val == 1) return 1;
  if (val == 180 || val == 2) return 2;
  if (val == 270 || val == 3) return 3;
  return 0;
}

int oledRotationDegrees(uint8_t r) {
  return (r & 3) * 90;
}

void saveOledConfig() {
  oledCfg.magic = OLED_MAGIC;
  EEPROM.put(0, oledCfg);
  EEPROM.commit();
}

void loadOledConfig() {
  OledConfig stored;
  EEPROM.get(0, stored);
  if (stored.magic == OLED_MAGIC && stored.mode <= 5 && stored.rotation <= 3) {
    stored.line1[20] = '\0';
    stored.line2[20] = '\0';
    if (isnan(stored.altitudeM) || stored.altitudeM < -500.0f || stored.altitudeM > 9000.0f) {
      stored.altitudeM = DEFAULT_ALTITUDE_M;
    }
    oledCfg = stored;
  }
}

void recalculateSeaLevel() {
  if (!isnan(pressure)) {
    sealevel = pressure / pow(1.0 - (oledCfg.altitudeM / 44330.0), 5.255);
  }
}

void sendConfigJson() {
  uint64_t epochNow = currentEpochSec();
  String json = "{";
  json += "\"altitude\":" + jsonNum(oledCfg.altitudeM, 1) + ",";
  json += "\"epoch\":" + (epochNow > 0 ? u64ToString(epochNow) : String("null")) + ",";
  json += "\"timeSynced\":" + String(epochNow > 0 ? "true" : "false") + ",";
  json += "\"up\":" + String(millis() / 1000);
  json += "}";
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
  server.send(200, "application/json", json);
}

void handleConfigOptions() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
  server.send(204);
}

void handleConfigGet() {
  sendConfigJson();
}

void handleConfigSet() {
  bool altitudeChanged = false;
  if (server.hasArg("altitude")) {
    float parsedAlt = server.arg("altitude").toFloat();
    if (!isnan(parsedAlt) && parsedAlt >= -500.0f && parsedAlt <= 9000.0f) {
      oledCfg.altitudeM = parsedAlt;
      altitudeChanged = true;
    }
  }
  if (server.hasArg("epoch")) {
    uint64_t parsedEpoch = strtoull(server.arg("epoch").c_str(), nullptr, 10);
    if (parsedEpoch >= 1700000000ULL) {
      syncedEpochSec = parsedEpoch;
      syncedAtMillis = millis();
    }
  }
  if (altitudeChanged) {
    saveOledConfig();
    recalculateSeaLevel();
    drawDisplay();
  }
  sendConfigJson();
}

void applyOledHardware() {
  if (!displayOk) return;
  display.setRotation(oledCfg.rotation & 3);
  display.invertDisplay(oledCfg.invert != 0);
  display.dim(oledCfg.dim != 0);
}

void sendOledJson() {
  String json = "{";
  json += "\"attached\":" + String(displayOk ? "true" : "false") + ",";
  json += "\"mode\":\"" + String(oledModeName(oledCfg.mode)) + "\",";
  json += "\"autoCycle\":" + String(oledCfg.autoCycle ? "true" : "false") + ",";
  json += "\"invert\":" + String(oledCfg.invert ? "true" : "false") + ",";
  json += "\"dim\":" + String(oledCfg.dim ? "true" : "false") + ",";
  json += "\"rotation\":" + String(oledRotationDegrees(oledCfg.rotation)) + ",";
  json += "\"flip\":" + String(oledCfg.rotation == 2 ? "true" : "false") + ",";
  json += "\"line1\":\"" + jsonEscape(oledCfg.line1) + "\",";
  json += "\"line2\":\"" + jsonEscape(oledCfg.line2) + "\"";
  json += "}";
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
  server.send(200, "application/json", json);
}

void handleOledOptions() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
  server.send(204);
}

void handleOledGet() {
  sendOledJson();
}

void handleOledSet() {
  if (server.hasArg("mode")) oledCfg.mode = parseOledMode(server.arg("mode"));
  if (server.hasArg("autoCycle")) oledCfg.autoCycle = (server.arg("autoCycle") == "1" || server.arg("autoCycle") == "true") ? 1 : 0;
  if (server.hasArg("invert")) oledCfg.invert = (server.arg("invert") == "1" || server.arg("invert") == "true") ? 1 : 0;
  if (server.hasArg("dim")) oledCfg.dim = (server.arg("dim") == "1" || server.arg("dim") == "true") ? 1 : 0;
  if (server.hasArg("rotation")) {
    oledCfg.rotation = parseOledRotation(server.arg("rotation"));
  } else if (server.hasArg("flip")) {
    oledCfg.rotation = (server.arg("flip") == "1" || server.arg("flip") == "true") ? 2 : 0;
  }
  if (server.hasArg("line1")) {
    strncpy(oledCfg.line1, server.arg("line1").c_str(), 20);
    oledCfg.line1[20] = '\0';
  }
  if (server.hasArg("line2")) {
    strncpy(oledCfg.line2, server.arg("line2").c_str(), 20);
    oledCfg.line2[20] = '\0';
  }
  saveOledConfig();
  applyOledHardware();
  drawDisplay();
  sendOledJson();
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
    recalculateSeaLevel();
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
  display.setTextColor(SSD1306_WHITE);

  uint8_t activeMode = oledCfg.mode;
  if (oledCfg.autoCycle && oledCfg.mode != 5) {
    activeMode = cycleIndex % 4;  // cycle across all, big_temp, temp_rh, pressure
  }

  if (activeMode == 5) {
    // Screen off (burn-in prevention)
    display.display();
    return;
  }

  bool portrait = (oledCfg.rotation == 1 || oledCfg.rotation == 3);

  if (portrait) {
    // Portrait orientation (64 px wide x 128 px tall)
    if (activeMode == 1) {
      display.setTextSize(1);
      display.setCursor(0, 4);
      display.print("AVG TEMP");
      display.setTextSize(2);
      display.setCursor(0, 26);
      printVal(tAvg, 1);
      display.setTextSize(1);
      display.setCursor(0, 48);
      display.print("deg C");
      display.drawFastHLine(0, 66, 64, SSD1306_WHITE);
      display.setCursor(0, 76);
      display.print("RH:");
      printVal(hAvg, 0);
      display.print("%");
      display.setCursor(0, 94);
      printVal(sealevel, 1);
      display.setCursor(0, 106);
      display.print("hPa");
    } else if (activeMode == 2) {
      display.setTextSize(1);
      display.setCursor(0, 4);
      display.print("TEMP");
      display.setTextSize(2);
      display.setCursor(0, 18);
      printVal(tAvg, 1);
      display.setTextSize(1);
      display.setCursor(0, 40);
      display.print("deg C");
      display.drawFastHLine(0, 56, 64, SSD1306_WHITE);
      display.setCursor(0, 64);
      display.print("HUMIDITY");
      display.setTextSize(2);
      display.setCursor(0, 78);
      printVal(hAvg, 0);
      display.print("%");
      display.setTextSize(1);
      display.setCursor(0, 104);
      display.print("1:");
      printVal(h1, 0);
      display.print("% 2:");
      printVal(h2, 0);
      display.print("%");
    } else if (activeMode == 3) {
      display.setTextSize(1);
      display.setCursor(0, 4);
      display.print("SEA-LEVEL");
      display.setTextSize(2);
      display.setCursor(0, 20);
      printVal(sealevel, 0);
      display.setTextSize(1);
      display.setCursor(0, 42);
      printVal(sealevel, 1);
      display.print(" hPa");
      display.drawFastHLine(0, 58, 64, SSD1306_WHITE);
      display.setCursor(0, 68);
      display.print("STATION");
      display.setCursor(0, 80);
      printVal(pressure, 1);
      display.print("hPa");
      display.setCursor(0, 100);
      display.print("BMP TEMP");
      display.setCursor(0, 112);
      printVal(t3, 1);
      display.print(" C");
    } else if (activeMode == 4) {
      display.setTextSize(1);
      display.setTextWrap(true);
      display.setCursor(0, 2);
      display.print(oledCfg.line1);
      display.setCursor(0, 24);
      display.print(oledCfg.line2);
      display.drawFastHLine(0, 46, 64, SSD1306_WHITE);
      display.setCursor(0, 52);
      display.print("T:");
      printVal(tAvg, 1);
      display.print("C");
      display.setCursor(0, 64);
      display.print("H:");
      printVal(hAvg, 0);
      display.print("%");
      display.setCursor(0, 76);
      printVal(sealevel, 0);
      display.print("hPa");
      display.drawFastHLine(0, 90, 64, SSD1306_WHITE);
      String ipStr = WiFi.softAPIP().toString();
      int dot1 = ipStr.indexOf('.');
      int dot2 = (dot1 >= 0) ? ipStr.indexOf('.', dot1 + 1) : -1;
      display.setCursor(0, 96);
      display.print("IP:");
      if (dot2 >= 0) {
        display.setCursor(0, 106);
        display.print(ipStr.substring(0, dot2 + 1));
        display.setCursor(0, 116);
        display.print(ipStr.substring(dot2 + 1));
      } else {
        display.setCursor(0, 106);
        display.print(ipStr);
      }
    } else {
      display.setTextSize(1);
      display.setCursor(0, 2);
      display.print("T1:");
      printVal(t1, 1);
      display.print("C");
      display.setCursor(0, 16);
      display.print("T2:");
      printVal(t2, 1);
      display.print("C");
      display.setCursor(0, 30);
      display.print("T3:");
      printVal(t3, 1);
      display.print("C");
      display.setCursor(0, 44);
      display.print("AVG:");
      printVal(tAvg, 1);
      display.print("C");
      display.drawFastHLine(0, 58, 64, SSD1306_WHITE);
      display.setCursor(0, 66);
      display.print("RH1:");
      printVal(h1, 0);
      display.print("%");
      display.setCursor(0, 80);
      display.print("RH2:");
      printVal(h2, 0);
      display.print("%");
      display.setCursor(0, 98);
      printVal(pressure, 1);
      display.setCursor(0, 110);
      display.print("hPa");
    }

    display.display();
    return;
  }

  if (activeMode == 1) {
    // Big Average Temp
    display.setTextSize(1);
    display.setCursor(0, 0);
    display.print("AVG TEMPERATURE");
    display.setTextSize(3);
    display.setCursor(0, 16);
    printVal(tAvg, 1);
    display.print("C");
    display.setTextSize(1);
    display.setCursor(0, 52);
    display.print("RH:");
    printVal(hAvg, 0);
    display.print("%  ");
    printVal(sealevel, 1);
    display.print("hPa");
  } else if (activeMode == 2) {
    // Temp & Humidity focus
    display.setTextSize(2);
    display.setCursor(0, 4);
    display.print("T ");
    printVal(tAvg, 1);
    display.print("C");
    display.setCursor(0, 28);
    display.print("H ");
    printVal(hAvg, 0);
    display.print("%");
    display.setTextSize(1);
    display.setCursor(0, 54);
    display.print("RH1:");
    printVal(h1, 0);
    display.print("% RH2:");
    printVal(h2, 0);
    display.print("%");
  } else if (activeMode == 3) {
    // Barometer focus
    display.setTextSize(1);
    display.setCursor(0, 0);
    display.print("SEA-LEVEL PRESSURE");
    display.setTextSize(2);
    display.setCursor(0, 16);
    printVal(sealevel, 1);
    display.setTextSize(1);
    display.print(" hPa");
    display.setCursor(0, 40);
    display.print("Station: ");
    printVal(pressure, 1);
    display.print(" hPa");
    display.setCursor(0, 54);
    display.print("BMP Temp: ");
    printVal(t3, 1);
    display.print(" C");
  } else if (activeMode == 4) {
    // Custom 2-line message + live readings + AP IP address
    display.setTextSize(1);
    display.setCursor(0, 2);
    display.print(oledCfg.line1);
    display.setCursor(0, 16);
    display.print(oledCfg.line2);
    display.drawFastHLine(0, 30, SCREEN_WIDTH, SSD1306_WHITE);
    display.setCursor(0, 36);
    printVal(tAvg, 1);
    display.print("C ");
    printVal(hAvg, 0);
    display.print("% ");
    printVal(sealevel, 0);
    display.print("hPa");
    display.setCursor(0, 52);
    display.print("IP: ");
    display.print(WiFi.softAPIP());
  } else {
    // Mode 0: All Sensors (classic layout, no IP address)
    display.setTextSize(1);
    display.setCursor(0, 2);
    display.print("T1:");
    printVal(t1, 1);
    display.print(" T2:");
    printVal(t2, 1);

    display.setCursor(0, 18);
    display.print("T3:");
    printVal(t3, 1);
    display.print(" Tavg:");
    printVal(tAvg, 1);

    display.setCursor(0, 34);
    display.print("RH1:");
    printVal(h1, 0);
    display.print("% RH2:");
    printVal(h2, 0);
    display.print("%");

    display.setCursor(0, 50);
    printVal(pressure, 1);
    display.print("hPa");
  }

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
  EEPROM.begin(sizeof(OledConfig) + 8);
  loadOledConfig();
  Wire.begin();  // default ESP8266 pins: SDA = D2, SCL = D1

  dht1.begin();
  dht2.begin();

  bmpOk = bmp.begin();
  if (!bmpOk) Serial.println("BMP180 not found - will keep retrying");

  displayOk = display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR);
  if (displayOk) {
    applyOledHardware();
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
  server.on("/config", HTTP_GET, handleConfigGet);
  server.on("/config", HTTP_POST, handleConfigSet);
  server.on("/config", HTTP_OPTIONS, handleConfigOptions);
  server.on("/oled", HTTP_GET, handleOledGet);
  server.on("/oled", HTTP_POST, handleOledSet);
  server.on("/oled", HTTP_OPTIONS, handleOledOptions);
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

  if (oledCfg.autoCycle && oledCfg.mode != 5 && now - lastCycleMs >= 5000UL) {
    lastCycleMs = now;
    cycleIndex = (cycleIndex + 1) % 4;
    drawDisplay();
  }

  if (now - lastHist >= HIST_INTERVAL) {
    lastHist = now;
    recordHistory();
  }
}
