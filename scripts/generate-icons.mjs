import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve('client/public/icons');
fs.mkdirSync(outDir, { recursive: true });

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

function png(width, height, pixels) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0;
    pixels.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

function paint(size, { padding = 0.12, dark = false, maskable = false } = {}) {
  const buf = Buffer.alloc(size * size * 4);
  const bg = dark ? [17, 20, 17, 255] : [255, 255, 255, 255];
  const border = dark ? [58, 58, 58, 255] : [224, 228, 224, 255];
  const accent = [35, 140, 63, 255];
  const safePad = maskable ? 0.18 : padding;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = (y * size + x) * 4;
      buf[i] = bg[0]; buf[i + 1] = bg[1]; buf[i + 2] = bg[2]; buf[i + 3] = bg[3];
      const edge = x < size * 0.03 || x > size * 0.97 || y < size * 0.03 || y > size * 0.97;
      if (edge && !maskable) { buf[i]=border[0]; buf[i+1]=border[1]; buf[i+2]=border[2]; }
      const px = (x / size - safePad) / (1 - safePad * 2);
      const py = (y / size - safePad) / (1 - safePad * 2);
      if (px < 0 || px > 1 || py < 0 || py > 1) continue;
      for (let b = 0; b < 2; b += 1) {
        const center = 0.34 + b * 0.22 + (py - 0.5) * 0.18;
        const w = 0.085;
        if (Math.abs(px - center) <= w && py >= 0.22 && py <= 0.78) {
          buf[i] = accent[0]; buf[i + 1] = accent[1]; buf[i + 2] = accent[2]; buf[i + 3] = accent[3];
        }
      }
    }
  }
  return buf;
}

const iconos = [
  ['icon-192.png', 192, { padding: 0.18 }],
  ['icon-512.png', 512, { padding: 0.18 }],
  ['maskable-512.png', 512, { maskable: true }],
  ['apple-touch-icon.png', 180, { padding: 0.18 }],
  ['favicon-64.png', 64, { padding: 0.16 }],
];

for (const [nombre, size, opts] of iconos) {
  fs.writeFileSync(path.join(outDir, nombre), png(size, size, paint(size, opts)));
  console.log('ok', nombre);
}
