// docs/icons-preview.png: every icon at its real size (and the small ones also 4× nearest-
// neighbour, to judge the pixels), on a light row and a dark row.
//   node tools/icons/preview.mjs
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ico = readFileSync(join(ROOT, 'app/favicon.ico'));
const fromIco = (i) => {
  const b = 6 + 16 * i;
  return ico.subarray(ico.readUInt32LE(b + 12), ico.readUInt32LE(b + 12) + ico.readUInt32LE(b + 8));
};
const items = [
  ['ico 16', fromIco(0), 16],
  ['ico 16 ×4', fromIco(0), 64, true],
  ['ico 32', fromIco(1), 32],
  ['ico 32 ×4', fromIco(1), 128, true],
  ['ico 48', fromIco(2), 48],
  ['icon.svg', readFileSync(join(ROOT, 'app/icon.svg')), 128],
  ['apple 180', readFileSync(join(ROOT, 'app/apple-icon.png')), 180],
  ['192', readFileSync(join(ROOT, 'public/icons/icon-192.png')), 192],
  ['512', readFileSync(join(ROOT, 'public/icons/icon-512.png')), 512],
  [
    'maskable 512',
    readFileSync(join(ROOT, 'public/icons/icon-maskable-512.png')),
    512,
    false,
    true,
  ],
];
const GAP = 40;
const ROW = 512 + 90;
const width = items.reduce((a, [, , s]) => a + s + GAP, GAP);
const label = (t, x, y, fill) =>
  `<text x="${x}" y="${y}" font-family="sans-serif" font-size="18" fill="${fill}">${t}</text>`;
const layers = [];
let svgText = '';
for (const [r, bg, fg] of [
  [0, '#ffffff', '#333'],
  [1, '#1b1b1f', '#ddd'],
]) {
  let x = GAP;
  for (const [name, buf, s, nearest, mask] of items) {
    const top = r * ROW + 30;
    let img = sharp(buf, { density: 300 }).resize(s, s, nearest ? { kernel: 'nearest' } : {});
    let input = await img.png().toBuffer();
    if (mask) {
      // the maskable icon as a launcher shows it: the central 80% circle
      const circle = Buffer.from(
        `<svg width="${s}" height="${s}"><circle cx="${s / 2}" cy="${s / 2}" r="${s * 0.4}"/></svg>`,
      );
      input = await sharp(input)
        .composite([{ input: circle, blend: 'dest-in' }])
        .png()
        .toBuffer();
    }
    layers.push({ input, left: x, top });
    svgText += label(name, x, top + s + 28, fg);
    x += s + GAP;
  }
  layers.unshift({
    input: await sharp({ create: { width, height: ROW, channels: 4, background: bg } })
      .png()
      .toBuffer(),
    left: 0,
    top: r * ROW,
  });
}
const H = ROW * 2;
layers.push({
  input: Buffer.from(`<svg width="${width}" height="${H}">${svgText}</svg>`),
  left: 0,
  top: 0,
});
await sharp({ create: { width, height: H, channels: 4, background: '#fff' } })
  .composite(layers)
  .png()
  .toFile(join(ROOT, 'docs/icons-preview.png'));
console.log('docs/icons-preview.png');
