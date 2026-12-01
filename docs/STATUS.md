# STATUS

- Terakhir diperbarui: 2026-12-01 17:51 WIB
- Commit implementasi terakhir: `c0e6bfc` - penerbitan dan cetak tagihan (README 3.5)
- Branch: `main`
- Fase aktif: 5 - Tagihan (selesai)
- Tugas selesai: F2-1 - Better Auth, sesi, dan akun lokal; F2-2 - hak akses server dan pengelolaan akun; F3-1 - wilayah dan kategori; F3-2 - data pelanggan dan perlindungan master; F3-3 - templat CSV dan impor pelanggan; F4-1 - tarif berversi dan persetujuan; F5-1 - skema dan generator idempotent; F5-2 - pratinjau dan penerbitan manual; F5-3 - PDF dan jadwal otomatis; F5-4 - verifikasi lokal F5
- Tugas berjalan: tidak ada
- Tugas siap berikutnya: F6 - pembayaran, sesuai README 3.6

## Gerbang kualitas F5

| Gerbang                 | Hasil        | Catatan                                                                                                                                                                                                     |
| ----------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format:check`     | Lulus        | Seluruh berkas terformat                                                                                                                                                                                    |
| `pnpm lint`             | Lulus        | ESLint tanpa peringatan                                                                                                                                                                                     |
| `pnpm typecheck`        | Lulus        | TypeScript strict                                                                                                                                                                                           |
| `pnpm test`             | Lulus        | 223 tes unit pada 7 berkas                                                                                                                                                                                  |
| `pnpm build`            | Lulus        | Build produksi Next.js 16.4.6; route tagihan, PDF, pembatalan, dan cron terdaftar                                                                                                                           |
| `pnpm test:integration` | Lulus        | 24 tes pada 7 berkas menggunakan PostgreSQL lokal; migrasi 0005 diterapkan                                                                                                                                  |
| E2E tagihan             | Lulus        | `pnpm exec playwright test tests/e2e/bills.spec.ts`: 1 alur pratinjau, penerbitan, daftar, dan PDF lulus                                                                                                    |
| E2E penuh               | Belum stabil | Dua percobaan suite penuh sebelumnya gagal pada `customers.spec.ts`, lalu server menolak koneksi untuk beberapa tes berikutnya. Tes pelanggan pernah lulus terpisah. Ulangi suite penuh saat regresi akhir. |

Build dijalankan dengan konfigurasi PostgreSQL dan autentikasi lokal. Percobaan E2E dari workspace utama tidak dijalankan ulang karena ada server Next.js aktif di port 3000; server tersebut tidak dihentikan. E2E tagihan terakhir lulus pada workspace terisolasi.

## Verifikasi tambahan

- `pnpm task:generate-bills` berhasil memanggil route lokal setelah `/sign-in` merespons HTTP 200; respons generator periode `2026-12` menyatakan 0 tagihan baru dan tanpa pelanggan bertarif hilang.
- `pnpm db:generate` memastikan skema Drizzle sesuai migrasi; tidak ada perubahan skema tambahan.
- Migrasi baru `0005_black_falcon.sql` menambahkan tabel dan constraint tagihan; migrasi lama tidak diubah.
- Tes integrasi menggunakan PostgreSQL sungguhan dan mencakup pemilihan tarif, idempotensi, nomor dokumen, hak akses, pembatalan, audit/notifikasi, serta dokumen PDF.
- Migrasi dan pengujian memakai database lokal. Neon/Vercel dan deployment bukan kriteria penerimaan.

## Menunggu data pengelola

- Nama dan email pengelola belum tersedia pada README.
- Lisensi belum ditentukan pada README.
- Alamat kelurahan, nomor rekening, dan penanda tangan belum diberikan; nilainya tidak ditebak.

## Blocker

Tidak ada blocker untuk F5. Ketidakstabilan suite E2E penuh dicatat untuk ditangani pada fase regresi lokal akhir; integrasi Neon/Vercel dan deployment tetap di luar lingkup.

## Langkah berikutnya

Mulai F6 - pembayaran (README 3.6): pencatatan metode pembayaran, alokasi FIFO, pembayaran sebagian, kredit pelanggan, kuitansi berurutan, bukti transfer, dan pembatalan dengan persetujuan. Verifikasi tetap menggunakan PostgreSQL dan browser secara lokal.

## Keputusan F5

- Tarif terdekat dalam hierarki mengalahkan tarif induk dan tarif umum; tarif yang berlaku pada hari pertama bulan dipakai penuh untuk periode itu.
- Pelanggan yang masa layanannya beririsan dengan bulan ditagih satu tarif penuh; jatuh tempo dibatasi ke hari terakhir bulan.
- Nomor tagihan memakai format `TAG-YYYY-NNNNNN` dengan pencacah transaksional agar rollback tidak meninggalkan celah.
- Tagihan menyimpan snapshot pelanggan dan tarif, serta menjaga pokok tetap utuh setelah diterbitkan.
- Rincian pilihan dan dampaknya dicatat di [decisions.md](./decisions.md).
