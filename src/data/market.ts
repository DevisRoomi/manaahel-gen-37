export interface MarketColorway {
  id: string;
  label: string;
  swatch: string;
  image: string;
  imageMobile: string;
}

export interface MarketProduct {
  code: string;
  slug: string;
  category: 'apparel' | 'drinkware' | 'bundling';
  categoryLabel: string;
  badge: string;
  title: string;
  subtitle: string;
  price: number;
  priceLabel: string;
  description: string;
  specs: readonly string[];
  sizes: readonly string[];
  colorways: readonly MarketColorway[];
  waPrompt: string;
}

export const MARKET_PRODUCTS: readonly MarketProduct[] = [
  {
    code: 'MNHL-01',
    slug: 'boxy-tee-manaahel-3726',
    category: 'apparel',
    categoryLabel: 'Apparel',
    badge: 'Pre-Order · Official Drop',
    title: 'Boxy-Fit Oversize Tee 3726',
    subtitle: 'Potongan boxy heavyweight dengan logo Kufi Manaahel minimalis.',
    price: 135000,
    priceLabel: 'Rp 135.000',
    description:
      'Kaos potongan boxy-fit modern berbahan katun combed heavyweight yang jatuh rapi. Hadir dalam dua pilihan warna esensial (Putih Kertas & Hitam Obsidian) dengan cetakan logo kaligrafi Kufi Manaahel yang bersih dan tenang.',
    specs: [
      'Cotton Combed 24s Heavyweight · Potongan Boxy Oversize',
      'Sablon presisi logo Kufi Manaahel & detail 3726',
      'Tersedia varian Putih Kertas dan Hitam Obsidian',
    ],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colorways: [
      {
        id: 'putih',
        label: 'Putih Kertas',
        swatch: '#F4F4F0',
        image: '/media/market/tee-white-1200.webp',
        imageMobile: '/media/market/tee-white-720.webp',
      },
      {
        id: 'hitam',
        label: 'Hitam Obsidian',
        swatch: '#14171D',
        image: '/media/market/tee-black-1200.webp',
        imageMobile: '/media/market/tee-black-720.webp',
      },
    ],
    waPrompt: 'Halo Admin Manaahel Market, saya ingin memesan Boxy-Fit Oversize Tee 3726.',
  },
  {
    code: 'MNHL-02',
    slug: 'tumbler-mts-thirty-seven',
    category: 'drinkware',
    categoryLabel: 'Drinkware',
    badge: 'Edisi Khusus 37',
    title: 'Sport Tumbler MTS Thirty Seven',
    subtitle: 'Botol matte black berbalut grafis vertikal ikonik MTS Thirty Seven · Manaahel.',
    price: 85000,
    priceLabel: 'Rp 85.000',
    description:
      'Tumbler harian berwarna hitam doff dengan tutup kait praktis dan desain grafis vertikal khas Angkatan 37 (MTS Thirty Seven · Manaahel). Ringan dibawa kuliah, safar, maupun aktivitas harian.',
    specs: [
      'Body aluminium/stainless finishing matte black',
      'Grafis tajam vertikal MTS Thirty Seven · Manaahel',
      'Tutup sport loop anti-bocor mudah digantung di tas',
    ],
    sizes: ['600 ml', '750 ml'],
    colorways: [
      {
        id: 'matte-black',
        label: 'Matte Black',
        swatch: '#121418',
        image: '/media/market/tumbler-mts37-1200.webp',
        imageMobile: '/media/market/tumbler-mts37-720.webp',
      },
    ],
    waPrompt: 'Halo Admin Manaahel Market, saya ingin memesan Sport Tumbler MTS Thirty Seven.',
  },
  {
    code: 'MNHL-03',
    slug: 'paket-stiker-ganci-manaahel',
    category: 'bundling',
    categoryLabel: 'Bundling',
    badge: 'Dijual Satu Paket',
    title: 'Paket Stiker Vinyl + Ganci Kufi',
    subtitle: 'Satu paket berisi 3 stiker die-cut tahan air dan 1 gantungan kunci akrilik logo Manaahel.',
    price: 35000,
    priceLabel: 'Rp 35.000',
    description:
      'Koleksi aksesori resmi Manaahel Generation 3726 yang dijual dalam satu paket hemat: tiga stiker die-cut vinyl laminasi matte (MNHL., lockup Manaahel Generation, badge 3726) dipadukan dengan gantungan kunci akrilik tebal berlogo kaligrafi Kufi.',
    specs: [
      'Bundling wajib 1 paket: 3 Stiker Vinyl Die-Cut + 1 Ganci Akrilik',
      'Stiker anti-air cocok untuk laptop, tumbler, & buku catatan',
      'Gantungan kunci akrilik bening-obsidian dengan kait metal silver',
    ],
    sizes: ['1 Paket (3 Stiker + 1 Ganci)'],
    colorways: [
      {
        id: 'edition-3726',
        label: 'Edisi Resmi 3726',
        swatch: '#132957',
        image: '/media/market/bundle-stiker-ganci-1200.webp',
        imageMobile: '/media/market/bundle-stiker-ganci-720.webp',
      },
    ],
    waPrompt: 'Halo Admin Manaahel Market, saya ingin memesan Paket Bundling Stiker + Ganci Manaahel.',
  },
];
