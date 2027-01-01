import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import DialogBerhasil, { type DataBerhasil } from '../components/DialogBerhasil'
import PilihBank from '../components/PilihBank'
import { isEwallet } from '../lib/bank'
import PilihPenukar from '../components/PilihPenukar'
import RincianVoucher from '../components/RincianVoucher'
import { Field, InputUang, KartuSet, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { ADMIN_FEE_VOUCHER, hariIni, kapital, labaVoucher, persen, rupiah, terbilang } from '../lib/format'
import type { Penukar, TukarVoucher } from '../lib/types'
import { useData } from '../lib/useData'

type Form = Omit<TukarVoucher, 'id' | 'laba' | 'dibayarkan'>

const formKosong = (): Form => ({
  tanggal: hariIni(), nama: '', bank: '', no_rekening: '', jumlah: 0, admin_fee_persen: ADMIN_FEE_VOUCHER[0], catatan: '',
})

export default function TukarVoucherForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const { data: lama, error } = useData<TukarVoucher>(id ? `/tukar-voucher/${id}` : null)
  const { data: penukar } = useData<Penukar[]>('/tukar-voucher/penukar')
  const [f, setF] = useState<Form>(formKosong)
  const [terisi, setTerisi] = useState('')
  const aksi = useAksi()
  const [berhasil, setBerhasil] = useState<DataBerhasil | null>(null)

  useEffect(() => {
    if (lama) setF({ tanggal: lama.tanggal, nama: lama.nama, bank: lama.bank, no_rekening: lama.no_rekening,
      jumlah: Number(lama.jumlah), admin_fee_persen: Number(lama.admin_fee_persen), catatan: lama.catatan })
  }, [lama])

  const ubah = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }))

  // Isi bank + rekening dari penukar sebelumnya. Dari saran: selalu diganti; dari nama yang diketik: hanya bila masih kosong.
  const isiDariPenukar = (p: Penukar, dariSaran: boolean) => {
    if (!dariSaran && (f.bank || f.no_rekening)) return
    setF((x) => ({ ...x, nama: p.nama, bank: p.bank, no_rekening: p.no_rekening }))
    setTerisi(p.nama)
  }

  const simpan = async (e: FormEvent) => {
    e.preventDefault()
    const ok = await aksi.jalankan(async () => {
      if (id) await api.put(`/tukar-voucher/${id}`, f)
      else await api.post('/tukar-voucher', f)
    })
    if (!ok) return
    setBerhasil({ ubah: Boolean(id), tanggal: f.tanggal, nama: f.nama, bank: f.bank, no_rekening: f.no_rekening, jumlah: f.jumlah, fee: f.admin_fee_persen })
  }

  if (error) return <p className="pesan-error">{error}</p>

  return (
    <section className="halaman-tengah">
      <header className="page-head">
        <h1>{id ? 'Ubah tukar voucher' : 'Tambah tukar voucher'}</h1>
        <p>{id ? `Mengubah data ${lama?.nama ?? ''}.` : 'Laba admin fee dan uang yang ditransfer dihitung otomatis.'}</p>
      </header>
      <form className="form-kartu form-voucher" onSubmit={simpan}>
        <KartuSet judul="Penukar">
          <div className="isian-grid">
            <Field label="Tanggal"><input type="date" value={f.tanggal} onChange={(e) => ubah('tanggal', e.target.value)} required /></Field>
            <Field label="Nama" bantuan={terisi && terisi === f.nama ? 'Bank / e-wallet dan nomornya diisi dari data sebelumnya.' : undefined}>
              <PilihPenukar value={f.nama} onChange={(v) => ubah('nama', v)} onPilih={isiDariPenukar} daftar={penukar ?? []} required />
            </Field>
            <Field label="Bank / e-wallet"><PilihBank value={f.bank} onChange={(v) => ubah('bank', v)} required /></Field>
            <Field label={isEwallet(f.bank) ? `No. HP ${f.bank}` : 'No. rekening'}><input inputMode="numeric" placeholder={isEwallet(f.bank) ? '08…' : undefined} value={f.no_rekening} onChange={(e) => ubah('no_rekening', e.target.value)} required /></Field>
          </div>
        </KartuSet>

        <KartuSet judul="Saldo & admin fee">
          <div className="isian-grid">
            <Field label="Jumlah saldo voucher (Rp)" bantuan={f.jumlah > 0 && kapital(terbilang(f.jumlah))}>
              <InputUang value={f.jumlah} onChange={(n) => ubah('jumlah', n)} required />
            </Field>
            <Field label="Admin fee">
              <select value={f.admin_fee_persen} onChange={(e) => ubah('admin_fee_persen', Number(e.target.value))}>
                {ADMIN_FEE_VOUCHER.map((d) => <option key={d} value={d}>{persen(d)}</option>)}
              </select>
            </Field>
            <Field label="Catatan" lebar><input value={f.catatan} onChange={(e) => ubah('catatan', e.target.value)} placeholder="Opsional" /></Field>
          </div>
          <RincianVoucher jumlah={f.jumlah} fee={f.admin_fee_persen} nama={f.nama} />
        </KartuSet>

        <div className="bilah-simpan ada-perubahan">
          <span className="status-simpan">
            {aksi.error ? <span className="pesan-error">{aksi.error}</span> : <>Laba <strong className="nominal-perunggu">{rupiah(labaVoucher(f.jumlah, f.admin_fee_persen))}</strong></>}
          </span>
          <button type="button" className="btn-kedua" onClick={() => nav(-1)}>Batal</button>
          <button className="btn-utama" disabled={aksi.kirim}>{aksi.kirim ? 'Menyimpan…' : id ? 'Simpan perubahan' : 'Simpan tukar voucher'}</button>
        </div>
      </form>
      <DialogBerhasil d={berhasil} onKeDaftar={() => nav('/tukar-voucher')}
        onTambahLagi={() => { setBerhasil(null); setF({ ...formKosong(), tanggal: f.tanggal }); setTerisi(''); window.scrollTo({ top: 0 }) }} />
    </section>
  )
}
