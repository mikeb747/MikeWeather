// Authentic 5x7 Adafruit_GFX (glcdfont) bitmap font renderer for 128x64 / 64x128 SSD1306 OLED emulation.
// Each glyph is 5 vertical columns (LSB = top row, bit 6 = row 6), rendered with 1px horizontal gap -> 6x8 cell.

import type { OledConfig } from '../types/weather';

const FONT_5X7: Record<number, readonly [number, number, number, number, number]> = {
  32: [0x00, 0x00, 0x00, 0x00, 0x00], // ' '
  33: [0x00, 0x00, 0x5f, 0x00, 0x00], // '!'
  34: [0x00, 0x07, 0x00, 0x07, 0x00], // '"'
  35: [0x14, 0x7f, 0x14, 0x7f, 0x14], // '#'
  36: [0x24, 0x2a, 0x7f, 0x2a, 0x12], // '$'
  37: [0x23, 0x13, 0x08, 0x64, 0x62], // '%'
  38: [0x36, 0x49, 0x56, 0x20, 0x50], // '&'
  39: [0x00, 0x08, 0x07, 0x03, 0x00], // '''
  40: [0x00, 0x1c, 0x22, 0x41, 0x00], // '('
  41: [0x00, 0x41, 0x22, 0x1c, 0x00], // ')'
  42: [0x2a, 0x1c, 0x7f, 0x1c, 0x2a], // '*'
  43: [0x08, 0x08, 0x3e, 0x08, 0x08], // '+'
  44: [0x00, 0x80, 0x70, 0x30, 0x00], // ','
  45: [0x08, 0x08, 0x08, 0x08, 0x08], // '-'
  46: [0x00, 0x00, 0x60, 0x60, 0x00], // '.'
  47: [0x20, 0x10, 0x08, 0x04, 0x02], // '/'
  48: [0x3e, 0x51, 0x49, 0x45, 0x3e], // '0'
  49: [0x00, 0x42, 0x7f, 0x40, 0x00], // '1'
  50: [0x72, 0x49, 0x49, 0x49, 0x46], // '2'
  51: [0x21, 0x41, 0x49, 0x4d, 0x33], // '3'
  52: [0x18, 0x14, 0x12, 0x7f, 0x10], // '4'
  53: [0x27, 0x45, 0x45, 0x45, 0x39], // '5'
  54: [0x3c, 0x4a, 0x49, 0x49, 0x31], // '6'
  55: [0x41, 0x21, 0x11, 0x09, 0x07], // '7'
  56: [0x36, 0x49, 0x49, 0x49, 0x36], // '8'
  57: [0x46, 0x49, 0x49, 0x29, 0x1e], // '9'
  58: [0x00, 0x00, 0x14, 0x00, 0x00], // ':'
  59: [0x00, 0x40, 0x34, 0x00, 0x00], // ';'
  60: [0x00, 0x08, 0x14, 0x22, 0x41], // '<'
  61: [0x14, 0x14, 0x14, 0x14, 0x14], // '='
  62: [0x00, 0x41, 0x22, 0x14, 0x08], // '>'
  63: [0x02, 0x01, 0x59, 0x09, 0x06], // '?'
  64: [0x3e, 0x41, 0x5d, 0x59, 0x4e], // '@'
  65: [0x7c, 0x12, 0x11, 0x12, 0x7c], // 'A'
  66: [0x7f, 0x49, 0x49, 0x49, 0x36], // 'B'
  67: [0x3e, 0x41, 0x41, 0x41, 0x22], // 'C'
  68: [0x7f, 0x41, 0x41, 0x41, 0x3e], // 'D'
  69: [0x7f, 0x49, 0x49, 0x49, 0x41], // 'E'
  70: [0x7f, 0x09, 0x09, 0x09, 0x01], // 'F'
  71: [0x3e, 0x41, 0x41, 0x51, 0x73], // 'G'
  72: [0x7f, 0x08, 0x08, 0x08, 0x7f], // 'H'
  73: [0x00, 0x41, 0x7f, 0x41, 0x00], // 'I'
  74: [0x20, 0x40, 0x41, 0x3f, 0x01], // 'J'
  75: [0x7f, 0x08, 0x14, 0x22, 0x41], // 'K'
  76: [0x7f, 0x40, 0x40, 0x40, 0x40], // 'L'
  77: [0x7f, 0x02, 0x1c, 0x02, 0x7f], // 'M'
  78: [0x7f, 0x04, 0x08, 0x10, 0x7f], // 'N'
  79: [0x3e, 0x41, 0x41, 0x41, 0x3e], // 'O'
  80: [0x7f, 0x09, 0x09, 0x09, 0x06], // 'P'
  81: [0x3e, 0x41, 0x51, 0x21, 0x5e], // 'Q'
  82: [0x7f, 0x09, 0x19, 0x29, 0x46], // 'R'
  83: [0x26, 0x49, 0x49, 0x49, 0x32], // 'S'
  84: [0x03, 0x01, 0x7f, 0x01, 0x03], // 'T'
  85: [0x3f, 0x40, 0x40, 0x40, 0x3f], // 'U'
  86: [0x1f, 0x20, 0x40, 0x20, 0x1f], // 'V'
  87: [0x3f, 0x40, 0x38, 0x40, 0x3f], // 'W'
  88: [0x63, 0x14, 0x08, 0x14, 0x63], // 'X'
  89: [0x03, 0x04, 0x78, 0x04, 0x03], // 'Y'
  90: [0x61, 0x59, 0x49, 0x4d, 0x43], // 'Z'
  91: [0x00, 0x7f, 0x41, 0x41, 0x41], // '['
  92: [0x02, 0x04, 0x08, 0x10, 0x20], // '\'
  93: [0x00, 0x41, 0x41, 0x41, 0x7f], // ']'
  94: [0x04, 0x02, 0x01, 0x02, 0x04], // '^'
  95: [0x40, 0x40, 0x40, 0x40, 0x40], // '_'
  96: [0x00, 0x03, 0x07, 0x08, 0x00], // '`'
  97: [0x20, 0x54, 0x54, 0x38, 0x40], // 'a'
  98: [0x7f, 0x28, 0x44, 0x44, 0x38], // 'b'
  99: [0x38, 0x44, 0x44, 0x44, 0x28], // 'c'
  100: [0x38, 0x44, 0x44, 0x28, 0x7f], // 'd'
  101: [0x38, 0x54, 0x54, 0x54, 0x18], // 'e'
  102: [0x00, 0x08, 0x7e, 0x09, 0x02], // 'f'
  103: [0x18, 0xa4, 0xa4, 0x9c, 0x78], // 'g'
  104: [0x7f, 0x08, 0x04, 0x04, 0x78], // 'h'
  105: [0x00, 0x44, 0x7d, 0x40, 0x00], // 'i'
  106: [0x20, 0x40, 0x40, 0x3d, 0x00], // 'j'
  107: [0x7f, 0x10, 0x28, 0x44, 0x00], // 'k'
  108: [0x00, 0x41, 0x7f, 0x40, 0x00], // 'l'
  109: [0x7c, 0x04, 0x78, 0x04, 0x78], // 'm'
  110: [0x7c, 0x08, 0x04, 0x04, 0x78], // 'n'
  111: [0x38, 0x44, 0x44, 0x44, 0x38], // 'o'
  112: [0xfc, 0x18, 0x24, 0x24, 0x18], // 'p'
  113: [0x18, 0x24, 0x24, 0x18, 0xfc], // 'q'
  114: [0x7c, 0x08, 0x04, 0x04, 0x08], // 'r'
  115: [0x48, 0x54, 0x54, 0x54, 0x24], // 's'
  116: [0x04, 0x04, 0x3f, 0x44, 0x24], // 't'
  117: [0x3c, 0x40, 0x40, 0x20, 0x7c], // 'u'
  118: [0x1c, 0x20, 0x40, 0x20, 0x1c], // 'v'
  119: [0x3c, 0x40, 0x30, 0x40, 0x3c], // 'w'
  120: [0x44, 0x28, 0x10, 0x28, 0x44], // 'x'
  121: [0x4c, 0x90, 0x90, 0x90, 0x7c], // 'y'
  122: [0x44, 0x64, 0x54, 0x4c, 0x44], // 'z'
  123: [0x00, 0x08, 0x36, 0x41, 0x00], // '{'
  124: [0x00, 0x00, 0x77, 0x00, 0x00], // '|'
  125: [0x00, 0x41, 0x36, 0x08, 0x00], // '}'
  126: [0x02, 0x01, 0x02, 0x04, 0x02], // '~'
};

export interface OledDrawParams {
  oledConfig: OledConfig;
  t1: number | null;
  t2: number | null;
  t3: number | null;
  tavg: number | null;
  h1: number | null;
  h2: number | null;
  havg: number | null;
  stationPressure: number | null;
  sealevel: number | null;
  ipAddress?: string;
}

function fmtVal(v: number | null | undefined, dec: number): string {
  return typeof v === 'number' && Number.isFinite(v) ? v.toFixed(dec) : '--';
}

/**
 * Renders the exact MikeWeather.ino SSD1306 framebuffer onto a 128x64 (landscape)
 * or 64x128 (portrait) HTML canvas using genuine Adafruit_GFX 5x7 pixel geometry.
 */
export function renderOledFramebuffer(
  canvas: HTMLCanvasElement,
  params: OledDrawParams
): void {
  const {
    oledConfig,
    t1,
    t2,
    t3,
    tavg,
    h1,
    h2,
    havg,
    stationPressure,
    sealevel,
    ipAddress = '192.168.4.1',
  } = params;

  const isPortrait = oledConfig.rotation === 90 || oledConfig.rotation === 270;
  const width = isPortrait ? 64 : 128;
  const height = isPortrait ? 128 : 64;

  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const off = oledConfig.mode === 'off';
  const inverted = oledConfig.invert;
  const bg = off ? '#05070a' : inverted ? '#d8f1ff' : '#040911';
  const fg = off ? '#334155' : inverted ? '#040911' : '#d8f1ff';

  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  let cursorX = 0;
  let cursorY = 0;
  let textSize = 1;
  let textWrap = true;

  const setCursor = (x: number, y: number) => {
    cursorX = x;
    cursorY = y;
  };
  const setTextSize = (size: number) => {
    textSize = size;
  };
  const setTextWrap = (wrap: boolean) => {
    textWrap = wrap;
  };

  const drawFastHLine = (x: number, y: number, w: number) => {
    ctx.fillStyle = fg;
    ctx.fillRect(x, y, w, 1);
  };

  const drawChar = (ch: string) => {
    const code = ch.charCodeAt(0);
    const glyph = FONT_5X7[code] ?? FONT_5X7[63]; // '?' fallback
    if (textWrap && cursorX + textSize * 6 > width) {
      cursorX = 0;
      cursorY += textSize * 8;
    }
    ctx.fillStyle = fg;
    for (let col = 0; col < 5; col += 1) {
      const bits = glyph[col];
      for (let row = 0; row < 8; row += 1) {
        if ((bits >> row) & 1) {
          ctx.fillRect(
            cursorX + col * textSize,
            cursorY + row * textSize,
            textSize,
            textSize
          );
        }
      }
    }
    cursorX += textSize * 6;
  };

  const print = (text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      if (ch === '\n') {
        cursorX = 0;
        cursorY += textSize * 8;
      } else {
        drawChar(ch);
      }
    }
  };

  if (off) {
    setTextSize(1);
    const msg = 'OLED OFF';
    setCursor(Math.floor((width - msg.length * 6) / 2), Math.floor(height / 2 - 4));
    print(msg);
    return;
  }

  // Exact 1:1 mirror of MikeWeather.ino drawDisplay()
  if (isPortrait) {
    if (oledConfig.mode === 'big_temp') {
      setTextSize(1);
      setCursor(0, 4);
      print('AVG TEMP');
      setTextSize(2);
      setCursor(0, 26);
      print(fmtVal(tavg, 1));
      setTextSize(1);
      setCursor(0, 48);
      print('deg C');
      drawFastHLine(0, 66, 64);
      setCursor(0, 76);
      print(`RH:${fmtVal(havg, 0)}%`);
      setCursor(0, 94);
      print(fmtVal(sealevel, 1));
      setCursor(0, 106);
      print('hPa');
      return;
    }

    if (oledConfig.mode === 'temp_rh') {
      setTextSize(1);
      setCursor(0, 4);
      print('TEMP');
      setTextSize(2);
      setCursor(0, 18);
      print(fmtVal(tavg, 1));
      setTextSize(1);
      setCursor(0, 40);
      print('deg C');
      drawFastHLine(0, 56, 64);
      setCursor(0, 64);
      print('HUMIDITY');
      setTextSize(2);
      setCursor(0, 78);
      print(`${fmtVal(havg, 0)}%`);
      setTextSize(1);
      setCursor(0, 104);
      print(`1:${fmtVal(h1, 0)}% 2:${fmtVal(h2, 0)}%`);
      return;
    }

    if (oledConfig.mode === 'pressure') {
      setTextSize(1);
      setCursor(0, 4);
      print('SEA-LEVEL');
      setTextSize(2);
      setCursor(0, 20);
      print(fmtVal(sealevel, 0));
      setTextSize(1);
      setCursor(0, 42);
      print(`${fmtVal(sealevel, 1)} hPa`);
      drawFastHLine(0, 58, 64);
      setCursor(0, 68);
      print('STATION');
      setCursor(0, 80);
      print(`${fmtVal(stationPressure, 1)}hPa`);
      setCursor(0, 100);
      print('BMP TEMP');
      setCursor(0, 112);
      print(`${fmtVal(t3, 1)} C`);
      return;
    }

    if (oledConfig.mode === 'custom') {
      setTextSize(1);
      setTextWrap(true);
      setCursor(0, 2);
      print((oledConfig.line1 || 'MikeWeather').slice(0, 20));
      setCursor(0, 24);
      print((oledConfig.line2 || 'ESP-12e Station').slice(0, 20));
      drawFastHLine(0, 46, 64);
      setCursor(0, 52);
      print(`T:${fmtVal(tavg, 1)}C`);
      setCursor(0, 64);
      print(`H:${fmtVal(havg, 0)}%`);
      setCursor(0, 76);
      print(`${fmtVal(sealevel, 0)}hPa`);
      drawFastHLine(0, 90, 64);
      const dot1 = ipAddress.indexOf('.');
      const dot2 = dot1 >= 0 ? ipAddress.indexOf('.', dot1 + 1) : -1;
      setCursor(0, 96);
      print('IP:');
      if (dot2 >= 0) {
        setCursor(0, 106);
        print(ipAddress.slice(0, dot2 + 1));
        setCursor(0, 116);
        print(ipAddress.slice(dot2 + 1));
      } else {
        setCursor(0, 106);
        print(ipAddress);
      }
      return;
    }

    // Portrait 'all' mode (no IP address)
    setTextSize(1);
    setCursor(0, 2);
    print(`T1:${fmtVal(t1, 1)}C`);
    setCursor(0, 16);
    print(`T2:${fmtVal(t2, 1)}C`);
    setCursor(0, 30);
    print(`T3:${fmtVal(t3, 1)}C`);
    setCursor(0, 44);
    print(`AVG:${fmtVal(tavg, 1)}C`);
    drawFastHLine(0, 58, 64);
    setCursor(0, 66);
    print(`RH1:${fmtVal(h1, 0)}%`);
    setCursor(0, 80);
    print(`RH2:${fmtVal(h2, 0)}%`);
    setCursor(0, 98);
    print(fmtVal(stationPressure, 1));
    setCursor(0, 110);
    print('hPa');
    return;
  }

  // Landscape (0° / 180°, 128x64)
  if (oledConfig.mode === 'big_temp') {
    setTextSize(1);
    setCursor(0, 0);
    print('AVG TEMPERATURE');
    setTextSize(3);
    setCursor(0, 16);
    print(`${fmtVal(tavg, 1)}C`);
    setTextSize(1);
    setCursor(0, 52);
    print(`RH:${fmtVal(havg, 0)}%  ${fmtVal(sealevel, 1)}hPa`);
    return;
  }

  if (oledConfig.mode === 'temp_rh') {
    setTextSize(2);
    setCursor(0, 4);
    print(`T ${fmtVal(tavg, 1)}C`);
    setCursor(0, 28);
    print(`H ${fmtVal(havg, 0)}%`);
    setTextSize(1);
    setCursor(0, 54);
    print(`RH1:${fmtVal(h1, 0)}% RH2:${fmtVal(h2, 0)}%`);
    return;
  }

  if (oledConfig.mode === 'pressure') {
    setTextSize(1);
    setCursor(0, 0);
    print('SEA-LEVEL PRESSURE');
    setTextSize(2);
    setCursor(0, 16);
    print(fmtVal(sealevel, 1));
    setTextSize(1);
    print(' hPa');
    setCursor(0, 40);
    print(`Station: ${fmtVal(stationPressure, 1)} hPa`);
    setCursor(0, 54);
    print(`BMP Temp: ${fmtVal(t3, 1)} C`);
    return;
  }

  if (oledConfig.mode === 'custom') {
    setTextSize(1);
    setCursor(0, 2);
    print((oledConfig.line1 || 'MikeWeather').slice(0, 21));
    setCursor(0, 16);
    print((oledConfig.line2 || 'ESP-12e Station').slice(0, 21));
    drawFastHLine(0, 30, 128);
    setCursor(0, 36);
    print(`${fmtVal(tavg, 1)}C ${fmtVal(havg, 0)}% ${fmtVal(sealevel, 0)}hPa`);
    setCursor(0, 52);
    print(`IP: ${ipAddress}`);
    return;
  }

  // Landscape 'all' mode (no IP address)
  setTextSize(1);
  setCursor(0, 2);
  print(`T1:${fmtVal(t1, 1)} T2:${fmtVal(t2, 1)}`);
  setCursor(0, 18);
  print(`T3:${fmtVal(t3, 1)} Tavg:${fmtVal(tavg, 1)}`);
  setCursor(0, 34);
  print(`RH1:${fmtVal(h1, 0)}% RH2:${fmtVal(h2, 0)}%`);
  setCursor(0, 50);
  print(`${fmtVal(stationPressure, 1)}hPa`);
}
