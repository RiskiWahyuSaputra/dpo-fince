// Draf awal template dokumen. Isi sebenarnya diubah lewat menu Template Dokumen.
// Sintaks lengkap ada di menu Template Dokumen > "Cara menulis template".

export const templateDefault = [
  {
    jenis: 'FPPK',
    judul: 'Formulir Pemesanan Paket Kerjasama (FPPK)',
    isi: `# FORMULIR PEMESANAN PAKET KERJASAMA (FPPK)
Nomor: {{no_fppk}}


## I. DATA CALON MITRA


Nama Lengkap | {{nama_mitra}}
Nomor Induk Kependudukan (NIK) | {{nik}}
Tempat & Tanggal Lahir | {{ttl}}
Alamat Domisili Lengkap | {{alamat_lengkap}}
Pekerjaan / Jenis Usaha | {{pekerjaan}}


## II. DETAIL PEMESANAN PAKET
|| Keterangan | Nilai / Keterangan
|| Jenis Paket: | Jual Beli Paket Usaha dan Kerjasama Pengelolaan Cabang {{kode_drm}} / {{merek}} {{cabang}}
|| Total Nilai Proyek Cabang: | {{harga_paket}},- ({{harga_paket_terbilang}})
|| Porsi Kepemilikan: | {{persen}}
|| Nilai Pembayaran Uang: | {{nilai_kepemilikan}}


## III. PERNYATAAN DAN PERSETUJUAN
Saya yang bertanda tangan di bawah ini menyatakan bahwa:
1. Data yang saya berikan di atas adalah benar dan dapat dipertanggungjawabkan.
2. Saya bersedia membeli **Paket Usaha Cabang {{merek}}** dan berpartisipasi dalam **Kerja Sama Pengelolaan** sebagaimana diatur dalam *Perjanjian Jual Beli dan Kerja Sama Pengelolaan Cabang {{merek}}*.
3. Saya memahami bahwa dana yang saya setorkan akan digunakan sepenuhnya untuk pembangunan, pengadaan aset, dan modal kerja cabang sesuai sistem **{{perusahaan}}**.
4. Hak lokasi tidak akan diberikan kepada orang lain jika pembayaran sesuai dengan *timeline* persetujuan.
5. Progress pendirian cabang akan dimulai setelah calon mitra telah melakukan lunas 100%.
6. Saya telah membaca, memahami, dan menyetujui seluruh ketentuan yang berlaku dalam program **Kemitraan {{merek}}**.
Demikian formulir ini saya isi dengan sebenarnya untuk dipergunakan sebagaimana mestinya.


## IV. TANDA TANGAN DAN VERIFIKASI
{{kota}}, {{tanggal}}
[tanda-tangan]
Calon Mitra | Pihak Verifikasi ({{perusahaan}})
@{{nama_mitra}} | {{penandatangan}}
{{kode_drm}} | {{jabatan_penandatangan}}
[/tanda-tangan]`,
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
    isi: `# SURAT PEMBERITAHUAN
Nomor: {{no_pemberitahuan}}


Kepada Yth.
Calon Mitra {{merek}}
Di Tempat


Dengan hormat,


Sehubungan dengan proses pemesanan Paket Usaha dan Kerja Sama Pengelolaan Cabang {{merek}}, bersama ini kami sampaikan ketentuan *timeline* pembayaran yang berlaku sebagai berikut:


## *Booking Fee*
1. *Booking Fee* merupakan pembayaran awal yang berfungsi sebagai pengikat pemesanan lokasi dan porsi kepemilikan usaha senilai Rp500.000,- (Lima Ratus Ribu Rupiah).
2. *Booking Fee* berlaku selama 3 (tiga) hari kalender sejak tanggal pembayaran untuk dilanjutkan ke tahap pembayaran *Down Payment* (DP).
3. Apabila dalam jangka waktu tersebut tidak dilakukan pembayaran DP, maka hak atas lokasi dan porsi kepemilikan yang telah dipesan dapat dialihkan kepada calon mitra lainnya tanpa pemberitahuan lebih lanjut.
## *Down Payment* (DP)
1. Pembayaran *Down Payment* (DP) merupakan tahap lanjutan setelah *Booking Fee* dan berlaku paling lama 7 (tujuh) hari kalender sebelum tahap pelunasan.
2. Apabila pelunasan tidak dilakukan sesuai dengan timeline yang telah ditetapkan, maka status kepemilikan dapat dinyatakan sebagai *Open Sale*, dan hak atas lokasi dapat dialihkan kepada pihak lain.
3. Pengembalian dana yang telah dibayarkan akan dilakukan setelah terdapat pihak pengganti yang melakukan pelunasan atas lokasi tersebut.


## Mekanisme Pembayaran


1. Pembayaran dapat dilakukan melalui rekening PIHAK PERTAMA dengan detail sebagai berikut:
   Nama Bank: | {{rekening_bank}}
   Nomor Rekening: | {{rekening_nomor}}
   Atas Nama: | {{rekening_nama}}
2. Calon mitra wajib mengirimkan konfirmasi beserta bukti transfer pembayaran kepada pihak {{perusahaan}} setelah transfer dilakukan.
3. {{perusahaan}} wajib memberikan laporan keuangan pengelolaan usaha secara berkala setiap bulan dan setiap tahun kepada calon mitra.


Demikian surat pemberitahuan ini disampaikan untuk menjadi perhatian dan pedoman dalam proses kemitraan. Atas kerja sama dan komitmen yang baik, kami ucapkan terima kasih.


Hormat kami,
{{perusahaan}}


[tanda-tangan gambar=1 kiri]
@{{penandatangan}}
{{jabatan_penandatangan}}
{{perusahaan}}
[/tanda-tangan]`,
  },
]
