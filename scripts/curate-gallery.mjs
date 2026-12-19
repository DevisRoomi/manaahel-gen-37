import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const TOKEN = 'LozNatXYM8dgJko';
const DAV_BASE = `https://cloud.epltechsystem.com/public.php/dav/files/${TOKEN}`;
const PREVIEW_BASE = `https://cloud.epltechsystem.com/apps/files_sharing/publicpreview/${TOKEN}`;
const OUT_DIR = path.resolve('public/media/galeri');
const SCRATCH_DIR = path.resolve(
  'C:/Users/Lenovo/.gemini/antigravity/brain/9ee656f9-a442-463a-8bea-7fdb2fa96f4f/scratch'
);
const MANIFEST_PATH = path.join(SCRATCH_DIR, 'mega_manifest.json');

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(SCRATCH_DIR, { recursive: true });

// Remove legacy non-cohort muhadhoroh-02 if still present
for (const old of ['muhadhoroh-02-1280.webp', 'muhadhoroh-02-640.webp']) {
  const p = path.join(OUT_DIR, old);
  if (fs.existsSync(p)) fs.unlinkSync(p);
}

/**
 * 100% PURE ANGKATAN 37 (KHUSUS MANAAHEL) SOURCES ONLY.
 * Zero BERSIH2 DESA, zero LOMBA MUHADHOROH, zero WISUDA PENGABDIAN, zero PROGRAM IL-MTS.
 */
const TARGETS = [
  // KOREOGRAFI & FORMASI
  {
    folder: '/SEMESTER 2/KHUSUS MANAAHEL/KOREOGRAFI MANAAHEL/SORE/',
    prefix: 'koreo-sore',
    category: 'koreografi',
    titleBase: 'Koreografi Sore 3726',
    period: 'Semester 2 · 2026',
    location: "Lapangan Ma'had Al-Furqon",
    caption: 'Momen formasi koreografi sore hari Angkatan 37 di lapangan utama Ma’had Al-Furqon.',
    count: 10,
  },
  {
    folder: '/SEMESTER 2/KHUSUS MANAAHEL/KOREOGRAFI MANAAHEL/PAGI (LATIHAN)/',
    prefix: 'koreo-latihan',
    category: 'koreografi',
    titleBase: 'Latihan Formasi Koreografi',
    period: 'Semester 2 · 2026',
    location: "Lapangan Ma'had Al-Furqon",
    caption: 'Sesi latihan pagi menyusun presisi barisan 3726 bersama seluruh anggota angkatan.',
    count: 6,
  },
  {
    folder: '/SEMESTER 2/KHUSUS MANAAHEL/BERES2 PANGGUNG KOREO/FOTO/',
    prefix: 'beres-koreo',
    category: 'koreografi',
    titleBase: 'Di Balik Panggung Koreografi',
    period: 'Semester 2 · 2026',
    location: "Ma'had Al-Furqon, Sidayu",
    caption: 'Kerja bakti tim lapangan merapikan properti dan perlengkapan usai sesi koreografi.',
    count: 5,
  },

  // FORUM & KEBERSAMAAN
  {
    folder: '/SEMESTER 1/KHUSUS MANAAHEL/FOTO FORUM MANAAHEL/',
    prefix: 'forum-navy',
    category: 'kebersamaan',
    titleBase: 'Forum Jas Navy Manaahel',
    period: 'Semester 1 · 2025',
    location: "Ma'had Al-Furqon, Sidayu",
    caption: 'Potret kekompakan Angkatan 37 mengenakan jas angkatan navy berlogo kaligrafi Kufi.',
    count: 14,
  },
  {
    folder: '/SEMESTER 2/KHUSUS MANAAHEL/TAUSIYAH UST2 KLS 3 DAN SALAM2AN/',
    prefix: 'tausiyah-salam',
    category: 'kebersamaan',
    titleBase: 'Tausiyah & Salam Perpisahan',
    period: 'Semester 2 · 2026',
    location: "Masjid & Aula Ma'had",
    caption: 'Untaian nasihat akhir para asatidzah dan salam perpisahan dalam balutan jas navy 3726.',
    count: 8,
  },
  {
    folder: '/SEMESTER 2/KHUSUS MANAAHEL/HALAL BI HALAL DAN MAKAN2/FOTO/',
    prefix: 'halal-bihalal',
    category: 'kebersamaan',
    titleBase: 'Halal bi Halal & Makan Bersama',
    period: 'Semester 2 · 2026',
    location: "Ma'had Al-Furqon, Sidayu",
    caption: 'Suasana hangat saling memaafkan dan bersantap bersama satu angkatan.',
    count: 8,
  },
  {
    folder: '/SEMESTER 2/KHUSUS MANAAHEL/ALUN2 TERAKHIR/',
    prefix: 'alun-terakhir',
    category: 'kebersamaan',
    titleBase: 'Alun-Alun Terakhir Sidayu',
    period: 'Semester 2 · 2026',
    location: 'Alun-Alun Sidayu, Gresik',
    caption: 'Kebersamaan senja terakhir di Alun-Alun Sidayu menjelang purna studi Angkatan 37.',
    count: 10,
  },
  {
    folder: '/SEMESTER 1/KHUSUS MANAAHEL/ALUN2 MANAAHEL/',
    prefix: 'alun-sem1',
    category: 'kebersamaan',
    titleBase: 'Agenda Alun-Alun Manaahel',
    period: 'Semester 1 · 2025',
    location: 'Alun-Alun Sidayu, Gresik',
    caption: 'Langkah santai dan canda tawa kebersamaan Angkatan 37 di ruang terbuka Sidayu.',
    count: 8,
  },
  {
    folder: '/SEMESTER 1/KHUSUS MANAAHEL/BUKBER PEKANAN/',
    prefix: 'bukber-pekan',
    category: 'kebersamaan',
    titleBase: 'Buka Bersama Pekanan',
    period: 'Semester 1 · 2025',
    location: "Ma'had Al-Furqon, Sidayu",
    caption: 'Hidangan sederhana penuh berkah saat berbuka puasa bersama teman seangkatan.',
    count: 6,
  },
  {
    folder: '/SEMESTER 2/KHUSUS MANAAHEL/BUKBER RUMAH ADAN/',
    prefix: 'bukber-adan',
    category: 'kebersamaan',
    titleBase: 'Silaturahmi & Bukber Angkatan',
    period: 'Semester 2 · 2026',
    location: 'Gresik, Jawa Timur',
    caption: 'Momen akrab kumpul buka bersama dan silaturahmi hangat keluarga besar Manaahel.',
    count: 4,
  },
  {
    folder: '/SEMESTER 1/KHUSUS MANAAHEL/KUMPUL MANAAHEL/',
    prefix: 'kumpul-sem1',
    category: 'kebersamaan',
    titleBase: 'Kumpul Musyawarah Manaahel',
    period: 'Semester 1 · 2025',
    location: "Ma'had Al-Furqon",
    caption: 'Forum musyawarah dan koordinasi program kerja besar Angkatan 37.',
    count: 5,
  },
  {
    folder: '/SEMESTER 2/KHUSUS MANAAHEL/KUMPUL MANAAHEL/',
    prefix: 'kumpul-sem2',
    category: 'kebersamaan',
    titleBase: 'Silaturahmi & Sharing Manaahel',
    period: 'Semester 2 · 2026',
    location: "Ma'had Al-Furqon",
    caption: 'Sesi berbagi kisah, pengalaman, dan keakraban bersama tokoh serta kakak kelas.',
    count: 5,
  },
  {
    folder: '/SEMESTER 2/KHUSUS MANAAHEL/BAGI RAPOT TERAKHIR/',
    prefix: 'rapor-akhir',
    category: 'kebersamaan',
    titleBase: 'Momen Rapor Terakhir Kelas 3',
    period: 'Semester 2 · 2026',
    location: "Kelas 3 Ma'had Al-Furqon",
    caption: 'Hari penerimaan rapor terakhir sebagai penutup perjalanan pendidikan di kelas 3.',
    count: 6,
  },

  // POTRET PER DAERAH
  {
    folder: '/SEMESTER 2/KHUSUS MANAAHEL/FOTO PER DAERAH/FOTO/',
    prefix: 'daerah',
    category: 'daerah',
    titleBase: 'Potret Kontingen Daerah',
    period: 'Semester 2 · 2026',
    location: "Ma'had Al-Furqon, Sidayu",
    caption: 'Potret kekompakan santri Angkatan 37 berdasarkan asal daerah dari seluruh nusantara.',
    count: 14,
  },
  {
    folder: '/SEMESTER 1/KHUSUS MANAAHEL/ACARA JATIM/',
    prefix: 'acara-jatim',
    category: 'daerah',
    titleBase: 'Kebersamaan Kontingen Jatim',
    period: 'Semester 1 · 2025',
    location: 'Jawa Timur',
    caption: 'Dokumentasi agenda keakraban anggota Manaahel wilayah Jawa Timur.',
    count: 4,
  },

  // PANGGUNG & ACARA
  {
    folder: '/SEMESTER 1/KHUSUS MANAAHEL/MASROHIYYAH KLS 3/',
    prefix: 'masro-sem1',
    category: 'panggung',
    titleBase: 'Teater Masrohiyyah Kelas 3',
    period: 'Semester 1 · 2025',
    location: "Panggung Utama Ma'had",
    caption: 'Penampilan drama berbahasa Arab kreatif karya santri kelas 3 Angkatan 37.',
    count: 7,
  },
  {
    folder: '/SEMESTER 2/KHUSUS MANAAHEL/MASROHIYYAH KLS 3/',
    prefix: 'masro-sem2',
    category: 'panggung',
    titleBase: 'Panggung Masrohiyyah Akhir',
    period: 'Semester 2 · 2026',
    location: "Aula Pertunjukan Ma'had",
    caption: 'Tata cahaya dan aksi panggung pementasan teater bahasa Arab semester akhir.',
    count: 5,
  },
  {
    folder: '/SEMESTER 2/KHUSUS MANAAHEL/BAGI HADIAH MANAAHEL/',
    prefix: 'hadiah-mnhl',
    category: 'panggung',
    titleBase: 'Apresiasi Manaahel Competition',
    period: 'Semester 2 · 2026',
    location: "Panggung Utama Ma'had",
    caption: 'Penyerahan trofi dan penghargaan bagi para juara perlombaan internal Manaahel.',
    count: 8,
  },
  {
    folder: '/SEMESTER 2/KHUSUS MANAAHEL/LIGA SANTRI/NIKON/',
    prefix: 'liga-nikon',
    category: 'panggung',
    titleBase: 'Aksi Liga Santri Manaahel',
    period: 'Semester 2 · 2026',
    location: "Lapangan Olahraga Ma'had",
    caption: 'Semangat sportivitas dan dukungan riuh antar-kelas dalam turnamen Liga Santri.',
    count: 6,
  },

  // PHOTOBOOTH & MADING
  {
    folder: '/SEMESTER 2/KHUSUS MANAAHEL/PHOTOBOOTH MANAAHEL 3726/',
    prefix: 'pb-3726',
    category: 'potret',
    titleBase: 'Photobooth Manaahel 3726',
    period: 'Semester 2 · 2026',
    location: 'Studio Photobooth 3726',
    caption: 'Ekspresi persahabatan kawan-kawan Angkatan 37 di bilik foto kenangan perpisahan.',
    count: 24,
  },
  {
    folder: '/SEMESTER 2/KHUSUS MANAAHEL/MADING KLS 3/',
    prefix: 'mading-sem2',
    category: 'potret',
    titleBase: 'Karya Mading Kelas 3',
    period: 'Semester 2 · 2026',
    location: 'Koridor Kelas 3 Al-Furqon',
    caption: 'Kreasi majalah dinding, kaligrafi, dan papan literasi buatan kelas 3 Angkatan 37.',
    count: 7,
  },
  {
    folder: '/SEMESTER 1/KHUSUS MANAAHEL/MADING KLS 3/',
    prefix: 'mading-sem1',
    category: 'potret',
    titleBase: 'Pameran Mading Semester 1',
    period: 'Semester 1 · 2025',
    location: 'Koridor Kelas 3 Al-Furqon',
    caption: 'Kolaborasi literasi dan desain visual papan mading kelas 3 di awal tahun ajaran.',
    count: 4,
  },

  // MANAAHEL ACADEMY
  {
    folder: '/SEMESTER 1/KHUSUS MANAAHEL/MANAAHEL ACADEMY/',
    prefix: 'acad',
    category: 'academy',
    titleBase: 'Sesi Manaahel Academy',
    period: '2025 · 2026',
    location: "Ma'had Al-Furqon Al-Islami",
    caption: 'Dokumentasi kelas bimbingan Bahasa Arab, nahwu-sharaf, dan baca kitab Manaahel Academy.',
    count: 8,
  },
];

async function propfind(relPath) {
  const res = await fetch(DAV_BASE + encodeURI(relPath), {
    method: 'PROPFIND',
    headers: { Depth: '1' },
  });
  if (!res.ok) return [];
  const xml = await res.text();
  return [...xml.matchAll(/<d:href>([^<]+)<\/d:href>/g)]
    .map((m) => decodeURIComponent(m[1]).replace(`/public.php/dav/files/${TOKEN}`, ''))
    .slice(1);
}

async function collectImages(folderPath, depth = 0, maxDepth = 2) {
  const items = await propfind(folderPath);
  const imgs = [];
  const subdirs = [];
  for (const item of items) {
    if (item.endsWith('/')) {
      const lower = item.toLowerCase();
      if (!lower.includes('/video/') && !lower.includes('/random/')) {
        subdirs.push(item);
      }
    } else if (/\.(jpe?g|png|webp)$/i.test(item)) {
      imgs.push(item);
    }
  }
  if (imgs.length < 12 && depth < maxDepth && subdirs.length > 0) {
    // Round-robin pick from subdirectories for maximum class/region variety!
    const buckets = [];
    for (const sd of subdirs.slice(0, 12)) {
      const nested = await collectImages(sd, depth + 1, maxDepth);
      if (nested.length > 0) buckets.push(nested);
    }
    const maxLen = Math.max(0, ...buckets.map((b) => b.length));
    for (let i = 0; i < maxLen; i++) {
      for (const b of buckets) {
        if (b[i]) imgs.push(b[i]);
      }
    }
  }
  return imgs;
}

function pickEvenly(arr, n) {
  if (arr.length <= n) return arr;
  const out = [];
  const step = arr.length / n;
  for (let i = 0; i < n; i++) {
    const idx = Math.floor((i + 0.5) * step);
    out.push(arr[Math.min(idx, arr.length - 1)]);
  }
  return [...new Set(out)];
}

async function downloadPreview(filePath, retries = 2) {
  const url = `${PREVIEW_BASE}?file=${encodeURIComponent(filePath)}&x=1440&y=1200&a=true`;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(25000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('image')) throw new Error(`Not image (${ct})`);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
}

async function runPool(tasks, concurrency = 8) {
  const results = [];
  let idx = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (idx < tasks.length) {
      const myIdx = idx++;
      results[myIdx] = await tasks[myIdx]();
    }
  });
  await Promise.all(workers);
  return results;
}

// 1. Scan all folders and build download jobs
const jobs = [];
for (const target of TARGETS) {
  process.stdout.write(`Scanning ${target.folder} ... `);
  try {
    const allImgs = await collectImages(target.folder);
    const chosen = pickEvenly(allImgs, target.count);
    console.log(`${allImgs.length} found -> picking ${chosen.length}`);
    chosen.forEach((imgPath, i) => {
      const slug = `${target.prefix}-${String(i + 1).padStart(2, '0')}`;
      // Extract meaningful subfolder label if any (e.g., KELAS 3A, JABODETABEK, etc.)
      const parts = imgPath.split('/').filter(Boolean);
      const parentName = parts.length >= 2 ? parts[parts.length - 2] : '';
      jobs.push({ target, imgPath, slug, seq: i + 1, total: chosen.length, parentName });
    });
  } catch (err) {
    console.log(`ERROR: ${err.message}`);
  }
}

console.log(`\nTotal download jobs queued: ${jobs.length}. Processing with concurrency=8...\n`);

let doneCount = 0;
const manifestRaw = await runPool(
  jobs.map((job) => async () => {
    const out1280 = path.join(OUT_DIR, `${job.slug}-1280.webp`);
    const out480 = path.join(OUT_DIR, `${job.slug}-480.webp`);
    try {
      let width = 0;
      let height = 0;
      let bytes1280 = 0;
      let bytes480 = 0;

      // Skip re-download if both files already exist and are valid
      if (fs.existsSync(out1280) && fs.existsSync(out480)) {
        const meta = await sharp(out1280).metadata();
        width = meta.width || 1280;
        height = meta.height || 960;
        bytes1280 = fs.statSync(out1280).size;
        bytes480 = fs.statSync(out480).size;
      } else {
        const buf = await downloadPreview(job.imgPath);
        const meta = await sharp(buf).rotate().metadata();
        if (!meta.width || !meta.height || meta.width < 360) {
          return null;
        }
        // Quick brightness check to skip pitch-black frames!
        const stats = await sharp(buf).resize(64, 64, { fit: 'cover' }).stats();
        const avgLuma =
          0.299 * stats.channels[0].mean +
          0.587 * stats.channels[1].mean +
          0.114 * stats.channels[2].mean;
        if (avgLuma < 24) {
          console.log(`  [SKIP DARK luma=${avgLuma.toFixed(0)}] ${job.slug}`);
          return null;
        }

        const r1280 = await sharp(buf)
          .rotate()
          .resize({ width: 1280, withoutEnlargement: true })
          .webp({ quality: 78 })
          .toFile(out1280);
        const r480 = await sharp(buf)
          .rotate()
          .resize({ width: 480, withoutEnlargement: true })
          .webp({ quality: 74 })
          .toFile(out480);

        width = r1280.width;
        height = r1280.height;
        bytes1280 = r1280.size;
        bytes480 = r480.size;
      }

      doneCount++;
      if (doneCount % 20 === 0 || doneCount === jobs.length) {
        console.log(`  Progress: ${doneCount}/${jobs.length} processed...`);
      }

      return {
        id: job.slug,
        category: job.target.category,
        titleBase: job.target.titleBase,
        parentName: job.parentName,
        period: job.target.period,
        location: job.target.location,
        caption: job.target.caption,
        src: `/media/galeri/${job.slug}-1280.webp`,
        srcThumb: `/media/galeri/${job.slug}-480.webp`,
        width,
        height,
        bytes1280,
        bytes480,
        source: job.imgPath,
      };
    } catch (err) {
      console.log(`  [FAIL] ${job.slug}: ${err.message}`);
      return null;
    }
  }),
  8
);

const manifest = manifestRaw.filter(Boolean);
fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));

const total1280 = manifest.reduce((a, m) => a + m.bytes1280, 0) / (1024 * 1024);
const total480 = manifest.reduce((a, m) => a + m.bytes480, 0) / (1024 * 1024);
console.log(
  `\nCURATION COMPLETE: ${manifest.length} photos (${total1280.toFixed(2)} MB 1280w + ${total480.toFixed(2)} MB 480w = ${(total1280 + total480).toFixed(2)} MB total).`
);

// 2. Build visual contact sheets (36 tiles per sheet: 6 cols x 6 rows) for visual QA!
const COLS = 6;
const ROWS = 6;
const PER_SHEET = COLS * ROWS;
const TILE_W = 240;
const TILE_H = 180;
const LABEL_H = 26;
const CELL_H = TILE_H + LABEL_H;

const sheetCount = Math.ceil(manifest.length / PER_SHEET);
for (let s = 0; s < sheetCount; s++) {
  const slice = manifest.slice(s * PER_SHEET, (s + 1) * PER_SHEET);
  const composites = [];
  for (let i = 0; i < slice.length; i++) {
    const item = slice[i];
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const thumbPath = path.join(OUT_DIR, `${item.id}-480.webp`);
    const tileBuf = await sharp(thumbPath)
      .resize(TILE_W - 8, TILE_H - 8, { fit: 'cover', position: 'attention' })
      .toBuffer();

    const safeLabel = `${item.id}`.replace(/[<>&'"]/g, '');
    const labelSvg = Buffer.from(
      `<svg width="${TILE_W}" height="${LABEL_H}" xmlns="http://www.w3.org/2000/svg">
        <rect width="${TILE_W}" height="${LABEL_H}" fill="#14171c"/>
        <text x="8" y="17" font-family="Arial, sans-serif" font-size="13" fill="#f2f0ea">${safeLabel}</text>
      </svg>`
    );

    composites.push({ input: tileBuf, left: col * TILE_W + 4, top: row * CELL_H + 4 });
    composites.push({ input: labelSvg, left: col * TILE_W, top: row * CELL_H + TILE_H });
  }

  const outSheet = path.join(SCRATCH_DIR, `mega_sheet_${String(s + 1).padStart(2, '0')}.jpg`);
  await sharp({
    create: {
      width: COLS * TILE_W,
      height: Math.ceil(slice.length / COLS) * CELL_H,
      channels: 3,
      background: { r: 20, g: 23, b: 28 },
    },
  })
    .composite(composites)
    .jpeg({ quality: 82 })
    .toFile(outSheet);
  console.log(`Generated contact sheet: ${outSheet}`);
}
