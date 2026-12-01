# PLAN

## Fase 0 - Fondasi

| ID   | Tugas                                                                                      | Bagian README | Dependensi | Status  |
| ---- | ------------------------------------------------------------------------------------------ | ------------- | ---------- | ------- |
| F0-1 | Inisialisasi Next.js 16, React 19, Tailwind CSS v4, TypeScript strict, dan struktur proyek | 7, 8          | -          | selesai |
| F0-2 | Konfigurasi ESLint, Prettier, Vitest, Playwright, dan skrip perintah                       | 11, 13        | F0-1       | selesai |
| F0-3 | Tambahkan dokumentasi status, keputusan, dan rencana awal                                  | 8             | -          | selesai |
| F0-4 | Jalankan gerbang kualitas fondasi dan catat hasilnya                                       | 11, 13        | F0-1, F0-2 | selesai |

## Fase 1 - Basis Data dan Konfigurasi

| ID   | Tugas                                                         | Bagian README | Dependensi | Status  |
| ---- | ------------------------------------------------------------- | ------------- | ---------- | ------- |
| F1-1 | Tambahkan validasi env, koneksi PostgreSQL lokal, dan Drizzle | 7, 10, 12     | F0-4       | selesai |
| F1-2 | Tambahkan skema awal, pengaturan, migrasi, dan seed aman      | 3.17, 5, 12   | F1-1       | selesai |

## Fase 2 - Autentikasi dan Hak Akses

| ID   | Tugas                                             | Bagian README | Dependensi | Status  |
| ---- | ------------------------------------------------- | ------------- | ---------- | ------- |
| F2-1 | Implementasikan Better Auth, sesi, dan akun lokal | 4, 6, 7, 10   | F1-2       | selesai |
| F2-2 | Tegakkan hak akses server dan pengelolaan akun    | 3.17, 4, 16   | F2-1       | selesai |

## Fase 3 - Data Induk

| ID   | Tugas                                                                     | Bagian README | Dependensi | Status  |
| ---- | ------------------------------------------------------------------------- | ------------- | ---------- | ------- |
| F3-1 | Implementasikan wilayah/kategori, hierarki, kode, dan pengelolaannya      | 3.2, 4        | F2-2       | selesai |
| F3-2 | Implementasikan data pelanggan, kode, pencarian, status, dan relasi warga | 3.2, 3.3      | F3-1       | selesai |
| F3-3 | Implementasikan templat dan impor CSV dengan validasi per baris           | 3.3           | F3-2       | selesai |

## Fase 4 - Tarif

| ID   | Tugas                                                                                              | Bagian README | Dependensi | Status  |
| ---- | -------------------------------------------------------------------------------------------------- | ------------- | ---------- | ------- |
| F4-1 | Implementasikan tarif berversi per kategori/wilayah, tanggal berlaku, dasar hukum, dan persetujuan | 3.4, 4        | F3-1       | selesai |

## Fase 5 - Tagihan

| ID   | Tugas                                                                                       | Bagian README  | Dependensi | Status  |
| ---- | ------------------------------------------------------------------------------------------- | -------------- | ---------- | ------- |
| F5-1 | Tambahkan skema tagihan, pemilihan tarif berlaku, nomor berurutan, dan generator idempotent | 3.5, 3.15, 5   | F4-1       | selesai |
| F5-2 | Implementasikan pratinjau dan penerbitan manual per wilayah dengan akses dan notifikasi     | 3.5, 3.15, 4   | F5-1       | selesai |
| F5-3 | Implementasikan PDF tagihan individual/massal dan pemanggil jadwal otomatis yang aman       | 3.5, 7, 10     | F5-1       | selesai |
| F5-4 | Verifikasi lokal penuh F5 dan dokumentasikan hasilnya                                       | 3.5, 5, 11, 13 | F5-2, F5-3 | selesai |

## Fase berikutnya

Urutan pelaksanaan selanjutnya mengikuti [AGENTS.md](../AGENTS.md): pembayaran; tunggakan; setoran; kas; operasional; penyuluhan; portal, keluhan, dan pengumuman; laporan; cron, keamanan, dan audit; lalu regresi lokal dan E2E.

## Kriteria penyelesaian proyek

- Seluruh fitur pada README selesai dan berfungsi.
- Integrasi Neon/Vercel dan deployment bukan kriteria penerimaan pada fase mana pun.
- Seluruh alur dapat dijalankan dan diverifikasi lokal dengan PostgreSQL sungguhan untuk tes integrasi.
- Konfigurasi infrastruktur dipisahkan dari aturan bisnis agar dapat disesuaikan kelak.
