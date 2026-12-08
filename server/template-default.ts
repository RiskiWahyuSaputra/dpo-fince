// Draf awal template dokumen. Isi sebenarnya diubah lewat menu Template Dokumen.
// Sintaks: "# Judul", "## Subjudul", "Label | nilai" (baris tabel), baris kosong = paragraf baru,
// [ttd] tanda tangan perusahaan, [ttd-dua] tanda tangan dua pihak, --- ganti halaman, {{variabel}}.

export const templateDefault = [
  {
    jenis: 'FPPK',
    judul: 'Formulir Pendaftaran Program Kemitraan',
    isi: `# FORMULIR PENDAFTARAN PROGRAM KEMITRAAN
Nomor: {{no_fppk}}

## A. Data Calon Mitra
Nama lengkap | {{nama_mitra}}
NIK | {{nik}}
Tempat, tanggal lahir | {{ttl}}
Alamat | {{alamat}}
RT/RW | {{rt_rw}}
Desa/Kelurahan | {{desa}}
Kecamatan | {{kecamatan}}
Kabupaten/Kota | {{kab_kota}}
Provinsi | {{provinsi}}
Pekerjaan | {{pekerjaan}}

## B. Data Kemitraan
Paket kemitraan | {{paket}}
Cabang | {{cabang}} ({{kode_drm}})
Persentase kepemilikan | {{persen}}
Nilai kepemilikan | {{nilai_kepemilikan}} ({{nilai_terbilang}})
Biaya sewa ruko | {{biaya_sewa_ruko}}
Biaya renovasi | {{biaya_renovasi}}

## C. Rekening Bagi Hasil
Bank | {{bank}}
Nomor rekening | {{norek}}
Atas nama | {{atas_nama}}

Dengan ini saya menyatakan bahwa data yang saya isi di atas adalah benar dan saya bersedia mengikuti ketentuan program kemitraan {{perusahaan}}.

{{kota}}, {{tanggal}}

[ttd-dua]`,
  },
  {
    jenis: 'MOU',
    judul: 'Nota Kesepahaman Kemitraan (MOU)',
    isi: `# NOTA KESEPAHAMAN KEMITRAAN
Nomor: {{no_mou}}

Pada hari ini {{hari}}, tanggal {{tanggal}}, yang bertanda tangan di bawah ini:

Nama | {{penandatangan}}
Jabatan | {{jabatan_penandatangan}}
Alamat | {{alamat_perusahaan}}

dalam hal ini bertindak untuk dan atas nama {{perusahaan}}, selanjutnya disebut PIHAK PERTAMA.

Nama | {{nama_mitra}}
NIK | {{nik}}
Tempat, tanggal lahir | {{ttl}}
Pekerjaan | {{pekerjaan}}
Alamat | {{alamat_lengkap}}

dalam hal ini bertindak untuk dan atas nama diri sendiri, selanjutnya disebut PIHAK KEDUA.

## Pasal 1 — Objek Kemitraan
PIHAK KEDUA mengikuti program kemitraan paket {{paket}} pada cabang {{cabang}} (kode {{kode_drm}}) dengan persentase kepemilikan {{persen}} senilai {{nilai_kepemilikan}} ({{nilai_terbilang}}).

## Pasal 2 — Biaya Operasional Awal
Biaya sewa ruko sebesar {{biaya_sewa_ruko}} dan biaya renovasi sebesar {{biaya_renovasi}} untuk cabang tersebut diatur sesuai ketentuan yang berlaku.

## Pasal 3 — Bagi Hasil
Bagi hasil dibayarkan ke rekening {{bank}} nomor {{norek}} atas nama {{atas_nama}}.

## Pasal 4 — Penutup
Nota kesepahaman ini dibuat rangkap dua, masing-masing bermeterai cukup dan mempunyai kekuatan hukum yang sama.

[ttd-dua]`,
  },
  {
    jenis: 'PEMBERITAHUAN',
    judul: 'Surat Pemberitahuan',
    isi: `Nomor | {{no_pemberitahuan}}
Perihal | Pemberitahuan Kemitraan

Kepada Yth.
{{nama_mitra}}
{{alamat_lengkap}}

Dengan hormat,

Bersama surat ini kami memberitahukan bahwa pendaftaran kemitraan Bapak/Ibu dengan nomor FPPK {{no_fppk}} dan MOU {{no_mou}} untuk paket {{paket}} di cabang {{cabang}} telah kami terima, dengan persentase kepemilikan {{persen}} senilai {{nilai_kepemilikan}}.

Demikian pemberitahuan ini kami sampaikan. Atas kepercayaan Bapak/Ibu kami ucapkan terima kasih.

{{kota}}, {{tanggal}}

[ttd]`,
  },
]
