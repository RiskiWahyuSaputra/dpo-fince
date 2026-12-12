import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { DAFTAR_BANK, isEwallet } from '../lib/bank'

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()

/** Cocok bila semua kata yang diketik ada di nama/alias; yang diawali kata ketikan tampil lebih dulu */
function saring(q: string) {
  const kata = norm(q).split(' ').filter(Boolean)
  if (!kata.length) return DAFTAR_BANK.map((b) => b.nama)
  return DAFTAR_BANK
    .filter((b) => { const t = norm(`${b.nama} ${b.cari ?? ''}`); return kata.every((k) => t.includes(k)) })
    .sort((a, b) => Number(!norm(a.nama).startsWith(kata[0])) - Number(!norm(b.nama).startsWith(kata[0])))
    .map((b) => b.nama)
}

/** Pilihan bank / e-wallet yang bisa dicari (combobox). Nama yang tidak ada di daftar tetap bisa dipakai. */
export default function PilihBank({ value, onChange, required }: { value: string; onChange: (v: string) => void; required?: boolean }) {
  const [teks, setTeks] = useState(value)
  const [buka, setBuka] = useState(false)
  const [aktif, setAktif] = useState(0)
  const [mengetik, setMengetik] = useState(false) // daftar lengkap sampai pengguna mulai mengetik
  const id = useId()
  const daftarRef = useRef<HTMLUListElement>(null)

  useEffect(() => setTeks(value), [value])

  const hasil = useMemo(() => saring(mengetik ? teks : ''), [teks, mengetik])
  const persis = DAFTAR_BANK.some((b) => norm(b.nama) === norm(teks))
  const opsi = [...hasil, ...(mengetik && teks.trim() && !persis ? [`__lain__${teks.trim()}`] : [])]

  useEffect(() => {
    daftarRef.current?.querySelector(`[data-i="${aktif}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [aktif])

  const pilih = (v: string) => {
    const nama = v.startsWith('__lain__') ? v.slice(8) : v
    setTeks(nama)
    onChange(nama)
    setBuka(false)
    setMengetik(false)
  }

  // Keluar dari kotak tanpa memilih: pakai nama baku bila cocok, selain itu teks apa adanya
  const selesai = () => {
    setBuka(false)
    setMengetik(false)
    const cocok = DAFTAR_BANK.find((b) => norm(b.nama) === norm(teks))
    const nama = cocok?.nama ?? teks.trim()
    setTeks(nama)
    if (nama !== value) onChange(nama)
  }

  return (
    <div className="pilih-bank">
      <input
        role="combobox" aria-expanded={buka} aria-controls={`${id}-daftar`} aria-autocomplete="list"
        aria-activedescendant={buka && opsi[aktif] ? `${id}-${aktif}` : undefined}
        value={teks} required={required} autoComplete="off" placeholder="Ketik untuk mencari, mis. BCA atau DANA"
        onChange={(e) => { setTeks(e.target.value); setMengetik(true); setBuka(true); setAktif(0) }}
        onFocus={(e) => { setBuka(true); setAktif(Math.max(0, DAFTAR_BANK.findIndex((b) => b.nama === value))); e.target.select() }}
        onClick={() => setBuka(true)}
        onBlur={selesai}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setBuka(true); setAktif((a) => Math.min(a + 1, opsi.length - 1)) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setAktif((a) => Math.max(a - 1, 0)) }
          else if (e.key === 'Enter' && buka && opsi[aktif]) { e.preventDefault(); pilih(opsi[aktif]) }
          else if (e.key === 'Escape' && buka) { e.preventDefault(); setTeks(value); setMengetik(false); setBuka(false) }
        }}
      />
      {buka && (
        <ul ref={daftarRef} id={`${id}-daftar`} role="listbox" className="pilih-bank-daftar">
          {opsi.map((o, i) => {
            const lain = o.startsWith('__lain__')
            return (
              <li key={o} id={`${id}-${i}`} data-i={i} role="option" aria-selected={i === aktif}
                className={[i === aktif && 'aktif', lain && 'lain', !lain && o === value && 'terpilih'].filter(Boolean).join(' ')}
                onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setAktif(i)} onClick={() => pilih(o)}>
                {lain ? <>Pakai “{o.slice(8)}”<small>tidak ada di daftar</small></> : <>{o}{isEwallet(o) && <small className="label-ewallet">e-wallet</small>}</>}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
