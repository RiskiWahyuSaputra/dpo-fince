import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Field, InputUang, Pesan, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { hariIni, rupiah, terbilang } from '../lib/format'
import type { Cabang, Kemitraan, Mitra, Paket } from '../lib/types'
import { useData } from '../lib/useData'

const mitraKosong: Mitra = {
  nama: '', nik: '', ttl: '', alamat: '', rt_rw: '', desa: '', kecamatan: '', kab_kota: '', provinsi: '',
  pekerjaan: '', norek: '', bank: '', atas_nama: '',
}

type Form = {
  tanggal: string
  mitra: Mitra
  paket_id: string
  cabang_id: string
  persen: string
  nilai_kepemilikan: number
  biaya_sewa_ruko: number
  biaya_renovasi: number
  link_fppk: string
  link_mou: string
  no_fppk: string
  no_mou: string
  no_pemberitahuan: string
}

const formKosong: Form = {
  tanggal: hariIni(), mitra: mitraKosong, paket_id: '', cabang_id: '', persen: '10',
  nilai_kepemilikan: 0, biaya_sewa_ruko: 0, biaya_renovasi: 0, link_fppk: '', link_mou: '',
  no_fppk: '', no_mou: '', no_pemberitahuan: '',
}

/** Ambil kolom mitra saja dari objek apa pun (baris kemitraan / mitra) */
function ambilMitra(src: Partial<Mitra>): Mitra {
  const m = { ...mitraKosong }
  for (const k of Object.keys(mitraKosong) as (keyof Mitra)[]) m[k] = src[k] ?? ''
  return m
}

const FIELD_MITRA: [keyof Mitra, string][] = [
  ['nama', 'Nama lengkap'], ['nik', 'NIK'], ['ttl', 'Tempat, tanggal lahir'], ['pekerjaan', 'Pekerjaan'],
  ['alamat', 'Alamat'], ['rt_rw', 'RT/RW'], ['desa', 'Desa/Kelurahan'], ['kecamatan', 'Kecamatan'],
  ['kab_kota', 'Kabupaten/Kota'], ['provinsi', 'Provinsi'],
]
const FIELD_REKENING: [keyof Mitra, string][] = [['bank', 'Bank'], ['norek', 'Nomor rekening'], ['atas_nama', 'Atas nama']]

export default function KemitraanForm() {
  const { id } = useParams()
  const ubah = Boolean(id)
  const nav = useNavigate()
  const { data: paket } = useData<Paket[]>('/paket')
  const { data: cabang } = useData<Cabang[]>('/cabang')
  const { data: lama } = useData<Kemitraan>(ubah ? `/kemitraan/${id}` : null)
  const [f, setF] = useState<Form>(formKosong)
  // nilai otomatis dihitung ulang sampai pengguna mengubahnya sendiri
  const [manual, setManual] = useState({ nilai: false, biaya: false })
  const [nomor, setNomor] = useState('')
  const [infoNik, setInfoNik] = useState('')
  const aksi = useAksi()

  useEffect(() => {
    if (!lama) return
    const m = ambilMitra(lama)
    setF({
      tanggal: lama.tanggal, mitra: m, paket_id: lama.paket_id ? String(lama.paket_id) : '',
      cabang_id: lama.cabang_id ? String(lama.cabang_id) : '', persen: String(lama.persen),
      nilai_kepemilikan: lama.nilai_kepemilikan, biaya_sewa_ruko: lama.biaya_sewa_ruko, biaya_renovasi: lama.biaya_renovasi,
      link_fppk: lama.link_fppk, link_mou: lama.link_mou,
      no_fppk: lama.no_fppk, no_mou: lama.no_mou, no_pemberitahuan: lama.no_pemberitahuan,
    })
    setManual({ nilai: true, biaya: true })
  }, [lama])

  // Pratinjau nomor untuk data baru
  useEffect(() => {
    if (ubah || !/^\d{4}-\d{2}-\d{2}$/.test(f.tanggal)) return
    api.get<{ no_fppk: string; no_mou: string }>(`/kemitraan/nomor-berikut?tanggal=${f.tanggal}`)
      .then((n) => setNomor(`${n.no_fppk} · ${n.no_mou}`), () => setNomor(''))
  }, [f.tanggal, ubah])

  // Hitung otomatis nilai & biaya dari paket
  const p = paket?.find((x) => String(x.id) === f.paket_id)
  useEffect(() => {
    setF((prev) => ({
      ...prev,
      nilai_kepemilikan: manual.nilai ? prev.nilai_kepemilikan : Math.round(((p?.harga_penuh ?? 0) * Number(prev.persen || 0)) / 100),
      biaya_sewa_ruko: manual.biaya ? prev.biaya_sewa_ruko : p?.biaya_sewa_ruko ?? 0,
      biaya_renovasi: manual.biaya ? prev.biaya_renovasi : p?.biaya_renovasi ?? 0,
    }))
  }, [p, f.persen, manual])

  const setMitra = (k: keyof Mitra, v: string) => setF({ ...f, mitra: { ...f.mitra, [k]: v } })

  // NIK yang sudah terdaftar: isi data mitra otomatis
  const cekNik = async () => {
    setInfoNik('')
    if (ubah || f.mitra.nik.length < 16) return
    const ada = await api.get<Mitra[]>(`/mitra?nik=${f.mitra.nik}`).catch(() => [])
    if (ada[0]) {
      const m = ambilMitra(ada[0])
      setF((prev) => ({ ...prev, mitra: m }))
      setInfoNik(`NIK sudah terdaftar atas nama ${m.nama}. Data mitra diisi otomatis.`)
    }
  }

  const simpan = async (e: FormEvent) => {
    e.preventDefault()
    const body = {
      ...f,
      paket_id: f.paket_id ? Number(f.paket_id) : null,
      cabang_id: f.cabang_id ? Number(f.cabang_id) : null,
      persen: Number(f.persen),
      ...(ubah ? {} : { no_fppk: undefined, no_mou: undefined, no_pemberitahuan: undefined }),
    }
    let tujuan = ''
    const ok = await aksi.jalankan(async () => {
      if (ubah) {
        await api.put(`/kemitraan/${id}`, body)
        tujuan = `/kemitraan/${id}`
      } else {
        const r = await api.post<{ id: number }>('/kemitraan', body)
        tujuan = `/kemitraan/${r.id}`
      }
    })
    if (ok) nav(tujuan)
  }

  return (
    <section>
      <header className="page-head">
        <h1>{ubah ? 'Ubah kemitraan' : 'Tambah kemitraan'}</h1>
        <p>{ubah ? f.no_fppk : nomor ? `Nomor berikutnya: ${nomor}` : 'Nomor FPPK dan MOU dibuat otomatis saat disimpan.'}</p>
      </header>

      <form className="form-kemitraan" onSubmit={simpan}>
        <fieldset className="panel form-grid">
          <legend>Data mitra</legend>
          {FIELD_MITRA.map(([k, label]) => (
            <Field key={k} label={label} lebar={k === 'alamat'}>
              <input value={f.mitra[k]} onChange={(e) => setMitra(k, e.target.value)} required={k === 'nama'}
                onBlur={k === 'nik' ? cekNik : undefined} inputMode={k === 'nik' ? 'numeric' : undefined}
                placeholder={k === 'ttl' ? 'Bandung, 21 Januari 1990' : k === 'rt_rw' ? '001/002' : undefined} />
            </Field>
          ))}
          {infoNik && <p className="pesan-sukses field-lebar">{infoNik}</p>}
        </fieldset>

        <fieldset className="panel form-grid">
          <legend>Kemitraan</legend>
          <Field label="Tanggal"><input type="date" value={f.tanggal} onChange={(e) => setF({ ...f, tanggal: e.target.value })} required /></Field>
          <Field label="Paket">
            <select value={f.paket_id} onChange={(e) => setF({ ...f, paket_id: e.target.value })}>
              <option value="">Tanpa paket (isi nilai manual)</option>
              {paket?.map((x) => <option key={x.id} value={x.id}>{x.kode} · 100% = {rupiah(x.harga_penuh)}</option>)}
            </select>
          </Field>
          <Field label="Cabang (kode DRM)">
            <select value={f.cabang_id} onChange={(e) => setF({ ...f, cabang_id: e.target.value })} required>
              <option value="">Pilih cabang</option>
              {cabang?.map((c) => <option key={c.id} value={c.id}>{c.kode_drm} · {c.nama}</option>)}
            </select>
          </Field>
          <Field label="Persen kepemilikan (%)">
            <input type="number" min="0" max="100" step="0.01" value={f.persen} onChange={(e) => setF({ ...f, persen: e.target.value })} required />
          </Field>
          <Field label="Nilai kepemilikan (Rp)">
            <InputUang value={f.nilai_kepemilikan} onChange={(n) => { setManual((m) => ({ ...m, nilai: true })); setF({ ...f, nilai_kepemilikan: n }) }} />
          </Field>
          <Field label="Biaya sewa ruko (Rp)">
            <InputUang value={f.biaya_sewa_ruko} onChange={(n) => { setManual((m) => ({ ...m, biaya: true })); setF({ ...f, biaya_sewa_ruko: n }) }} />
          </Field>
          <Field label="Biaya renovasi (Rp)">
            <InputUang value={f.biaya_renovasi} onChange={(n) => { setManual((m) => ({ ...m, biaya: true })); setF({ ...f, biaya_renovasi: n }) }} />
          </Field>
          <div className="field-lebar catatan">
            {terbilang(f.nilai_kepemilikan)}
            {(manual.nilai || manual.biaya) && (
              <> · <button type="button" className="btn-teks-gelap" onClick={() => setManual({ nilai: false, biaya: false })}>Hitung ulang dari paket</button></>
            )}
          </div>
          {ubah && (
            <>
              <Field label="No FPPK"><input value={f.no_fppk} onChange={(e) => setF({ ...f, no_fppk: e.target.value })} /></Field>
              <Field label="No MOU"><input value={f.no_mou} onChange={(e) => setF({ ...f, no_mou: e.target.value })} /></Field>
              <Field label="No surat pemberitahuan"><input value={f.no_pemberitahuan} onChange={(e) => setF({ ...f, no_pemberitahuan: e.target.value })} /></Field>
            </>
          )}
        </fieldset>

        <fieldset className="panel form-grid">
          <legend>Rekening & tautan</legend>
          {FIELD_REKENING.map(([k, label]) => (
            <Field key={k} label={label}><input value={f.mitra[k]} onChange={(e) => setMitra(k, e.target.value)} /></Field>
          ))}
          <Field label="Link FPPK (opsional)" lebar><input value={f.link_fppk} onChange={(e) => setF({ ...f, link_fppk: e.target.value })} /></Field>
          <Field label="Link MOU (opsional)" lebar><input value={f.link_mou} onChange={(e) => setF({ ...f, link_mou: e.target.value })} /></Field>
        </fieldset>

        <div className="form-aksi">
          <button className="btn-utama" disabled={aksi.kirim}>{aksi.kirim ? 'Menyimpan…' : 'Simpan'}</button>
          <Link to={ubah ? `/kemitraan/${id}` : '/kemitraan'} className="btn-kedua">Batal</Link>
          <Pesan error={aksi.error} />
        </div>
      </form>
    </section>
  )
}
