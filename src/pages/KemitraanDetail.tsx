import type { ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Pesan, useAksi } from '../components/ui'
import { api } from '../lib/api'
import { persen, rupiah, tanggalIndo } from '../lib/format'
import type { Kemitraan } from '../lib/types'
import { useData } from '../lib/useData'

function Baris({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="baris-info">
      <dt>{label}</dt>
      <dd>{children || '–'}</dd>
    </div>
  )
}

export default function KemitraanDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { data: k, error } = useData<Kemitraan>(`/kemitraan/${id}`)
  const aksi = useAksi()

  const hapus = async () => {
    if (!k || !confirm(`Hapus kemitraan ${k.no_fppk} (${k.nama})? Data mitra tetap disimpan.`)) return
    if (await aksi.jalankan(() => api.del(`/kemitraan/${k.id}`))) nav('/kemitraan')
  }

  if (error) return <Pesan error={error} />
  if (!k) return <p className="catatan">Memuat…</p>

  const alamat = [k.alamat, k.rt_rw && `RT/RW ${k.rt_rw}`, k.desa, k.kecamatan, k.kab_kota, k.provinsi].filter(Boolean).join(', ')

  return (
    <section>
      <header className="page-head">
        <h1>{k.nama}</h1>
        <p className="mono">{k.no_fppk}</p>
        <div className="aksi-kepala">
          <Link to={`/kemitraan/${k.id}/ubah`} className="btn-kedua">Ubah</Link>
          <button className="btn-kedua btn-bahaya" onClick={hapus}>Hapus</button>
        </div>
      </header>
      <Pesan error={aksi.error} />

      <div className="panel dok-panel">
        <h2 className="judul-panel">Generate dokumen</h2>
        <div className="form-baris">
          <Link to={`/kemitraan/${k.id}/dokumen/GABUNG`} className="btn-utama">FPPK + Pemberitahuan</Link>
          <Link to={`/kemitraan/${k.id}/dokumen/FPPK`} className="btn-kedua">FPPK</Link>
          <Link to={`/kemitraan/${k.id}/dokumen/MOU`} className="btn-kedua">MOU</Link>
          <Link to={`/kemitraan/${k.id}/dokumen/PEMBERITAHUAN`} className="btn-kedua">Surat Pemberitahuan</Link>
        </div>
      </div>

      <div className="detail-grid">
        <dl className="panel">
          <h2 className="judul-panel">Kemitraan</h2>
          <Baris label="Tanggal">{tanggalIndo(k.tanggal)}</Baris>
          <Baris label="No FPPK"><span className="mono">{k.no_fppk}</span></Baris>
          <Baris label="No MOU"><span className="mono">{k.no_mou}</span></Baris>
          <Baris label="No pemberitahuan">{k.no_pemberitahuan && <span className="mono">{k.no_pemberitahuan}</span>}</Baris>
          <Baris label="Paket">{k.paket}</Baris>
          <Baris label="Cabang">{k.cabang && `${k.cabang} (${k.kode_drm})`}</Baris>
          <Baris label="Persen">{persen(k.persen)}</Baris>
          <Baris label="Nilai kepemilikan"><strong>{rupiah(k.nilai_kepemilikan)}</strong></Baris>
          <Baris label="Sewa ruko">{rupiah(k.biaya_sewa_ruko)}</Baris>
          <Baris label="Renovasi">{rupiah(k.biaya_renovasi)}</Baris>
          <Baris label="Link FPPK">{k.link_fppk && <Tautan url={k.link_fppk} />}</Baris>
          <Baris label="Link MOU">{k.link_mou && <Tautan url={k.link_mou} />}</Baris>
        </dl>
        <dl className="panel">
          <h2 className="judul-panel">Mitra</h2>
          <Baris label="NIK">{k.nik && <span className="mono">{k.nik}</span>}</Baris>
          <Baris label="TTL">{k.ttl}</Baris>
          <Baris label="Pekerjaan">{k.pekerjaan}</Baris>
          <Baris label="Alamat">{alamat}</Baris>
          <Baris label="Bank">{k.bank}</Baris>
          <Baris label="No rekening">{k.norek && <span className="mono">{k.norek}</span>}</Baris>
          <Baris label="Atas nama">{k.atas_nama}</Baris>
        </dl>
      </div>
    </section>
  )
}

function Tautan({ url }: { url: string }) {
  return /^https?:\/\//.test(url) ? <a href={url} target="_blank" rel="noreferrer" className="tautan">Buka</a> : <>{url}</>
}
