import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Ikon from '../components/Ikon'
import { Field, InputUang, KartuSet, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { hariIni, rupiah } from '../lib/format'
import { useNotifikasi } from '../lib/notifikasi'
import { KATEGORI, kompresFoto, METODE_BAYAR, type ItemPengeluaran, type Pengeluaran } from '../lib/pengeluaran'
import { useData } from '../lib/useData'

type Form = {
  tanggal: string; toko: string; kategori: string; metode_bayar: string
  item: ItemPengeluaran[]; diskon: number; pajak: number; total: number; catatan: string
}
const formKosong = (): Form => ({
  tanggal: hariIni(), toko: '', kategori: '', metode_bayar: '', item: [{ nama: '', qty: 1, harga: 0, jumlah: 0 }],
  diskon: 0, pajak: 0, total: 0, catatan: '',
})

export default function PengeluaranForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const { bisa } = useAuth()
  const boleh = bisa('pengeluaran.kelola')
  const { data: lama, error, muat } = useData<Pengeluaran>(id ? `/pengeluaran/${id}` : null)
  const [f, setF] = useState<Form>(formKosong)
  const [totalManual, setTotalManual] = useState(false)
  const [versiFoto, setVersiFoto] = useState(0)
  const aksi = useAksi()
  const { beritahu, konfirmasi } = useNotifikasi()
  const unggahFoto = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!lama) return
    setF({
      tanggal: lama.tanggal, toko: lama.toko, kategori: lama.kategori, metode_bayar: lama.metode_bayar,
      item: lama.item.length ? lama.item : [], diskon: lama.diskon, pajak: lama.pajak, total: lama.total, catatan: lama.catatan,
    })
    setTotalManual(true) // total dari struk dipertahankan; tidak dihitung ulang kecuali diminta
  }, [lama])

  const subtotal = f.item.reduce((s, x) => s + x.jumlah, 0)
  const hitungan = subtotal - f.diskon + f.pajak
  const totalTampil = totalManual ? f.total : Math.max(0, hitungan)
  const selisih = f.item.length > 0 && subtotal > 0 && Math.abs(hitungan - totalTampil) > 0

  const ubah = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }))
  const ubahItem = (i: number, k: keyof ItemPengeluaran, v: string | number) => setF((x) => {
    const item = x.item.map((it, j) => {
      if (j !== i) return it
      const baru = { ...it, [k]: v }
      if (k === 'qty' || k === 'harga') baru.jumlah = Math.round(Number(baru.qty) * Number(baru.harga))
      return baru
    })
    return { ...x, item }
  })
  const tambahItem = () => setF((x) => ({ ...x, item: [...x.item, { nama: '', qty: 1, harga: 0, jumlah: 0 }] }))
  const hapusItem = (i: number) => setF((x) => ({ ...x, item: x.item.filter((_, j) => j !== i) }))

  const simpan = async (e: FormEvent) => {
    e.preventDefault()
    const isi = { ...f, total: totalTampil, item: f.item.filter((x) => x.nama.trim()) }
    const ok = await aksi.jalankan(async () => {
      if (id) await api.put(`/pengeluaran/${id}`, isi)
      else {
        const r = await api.post<{ id: number }>('/pengeluaran', isi)
        nav(`/pengeluaran/${r.id}`, { replace: true })
      }
    })
    if (!ok) return
    beritahu(id ? (lama?.perlu_cek ? 'Sudah dicek dan disimpan' : 'Perubahan disimpan') : 'Pengeluaran dicatat', `${f.toko} · ${rupiah(totalTampil)}`)
    if (id) { await muat(); nav('/pengeluaran') }
  }

  const gantiFoto = async (file: File | undefined) => {
    if (!file || !id) return
    const fd = new FormData()
    const ok = await aksi.jalankan(async () => {
      fd.append('foto', await kompresFoto(file), 'struk.jpg')
      await api.put(`/pengeluaran/${id}/foto`, fd)
    })
    if (ok) { setVersiFoto(Date.now()); await muat(); beritahu('Foto struk disimpan', f.toko) }
  }

  const hapus = async () => {
    if (!lama) return
    const ya = await konfirmasi({ judul: 'Hapus pengeluaran?', pesan: <>Struk <strong>{lama.toko}</strong> sebesar {rupiah(lama.total)} akan dipindah ke tempat sampah dan masih bisa dipulihkan admin selama 30 hari.</> })
    if (!ya) return
    if (await aksi.jalankan(() => api.del(`/pengeluaran/${lama.id}`))) {
      beritahu('Pengeluaran dihapus', `${lama.toko} · ${rupiah(lama.total)}`)
      nav('/pengeluaran')
    }
  }

  if (error) return <p className="pesan-error">{error}</p>
  if (id && !lama) return <p className="memuat">Memuat…</p>

  const urlFoto = id && lama?.ada_foto ? `/api/pengeluaran/${id}/foto${versiFoto ? `?v=${versiFoto}` : ''}` : ''

  return (
    <section>
      <header className="page-head">
        <Link className="tautan-kembali" to="/pengeluaran"><Ikon nama="kembali" />Pengeluaran</Link>
        <h1>{!id ? 'Catat pengeluaran' : lama?.perlu_cek ? 'Cek hasil baca AI' : lama?.toko}</h1>
        <p>{!id ? 'Isi manual untuk pembelian tanpa struk.' : lama?.perlu_cek
          ? 'Cocokkan dengan foto struk, betulkan bila ada yang salah, lalu simpan.'
          : `Dicatat ${lama?.sumber === 'ai' ? 'dari scan struk' : 'manual'}${lama?.dibuat_oleh ? ` oleh ${lama.dibuat_oleh}` : ''}.`}</p>
      </header>

      {lama?.perlu_cek && (
        <div className="info-cek">
          <Ikon nama="ai" />
          <span><strong>Dibaca AI, belum dicek.</strong> {lama.catatan_ai ? `Perhatikan: ${lama.catatan_ai}.` : 'Periksa tanggal dan total terutama.'}</span>
        </div>
      )}

      <div className={id ? 'pengeluaran-grid' : 'pengeluaran-grid tanpa-foto'}>
        {id && (
          <aside className="panel foto-struk">
            <h2 className="judul-panel">Foto struk</h2>
            {urlFoto
              ? <a href={urlFoto} target="_blank" rel="noreferrer" title="Buka ukuran penuh"><img src={urlFoto} alt={`Struk ${lama?.toko ?? ''}`} /></a>
              : <div className="foto-kosong"><Ikon nama="gambar" /><span>Belum ada foto struk</span></div>}
            {boleh && (
              <>
                <button type="button" className="btn-kedua" onClick={() => unggahFoto.current?.click()} disabled={aksi.kirim}>
                  <Ikon nama="kamera" />{urlFoto ? 'Ganti foto' : 'Tambah foto'}
                </button>
                <input ref={unggahFoto} type="file" accept="image/*" hidden onChange={(e) => { gantiFoto(e.target.files?.[0]); e.target.value = '' }} />
              </>
            )}
          </aside>
        )}

        <form className="form-kartu" onSubmit={simpan}>
          <fieldset disabled={!boleh} className="tanpa-bingkai">
            <KartuSet judul="Struk">
              <div className="isian-grid">
                <Field label="Toko / penjual"><input value={f.toko} onChange={(e) => ubah('toko', e.target.value)} required maxLength={150} placeholder="mis. Toko Makmur" /></Field>
                <Field label="Tanggal"><input type="date" value={f.tanggal} onChange={(e) => ubah('tanggal', e.target.value)} required max={hariIni()} /></Field>
                <Field label="Kategori">
                  <select value={f.kategori} onChange={(e) => ubah('kategori', e.target.value)} required>
                    <option value="" disabled>Pilih kategori</option>
                    {KATEGORI.map((k) => <option key={k} value={k}>{k}</option>)}
                  </select>
                </Field>
                <Field label="Cara bayar">
                  <select value={f.metode_bayar} onChange={(e) => ubah('metode_bayar', e.target.value)}>
                    <option value="">Tidak diketahui</option>
                    {METODE_BAYAR.map((k) => <option key={k} value={k}>{k}</option>)}
                  </select>
                </Field>
              </div>
            </KartuSet>

            <KartuSet judul="Rincian barang" ket="Opsional. Jumlah dihitung dari qty × harga.">
              {f.item.length > 0 && (
                <div className="rincian-struk">
                  <div className="rs-kepala" aria-hidden="true"><span>Barang</span><span>Qty</span><span>Harga</span><span>Jumlah</span><span /></div>
                  {f.item.map((it, i) => (
                    <div className="rs-baris" key={i}>
                      <input aria-label={`Nama barang ${i + 1}`} value={it.nama} onChange={(e) => ubahItem(i, 'nama', e.target.value)} placeholder="Nama barang" required maxLength={150} />
                      <input aria-label={`Qty barang ${i + 1}`} type="number" min="0.001" step="any" inputMode="decimal" value={it.qty}
                        onChange={(e) => ubahItem(i, 'qty', Number(e.target.value))} required />
                      <InputUang value={it.harga} onChange={(n) => ubahItem(i, 'harga', n)} />
                      <InputUang value={it.jumlah} onChange={(n) => ubahItem(i, 'jumlah', n)} />
                      <button type="button" className="tombol-ikon bahaya" onClick={() => hapusItem(i)} aria-label={`Hapus barang ${i + 1}`} title="Hapus baris"><Ikon nama="hapus" /></button>
                    </div>
                  ))}
                </div>
              )}
              {boleh && <button type="button" className="btn-kedua btn-tambah-baris" onClick={tambahItem}><Ikon nama="tambah" />Tambah barang</button>}
            </KartuSet>

            <KartuSet judul="Total">
              <div className="isian-grid isian-tiga">
                <Field label="Diskon"><InputUang value={f.diskon} onChange={(n) => ubah('diskon', n)} /></Field>
                <Field label="Pajak & biaya layanan"><InputUang value={f.pajak} onChange={(n) => ubah('pajak', n)} /></Field>
                <Field label="Total dibayar" bantuan={totalManual && subtotal > 0
                  ? <button type="button" className="btn-tautan" onClick={() => setTotalManual(false)}>Hitung dari rincian ({rupiah(Math.max(0, hitungan))})</button>
                  : subtotal > 0 ? 'Otomatis dari rincian. Ketik untuk mengubah.' : undefined}>
                  <InputUang value={totalTampil} onChange={(n) => { setTotalManual(true); ubah('total', n) }} required />
                </Field>
              </div>
              {selisih && (
                <p className="peringatan-selisih"><Ikon nama="peringatan" />
                  Rincian {rupiah(subtotal)}{f.diskon ? ` − diskon ${rupiah(f.diskon)}` : ''}{f.pajak ? ` + pajak ${rupiah(f.pajak)}` : ''} = {rupiah(hitungan)}, beda {rupiah(Math.abs(hitungan - totalTampil))} dari total. Cocokkan dengan struk.
                </p>
              )}
              <Field label="Catatan" lebar><input value={f.catatan} onChange={(e) => ubah('catatan', e.target.value)} maxLength={255} placeholder="Opsional, mis. untuk acara apa" /></Field>
            </KartuSet>
          </fieldset>

          {boleh && (
            <div className="bilah-simpan ada-perubahan">
              <span className="status-simpan">
                {aksi.error ? <span className="pesan-error">{aksi.error}</span> : <>Total <strong>{rupiah(totalTampil)}</strong></>}
              </span>
              {id && bisa('pengeluaran.hapus') && <button type="button" className="btn-kedua btn-bahaya" onClick={hapus}><Ikon nama="hapus" />Hapus</button>}
              <button className="btn-utama" disabled={aksi.kirim}>
                {aksi.kirim ? 'Menyimpan…' : !id ? 'Simpan pengeluaran' : lama?.perlu_cek ? <><Ikon nama="cek" />Sudah benar, simpan</> : 'Simpan perubahan'}
              </button>
            </div>
          )}
        </form>
      </div>
    </section>
  )
}
