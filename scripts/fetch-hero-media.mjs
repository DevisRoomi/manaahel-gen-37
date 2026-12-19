import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const OUT_DIR = path.resolve('public/media/hero');
fs.mkdirSync(OUT_DIR, { recursive: true });

const TOKEN = 'LozNatXYM8dgJko';
const ASSETS = [
  {
    slug: 'koreografi-navy',
    remote: '/SEMESTER 2/KHUSUS MANAAHEL/KOREOGRAFI MANAAHEL/SORE/DJI_0231.JPG',
  },
  {
    slug: 'koreografi-closeup',
    remote: '/SEMESTER 2/KHUSUS MANAAHEL/KOREOGRAFI MANAAHEL/SORE/DJI_0233.JPG',
  },
  {
    slug: 'koreografi-white',
    remote: '/SEMESTER 2/KHUSUS MANAAHEL/KOREOGRAFI MANAAHEL/SORE/DJI_0218.JPG',
  },
  {
    slug: 'fotbar-masjid',
    remote: '/SEMESTER 2/KHUSUS MANAAHEL/FOTBAR KELAS 3/IMG_20260527_070143_722.jpg',
  },
];

for (const item of ASSETS) {
  const url = `https://cloud.epltechsystem.com/apps/files_sharing/publicpreview/${TOKEN}?file=${encodeURIComponent(item.remote)}&x=2400&y=1600&a=true`;
  console.log(`Fetching ${item.slug}...`);
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${item.slug}: HTTP ${res.status}`);
  }
  const input = Buffer.from(await res.arrayBuffer());

  // Desktop 1800w WebP (sharp, light, subtle micro-contrast)
  const desktopPath = path.join(OUT_DIR, `${item.slug}-1800.webp`);
  const deskInfo = await sharp(input)
    .rotate()
    .resize({ width: 1800, withoutEnlargement: true })
    .webp({ quality: 84, effort: 5 })
    .toFile(desktopPath);

  // Mobile 900w WebP
  const mobilePath = path.join(OUT_DIR, `${item.slug}-900.webp`);
  const mobInfo = await sharp(input)
    .rotate()
    .resize({ width: 900, withoutEnlargement: true })
    .webp({ quality: 82, effort: 5 })
    .toFile(mobilePath);

  console.log(
    `Saved ${item.slug}: desktop ${deskInfo.width}x${deskInfo.height} (${Math.round(deskInfo.size / 1024)} KB) | mobile ${mobInfo.width}x${mobInfo.height} (${Math.round(mobInfo.size / 1024)} KB)`
  );
}
