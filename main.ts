// THE WORLD — Friday, 27 November 2026 — v2
// Newspaper front page drawn procedurally to /output/entry.png (1024x1024).
// Node 22 stdlib only. No network. Deterministic: two runs, same bytes.
// v2 changes vs v1: the lead warship is drawn large and detailed (hull,
// superstructure, funnel, mast, gun, portholes, wake) with one bold red
// U-turn arrow; the sinking corvette lives in its own labelled port
// vignette at the right; the lead panel is less crowded and the headline
// band has clear white space above the picture.
import * as fs from "node:fs";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || "/output";

type RGB = [number, number, number];
const PAPER: RGB = [247, 243, 234];
const INK: RGB = [22, 21, 19];
const RED: RGB = [179, 39, 30];
const GREY: RGB = [107, 107, 107];
const SEA: RGB = [183, 203, 214];
const SEA_DARK: RGB = [127, 163, 181];
const SLATE: RGB = [34, 48, 60];
const NAVY: RGB = [47, 74, 107];
const GOLD: RGB = [242, 194, 0];
const QUAY: RGB = [201, 196, 184];
const WHITE: RGB = [255, 255, 255];
const ORANGE: RGB = [214, 110, 30];
const SMOKE1: RGB = [138, 138, 134];
const SMOKE2: RGB = [154, 154, 150];
const SMOKE3: RGB = [170, 170, 166];
const SMOKE_D1: RGB = [110, 110, 108];
const SMOKE_D2: RGB = [122, 122, 120];
const SMOKE_D3: RGB = [134, 134, 132];
const SERVER: RGB = [232, 228, 216];
const DARKPANEL: RGB = [31, 42, 51];

// ---------------------------------------------------------------- canvas
const pxbuf: Buffer = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) {
  pxbuf[i * 3] = PAPER[0];
  pxbuf[i * 3 + 1] = PAPER[1];
  pxbuf[i * 3 + 2] = PAPER[2];
}

function setPixel(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 3;
  pxbuf[o] = c[0];
  pxbuf[o + 1] = c[1];
  pxbuf[o + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) setPixel(xx, yy, c);
  }
}

function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let yy = cy - r; yy <= cy + r; yy++) {
    const dy = yy - cy;
    const dx = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
    for (let xx = cx - dx; xx <= cx + dx; xx++) setPixel(xx, yy, c);
  }
}

function drawLine(x0: number, y0: number, x1: number, y1: number, c: RGB, w: number): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  const r = Math.max(1, Math.floor(w / 2));
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    fillCircle(Math.round(x0 + dx * t), Math.round(y0 + dy * t), r, c);
  }
}

function fillPolygon(pts: Array<[number, number]>, c: RGB): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  for (let y = Math.ceil(minY); y <= Math.floor(maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        const t = (y - a[1]) / (b[1] - a[1]);
        xs.push(a[0] + t * (b[0] - a[0]));
      }
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = Math.ceil(xs[k]);
      const x1 = Math.floor(xs[k + 1]);
      for (let x = x0; x <= x1; x++) setPixel(x, y, c);
    }
  }
}

function drawArrowhead(px: number, py: number, dx: number, dy: number, len: number, wid: number, c: RGB): void {
  const m = Math.hypot(dx, dy) || 1;
  const ux = dx / m;
  const uy = dy / m;
  const tipX = px + ux * len;
  const tipY = py + uy * len;
  const bx = px - ux * 2;
  const by = py - uy * 2;
  const nx = -uy;
  const ny = ux;
  fillPolygon(
    [
      [Math.round(tipX), Math.round(tipY)],
      [Math.round(bx + nx * wid), Math.round(by + ny * wid)],
      [Math.round(bx - nx * wid), Math.round(by - ny * wid)],
    ],
    c,
  );
}

// ---------------------------------------------------------------- 5x7 font
// Hand-drawn bitmap glyphs, 7 rows of 5 cells. '#' = ink.
const FONT: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#....", "#.###", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
  J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "##..#", "#.#.#", "#..##", "#..##", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "...#.", "..#..", "..#..", "..#.."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".....", ".##.."],
  ",": [".....", ".....", ".....", ".....", ".##..", ".##..", ".#..."],
  ":": [".....", ".##..", ".##..", ".....", ".##..", ".##..", "....."],
  ";": [".....", ".##..", ".##..", ".....", ".##..", ".##..", ".#..."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  "-": [".....", ".....", ".....", ".###.", ".....", ".....", "....."],
  "/": ["....#", "....#", "...#.", "..#..", ".#...", "#....", "#...."],
  "(": ["...##", "..#..", ".#...", ".#...", ".#...", "..#..", "...##"],
  ")": ["##...", "..#..", "...#.", "...#.", "...#.", "..#..", "##..."],
  $: ["..#..", ".####", "#.#..", ".###.", "..#.#", "####.", "..#.."],
  "%": ["##..#", "##.#.", "...#.", "..#..", ".#...", "#.##.", "#..##"],
  "+": [".....", "..#..", "..#..", ".###.", "..#..", "..#..", "....."],
  "=": [".....", ".....", ".###.", ".....", ".###.", ".....", "....."],
  "'": ["..#..", "..#..", ".#...", ".....", ".....", ".....", "....."],
  "|": ["..#..", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  "\u2014": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
};

function drawChar(ch: string, x: number, y: number, scale: number, c: RGB, bold: boolean): void {
  const g = FONT[ch] || FONT[" "];
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 5; col++) {
      if (g[row][col] === "#") {
        fillRect(x + col * scale, y + row * scale, scale + (bold ? 1 : 0), scale, c);
      }
    }
  }
}

function textWidth(s: string, scale: number, spacing: number): number {
  if (s.length === 0) return 0;
  return s.length * (5 * scale + spacing) - spacing;
}

interface TextOpts {
  align?: "left" | "center" | "right";
  bold?: boolean;
  spacing?: number;
}

function drawText(s: string, x: number, y: number, scale: number, c: RGB, opts: TextOpts = {}): void {
  const spacing = opts.spacing === undefined ? scale : opts.spacing;
  const bold = opts.bold === true;
  const w = textWidth(s, scale, spacing);
  let cx = x;
  if (opts.align === "center") cx = x - Math.floor(w / 2);
  if (opts.align === "right") cx = x - w;
  for (const ch of s) {
    drawChar(ch, cx, y, scale, c, bold);
    cx += 5 * scale + spacing;
  }
}

// ---------------------------------------------------------------- PNG output
const CRC_TABLE: Int32Array = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  const crc = crc32(Buffer.concat([Buffer.from(type, "ascii"), data]));
  out.writeUInt32BE(crc >>> 0, 8 + data.length);
  return out;
}

function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    pxbuf.copy(raw, y * (1 + W * 3) + 1, y * W * 3, (y + 1) * W * 3);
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

// ---------------------------------------------------------------- the page
function drawMasthead(): void {
  fillRect(32, 14, 960, 3, INK);
  drawText("THE WORLD", 512, 24, 10, INK, { align: "center", bold: true });
  drawText("FRIDAY, 27 NOVEMBER 2026 | IN ONE IMAGE", 512, 102, 3, INK, { align: "center" });
  fillRect(32, 130, 960, 2, INK);
  fillRect(32, 134, 960, 1, INK);
}

function drawLeadHeadline(): void {
  drawText("MEDITERRANEAN: RUSSIA TURNS BACK", 512, 146, 3, RED, { align: "center", bold: true });
  drawText("RUSSIAN CONVOY TURNS BACK", 512, 178, 6, INK, { align: "center", bold: true });
  drawText("AFTER SEA DRONE SINKS", 512, 230, 6, INK, { align: "center", bold: true });
  drawText("CORVETTE IN BENGHAZI", 512, 282, 6, INK, { align: "center", bold: true });
}

function drawWarship(): void {
  // Detailed warship in profile, bow to the right, turning back.
  // Hull with raked bow.
  fillPolygon(
    [
      [130, 448],
      [168, 444],
      [516, 444],
      [552, 452],
      [536, 482],
      [146, 482],
    ],
    SLATE,
  );
  // Red waterline stripe.
  fillRect(148, 470, 386, 6, RED);
  // Portholes along the hull.
  for (let x = 162; x <= 500; x += 24) fillCircle(x, 458, 2, PAPER);
  // Aft deck block.
  fillRect(196, 420, 54, 24, SLATE);
  // Main superstructure with bridge windows.
  fillRect(250, 402, 150, 42, SLATE);
  for (let i = 0; i < 6; i++) fillRect(260 + i * 23, 410, 12, 7, PAPER);
  // Funnel with smoke drifting left.
  fillRect(415, 388, 30, 56, SLATE);
  fillRect(412, 384, 36, 6, INK);
  fillCircle(428, 372, 7, SMOKE1);
  fillCircle(420, 358, 9, SMOKE2);
  fillCircle(410, 344, 11, SMOKE3);
  // Mast with yard and radar bar.
  fillRect(336, 372, 6, 30, SLATE);
  fillRect(318, 378, 42, 4, SLATE);
  fillRect(326, 368, 26, 4, SLATE);
  // Bow gun turret and barrel.
  fillRect(472, 432, 44, 12, SLATE);
  drawLine(512, 436, 542, 428, SLATE, 4);
  // Stern flag.
  drawLine(134, 448, 134, 426, INK, 2);
  fillRect(134, 426, 16, 10, RED);
  // Bow wave and wake trailing behind the stern.
  drawLine(548, 482, 582, 492, WHITE, 3);
  drawLine(560, 488, 598, 496, WHITE, 2);
  drawLine(60, 488, 122, 484, WHITE, 2);
  drawLine(70, 496, 130, 492, WHITE, 2);
  drawLine(84, 504, 132, 500, WHITE, 2);
}

function drawUTurnArrow(): void {
  // One bold red U-turn arc over the ship, arrowhead pointing back left.
  const cx = 360;
  const cy = 408;
  const rx = 215;
  const ry = 72;
  for (let a = 0; a <= 160; a += 2) {
    const rad = (a * Math.PI) / 180;
    const px = Math.round(cx + rx * Math.cos(rad));
    const py = Math.round(cy - ry * Math.sin(rad));
    fillCircle(px, py, 5, RED);
  }
  const rad = (160 * Math.PI) / 180;
  const px = cx + rx * Math.cos(rad);
  const py = cy - ry * Math.sin(rad);
  // Tangent direction along increasing angle: (-rx sin, -ry cos).
  const dx = -rx * Math.sin(rad);
  const dy = -ry * Math.cos(rad);
  drawArrowhead(px, py, dx, dy, 22, 11, RED);
}

function drawPortVignette(): void {
  // Thin rule separates the port scene from the open sea.
  fillRect(640, 340, 2, 222, INK);
  // Quay wall.
  fillRect(648, 500, 336, 64, QUAY);
  fillRect(648, 498, 336, 2, INK);
  // Gantry crane.
  fillRect(700, 430, 8, 70, SLATE);
  fillRect(760, 430, 8, 70, SLATE);
  fillRect(692, 424, 84, 8, SLATE);
  drawLine(734, 432, 734, 468, INK, 2);
  fillRect(730, 468, 8, 8, INK);
  // Listing corvette, bow slightly up, smoke rising, small flames on deck.
  fillPolygon(
    [
      [792, 464],
      [958, 452],
      [972, 464],
      [948, 492],
      [802, 496],
    ],
    SLATE,
  );
  fillPolygon(
    [
      [838, 450],
      [898, 445],
      [902, 458],
      [842, 463],
    ],
    SLATE,
  );
  fillPolygon(
    [
      [906, 443],
      [916, 442],
      [918, 452],
      [908, 453],
    ],
    SLATE,
  );
  drawLine(852, 448, 848, 424, SLATE, 3);
  fillCircle(878, 432, 7, SMOKE_D1);
  fillCircle(870, 416, 9, SMOKE_D2);
  fillCircle(860, 400, 11, SMOKE_D3);
  fillPolygon(
    [
      [876, 452],
      [890, 452],
      [883, 438],
    ],
    ORANGE,
  );
  fillPolygon(
    [
      [894, 450],
      [904, 450],
      [899, 440],
    ],
    ORANGE,
  );
}

function drawLeadPanel(): void {
  // Panel border.
  fillRect(32, 336, 960, 2, INK);
  fillRect(32, 564, 960, 2, INK);
  fillRect(32, 336, 2, 230, INK);
  fillRect(990, 336, 2, 230, INK);
  // Sea band.
  fillRect(34, 452, 956, 112, SEA);
  fillRect(34, 452, 956, 1, INK);
  // Wave strokes.
  const waves: Array<[number, number, number, number]> = [
    [60, 512, 140, 510],
    [180, 522, 260, 520],
    [300, 512, 380, 510],
    [420, 528, 500, 526],
    [540, 516, 610, 514],
    [660, 528, 720, 526],
    [820, 520, 900, 518],
    [560, 548, 620, 546],
  ];
  for (const wv of waves) drawLine(wv[0], wv[1], wv[2], wv[3], SEA_DARK, 2);
  drawText("THE MEDITERRANEAN", 44, 542, 2, INK, {});
  drawText("BENGHAZI PORT", 984, 348, 2, RED, { align: "right", bold: true });
  drawText("CORVETTE SUNK 22 NOV", 984, 364, 2, RED, { align: "right", bold: true });
  drawWarship();
  drawUTurnArrow();
  drawPortVignette();
}

function drawDeck(): void {
  drawText("UKRAINIAN SEA DRONES SANK THE CORVETTE MERKURY", 512, 584, 3, INK, {
    align: "center",
    spacing: 2,
  });
  drawText("IN BENGHAZI PORT ON 22 NOV, 2,000 KM FROM THE FRONT", 512, 613, 3, INK, {
    align: "center",
    spacing: 2,
  });
  drawText("SECOND CONVOY TURNED NEAR SICILY, HALTED OFF ALGERIA", 512, 642, 3, INK, {
    align: "center",
    spacing: 2,
  });
}

function drawSecondary(): void {
  fillRect(32, 678, 960, 2, INK);
  drawText("ELSEWHERE TODAY", 32, 690, 2, INK, { bold: true });
  drawText("SOURCES: REUTERS / AP / XINHUA / WSJ / SPA", 992, 690, 2, GREY, { align: "right" });

  const cols = [32, 360, 688];
  const colW = 304;
  // Illustrations.
  for (let i = 0; i < 3; i++) {
    const x = cols[i];
    const y = 714;
    if (i === 0) {
      // EU: circle of twelve gold stars on blue.
      fillRect(x, y, colW, 76, NAVY);
      const ccx = x + 152;
      const ccy = y + 38;
      for (let k = 0; k < 12; k++) {
        const ang = (k * 30 * Math.PI) / 180 - Math.PI / 2;
        fillCircle(Math.round(ccx + 26 * Math.cos(ang)), Math.round(ccy + 26 * Math.sin(ang)), 3, GOLD);
      }
    } else if (i === 1) {
      // Cloud One: server stack plus a red warning triangle.
      fillRect(x, y, colW, 76, DARKPANEL);
      for (let j = 0; j < 3; j++) {
        fillRect(x + 24, y + 12 + j * 18, 110, 12, SERVER);
        fillCircle(x + 34, y + 18 + j * 18, 2, INK);
        fillCircle(x + 46, y + 18 + j * 18, 2, INK);
      }
      fillPolygon(
        [
          [x + 210, y + 72],
          [x + 262, y + 72],
          [x + 236, y + 12],
        ],
        RED,
      );
      fillRect(x + 233, y + 28, 6, 22, PAPER);
      fillCircle(x + 236, y + 58, 3, PAPER);
    } else {
      // New Zealand: 130-seat bar, 65 / 58 / 7.
      fillRect(x, y, colW, 76, PAPER);
      fillRect(x, y, colW, 1, INK);
      fillRect(x, y + 75, colW, 1, INK);
      fillRect(x, y, 1, 76, INK);
      fillRect(x + colW - 1, y, 1, 76, INK);
      drawText("130 SEATS", x + 152, y + 8, 2, GREY, { align: "center" });
      fillRect(x + 8, y + 30, 144, 20, INK);
      fillRect(x + 152, y + 30, 129, 20, GREY);
      fillRect(x + 281, y + 30, 15, 20, RED);
      drawText("65", x + 80, y + 54, 2, INK, { align: "center", bold: true });
      drawText("58", x + 216, y + 54, 2, INK, { align: "center", bold: true });
      drawText("7", x + 288, y + 54, 2, RED, { align: "center", bold: true });
    }
  }

  // Headlines, two lines each, centred in the column.
  const heads: string[][] = [
    ["EU SUMMIT ENDS", "WITH NO DEAL"],
    ["US AIR FORCE", "CLOUD BREACHED"],
    ["NEW ZEALAND", "HUNG: 65 OF 130"],
  ];
  for (let i = 0; i < 3; i++) {
    const ccx = cols[i] + 152;
    drawText(heads[i][0], ccx, 798, 3, INK, { align: "center", bold: true });
    drawText(heads[i][1], ccx, 827, 3, INK, { align: "center", bold: true });
  }

  // One-line facts, centred.
  const facts: string[][] = [
    ["BUDGET 2028-34 UNAGREED", "24 BACK 45BN UKRAINE LOAN"],
    ["CLOUD ONE HACK FOUND", "IN UPGRADE; CULPRIT", "STILL UNKNOWN"],
    ["OPPORTUNITY, 7 SEATS,", "HOLDS THE BALANCE"],
  ];
  for (let i = 0; i < 3; i++) {
    const ccx = cols[i] + 152;
    for (let j = 0; j < facts[i].length; j++) {
      drawText(facts[i][j], ccx, 860 + j * 18, 2, INK, { align: "center" });
    }
  }
}

function drawBriefs(): void {
  fillRect(32, 922, 960, 1, INK);
  const briefs: string[] = [
    "KARACHI: BUILDING COLLAPSE TOLL RISES TO 8; ABOUT 10 STILL MISSING",
    "EBOLA IN CONGO PASSES 12,000 CASES; 5,904 DEAD, HEALTH MINISTRY SAYS",
    "THANKSGIVING STORM CUTS POWER TO 900,000 ON US EAST COAST",
    "OIL: BRENT CRUDE TRADES NEAR $98 A BARREL",
    "MUSLIM WORLD LEAGUE CONDEMNS HOUTHI JAZAN STRIKE; 1 KILLED",
  ];
  for (let i = 0; i < briefs.length; i++) {
    const y = 932 + i * 16;
    fillRect(32, y + 3, 8, 8, RED);
    drawText(briefs[i], 48, y, 2, INK, {});
  }
}

const DOSSIER = {
  title: "THE WORLD — Friday, 27 November 2026",
  version: "v2",
  bounty: "news-image-20261127",
  size: [1024, 1024],
  lead: "Russian military convoy bound for Libya turns back in the Mediterranean after Ukrainian sea drones sink the corvette Merkury in Benghazi port on 22 Nov; a second convoy turns near Sicily and halts off Algeria.",
  secondary: [
    "EU summit ends with no deal on the 2028-2034 budget; 24 states back a 45bn euro Ukraine loan for 2027; talks resume 17-18 Dec.",
    "Hackers breach the US Air Force Cloud One platform; found during an upgrade in the past month; culprit and data theft unknown.",
    "New Zealand final count: incumbent coalition 65 of 130 seats, one short of a majority; Opportunity Party, 7 seats, holds the balance.",
  ],
  briefs: [
    "Karachi building collapse toll rises to 8; about 10 still missing.",
    "Ebola in Congo passes 12,000 cases; 5,904 dead.",
    "Thanksgiving storm cuts power to 900,000 on the US East Coast.",
    "Brent crude trades near $98 a barrel.",
    "Muslim World League condemns the Houthi strike on the Jazan refinery; 1 killed.",
  ],
  sources: ["Reuters", "AP", "Xinhua", "WSJ", "SPA"],
};

function main(): void {
  drawMasthead();
  drawLeadHeadline();
  drawLeadPanel();
  drawDeck();
  drawSecondary();
  drawBriefs();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_DIR + "/entry.png", encodePNG());
  fs.writeFileSync(OUT_DIR + "/dossier.json", JSON.stringify(DOSSIER, null, 2) + "\n");
}

main();
