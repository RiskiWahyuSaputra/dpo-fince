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
| Pengeluaran Lion / Universal | Dua buku pengeluaran terpisah (Universal punya kategori Listrik & air). Foto struk/nota pembelian, dibaca AI (Groq) lalu langsung masuk rekap per bulan dan per kategori; hasil AI ditandai "Perlu dicek"; bisa isi manual, ekspor Excel/PDF |
| Template Surat | Data perusahaan, rekening, penanda tangan, kode formulir, gambar kop / tanda tangan / stempel |
| Pengguna | Tambah pengguna (password dan/atau email Google), pilih peran, nonaktifkan, reset password; keamanan login (logout otomatis, hanya Google) |
| Hak Akses | Buat peran sendiri dan centang izinnya per menu: lihat, kelola, hapus, pengaturan, riwayat, backup |
| Riwayat & Backup | Riwayat aktivitas, tempat sampah (data terhapus bisa dipulihkan 30 hari), unduh backup database (khusus admin) |

Cetak: buka invoice/kuitansi, klik **Cetak / Simpan PDF**, pilih "Simpan sebagai PDF". Nama file mengikuti pola
`001_F_INV_XII_2026 - Nama- Lokasi` dan `261030_KW192_Nama`.

Kop surat adalah satu gambar A4 penuh (header + footer) yang diunggah di menu Template Surat; isi dokumen diberi
ruang yang diatur di Template Surat → Ruang kop surat (bawaan 55 mm atas, 38 mm bawah, 25 mm samping).

## Scan struk (AI Groq)

Menu Pengeluaran Lion dan Pengeluaran Universal membaca foto struk dengan model vision Groq. Buat API key gratis di
[console.groq.com/keys](https://console.groq.com/keys), lalu isi di `.env` server dan restart aplikasi:

```
GROQ_API_KEY=gsk_...
# opsional, dicoba berurutan bila model pertama tidak tersedia
GROQ_MODEL=qwen/qwen3.8-27b,meta-llama/llama-4-scout-17b-16e-instruct
```

Tanpa key, menu tetap bisa dipakai lewat **Isi manual**. Foto diperkecil di browser (maks. 1600 px) sebelum dikirim,
disimpan di database sebagai bukti, dan ikut ke tempat sampah bila datanya dihapus. Struk dengan tanggal dan total
sama dengan yang sudah ada diberi peringatan "mungkin sama". Semua hasil AI berstatus **Perlu dicek** sampai
seseorang membuka dan menyimpannya.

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

- Izin ada di `server/lib/izin.ts` (label tampilan di `src/lib/izin.ts`); setiap rute API memeriksa izinnya sendiri (`butuh(...)`).
- Peran **Admin** bawaan selalu punya semua izin dan tidak bisa diubah/dihapus. Peran **Staf** bawaan: lihat dan input, tanpa hapus/pengaturan.
- Pengguna hanya bisa memberi atau mengelola peran yang izinnya juga ia miliki, dan harus selalu ada minimal satu Admin aktif.

### Masuk dengan Google

1. Buka https://console.cloud.google.com/apis/credentials → *Create credentials* → *OAuth client ID* → tipe **Web application**.
2. *Authorized redirect URI*: `https://dpo-finance.my.id/api/auth/google/callback`.
3. Isi di `.env` server: `APP_URL=https://dpo-finance.my.id`, `GOOGLE_CLIENT_ID=...`, `GOOGLE_CLIENT_SECRET=...`, lalu `supervisorctl restart dpo-finance`.
4. Isi email Gmail tiap pengguna di menu Pengguna. Hanya email yang terdaftar yang bisa masuk.

Selama Client ID belum diisi, tombol Google tidak tampil dan login password tetap berjalan.

### Batas percobaan login

5 kali password salah dari satu perangkat/IP untuk satu username, 20 kali dari satu IP, atau 30 kali untuk satu username
dari mana saja: login dikunci 15 menit (password benar pun ditolak). Tercatat di Riwayat; admin bisa membuka kunci lebih cepat
di menu Pengguna → Keamanan login. Hitungan disimpan di memori, jadi ikut terhapus bila aplikasi di-restart.

### Cloudflare

`scripts/cloudflare-realip.sh` (dipanggil `deploy.sh`, diperbarui tiap Senin lewat cron) membuat Nginx membaca IP asli dari
header `CF-Connecting-IP`, hanya untuk alamat milik Cloudflare dan hanya di blok situs ini. Aplikasi memakai `trust proxy = loopback`.
Pengaturan di dasbor Cloudflare: DNS `A dpo-finance.my.id → 202.10.40.30` dan `www` dengan awan oranye (Proxied),
SSL/TLS **Full (strict)**.

### Logout otomatis

Diatur di menu Pengguna → Keamanan login (bawaan 2 jam). Dijaga di browser (peringatan 1 menit sebelumnya, berlaku di semua tab)
dan di server (kolom `sesi.terakhir_aktif`), jadi sesi yang ditinggal tetap tidak bisa dipakai.

### Backup

- Otomatis setiap hari 02.30 WIB lewat `/etc/cron.d/dpo-finance-backup` (dipasang `deploy.sh`), hasil di
  `/var/backups/dpo-finance/`, disimpan 14 hari. Log: `/var/log/dpo-finance-backup.log`.
- Manual di server: `bash /var/www/dpo-finance/scripts/backup-harian.sh`.
- Dari aplikasi: menu Riwayat & Backup → Backup → Unduh backup database (simpan salinan di luar server).
- Pulihkan: `gunzip -c backup.sql.gz | mysql dpo_finance`.
