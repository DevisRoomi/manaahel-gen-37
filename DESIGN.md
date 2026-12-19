# DESIGN.md — Manaahel Generation 3726

## Concept Card

```text
Idea:        "Swiss-Kufic Monograph" — website branding editorial minimalis untuk Angkatan 37
             (Manaahel Generation, 2026) Ma'had Pondok Pesantren Al-Furqon Al-Islami, Sidayu,
             Gresik. Menggabungkan presisi tipografi editorial Swiss dengan geometri Kufi 45°
             asli logo مَنَاهِل dan fotografi dokumenter terkurasi.
Metaphor:    Architectural Monograph & Calligraphy Ink — dimulai dari goresan pena Kufi putih di
             atas tinta obsidian, lalu membuka halaman sampul galeri kertas terang dengan foto
             aerial koreografi yang tenang dan berwibawa.
Signature:   (1) Preloader multi-stroke vector SVG kaligrafi Kufi مَنَاهِل yang tergambar garis
             demi garis kanan-ke-kiri (tanpa progress bar/angka persen klise) lalu membuka tirai
             langsung ke Hero; (2) Scroll-driven parallax frame foto drone Koreografi yang
             melebar lembut secara sinematik.
Emotion:     3 detik pertama terasa tenang, berkelas, dan berkarakter (editorial pameran,
             bukan situs sekolah generik).
Motion verb: "Draw & settle" — garis mengalir tegas dengan satu kurva (expo.out / expo.inOut),
             satu jam tunggal (gsap.ticker -> Lenis + ScrollTrigger), tanpa efek gaduh.
Screenshot:  Komposisi asimetris Hero: tipografi display MANAAHEL GENERATION, semboyan Arab
             نَرْوِي الْحَيَاةَ بِالْخَيْرِ وَنَرْوِي الْخَيْرَ بِالْمَنَاهِلِ, dan bingkai foto
             drone DJI Koreografi di atas kanvas kertas galeri #F6F6F3.
```

## Palette System

| Token | Hex | Role |
| :--- | :--- | :--- |
| `--preloader-ground` | `#0A0D12` | Kanvas gelap tenang untuk animasi stroke Kufi putih |
| `--ground` | `#F6F6F3` | Kertas galeri sejuk (bukan krem kekuningan generik) |
| `--surface` | `#ECECE7` | Permukaan halus untuk frame & tombol sekunder |
| `--ink` | `#0C0E12` | Tinta karbon utama (kontras tinggi AAA) |
| `--muted` | `#59606D` | Meta & keterangan (lolos WCAG AA pada `#F6F6F3`) |
| `--line` | `rgba(12, 14, 18, 0.11)` | Hairline grid arsitektural |
| `--accent` | `#132957` | Al-Furqon Royal Navy (dari jas Forum & banner 37/26) |
| `--academy-ground` | `#0B0E11` | Kanvas khusus segmen Manaahel Academy (Tahap 2) |
| `--academy-gold` | `#C69E4E` | Emas emblem Manaahel Academy (Tahap 2) |

## Typography

- **Display & UI:** `Switzer` (Fontshare, self-hosted `.woff2`, weights 400–700). Display tracking `-0.04em`, leading `0.88–0.94`, angka `tabular-nums`.
- **Editorial Serif Accent:** `Zodiak` (Fontshare, self-hosted `.woff2`, 400 regular & italic) — dipakai terbatas untuk motto resmi *"From Manaahel, to the ummah."* dan segmen Manaahel Academy.
- **Arabic Script:** `Amiri` (self-hosted `.woff2`, weights 400 & 700) — untuk semboyan Arab resmi dengan harakat akurat.

## Official Copy Rules

- **Motto Inggris:** `"From Manaahel, to the ummah."`
- **Semboyan Arab 1 (Hero):** `نَرْوِي الْحَيَاةَ بِالْخَيْرِ، وَنَرْوِي الْخَيْرَ بِالْمَنَاهِلِ`
- **Semboyan Arab 2 (Tahap 2 — Manifesto):** `لَيْسَ الْفَتَى مَنْ قَالَ هٰذَا أَبِي، إِنَّ الْفَتَى مَنْ قَالَ هَا أَنَا ذَا`
- **Hadits Semboyan (Tahap 2 — Penutup/Identitas):** `خَيْرُ النَّاسِ أَنْفَعُهُمْ لِلنَّاسِ` (HR. Ath-Thabrani dalam *Al-Mu'jam Al-Ausath*, dari Jabir bin 'Abdillah رضي الله عنهما; *Shahih Al-Jami'* no. 3289)
- **Anti-Slop Guardrails:** Tanpa kartu bento generik, tanpa glow neon/ungu, tanpa angka persen loading bar, tanpa frasa klise "mata air mengalir dari Sidayu".
- **Idle Motion Decision:** Di Hero saat diam, foto drone dan garis penanda gulir tetap memiliki nafas minimal yang halus (micro-ken-burns / hairline pulse terikat `gsap.ticker`, otomatis berhenti saat off-screen atau `prefers-reduced-motion`).
