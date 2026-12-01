# Keputusan

## 2026-12-01 - Versi paket fondasi

- Masalah: Versi pnpm pada lingkungan bukan versi 9 yang tercantum README.
- Pilihan: Mengaktifkan pnpm 9.12.x melalui Corepack dan menggunakan versi paket yang kompatibel dari rangkaian Next.js 16.
- Alasan: Mematuhi prasyarat README dan menjaga reproducibility.
- Dampak: Kunci versi akan tercatat di `package.json` setelah scaffold.

## 2026-12-01 - Dokumen pelaksana fase awal

- Masalah: `docs/PLAN.md` dan `docs/decisions.md` tidak tersedia pada awal sesi.
- Pilihan: Membuat rencana ringkas dari fase AGENTS dan menyimpan keputusan awal di dokumen ini.
- Alasan: Dokumen tersebut merupakan sumber kebenaran wajib untuk melanjutkan pekerjaan.
- Dampak: Pekerjaan dimulai dari fase 0 dan status dilacak secara eksplisit.

## 2026-12-01 - Verifikasi lokal dan batas integrasi

- Masalah: Rencana awal mensyaratkan Neon, Vercel, kredensial eksternal, dan deployment untuk menyelesaikan tahap implementasi.
- Pilihan: Seluruh fitur diverifikasi secara lokal; tes integrasi menggunakan PostgreSQL lokal sungguhan; berkas dan penjadwalan diuji tanpa layanan terkelola. Integrasi Neon/Vercel dan deployment tidak termasuk kriteria penerimaan pada tahap mana pun.
- Alasan: Fitur harus dapat dibangun dan diuji tanpa akses penyedia eksternal, sambil menjaga konfigurasi infrastruktur mudah disesuaikan kelak.
- Dampak: Fase basis data mengutamakan PostgreSQL lokal; berkas dan tugas terjadwal dapat diverifikasi lokal; CI dan E2E tidak bergantung pada secret Neon/Vercel; deployment tidak menjadi blocker atau gerbang.

## 2026-12-01 - Driver database lokal

- Masalah: Koneksi database harus dapat dikembangkan dan diverifikasi tanpa integrasi Neon.
- Pilihan: Gunakan `postgres` bersama Drizzle ORM dan ambil URL koneksi dari `DATABASE_URL`.
- Alasan: Menjaga kode aplikasi pada PostgreSQL standar dan mengisolasi akses database di `src/db`.
- Dampak: Pengembangan memakai PostgreSQL lokal; penyesuaian infrastruktur di masa mendatang tetap terpisah dari aturan bisnis.

## 2026-12-01 - Pengaturan awal dan audit

- Masalah: Pengaturan kelurahan perlu tersimpan di database, sedangkan audit harus tahan terhadap perubahan setelah dicatat.
- Pilihan: Simpan pengaturan sebagai satu baris `app_settings` dengan constraint singleton; tetapkan default README yang diketahui pada migrasi; biarkan detail pengelola yang belum diberikan kosong. Simpan audit pada `audit_logs` dan tolak UPDATE/DELETE melalui trigger database. `actor_id` nullable sampai skema autentikasi tersedia.
- Alasan: Menegakkan nilai default dan sifat append-only di database tanpa menebak data pengelola atau membuat dependensi prematur pada skema autentikasi.
- Dampak: Seed pengaturan bersifat idempoten dan menolak production; identitas aktor dapat dihubungkan pada fase autentikasi.

## 2026-12-01 - Autentikasi lokal dan akun bootstrap

- Masalah: README menyebut delapan peran dan bootstrap Super Admin, tetapi tidak mendefinisikan peran Super Admin terpisah.
- Pilihan: Gunakan Better Auth 1.7.29 dengan adapter Drizzle resmi, autentikasi email/kata sandi, sesi database, dan pendaftaran mandiri dinonaktifkan. Akun bootstrap pertama memakai peran `ketua`, satu dari delapan peran README; nama, email, dan kata sandi disediakan melalui environment lokal. `region_id` tetap nullable sampai fase data wilayah.
- Alasan: Menjaga model peran sesuai README, mencegah pembuatan akun publik, dan tidak mengarang identitas pengelola atau struktur wilayah sebelum tersedia.
- Dampak: Akun awal dibuat melalui perintah lokal khusus; akun tambahan dan pemeriksaan otorisasi server ditangani pada F2-2.

## 2026-12-01 - Render halaman yang bergantung pada sesi

- Masalah: Halaman utama dan masuk membaca sesi dari header permintaan, sehingga Next.js 16.4.6 menolak validasi prerender instan untuk kedua rute.
- Pilihan: Tetapkan `export const instant = false` pada `/` dan `/sign-in`, sesuai rekomendasi runtime Next.js untuk rute yang perlu data permintaan secara blocking.
- Alasan: Sesi autentikasi berasal dari cookie permintaan dan tidak dapat ditentukan saat prerender.
- Dampak: Kedua halaman dirender saat diminta; build produksi dan alur E2E lokal lulus.

## 2026-12-01 - Pemetaan izin dan lingkup akses

- Masalah: README menetapkan tanggung jawab peran, tetapi belum menetapkan nama izin aplikasi untuk tiap aksi.
- Pilihan: Petakan izin hanya ke tanggung jawab yang tertulis pada README; peran seksi wajib memiliki dan cocok dengan ID wilayah, sedangkan akses warga wajib cocok dengan pemilik data.
- Alasan: Menegakkan prinsip hak minimum tanpa menambah peran atau kewenangan bisnis.
- Dampak: Matriks izin berada di `src/lib/access-control.ts`; ID wilayah tetap berupa teks sampai data wilayah tersedia pada fase berikutnya.

## 2026-12-01 - Provisioning akun oleh Sekretaris

- Masalah: Akun pengurus dibuat langsung oleh Sekretaris, sementara alur verifikasi email belum menjadi bagian autentikasi lokal.
- Pilihan: Akun yang dibuat Sekretaris ditandai terverifikasi; perubahan peran, wilayah, atau status menghapus seluruh sesi akun tersebut.
- Alasan: Akun dibuat melalui proses administratif tepercaya dan perubahan otorisasi harus segera berlaku.
- Dampak: Kata sandi awal diberikan pada saat pembuatan akun; verifikasi email tidak menjadi prasyarat untuk login akun yang diprovisikan Sekretaris.

## 2026-12-01 - Pencegahan eskalasi peran sendiri

- Masalah: Sekretaris memiliki izin untuk menetapkan peran akun, termasuk ketika akun yang dipilih adalah akunnya sendiri.
- Pilihan: Tolak perubahan peran pada akun milik aktor yang sedang masuk.
- Alasan: Mencegah pengguna menaikkan hak aksesnya sendiri melalui pengelolaan akun.
- Dampak: Perubahan peran akun Sekretaris harus dilakukan oleh Sekretaris lain; penolakan diuji pada integrasi dengan PostgreSQL lokal.

## 2026-12-01 - Struktur wilayah dan kategori

- Masalah: README menetapkan wilayah berjenjang RW, RT, atau blok, tetapi belum menetapkan bentuk relasi, kode wilayah, atau kolom kategori.
- Pilihan: Simpan wilayah sebagai hierarki RW → RT → blok dengan kode unik yang dimasukkan Sekretaris dan dinormalisasi menjadi huruf kapital alfanumerik; simpan kategori sebagai nama unik tanpa atribut tambahan.
- Alasan: Hierarki mendukung penugasan wilayah dan kode stabil yang diperlukan pada kode pelanggan, tanpa menambahkan aturan tarif ke data kategori.
- Dampak: Perubahan tipe hierarki tidak disediakan; wilayah induk yang masih memiliki anak dan wilayah yang ditugaskan ke akun tidak dapat dihapus. Foreign key wilayah akun ditambahkan `NOT VALID` agar ID teks lama tetap tersimpan; penetapan baru divalidasi server. Relasi pelanggan aktif dilindungi bersama skema pelanggan pada F3-2, ketika tabel pelanggan tersedia.

## 2026-12-01 - Data pelanggan, kode, dan akun warga

- Masalah: README menetapkan data, format kode, status, dan tautan akun warga, tetapi belum menentukan lingkup nomor urut kode, tanggal berhenti layanan, perubahan wilayah, dan penghapusan sebelum tabel tagihan/pembayaran tersedia.
- Pilihan: Gunakan satu urutan database enam digit untuk seluruh kode `PLG-`; kode menyimpan kode wilayah saat dibuat dan tidak berubah saat wilayah pelanggan diperbarui. NIK opsional tidak dibuat unik karena README tidak mensyaratkannya. Status selain aktif wajib menyimpan tanggal berhenti layanan yang dimasukkan Sekretaris; status aktif mengosongkannya. Tautan akun warga opsional dan satu-ke-satu, hanya menerima akun aktif berperan `warga`; perubahan akun tertaut ke peran lain ditolak. Data pelanggan hanya dinonaktifkan/dipindahkan, bukan dihapus permanen pada fase ini. Wilayah dan kategori yang masih dirujuk pelanggan mana pun tidak dapat dihapus.
- Alasan: Urutan global menjaga kode unik tanpa nomor yang bergantung pada perubahan wilayah. Tanggal akhir eksplisit mempertahankan batas layanan tanpa memakai timestamp untuk tanggal bisnis. Retensi konservatif mencegah kehilangan riwayat sebelum skema tagihan/pembayaran tersedia untuk memeriksa kelayakan penghapusan.
- Dampak: Kode pelanggan tetap stabil setelah perubahan wilayah; status nonaktif maupun pindah tidak menerima tagihan baru setelah tanggal berhenti. Penghapusan permanen pelanggan ditunda sampai riwayat tagihan/pembayaran dapat diperiksa. Perlindungan master juga mencakup pelanggan nonaktif agar referensi wilayah/kategori tidak terputus.

## 2026-12-01 - Templat dan impor CSV pelanggan

- Masalah: README mensyaratkan templat resmi dan validasi setiap baris, tetapi belum menentukan nama kolom, pemetaan wilayah/kategori, atau perilaku jika sebagian baris tidak valid.
- Pilihan: Templat CSV berisi kolom `nama`, `nik`, `nomor_hp`, `alamat`, `kode_wilayah`, `nama_kategori`, `tanggal_mulai_layanan`, `status`, `tanggal_berhenti_layanan`, dan `email_warga`. NIK, tanggal berhenti untuk pelanggan aktif, dan email warga boleh kosong. Wilayah dicocokkan melalui kode, kategori melalui nama, serta akun warga melalui email. Pratinjau tidak menulis data; satu kesalahan menggagalkan seluruh impor. Konfirmasi mengulang validasi server dan menyimpan semua baris valid dalam satu transaksi dengan audit. Ukuran berkas dibatasi 5 MB.
- Alasan: Kolom mengikuti seluruh data pelanggan dan aturan status di README 3.3, tanpa mengandalkan ID internal database dalam berkas yang diedit petugas. Impor atomik mencegah hasil parsial ketika satu baris salah atau referensi berubah setelah pratinjau.
- Dampak: Kolom tetap dan format RFC CSV diproses dengan `csv-parse`. Kode pelanggan tetap dibuat server; pengimpor harus memperbaiki semua kesalahan sebelum menyimpan. Berkas lebih besar dari 5 MB harus dipisah sebelum diimpor.

## 2026-12-01 - Versi tarif dan keputusan Ketua

- Masalah: README menetapkan tarif per kategori dengan wilayah opsional dan tanggal berlaku, tetapi tidak menetapkan kunci versi atau cara menjaga riwayat dari perubahan langsung.
- Pilihan: Satu usulan atau tarif disetujui per kategori, lingkup wilayah, dan tanggal berlaku. Tarif ditolak tetap menjadi riwayat tetapi tidak menghalangi usulan pengganti dengan tanggal yang sama. Alasan wajib disimpan untuk persetujuan maupun penolakan. Database mengizinkan hanya transisi satu kali dari diusulkan ke status akhir dan menolak perubahan atau penghapusan tarif setelahnya.
- Alasan: Kunci tersebut mencegah dua nilai aktif untuk versi efektif yang sama; alasan pada kedua keputusan menjaga jejak pertimbangan Ketua; constraint dan trigger melindungi aturan versi di luar validasi layanan.
- Dampak: Tarif umum dan tarif khusus wilayah dapat memiliki tanggal berlaku yang sama. README belum menentukan prioritas tarif khusus wilayah ketika tagihan memilih tarif; pemilihan itu ditunda ke fase tagihan dan harus diputuskan sebelum implementasi generate tagihan. Audit dan notifikasi untuk usulan/keputusan disimpan dalam transaksi yang sama; tampilan notifikasi umum tetap mengikuti fase notifikasi.

## 2026-12-01 - Pemilihan tarif untuk tagihan bulanan

- Masalah: README menetapkan tarif berdasarkan kategori, wilayah opsional, dan tanggal berlaku, tetapi belum menetapkan prioritas tarif saat tagihan bulanan dibuat.
- Pilihan: Pilih tarif disetujui terbaru yang berlaku pada hari pertama periode. Tarif untuk wilayah terdekat dalam hierarki pelanggan mengalahkan tarif wilayah induk; tarif wilayah mengalahkan tarif umum. Jika tidak ada tarif wilayah yang berlaku, gunakan tarif umum yang berlaku.
- Alasan: Urutan spesifik-ke-umum mengikuti hierarki RW/RT/blok dan menghasilkan satu nilai deterministik untuk satu periode bulanan, termasuk saat tarif berubah di tengah bulan.
- Dampak: Tarif yang berlaku pada tanggal pertama periode dipakai untuk seluruh tagihan periode tersebut. Pemilihan dilakukan ulang hanya untuk tagihan yang belum pernah dibuat; tagihan yang ada tidak berubah ketika tarif baru diterbitkan.

## 2026-12-01 - Kelayakan dan jatuh tempo tagihan

- Masalah: README tidak mengatur prorata pelanggan yang mulai atau berhenti layanan di tengah bulan, maupun jatuh tempo tanggal yang tidak tersedia pada bulan tertentu.
- Pilihan: Tagihkan satu tarif bulanan penuh jika masa layanan pelanggan beririsan dengan periode; tetapkan jatuh tempo pada tanggal pengaturan, dibatasi ke hari terakhir bulan jika diperlukan.
- Alasan: Tidak menambahkan rumus prorata yang tidak ditentukan README, dan tetap menghormati tanggal jatuh tempo tanpa menghasilkan tanggal kalender yang tidak valid.
- Dampak: Tanggal mulai harus sebelum/di dalam akhir periode dan tanggal berhenti harus setelah/di dalam awal periode agar periode memenuhi syarat; tagihan selalu memakai bilangan Rupiah bulat.

## 2026-12-01 - Nomor dokumen tagihan

- Masalah: README mensyaratkan nomor tagihan berurutan per tahun tanpa celah, tetapi belum menetapkan formatnya atau mekanisme pengalokasian.
- Pilihan: Gunakan format `TAG-YYYY-NNNNNN` dan pencacah baris database per tahun yang dikunci serta diperbarui di transaksi penerbitan.
- Alasan: Pencacah transaksional dapat dikembalikan bersama transaksi gagal, tidak seperti sequence PostgreSQL yang dapat meninggalkan celah saat rollback.
- Dampak: Nomor diberikan saat tagihan diterbitkan; pembatalan tidak menghapus atau menggunakan ulang nomor.

## 2026-12-01 - Snapshot tagihan dan pencatatan denda

- Masalah: Data pelanggan dapat berubah setelah tagihan terbit, dan README mensyaratkan pokok serta denda tercatat terpisah.
- Pilihan: Simpan snapshot kode/nama/alamat pelanggan, wilayah, kategori, tarif, periode, dan nominal pada tagihan; pokok tidak dapat diubah setelah diterbitkan. Kolom denda terpisah dan dimulai dari nol ketika tagihan dibuat.
- Alasan: Dokumen dan riwayat tagihan harus tetap merepresentasikan data saat diterbitkan; rumus denda belum ditentukan README dan pengaturan denda default nonaktif.
- Dampak: Perubahan data pelanggan atau tarif berikutnya tidak mengubah tagihan lama. Perhitungan denda aktif ditangani pada fase tunggakan dengan batas pengaturan yang ada.
