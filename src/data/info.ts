export interface Announcement {
  id: string;
  tag: string;
  pinned?: boolean;
  title: string;
  summary: string;
  details: readonly string[];
  options?: readonly { label: string; text: string }[];
  note?: string;
  primaryCta: { label: string; href: string };
  secondaryCta?: { label: string; href: string };
}

export const ANNOUNCEMENTS: readonly Announcement[] = [
  {
    id: 'pendaftaran-lipia',
    tag: 'Pendidikan · Pendaftaran',
    pinned: true,
    title: "Pembukaan Pendaftaran LIPIA S1 & I'dad Lughoh",
    summary:
      "Dengan dibukanya Pendaftaran LIPIA jenjang S1 dan I'dad Lughoh, seluruh santri dan alumni Manaahel yang ingin didaftarkan dimohon segera melakukan konfirmasi pendaftaran melalui formulir resmi berikut.",
    details: [
      'Baca seluruh syarat dan ketentuan yang tertera di dalam formulir sebelum mengirim konfirmasi.',
      'Untuk informasi lebih lanjut dan pengiriman berkas kelengkapan, hubungi langsung Admin Sekretariat Mudir via WhatsApp.',
    ],
    primaryCta: {
      label: 'Konfirmasi Pendaftaran LIPIA',
      href: 'https://forms.gle/yCFFhr4JMpKvaYx36',
    },
    secondaryCta: {
      label: 'Hubungi Sekretariat Mudir (WA)',
      href: 'https://wa.me/6285117665433',
    },
  },
  {
    id: 'blangko-ijazah',
    tag: 'Administrasi · Ijazah',
    pinned: true,
    title: 'Distribusi Blangko Ijazah Kemenag, Cap 3 Jari & Legalisir',
    summary:
      'Blangko ijazah dari Kementerian Agama telah didistribusikan dan tiba di lembaga. Proses penulisan nilai, penempelan foto, tanda tangan, cap 3 jari, dan legalisir diprioritaskan bagi yang mengisi tautan antrean terlebih dahulu.',
    details: [
      'Isi tautan pendaftaran penanganan ijazah lalu simpan nomor urut yang muncul untuk memantau status proses ijazahmu.',
      'Bagi yang memilih datang langsung ke pondok, wajib mengecek status proses terlebih dahulu dan melakukan konfirmasi sebelum hadir.',
    ],
    options: [
      {
        label: 'Opsi 01 · Datang ke Pondok',
        text: 'Datang langsung ke pondok setelah status siap dan terkonfirmasi, lalu melakukan cap 3 jari dan legalisir di tempat.',
      },
      {
        label: 'Opsi 02 · Pengiriman ke Alamat',
        text: 'Ijazah dikirim ke alamat tujuan, dilakukan cap 3 jari mandiri sesuai ketentuan, di-scan menggunakan mesin scan (bukan foto kamera), lalu dikirim kembali ke admin untuk dilegalisir.',
      },
    ],
    note: 'Catatan: Lembaga tidak melayani pengambilan langsung tanpa pengecekan status dan konfirmasi sebelumnya.',
    primaryCta: {
      label: 'Daftar & Cek Status Ijazah',
      href: 'https://script.google.com/macros/s/AKfycbxYqgQzoKhjbo04XyuhMZ1Ak8VR853WBolpCYQbukBEBQEEDPTIy43L-ntZGS24n7pm/exec',
    },
  },
];

export const TIMELINE = [
  {
    period: '2024 s.d. Awal 2025',
    title: 'Langkah Awal & Arsip Lama',
    copy: 'Dokumentasi masa awal kebersamaan di Sidayu, kelas-kelas pertama, hingga momen-momen spontan yang tersimpan di arsip Dok. Lama.',
  },
  {
    period: 'Semester 1 · 2025/2026',
    title: 'Forum, Halaqah & Manaahel Academy',
    copy: 'Pembentukan Forum Manaahel, kelahiran sayap pendidikan Manaahel Academy, Daurah 1447, Classmeeting 2025, hingga Liga Santri.',
  },
  {
    period: 'Semester 2 · 2026',
    title: 'Bazaar, Masrohiyyah & Koreografi 3726',
    copy: 'Puncak karya angkatan melalui panggung Masrohiyyah, Bazaar Manaahel, Photobooth 3726, dan formasi aerial Koreografi seluruh 203 anggota.',
  },
  {
    period: 'Pertengahan 2026 · Seterusnya',
    title: 'Perpisahan & Khidmat di Tengah Umat',
    copy: 'Tausiyah penutup, Halal bi Halal, pengurusan ijazah dan pendaftaran lanjut studi, serta membawa semangat Khairun-nasi anfa’uhum lin-nas ke penjuru negeri.',
  },
] as const;

export const FAQS = [
  {
    q: 'Kenapa tautan Cloud Arsip 256 GB kadang tidak bisa dibuka?',
    a: 'Server Cloud It (Nextcloud 256 GB) dikelola secara mandiri sehingga sewaktu-waktu dapat mengalami maintenance atau gangguan sementara. Karena itu, foto-foto pilihan utama di website ini disimpan terpisah di CDN statis agar tidak pernah pecah, sementara Google Drive MNHL Generation disiapkan sebagai tautan mirror yang lebih stabil.',
  },
  {
    q: 'Apakah merchandise di Manaahel Market sudah bisa dipesan?',
    a: 'Belum. Halaman Manaahel Market saat ini masih berupa Arsip Konsep 3726 yang menampilkan contoh desain merchandise angkatan (Kaos Boxy, Tumbler MTS 37, dan Paket Stiker + Ganci). Harga resmi dan jadwal pemesanan belum ditetapkan.',
  },
  {
    q: 'Apakah teman-teman Manaahel bisa mengunggah karya sendiri secara gratis?',
    a: 'Bisa. Di halaman Karya, setiap anggota Manaahel bisa langsung mengunggah buku/PDF, video tutorial YouTube, desain, foto, tulisan, audio kajian, kaligrafi, template, atau proyek teknologi secara gratis tanpa perlu login. Admin berhak menghapus kiriman yang melanggar adab atau ketentuan.',
  },
  {
    q: 'Bagaimana cara bergabung dengan Bimbingan Baca Kitab di Manaahel Academy?',
    a: "Kunjungi halaman Academy atau ikuti akun resmi @manaahel.academy di Instagram untuk informasi pembukaan batch terbaru Bimbingan Baca Kitab Online gratis khusus kalangan internal I'dad Lughoh dan Tsanawiyyah ke bawah.",
  },
] as const;

export const ECOSYSTEM_LINKS = [
  {
    name: 'Instagram Resmi Angkatan',
    handle: '@manaahelofficial',
    status: 'Aktif',
    href: 'https://www.instagram.com/manaahelofficial/',
  },
  {
    name: 'Instagram Manaahel Academy',
    handle: '@manaahel.academy',
    status: 'Aktif',
    href: 'https://www.instagram.com/manaahel.academy/',
  },
  {
    name: 'Arsip Google Drive (MNHL Generation)',
    handle: 'Mirror Publik Stabil',
    status: 'Stabil',
    href: 'https://drive.google.com/drive/folders/1mSIarU9AB_AoUP46Dq7UkskM-vPrjJ6Q',
  },
  {
    name: 'Arsip Cloud It Nextcloud (256 GB)',
    handle: 'Arsip Mentah Sem 1 & 2',
    status: 'Berkala',
    href: 'https://cloud.epltechsystem.com/s/LozNatXYM8dgJko',
  },
] as const;
