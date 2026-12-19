import fs from 'node:fs';
import path from 'node:path';

const SCRATCH_MANIFEST =
  'C:/Users/Lenovo/.gemini/antigravity/brain/9ee656f9-a442-463a-8bea-7fdb2fa96f4f/scratch/mega_manifest.json';
const GALERI_DIR = path.resolve('public/media/galeri');
const OUT_TS = path.resolve('src/data/gallery.ts');

// Surgically pruned after visual inspection of mega_sheet_01..05.jpg
const PRUNE_IDS = new Set([
  'koreo-sore-04',
  'koreo-sore-05',
  'koreo-sore-06',
  'koreo-sore-09',
  'koreo-latihan-04',
  'beres-koreo-02',
  'forum-navy-04',
  'forum-navy-08',
  'forum-navy-14',
  'tausiyah-salam-03',
  'tausiyah-salam-06',
  'halal-bihalal-04',
  'alun-terakhir-07',
  'alun-terakhir-08',
  'alun-terakhir-09',
  'alun-sem1-01',
  'alun-sem1-03',
  'alun-sem1-04',
  'alun-sem1-06',
  'alun-sem1-08',
  'bukber-pekan-02',
  'bukber-pekan-05',
  'bukber-adan-01',
  'kumpul-sem2-04',
  'kumpul-sem2-05',
  'daerah-14',
  'acara-jatim-03',
  'masro-sem1-01',
  'masro-sem1-02',
  'masro-sem1-04',
  'masro-sem2-05',
  'liga-nikon-01',
  'liga-nikon-03',
  'liga-nikon-06',
  'pb-3726-14',
  'pb-3726-22',
  'pb-3726-23',
  'pb-3726-24',
  'mading-sem2-03',
  'mading-sem2-05',
  'acad-08',
]);

// Delete pruned files from public/media/galeri so zero dead weight ships
let deletedFiles = 0;
for (const id of PRUNE_IDS) {
  for (const suffix of ['-1280.webp', '-480.webp', '-640.webp']) {
    const p = path.join(GALERI_DIR, `${id}${suffix}`);
    if (fs.existsSync(p)) {
      fs.unlinkSync(p);
      deletedFiles++;
    }
  }
}

const CATEGORY_LABELS = {
  koreografi: 'Koreografi & Formasi',
  kebersamaan: 'Forum & Kebersamaan',
  daerah: 'Potret Daerah',
  panggung: 'Panggung & Acara',
  potret: 'Photobooth & Mading',
  academy: 'Manaahel Academy',
};

// 14 flagship local gems already curated & visually verified in Phases 1-3
const FLAGSHIP = [
  {
    id: 'koreografi-navy',
    title: 'Formasi Aerial 3726 · Seragam Navy',
    category: 'koreografi',
    period: 'Semester 2 · 2026',
    location: "Lapangan Ma'had Al-Furqon, Sidayu",
    caption: 'Seluruh Angkatan 37 membentangkan identitas 37 / 26 dan MANAAHEL GENERATION dari udara.',
    src: '/media/hero/koreografi-navy-1800.webp',
    srcThumb: '/media/hero/koreografi-navy-900.webp',
    width: 1800,
    height: 1013,
    featured: true,
  },
  {
    id: 'fotbar-masjid',
    title: 'Potret Akbar di Serambi Masjid',
    category: 'koreografi',
    period: 'Semester 2 · 2026',
    location: "Masjid Jami' Al-Furqon Al-Islami",
    caption: 'Foto bersama penuh 203 anggota di tangga masjid pusat Ma’had Al-Furqon.',
    src: '/media/hero/fotbar-masjid-1800.webp',
    srcThumb: '/media/hero/fotbar-masjid-900.webp',
    width: 1800,
    height: 1200,
  },
  {
    id: 'bazaar-manaahel-03',
    title: 'Bazaar Manaahel 3726',
    category: 'panggung',
    period: 'Semester 2 · 2026',
    location: "Halaman Utama Ma'had Al-Furqon",
    caption: 'Kemeriahan Bazaar Manaahel di bawah bentangan spanduk 37 dan MANAAHEL GENERATION.',
    src: '/media/galeri/bazaar-manaahel-03-1280.webp',
    srcThumb: '/media/galeri/bazaar-manaahel-03-640.webp',
    width: 1024,
    height: 1365,
  },
  {
    id: 'koreografi-white',
    title: 'Formasi Aerial · Seragam Putih',
    category: 'koreografi',
    period: 'Semester 2 · 2026',
    location: "Lapangan Ma'had Al-Furqon",
    caption: 'Rekaman udara barisan putih bersih Angkatan 37 dalam sesi pengambilan video drone.',
    src: '/media/hero/koreografi-white-1800.webp',
    srcThumb: '/media/hero/koreografi-white-900.webp',
    width: 1800,
    height: 1013,
  },
  {
    id: 'fotbar-kelas3-02',
    title: 'Foto Bersama Kelas 3 di Depan Masjid',
    category: 'koreografi',
    period: 'Semester 2 · 2026',
    location: "Masjid Jami' Al-Furqon",
    caption: 'Kebersamaan seluruh kelas 3 di pelataran lengkung arsitektur Masjid Jami’ Al-Furqon.',
    src: '/media/galeri/fotbar-kelas3-02-1280.webp',
    srcThumb: '/media/galeri/fotbar-kelas3-02-640.webp',
    width: 1280,
    height: 720,
    featured: true,
  },
  {
    id: 'koreografi-closeup',
    title: 'Detail Formasi Koreografi 3726',
    category: 'koreografi',
    period: 'Semester 2 · 2026',
    location: "Lapangan Ma'had Al-Furqon",
    caption: 'Sudut pandang lebih dekat yang menampilkan ekspresi dan kekompakan barisan angkatan.',
    src: '/media/hero/koreografi-closeup-1800.webp',
    srcThumb: '/media/hero/koreografi-closeup-900.webp',
    width: 1800,
    height: 1013,
  },
  {
    id: 'academy-halaqah',
    title: 'Halaqah Baca Kitab Manaahel Academy',
    category: 'academy',
    period: '2025 · 2026',
    location: "Ma'had Al-Furqon Al-Islami",
    caption: 'Sesi muthala’ah dan bimbingan membaca kitab gundul bersama tim pengampu Academy.',
    src: '/media/stage2/academy-halaqah-1400.webp',
    srcThumb: '/media/stage2/academy-halaqah-760.webp',
    width: 1400,
    height: 1050,
  },
  {
    id: 'photobooth-01',
    title: 'Photobooth 3726 · Sesi Persahabatan',
    category: 'potret',
    period: 'Semester 2 · 2026',
    location: 'Studio Photobooth Manaahel 3726',
    caption: 'Tawa lepas kawan-kawan seangkatan dalam bingkai kenangan studio perpisahan.',
    src: '/media/galeri/photobooth-01-1280.webp',
    srcThumb: '/media/galeri/photobooth-01-640.webp',
    width: 1024,
    height: 1365,
  },
  {
    id: 'photobooth-02',
    title: 'Photobooth 3726 · Ekspresi Juara',
    category: 'potret',
    period: 'Semester 2 · 2026',
    location: 'Studio Photobooth Manaahel 3726',
    caption: 'Gaya ceria bersama bola, piala, dan properti kenangan di bilik foto angkatan.',
    src: '/media/galeri/photobooth-02-1280.webp',
    srcThumb: '/media/galeri/photobooth-02-640.webp',
    width: 1024,
    height: 1365,
  },
  {
    id: 'mading-kls3-02',
    title: 'Instalasi Papan Mading Malam',
    category: 'potret',
    period: 'Semester 2 · 2026',
    location: 'Koridor Kelas 3',
    caption: 'Papan mading bercahaya LED hasil tangan kreatif divisi literasi dan seni Manaahel.',
    src: '/media/galeri/mading-kls3-02-1280.webp',
    srcThumb: '/media/galeri/mading-kls3-02-640.webp',
    width: 1280,
    height: 960,
  },
  {
    id: 'liga-santri-01',
    title: 'Skuad Liga Santri Manaahel',
    category: 'panggung',
    period: 'Semester 2 · 2026',
    location: "Lapangan Olahraga Ma'had",
    caption: 'Potret tim sebelum peluit kick-off Liga Santri antar-kelas dan angkatan.',
    src: '/media/galeri/liga-santri-01-1280.webp',
    srcThumb: '/media/galeri/liga-santri-01-640.webp',
    width: 1280,
    height: 960,
  },
  {
    id: 'academy-circle',
    title: 'Lingkar Diskusi Kitab',
    category: 'academy',
    period: '2025 · 2026',
    location: "Ma'had Al-Furqon Al-Islami",
    caption: 'Kajian tatap muka sebelum materi dirangkum untuk kelas daring Manaahel Academy.',
    src: '/media/manaahel/academy-circle-1280.webp',
    srcThumb: '/media/manaahel/academy-circle-720.webp',
    width: 1280,
    height: 960,
  },
];

const raw = JSON.parse(fs.readFileSync(SCRATCH_MANIFEST, 'utf8'));
const kept = raw.filter((item) => !PRUNE_IDS.has(item.id));

// Build clean, human-readable titles (include region/class folder label when useful)
const prefixCounts = new Map();
const cleanedNew = kept.map((item) => {
  const n = (prefixCounts.get(item.titleBase) || 0) + 1;
  prefixCounts.set(item.titleBase, n);

  const parent = (item.parentName || '').trim();
  const isSpecificSub =
    parent &&
    !/^(FOTO|NIKON|SORE|PAGI \(LATIHAN\)|PHOTOBOOTH|ALUN2|BUKBER|FOTO FORUM|TAUSIYAH|BAGI|ACARA|MANAAHEL ACADEMY)/i.test(
      parent
    );

  const cleanSub = isSpecificSub
    ? parent
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase())
        .replace(/\bKls\b/g, 'Kelas')
    : '';

  const title = cleanSub
    ? `${item.titleBase} · ${cleanSub} ${String(n).padStart(2, '0')}`
    : `${item.titleBase} · ${String(n).padStart(2, '0')}`;

  return {
    id: item.id,
    title,
    category: item.category,
    period: item.period,
    location: item.location,
    caption: item.caption,
    src: item.src,
    srcThumb: item.srcThumb,
    width: item.width,
    height: item.height,
    featured:
      item.id === 'koreo-sore-02' ||
      item.id === 'daerah-05' ||
      item.id === 'halal-bihalal-01' ||
      item.id === 'rapor-akhir-01',
  };
});

// Interleave categories via round-robin so "Semua Momen" has incredible editorial variety!
const byCategory = new Map();
for (const cat of Object.keys(CATEGORY_LABELS)) byCategory.set(cat, []);
for (const p of cleanedNew) {
  byCategory.get(p.category)?.push(p);
}

const interleaved = [];
const catOrder = ['koreografi', 'daerah', 'kebersamaan', 'potret', 'panggung', 'academy'];
let added = true;
while (added) {
  added = false;
  for (const cat of catOrder) {
    const arr = byCategory.get(cat);
    if (arr && arr.length > 0) {
      interleaved.push(arr.shift());
      added = true;
    }
  }
}

const allPhotos = [...FLAGSHIP, ...interleaved].map((p, idx) => ({
  ...p,
  code: `MNHL-G${String(idx + 1).padStart(3, '0')}`,
  categoryLabel: CATEGORY_LABELS[p.category],
}));

// Verify IDs exist helper
const idSet = new Set(allPhotos.map((p) => p.id));
const pickValid = (ids) => ids.filter((id) => idSet.has(id));

// Act 1: 12 Hand-Picked Iconic Frames for Lando Norris Floating Depth Scatter
const SCATTER_IDS = pickValid([
  'koreografi-navy',
  'daerah-05',
  'pb-3726-12',
  'alun-terakhir-03',
  'tausiyah-salam-04',
  'halal-bihalal-06',
  'rapor-akhir-01',
  'masro-sem2-03',
  'koreo-latihan-02',
  'beres-koreo-04',
  'mading-sem2-01',
  'pb-3726-01',
]);

// Act 2: 32 Candid Frames for MotionSites Dual-Track Kinetic Contact-Sheet Ribbon (16 top + 16 bottom)
const RIBBON_TOP_IDS = pickValid([
  'pb-3726-03',
  'daerah-08',
  'alun-terakhir-04',
  'forum-navy-05',
  'halal-bihalal-01',
  'pb-3726-09',
  'rapor-akhir-02',
  'koreo-sore-02',
  'hadiah-mnhl-04',
  'daerah-10',
  'pb-3726-15',
  'acad-01',
  'beres-koreo-03',
  'alun-terakhir-05',
  'tausiyah-salam-07',
  'mading-sem1-03',
]);

const RIBBON_BOTTOM_IDS = pickValid([
  'daerah-09',
  'pb-3726-11',
  'koreo-latihan-05',
  'halal-bihalal-02',
  'alun-terakhir-01',
  'pb-3726-07',
  'hadiah-mnhl-05',
  'rapor-akhir-06',
  'forum-navy-12',
  'daerah-12',
  'pb-3726-19',
  'masro-sem1-03',
  'liga-nikon-04',
  'bukber-adan-03',
  'mading-sem2-06',
  'acad-04',
]);

const tsContent = `export type GalleryCategory =
  | 'koreografi'
  | 'kebersamaan'
  | 'daerah'
  | 'panggung'
  | 'potret'
  | 'academy';

export interface GalleryPhoto {
  id: string;
  code: string;
  title: string;
  category: GalleryCategory;
  categoryLabel: string;
  period: string;
  location: string;
  caption: string;
  src: string;
  srcThumb: string;
  width: number;
  height: number;
  featured?: boolean;
}

export const GALLERY_CATEGORIES: readonly { id: 'all' | GalleryCategory; label: string }[] = [
  { id: 'all', label: 'Semua Momen' },
  { id: 'koreografi', label: 'Koreografi & Formasi' },
  { id: 'daerah', label: 'Potret Daerah' },
  { id: 'kebersamaan', label: 'Forum & Kebersamaan' },
  { id: 'potret', label: 'Photobooth & Mading' },
  { id: 'panggung', label: 'Panggung & Acara' },
  { id: 'academy', label: 'Manaahel Academy' },
];

/** Act 1 (Lando Norris Floating Depth Scatter) curated iconic IDs */
export const SCATTER_IDS: readonly string[] = ${JSON.stringify(SCATTER_IDS, null, 2)};

/** Act 2 (MotionSites Dual-Track Kinetic Ribbon) curated candid strips */
export const RIBBON_TOP_IDS: readonly string[] = ${JSON.stringify(RIBBON_TOP_IDS, null, 2)};
export const RIBBON_BOTTOM_IDS: readonly string[] = ${JSON.stringify(RIBBON_BOTTOM_IDS, null, 2)};

/**
 * ${allPhotos.length} visually verified, 100% pure Angkatan 37 Manaahel Generation photographs.
 * Zero non-cohort folders, zero Nextcloud runtime dependency (local static WebP thumbnails + 1280w lightbox plates).
 */
export const GALLERY_PHOTOS: readonly GalleryPhoto[] = ${JSON.stringify(allPhotos, null, 2)};
`;

fs.writeFileSync(OUT_TS, tsContent);

const countsByCat = {};
for (const p of allPhotos) countsByCat[p.category] = (countsByCat[p.category] || 0) + 1;
console.log(`SUCCESS! Deleted ${deletedFiles} pruned files.`);
console.log(`Generated ${OUT_TS} with ${allPhotos.length} pure Angkatan 37 photos:`);
console.log(countsByCat);
console.log(`Scatter: ${SCATTER_IDS.length} | Ribbon Top: ${RIBBON_TOP_IDS.length} | Ribbon Bottom: ${RIBBON_BOTTOM_IDS.length}`);
