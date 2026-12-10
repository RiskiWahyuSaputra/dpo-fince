import { angsuranBerikut, LABEL_STATUS, type Angsuran } from '../lib/angsuran'
import { rupiah, tanggalIndo } from '../lib/format'

/**
 * Progres kasbon sebagai bar bersegmen: satu segmen = satu angsuran.
 * Hijau = lunas (terisi sebagian bila baru dibayar sebagian), merah = terlambat, abu-abu = belum jatuh tempo.
 * Segmen angsuran berikutnya diberi garis tepi biru.
 */
export default function ProgresAngsuran({ jadwal, ringkas = false }: { jadwal: Angsuran[]; ringkas?: boolean }) {
  if (!jadwal.length) return null
  const total = jadwal.reduce((s, a) => s + a.jumlah, 0)
  const terbayar = jadwal.reduce((s, a) => s + a.terbayar, 0)
  const lunas = jadwal.filter((a) => a.status === 'lunas').length
  const telat = jadwal.filter((a) => a.status === 'terlambat').length
  const persen = total > 0 ? Math.min(100, Math.round((terbayar / total) * 100)) : 0
  const berikut = angsuranBerikut(jadwal)
  const selesai = lunas === jadwal.length

  const bar = (
    <div className="progres-angsuran" role="progressbar" aria-valuenow={persen} aria-valuemin={0} aria-valuemax={100}
      aria-valuetext={`${lunas} dari ${jadwal.length} angsuran lunas, ${persen} persen terbayar`}>
      {jadwal.map((a) => (
        <span key={a.ke} className={`segmen segmen-${a.status}${a === berikut ? ' segmen-berikut' : ''}`}
          title={`Angsuran ke-${a.ke} · ${tanggalIndo(a.jatuh_tempo)} · ${rupiah(a.jumlah)} · ${LABEL_STATUS[a.status].teks}`}>
          <span style={{ width: `${a.jumlah ? Math.round((a.terbayar / a.jumlah) * 100) : 0}%` }} />
        </span>
      ))}
    </div>
  )

  if (ringkas) {
    return (
      <div className="progres-ringkas">
        <div className="progres-ringkas-teks">
          <strong>{lunas}/{jadwal.length}</strong>
          <span>{selesai ? 'lunas' : `angsuran · ${persen}%`}</span>
          {telat > 0 && <span className="label-merah">{telat} telat</span>}
        </div>
        {bar}
      </div>
    )
  }

  return (
    <div className="progres-lengkap">
      <div className="progres-angka">
        <div>
          <span className="progres-persen">{persen}%</span>
          <span className="progres-sub">{rupiah(terbayar)} dari {rupiah(total)} terbayar</span>
        </div>
        <div className="progres-hitung">
          <strong>{lunas}</strong> / {jadwal.length} angsuran lunas
          {telat > 0 && <span className="label-merah">{telat} terlambat</span>}
        </div>
      </div>
      {bar}
      {jadwal.length <= 24 && (
        <div className="progres-nomor" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${jadwal.length}, minmax(0, 1fr))` }}>
          {jadwal.map((a) => <span key={a.ke} className={a === berikut ? 'aktif' : undefined}>{a.ke}</span>)}
        </div>
      )}
      <div className="progres-legenda">
        <span><i className="titik-lunas" />Lunas</span>
        {telat > 0 && <span><i className="titik-terlambat" />Terlambat</span>}
        <span><i className="titik-belum" />Belum</span>
        {berikut && <span className="progres-berikut">Berikutnya: ke-{berikut.ke}, {rupiah(berikut.jumlah - berikut.terbayar)} · {tanggalIndo(berikut.jatuh_tempo)}</span>}
      </div>
    </div>
  )
}
