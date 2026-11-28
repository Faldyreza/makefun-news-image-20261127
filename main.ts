// THE WORLD — FRIDAY, 27 NOVEMBER 2026
// make.fun news-image-20261127: one image summing up the world's news of
// Friday 27 November 2026. Node 22 stdlib only, no network at run time.
// Writes /output/entry.png (1024x1024, <=1 MiB) and /output/dossier.json.
// Deterministic: two runs produce byte-identical files.
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

type RGB = [number, number, number];
const PAPER: RGB = [246, 241, 229];
const INK: RGB = [24, 24, 24];
const RED: RGB = [163, 22, 33];
const NAVY: RGB = [29, 53, 87];
const BLUE: RGB = [37, 64, 143];
const GOLD: RGB = [242, 194, 0];
const SKY: RGB = [198, 222, 235];
const SEA1: RGB = [42, 123, 168];
const SEA2: RGB = [20, 72, 107];
const SEA3: RGB = [13, 54, 84];
const GREY: RGB = [107, 107, 107];
const WHITE: RGB = [250, 250, 248];
const SHIP: RGB = [58, 64, 70];
const SHIP2: RGB = [84, 90, 96];
const SMOKE: RGB = [120, 120, 116];
const GREEN: RGB = [34, 112, 74];
const YELLOW: RGB = [245, 196, 0];

// ---------------------------------------------------------------- framebuffer
const buf = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  buf[i * 3] = PAPER[0];
  buf[i * 3 + 1] = PAPER[1];
  buf[i * 3 + 2] = PAPER[2];
}
function px(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0];
  buf[i + 1] = c[1];
  buf[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w));
  const y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) px(xx, yy, c);
  }
}
function disc(cx: number, cy: number, r: number, c: RGB): void {
  const r2 = r * r;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) px(x, y, c);
    }
  }
}
function ring(cx: number, cy: number, r: number, t: number, c: RGB): void {
  const r2 = r * r;
  const r2i = (r - t) * (r - t);
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d = dx * dx + dy * dy;
      if (d <= r2 && d >= r2i) px(x, y, c);
    }
  }
}
function line(x0: number, y0: number, x1: number, y1: number, c: RGB, t = 1): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
  const half = Math.floor(t / 2);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + (dx * i) / steps);
    const y = Math.round(y0 + (dy * i) / steps);
    for (let a = -half; a <= half; a++) {
      for (let b = -half; b <= half; b++) px(x + a, y + b, c);
    }
  }
}
// Scanline fill of a polygon given as [x, y] points.
function poly(points: Array<[number, number]>, c: RGB): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  for (let y = Math.ceil(minY); y <= Math.floor(maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        const t = (y - a[1]) / (b[1] - a[1]);
        xs.push(a[0] + t * (b[0] - a[0]));
      }
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.ceil(xs[k]); x <= Math.floor(xs[k + 1]); x++) px(x, y, c);
    }
  }
}

// ---------------------------------------------------------------- 5x7 font
// Each glyph: 7 rows of 5 bits. Authored fresh for this entry.
const G: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  a: ["00000", "00000", "01110", "00001", "01111", "10001", "01111"],
  b: ["10000", "10000", "11110", "10001", "10001", "10001", "11110"],
  c: ["00000", "00000", "01110", "10001", "10000", "10001", "01110"],
  d: ["00001", "00001", "01111", "10001", "10001", "10001", "01111"],
  e: ["00000", "00000", "01110", "10001", "11111", "10000", "01110"],
  f: ["00110", "01001", "01000", "11110", "01000", "01000", "01000"],
  g: ["00000", "01111", "10001", "10001", "01111", "00001", "01110"],
  h: ["10000", "10000", "11110", "10001", "10001", "10001", "10001"],
  i: ["00100", "00000", "01100", "00100", "00100", "00100", "01110"],
  j: ["00010", "00000", "00110", "00010", "00010", "10010", "01100"],
  k: ["10000", "10000", "10010", "10100", "11000", "10100", "10010"],
  l: ["01100", "00100", "00100", "00100", "00100", "00100", "01110"],
  m: ["00000", "00000", "11010", "10101", "10101", "10101", "10101"],
  n: ["00000", "00000", "11110", "10001", "10001", "10001", "10001"],
  o: ["00000", "00000", "01110", "10001", "10001", "10001", "01110"],
  p: ["00000", "00000", "11110", "10001", "11110", "10000", "10000"],
  q: ["00000", "00000", "01111", "10001", "01111", "00001", "00001"],
  r: ["00000", "00000", "10110", "11001", "10000", "10000", "10000"],
  s: ["00000", "00000", "01111", "10000", "01110", "00001", "11110"],
  t: ["01000", "01000", "11110", "01000", "01000", "01001", "00110"],
  u: ["00000", "00000", "10001", "10001", "10001", "10011", "01101"],
  v: ["00000", "00000", "10001", "10001", "10001", "01010", "00100"],
  w: ["00000", "00000", "10001", "10101", "10101", "10101", "01010"],
  x: ["00000", "00000", "10001", "01010", "00100", "01010", "10001"],
  y: ["00000", "00000", "10001", "10001", "01111", "00001", "01110"],
  z: ["00000", "00000", "11111", "00010", "00100", "01000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00010", "00100", "00000", "00100"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "\u2013": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "\u2014": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "\u20ac": ["00111", "01000", "10000", "11110", "10000", "01000", "00111"],
  "\u00b7": ["00000", "00000", "01100", "01100", "00000", "00000", "00000"],
  "\u2019": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
};
function glyph(ch: string): string[] {
  return G[ch] ?? G["?"];
}
function textWidth(s: string, scale: number): number {
  if (s.length === 0) return 0;
  return s.length * 6 * scale - scale;
}
function drawText(s: string, x: number, y: number, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of s) {
    const g = glyph(ch);
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 5; col++) {
        if (g[r][col] === "1") {
          rect(cx + col * scale, y + r * scale, scale, scale, c);
        }
      }
    }
    cx += 6 * scale;
  }
}
function drawTextRight(s: string, xRight: number, y: number, scale: number, c: RGB): void {
  drawText(s, xRight - textWidth(s, scale), y, scale, c);
}
function drawTextCenter(s: string, xCenter: number, y: number, scale: number, c: RGB): void {
  drawText(s, Math.round(xCenter - textWidth(s, scale) / 2), y, scale, c);
}
function wrap(text: string, maxW: number, scale: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (textWidth(t, scale) <= maxW) {
      cur = t;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------- PNG encoder
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(buf.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- illustration helpers
// A cargo ship silhouette, bow pointing right, hull from (x, y) to (x + len, y).
function drawShip(x: number, y: number, len: number, c: RGB, c2: RGB): void {
  const h = Math.round(len * 0.16);
  poly(
    [
      [x, y],
      [x + len * 0.82, y],
      [x + len, y + h * 0.45],
      [x + len * 0.94, y + h],
      [x + len * 0.06, y + h],
      [x, y + h * 0.45],
    ],
    c,
  );
  rect(x + len * 0.18, y - h * 1.5, len * 0.3, h * 1.5, c2);
  rect(x + len * 0.52, y - h * 1.1, len * 0.12, h * 1.1, c2);
  rect(x + len * 0.68, y - h * 1.9, len * 0.05, h * 1.9, c2);
  line(x + len * 0.68, y - h * 1.9, x + len * 0.68, y - h * 2.6, c2, 3);
  // containers
  rect(x + len * 0.2, y - h * 0.55, len * 0.1, h * 0.55, RED);
  rect(x + len * 0.32, y - h * 0.55, len * 0.1, h * 0.55, GOLD);
  rect(x + len * 0.44, y - h * 0.55, len * 0.08, h * 0.55, SEA1);
}
// A corvette going down, bow up, stern under water.
function drawSinkingCorvette(x: number, y: number, len: number): void {
  poly(
    [
      [x, y - 10],
      [x + len * 0.55, y + 22],
      [x + len * 0.72, y + 40],
      [x + len * 0.6, y + 48],
      [x + len * 0.1, y + 14],
    ],
    SHIP2,
  );
  line(x + len * 0.18, y - 10, x + len * 0.08, y - 40, SHIP2, 4);
  disc(x + len * 0.42, y + 26, 5, WHITE);
  // smoke, pale so it reads against the dark sea
  disc(x + len * 0.3, y - 22, 10, [200, 200, 196]);
  disc(x + len * 0.36, y - 34, 13, [200, 200, 196]);
  disc(x + len * 0.3, y - 48, 10, [200, 200, 196]);
}
// A small fast drone boat.
function drawDroneBoat(x: number, y: number, s: number): void {
  poly(
    [
      [x, y],
      [x + 34 * s, y],
      [x + 40 * s, y + 8 * s],
      [x + 4 * s, y + 8 * s],
    ],
    INK,
  );
  line(x + 20 * s, y, x + 20 * s, y - 12 * s, INK, 2);
  disc(x + 20 * s, y - 13 * s, 2, RED);
}

// ---------------------------------------------------------------- the page
const MX = 36; // margin
const CW = W - 2 * MX; // 952 content width

function drawLeadIllustration(x: number, y: number, w: number, h: number): void {
  // frame
  rect(x, y, w, h, NAVY);
  // sky
  rect(x + 3, y + 3, w - 6, 62, SKY);
  disc(x + w - 110, y + 34, 22, GOLD);
  rect(x + 60, y + 18, 90, 10, WHITE);
  rect(x + 200, y + 30, 70, 9, WHITE);
  rect(x + 420, y + 14, 110, 10, WHITE);
  // sea bands
  rect(x + 3, y + 65, w - 6, 46, SEA1);
  rect(x + 3, y + 111, w - 6, 44, SEA2);
  rect(x + 3, y + 155, w - 6, h - 158, SEA3);
  // wave dashes (skip the first two of the top row so BENGHAZI stays clear)
  for (let i = 0; i < 14; i++) {
    const wx = x + 20 + i * 66;
    if (i >= 2) rect(wx, y + 78, 34, 4, WHITE);
    rect(wx + 30, y + 126, 26, 4, [150, 200, 220]);
    rect(wx + 8, y + 172, 30, 4, [110, 170, 205]);
  }
  // Benghazi port silhouette, left
  rect(x + 3, y + 30, 120, 38, [38, 44, 50]);
  rect(x + 18, y + 8, 14, 26, [38, 44, 50]);
  rect(x + 48, y + 16, 10, 18, [38, 44, 50]);
  rect(x + 84, y + 4, 12, 30, [38, 44, 50]);
  rect(x + 128, y + 10, 5, 52, [38, 44, 50]);
  rect(x + 128, y + 10, 62, 5, [38, 44, 50]);
  drawText("BENGHAZI", x + 12, y + 72, 2, WHITE);
  // sinking corvette off the port
  drawSinkingCorvette(x + 150, y + 118, 110);
  drawText("CORVETTE SUNK 22 NOV", x + 150, y + 186, 2, WHITE);
  // drone boat racing in
  drawDroneBoat(x + 300, y + 138, 1);
  drawText("SEA DRONE", x + 292, y + 152, 2, WHITE);
  // the turning convoy, centre-right: two ships heading away, red U-turn arrow
  drawShip(x + 470, y + 88, 210, SHIP, SHIP2);
  drawShip(x + 620, y + 132, 170, SHIP2, SHIP);
  // U-turn arrow above the ships
  ring(x + 640, y + 52, 30, 7, RED);
  poly(
    [
      [x + 668, y + 30],
      [x + 668, y + 62],
      [x + 692, y + 46],
    ],
    RED,
  );
  drawText("TURNING BACK", x + 600, y + 8, 2, INK);
  // distance note, bottom right
  rect(x + w - 306, y + h - 30, 300, 24, INK);
  drawText("2,000 KM FROM THE FRONT", x + w - 298, y + h - 24, 2, WHITE);
}

function drawEuIcon(x: number, y: number, s: number): void {
  rect(x, y, s, s, BLUE);
  const cx = x + s / 2;
  const cy = y + s / 2;
  const r = s * 0.32;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    disc(cx + r * Math.cos(a), cy + r * Math.sin(a), 3, GOLD);
  }
}
function drawCloudIcon(x: number, y: number, s: number): void {
  rect(x, y, s, s, NAVY);
  rect(x + 10, y + 10, 16, 44, [90, 110, 140]);
  rect(x + 30, y + 10, 16, 44, [90, 110, 140]);
  for (let r = 0; r < 3; r++) {
    disc(x + 18, y + 18 + r * 14, 2, YELLOW);
    disc(x + 38, y + 18 + r * 14, 2, YELLOW);
  }
  poly(
    [
      [x + 52, y + 8],
      [x + 40, y + 32],
      [x + 49, y + 32],
      [x + 42, y + 54],
      [x + 58, y + 28],
      [x + 49, y + 28],
    ],
    YELLOW,
  );
}
function drawBallotIcon(x: number, y: number, s: number): void {
  rect(x, y, s, s, GREEN);
  rect(x + 12, y + 26, 40, 26, WHITE);
  rect(x + 12, y + 22, 40, 5, INK);
  rect(x + 26, y + 8, 12, 16, WHITE);
  line(x + 18, y + 34, x + 26, y + 44, RED, 4);
  line(x + 26, y + 44, x + 44, y + 28, RED, 4);
}

function draw(): void {
  // ---- masthead
  drawTextCenter("THE WORLD", W / 2, 24, 13, INK);
  rect(MX, 128, CW, 4, INK);
  rect(MX, 136, CW, 2, INK);
  // ---- dateline
  drawText("FRIDAY, 27 NOVEMBER 2026", MX, 148, 3, INK);
  drawTextRight("IN ONE IMAGE", W - MX, 148, 3, RED);
  rect(MX, 174, CW, 2, INK);
  // ---- lead kicker
  drawText("MEDITERRANEAN  \u00b7  THE LEAD STORY", MX, 188, 3, RED);
  // ---- lead illustration
  drawLeadIllustration(MX, 214, CW, 200);
  // ---- lead headline + deck
  drawText("RUSSIA'S LIBYA FLEET TURNS BACK", MX, 430, 5, INK);
  const deck = wrap(
    "A convoy of Russian ships carrying military vehicles for Libya turned back in the Mediterranean, three military and security sources told Reuters. Ukrainian sea drones sank a Russian corvette in Benghazi port.",
    CW,
    3,
  );
  let dy = 482;
  for (const ln of deck) {
    drawText(ln, MX, dy, 3, INK);
    dy += 26;
  }
  rect(MX, 596, CW, 2, INK);
  // ---- secondary stories: three horizontal bands
  const stories: Array<{
    kicker: string;
    head: string;
    fact: string;
    icon: (x: number, y: number, s: number) => void;
  }> = [
    {
      kicker: "BRUSSELS",
      head: "EU SUMMIT ENDS WITH NO DEAL",
      fact: "24 states backed the \u20ac45bn loan; talks in Dec.",
      icon: drawEuIcon,
    },
    {
      kicker: "WASHINGTON",
      head: "HACKERS BREACH US AIR FORCE CLOUD",
      fact: "Who did it, what was taken: still unknown.",
      icon: drawCloudIcon,
    },
    {
      kicker: "WELLINGTON",
      head: "NEW ZEALAND VOTE ENDS IN DEADLOCK",
      fact: "Coalition 65 of 130; Opportunity's 7 decide.",
      icon: drawBallotIcon,
    },
  ];
  let sy = 612;
  for (const st of stories) {
    st.icon(MX, sy, 64);
    drawText(st.kicker, MX + 78, sy + 2, 2, RED);
    drawText(st.head, MX + 78, sy + 20, 4, INK);
    drawText(st.fact, MX + 78, sy + 50, 3, INK);
    // thin rule under the band, except after the last
    sy += 64;
    if (st !== stories[stories.length - 1]) {
      rect(MX + 78, sy + 2, CW - 78, 1, [190, 182, 164]);
      sy += 8;
    }
  }
  rect(MX, 830, CW, 2, INK);
  // ---- footer briefs
  drawText("ALSO TODAY", MX, 844, 3, RED);
  const briefs = [
    "KARACHI \u2014 Building collapse toll rises to 8",
    "CONGO \u2014 Ebola cases pass 12,000; 5,904 dead",
    "WASHINGTON \u2014 Thanksgiving storm cuts power",
    "MARKETS \u2014 Brent crude near $98 a barrel",
    "JAZAN \u2014 World body condemns refinery attack",
  ];
  let by = 874;
  for (const b of briefs) {
    drawText(b, MX, by, 3, INK);
    by += 24;
  }
  // ---- credit
  drawText(
    "Sources: Reuters, AP, Xinhua, Saudi Press Agency \u2014 27 November 2026",
    MX,
    1000,
    2,
    GREY,
  );
}

// ---------------------------------------------------------------- dossier
const DOSSIER = {
  title: "THE WORLD — Friday, 27 November 2026",
  competition: "news-image-20261127",
  lead: {
    headline: "RUSSIA'S LIBYA FLEET TURNS BACK",
    facts: [
      "A convoy of Russian ships carrying military vehicles bound for Libya turned around in the Mediterranean after Ukrainian maritime drones sank a Russian naval corvette in Benghazi port on 22 November.",
      "Three people from military and security services told Reuters on Friday 27 November; the diversion had not been previously reported.",
      "A second flotilla, escorted by the frigate Golovko, turned around near the Strait of Sicily the same day as the attack and paused off the coast of Algeria.",
      "The sinking happened some 2,000 km (1,240 miles) from the battlefield in Ukraine.",
    ],
    source: "Reuters, 27 November 2026 (exclusive, three military/security sources)",
  },
  secondary: [
    {
      headline: "EU SUMMIT ENDS WITH NO DEAL",
      facts: [
        "EU leaders ended an extraordinary Brussels summit in the early hours of Friday 27 November without agreement on the 2028-2034 budget or a final decision on a 45 billion euro loan for Ukraine in 2027.",
        "24 member states backed the loan proposal; Bulgaria would join only its non-military part. Leaders return to the issue in December.",
        "The European Council president's compromise put the seven-year budget at about 1.78 trillion euros, against the Commission's proposal of almost 2 trillion.",
      ],
      source: "Xinhua, 27 November 2026; European Council president's remarks, 27 November 2026",
    },
    {
      headline: "HACKERS BREACH US AIR FORCE CLOUD",
      facts: [
        "Hackers breached the US Air Force's flagship cloud computing platform, Cloud One, three people familiar with the matter told Reuters on 27 November.",
        "The intrusion was discovered within the past month or so during work to upgrade the system; it could jeopardise tactical, personnel and logistics data.",
        "Reuters could not establish who the hackers were, the full scope, or whether any data was stolen. The Air Force does not comment on specific networks.",
      ],
      source: "Reuters, 27 November 2026 (three sources)",
    },
    {
      headline: "NEW ZEALAND VOTE ENDS IN DEADLOCK",
      facts: [
        "The final vote count published Friday 27 November showed neither bloc won a majority in New Zealand's 130-seat parliament.",
        "The incumbent centre-right coalition holds 65 seats, one short of the 66 needed for a majority; the left bloc holds 58.",
        "The centrist Opportunity Party, new to parliament with seven seats, holds the balance of power. Its leader is 38-year-old Qiulae Wong.",
      ],
      source: "Associated Press, 27 November 2026; Wall Street Journal, 27 November 2026",
    },
  ],
  briefs: [
    { text: "Karachi building collapse toll rises to 8; about 10 still missing", source: "Associated Press, 27 November 2026" },
    { text: "Congo Ebola outbreak passes 12,000 cases (12,021) with 5,904 deaths", source: "Congo health ministry data, 27 November 2026" },
    { text: "Thanksgiving storm knocks out power and disrupts flights on the US East Coast", source: "Reuters, 27 November 2026" },
    { text: "Brent crude near $98 a barrel on Middle East supply concerns", source: "Reuters / Kitco, 27 November 2026" },
    { text: "Muslim World League condemns Houthi attack on the Jazan refinery, which killed one worker", source: "Saudi Press Agency, 27 November 2026" },
  ],
};

// ---------------------------------------------------------------- main
function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  fs.mkdirSync(outDir, { recursive: true });
  draw();
  const png = encodePNG();
  fs.writeFileSync(path.join(outDir, "entry.png"), png);
  fs.writeFileSync(
    path.join(outDir, "dossier.json"),
    JSON.stringify(DOSSIER, null, 2) + "\n",
  );
  process.stdout.write(`entry.png: ${png.length} bytes\n`);
}
main();
