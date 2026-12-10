import Ikon from './Ikon'
import type { DataPaginasi } from '../lib/paginasi'

const PILIHAN = [10, 25, 50]

/** Nomor halaman yang ditampilkan: 1 … 4 5 6 … 12 */
function nomorHalaman(h: number, n: number): (number | '…')[] {
  if (n <= 7) return Array.from({ length: n }, (_, i) => i + 1)
  const set = new Set([1, n, h - 1, h, h + 1].filter((x) => x >= 1 && x <= n))
  if (h <= 3) [2, 3, 4].forEach((x) => set.add(x))
  if (h >= n - 2) [n - 3, n - 2, n - 1].forEach((x) => set.add(x))
  const urut = [...set].sort((a, b) => a - b)
  return urut.flatMap((x, i) => (i > 0 && x - urut[i - 1] > 1 ? ['…' as const, x] : [x]))
}

export default function Paginasi({ p, satuan }: { p: DataPaginasi; satuan: string }) {
  if (p.total <= PILIHAN[0]) return null
  const pindah = (h: number) => {
    p.ke(h)
    // Bawa kembali ke awal tabel agar tidak tertinggal di bawah
    document.querySelector('.panel-daftar')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  return (
    <nav className="paginasi" aria-label={`Halaman ${satuan}`}>
      <p className="paginasi-info">
        <strong>{p.dari}–{p.sampai}</strong> dari <strong>{p.total}</strong> {satuan}
      </p>
      <div className="paginasi-tombol">
        <button type="button" className="hal-btn" onClick={() => pindah(p.halaman - 1)} disabled={p.halaman <= 1} aria-label="Halaman sebelumnya">
          <Ikon nama="kembali" />
        </button>
        {nomorHalaman(p.halaman, p.jumlahHalaman).map((x, i) => x === '…'
          ? <span key={`t${i}`} className="hal-titik" aria-hidden="true">…</span>
          : <button key={x} type="button" className={x === p.halaman ? 'hal-btn aktif' : 'hal-btn'} onClick={() => pindah(x)}
              aria-label={`Halaman ${x}`} aria-current={x === p.halaman ? 'page' : undefined}>{x}</button>)}
        <span className="hal-ringkas" aria-hidden="true">{p.halaman} / {p.jumlahHalaman}</span>
        <button type="button" className="hal-btn" onClick={() => pindah(p.halaman + 1)} disabled={p.halaman >= p.jumlahHalaman} aria-label="Halaman berikutnya">
          <Ikon nama="panah" />
        </button>
      </div>
      <label className="paginasi-per">
        <span>Per halaman</span>
        <select value={p.per} onChange={(e) => p.ubahPer(Number(e.target.value))}>
          {PILIHAN.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
    </nav>
  )
}
