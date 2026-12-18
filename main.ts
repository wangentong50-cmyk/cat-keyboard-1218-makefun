// Deny Everything: The Cat on the Keyboard
// Draws a 1024x1024 PNG from scratch (no assets): an orange cat caught
// sitting on a keyboard, paw still planted on the keys, wearing its most
// innocent "wasn't me" face while the monitor glows with gibberish.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3);

type RGB = [number, number, number];
const INK: RGB = [38, 32, 48];
const WALL: RGB = [43, 46, 74];
const DESK: RGB = [96, 64, 48];
const SCREEN: RGB = [196, 240, 210];
const SCREEN_EDGE: RGB = [24, 26, 38];
const CAT: RGB = [244, 150, 58];
const CAT_DARK: RGB = [205, 108, 32];
const CREAM: RGB = [255, 238, 214];
const PINK: RGB = [245, 140, 160];
const KEY: RGB = [228, 230, 240];
const KEY_DARK: RGB = [70, 72, 96];
const WHITE: RGB = [255, 255, 255];

function set(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function rect(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  for (let y = Math.max(0, y0); y < Math.min(H, y1); y++)
    for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) set(x, y, c);
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
  for (let y = cy - ry; y <= cy + ry; y++)
    for (let x = cx - rx; x <= cx + rx; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) set(x, y, c);
    }
}
function ring(cx: number, cy: number, rx: number, ry: number, t: number, c: RGB): void {
  for (let y = cy - ry - t; y <= cy + ry + t; y++)
    for (let x = cx - rx - t; x <= cx + rx + t; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      const d = dx * dx + dy * dy;
      if (d <= 1.12 && d >= 0.86) set(x, y, c);
    }
}
function tri(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, c: RGB): void {
  const minX = Math.min(ax, bx, cx), maxX = Math.max(ax, bx, cx);
  const minY = Math.min(ay, by, cy), maxY = Math.max(ay, by, cy);
  const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const w0 = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area;
      const w1 = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area;
      const w2 = 1 - w0 - w1;
      if (w0 >= 0 && w1 >= 0 && w2 >= 0) set(x, y, c);
    }
}
function line(x0: number, y0: number, x1: number, y1: number, t: number, c: RGB): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let s = 0; s <= steps; s++) {
    const x = Math.round(x0 + ((x1 - x0) * s) / steps);
    const y = Math.round(y0 + ((y1 - y0) * s) / steps);
    ellipse(x, y, t, t, c);
  }
}

// Tiny 5x7 bitmap font for the gibberish and the speech bubble.
const FONT: Record<string, string[]> = {
  a: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  s: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  d: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  f: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  g: [".####", "#....", "#....", "#.###", "#...#", "#...#", ".###."],
  h: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  j: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  k: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  l: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  w: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  n: ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
  t: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  m: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  e: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  "'": ["..#..", "..#..", ".#...", ".....", ".....", ".....", "....."],
  ";": [".....", "..#..", "..#..", ".....", "..#..", "..#..", ".#..."],
  ".": [".....", ".....", ".....", ".....", ".....", ".##..", ".##.."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
};
function text(str: string, x: number, y: number, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of str.toLowerCase()) {
    const glyph = FONT[ch] ?? FONT[" "];
    for (let r = 0; r < 7; r++)
      for (let col = 0; col < 5; col++)
        if (glyph[r][col] === "#")
          rect(cx + col * scale, y + r * scale, cx + (col + 1) * scale, y + (r + 1) * scale, c);
    cx += 6 * scale;
  }
}

// --- scene ---------------------------------------------------------------
rect(0, 0, W, H, WALL);
rect(0, 760, W, H, DESK);
rect(0, 752, W, 764, [74, 48, 36]);

// monitor with glowing gibberish
rect(212, 56, 812, 420, SCREEN_EDGE);
rect(236, 80, 788, 396, SCREEN);
rect(472, 420, 552, 470, SCREEN_EDGE);
rect(392, 470, 632, 492, SCREEN_EDGE);
text("asdfghjkl;;;;", 272, 116, 6, [30, 110, 60]);
text("jjjjjjjjjjjj", 272, 176, 6, [30, 110, 60]);
text("asdf asdf asdf", 272, 236, 6, [30, 110, 60]);
text(";;;;;kkkkk", 272, 296, 6, [30, 110, 60]);

// keyboard the cat is sitting on
rect(96, 806, 928, 982, KEY_DARK);
rect(112, 820, 912, 968, [52, 54, 76]);
for (let row = 0; row < 3; row++)
  for (let col = 0; col < 13; col++) {
    const kx = 132 + col * 59, ky = 834 + row * 44;
    rect(kx, ky, kx + 48, ky + 34, KEY);
  }
rect(312, 922, 712, 956, KEY); // spacebar, half-covered by cat

// tail curling out to the right, stripes and all
for (let s = 0; s <= 60; s++) {
  const t = s / 60;
  const x = 700 + t * 210;
  const y = 830 - Math.sin(t * Math.PI * 0.9) * 130;
  ellipse(Math.round(x), Math.round(y), 34, 30, s % 14 < 7 ? CAT : CAT_DARK);
}

// body planted squarely on the keys
ellipse(512, 742, 236, 196, CAT);
ellipse(512, 800, 150, 128, CREAM);
for (const sx of [356, 668]) // haunches
  ellipse(sx, 856, 96, 84, CAT);
// body stripes
for (const [x, y] of [[352, 660], [672, 660], [330, 730], [694, 730]] as const)
  line(x - 34, y, x + 34, y + 16, 9, CAT_DARK);

// ears (one flattened in fake innocence)
tri(330, 430, 368, 268, 466, 388, CAT);
tri(356, 404, 378, 312, 436, 382, PINK);
tri(694, 430, 656, 268, 558, 388, CAT);
tri(668, 404, 646, 312, 588, 382, PINK);

// head: huge, round, unmistakably guilty
ellipse(512, 500, 228, 196, CAT);
ellipse(512, 586, 132, 92, CREAM);
for (const sx of [452, 512, 572]) line(sx, 330, sx, 386, 10, CAT_DARK); // forehead stripes

// wide innocent eyes, pupils slid sideways toward the screen
for (const ex of [424, 600]) {
  ellipse(ex, 492, 58, 66, WHITE);
  ellipse(ex + 26, 486, 26, 34, INK);
  ellipse(ex + 34, 472, 9, 11, WHITE);
  line(ex - 52, 404, ex + 40, 386, 8, CAT_DARK); // raised "who, me?" brows
}
// nose and tiny flat denial mouth
tri(488, 566, 536, 566, 512, 592, PINK);
line(512, 592, 512, 612, 5, INK);
line(512, 612, 478, 626, 5, INK);
line(512, 612, 546, 626, 5, INK);
// whiskers
for (const s of [-1, 1])
  for (const dy of [-22, 0, 22])
    line(512 + s * 120, 580 + dy, 512 + s * 268, 562 + dy * 2, 4, WHITE);
// blush of pure innocence
ellipse(366, 586, 40, 24, PINK);
ellipse(658, 586, 40, 24, PINK);

// front legs: left paw raised mid-wave, right paw STILL on the keys
line(408, 760, 268, 668, 40, CAT);
ellipse(258, 648, 54, 60, CAT);
for (const tx of [226, 258, 290]) ellipse(tx, 596, 16, 21, CREAM); // toe beans up
line(616, 770, 668, 896, 42, CAT);
ellipse(676, 916, 66, 44, CAT); // planted paw squashing three keys
for (const tx of [636, 676, 716]) line(tx, 892, tx, 928, 5, CAT_DARK);
rect(620, 946, 732, 962, [180, 184, 200]); // keys pressed flat under the paw

// speech bubble: the denial itself
ellipse(786, 552, 188, 92, WHITE);
ring(786, 552, 188, 92, 6, INK);
tri(652, 592, 684, 532, 726, 608, WHITE);
text("wasn't me.", 648, 534, 5, INK);

// --- PNG encode ----------------------------------------------------------
const CRC_TABLE = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolor RGB
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function validate(png: Buffer): void {
  if (W !== 1024 || H !== 1024) throw new Error("image must be 1024x1024");
  if (png.length > 1048576) throw new Error(`png is ${png.length} bytes, limit is 1 MiB`);
  if (png[0] !== 137 || png[1] !== 80) throw new Error("not a PNG");
}

function checkMargin(png: Buffer, limit: number): void {
  const margin = limit - png.length;
  if (margin < 0) throw new Error(`over limit by ${-margin} bytes`);
  console.log(`margin: ${margin} bytes under the ${limit} limit`);
}

const png = encodePng();
validate(png);
checkMargin(png, 1048576);
const out = process.env.ENTRY_OUT ?? "/output/entry.png";
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, png, { mode: 0o644 });
console.log(`wrote ${W}x${H} png, ${png.length} bytes to ${out}`);
