import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const bgPath = path.resolve('public/media/hero/koreografi-navy-1800.webp');
const outPath = path.resolve('public/og.png');

const overlaySvg = Buffer.from(`<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0A0D12" stop-opacity="0.35" />
      <stop offset="55%" stop-color="#0A0D12" stop-opacity="0.58" />
      <stop offset="100%" stop-color="#0A0D12" stop-opacity="0.92" />
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#scrim)" />
  <rect x="44" y="44" width="1112" height="542" rx="18" fill="none" stroke="#F4F2ED" stroke-opacity="0.18" stroke-width="1.5" />

  <!-- Top editorial bar -->
  <text x="80" y="96" font-family="Arial, Helvetica, sans-serif" font-size="16" font-weight="600" letter-spacing="4" fill="#D4AF62">ANGKATAN 37 · 2026</text>
  <text x="1120" y="96" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="15" letter-spacing="2" fill="#F4F2ED" fill-opacity="0.72">MA'HAD AL-FURQON AL-ISLAMI</text>

  <!-- Main Title -->
  <text x="80" y="458" font-family="Arial, Helvetica, sans-serif" font-size="74" font-weight="700" letter-spacing="-1.5" fill="#F4F2ED">Manaahel 3726</text>
  <text x="80" y="508" font-family="Georgia, serif" font-style="italic" font-size="26" fill="#F4F2ED" fill-opacity="0.88">Khayrunnasi anfa'uhum linnasi</text>
  <text x="80" y="546" font-family="Arial, Helvetica, sans-serif" font-size="17" letter-spacing="1.5" fill="#D4AF62">SROW0 · SIDAYU · GRESIK · 203 ANGGOTA</text>
</svg>`);

// Fix typo SROW0 -> SROWO cleanly
const fixedOverlay = Buffer.from(overlaySvg.toString('utf8').replace('SROW0', 'SROWO'));

await sharp(bgPath)
  .resize(1200, 630, { fit: 'cover', position: 'center' })
  .composite([{ input: fixedOverlay, top: 0, left: 0 }])
  .png({ compressionLevel: 9 })
  .toFile(outPath);

const stat = fs.statSync(outPath);
console.log(`Generated ${outPath} (${(stat.size / 1024).toFixed(1)} KB)`);
