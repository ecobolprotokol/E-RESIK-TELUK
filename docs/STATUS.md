# STATUS

- Terakhir diperbarui: 2026-12-01 08:48 WIB
- Commit implementasi terakhir: `99bde1f` - pengelolaan wilayah dan kategori (README 3.2, 4)
- Branch: `main`
- Fase aktif: 3 - Data Induk
- Tugas selesai: F2-1 - Better Auth, sesi, dan akun lokal; F2-2 - hak akses server dan pengelolaan akun; F3-1 - wilayah dan kategori
- Tugas berjalan: tidak ada
- Tugas siap: F3-2 - pelanggan serta perlindungan hapus master yang dipakai pelanggan aktif

## Gerbang terakhir

| Gerbang                 | Hasil | Catatan                                                                                     |
| ----------------------- | ----- | ------------------------------------------------------------------------------------------- |
| `pnpm format:check`     | Lulus | Seluruh berkas yang didukung Prettier terformat                                             |
| `pnpm lint`             | Lulus | ESLint tanpa peringatan                                                                     |
| `pnpm typecheck`        | Lulus | TypeScript strict                                                                           |
| `pnpm test`             | Lulus | 195 tes unit lulus                                                                          |
| `pnpm build`            | Lulus | Build produksi Next.js 16.4.6 berhasil dengan konfigurasi environment lokal sementara       |
| `pnpm test:integration` | Lulus | 14 tes lulus pada PostgreSQL 16 lokal; migrasi diterapkan                                   |
| `pnpm test:e2e`         | Lulus | 4 tes browser lulus pada PostgreSQL lokal; dijalankan di checkout terisolasi pada port 3001 |

## Verifikasi tambahan

- `pnpm db:generate` berhasil; tidak ada perubahan skema tambahan setelah migrasi dibuat.
- Tes integrasi mencakup penolakan akses untuk seluruh aksi CRUD wilayah/kategori, hierarki RW → RT → blok, kode stabil, duplikasi, audit, dan perlindungan wilayah yang ditugaskan ke akun petugas.
- Migrasi diuji pada skema lokal dengan `region_id` lama: nilai lama dipertahankan, penetapan baru yang tidak valid ditolak, dan pembaruan akun yang tidak mengganti wilayahnya tetap berjalan.
- Environment dan PostgreSQL tes hanya disediakan sementara untuk perintah validasi; tidak ada kredensial atau konfigurasi tes yang ditambahkan ke repo.
- Container PostgreSQL tes dan checkout E2E sementara sudah dibersihkan.

## Menunggu data pengelola

- Nama dan email pengelola belum tersedia pada README.
- Lisensi belum ditentukan pada README.
- Alamat kelurahan, nomor rekening, dan penanda tangan belum diberikan; nilainya tidak ditebak.

## Blocker

Tidak ada blocker akses lokal atau eksternal. Perlindungan penghapusan wilayah/kategori yang dipakai pelanggan aktif akan diselesaikan pada F3-2 setelah skema pelanggan tersedia. Pengujian lokal menggunakan PostgreSQL sungguhan; Neon, Vercel, dan deployment tidak termasuk kriteria penerimaan.

## Langkah berikutnya

Mulai F3-2: implementasikan data pelanggan, kode, pencarian, status, dan batas hapus wilayah/kategori yang dipakai pelanggan aktif (README 3.2, 3.3).

## Keputusan sesi ini

- Verifikasi dan pengujian dilakukan lokal; integrasi Neon/Vercel dan deployment bukan kriteria penerimaan fase mana pun. Lihat [decisions.md](./decisions.md).
- F1-1 dan F1-2 selesai; validasi environment, koneksi PostgreSQL, pengaturan, migrasi, seed aman, dan audit diuji lokal. Keputusan tercatat di [decisions.md](./decisions.md).
- F2-1 selesai; Better Auth, akun bootstrap lokal, dan alur sesi diuji. Keputusan render sesi Next.js 16 tercatat di [decisions.md](./decisions.md).
- F2-2 selesai; pemetaan izin mengikuti tanggung jawab README, akun Sekretaris ditandai terverifikasi, dan perubahan peran sendiri ditolak. Keputusan tercatat di [decisions.md](./decisions.md).
- F3-1 selesai; wilayah RW → RT → blok, kode stabil, kategori unik, dan kompatibilitas `region_id` lama diterapkan. Keputusan rincinya tercatat di [decisions.md](./decisions.md).
