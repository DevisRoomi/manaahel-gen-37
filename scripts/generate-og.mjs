import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const outPath = path.resolve('public/og.png');

/**
 * Aesthetic Obsidian-Minimalist logo-only Open Graph image (1200x630)
 * Crafted directly from the canonical geometric Kufi vector paths of Manaahel Generation.
 */
const svg = `<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="glow" cx="50%" cy="44%" r="52%">
      <stop offset="0%" stop-color="#19253D" stop-opacity="0.58" />
      <stop offset="52%" stop-color="#0E1219" stop-opacity="0.32" />
      <stop offset="100%" stop-color="#0B0E11" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="goldAura" cx="50%" cy="38%" r="28%">
      <stop offset="0%" stop-color="#C69E4E" stop-opacity="0.16" />
      <stop offset="100%" stop-color="#C69E4E" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0F1318" />
      <stop offset="50%" stop-color="#0B0E11" />
      <stop offset="100%" stop-color="#080A0D" />
    </linearGradient>
    <linearGradient id="goldGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E2C37E" />
      <stop offset="100%" stop-color="#B88E3F" />
    </linearGradient>
    <linearGradient id="hairline" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#C69E4E" stop-opacity="0" />
      <stop offset="50%" stop-color="#C69E4E" stop-opacity="0.55" />
      <stop offset="100%" stop-color="#C69E4E" stop-opacity="0" />
    </linearGradient>
  </defs>

  <!-- Deep Obsidian Ground -->
  <rect width="1200" height="630" fill="url(#bg)" />
  <rect width="1200" height="630" fill="url(#glow)" />
  <rect width="1200" height="630" fill="url(#goldAura)" />

  <!-- Subtle architectural Swiss hairlines & corner registration ticks -->
  <rect x="44" y="44" width="1112" height="542" fill="none" stroke="#F4F2ED" stroke-opacity="0.10" stroke-width="1" />
  <g stroke="#C69E4E" stroke-opacity="0.62" stroke-width="1.5" fill="none">
    <path d="M 44 64 L 44 44 L 64 44" />
    <path d="M 1136 44 L 1156 44 L 1156 64" />
    <path d="M 44 566 L 44 586 L 64 586" />
    <path d="M 1136 586 L 1156 586 L 1156 566" />
  </g>

  <!-- Whispered top editorial labels -->
  <text x="80" y="92" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="600" letter-spacing="4.2" fill="#C69E4E" fill-opacity="0.9">ANGKATAN 37</text>
  <text x="1120" y="92" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="500" letter-spacing="3.2" fill="#F4F2ED" fill-opacity="0.5">3726</text>

  <!-- Canonical Kufi Mark (centered, scaled 1.24x: 154x242 -> ~191x300) -->
  <g transform="translate(504, 102) scale(1.24)" fill="none">
    <g stroke="#F6F6F3" stroke-width="8.2" stroke-linejoin="miter" stroke-miterlimit="6" stroke-linecap="square">
      <path d="M 110 124 L 110 101 L 143 133 L 131 145 L 110 124" />
      <path d="M 131 145 L 142 156 L 129 169 L 111 151" />
      <path d="M 129 169 L 142 182 L 130 194 L 83 147 L 83 18" />
      <path d="M 52 195 L 81 166 L 119 204 L 92 231 L 63 202 L 81 184 L 99 202 L 70 231 L 41 202 L 29 214 L 13 198 L 66 145 L 66 44" />
      <path d="M 26 185 L 10 169 L 47.5 131.5 L 47.5 70" />
    </g>
    <g fill="url(#goldGrad)">
      <polygon points="100,133 107,140 100,147 93,140" />
      <polygon points="83,2.5 91.5,11 83,19.5 74.5,11" />
      <polygon points="66,29.5 74.5,38 66,46.5 57.5,38" />
    </g>
  </g>

  <!-- Minimal hairline divider -->
  <line x1="420" y1="440" x2="780" y2="440" stroke="url(#hairline)" stroke-width="1" />

  <!-- Refined Wordmark -->
  <text x="600" y="492" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="40" font-weight="600" letter-spacing="11" fill="#F6F6F3">MANAAHEL</text>
  <text x="600" y="528" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="14" font-weight="500" letter-spacing="6.5" fill="#C69E4E" fill-opacity="0.92">GENERATION · 3726</text>

  <!-- Whispered bottom domain -->
  <text x="600" y="568" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="12" letter-spacing="3.5" fill="#F4F2ED" fill-opacity="0.38">MANAAHEL.MY.ID</text>
</svg>`;

await sharp(Buffer.from(svg))
  .png({ compressionLevel: 9 })
  .toFile(outPath);

const stat = fs.statSync(outPath);
console.log(`Generated ${outPath} (${(stat.size / 1024).toFixed(1)} KB)`);
