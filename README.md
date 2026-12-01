# E-RESIK TELUK

**Sistem Manajemen Retribusi Sampah Kelurahan Teluk**

Aplikasi web untuk mengelola retribusi sampah di Kelurahan Teluk secara terpadu, mulai dari pendataan warga dan pelanggan, penetapan tarif, penerbitan tagihan, pencatatan pembayaran, penagihan tunggakan, setoran kas petugas, tutup buku, operasional pengangkutan, penyuluhan, hingga pelaporan. Warga memiliki portal untuk melihat tagihan, riwayat pembayaran, dan kuitansi, serta mengajukan keluhan.

[![CI](https://github.com/OWNER/REPO/actions/workflows/ci.yml/badge.svg)](https://github.com/OWNER/REPO/actions/workflows/ci.yml)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Deploy](https://img.shields.io/badge/deploy-Vercel-000000?logo=vercel&logoColor=white)](https://vercel.com)
[![Database](https://img.shields.io/badge/database-Neon-00E599?logo=postgresql&logoColor=white)](https://neon.com)

---

## Daftar Isi

1. [Ringkasan](#1-ringkasan)
2. [Prinsip Desain](#2-prinsip-desain)
3. [Fitur dan Fungsi](#3-fitur-dan-fungsi)
4. [Peran dan Hak Akses](#4-peran-dan-hak-akses)
5. [Aturan Bisnis](#5-aturan-bisnis)
6. [Arsitektur](#6-arsitektur)
7. [Tumpukan Teknologi](#7-tumpukan-teknologi)
8. [Struktur Proyek](#8-struktur-proyek)
9. [Memulai Pengembangan](#9-memulai-pengembangan)
10. [Variabel Lingkungan](#10-variabel-lingkungan)
11. [Perintah](#11-perintah)
12. [Database dan Migrasi](#12-database-dan-migrasi)
13. [Pengujian dan CI](#13-pengujian-dan-ci)
14. [Deployment](#14-deployment)
15. [Penjadwalan](#15-penjadwalan)
16. [Keamanan](#16-keamanan)
17. [Kontribusi](#17-kontribusi)
18. [Lisensi](#18-lisensi)

---

## 1. Ringkasan

E-RESIK TELUK membantu pengurus kelurahan mengelola seluruh siklus retribusi sampah dalam satu aplikasi. Setiap perubahan keuangan tercatat, setiap pengguna melihat data sesuai perannya, dan warga dapat memeriksa tagihannya sendiri kapan saja.

Aplikasi dibangun dengan Next.js dan dijalankan sepenuhnya di Vercel, dengan database PostgreSQL dari Neon yang dipasang melalui Vercel Marketplace. Tidak ada server atau container yang perlu dikelola.

---

## 2. Prinsip Desain

1. **Setiap rupiah tercatat.** Pembayaran tidak pernah diubah. Kesalahan dikoreksi dengan pembatalan yang disertai alasan, lalu pencatatan baru.
2. **Akses ditegakkan di server.** Menyembunyikan tombol di antarmuka bukan pengamanan. Setiap aksi memeriksa peran dan kepemilikan data di server.
3. **Perhitungan uang di satu tempat.** Total, sisa, realisasi, dan tunggakan dihitung di lapisan layanan. Antarmuka hanya menampilkan hasilnya.
4. **Sederhana di sisi antarmuka.** Data dibaca di Server Components, perubahan dikirim lewat Server Actions, dan tidak ada state global yang kompleks.
5. **Satu jalur deployment.** Vercel dan Neon menjadi satu-satunya lingkungan, sehingga perilaku lokal, preview, dan produksi sama.

---

## 3. Fitur dan Fungsi

### 3.1 Dashboard

Menampilkan ringkasan retribusi: jumlah pelanggan aktif, tagihan periode berjalan, persentase realisasi, total tunggakan, pembayaran hari ini, grafik pendapatan 12 bulan terakhir, wilayah dengan tunggakan tertinggi, dan aktivitas terbaru. Dapat difilter per wilayah dan periode. Angka yang tampil selalu sama dengan laporan untuk periode yang sama.

### 3.2 Wilayah dan Kategori

- **Wilayah** disusun berjenjang: RW, RT, atau blok.
- **Kategori pelanggan** menentukan tarif, misalnya rumah tangga, warung, usaha, atau fasilitas umum.
- Wilayah dan kategori yang masih dipakai pelanggan aktif tidak dapat dihapus.

### 3.3 Warga dan Pelanggan

- Data pelanggan meliputi nama, NIK (opsional, 16 digit), nomor HP, alamat, wilayah, kategori, dan tanggal mulai layanan.
- Kode pelanggan dibuat otomatis dengan format `PLG-KODEWILAYAH-NNNNNN`.
- Pencarian berdasarkan nama, kode, alamat, atau NIK.
- Impor massal dari CSV dengan templat resmi. Setiap baris divalidasi, dan daftar kesalahan ditampilkan sebelum data disimpan.
- Status pelanggan: aktif, nonaktif, atau pindah. Pelanggan nonaktif tidak menerima tagihan baru sejak tanggal berhentinya.
- Pelanggan yang memiliki riwayat tagihan atau pembayaran tidak dihapus, melainkan dinonaktifkan.
- Setiap pelanggan dapat ditautkan dengan satu akun warga untuk mengakses portal.

### 3.4 Tarif

- Tarif ditetapkan per kategori dan opsional per wilayah, dengan tanggal berlaku.
- Bendahara mengusulkan tarif, dan Ketua menyetujui atau menolak dengan alasan.
- Tarif yang sudah disetujui tidak dapat diubah. Perubahan dibuat sebagai versi baru, sehingga riwayat tarif selalu lengkap.
- Setiap tarif menyimpan dasar hukum (nomor peraturan).

### 3.5 Tagihan

- **Generate otomatis** untuk periode bulanan, dijalankan setiap awal bulan. Proses ini aman dijalankan ulang tanpa menghasilkan tagihan ganda.
- **Generate manual** per periode dan wilayah, dengan pratinjau jumlah pelanggan dan total nominal sebelum disimpan.
- Status tagihan: draf, terbit, sebagian, lunas, dan dibatalkan.
- Tagihan yang sudah memiliki pembayaran tidak dapat dibatalkan.
- Cetak tagihan per pelanggan atau massal per wilayah dalam format PDF.
- Tagihan terbit langsung tampil di portal warga.

### 3.6 Pembayaran

- Pencatatan pembayaran tunai, transfer, QRIS, e-wallet, atau metode lainnya.
- **Alokasi FIFO:** pembayaran dibagi ke tagihan tertua terlebih dahulu. Pembayaran dapat mencakup beberapa periode sekaligus.
- **Pembayaran sebagian** didukung. Sisa tagihan tetap tercatat.
- **Kelebihan bayar** menjadi saldo kredit pelanggan dan dipakai otomatis pada tagihan berikutnya.
- **Kuitansi PDF** dengan nomor berurutan (format `KW-YYYY-NNNNNN`). Kuitansi dapat dicetak ulang, dan nomornya tidak berubah.
- Bukti transfer dapat dilampirkan.
- **Pembatalan** memerlukan persetujuan Bendahara. Jika nominalnya di atas Rp 500.000, Ketua juga harus menyetujui. Pengusul tidak dapat menyetujui permintaannya sendiri.
- Tanggal pembayaran ditetapkan oleh server dalam zona waktu WIB, bukan diisi pengguna.

### 3.7 Tunggakan dan Penagihan

- Daftar tunggakan dikelompokkan berdasarkan umur: 1–30 hari, 31–60 hari, 61–90 hari, dan lebih dari 90 hari.
- Setiap tindak lanjut dicatat: kunjungan, telepon, pesan, atau surat, lengkap dengan hasil dan janji bayar.
- Daftar tugas penagihan harian per petugas, dengan janji bayar hari ini di urutan teratas.
- Surat peringatan tunggakan dapat dicetak dalam format PDF.

### 3.8 Setoran Petugas

- Petugas iuran mengajukan setoran harian. Total tercatat dihitung otomatis dari pembayaran tunai yang dicatat petugas pada hari itu.
- Bendahara memverifikasi setoran. Jika total yang disetor berbeda, selisihnya wajib diberi alasan.
- Setoran yang sudah diverifikasi tidak menerima pembayaran baru.
- Rekap per petugas per periode, dan tanda terima setoran dalam format PDF.

### 3.9 Kas dan Tutup Buku

- Kas masuk berasal dari setoran terverifikasi. Kas keluar dicatat manual dengan kategori dan bukti.
- Saldo kas tersedia per tanggal dan per periode.
- Bendahara menutup buku setiap bulan. Periode yang sudah ditutup terkunci dan tidak dapat diubah.
- Hanya Ketua yang dapat membuka kembali periode, dengan alasan tertulis yang tercatat di audit.
- Laporan keuangan bulanan dapat dicetak dengan kop kelurahan dan tanda tangan penanggung jawab.

### 3.10 Operasional Pengangkutan

- Pengelolaan rute, kendaraan, dan petugas lapangan.
- Jadwal pengangkutan per wilayah: hari, jam, frekuensi, rute, dan kendaraan. Sistem menolak jadwal yang bentrok untuk kendaraan yang sama.
- Realisasi harian dicatat sebagai selesai, sebagian, atau batal, dengan foto dokumentasi (maksimal 5 foto per realisasi).
- Kendala operasional dicatat, dipantau, dan ditutup setelah ditangani.
- Laporan realisasi per wilayah dan bulan.

### 3.11 Penyuluhan dan Kesehatan

- Perencanaan kegiatan sosialisasi, edukasi, kerja bakti, dan pemeriksaan kesehatan lingkungan.
- Peserta diambil dari daftar pelanggan atau dicatat sebagai peserta umum (nama dan kontak).
- Dokumentasi kegiatan dan laporan kegiatan dalam format PDF.
- Kegiatan yang ditandai publik tampil di portal warga.

### 3.12 Portal Warga

Akses mandiri untuk warga yang sudah ditautkan dengan pelanggannya:

- Profil pelanggan dan tagihan aktif.
- Riwayat tagihan dan pembayaran, termasuk pembayaran yang dibatalkan beserta statusnya.
- Unduh kuitansi dalam format PDF.
- Jadwal pengangkutan di wilayahnya.
- Pengumuman dan kegiatan publik.
- Pengajuan dan pemantauan keluhan.
- Pembaruan nomor HP. NIK dan alamat hanya dapat diubah oleh pengurus.

### 3.13 Keluhan

- Warga mengajukan keluhan dengan kategori, judul, isi, dan foto opsional. Setiap keluhan mendapat nomor tiket (format `KLH-YYYY-NNNNNN`).
- Siklus status: baru, diproses, selesai, atau ditolak.
- Pengurus dapat menugaskan keluhan ke seksi terkait, mencatat tanggapan, dan mengaitkannya dengan tagihan atau pembayaran.

### 3.14 Pengumuman

- Pengumuman untuk semua warga, wilayah tertentu, atau kategori tertentu.
- Jadwal terbit dalam WIB.
- Pengumuman yang sudah tidak relevan dapat diarsipkan.

### 3.15 Notifikasi

Notifikasi hanya ditampilkan di dalam aplikasi, melalui ikon lonceng di pengurus dan di portal warga. Notifikasi dibuat dalam transaksi yang sama dengan perubahan yang memicunya, misalnya tagihan terbit, pembayaran dicatat, perubahan status keluhan, atau keputusan tarif. Notifikasi dapat ditandai sudah dibaca.

### 3.16 Laporan

| Laporan               | Isi                                          |
| --------------------- | -------------------------------------------- |
| Pendapatan            | Realisasi per periode, wilayah, dan kategori |
| Tunggakan             | Daftar dan umur tunggakan per wilayah        |
| Pembayaran            | Rekap harian dan bulanan per metode          |
| Pelanggan             | Jumlah per wilayah, kategori, dan status     |
| Setoran dan penagihan | Rekap per petugas                            |
| Operasional           | Realisasi pengangkutan dan kendala           |
| Kegiatan              | Jumlah kegiatan, peserta, dan dokumentasi    |

Setiap laporan dapat diekspor ke PDF, XLSX, atau CSV.

### 3.17 Pengguna, Pengaturan, dan Audit

- **Pengguna:** Sekretaris membuat akun pengurus dan menetapkan peran serta wilayahnya. Akun dapat dinonaktifkan kapan saja, dan sesi aktifnya langsung dicabut.
- **Pengaturan:** Ketua mengatur nama dan alamat kelurahan, jatuh tempo (default tanggal 10), denda keterlambatan (default nonaktif), nomor rekening, ambang persetujuan pembatalan, dan penanda tangan dokumen.
- **Audit:** Setiap perubahan penting dicatat dengan nilai sebelum dan sesudahnya. Audit dapat dicari berdasarkan pengguna, aksi, entitas, dan tanggal, dan bersifat hanya-baca.

---

## 4. Peran dan Hak Akses

Sistem memiliki delapan peran. Setiap akun memiliki satu peran.

| Kode                | Peran                          | Tanggung jawab utama                                                              |
| ------------------- | ------------------------------ | --------------------------------------------------------------------------------- |
| `pelindung`         | Pelindung                      | Membaca seluruh laporan dan realisasi; tidak mengubah data                        |
| `ketua`             | Ketua                          | Menyetujui tarif dan pembatalan besar; membuka periode; mengatur pengaturan utama |
| `sekretaris`        | Sekretaris                     | Data pelanggan, wilayah, kategori, akun pengurus, dan pengumuman                  |
| `bendahara`         | Bendahara                      | Pembayaran, verifikasi setoran, kas, tutup buku, dan usulan tarif                 |
| `seksi_iuran`       | Seksi Iuran                    | Penagihan, pencatatan pembayaran tunai, dan tunggakan di wilayah tugasnya         |
| `seksi_operasional` | Seksi Operasional              | Jadwal, rute, kendaraan, realisasi, dan kendala                                   |
| `seksi_penyuluhan`  | Seksi Penyuluhan dan Kesehatan | Kegiatan, peserta, dokumentasi, dan pengumuman edukasi                            |
| `warga`             | Warga                          | Tagihan, riwayat, kuitansi, dan keluhan milik sendiri                             |

Petugas lapangan yang tidak menggunakan aplikasi tidak memerlukan akun. Pencatatan dilakukan oleh Seksi Iuran atau Seksi Operasional.

Seluruh pembatasan ditegakkan di server. Petugas hanya dapat mengakses data di wilayah tugasnya. Warga hanya dapat mengakses data pelanggan yang ditautkan dengan akunnya.

---

## 5. Aturan Bisnis

| Aturan                                       | Keterangan                                                                                               |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Satu tagihan iuran per pelanggan per periode | Dijamin oleh constraint database                                                                         |
| Tarif berversi                               | Tarif yang sudah dipakai tidak diubah                                                                    |
| Jatuh tempo                                  | Default tanggal 10 setiap bulan                                                                          |
| Denda                                        | Nonaktif secara default. Jika diaktifkan, denda tercatat terpisah dari pokok dan memiliki batas maksimum |
| Uang                                         | Disimpan sebagai bilangan bulat Rupiah tanpa desimal                                                     |
| Zona waktu                                   | Tanggal bisnis memakai WIB (Asia/Jakarta). Timestamp disimpan dalam UTC                                  |
| Nomor dokumen                                | Berurutan per tahun untuk kuitansi, tagihan, setoran, dan tiket keluhan. Tidak ada nomor yang terlewati  |
| Pembayaran                                   | Tidak dapat diubah. Koreksi dilakukan dengan pembatalan lalu pencatatan baru                             |
| Pembatalan pembayaran                        | Bendahara, dan Ketua jika nominal di atas Rp 500.000                                                     |
| Tutup buku                                   | Mengunci periode. Hanya Ketua yang dapat membuka kembali                                                 |
| Tunggakan                                    | Sisa tagihan yang sudah melewati jatuh tempo menurut tanggal WIB hari ini                                |
| Audit                                        | Setiap perubahan penting tercatat dan tidak dapat dihapus                                                |

---

## 6. Arsitektur

```mermaid
flowchart LR
    U[Pengurus dan Warga] --> V[Vercel: Next.js]
    V --> A[Better Auth]
    V --> S[Lapisan Layanan]
    S --> D[Drizzle ORM]
    D --> N[(Neon Postgres)]
    V --> B[(Vercel Blob)]
    C[Vercel Cron] --> V
```

Alur kode bersifat satu arah:

1. **Halaman** (Server Components) membaca data melalui layanan.
2. **Server Actions** menerima perubahan dari formulir, memvalidasi input, lalu memanggil layanan.
3. **Lapisan layanan** (`src/server/services/`) menegakkan hak akses, aturan bisnis, transaksi, audit, dan notifikasi.
4. **Drizzle ORM** mengakses Neon.

Komponen klien hanya menangani interaksi lokal seperti membuka dialog dan menampilkan umpan balik. Komponen klien tidak menghitung nilai uang dan tidak mengakses database.

Route handler dipakai hanya untuk kebutuhan yang memang bukan perubahan data dari formulir: unduhan PDF, endpoint cron, dan endpoint autentikasi.

---

## 7. Tumpukan Teknologi

| Lapisan            | Teknologi                                       | Catatan                                               |
| ------------------ | ----------------------------------------------- | ----------------------------------------------------- |
| Framework          | Next.js 16 (App Router)                         | Server Components, Server Actions, dan Route Handlers |
| Bahasa             | TypeScript (strict)                             |                                                       |
| Runtime            | Node.js 22 LTS                                  |                                                       |
| UI                 | React 19, Tailwind CSS v4, shadcn/ui (Radix UI) |                                                       |
| Formulir           | React Hook Form dan Zod                         | Skema validasi yang sama dipakai di klien dan server  |
| Grafik             | Recharts                                        |                                                       |
| Database           | Neon Serverless Postgres                        | Dipasang melalui Vercel Marketplace                   |
| Driver             | `@neondatabase/serverless`                      | Satu-satunya driver untuk semua lingkungan            |
| ORM                | Drizzle ORM                                     | Skema TypeScript dan migrasi SQL                      |
| Autentikasi        | Better Auth                                     | Sesi berbasis cookie httpOnly                         |
| Penyimpanan berkas | Vercel Blob                                     | Bukti transfer, dokumentasi, dan lampiran keluhan     |
| PDF                | `@react-pdf/renderer`                           | Kuitansi, tagihan, surat peringatan, laporan          |
| Excel dan CSV      | ExcelJS, parser CSV                             | Ekspor laporan dan impor pelanggan                    |
| Penjadwalan        | Vercel Cron Jobs                                | Tugas harian                                          |
| Hosting            | Vercel (region `sin1`)                          | Deployment otomatis dari Git                          |
| Pengujian          | Vitest, Testing Library, Playwright             | Unit, integrasi, komponen, dan end-to-end             |
| Kualitas kode      | ESLint, Prettier, TypeScript                    |                                                       |
| Paket              | pnpm 9                                          |                                                       |

---

## 8. Struktur Proyek

```text
e-resik-teluk/
├── docs/                     Dokumentasi produk dan operasional
├── migrations/               Migrasi SQL yang dijalankan saat build
├── public/                   Aset statis
├── scripts/                  Migrasi, bootstrap, seed, dan pemeriksaan
├── src/
│   ├── app/
│   │   ├── (auth)/           Halaman masuk
│   │   ├── (dashboard)/      Modul pengurus
│   │   ├── (portal)/         Portal warga
│   │   └── api/              Autentikasi, cron, unduhan PDF, dan berkas
│   ├── components/           Komponen UI dan tata letak
│   ├── db/                   Skema Drizzle dan koneksi
│   ├── lib/                  Domain, konfigurasi, WIB, Rupiah, validator
│   ├── server/
│   │   ├── actions/          Server Actions
│   │   └── services/         Aturan bisnis, transaksi, audit, notifikasi
│   ├── env.ts                Validasi variabel lingkungan
│   └── middleware.ts         Pemeriksaan sesi
├── tests/
│   └── e2e/                  Skenario Playwright
├── drizzle.config.ts
├── playwright.config.ts
├── vercel.json               Region, perintah build, header keamanan, dan cron
└── vitest.config.ts
```

---

## 9. Memulai Pengembangan

Pengembangan memakai database Neon dari Vercel, sehingga tidak perlu menjalankan PostgreSQL di komputer sendiri.

### 9.1 Prasyarat

- Node.js 22 LTS atau lebih baru
- pnpm 9.12 atau lebih baru (`corepack enable`)
- Akses ke proyek Vercel dan Neon organisasi
- Vercel CLI (`pnpm dlx vercel` atau instalasi global)

### 9.2 Langkah

```bash
# 1. Ambil kode dan pasang dependensi
git clone https://github.com/OWNER/REPO.git
cd REPO
pnpm install

# 2. Hubungkan ke proyek Vercel (sekali)
vercel link

# 3. Unduh variabel lingkungan lingkungan Development
#    Lingkungan ini menunjuk ke branch dev Neon.
vercel env pull .env.local

# 4. Lengkapi variabel yang belum diisi (lihat bagian 10)
#    Buat nilai rahasia dengan:
openssl rand -base64 48

# 5. Terapkan migrasi ke branch dev
pnpm db:migrate

# 6. Buat Super Admin pertama (idempoten)
pnpm db:bootstrap

# 7. Jalankan aplikasi
pnpm dev
```

Buka `http://localhost:3000` dan masuk dengan akun dari langkah 6.

Untuk data contoh di branch dev:

```bash
pnpm db:seed
```

Perintah seed hanya berjalan jika `VERCEL_ENV` tidak bernilai `production`.

---

## 10. Variabel Lingkungan

Variabel divalidasi di `src/env.ts`. Aplikasi tidak akan berjalan jika variabel wajib tidak valid.

| Nama                       | Wajib               | Sumber               | Keterangan                                              |
| -------------------------- | ------------------- | -------------------- | ------------------------------------------------------- |
| `DATABASE_URL`             | Ya                  | Integrasi Neon       | URL koneksi pooled untuk runtime                        |
| `DATABASE_URL_UNPOOLED`    | Ya                  | Integrasi Neon       | URL koneksi langsung untuk migrasi                      |
| `BETTER_AUTH_SECRET`       | Ya                  | Manual               | Minimal 32 karakter acak                                |
| `BETTER_AUTH_URL`          | Ya                  | Manual               | URL dasar aplikasi, misalnya `http://localhost:3000`    |
| `APP_URL`                  | Ya                  | Manual               | URL aplikasi untuk tautan di dokumen                    |
| `CRON_SECRET`              | Ya                  | Manual               | Minimal 32 karakter acak; memverifikasi permintaan cron |
| `BLOB_READ_WRITE_TOKEN`    | Ya                  | Lampiran Vercel Blob | Akses penyimpanan berkas                                |
| `BOOTSTRAP_ADMIN_EMAIL`    | Saat `db:bootstrap` | Manual               | Email Super Admin pertama                               |
| `BOOTSTRAP_ADMIN_PASSWORD` | Saat `db:bootstrap` | Manual               | Kata sandi Super Admin pertama, minimal 12 karakter     |

Variabel `NODE_ENV` dan `VERCEL_ENV` diatur otomatis oleh Vercel.

Variabel rahasia tidak boleh di-commit. Berkas `.env.local` sudah masuk `.gitignore`.

---

## 11. Perintah

| Perintah                | Fungsi                          |
| ----------------------- | ------------------------------- |
| `pnpm dev`              | Server pengembangan             |
| `pnpm build`            | Build produksi                  |
| `pnpm start`            | Menjalankan hasil build         |
| `pnpm lint`             | ESLint tanpa peringatan         |
| `pnpm typecheck`        | Pemeriksaan tipe                |
| `pnpm format:check`     | Memeriksa format Prettier       |
| `pnpm test`             | Unit dan komponen               |
| `pnpm test:integration` | Tes integrasi terhadap database |
| `pnpm test:e2e`         | Skenario end-to-end Playwright  |
| `pnpm db:migrate`       | Menerapkan migrasi              |
| `pnpm db:bootstrap`     | Membuat Super Admin pertama     |
| `pnpm db:seed`          | Data contoh untuk pengembangan  |
| `pnpm db:studio`        | Drizzle Studio untuk inspeksi   |

---

## 12. Database dan Migrasi

- Skema didefinisikan di `src/db/schema/`. Perubahan diterapkan melalui berkas SQL di `migrations/`.
- Setiap migrasi berjalan dalam transaksi. Runner menyimpan checksum, sehingga berkas yang sudah diterapkan tidak boleh diubah. Perubahan dilakukan dengan migrasi baru.
- Migrasi dijalankan di perintah build Vercel, sebelum aplikasi dibangun, untuk setiap lingkungan.
- Perubahan harus kompatibel mundur. Kolom baru ditambahkan lebih dulu. Kolom lama dihapus pada migrasi berikutnya, setelah kode lama tidak lagi digunakan.
- Integritas dijaga oleh foreign key, constraint `CHECK` (misalnya `dibayar` tidak boleh melebihi total), dan indeks unik.

---

## 13. Pengujian dan CI

| Jenis      | Alat            | Cakupan                                                          |
| ---------- | --------------- | ---------------------------------------------------------------- |
| Unit       | Vitest          | Utilitas WIB, Rupiah, validasi, dan rumus laporan                |
| Integrasi  | Vitest          | Layanan yang menulis data, constraint, dan konkurensi pembayaran |
| Hak akses  | Vitest          | Setiap sel matriks hak akses, termasuk penolakan                 |
| Komponen   | Testing Library | Formulir dan keadaan galat                                       |
| End-to-end | Playwright      | Alur kritis dari pelanggan hingga kuitansi                       |

Aturan pengujian:

- Setiap kebutuhan prioritas tinggi memiliki minimal satu tes.
- Tes integrasi berjalan terhadap Neon branch khusus pengujian, bukan mock.
- Unit test dijalankan dengan dua zona waktu, UTC dan Asia/Jakarta, untuk memastikan perhitungan tanggal tidak bergantung pada zona server.

### Job CI

Workflow di `.github/workflows/ci.yml` berjalan pada setiap pull request dan push ke `main`.

| Job           | Isi                                                  |
| ------------- | ---------------------------------------------------- |
| `static`      | Lint, typecheck, dan format                          |
| `unit`        | Unit test pada dua zona waktu                        |
| `integration` | Migrasi dan tes integrasi pada Neon branch pengujian |
| `e2e`         | Build produksi dan Playwright                        |

Secret yang dibutuhkan di GitHub: `NEON_TEST_DATABASE_URL` dan `NEON_TEST_DATABASE_URL_UNPOOLED`, yang menunjuk ke branch pengujian Neon.

Pull request hanya dapat di-merge jika seluruh job hijau. Deployment production hanya berasal dari `main`.

---

## 14. Deployment

Deployment sepenuhnya dilakukan oleh Vercel.

### 14.1 Proyek Vercel

- Hubungkan repositori GitHub ke proyek Vercel.
- Branch `main` menjadi production. Setiap branch lain menjadi preview.
- Atur Ignored Build Step atau branch protection agar production hanya dibangun dari commit yang lolos CI.
- Region fungsi: `sin1` (Singapura).
- Perintah build: `pnpm db:migrate && pnpm build`.

### 14.2 Neon melalui Vercel Marketplace

- Pasang integrasi Neon dari Vercel Marketplace dan pilih region Singapura.
- Integrasi membuat branch untuk setiap lingkungan:
  - **Production:** branch default Neon.
  - **Preview:** branch per deployment preview, dibuat dari data production.
  - **Development:** branch `dev`, dipakai oleh `vercel env pull`.
- `DATABASE_URL` dan `DATABASE_URL_UNPOOLED` diisi otomatis oleh integrasi.

Catatan: branch preview menyalin data production sebagaimana yang disediakan integrasi. Pengaturan akses preview di Vercel harus dibatasi kepada anggota tim.

### 14.3 Variabel lingkungan di Vercel

Atur variabel dari bagian 10 untuk lingkungan Production dan Preview. Gunakan nilai rahasia yang berbeda untuk setiap lingkungan.

### 14.4 Rollback

- Rollback kode dilakukan dengan Instant Rollback di Vercel.
- Karena migrasi bersifat kompatibel mundur, rollback kode aman dilakukan tanpa mengubah database.
- Pemulihan data dilakukan dengan point-in-time restore di Neon ke branch baru.

---

## 15. Penjadwalan

Jadwal dalam UTC. Konversi ke WIB dengan menambah 7 jam.

| Tugas              | Jadwal UTC    | Waktu WIB         | Fungsi                                                          |
| ------------------ | ------------- | ----------------- | --------------------------------------------------------------- |
| `generate-tagihan` | `5 17 * * *`  | 00.05 setiap hari | Membuat tagihan pada tanggal 1 WIB. Aman dijalankan ulang.      |
| `tandai-tunggakan` | `15 17 * * *` | 00.15 setiap hari | Memperbarui status tunggakan dan membuat notifikasi jatuh tempo |

Jadwal ini berjalan di paket Vercel Hobby. Setiap route cron memeriksa header `Authorization: Bearer <CRON_SECRET>` dan menolak permintaan lain.

Konfigurasi di `vercel.json`:

```json
{
  "regions": ["sin1"],
  "buildCommand": "pnpm db:migrate && pnpm build",
  "crons": [
    { "path": "/api/cron/generate-tagihan", "schedule": "5 17 * * *" },
    { "path": "/api/cron/tandai-tunggakan", "schedule": "15 17 * * *" }
  ]
}
```

---

## 16. Keamanan

- **Autentikasi:** sesi berbasis cookie httpOnly. Akun yang dinonaktifkan langsung kehilangan akses. Akun dapat dibuat hanya oleh Sekretaris atau melalui bootstrap Super Admin.
- **Otorisasi:** setiap aksi memeriksa sesi, peran, lalu kepemilikan atau wilayah data di server.
- **Data pelanggan:** NIK disimpan sebagai teks biasa, dan hanya ditampilkan kepada Sekretaris dan Bendahara. Akses ke database dilindungi oleh kredensial dari Neon dan rahasia Vercel.
- **Berkas:** jenis berkas diperiksa dari isinya, bukan dari ekstensi. Ukuran maksimum 5 MB. Nama berkas diganti dengan UUID. Berkas diakses melalui rute yang memeriksa hak akses.
- **Header HTTP:** HSTS, Content-Security-Policy, X-Content-Type-Options, Referrer-Policy, dan X-Frame-Options dikonfigurasi di `vercel.json`.
- **Audit:** perubahan penting tercatat dan tidak dapat dihapus melalui aplikasi.
- **Log:** log tidak mencantumkan kata sandi, token, atau isi berkas.

---

## 17. Kontribusi

1. Buat branch dari `main` dengan awalan `feat/`, `fix/`, atau `chore/`.
2. Gunakan Conventional Commits, misalnya `feat(pembayaran): alokasi FIFO multi-tagihan`.
3. Pastikan `pnpm lint`, `pnpm typecheck`, dan `pnpm test` berhasil sebelum membuka pull request.
4. Perubahan skema, layanan keuangan, atau hak akses memerlukan dua reviewer. Salah satunya adalah pemilik domain: Bendahara untuk keuangan, atau Sekretaris untuk data pelanggan.
5. Pull request yang belum lengkap tidak boleh digabungkan ke `main`.

Kontak pengelola: `[nama dan email pengelola]`

---

## 18. Lisensi

`[Tentukan lisensi]`

---

**Kelurahan Teluk**: pengelolaan retribusi sampah yang tertib, transparan, dan akuntabel.
