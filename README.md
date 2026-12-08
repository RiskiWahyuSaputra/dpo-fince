# DPO Fince

Sistem administrasi bizdev & keuangan: data kemitraan, generate dokumen (FPPK, MOU, surat pemberitahuan),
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
| Data Kemitraan | Data mitra + kemitraan. Nomor `NNN/DR-BDV/FPPK\|MOU\|SP/<bulan romawi>/<tahun>` otomatis, nilai kepemilikan = persen × harga paket |
| Cash In | Pembayaran masuk, bisa dikaitkan ke kemitraan |
| Rekap Bulanan | Rekap penjualan & cash in per bulan, per cabang, unduh Excel |
| Template Dokumen | Teks FPPK, MOU, surat pemberitahuan dengan `{{variabel}}` |
| Master Data | Cabang (kode DRM), paket (PRIO/POINT), data perusahaan & penanda tangan |
| Impor Excel | Impor sheet DATA dan REKAP CASH IN dari spreadsheet lama (aman diulang) |
| Generate Surat | Surat keuangan umum (permohonan pembayaran, penagihan, keterangan lunas) |

## Struktur

- `server/` API Express: `schema.sql`, `migrate.ts`, `routes/*.ts`
- `src/pages/` halaman per menu, `src/menu.ts` daftar menu sidebar
- `src/dokumen/` render template dokumen
