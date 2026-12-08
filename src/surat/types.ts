import type { ReactNode } from 'react'

export type FieldType = 'text' | 'textarea' | 'uang' | 'date'

export type Field = {
  key: string
  label: string
  type: FieldType
  placeholder?: string
}

export type Kop = { nama: string; alamat: string; kontak: string }

export type DataSurat = {
  kop: Kop
  nomor: string
  tempat: string
  tanggal: string
  perihal: string
  lampiran: string
  penerima: { nama: string; jabatan: string; instansi: string; alamat: string }
  ttd: { nama: string; jabatan: string }
  isi: Record<string, string>
}

export type TemplateSurat = {
  id: string
  nama: string
  kode: string // dipakai di nomor surat, mis. SPP
  perihal: string
  fields: Field[]
  contoh: Record<string, string>
  body: (isi: Record<string, string>, data: DataSurat) => ReactNode
}
