import { persen, rupiah, tanggalIndo, terbilang } from '../lib/format'
import type { Kemitraan } from '../lib/types'

export type Pengaturan = Record<string, string>

/** "delapan juta rupiah" -> "Delapan Juta Rupiah" */
const kapital = (s: string) => s.replace(/(^|\s)\S/g, (h) => h.toUpperCase())

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

/** Daftar variabel yang bisa dipakai di template, beserta keterangannya */
export const DAFTAR_VARIABEL: [string, string][] = [
  ['no_fppk', 'Nomor FPPK'], ['no_mou', 'Nomor MOU'], ['no_pemberitahuan', 'Nomor surat pemberitahuan'],
  ['tanggal', 'Tanggal (8 Desember 2026)'], ['hari', 'Nama hari'], ['kota', 'Kota surat'],
  ['nama_mitra', 'Nama mitra'], ['nik', 'NIK'], ['ttl', 'Tanggal lahir'], ['pekerjaan', 'Pekerjaan'],
  ['alamat', 'Alamat (jalan)'], ['rt_rw', 'RT/RW'], ['desa', 'Desa/kelurahan'], ['kecamatan', 'Kecamatan'],
  ['kab_kota', 'Kabupaten/kota'], ['provinsi', 'Provinsi'], ['alamat_lengkap', 'Alamat lengkap'],
  ['paket', 'Paket (PRIO/POINT)'], ['cabang', 'Nama cabang'], ['kode_drm', 'Kode DRM'],
  ['persen', 'Persen kepemilikan'], ['nilai_kepemilikan', 'Nilai kepemilikan (Rp)'], ['nilai_terbilang', 'Nilai terbilang'],
  ['biaya_sewa_ruko', 'Biaya sewa ruko'], ['biaya_renovasi', 'Biaya renovasi'],
  ['bank', 'Bank'], ['norek', 'Nomor rekening'], ['atas_nama', 'Atas nama rekening'],
  ['perusahaan', 'Nama perusahaan'], ['alamat_perusahaan', 'Alamat perusahaan'], ['merek', 'Nama merek'],
  ['rekening_bank', 'Bank perusahaan'], ['rekening_nomor', 'No rekening perusahaan'], ['rekening_nama', 'Atas nama rekening perusahaan'],
  ['penandatangan', 'Nama penanda tangan'], ['jabatan_penandatangan', 'Jabatan penanda tangan'],
]

export function buatVariabel(k: Kemitraan, set: Pengaturan): Record<string, string> {
  const d = new Date(`${k.tanggal}T00:00:00`)
  const alamatLengkap = [k.alamat, k.rt_rw && `RT/RW ${k.rt_rw}`, k.desa && `Desa ${k.desa}`, k.kecamatan && `Kecamatan ${k.kecamatan}`,
    k.kab_kota, k.provinsi && `Provinsi ${k.provinsi}`].filter(Boolean).join(', ')
  // Harga paket 100%; data lama tanpa paket dihitung balik dari nilai ÷ persen
  const hargaPaket = k.harga_penuh || (k.persen > 0 ? Math.round((k.nilai_kepemilikan * 100) / k.persen) : 0)
  return {
    no_fppk: k.no_fppk, no_mou: k.no_mou, no_pemberitahuan: k.no_pemberitahuan,
    tanggal: tanggalIndo(k.tanggal), hari: Number.isNaN(d.getTime()) ? '' : HARI[d.getDay()], kota: set.kota_surat ?? '',
    nama_mitra: k.nama, nik: k.nik, ttl: k.ttl, pekerjaan: k.pekerjaan,
    alamat: k.alamat, rt_rw: k.rt_rw, desa: k.desa, kecamatan: k.kecamatan, kab_kota: k.kab_kota, provinsi: k.provinsi,
    alamat_lengkap: alamatLengkap,
    paket: k.paket ?? '', cabang: k.cabang ?? '', kode_drm: k.kode_drm ?? '',
    persen: persen(k.persen), nilai_kepemilikan: rupiah(k.nilai_kepemilikan), nilai_terbilang: kapital(terbilang(k.nilai_kepemilikan)),
    harga_paket: hargaPaket ? rupiah(hargaPaket) : '', harga_paket_terbilang: hargaPaket ? kapital(terbilang(hargaPaket)) : '',
    biaya_sewa_ruko: rupiah(k.biaya_sewa_ruko), biaya_renovasi: rupiah(k.biaya_renovasi),
    bank: k.bank, norek: k.norek, atas_nama: k.atas_nama,
    perusahaan: set.perusahaan_nama ?? '', alamat_perusahaan: set.perusahaan_alamat ?? '', merek: set.merek ?? '',
    rekening_bank: set.rekening_bank ?? '', rekening_nomor: set.rekening_nomor ?? '', rekening_nama: set.rekening_nama ?? '',
    penandatangan: set.penandatangan_nama ?? '', jabatan_penandatangan: set.penandatangan_jabatan ?? '',
  }
}

/** Data contoh untuk pratinjau di editor template */
export const contohKemitraan: Kemitraan = {
  id: 0, nomor_urut: 1, tanggal: '2026-12-08', no_fppk: '1/DR-BDV/FPPK/XII/2026', no_mou: '1/DR-BDV/MOU/XII/2026',
  no_pemberitahuan: '1/DR-BDV/SP/XII/2026', mitra_id: 0, paket_id: null, cabang_id: null, persen: 10,
  nilai_kepemilikan: 59_500_000, biaya_sewa_ruko: 82_500_000, biaya_renovasi: 90_000_000, link_fppk: '', link_mou: '',
  harga_penuh: 595_000_000, paket: 'POINT', kode_drm: 'DRM0000', cabang: 'Contoh Cabang',
  nama: 'Nama Mitra Contoh', nik: '3200000000000000', ttl: '1 Januari 1980', alamat: 'Jl. Contoh No. 1', rt_rw: '001/002',
  desa: 'Desa Contoh', kecamatan: 'Kecamatan Contoh', kab_kota: 'Kota Contoh', provinsi: 'Jawa Barat',
  pekerjaan: 'Karyawan Swasta', norek: '1234567890', bank: 'BCA', atas_nama: 'Nama Mitra Contoh',
}
