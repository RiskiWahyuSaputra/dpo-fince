import type { ChangeEvent } from 'react'
import { angka } from '../lib/format'
import type { DataSurat, Field, TemplateSurat } from './types'

type Props = {
  data: DataSurat
  template: TemplateSurat
  onChange: (next: DataSurat) => void
}

function Input({ label, value, onChange, type = 'text', placeholder, multiline }: {
  label: string
  value: string
  onChange: (v: string) => void
  type?: string
  placeholder?: string
  multiline?: boolean
}) {
  const handle = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value)
  return (
    <label className="field">
      <span>{label}</span>
      {multiline ? (
        <textarea rows={3} value={value} onChange={handle} placeholder={placeholder} />
      ) : (
        <input type={type} value={value} onChange={handle} placeholder={placeholder} />
      )}
    </label>
  )
}

export default function SuratForm({ data, template, onChange }: Props) {
  const set = <K extends keyof DataSurat>(k: K, v: DataSurat[K]) => onChange({ ...data, [k]: v })
  const setIn = <K extends 'kop' | 'penerima' | 'ttd'>(k: K, sub: keyof DataSurat[K], v: string) =>
    onChange({ ...data, [k]: { ...data[k], [sub]: v } })
  const setIsi = (key: string, v: string) => onChange({ ...data, isi: { ...data.isi, [key]: v } })

  const renderField = (f: Field) => {
    const v = data.isi[f.key] ?? ''
    if (f.type === 'uang') {
      const tampil = v ? new Intl.NumberFormat('id-ID').format(angka(v)) : ''
      return (
        <Input key={f.key} label={`${f.label} (Rp)`} value={tampil} placeholder="0"
          onChange={(x) => setIsi(f.key, String(angka(x) || ''))} />
      )
    }
    return (
      <Input key={f.key} label={f.label} value={v} placeholder={f.placeholder}
        type={f.type === 'date' ? 'date' : 'text'} multiline={f.type === 'textarea'}
        onChange={(x) => setIsi(f.key, x)} />
    )
  }

  return (
    <div className="form">
      <fieldset>
        <legend>Isi {template.nama.toLowerCase()}</legend>
        {template.fields.map(renderField)}
      </fieldset>

      <fieldset>
        <legend>Surat</legend>
        <Input label="Nomor surat" value={data.nomor} onChange={(v) => set('nomor', v)} />
        <Input label="Perihal" value={data.perihal} onChange={(v) => set('perihal', v)} />
        <Input label="Lampiran" value={data.lampiran} placeholder="-" onChange={(v) => set('lampiran', v)} />
        <div className="row">
          <Input label="Tempat" value={data.tempat} onChange={(v) => set('tempat', v)} />
          <Input label="Tanggal" type="date" value={data.tanggal} onChange={(v) => set('tanggal', v)} />
        </div>
      </fieldset>

      <fieldset>
        <legend>Penerima</legend>
        <Input label="Nama" value={data.penerima.nama} onChange={(v) => setIn('penerima', 'nama', v)} />
        <Input label="Jabatan" value={data.penerima.jabatan} onChange={(v) => setIn('penerima', 'jabatan', v)} />
        <Input label="Instansi" value={data.penerima.instansi} onChange={(v) => setIn('penerima', 'instansi', v)} />
        <Input label="Alamat" value={data.penerima.alamat} onChange={(v) => setIn('penerima', 'alamat', v)} />
      </fieldset>

      <fieldset>
        <legend>Kop &amp; penanda tangan</legend>
        <Input label="Nama perusahaan" value={data.kop.nama} onChange={(v) => setIn('kop', 'nama', v)} />
        <Input label="Alamat perusahaan" value={data.kop.alamat} onChange={(v) => setIn('kop', 'alamat', v)} />
        <Input label="Telepon / email" value={data.kop.kontak} onChange={(v) => setIn('kop', 'kontak', v)} />
        <div className="row">
          <Input label="Nama penanda tangan" value={data.ttd.nama} onChange={(v) => setIn('ttd', 'nama', v)} />
          <Input label="Jabatan" value={data.ttd.jabatan} onChange={(v) => setIn('ttd', 'jabatan', v)} />
        </div>
      </fieldset>
    </div>
  )
}
