# STATUS

- Terakhir diperbarui: 2026-12-01 16:15 WIB
- Commit implementasi terakhir: `80e165f` - pengelolaan pelanggan (README 3.2, 3.3)
- Branch: `main`
- Fase aktif: 3 - Data Induk
- Tugas selesai: F2-1 - Better Auth, sesi, dan akun lokal; F2-2 - hak akses server dan pengelolaan akun; F3-1 - wilayah dan kategori; F3-2 - pelanggan, kode, pencarian, status, relasi akun warga, dan perlindungan data master
- Tugas berjalan: tidak ada
- Tugas siap: F3-3 - templat dan impor CSV dengan validasi per baris

## Gerbang terakhir

| Gerbang                 | Hasil | Catatan                                                                                  |
| ----------------------- | ----- | ---------------------------------------------------------------------------------------- |
| `pnpm format:check`     | Lulus | Seluruh berkas yang didukung Prettier terformat                                          |
| `pnpm lint`             | Lulus | ESLint tanpa peringatan                                                                  |
| `pnpm typecheck`        | Lulus | TypeScript strict                                                                        |
| `pnpm test`             | Lulus | 195 tes unit lulus                                                                       |
| `pnpm build`            | Lulus | Build produksi Next.js 16.4.6 berhasil pada checkout terisolasi dengan environment lokal |
| `pnpm test:integration` | Lulus | 16 tes lulus pada PostgreSQL lokal; migrasi diterapkan                                   |
| `pnpm test:e2e`         | Lulus | 5 tes browser lulus pada PostgreSQL lokal di checkout terisolasi, port 3001              |

## Verifikasi tambahan

- `pnpm db:generate` berhasil; migrasi F3-2 tidak memerlukan perubahan tambahan.
- Tes integrasi mencakup validasi data pelanggan, kode stabil, pencarian NIK, relasi akun warga satu-ke-satu, audit, penolakan akses, serta perlindungan wilayah/kategori yang digunakan pelanggan.
- E2E mencakup alur pelanggan, perubahan status, tautan akun warga, pencarian, serta penolakan penghapusan wilayah dan kategori terpakai.
- Environment dan PostgreSQL tes hanya disediakan sementara untuk perintah validasi; tidak ada kredensial atau konfigurasi tes yang ditambahkan ke repo.
- Container PostgreSQL tes dan checkout E2E sementara akan dibersihkan setelah pencatatan hasil.

## Menunggu data pengelola

- Nama dan email pengelola belum tersedia pada README.
- Lisensi belum ditentukan pada README.
- Alamat kelurahan, nomor rekening, dan penanda tangan belum diberikan; nilainya tidak ditebak.

## Blocker

Tidak ada blocker. Pengujian menggunakan PostgreSQL lokal sungguhan; integrasi Neon/Vercel dan deployment bukan kriteria penerimaan.

## Langkah berikutnya

Mulai F3-3: sediakan templat CSV resmi dan impor pelanggan dengan validasi tiap baris serta pratinjau kesalahan sebelum penyimpanan (README 3.3).

## Keputusan sesi ini

- Verifikasi dan pengujian dilakukan lokal; integrasi Neon/Vercel dan deployment bukan kriteria penerimaan fase mana pun. Lihat [decisions.md](./decisions.md).
- F1-1 dan F1-2 selesai; validasi environment, koneksi PostgreSQL, pengaturan, migrasi, seed aman, dan audit diuji lokal. Keputusan tercatat di [decisions.md](./decisions.md).
- F2-1 selesai; Better Auth, akun bootstrap lokal, dan alur sesi diuji. Keputusan render sesi Next.js 16 tercatat di [decisions.md](./decisions.md).
- F2-2 selesai; pemetaan izin mengikuti tanggung jawab README, akun Sekretaris ditandai terverifikasi, dan perubahan peran sendiri ditolak. Keputusan tercatat di [decisions.md](./decisions.md).
- F3-1 selesai; wilayah RW → RT → blok, kode stabil, kategori unik, dan kompatibilitas `region_id` lama diterapkan. Keputusan rincinya tercatat di [decisions.md](./decisions.md).
- F3-2 selesai; pelanggan, kode stabil, pencarian, status, relasi akun warga, audit, dan perlindungan master diterapkan serta diverifikasi lokal. Keputusan rincinya tercatat di [decisions.md](./decisions.md).
