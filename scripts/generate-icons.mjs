import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outputDirectory = path.resolve('assets');
fs.mkdirSync(outputDirectory, { recursive: true });

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let value = n;
  for (let bit = 0; bit < 8; bit += 1) value = (value & 1) ? (0xedb88320 ^ (value >>> 1)) : (value >>> 1);
  crcTable[n] = value >>> 0;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const name = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

function pointSegmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared));
  const x = ax + t * dx;
  const y = ay + t * dy;
  return Math.hypot(px - x, py - y);
}

function renderIcon(size) {
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  const scale = size;
  const radius = size * 0.21;
  const margin = size * 0.035;
  const left = margin, top = margin, right = size - margin, bottom = size - margin;

  for (let y = 0; y < size; y += 1) {
    const row = y * (stride + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x += 1) {
      const px = x + 0.5, py = y + 0.5;
      const qx = Math.max(left + radius, Math.min(right - radius, px));
      const qy = Math.max(top + radius, Math.min(bottom - radius, py));
      const inside = Math.hypot(px - qx, py - qy) <= radius;
      if (!inside) continue;

      const t = Math.max(0, Math.min(1, (px + py) / (2 * size)));
      let red = Math.round(72 - 28 * t);
      let green = Math.round(48 - 18 * t);
      let blue = Math.round(126 + 34 * t);
      let alpha = 255;

      const nx = px / scale;
      const ny = py / scale;
      const leftStroke = pointSegmentDistance(nx, ny, 0.31, 0.27, 0.49, 0.72);
      const rightStroke = pointSegmentDistance(nx, ny, 0.69, 0.27, 0.49, 0.72);
      const strokeWidth = 0.067;
      if (leftStroke < strokeWidth || rightStroke < strokeWidth) {
        red = 249; green = 244; blue = 255;
      }

      const sparkleX = Math.abs(nx - 0.76);
      const sparkleY = Math.abs(ny - 0.19);
      if (sparkleX + sparkleY * 0.82 < 0.055 && sparkleX + sparkleY > 0.012) {
        red = 220; green = 204; blue = 255;
      }

      const offset = row + 1 + x * 4;
      raw[offset] = red;
      raw[offset + 1] = green;
      raw[offset + 2] = blue;
      raw[offset + 3] = alpha;
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

function makeIco(png) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  const entry = Buffer.alloc(16);
  entry[0] = 0;
  entry[1] = 0;
  entry[2] = 0;
  entry[3] = 0;
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(png.length, 8);
  entry.writeUInt32LE(22, 12);
  return Buffer.concat([header, entry, png]);
}

function makeIcns(png) {
  const chunkHeader = Buffer.alloc(8);
  chunkHeader.write('ic09', 0, 'ascii');
  chunkHeader.writeUInt32BE(png.length + 8, 4);
  const totalLength = Buffer.alloc(8);
  totalLength.write('icns', 0, 'ascii');
  totalLength.writeUInt32BE(png.length + 16, 4);
  return Buffer.concat([totalLength, chunkHeader, png]);
}

const icon512 = renderIcon(512);
const icon256 = renderIcon(256);
fs.writeFileSync(path.join(outputDirectory, 'icon.png'), icon512);
fs.writeFileSync(path.join(outputDirectory, 'icon.ico'), makeIco(icon256));
fs.writeFileSync(path.join(outputDirectory, 'icon.icns'), makeIcns(icon512));
process.stdout.write('Generated HeyVex PNG, ICO, and ICNS icons.\n');
