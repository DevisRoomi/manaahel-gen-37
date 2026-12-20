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
  statusLabel: string;
  description: string;
  specs: readonly string[];
  sizes: readonly string[];
  colorways: readonly MarketColorway[];
}

export const MARKET_PRODUCTS: readonly MarketProduct[] = [
  {
    code: 'MNHL-01',
    slug: 'boxy-tee-manaahel-3726',
    category: 'apparel',
    categoryLabel: 'Apparel',
    badge: 'Arsip Konsep 3726',
    title: 'Boxy-Fit Oversize Tee 3726',
    subtitle: 'Contoh konsep potongan boxy heavyweight dengan logo Kufi Manaahel minimalis.',
    statusLabel: 'Belum Ready · Contoh',
    description:
      'Konsep kaos potongan boxy-fit modern berbahan katun combed heavyweight. Direncanakan dalam dua pilihan warna esensial (Putih Kertas & Hitam Obsidian) dengan cetakan logo kaligrafi Kufi Manaahel. Saat ini masih berupa arsip desain dan belum dibuka untuk pemesanan.',
    specs: [
      'Rencana bahan: Cotton Combed 24s Heavyweight · Boxy Oversize',
      'Desain sablon logo Kufi Manaahel & detail 3726',
      'Opsi warna konsep: Putih Kertas dan Hitam Obsidian',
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
  },
  {
    code: 'MNHL-02',
    slug: 'tumbler-mts-thirty-seven',
    category: 'drinkware',
    categoryLabel: 'Drinkware',
    badge: 'Arsip Konsep 3726',
    title: 'Sport Tumbler MTS Thirty Seven',
    subtitle: 'Contoh konsep botol matte black dengan grafis vertikal MTS Thirty Seven · Manaahel.',
    statusLabel: 'Belum Ready · Contoh',
    description:
      'Konsep tumbler harian berwarna hitam doff dengan tutup kait praktis dan desain grafis vertikal khas Angkatan 37 (MTS Thirty Seven · Manaahel). Saat ini masih berupa visual contoh dan belum tersedia untuk pemesanan.',
    specs: [
      'Rencana material: aluminium/stainless finishing matte black',
      'Grafis vertikal MTS Thirty Seven · Manaahel',
      'Tutup sport loop praktis untuk aktivitas harian',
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
  },
  {
    code: 'MNHL-03',
    slug: 'paket-stiker-ganci-manaahel',
    category: 'bundling',
    categoryLabel: 'Bundling',
    badge: 'Arsip Konsep 3726',
    title: 'Paket Stiker Vinyl + Ganci Kufi',
    subtitle: 'Contoh konsep paket 3 stiker die-cut dan 1 gantungan kunci akrilik logo Manaahel.',
    statusLabel: 'Belum Ready · Contoh',
    description:
      'Konsep aksesori Angkatan 3726 yang dirancang sebagai satu paket: tiga stiker die-cut vinyl laminasi matte (MNHL., lockup Manaahel Generation, badge 3726) bersama gantungan kunci akrilik logo kaligrafi Kufi. Belum dibuka untuk produksi maupun pemesanan.',
    specs: [
      'Konsep 1 paket: 3 Stiker Vinyl Die-Cut + 1 Ganci Akrilik',
      'Cocok untuk laptop, tumbler, & buku catatan',
      'Gantungan kunci akrilik bening-obsidian kait metal silver',
    ],
    sizes: ['1 Paket (3 Stiker + 1 Ganci)'],
    colorways: [
      {
        id: 'edition-3726',
        label: 'Edisi Konsep 3726',
        swatch: '#132957',
        image: '/media/market/bundle-stiker-ganci-1200.webp',
        imageMobile: '/media/market/bundle-stiker-ganci-720.webp',
      },
    ],
  },
];
