export type Cabang = { id: number; kode_drm: string; nama: string }
export type Paket = { id: number; kode: string; harga_penuh: number; biaya_sewa_ruko: number; biaya_renovasi: number }

export type Mitra = {
  nama: string; nik: string; ttl: string; alamat: string; rt_rw: string; desa: string; kecamatan: string
  kab_kota: string; provinsi: string; pekerjaan: string; norek: string; bank: string; atas_nama: string
}

export type Kemitraan = Mitra & {
  id: number
  nomor_urut: number
  tanggal: string
  no_fppk: string
  no_mou: string
  no_pemberitahuan: string
  mitra_id: number
  paket_id: number | null
  cabang_id: number | null
  persen: number
  nilai_kepemilikan: number
  biaya_sewa_ruko: number
  biaya_renovasi: number
  link_fppk: string
  link_mou: string
  paket: string | null
  harga_penuh: number | null
  kode_drm: string | null
  cabang: string | null
}

export type CashIn = {
  id: number
  tanggal: string
  nama: string
  cabang_id: number | null
  kemitraan_id: number | null
  nominal: number
  keterangan: string
  kode_drm: string | null
  cabang: string | null
  no_fppk: string | null
}
