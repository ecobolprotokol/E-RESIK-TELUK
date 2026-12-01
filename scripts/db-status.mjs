const action = process.argv[2];

if (!action) {
  console.error("Aksi database tidak ditentukan.");
  process.exit(1);
}

console.error(
  `Perintah ${action} belum tersedia pada fase 0. Database belum dikonfigurasi.`,
);
process.exit(1);
