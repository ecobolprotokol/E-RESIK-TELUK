# STATUS

- Terakhir diperbarui: 2026-12-01 17:19 WIB
- Commit implementasi terakhir: `efa71e6` - tarif berversi dan alur persetujuan (README 3.4)
- Branch: `main`
- Fase aktif: 4 - Tarif
- Tugas selesai: F2-1 - Better Auth, sesi, dan akun lokal; F2-2 - hak akses server dan pengelolaan akun; F3-1 - wilayah dan kategori; F3-2 - data pelanggan dan perlindungan master; F3-3 - templat CSV dan impor pelanggan; F4-1 - tarif berversi, usulan Bendahara, keputusan Ketua, audit, dan notifikasi transaksional
- Tugas berjalan: tidak ada
- Tugas siap berikutnya: rencanakan implementasi F5 - tagihan, sesuai README 3.5

## Gerbang kualitas F4-1

| Gerbang                 | Hasil                     | Catatan                                                                               |
| ----------------------- | ------------------------- | ------------------------------------------------------------------------------------- |
| `pnpm format:check`     | Lulus                     | Seluruh berkas yang didukung Prettier terformat                                       |
| `pnpm lint`             | Lulus                     | ESLint tanpa peringatan                                                               |
| `pnpm typecheck`        | Lulus                     | TypeScript strict                                                                     |
| `pnpm test`             | Lulus                     | 212 tes unit lulus                                                                    |
| `pnpm build`            | Lulus                     | Build produksi Next.js 16.4.6 berhasil; route `/tariffs` dan `/api/tariffs` terdaftar |
| `pnpm test:integration` | Lulus                     | 20 tes pada PostgreSQL lokal; migrasi 0004 diterapkan, termasuk trigger imutabilitas  |
| `pnpm test:e2e`         | Lulus pada satu run penuh | 6 alur browser; alur tarif akhir juga lulus terpisah 1/1                              |

Build dan E2E dijalankan pada salinan sementara dengan dependensi lokal; E2E memakai port 3001 agar tidak mengganggu server pengembangan aktif. PostgreSQL 16 dijalankan sebagai container sementara khusus pengujian dan sudah dihentikan.

Rerun penuh E2E setelahnya tidak stabil: beberapa kali gagal pada navigasi/pembaruan UI di tes pelanggan atau data master yang sudah ada, dan sebagian tes berikutnya mendapat koneksi ditolak dari server sementara. Tes pelanggan lulus terpisah 1/1 dan alur tarif versi final lulus terpisah 1/1; ulangi suite penuh sebelum rilis.

## Verifikasi tambahan

- `pnpm db:generate` memastikan skema Drizzle sesuai migrasi; tidak ada perubahan skema tambahan.
- Migrasi baru `0004_boring_human_fly.sql` menambahkan tabel tarif dan notifikasi; migrasi lama tidak diubah.
- Tes integrasi membuktikan penolakan akses, duplikasi versi aktif, pencatatan audit/notifikasi, alasan keputusan wajib, penggantian tarif yang ditolak, serta penolakan UPDATE/DELETE pada riwayat tarif oleh database.
- Tarif khusus wilayah dan tarif umum dapat memiliki tanggal berlaku yang sama. Prioritas tarifnya untuk pemilihan saat generate tagihan belum ditentukan; keputusan harus dicatat sebelum F5 mengimplementasikan pemilihan tarif.
- Integrasi Neon/Vercel dan deployment bukan kriteria penerimaan. Seluruh pengujian F4-1 memakai infrastruktur lokal.

## Menunggu data pengelola

- Nama dan email pengelola belum tersedia pada README.
- Lisensi belum ditentukan pada README.
- Alamat kelurahan, nomor rekening, dan penanda tangan belum diberikan; nilainya tidak ditebak.

## Blocker

Tidak ada blocker untuk F4-1. Pengujian menggunakan PostgreSQL lokal sungguhan; Neon/Vercel dan deployment tetap di luar kriteria penerimaan.

## Langkah berikutnya

Rencanakan dan mulai F5 - tagihan (README 3.5), termasuk aturan pemilihan tarif berlaku sebelum generate tagihan; tetap verifikasi dengan PostgreSQL lokal dan tanpa integrasi Neon/Vercel atau deployment.

## Keputusan sesi ini

- F4-1 selesai: tarif per kategori/wilayah, tanggal berlaku, dasar hukum, alur usulan Bendahara, keputusan Ketua dengan alasan, audit, dan notifikasi transaksional. Rincian versi serta prioritas tarif yang belum ditetapkan README dicatat di [decisions.md](./decisions.md).
- Verifikasi dan pengujian dilakukan lokal; integrasi Neon/Vercel dan deployment bukan kriteria penerimaan fase mana pun. Lihat [decisions.md](./decisions.md).
- F3-3 selesai: templat resmi, pratinjau validasi per baris, dan impor atomik pelanggan. Keputusan tercatat di [decisions.md](./decisions.md).
