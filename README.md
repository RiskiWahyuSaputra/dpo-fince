# DPO Fince

Sistem administrasi bizdev: data kemitraan, generate dokumen (FPPK, MOU, surat pemberitahuan),
cash in, dan rekap bulanan. Menggantikan spreadsheet **ADM BIZDEV SISTEM**.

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

## Menu

| Menu | Isi |
| --- | --- |
| Data Kemitraan | Data mitra + kemitraan, nomor FPPK/MOU otomatis, cetak FPPK + Surat Pemberitahuan dan MOU |
| Cash In | Pembayaran masuk, bisa dikaitkan ke kemitraan |
| Rekap Bulanan | Rekap penjualan & cash in per bulan, per cabang, unduh Excel |
| Pengaturan | Perusahaan & kop (gambar kop, tanda tangan), cabang (kode DRM), paket, template dokumen, impor Excel |

## Struktur

- `server/` API Express: `schema.sql`, `migrate.ts`, `routes/*.ts`
- `src/pages/` halaman per menu, `src/menu.ts` daftar menu sidebar
- `src/dokumen/` render template dokumen
