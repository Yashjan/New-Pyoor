// The site's icons, all from the ORIGINAL logo (public/brand/pyoor-logo-original.svg, unchanged:
// its own paths, clips and gradient fills; nothing redrawn or recoloured):
//   app/icon.svg               the mark (leaves + "oo"): the original's pieces that make it, as is,
//                              in a square around it with ~1.5 px padding at 16 px
//   app/favicon.ico            that mark at 16, 32 and 48 px (pixel-snapped PNGs in the ICO)
//   app/apple-icon.png         180 × 180: the full logo on ivory
//   public/icons/icon-192.png, icon-512.png, icon-maskable-512.png (the full logo inside the
//                              maskable safe zone) for app/manifest.ts
//   node tools/icons/build.mjs
import sharp from 'sharp';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = join(ROOT, 'public/brand/pyoor-logo-original.svg');
const IVORY = '#f5f1e8';
const svg = readFileSync(SRC, 'utf8');
const LOGO = { x0: 65, x1: 682, y0: 248, y1: 500 }; // the full logo's extent, viewBox units

// ---- the mark: every piece (a clipped image) overlapping its box, except the "y" beside it
const MARK = { x0: 304, x1: 553, y0: 253.5, y1: 436 }; // the leaves and "oo", in viewBox units
const pieces = [
  ...svg.matchAll(
    /<g clip-path="url\(#(clip_\d+)\)">\s*<image x="([\d.-]+)" y="([\d.-]+)" width="([\d.]+)" height="([\d.]+)"[\s\S]*?<\/g>/g,
  ),
];
const kept = pieces.filter(([, , x, y, w, h]) => {
  const [a, b, c, d] = [+x, +y, +x + +w, +y + +h];
  return a >= MARK.x0 - 10 && a < MARK.x1 && c > MARK.x0 && b < MARK.y1 && d > MARK.y0;
});
const ids = new Set(kept.map((m) => m[1]));
const clips = [...svg.matchAll(/<clipPath id="(clip_\d+)">[\s\S]*?<\/clipPath>/g)]
  .filter((m) => ids.has(m[1]))
  .map((m) => m[0]);
const side = ((MARK.x1 - MARK.x0) * 16) / 13; // 13 px of mark in 16 px: 1.5 px each side
const cx = (MARK.x0 + MARK.x1) / 2;
const cy = (MARK.y0 + MARK.y1) / 2;
const vb = [cx - side / 2, cy - side / 2, side, side].map((n) => +n.toFixed(2)).join(' ');
const mark = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" viewBox="${vb}">
<defs>
${clips.join('\n')}
</defs>
${kept.map((m) => m[0]).join('\n')}
</svg>
`;
writeFileSync(join(ROOT, 'app/icon.svg'), mark);

// ---- favicon.ico: the mark, rendered big and reduced (Lanczos), then lightly sharpened
/** The full logo, cropped to its extent, `w` px wide (rendered at ~4× and reduced). */
const fullLogo = async (w) => {
  // librsvg sizes the page from its 720pt width: measure the scale it actually rendered at
  const big = await sharp(Buffer.from(svg), {
    density: 72 * Math.sqrt((4 * w) / (LOGO.x1 - LOGO.x0)),
  })
    .png()
    .toBuffer({ resolveWithObject: true });
  const k = big.info.width / 720;
  return sharp(big.data)
    .extract({
      left: Math.floor(LOGO.x0 * k),
      top: Math.floor(LOGO.y0 * k),
      width: Math.round((LOGO.x1 - LOGO.x0) * k),
      height: Math.round((LOGO.y1 - LOGO.y0) * k),
    })
    .resize(w, null, { kernel: 'lanczos3' })
    .png()
    .toBuffer();
};
// at 16 px the mark's thin rings wash out (checked: direct, Lanczos and Mitchell renders), so
// the 16 px entry is the full logo scaled to fit, centred; 32 and 48 px are the mark
const markPng = async (s) => {
  if (s === 16) {
    const logo = await fullLogo(16);
    return sharp({
      create: { width: 16, height: 16, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([{ input: logo, gravity: 'center' }])
      .png()
      .toBuffer();
  }
  return sharp(Buffer.from(mark), { density: 288 })
    .resize(s, s, {
      kernel: 'lanczos3',
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .sharpen({ sigma: 0.4 })
    .png()
    .toBuffer();
};
const sizes = [16, 32, 48];
const pngs = await Promise.all(sizes.map(markPng));
const head = Buffer.alloc(6);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
const dir = Buffer.alloc(16 * sizes.length);
let off = 6 + dir.length;
sizes.forEach((s, i) => {
  const b = 16 * i;
  dir.writeUInt8(s, b);
  dir.writeUInt8(s, b + 1);
  dir.writeUInt16LE(1, b + 4);
  dir.writeUInt16LE(32, b + 6);
  dir.writeUInt32LE(pngs[i].length, b + 8);
  dir.writeUInt32LE(off, b + 12);
  off += pngs[i].length;
});
writeFileSync(join(ROOT, 'app/favicon.ico'), Buffer.concat([head, dir, ...pngs]));

// ---- the full logo on ivory: `fill` of the square is the logo's width (it's wide, not tall)
const full = async (size, fill, out) => {
  const logo = await fullLogo(Math.round(size * fill));
  await sharp({ create: { width: size, height: size, channels: 4, background: IVORY } })
    .composite([{ input: logo, gravity: 'center' }])
    .png()
    .toFile(out);
};
mkdirSync(join(ROOT, 'public/icons'), { recursive: true });
await full(180, 0.84, join(ROOT, 'app/apple-icon.png'));
await full(192, 0.84, join(ROOT, 'public/icons/icon-192.png'));
await full(512, 0.84, join(ROOT, 'public/icons/icon-512.png'));
// maskable: everything inside the central 80% circle (the safe zone): the logo at 62% width
await full(512, 0.62, join(ROOT, 'public/icons/icon-maskable-512.png'));
console.log(
  `app/icon.svg (${kept.length} pieces), app/favicon.ico, app/apple-icon.png, public/icons/*`,
);
