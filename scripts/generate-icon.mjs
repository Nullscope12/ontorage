import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(__dirname, '..', 'build', 'icon.png');
fs.mkdirSync(path.dirname(OUT), { recursive: true });

const W = 512;
const H = 512;
const buf = Buffer.alloc(W * H * 4);

function crc32(data) {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    c ^= data[i];
    for (let k = 0; k < 8; k += 1) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function inRoundedRect(x, y, rx, ry, rw, rh, rad) {
  const cx = Math.max(rx + rad, Math.min(x, rx + rw - rad));
  const cy = Math.max(ry + rad, Math.min(y, ry + rh - rad));
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= rad * rad;
}

function inTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const area = (x1, y1, x2, y2, x3, y3) =>
    (x1 - x3) * (y2 - y3) - (x2 - x3) * (y1 - y3);
  const d1 = area(px, py, ax, ay, bx, by);
  const d2 = area(px, py, bx, by, cx, cy);
  const d3 = area(px, py, cx, cy, ax, ay);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

// Draw 4x supersampled crisp geometric Ontorage icon
const samples = [
  [-0.25, -0.25],
  [0.25, -0.25],
  [-0.25, 0.25],
  [0.25, 0.25],
];

function sampleColor(x, y) {
  // Background squircle: warm amber gradient (#F0B85A -> #D4902F)
  if (!inRoundedRect(x, y, 28, 28, 456, 456, 114)) {
    return [0, 0, 0, 0];
  }
  const t = Math.max(0, Math.min(1, (x + y) / (W + H)));
  let r = Math.round(240 - 28 * t);
  let g = Math.round(184 - 40 * t);
  let b = Math.round(90 - 42 * t);

  // Subtle top highlight bevel
  if (!inRoundedRect(x, y, 36, 36, 440, 440, 108)) {
    r = Math.min(255, r + 14);
    g = Math.min(255, g + 12);
    b = Math.min(255, b + 8);
  }

  // Dark obsidian marks (matches OntorageLogo SVG)
  const ink = [26, 20, 10, 255];
  // Top-left page block
  if (inRoundedRect(x, y, 120, 128, 162, 162, 34)) return ink;
  // Right play triangle
  if (inTriangle(x, y, 314, 158, 404, 210, 314, 262)) return ink;
  // Bottom bar (blended slightly softer)
  if (inRoundedRect(x, y, 120, 326, 280, 52, 26)) {
    return [
      Math.round(r * 0.35 + ink[0] * 0.65),
      Math.round(g * 0.35 + ink[1] * 0.65),
      Math.round(b * 0.35 + ink[2] * 0.65),
      255,
    ];
  }

  return [r, g, b, 255];
}

for (let y = 0; y < H; y += 1) {
  for (let x = 0; x < W; x += 1) {
    let ar = 0, ag = 0, ab = 0, aa = 0;
    for (const [ox, oy] of samples) {
      const [r, g, b, a] = sampleColor(x + ox, y + oy);
      ar += r * (a / 255);
      ag += g * (a / 255);
      ab += b * (a / 255);
      aa += a;
    }
    const fa = Math.round(aa / samples.length);
    const idx = (y * W + x) * 4;
    if (fa > 0) {
      const weight = aa / 255;
      buf[idx] = Math.round(ar / weight);
      buf[idx + 1] = Math.round(ag / weight);
      buf[idx + 2] = Math.round(ab / weight);
      buf[idx + 3] = fa;
    }
  }
}

const rawRows = Buffer.alloc(H * (1 + W * 4));
for (let y = 0; y < H; y += 1) {
  rawRows[y * (1 + W * 4)] = 0;
  buf.copy(rawRows, y * (1 + W * 4) + 1, y * W * 4, (y + 1) * W * 4);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  pngChunk('IHDR', ihdr),
  pngChunk('IDAT', zlib.deflateSync(rawRows, { level: 9 })),
  pngChunk('IEND', Buffer.alloc(0)),
]);

fs.writeFileSync(OUT, png);
console.log(`Generated ${OUT} (${png.length} bytes)`);
