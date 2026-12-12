import Ikon, { type NamaIkon } from './Ikon'
import { Link } from 'react-router-dom'
import { useState, type ChangeEvent, type ReactNode } from 'react'
import { angka } from '../lib/format'
import { useAuth } from '../lib/auth'

export function Field({ label, children, lebar, bantuan }: { label: string; children: ReactNode; lebar?: boolean; bantuan?: ReactNode }) {
  return (
    <label className={lebar ? 'field field-lebar' : 'field'}>
      <span>{label}</span>
      {children}
      {bantuan && <small className="bantuan">{bantuan}</small>}
    </label>
  )
}

/** Kartu bagian form: judul, satu baris keterangan, lalu isi */
export function KartuSet({ judul, ket, children, kanan }: { judul: string; ket?: ReactNode; children: ReactNode; kanan?: ReactNode }) {
  return (
    <section className="kartu-set">
      <header className={kanan ? 'dengan-aksi' : undefined}>
        <div>
          <h2>{judul}</h2>
          {ket && <p>{ket}</p>}
        </div>
        {kanan}
      </header>
      {children}
    </section>
  )
}

/** Input rupiah: tampil 1.250.000, nilai number */
export function InputUang({ value, onChange, ...rest }: { value: number; onChange: (n: number) => void; required?: boolean; id?: string; 'aria-label'?: string }) {
  const tampil = value ? new Intl.NumberFormat('id-ID').format(value) : ''
  return (
    <input inputMode="numeric" placeholder="0" value={tampil} {...rest}
      onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(angka(e.target.value))} />
  )
}

export function Pesan({ error, sukses }: { error?: string; sukses?: string }) {
  if (error) return <p className="pesan-error" role="alert">{error}</p>
  if (sukses) return <p className="pesan-sukses" role="status">{sukses}</p>
  return null
}

/** Jalankan aksi async dengan status kirim + pesan error */
export function useAksi() {
  const [kirim, setKirim] = useState(false)
  const [error, setError] = useState('')
  const jalankan = async (fn: () => Promise<unknown>) => {
    setKirim(true)
    setError('')
    try {
      await fn()
      return true
    } catch (e) {
      setError((e as Error).message)
      return false
    } finally {
      setKirim(false)
    }
  }
  return { kirim, error, setError, jalankan }
}

export function Kosong({ children }: { children: ReactNode }) {
  return <div className="kosong">{children}</div>
}

/** Tombol Lihat / Ubah / Hapus untuk satu baris tabel */
export function AksiBaris({ dasar, nama, jenis, onHapus, onLihat, ekstra }: {
  dasar: string; nama: string; jenis: 'invoice' | 'kuitansi' | 'voucher' | 'pengeluaran'; onHapus: () => void; onLihat?: () => void; ekstra?: ReactNode
}) {
  const { bisa } = useAuth()
  const bolehUbah = bisa(`${jenis}.kelola`), bolehHapus = bisa(`${jenis}.hapus`)
  return (
    <div className="aksi-baris" style={{ '--jumlah-aksi': [ekstra, true, bolehUbah, bolehHapus].filter(Boolean).length } as React.CSSProperties}>
      {ekstra}
      {onLihat
        ? <button type="button" className="tombol-ikon" onClick={onLihat} title="Lihat" aria-label={`Lihat ${nama}`}><Ikon nama="lihat" /><span>Lihat</span></button>
        : <Link className="tombol-ikon" to={dasar} state={{ dariDaftar: true }} title="Lihat" aria-label={`Lihat ${nama}`}><Ikon nama="lihat" /><span>Lihat</span></Link>}
      {bolehUbah && <Link className="tombol-ikon" to={`${dasar}/ubah`} title="Ubah" aria-label={`Ubah ${nama}`}><Ikon nama="ubah" /><span>Ubah</span></Link>}
      {bolehHapus && <button type="button" className="tombol-ikon bahaya" onClick={onHapus} title="Hapus" aria-label={`Hapus ${nama}`}><Ikon nama="hapus" /><span>Hapus</span></button>}
    </div>
  )
}

/** Kartu statistik: kotak ikon berwarna + label + nilai */
export function KartuStat({ ikon, warna, label, nilai }: { ikon: NamaIkon; warna: 'ungu' | 'biru' | 'hijau' | 'merah'; label: string; nilai: ReactNode }) {
  return (
    <div className="stat">
      <span className={`stat-ikon stat-${warna}`}><Ikon nama={ikon} /></span>
      <div><span className="stat-label">{label}</span><strong>{nilai}</strong></div>
    </div>
  )
}
