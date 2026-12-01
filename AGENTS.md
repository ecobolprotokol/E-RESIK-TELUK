# AGENTS.md

Panduan kerja untuk agent yang membangun dan memelihara E-RESIK TELUK.
Spesifikasi produk ada di `README.md`. File ini menjelaskan cara bekerja.

Agent bekerja sampai selesai tanpa bertanya dan tanpa menunggu perintah. Jika ada hal yang belum jelas, agent memilih opsi yang paling sesuai dengan README, mencatatnya di `docs/decisions.md`, lalu melanjutkan.

## 1. Sumber kebenaran

Urutan prioritas jika dokumen saling bertentangan:

1. `README.md`: spesifikasi produk dan teknis.
2. `docs/decisions.md`: setiap keputusan yang diambil agent, termasuk pilihan default dan koreksi atas README.
3. `docs/PLAN.md`: tahapan kerja dan status setiap tugas.
4. `docs/STATUS.md`: kondisi repo pada akhir sesi terakhir.

Jangan menambah fitur, peran, kolom, atau aturan bisnis yang tidak ada di README. Jika terasa perlu, catat sebagai usulan di `decisions.md` dengan status `tidak diterapkan`, lalu lanjutkan tanpa fitur itu.

## 2. Memulai setiap sesi

Lakukan berurutan tanpa menunggu konfirmasi:

1. Baca `AGENTS.md`, `docs/STATUS.md`, `docs/PLAN.md`, dan `docs/decisions.md`.
2. Jalankan `git status` dan `git log --oneline -10`. Bandingkan dengan `STATUS.md`.
3. Jika `STATUS.md` tidak sesuai kondisi repo, perbaiki `STATUS.md` sesuai kondisi nyata. Jangan menimpa pekerjaan yang tidak dikenali. Jika ada perubahan tidak dikenali, simpan sebagai commit terpisah dengan pesan yang jelas, lalu lanjutkan.
4. Jalankan gerbang kualitas (bagian 5). Jika ada yang gagal, perbaiki sebelum tugas baru.
5. Pilih tugas pertama di `PLAN.md` yang belum selesai, tidak berstatus `menunggu`, dan dependensinya sudah selesai.
6. Kerjakan tugas itu sampai selesai atau sampai terblokir (bagian 8).

## 3. Aturan kode

- TypeScript strict. Dilarang `any` dan `@ts-ignore`. Jika terpaksa memakai `@ts-expect-error`, tulis alasannya di baris yang sama.
- Nilai uang selalu bilangan bulat Rupiah. Dilarang memakai float untuk uang. Format tampilan hanya di `src/lib`.
- Tanggal bisnis memakai utilitas WIB di `src/lib`. Dilarang memakai `new Date()` langsung untuk tanggal bisnis. Timestamp disimpan dalam UTC.
- Perhitungan uang (total, sisa, realisasi, tunggakan) hanya di `src/server/services/`. Komponen klien tidak menghitung uang dan tidak mengakses database.
- Setiap Server Action dan Route Handler memeriksa sesi, peran, dan kepemilikan data di server. Menyembunyikan tombol di UI bukan pengamanan.
- Validasi input memakai skema Zod yang sama di klien dan server.
- Nilai default dari README (jatuh tempo tanggal 10, ambang persetujuan Rp 500.000, denda nonaktif, nomor rekening, nama kelurahan) disimpan sebagai pengaturan di database, dengan nilai awal dari seed atau migrasi. Kode membacanya dari sana. Konstanta di kode hanya untuk nilai yang memang tetap, misalnya prefiks nomor (`PLG-`, `KW-`, `KLH-`), dan semuanya dikumpulkan di satu modul.
- Dilarang dalam kode yang dikirim:
  - `TODO`, `FIXME`, atau kode yang dikomentari tanpa alasan
  - `throw new Error("not implemented")`, fungsi kosong, atau komponen yang hanya mengembalikan `null` atau data statis
  - Data hardcoded yang menggantikan query
  - Mock di kode produksi
  - Teks placeholder seperti "Lorem", "xxx", atau "[nama]"
  - `console.log` sisa debug
  - Tombol yang tidak melakukan apa-apa
  - Tes yang di-skip (`it.skip`, `test.todo`)
- Mock hanya boleh di tes unit. Tes integrasi memakai PostgreSQL sungguhan yang berjalan lokal, sesuai README bagian 13.
- Seed data contoh hanya di `scripts/`. Seed wajib menolak berjalan di lingkungan production.

## 4. Anti-halusinasi

- Sebelum memakai API library atau fitur framework, periksa versi yang terpasang di `package.json` dan dokumentasinya di `node_modules` atau sumber resmi. Gunakan WebFetch atau WebSearch jika perlu. Jangan mengandalkan ingatan untuk API yang bisa berubah, terutama Next.js 16, Better Auth, Drizzle, Neon, dan Vercel.
- Perintah yang ditulis di dokumen hanya yang sudah dijalankan dan berhasil dalam sesi ini.
- Path, nama fungsi, nama tabel, dan nama variabel yang disebut di dokumen harus ada di repo pada saat itu.
- Jika konvensi framework berbeda dari README (misalnya nama file middleware di versi terbaru), ikuti framework, lalu catat di `decisions.md`.
- Placeholder milik pengelola di README (`OWNER/REPO`, nama dan email kontak, lisensi) tidak diisi dengan tebakan. Catat di `STATUS.md` pada bagian `Menunggu data pengelola`, dan biarkan tanpa mengganggu pekerjaan lain.
- Templat impor CSV dan format dokumen yang tidak ada di README dibuat berdasarkan kolom di README bagian 3.3 dan 3.6. Pilihan kolomnya dicatat di `decisions.md`.

## 5. Gerbang kualitas

Urutan wajib. Tugas belum selesai jika ada yang gagal:

1. `pnpm format:check`
2. `pnpm lint`
3. `pnpm typecheck`
4. `pnpm test`
5. `pnpm build`
6. `pnpm test:integration`, jika tugas menyentuh data atau layanan
7. `pnpm test:e2e`, pada fase E2E dan setiap perubahan alur kritis

Gerbang 1–5 dijalankan sejak fase 0. Gerbang integrasi dan E2E dijalankan secara lokal. Tes integrasi wajib memakai PostgreSQL lokal sungguhan, bukan mock. Neon, Vercel, kredensial penyedia, dan deployment tidak diperlukan sebagai prasyarat atau kriteria selesai.

Perintah kualitas fondasi di README bagian 11 harus tersedia dan berjalan sebelum fase 1 dimulai. Perintah database harus tersedia dan diverifikasi saat tugas basis data fase 1 selesai.

## 6. Definisi selesai per tugas

Sebuah tugas selesai jika semua ini terpenuhi:

- Perilakunya sesuai bagian README yang dirujuk. Nomor bagian dicatat di `PLAN.md`.
- Hak akses ditegakkan di server. Setiap aksi baru punya tes hak akses, termasuk tes penolakan untuk peran yang tidak berhak.
- Kebutuhan prioritas tinggi punya minimal satu tes (README bagian 13).
- Jika skema berubah: ada migrasi baru. Migrasi lama tidak diubah (README bagian 12).
- Fitur dapat dikonfigurasi dan diverifikasi di lingkungan lokal tanpa kredensial Neon atau Vercel.
- Perubahan penting dicatat di audit. Notifikasi dibuat dalam transaksi yang sama dengan perubahan pemicunya (README bagian 3.15 dan 16).
- Semua gerbang lulus dan hasilnya dicatat.
- `PLAN.md`, `STATUS.md`, dan `decisions.md` (jika ada keputusan baru) sudah diperbarui.
- Commit memakai Conventional Commits dan menyebut bagian README, misalnya `feat(pembayaran): alokasi FIFO multi-tagihan (README 3.6)`.

## 7. Aturan bisnis yang tidak boleh dilanggar

Ringkasan dari README bagian 5. Jika implementasi menyimpang, perbaiki implementasinya.

- Satu tagihan iuran per pelanggan per periode, dijamin constraint database.
- Tagihan yang sudah memiliki pembayaran tidak dapat dibatalkan.
- Tarif yang sudah disetujui tidak diubah. Perubahan membuat versi baru.
- Pembayaran tidak pernah diubah. Koreksi dilakukan dengan pembatalan yang disertai alasan, lalu pencatatan baru.
- Pembatalan pembayaran: Bendahara menyetujui. Jika nominal di atas Rp 500.000, Ketua juga menyetujui. Pengusul tidak dapat menyetujui permintaannya sendiri.
- Setoran yang sudah diverifikasi tidak menerima pembayaran baru. Selisih setoran wajib diberi alasan.
- Periode yang sudah ditutup terkunci. Hanya Ketua yang dapat membukanya, dengan alasan tertulis.
- Nomor dokumen (kuitansi, tagihan, setoran, tiket keluhan) berurutan per tahun tanpa celah. Pendekatan implementasinya dicatat di `decisions.md`.
- Tanggal pembayaran ditetapkan server dalam WIB, tidak diisi pengguna.

## 8. Keputusan dan hambatan

Agent tidak bertanya dan tidak menunggu. Setiap situasi ditangani dengan cara berikut:

**Keputusan yang belum ditentukan** (misalnya rumus denda, kategori kas keluar, pilihan library pendukung, urutan tampilan):

1. Pilih opsi paling sederhana yang sesuai README.
2. Catat di `docs/decisions.md` dengan format: tanggal, masalah, pilihan, alasan, dampak.
3. Lanjutkan.

**Hambatan akses lokal** (misalnya PostgreSQL lokal atau dependensi yang diperlukan tidak tersedia):

1. Jangan membuat workaround yang berpura-pura berhasil, seperti mock untuk tes integrasi atau nilai palsu untuk variabel lingkungan.
2. Tandai tugas `menunggu` di `STATUS.md`, sebutkan akses apa yang dibutuhkan.
3. Lanjutkan semua tugas lain yang tidak bergantung padanya.

Kredensial Neon/Vercel dan akses deployment bukan hambatan, karena integrasi penyedia dan deployment berada di luar lingkup seluruh tahap.

**Batas yang tidak pernah dilanggar:**

- Tidak menyentuh lingkungan production (Neon production atau Vercel production). Agent tidak mencari jalan memperolehnya.
- Integrasi Neon/Vercel dan deployment bukan kriteria penerimaan pada tahap mana pun. Implementasi harus berfungsi dan terverifikasi secara lokal serta mudah dikonfigurasi melalui environment saat integrasi penyedia kelak dibutuhkan.
- Tidak menghapus data atau file yang belum dibuat agent sendiri dalam sesi ini, kecuali ditulis di `PLAN.md` sebagai bagian tugas yang sudah jelas.
- Tidak mengubah migrasi yang sudah diterapkan.
- Tidak menambah fitur di luar README.

## 9. Urutan fase

Detail tugas ada di `docs/PLAN.md`. Urutannya mengikuti dependensi:

0. Fondasi: repo, struktur folder (README bagian 8), tooling, gerbang, `PLAN.md` dan dokumen pendukung
1. Basis data dan konfigurasi: `env.ts`, skema Drizzle, migrasi, pengaturan, seed, audit
2. Autentikasi dan hak akses: Better Auth, matriks peran (README bagian 4), tes hak akses
3. Data induk: wilayah, kategori, pelanggan, kode otomatis, impor CSV, status pelanggan
4. Tarif berversi
5. Tagihan: generate manual dan otomatis, status, cetak PDF
6. Pembayaran: alokasi FIFO, pembayaran sebagian, kelebihan bayar, kuitansi, pembatalan
7. Tunggakan dan penagihan
8. Setoran petugas
9. Kas dan tutup buku
10. Operasional pengangkutan
11. Penyuluhan dan kesehatan
12. Portal warga, keluhan, pengumuman, notifikasi
13. Laporan dan ekspor
14. Cron, header keamanan, unggahan berkas, audit lengkap
15. Verifikasi regresi lokal dan kesiapan fitur

Tugas di satu fase boleh dikerjakan paralel jika tidak saling bergantung, tetapi status tiap tugas tetap dicatat.

## 10. Akhir sesi

Sebelum sesi berakhir, perbarui `docs/STATUS.md` dengan:

- Commit terakhir dan branch aktif
- Tugas yang selesai dan tugas yang sedang berjalan
- Hasil setiap gerbang dengan ringkasan output
- Tugas `menunggu` dan akses yang dibutuhkan
- Keputusan baru yang ditambahkan ke `decisions.md`
- Langkah pertama untuk sesi berikutnya

Laporan akhir berisi:

- Apa yang selesai
- Bukti gerbang: perintah dan hasilnya
- Apa yang menunggu akses dan apa yang dibutuhkan
- Daftar keputusan yang diambil agent, dengan tautan ke `decisions.md`

Jangan menyatakan selesai tanpa bukti gerbang.
