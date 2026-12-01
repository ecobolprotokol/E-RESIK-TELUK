# AGENTS.md

Panduan kerja untuk agent yang membangun dan memelihara E-RESIK TELUK.
Spesifikasi produk ada di `README.md`. File ini menjelaskan cara bekerja.

## 1. Sumber kebenaran

Urutan prioritas jika dokumen saling bertentangan:

1. `README.md`: spesifikasi produk dan teknis.
2. `docs/decisions.md`: keputusan teknis, termasuk koreksi atas README yang sudah disetujui pengguna.
3. `docs/PLAN.md`: tahapan kerja dan status setiap tugas.
4. `docs/STATUS.md`: kondisi repo pada akhir sesi terakhir.
5. `docs/questions.md`: hal yang belum jelas dan menunggu jawaban pengguna.

Jangan menambah fitur, peran, kolom, atau aturan bisnis yang tidak ada di README atau `decisions.md`. Jika terasa perlu, tulis usulan di `questions.md`.

## 2. Memulai setiap sesi

Lakukan berurutan sebelum menulis kode:

1. Baca `AGENTS.md`, `docs/STATUS.md`, `docs/PLAN.md`, dan `docs/questions.md`.
2. Jalankan `git status` dan `git log --oneline -10`. Bandingkan dengan `STATUS.md`.
3. Jika ada perubahan yang belum di-commit atau `STATUS.md` tidak sesuai kondisi repo, perbaiki `STATUS.md` lebih dulu dan laporkan ke pengguna. Jangan menimpa pekerjaan yang tidak kamu kenali.
4. Jalankan gerbang kualitas (bagian 5) pada kondisi sekarang. Jika ada yang gagal, perbaiki itu sebelum tugas baru.
5. Pilih tugas pertama di `PLAN.md` yang belum selesai dan dependensinya sudah selesai.
6. Beri tahu pengguna dalam satu kalimat apa yang akan dikerjakan.

## 3. Aturan kode

- TypeScript strict. Dilarang `any` dan `@ts-ignore`. Jika benar-benar perlu `@ts-expect-error`, tulis alasannya di baris yang sama.
- Nilai uang selalu bilangan bulat Rupiah. Dilarang memakai float untuk uang. Format tampilan hanya di `src/lib`.
- Tanggal bisnis memakai utilitas WIB di `src/lib`. Dilarang memakai `new Date()` langsung untuk tanggal bisnis. Timestamp disimpan dalam UTC.
- Perhitungan uang (total, sisa, realisasi, tunggakan) hanya di `src/server/services/`. Komponen klien tidak menghitung uang dan tidak mengakses database.
- Setiap Server Action dan Route Handler memeriksa sesi, peran, dan kepemilikan data di server. Menyembunyikan tombol di UI bukan pengamanan.
- Validasi input memakai skema Zod yang sama di klien dan server.
- Nilai default dari README (jatuh tempo tanggal 10, ambang persetujuan Rp 500.000, denda nonaktif, nomor rekening, nama kelurahan) disimpan sebagai pengaturan di database, dengan nilai awal dari seed atau migrasi. Kode membacanya dari sana. Konstanta di kode hanya untuk nilai yang memang tetap, misalnya prefiks format nomor (`PLG-`, `KW-`, `KLH-`), dan semuanya dikumpulkan di satu modul.
- Dilarang dalam kode yang dikirim:
  - `TODO`, `FIXME`, atau kode yang dikomentari tanpa alasan
  - `throw new Error("not implemented")`, fungsi kosong, atau komponen yang hanya mengembalikan `null` atau data statis
  - Data hardcoded yang menggantikan query
  - Mock di kode produksi
  - Teks placeholder seperti "Lorem", "xxx", atau "[nama]"
  - `console.log` sisa debug
  - Tombol yang tidak melakukan apa-apa
  - Tes yang di-skip (`it.skip`, `test.todo`) tanpa catatan di `questions.md`
- Mock hanya boleh di tes unit. Tes integrasi memakai database sungguhan (branch pengujian Neon), sesuai README bagian 13.
- Seed data contoh hanya di `scripts/`. Seed harus menolak berjalan jika `VERCEL_ENV` bernilai `production`.

## 4. Anti-halusinasi

- Sebelum memakai API library atau fitur framework, periksa versi yang terpasang di `package.json` dan dokumentasinya di `node_modules` atau sumber resmi. Pakai WebFetch atau WebSearch jika perlu. Jangan mengandalkan ingatan untuk API yang bisa berubah, terutama Next.js 16, Better Auth, Drizzle, Neon, dan Vercel.
- Perintah yang ditulis di dokumen hanya yang sudah dijalankan dan berhasil dalam sesi ini.
- Path, nama fungsi, nama tabel, dan nama variabel yang disebut di dokumen harus ada di repo pada saat itu.
- Jika konvensi framework berbeda dari nama file di README (misalnya nama file middleware di versi terbaru), ikuti framework, lalu catat di `decisions.md` dengan alasannya.
- Jangan mengisi placeholder milik pengelola di README (`OWNER/REPO`, nama dan email kontak, lisensi). Catat sebagai pertanyaan.
- Jangan membuat data, format dokumen, atau templat (misalnya templat impor CSV) tanpa dasar di README. Jika dasarnya kurang, usulkan di `questions.md` dengan default yang masuk akal.

## 5. Gerbang kualitas

Urutan wajib. Tugas belum selesai jika ada yang gagal:

1. `pnpm format:check`
2. `pnpm lint`
3. `pnpm typecheck`
4. `pnpm test`
5. `pnpm build`
6. `pnpm test:integration`, jika tugas menyentuh data atau layanan
7. `pnpm test:e2e`, pada fase E2E dan setiap perubahan alur kritis

Gerbang 1–5 bisa dijalankan sejak fase 0. Gerbang 6–7 membutuhkan branch Neon pengujian. Jika belum tersedia, tugas yang membutuhkannya berstatus `menunggu` di `STATUS.md`. Tugas itu tidak boleh ditandai selesai, dan tes integrasi tidak boleh diganti mock.

Setiap perintah di README bagian 11 harus ada di `package.json` dan berjalan sebelum fase 1 dimulai.

## 6. Definisi selesai per tugas

Sebuah tugas selesai jika semua ini terpenuhi:

- Perilakunya sesuai bagian README yang dirujuk. Nomor bagian dicatat di `PLAN.md`.
- Hak akses ditegakkan di server. Setiap aksi baru punya tes hak akses, termasuk tes penolakan untuk peran yang tidak berhak.
- Kebutuhan prioritas tinggi punya minimal satu tes (README bagian 13).
- Jika skema berubah: ada migrasi baru. Migrasi lama tidak diubah (README bagian 12).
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

## 8. Hal yang butuh persetujuan pengguna

Jangan dikerjakan sendiri. Catat di `questions.md`, lalu tunggu jawaban:

- Mengganti stack atau menambah dependency di luar yang tersebut di README (menambah dependency pendukung yang jelas perlu boleh, dicatat di `decisions.md`).
- Mengubah skema yang sudah pernah diterapkan ke branch apa pun selain pengembangan.
- Menghapus data atau file.
- Mengubah aturan keuangan atau hak akses.
- Menyentuh lingkungan production (Neon production atau Vercel production). Agent tidak punya akses ini dan tidak boleh mencari jalan memperolehnya.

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
15. Deployment dan E2E

Tugas di satu fase boleh dikerjakan paralel jika tidak saling bergantung, tetapi status tiap tugas tetap dicatat.

## 10. Akhir sesi

Sebelum sesi berakhir, perbarui `docs/STATUS.md` dengan:

- Commit terakhir dan branch aktif
- Tugas yang selesai dan tugas yang sedang berjalan
- Hasil setiap gerbang dengan ringkasan output
- Blocker, termasuk tugas `menunggu` dan apa yang dibutuhkan
- Pertanyaan baru yang ditambahkan ke `questions.md`
- Langkah pertama untuk sesi berikutnya

Laporan ke pengguna berisi:

- Apa yang selesai
- Bukti gerbang: perintah dan hasilnya
- Apa yang belum selesai dan alasannya
- Keputusan yang perlu diambil pengguna

Jangan menyatakan selesai tanpa bukti gerbang.
