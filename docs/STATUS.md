# STATUS

- Terakhir diperbarui: 2026-12-01 16:29 WIB
- Commit implementasi terakhir: `b485434` - impor pelanggan CSV (README 3.3)
- Branch: `main`
- Fase aktif: 4 - Tarif
- Tugas selesai: F2-1 - Better Auth, sesi, dan akun lokal; F2-2 - hak akses server dan pengelolaan akun; F3-1 - wilayah dan kategori; F3-2 - data pelanggan dan perlindungan master; F3-3 - templat CSV dan impor pelanggan
- Tugas berjalan: tidak ada
- Tugas siap: F4-1 - tarif berversi per kategori/wilayah, tanggal berlaku, dasar hukum, dan persetujuan

## Gerbang terakhir

| Gerbang                 | Hasil | Catatan                                                                               |
| ----------------------- | ----- | ------------------------------------------------------------------------------------- |
| `pnpm format:check`     | Lulus | Seluruh berkas yang didukung Prettier terformat                                       |
| `pnpm lint`             | Lulus | ESLint tanpa peringatan                                                               |
| `pnpm typecheck`        | Lulus | TypeScript strict                                                                     |
| `pnpm test`             | Lulus | 198 tes unit lulus                                                                    |
| `pnpm build`            | Lulus | Build produksi Next.js 16.4.6 berhasil; route impor CSV terdaftar                     |
| `pnpm test:integration` | Lulus | 17 tes lulus pada PostgreSQL lokal; migrasi diterapkan                                |
| `pnpm test:e2e`         | Lulus | 5 tes browser lulus; termasuk unduh templat, pratinjau error, dan impor terkonfirmasi |

## Verifikasi tambahan

- Tidak ada perubahan skema database pada F3-3; migrasi F3-2 tetap menjadi migrasi pelanggan.
- Tes integrasi membuktikan pratinjau tidak menulis data, kesalahan baris dan tautan akun ganda menolak seluruh impor, dan impor valid menyimpan audit dalam transaksi.
- Parser menangani UTF-8 BOM, kutip/ koma dalam nilai, serta kesalahan per baris. Impor dibatasi 5 MB.
- Environment dan PostgreSQL tes hanya disediakan sementara untuk perintah validasi; tidak ada kredensial atau konfigurasi tes yang ditambahkan ke repo.
- Container PostgreSQL tes dan checkout validasi sementara sudah dibersihkan.

## Menunggu data pengelola

- Nama dan email pengelola belum tersedia pada README.
- Lisensi belum ditentukan pada README.
- Alamat kelurahan, nomor rekening, dan penanda tangan belum diberikan; nilainya tidak ditebak.

## Blocker

Tidak ada blocker. Pengujian menggunakan PostgreSQL lokal sungguhan; integrasi Neon/Vercel dan deployment bukan kriteria penerimaan.

## Langkah berikutnya

Mulai F4-1: implementasikan tarif berversi per kategori/wilayah, tanggal berlaku, dasar hukum, serta usulan Bendahara dan persetujuan Ketua (README 3.4, 4).

## Keputusan sesi ini

- Verifikasi dan pengujian dilakukan lokal; integrasi Neon/Vercel dan deployment bukan kriteria penerimaan fase mana pun. Lihat [decisions.md](./decisions.md).
- F1-1 dan F1-2 selesai; validasi environment, koneksi PostgreSQL, pengaturan, migrasi, seed aman, dan audit diuji lokal. Keputusan tercatat di [decisions.md](./decisions.md).
- F2-1 selesai; Better Auth, akun bootstrap lokal, dan alur sesi diuji. Keputusan render sesi Next.js 16 tercatat di [decisions.md](./decisions.md).
- F2-2 selesai; pemetaan izin mengikuti tanggung jawab README, akun Sekretaris ditandai terverifikasi, dan perubahan peran sendiri ditolak. Keputusan tercatat di [decisions.md](./decisions.md).
- F3-1 selesai; wilayah RW → RT → blok, kode stabil, kategori unik, dan kompatibilitas `region_id` lama diterapkan. Keputusan rincinya tercatat di [decisions.md](./decisions.md).
- F3-2 selesai; pelanggan, kode stabil, pencarian, status, relasi akun warga, audit, dan perlindungan master diterapkan serta diverifikasi lokal. Keputusan rincinya tercatat di [decisions.md](./decisions.md).
- F3-3 selesai; templat resmi, pratinjau validasi per baris, dan impor atomik pelanggan diterapkan serta diverifikasi lokal. Keputusan tercatat di [decisions.md](./decisions.md).
