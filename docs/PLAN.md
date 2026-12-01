# PLAN

## Fase 0 - Fondasi

| ID   | Tugas                                                                                      | Bagian README | Dependensi | Status  |
| ---- | ------------------------------------------------------------------------------------------ | ------------- | ---------- | ------- |
| F0-1 | Inisialisasi Next.js 16, React 19, Tailwind CSS v4, TypeScript strict, dan struktur proyek | 7, 8          | -          | selesai |
| F0-2 | Konfigurasi ESLint, Prettier, Vitest, Playwright, dan skrip perintah                       | 11, 13        | F0-1       | selesai |
| F0-3 | Tambahkan dokumentasi status, keputusan, dan rencana awal                                  | 8             | -          | selesai |
| F0-4 | Jalankan gerbang kualitas fondasi dan catat hasilnya                                       | 11, 13        | F0-1, F0-2 | selesai |

## Fase 1 - Basis Data dan Konfigurasi

| ID   | Tugas                                                    | Bagian README | Dependensi | Status   |
| ---- | -------------------------------------------------------- | ------------- | ---------- | -------- |
| F1-1 | Tambahkan validasi env, koneksi Neon, dan Drizzle        | 7, 10, 12     | F0-4       | menunggu |
| F1-2 | Tambahkan skema awal, pengaturan, migrasi, dan seed aman | 3.17, 5, 12   | F1-1       | menunggu |

## Fase 2 dan seterusnya

Urutan pelaksanaan mengikuti fase pada [AGENTS.md](../AGENTS.md): autentikasi; data induk; tarif; tagihan; pembayaran; tunggakan; setoran; kas; operasional; penyuluhan; portal; laporan; cron dan keamanan; deployment dan E2E.
