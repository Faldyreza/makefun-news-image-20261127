// news-image-20261127 v3 — "THE WORLD", Friday 27 November 2026
// Fresh build from DESIGN.md. Node 22 stdlib only, no network, deterministic.
// Writes /output/entry.png (1024x1024, <=1 MiB) + /output/dossier.json.
// v3 changes vs v2: (1) corvette name removed from deck — "A RUSSIAN CORVETTE"
// only, no name; (2) briefs + secondary text raised to scale 3 and shortened so
// every line reads in full at ~300 px; (3) Benghazi vignette bigger and more
// legible (larger tilted hull, smoke, flames, crane, quay).
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;
const OUT = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// ---------- palette ----------
const PAPER = [247, 242, 231];
const INK = [26, 26, 26];
const RED = [176, 32, 32];
const BLUE = [46, 94, 158];
const SEA = [36, 80, 110];
const SEA_DARK = [27, 58, 82];
const SKY = [217, 230, 239];
const GREY = [110, 123, 134];
const GREY_L = [150, 163, 172];
const GREY_D = [58, 69, 78];
const WHITE = [255, 255, 255];
const ORANGE = [232, 114, 42];
const YELLOW = [240, 196, 40];
const GREEN = [46, 125, 50];
const DARK = [15, 31, 44];

// ---------- 5x7 bitmap font (written fresh; 7 rows of 5 bits each) ----------
const FONT: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  "0": [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  "2": [0x0e, 0x11, 0x01, 0x02, 0x04, 0x08, 0x1f],
  "3": [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  "6": [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  "7": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0x0c, 0x0c],
  ",": [0, 0, 0, 0, 0x0c, 0x04, 0x08],
  "'": [0x04, 0x04, 0x08, 0, 0, 0, 0],
  "-": [0, 0, 0, 0x0e, 0, 0, 0],
  ":": [0, 0, 0x0c, 0, 0, 0x0c, 0],
  "/": [0x01, 0x01, 0x02, 0x04, 0x08, 0x10, 0x10],
  $: [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04],
  "+": [0, 0x04, 0x04, 0x1f, 0x04, 0x04, 0],
  "%": [0x19, 0x19, 0x02, 0x04, 0x08, 0x13, 0x13],
  "(": [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ")": [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  "!": [0x04, 0x04, 0x04, 0x04, 0x04, 0, 0x04],
  "?": [0x0e, 0x11, 0x01, 0x02, 0x04, 0, 0x04],
  "&": [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d],
  "=": [0, 0, 0x1f, 0, 0x1f, 0, 0],
};

// ---------- canvas ----------
const buf = Buffer.alloc(W * H * 3);
function setPx(x: number, y: number, c: number[]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0];
  buf[i + 1] = c[1];
  buf[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: number[]): void {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) setPx(xx, yy, c);
}
function hline(x: number, y: number, w: number, c: number[], t = 1): void {
  rect(x, y - Math.floor(t / 2), w, t, c);
}
function vline(x: number, y: number, h: number, c: number[], t = 1): void {
  rect(x - Math.floor(t / 2), y, t, h, c);
}
function line(x0: number, y0: number, x1: number, y1: number, c: number[], t = 1): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
  const half = Math.floor(t / 2);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + (dx * i) / steps);
    const y = Math.round(y0 + (dy * i) / steps);
    rect(x - half, y - half, t, t, c);
  }
}
function polyFill(pts: Array<[number, number]>, c: number[]): void {
  let minY = H;
  let maxY = 0;
  for (const [, y] of pts) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[(i + 1) % pts.length];
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
        xs.push(Math.round(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0)));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = xs[k]; x <= xs[k + 1]; x++) setPx(x, y, c);
    }
  }
}
function polyOutline(pts: Array<[number, number]>, c: number[], t = 2): void {
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    line(x0, y0, x1, y1, c, t);
  }
}
function circleFill(cx: number, cy: number, r: number, c: number[]): void {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    for (let x = cx - dx; x <= cx + dx; x++) setPx(x, cy + dy, c);
  }
}
function arc(cx: number, cy: number, r: number, a0: number, a1: number, c: number[], t = 1): void {
  const steps = 16;
  let px = Math.round(cx + r * Math.cos(a0));
  let py = Math.round(cy + r * Math.sin(a0));
  for (let i = 1; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const x = Math.round(cx + r * Math.cos(a));
    const y = Math.round(cy + r * Math.sin(a));
    line(px, py, x, y, c, t);
    px = x;
    py = y;
  }
}
function text(s: string, x: number, y: number, scale: number, c: number[], bold = false): void {
  let cx = x;
  const off = Math.max(1, Math.floor(scale / 3));
  for (const ch of s) {
    const g = FONT[ch] ?? FONT["?"];
    for (let row = 0; row < 7; row++) {
      const bits = g[row];
      for (let col = 0; col < 5; col++) {
        if (bits & (1 << (4 - col))) {
          const px0 = cx + col * scale;
          const py0 = y + row * scale;
          rect(px0, py0, scale, scale, c);
          if (bold) rect(px0 + off, py0, scale, scale, c);
        }
      }
    }
    cx += 6 * scale;
  }
}
function textW(s: string, scale: number): number {
  return s.length * 6 * scale;
}

// ---------- PNG encoder (zlib + CRC32, stdlib only) ----------
const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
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
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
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
    buf.copy(raw, y * (1 + W * 3) + 1, y * W * 3, (y + 1) * W * 3);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------- drawing ----------
function draw(): void {
  rect(0, 0, W, H, PAPER);
  // outer border
  rect(6, 6, W - 12, 2, INK);
  rect(6, H - 8, W - 12, 2, INK);
  rect(6, 6, 2, H - 12, INK);
  rect(W - 8, 6, 2, H - 12, INK);

  // masthead
  const mast = "THE WORLD";
  text(mast, Math.floor((W - textW(mast, 9)) / 2), 18, 9, INK, true);
  hline(28, 88, 968, INK, 3);
  hline(28, 93, 968, RED, 2);
  // dateline
  text("FRIDAY, 27 NOVEMBER 2026", 28, 101, 3, INK);
  text("IN ONE IMAGE", 996 - textW("IN ONE IMAGE", 3), 101, 3, RED, true);

  // ---- lead panel: sky + sea ----
  rect(28, 130, 968, 75, SKY);
  rect(28, 205, 968, 205, SEA);

  // red U-turn arrow in the sky (convoy turned back)
  line(580, 150, 160, 150, RED, 7);
  arc(160, 167, 17, -Math.PI / 2, (-3 * Math.PI) / 2, RED, 7);
  line(160, 184, 300, 184, RED, 7);
  polyFill(
    [
      [300, 184],
      [278, 172],
      [278, 196],
    ],
    RED,
  );

  // ---- warship (facing left, turning away) ----
  // funnel + smoke
  rect(400, 212, 40, 73, GREY_D);
  rect(400, 212, 40, 8, INK);
  circleFill(395, 198, 9, GREY_L);
  circleFill(378, 180, 11, GREY_L);
  circleFill(398, 164, 10, GREY);
  // mast + radar
  vline(470, 200, 36, INK, 3);
  hline(448, 204, 44, INK, 3);
  // superstructure + bridge windows
  rect(220, 238, 160, 47, [216, 222, 226]);
  polyOutline(
    [
      [220, 238],
      [380, 238],
      [380, 285],
      [220, 285],
    ],
    INK,
    2,
  );
  for (let i = 0; i < 6; i++) rect(232 + i * 24, 250, 14, 10, INK);
  // hull
  const hull: Array<[number, number]> = [
    [92, 284],
    [540, 284],
    [560, 300],
    [545, 330],
    [530, 336],
    [100, 336],
    [58, 306],
  ];
  polyFill(hull, GREY);
  polyOutline(hull, INK, 2);
  // red waterline
  rect(72, 316, 470, 7, RED);
  // bow gun turret + barrel
  rect(118, 264, 52, 20, GREY_D);
  line(118, 272, 82, 258, INK, 5);
  // stern flag
  vline(545, 250, 34, INK, 2);
  rect(545, 250, 22, 12, RED);
  // waves
  hline(70, 342, 60, WHITE, 3);
  hline(150, 348, 80, WHITE, 3);
  hline(300, 344, 80, WHITE, 3);
  hline(420, 350, 80, WHITE, 3);
  hline(520, 342, 40, WHITE, 3);
  text("THE MEDITERRANEAN", 40, 384, 2, WHITE);

  // ---- Benghazi vignette (right of lead panel) ----
  rect(620, 130, 376, 280, SEA_DARK);
  polyOutline(
    [
      [620, 130],
      [996, 130],
      [996, 410],
      [620, 410],
    ],
    INK,
    3,
  );
  text("BENGHAZI PORT", 632, 140, 3, WHITE, true);
  text("CORVETTE SUNK 22 NOV", 632, 164, 3, WHITE, true);
  // port crane (right side)
  rect(936, 210, 14, 150, DARK);
  line(943, 212, 990, 238, DARK, 5);
  line(943, 212, 920, 232, DARK, 4);
  vline(984, 238, 30, DARK, 2);
  rect(978, 268, 12, 8, DARK);
  // sinking corvette: bow down-left, stern raised
  const wreck: Array<[number, number]> = [
    [640, 352],
    [668, 326],
    [878, 292],
    [892, 300],
    [872, 330],
    [720, 378],
    [652, 372],
  ];
  polyFill(wreck, [122, 136, 148]);
  polyOutline(wreck, INK, 2);
  polyFill(
    [
      [745, 314],
      [800, 306],
      [806, 290],
      [750, 298],
    ],
    [154, 165, 173],
  );
  line(772, 302, 772, 274, INK, 3);
  // smoke above the wreck
  circleFill(720, 268, 14, GREY_L);
  circleFill(745, 248, 16, GREY_L);
  circleFill(772, 228, 13, GREY);
  // flames on deck
  polyFill(
    [
      [688, 322],
      [702, 296],
      [716, 322],
    ],
    ORANGE,
  );
  polyFill(
    [
      [694, 322],
      [702, 304],
      [710, 322],
    ],
    YELLOW,
  );
  polyFill(
    [
      [820, 304],
      [830, 284],
      [842, 304],
    ],
    ORANGE,
  );
  polyFill(
    [
      [826, 304],
      [830, 290],
      [836, 304],
    ],
    YELLOW,
  );
  // water + quay
  hline(640, 388, 80, WHITE, 3);
  hline(760, 394, 100, WHITE, 3);
  hline(880, 386, 90, WHITE, 3);
  rect(620, 398, 376, 12, DARK);

  // ---- headline + deck (no corvette name anywhere) ----
  text("RUSSIA'S LIBYA", 28, 424, 6, INK, true);
  text("CONVOY TURNS", 28, 474, 6, INK, true);
  text("BACK IN THE MED", 28, 524, 6, INK, true);
  text("UKRAINE SANK A RUSSIAN CORVETTE", 28, 580, 3, INK);
  text("IN BENGHAZI PORT ON 22 NOV.", 28, 606, 3, INK);
  hline(28, 640, 968, INK, 2);
  hline(28, 645, 200, RED, 3);

  // ---- secondary columns (all text scale 3, short lines) ----
  const cols = [
    { x: 28, kick: "BRUSSELS" },
    { x: 356, kick: "WASHINGTON" },
    { x: 684, kick: "WELLINGTON" },
  ];
  for (const c of cols) text(c.kick, c.x, 656, 2, RED, true);
  // EU: circle of 12 stars
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 2 * Math.PI - Math.PI / 2;
    circleFill(Math.round(182 + 17 * Math.cos(a)), Math.round(696 + 17 * Math.sin(a)), 2, BLUE);
  }
  // Cloud One: server rack + warning triangle
  rect(366, 678, 30, 36, INK);
  hline(370, 686, 22, WHITE, 2);
  hline(370, 694, 22, WHITE, 2);
  hline(370, 702, 22, WHITE, 2);
  polyFill(
    [
      [420, 714],
      [440, 680],
      [460, 714],
    ],
    YELLOW,
  );
  polyOutline(
    [
      [420, 714],
      [440, 680],
      [460, 714],
    ],
    INK,
    2,
  );
  text("!", 437, 690, 2, INK);
  // NZ: seat bars 65 / 58 / 7
  rect(684, 678, 143, 9, BLUE);
  rect(684, 692, 128, 9, RED);
  rect(684, 706, 16, 9, GREEN);
  text("65", 833, 678, 2, INK);
  text("58", 818, 692, 2, INK);
  text("7", 706, 706, 2, INK);
  // headlines + bodies
  const heads: Array<[string, string]> = [
    ["EU SUMMIT ENDS", "KYIV LOAN STALLS"],
    ["US AIR FORCE", "CLOUD HACKED"],
    ["NZ HUNG", "PARLIAMENT"],
  ];
  const bodies: Array<[string, string]> = [
    ["NO BUDGET PACT,", "NO 45BN LOAN"],
    ["CLOUD ONE BREACH", "THIEF UNKNOWN"],
    ["COALITION 65/130", "ONE SHORT OF 66"],
  ];
  for (let i = 0; i < 3; i++) {
    text(heads[i][0], cols[i].x, 722, 3, INK, true);
    text(heads[i][1], cols[i].x, 748, 3, INK, true);
    text(bodies[i][0], cols[i].x, 776, 3, INK);
    text(bodies[i][1], cols[i].x, 802, 3, INK);
  }
  hline(28, 834, 968, INK, 2);

  // ---- briefs (scale 3, one short line each) ----
  const briefs = [
    "GAZA: 9 KILLED OVERNIGHT, MEDICS SAY",
    "KARACHI: BUILDING TOLL NOW 8, 10 MISSING",
    "CONGO EBOLA PASSES 12,000 CASES; 5,904 DEAD",
    "US STORM: 900,000+ WITHOUT POWER",
    "BRENT CRUDE NEAR $98 A BARREL",
    "HOUTHI STRIKE HITS JAZAN REFINERY; 1 DEAD",
  ];
  for (let i = 0; i < briefs.length; i++) {
    const y = 846 + i * 25;
    rect(28, y + 5, 10, 10, RED);
    text(briefs[i], 46, y, 3, INK);
  }

  // credit line
  text("SOURCES: REUTERS, AP, XINHUA, ELECTORAL COMMISSION NZ, SPA", 28, 998, 2, [90, 90, 90]);
}

// ---------- dossier ----------
const dossier = {
  title: "THE WORLD — Friday, 27 November 2026",
  version: "v3",
  competition: "news-image-20261127",
  size: [1024, 1024],
  changes_vs_v2: [
    "Corvette name removed from deck and everywhere: the ship is only 'A RUSSIAN CORVETTE' / 'CORVETTE SUNK 22 NOV'.",
    "Briefs raised to scale 3 and shortened (max 42 chars) so every brief reads in full at ~300 px.",
    "Secondary column text raised to scale 3 (headlines bold, bodies regular) with shorter lines.",
    "Benghazi vignette made bigger and more legible: larger tilted hull, smoke, two flames, crane, quay band.",
    "Sixth brief added (Gaza) for breadth.",
  ],
  lead: {
    headline: "RUSSIA'S LIBYA CONVOY TURNS BACK IN THE MED",
    deck: "UKRAINE SANK A RUSSIAN CORVETTE IN BENGHAZI PORT ON 22 NOV.",
    facts: [
      "A Russian convoy carrying military vehicles to Libya turned around in the Mediterranean after Ukrainian sea drones sank a Russian corvette in Benghazi port on 22 Nov (Reuters, 27 Nov, three military/security sources).",
      "A second convoy escorted by frigate Golovko turned near the Strait of Sicily the same day and paused off Algeria (Reuters).",
      "Benghazi is about 2,000 km from the Ukraine front (Reuters).",
      "Russia's defence ministry did not immediately respond to a request for comment (Reuters).",
    ],
  },
  secondary: [
    {
      place: "BRUSSELS",
      headline: "EU SUMMIT ENDS, KYIV LOAN STALLS",
      facts: "Special EU summit ended in the early hours of Friday with no deal on the 2028-2034 budget (Costa compromise about 1.78 trillion euro vs Commission about 2 trillion) and no final decision on the 45 billion euro loan for Ukraine in 2027; 24 states backed the loan; talks resume 17-18 Dec (Xinhua / European Council, 27 Nov).",
    },
    {
      place: "WASHINGTON",
      headline: "US AIR FORCE CLOUD HACKED",
      facts: "Hackers breached the US Air Force flagship Cloud One platform; found within the past month during an upgrade; who did it, how far they got and whether data was taken are unknown; app migration paused; Cyber Command engaged (Reuters, 27 Nov).",
    },
    {
      place: "WELLINGTON",
      headline: "NZ HUNG PARLIAMENT",
      facts: "Final count published Friday: incumbent coalition 65 of 130 seats, one short of the 66 majority; left bloc 58; newcomer Opportunity Party 7 seats, leader Qiulae Wong, 38, holds the balance (AP / WSJ, 27 Nov).",
    },
  ],
  briefs: [
    "GAZA: 9 KILLED OVERNIGHT, MEDICS SAY (Reuters, 27 Nov; a separate hospital count said 10 on 26 Nov — Reuters figure used).",
    "KARACHI: BUILDING TOLL NOW 8, 10 MISSING (AP, 27 Nov; six-storey building collapsed 25 Nov).",
    "CONGO EBOLA PASSES 12,000 CASES; 5,904 DEAD (Health Ministry data reported 26-27 Nov; 12,021 cases).",
    "US STORM: 900,000+ WITHOUT POWER (Thanksgiving storm, East Coast, 27 Nov).",
    "BRENT CRUDE NEAR $98 A BARREL (Brent $97.71, Reuters/Kitco, 27 Nov).",
    "HOUTHI STRIKE HITS JAZAN REFINERY; 1 DEAD (Houthi projectile hit Aramco refinery, one Nepal worker killed, SPA, 27 Nov).",
  ],
  not_used_as_lead: [
    "Iran drone strike on Kuwait air-defence site (26 Nov lead).",
    "Cartagena hostage rescue / first Pakistani astronaut / Chen Jining probe (25 Nov).",
    "Three tankers in the Strait of Hormuz (24 Nov).",
  ],
};

// ---------- main ----------
draw();
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "entry.png"), encodePNG());
fs.writeFileSync(path.join(OUT, "dossier.json"), JSON.stringify(dossier, null, 2) + "\n");
console.log("wrote", path.join(OUT, "entry.png"));
