export type KaryaCategory =
  | 'desain'
  | 'foto'
  | 'kaligrafi'
  | 'tulisan'
  | 'video'
  | 'teknologi';

export interface KaryaItem {
  id: string;
  title: string;
  creator: string;
  category: KaryaCategory;
  categoryLabel: string;
  year: string;
  summary: string;
  story: string;
  image: string;
  imageMobile: string;
  aspect: 'landscape' | 'portrait' | 'wide';
  externalUrl?: string;
  externalLabel?: string;
}

export const KARYA_CATEGORIES: readonly { id: 'all' | KaryaCategory; label: string }[] = [
  { id: 'all', label: 'Semua Karya' },
  { id: 'desain', label: 'Desain' },
  { id: 'foto', label: 'Fotografi' },
  { id: 'kaligrafi', label: 'Kaligrafi' },
  { id: 'tulisan', label: 'Tulisan' },
  { id: 'video', label: 'Video' },
  { id: 'teknologi', label: 'Teknologi' },
];

export const KARYA_WORKS: readonly KaryaItem[] = [
  {
    id: 'karya-kufi-mnhl',
    title: 'Identitas Kaligrafi Kufi MNHL. 3726',
    creator: 'Tim Kreatif Manaahel 37',
    category: 'kaligrafi',
    categoryLabel: 'Kaligrafi',
    year: '2026',
    summary:
      'Konstruksi geometris kaligrafi Kufi Murabba dari lafaz "مناهل" yang menjadi tanda resmi Angkatan 37 di setiap atribut, spanduk, dan publikasi digital.',
    story:
      'Dirancang dengan proporsi garis lurus dan sudut 45 derajat agar mudah dibaca dari jarak jauh maupun dicetak kecil sebagai emblem. Tiga batang vertikal melambangkan keteguhan ilmu, amal, dan ukhuwah.',
    image: '/media/market/tee-black-1200.webp',
    imageMobile: '/media/market/tee-black-720.webp',
    aspect: 'landscape',
    externalUrl: 'https://www.instagram.com/manaahelofficial/',
    externalLabel: 'Lihat publikasi @manaahelofficial',
  },
  {
    id: 'karya-aerial-3726',
    title: 'Formasi Aerial Koreografi 3726',
    creator: 'Tim Media & Drone Angkatan 37',
    category: 'foto',
    categoryLabel: 'Fotografi',
    year: '2026',
    summary:
      'Dokumentasi udara 203 santri membentuk konfigurasi penuh Angkatan 37 bersama bentangan banner MANAAHEL GENERATION di lapangan Ma’had.',
    story:
      'Diambil menggunakan drone di pagi hari agar bayangan seragam rapi dan kontras seragam navy tetap tajam. Menjadi foto penanda utama seluruh generasi 2026.',
    image: '/media/hero/koreografi-navy-1800.webp',
    imageMobile: '/media/hero/koreografi-navy-900.webp',
    aspect: 'wide',
    externalUrl: 'https://drive.google.com/drive/folders/1mSIarU9AB_AoUP46Dq7UkskM-vPrjJ6Q',
    externalLabel: 'Buka Arsip Google Drive',
  },
  {
    id: 'karya-mts-grafis',
    title: 'Tipografi Vertikal MTS Thirty Seven',
    creator: 'Desain Merchandise Manaahel',
    category: 'desain',
    categoryLabel: 'Desain',
    year: '2026',
    summary:
      'Eksplorasi huruf vertikal kontras tinggi memadukan siluet santri dan arsitektur pesantren untuk edisi khusus tumbler Angkatan 37.',
    story:
      'Mengolah tipografi balok memanjang yang membungkus silinder hitam doff tanpa kehilangan keterbacaan tulisan MTS, THIRTY SEVEN, dan MANAAHEL.',
    image: '/media/market/tumbler-mts37-1200.webp',
    imageMobile: '/media/market/tumbler-mts37-720.webp',
    aspect: 'portrait',
  },
  {
    id: 'karya-dakwah-arab',
    title: 'Seri Tulisan & Poster "Kenapa sih Harus Bahasa Arab?"',
    creator: 'Tim Konten Manaahel Academy',
    category: 'tulisan',
    categoryLabel: 'Tulisan',
    year: '2026',
    summary:
      'Serial 8 catatan ringkas tentang urgensi bahasa Arab sebagai kunci memahami Al-Qur’an, hadits, dan warisan kitab para ulama.',
    story:
      'Ditulis dengan bahasa yang ringan dan dekat dengan keseharian santri agar dapat dibagikan kembali di ruang digital sebagai bagian dari dakwah Manaahel Academy.',
    image: '/media/stage2/academy-halaqah-1400.webp',
    imageMobile: '/media/stage2/academy-halaqah-760.webp',
    aspect: 'landscape',
    externalUrl: 'https://www.instagram.com/manaahel.academy/',
    externalLabel: 'Baca di @manaahel.academy',
  },
  {
    id: 'karya-photobooth-3726',
    title: 'Seri Potret Studio Photobooth 3726',
    creator: 'Divisi Dokumentasi Manaahel',
    category: 'foto',
    categoryLabel: 'Fotografi',
    year: '2026',
    summary:
      'Ratusan bingkai potret hangat dan spontan dari sesi Photobooth Manaahel 3726 yang merekam ekspresi tulus menjelang hari perpisahan.',
    story:
      'Disusun sebagai kenangan visual yang merangkum setiap kelompok kamar, daerah, dan persahabatan kecil selama bertahun-tahun di Sidayu.',
    image: '/media/manaahel/photobooth-3726-1280.webp',
    imageMobile: '/media/manaahel/photobooth-3726-720.webp',
    aspect: 'landscape',
  },
  {
    id: 'karya-web-monograf',
    title: 'Monograf Digital Manaahel Generation 3726',
    creator: 'Abu Devis Jalaluddin Rumi',
    category: 'teknologi',
    categoryLabel: 'Teknologi',
    year: '2026',
    summary:
      'Perancangan dan rekayasa website resmi Angkatan 37 bergaya editorial minimalis Swiss-Kufic dengan motion parallax, prasasti 203 nama, dan arsitektur nol biaya.',
    story:
      'Dibangun menggunakan Astro statis, GSAP ScrollTrigger, Lenis smooth scroll, serta optimasi aset WebP lokal agar tetap cepat dan kebal gangguan server eksternal.',
    image: '/media/hero/fotbar-masjid-1800.webp',
    imageMobile: '/media/hero/fotbar-masjid-900.webp',
    aspect: 'landscape',
  },
];
