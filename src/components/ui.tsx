import { useState, type ChangeEvent, type ReactNode } from 'react'
import { angka } from '../lib/format'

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
export function InputUang({ value, onChange, ...rest }: { value: number; onChange: (n: number) => void; required?: boolean; id?: string }) {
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
