import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { tanggalIndo } from '../lib/format'
import type { Penukar } from '../lib/types'

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()
const MAKS = 8

/**
 * Input nama dengan saran dari penukar yang pernah dicatat.
 * Memilih saran memanggil onPilih(p, true) (ganti bank + rekening); nama yang diketik persis memanggil onPilih(p, false). Nama baru tetap bisa diketik bebas.
 */
export default function PilihPenukar({ value, onChange, onPilih, daftar, required }: {
  value: string
  onChange: (nama: string) => void
  onPilih: (p: Penukar, dariSaran: boolean) => void
  daftar: Penukar[]
  required?: boolean
}) {
  const [buka, setBuka] = useState(false)
  const [aktif, setAktif] = useState(-1)
  const id = useId()
  const daftarRef = useRef<HTMLUListElement>(null)

  const opsi = useMemo(() => {
    const kata = norm(value).split(' ').filter(Boolean)
    return daftar
      .filter((p) => { const t = norm(`${p.nama} ${p.bank} ${p.no_rekening}`); return kata.every((k) => t.includes(k)) })
      .sort((a, b) => Number(!norm(a.nama).startsWith(kata[0] ?? '')) - Number(!norm(b.nama).startsWith(kata[0] ?? '')))
      .slice(0, MAKS)
  }, [value, daftar])

  useEffect(() => {
    daftarRef.current?.querySelector(`[data-i="${aktif}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [aktif])

  const pilih = (p: Penukar) => {
    onChange(p.nama)
    onPilih(p, true)
    setBuka(false)
  }

  // Nama diketik penuh tanpa memilih saran: pakai data terakhir orang itu (form hanya mengisi kolom yang masih kosong)
  const selesai = () => {
    setBuka(false)
    const cocok = daftar.find((p) => norm(p.nama) === norm(value))
    if (cocok) onPilih(cocok, false)
  }

  const tampil = buka && opsi.length > 0

  return (
    <div className="pilih-bank">
      <input
        role="combobox" aria-expanded={tampil} aria-controls={`${id}-daftar`} aria-autocomplete="list"
        aria-activedescendant={tampil && aktif >= 0 ? `${id}-${aktif}` : undefined}
        value={value} required={required} autoComplete="off"
        placeholder={daftar.length ? 'Ketik atau pilih nama' : undefined}
        onChange={(e) => { onChange(e.target.value); setBuka(true); setAktif(-1) }}
        onFocus={() => { setBuka(true); setAktif(-1) }}
        onClick={() => setBuka(true)}
        onBlur={selesai}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setBuka(true); setAktif((a) => Math.min(a + 1, opsi.length - 1)) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setAktif((a) => Math.max(a - 1, 0)) }
          else if (e.key === 'Enter' && tampil && aktif >= 0) { e.preventDefault(); pilih(opsi[aktif]) }
          else if (e.key === 'Escape' && tampil) { e.preventDefault(); setBuka(false) }
        }}
      />
      {tampil && (
        <ul ref={daftarRef} id={`${id}-daftar`} role="listbox" className="pilih-bank-daftar">
          <li className="judul-saran" aria-hidden="true">{value.trim() ? 'Penukar yang cocok' : 'Penukar terakhir'}</li>
          {opsi.map((p, i) => (
            <li key={`${p.nama}|${p.bank}|${p.no_rekening}`} id={`${id}-${i}`} data-i={i} role="option" aria-selected={i === aktif}
              className={i === aktif ? 'aktif saran-penukar' : 'saran-penukar'}
              onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setAktif(i)} onClick={() => pilih(p)}>
              <span className="saran-baris"><strong>{p.nama}</strong><small title={`Terakhir ${tanggalIndo(p.terakhir)}`}>{p.kali}×</small></span>
              <small>{p.bank} · <span className="mono">{p.no_rekening}</span></small>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
