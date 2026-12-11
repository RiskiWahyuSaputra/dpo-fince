# DPO Finance

Aplikasi keuangan untuk membuat **invoice** dan **kuitansi** dengan format resmi perusahaan,
nomor otomatis, dan cetak / simpan PDF langsung dari browser.

Stack: React + Vite (frontend), Express (API), MySQL/MariaDB.

## Menjalankan

```bash
npm install
cp .env.example .env      # isi koneksi MySQL
npm run db:migrate        # buat database, tabel, data awal, dan user admin
npm run dev               # API :3001 + web :5173
```

Buka http://localhost:5173, login `admin` / `admin12345` (atau nilai `ADMIN_PASSWORD` saat migrasi pertama),
lalu ganti password lewat nama pengguna di kiri bawah.

Produksi: `npm run build && npm start` (satu server di `PORT`, menyajikan API dan web).

### Data contoh (seeder, khusus lokal)

```bash
npm run db:seed              # isi data contoh: 15 invoice (4 kasbon), 27 kuitansi, 33 tukar voucher
npm run db:seed -- --hapus   # hapus data contoh saja
```

Tanggal mengikuti 6 bulan terakhir dari hari ini, jadi dashboard dan rekap langsung terisi. Data dimasukkan
lewat API aplikasi (nomor otomatis dan validasi sama dengan input biasa). ID data contoh dicatat di
`server/.seed.json`, sehingga menjalankan ulang atau `--hapus` hanya menghapus data contoh, bukan data lain.
Seeder menolak berjalan bila `DB_NAME` bukan `test_*` atau `NODE_ENV=production`.

## Menu

| Menu | Isi |
| --- | --- |
| Dashboard | Rekap per tahun: total tagihan, dibayar, sisa, uang diterima, grafik dan tabel per bulan, tagihan belum lunas, kuitansi terbaru |
| Invoice | Tagihan ke mitra, nomor otomatis `001/F/INV/XII/2026`, rincian beberapa baris, status bayar dari kuitansi terkait |
| Kuitansi | Bukti terima uang, nomor otomatis `001/F/KUI/XII/2026`, bisa diisi otomatis dari invoice |
| Template Surat | Data perusahaan, rekening, penanda tangan, kode formulir, gambar kop / tanda tangan / stempel |
| Pengguna & Akses | Tambah pengguna, peran admin/staf, nonaktifkan akun, reset password (khusus admin) |
| Riwayat & Backup | Riwayat aktivitas, tempat sampah (data terhapus bisa dipulihkan 30 hari), unduh backup database (khusus admin) |

Cetak: buka invoice/kuitansi, klik **Cetak / Simpan PDF**, pilih "Simpan sebagai PDF". Nama file mengikuti pola
`001_F_INV_XII_2026 - Nama- Lokasi` dan `261030_KW192_Nama`.

Kop surat adalah satu gambar A4 penuh (header + footer) yang diunggah di menu Template Surat; isi dokumen diberi
ruang yang diatur di Template Surat → Ruang kop surat (bawaan 55 mm atas, 38 mm bawah, 25 mm samping).

## Struktur

- `server/` API Express: `schema.sql`, `migrate.ts`, `routes/dokumen.ts` (invoice + kuitansi)
- `src/dokumen/` tampilan cetak invoice dan kuitansi
- `src/pages/` halaman per menu, `src/menu.ts` daftar menu sidebar

## Penomoran

Nomor dibuat otomatis: nomor urut terbesar yang sudah ada + 1, lalu bulan (Romawi) dan tahun dari tanggal dokumen.
Invoice `001/F/INV/XII/2026`, kuitansi `001/F/KUI/XII/2026`. Mengubah dokumen tidak mengubah nomor urutnya.

## Deploy (VPS)

Aplikasi berjalan di `/var/www/dpo-finance` (Node 22 lewat supervisor, program `dpo-finance`, di belakang Nginx + SSL Let's Encrypt).
Untuk update setelah `git push` ke `main`, jalankan di VPS:

```
bash /var/www/dpo-finance/deploy.sh
```

Skrip ini menarik kode terbaru dari GitHub, menjalankan `npm ci`, migrasi database, build, lalu me-restart aplikasi. `.env` di server tidak ikut berubah.
Log aplikasi: `tail -f /var/log/dpo-finance.log`.

### Hak akses

- **Admin**: semua akses.
- **Staf**: melihat, mencetak, mengekspor, membuat, dan mengubah data. Tidak bisa menghapus, mengubah Template Surat,
  mengelola pengguna, atau membuka riwayat/backup. Dijaga di server (`wajibAdmin`), bukan hanya disembunyikan di tampilan.

### Backup

- Otomatis setiap hari 02.30 WIB lewat `/etc/cron.d/dpo-finance-backup` (dipasang `deploy.sh`), hasil di
  `/var/backups/dpo-finance/`, disimpan 14 hari. Log: `/var/log/dpo-finance-backup.log`.
- Manual di server: `bash /var/www/dpo-finance/scripts/backup-harian.sh`.
- Dari aplikasi: menu Riwayat & Backup → Backup → Unduh backup database (simpan salinan di luar server).
- Pulihkan: `gunzip -c backup.sql.gz | mysql dpo_finance`.
