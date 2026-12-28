import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Ikon from '../components/Ikon'
import { Field, InputUang, KartuSet, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { hariIni, rupiah } from '../lib/format'
import { useNotifikasi } from '../lib/notifikasi'
import { BUKU, bukuSederhana, KATEGORI_BUKU, kompresFoto, METODE_BAYAR, namaPerjalanan, pathPerjalanan, type Buku, type ItemPengeluaran, type Pengeluaran, type Perjalanan } from '../lib/pengeluaran'
import { useData } from '../lib/useData'

type Form = {
  tanggal: string; toko: string; kategori: string; metode_bayar: string
  item: ItemPengeluaran[]; total: number; catatan: string; perjalanan_id: number | null
}
const formKosong = (): Form => ({
  tanggal: hariIni(), toko: '', kategori: '', metode_bayar: '', item: [{ nama: '', jumlah: 0 }],
  total: 0, catatan: '', perjalanan_id: null,
})

export default function PengeluaranForm({ buku: bukuRute }: { buku: Buku }) {
  const { id } = useParams()
  const nav = useNavigate()
  const { bisa } = useAuth()
  const boleh = bisa('pengeluaran.kelola')
  const { data: lama, error, muat } = useData<Pengeluaran>(id ? `/pengeluaran/${id}` : null)
  // Data yang sudah ada selalu ikut bukunya sendiri (mis. dibuka dari Riwayat lewat /pengeluaran/:id)
  const buku: Buku = lama?.buku ?? bukuRute
  const info = BUKU[buku]
  // Vacation: tanpa rincian (total diisi langsung) dan bukti pembayaran bisa dipilih sejak awal
  const sederhana = bukuSederhana(buku)
  const label = sederhana
    ? { nama: 'Kebutuhan', contohNama: 'mis. Sewa mobil Bali 3 hari', foto: 'Bukti pembayaran', fotoKosong: 'Belum ada bukti pembayaran' }
    : { nama: 'Penerima', contohNama: 'mis. Toko Makmur', foto: 'Foto struk', fotoKosong: 'Belum ada foto struk' }
  // Vacation: perjalanan dari ?perjalanan= (tombol Catat di halaman perjalanan)
  const [param] = useSearchParams()
  const pjAwal = /^\d+$/.test(param.get('perjalanan') ?? '') ? Number(param.get('perjalanan')) : null
  const [f, setF] = useState<Form>(() => (bukuSederhana(bukuRute) ? { ...formKosong(), item: [], perjalanan_id: pjAwal } : formKosong()))
  const { data: daftarPj } = useData<{ daftar: Perjalanan[] }>(sederhana ? '/perjalanan' : null)
  // Kembali ke halaman perjalanan asalnya (data lama: perjalanannya sendiri)
  const kembali = sederhana ? (id ? pathPerjalanan(lama?.perjalanan_id ?? null) : pjAwal ? pathPerjalanan(pjAwal) : info.path) : info.path
  const [bukti, setBukti] = useState<File | null>(null)
  const pratinjauBukti = useMemo(() => (bukti ? URL.createObjectURL(bukti) : ''), [bukti])
  useEffect(() => () => { if (pratinjauBukti) URL.revokeObjectURL(pratinjauBukti) }, [pratinjauBukti])
  const [totalManual, setTotalManual] = useState(false)
  const [versiFoto, setVersiFoto] = useState(0)
  const aksi = useAksi()
  const { beritahu, konfirmasi } = useNotifikasi()
  const unggahFoto = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!lama) return
    setF({
      tanggal: lama.tanggal, toko: lama.toko, kategori: lama.kategori, metode_bayar: lama.metode_bayar,
      item: lama.item.map((x) => ({ nama: x.nama, jumlah: x.jumlah })), total: lama.total, catatan: lama.catatan,
      perjalanan_id: lama.perjalanan_id,
    })
    // Total ikut rincian bila selama ini memang sama; bila beda (mis. ada diskon di struk), total dari struk dipertahankan
    const jumlahRincian = lama.item.reduce((s, x) => s + Number(x.jumlah), 0)
    setTotalManual(!lama.item.length || jumlahRincian !== Number(lama.total))
  }, [lama])

  const subtotal = f.item.reduce((s, x) => s + x.jumlah, 0)
  const totalTampil = totalManual || sederhana ? f.total : subtotal
  const selisih = f.item.length > 0 && subtotal > 0 && subtotal !== totalTampil

  const ubah = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }))
  const ubahItem = <K extends keyof ItemPengeluaran>(i: number, k: K, v: ItemPengeluaran[K]) =>
    setF((x) => ({ ...x, item: x.item.map((it, j) => (j === i ? { ...it, [k]: v } : it)) }))
  const tambahItem = () => setF((x) => ({ ...x, item: [...x.item, { nama: '', jumlah: 0 }] }))
  const hapusItem = (i: number) => setF((x) => ({ ...x, item: x.item.filter((_, j) => j !== i) }))

  const simpan = async (e: FormEvent) => {
    e.preventDefault()
    const isi = { ...f, total: totalTampil, item: sederhana ? [] : f.item.filter((x) => x.nama.trim()) }
    let buktiGagal = ''
    const ok = await aksi.jalankan(async () => {
      if (id) await api.put(`/pengeluaran/${id}`, isi)
      else {
        const baru = await api.post<{ id: number }>('/pengeluaran', { ...isi, buku })
        // data sudah tersimpan; bila unggah bukti gagal, beri tahu tanpa membatalkan
        if (bukti) {
          try {
            const fd = new FormData()
            fd.append('foto', await kompresFoto(bukti), 'bukti.jpg')
            await api.put(`/pengeluaran/${baru.id}/foto`, fd)
          } catch (e) { buktiGagal = (e as Error).message }
        }
      }
    })
    if (!ok) return
    beritahu(id ? (lama?.perlu_cek ? 'Sudah dicek dan disimpan' : 'Perubahan disimpan') : 'Pengeluaran dicatat', `${f.toko} · ${rupiah(totalTampil)}`)
    if (buktiGagal) beritahu('Bukti pembayaran belum tersimpan', `${buktiGagal} Buka datanya lalu tambahkan bukti lagi.`)
    if (id) await muat()
    if (sederhana) nav(pathPerjalanan(f.perjalanan_id)) // vacation: ke halaman perjalanannya
    else nav(`${info.path}?bulan=${f.tanggal.slice(0, 7)}`) // bulan sesuai tanggal struk, agar datanya langsung terlihat
  }

  const gantiFoto = async (file: File | undefined) => {
    if (!file || !id) return
    const fd = new FormData()
    const ok = await aksi.jalankan(async () => {
      fd.append('foto', await kompresFoto(file), 'struk.jpg')
      await api.put(`/pengeluaran/${id}/foto`, fd)
    })
    if (ok) { setVersiFoto(Date.now()); await muat(); beritahu(`${label.foto} disimpan`, f.toko) }
  }

  const hapus = async () => {
    if (!lama) return
    const ya = await konfirmasi({ judul: 'Hapus pengeluaran?', pesan: <>{sederhana ? 'Pengeluaran' : 'Struk'} <strong>{lama.toko}</strong> sebesar {rupiah(lama.total)} akan dipindah ke tempat sampah dan masih bisa dipulihkan admin selama 30 hari.</> })
    if (!ya) return
    if (await aksi.jalankan(() => api.del(`/pengeluaran/${lama.id}`))) {
      beritahu('Pengeluaran dihapus', `${lama.toko} · ${rupiah(lama.total)}`)
      nav(sederhana ? pathPerjalanan(lama.perjalanan_id) : `${info.path}?bulan=${lama.tanggal.slice(0, 7)}`)
    }
  }

  if (error) return <p className="pesan-error">{error}</p>
  if (id && !lama) return <p className="memuat">Memuat…</p>

  const urlFoto = id && lama?.ada_foto ? `/api/pengeluaran/${id}/foto${versiFoto ? `?v=${versiFoto}` : ''}` : ''

  return (
    <section className={id ? undefined : 'halaman-tengah'}>
      <header className="page-head">
        <Link className="tautan-kembali" to={kembali}><Ikon nama="kembali" />{kembali === info.path ? info.judul
          : (() => { const pj = daftarPj?.daftar.find((x) => x.id === (lama?.perjalanan_id ?? pjAwal)); return pj ? namaPerjalanan(pj) : info.judul })()}</Link>
        <h1>{!id ? `Catat ${info.judul.toLowerCase()}` : lama?.perlu_cek ? 'Cek hasil baca AI' : lama?.toko}</h1>
        <p>{!id ? (sederhana ? 'Catat biaya liburan beserta bukti pembayarannya.' : 'Isi manual untuk pembelian tanpa struk.') : lama?.perlu_cek
          ? 'Cocokkan dengan foto struk, betulkan bila ada yang salah, lalu simpan.'
          : sederhana ? `Dicatat${lama?.dibuat_oleh ? ` oleh ${lama.dibuat_oleh}` : ''}.`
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
            <h2 className="judul-panel">{label.foto}</h2>
            {urlFoto
              ? <a href={urlFoto} target="_blank" rel="noreferrer" title="Buka ukuran penuh"><img src={urlFoto} alt={`${label.foto} ${lama?.toko ?? ''}`} /></a>
              : <div className="foto-kosong"><Ikon nama="gambar" /><span>{label.fotoKosong}</span></div>}
            {boleh && (
              <>
                <button type="button" className="btn-kedua" onClick={() => unggahFoto.current?.click()} disabled={aksi.kirim}>
                  <Ikon nama="kamera" />{urlFoto ? (sederhana ? 'Ganti bukti' : 'Ganti foto') : (sederhana ? 'Tambah bukti' : 'Tambah foto')}
                </button>
                <input ref={unggahFoto} type="file" accept="image/*" hidden onChange={(e) => { gantiFoto(e.target.files?.[0]); e.target.value = '' }} />
              </>
            )}
          </aside>
        )}

        <form className="form-kartu" onSubmit={simpan}>
          <fieldset disabled={!boleh} className="tanpa-bingkai">
            <KartuSet judul={sederhana ? 'Pengeluaran' : 'Struk'}>
              <div className="isian-grid">
                {sederhana && (
                  <Field label="Perjalanan" lebar bantuan={daftarPj && !daftarPj.daftar.length ? 'Belum ada perjalanan. Tambahkan dulu di halaman Pengeluaran Vacation.' : undefined}>
                    <select value={f.perjalanan_id ?? ''} onChange={(e) => ubah('perjalanan_id', e.target.value ? Number(e.target.value) : null)}>
                      <option value="">Belum masuk perjalanan</option>
                      {daftarPj?.daftar.map((p) => <option key={p.id} value={p.id}>{namaPerjalanan(p)}</option>)}
                    </select>
                  </Field>
                )}
                <Field label={label.nama} lebar={sederhana}><input value={f.toko} onChange={(e) => ubah('toko', e.target.value)} required maxLength={150} placeholder={label.contohNama} /></Field>
                <Field label="Tanggal"><input type="date" value={f.tanggal} onChange={(e) => ubah('tanggal', e.target.value)} required max={hariIni()} /></Field>
                <Field label="Kategori">
                  <select value={f.kategori} onChange={(e) => ubah('kategori', e.target.value)} required>
                    <option value="" disabled>Pilih kategori</option>
                    {KATEGORI_BUKU[buku].map((k) => <option key={k} value={k}>{k}</option>)}
                    {/* data lama dengan kategori yang sudah tidak ada di daftar tetap bisa disimpan apa adanya */}
                    {lama && f.kategori === lama.kategori && !KATEGORI_BUKU[buku].includes(lama.kategori) && <option value={lama.kategori}>{lama.kategori}</option>}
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

            {!sederhana && <KartuSet judul="Rincian" ket="Opsional, bila satu struk berisi beberapa keperluan.">
              {f.item.length > 0 && (
                <div className="rincian-struk">
                  <div className="rs-kepala" aria-hidden="true"><span>Keterangan</span><span>Jumlah</span><span /></div>
                  {f.item.map((it, i) => (
                    <div className="rs-baris" key={i}>
                      <input aria-label={`Keterangan ${i + 1}`} value={it.nama} onChange={(e) => ubahItem(i, 'nama', e.target.value)} placeholder="mis. Semen 2 sak" required maxLength={150} />
                      <InputUang value={it.jumlah} onChange={(n) => ubahItem(i, 'jumlah', n)} aria-label={`Jumlah ${i + 1}`} />
                      <button type="button" className="tombol-ikon bahaya" onClick={() => hapusItem(i)} aria-label={`Hapus baris ${i + 1}`} title="Hapus baris"><Ikon nama="hapus" /></button>
                    </div>
                  ))}
                </div>
              )}
              {boleh && <button type="button" className="btn-kedua btn-tambah-baris" onClick={tambahItem}><Ikon nama="tambah" />Tambah baris</button>}
            </KartuSet>}

            <KartuSet judul={sederhana ? 'Pembayaran' : 'Total'}>
              <div className="isian-grid">
                <Field label="Total dibayar" bantuan={sederhana ? undefined : totalManual && subtotal > 0
                  ? <button type="button" className="btn-tautan" onClick={() => setTotalManual(false)}>Hitung dari rincian ({rupiah(subtotal)})</button>
                  : subtotal > 0 ? 'Otomatis dari rincian. Ketik untuk mengubah.' : undefined}>
                  <InputUang value={totalTampil} onChange={(n) => { setTotalManual(true); ubah('total', n) }} required />
                </Field>
              </div>
              {selisih && (
                <p className="peringatan-selisih"><Ikon nama="peringatan" />
                  Jumlah rincian {rupiah(subtotal)}, beda {rupiah(Math.abs(subtotal - totalTampil))} dari total. Wajar bila ada diskon, pajak, atau biaya layanan; selain itu cocokkan dengan struk.
                </p>
              )}
              {sederhana && !id && (
                <div className="field field-lebar" role="group" aria-labelledby="label-bukti">
                  <span id="label-bukti">Bukti pembayaran</span>
                  <div className="bukti-pilih">
                    {pratinjauBukti
                      ? <img src={pratinjauBukti} alt="Pratinjau bukti pembayaran" />
                      : <span className="bukti-kosong"><Ikon nama="gambar" /></span>}
                    <span className="bukti-aksi">
                      <button type="button" className="btn-kedua" onClick={() => unggahFoto.current?.click()}><Ikon nama="kamera" />{bukti ? 'Ganti bukti' : 'Pilih bukti'}</button>
                      {bukti && <button type="button" className="btn-teks-bahaya" onClick={() => setBukti(null)}><Ikon nama="hapus" />Hapus</button>}
                      {bukti && <small>{bukti.name}</small>}
                    </span>
                    <input ref={unggahFoto} type="file" accept="image/*" hidden onChange={(e) => { setBukti(e.target.files?.[0] ?? null); e.target.value = '' }} />
                  </div>
                  <small className="bantuan">Opsional. Foto atau screenshot bukti transfer, nota, atau invoice booking.</small>
                </div>
              )}
              <Field label="Catatan" lebar><input value={f.catatan} onChange={(e) => ubah('catatan', e.target.value)} maxLength={255} placeholder={sederhana ? 'Opsional, mis. liburan ke mana dan untuk siapa' : 'Opsional, mis. untuk acara apa'} /></Field>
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
