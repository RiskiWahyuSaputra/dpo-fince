import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useIsiTetap } from '../lib/useIsiTetap'
import { rupiah, tanggalIndo } from '../lib/format'
import { BUKU, bukuSederhana, namaPerjalanan, warnaKategori, type Pengeluaran } from '../lib/pengeluaran'
import Ikon from './Ikon'

/** Pop-up detail satu pengeluaran, dibuka dari tombol Lihat di tabel */
export default function DetailPengeluaran({ p: aktif, onTutup, onHapus }: { p: Pengeluaran | null; onTutup: () => void; onHapus: (p: Pengeluaran) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const p = useIsiTetap(aktif)
  const { bisa } = useAuth()
  useEffect(() => {
    if (aktif && !ref.current?.open) ref.current?.showModal()
    if (!aktif && ref.current?.open) ref.current.close()
  }, [aktif])

  const foto = p?.ada_foto ? `/api/pengeluaran/${p.id}/foto` : ''
  const sederhana = p ? bukuSederhana(p.buku) : false
  const info = p ? BUKU[p.buku] : undefined

  return (
    <dialog ref={ref} className="dialog-konfirmasi dialog-detail dialog-pengeluaran" aria-labelledby="judul-detail-pg"
      onClose={onTutup} onClick={(e) => e.target === ref.current && ref.current?.close()}>
      {p && (
        <div className="dialog-form">
          <header className="detail-kepala">
            <span className={`stat-ikon ${info?.warna ?? 'stat-merah'}`}><Ikon nama={info?.ikon ?? 'pengeluaran'} /></span>
            <div>
              <h2 id="judul-detail-pg">{p.toko}</h2>
              <p>{info?.judul ?? 'Pengeluaran'} · {tanggalIndo(p.tanggal)}</p>
            </div>
            <button type="button" className="notif-tutup" onClick={() => ref.current?.close()} aria-label="Tutup"><Ikon nama="tutup" /></button>
          </header>

          {p.perlu_cek && (
            <p className="detail-cek"><Ikon nama="ai" /><span><strong>Hasil AI, belum dicek.</strong>{p.catatan_ai ? ` ${p.catatan_ai}.` : ''}</span></p>
          )}

          {foto && (
            <a className="detail-foto" href={foto} target="_blank" rel="noreferrer" title="Buka foto ukuran penuh">
              <img src={foto} alt={`${sederhana ? 'Bukti pembayaran' : 'Struk'} ${p.toko}`} />
            </a>
          )}
          {!foto && sederhana && <p className="detail-cek"><Ikon nama="gambar" /><span>Belum ada bukti pembayaran.</span></p>}

          <dl className="detail-rekening">
            {sederhana && <div className="lebar"><dt>Perjalanan</dt><dd>{p.perjalanan_tujuan ? namaPerjalanan({ asal: p.perjalanan_asal, tujuan: p.perjalanan_tujuan }) : 'Belum masuk perjalanan'}</dd></div>}
            <div><dt>Kategori</dt><dd><span className="label-kategori"><i style={{ background: warnaKategori(p.kategori) }} />{p.kategori}</span></dd></div>
            <div><dt>Cara bayar</dt><dd>{p.metode_bayar || '-'}</dd></div>
            {!sederhana && <div><dt>Dicatat</dt><dd>{p.sumber === 'ai' ? 'Scan struk AI' : 'Manual'}</dd></div>}
            <div><dt>Oleh</dt><dd>{p.dibuat_oleh || '-'}</dd></div>
            {p.catatan && <div className="lebar"><dt>Catatan</dt><dd>{p.catatan}</dd></div>}
          </dl>

          <dl className="rincian-voucher">
            {p.item.map((x, i) => (
              <div key={i}><dt>{x.nama}</dt><dd>{rupiah(x.jumlah)}</dd></div>
            ))}
            <div className="rincian-total"><dt>Total dibayar</dt><dd>{rupiah(p.total)}</dd></div>
          </dl>

          <div className="detail-aksi">
            {bisa('pengeluaran.hapus') ? <button type="button" className="btn-teks-bahaya" onClick={() => onHapus(p)}><Ikon nama="hapus" />Hapus</button> : <span />}
            {bisa('pengeluaran.kelola') && (
              <Link className="btn-utama" to={`${BUKU[p.buku]?.path ?? '/pengeluaran'}/${p.id}`}>
                {p.perlu_cek ? <><Ikon nama="cek" />Cek & ubah</> : <><Ikon nama="ubah" />Ubah</>}
              </Link>
            )}
          </div>
        </div>
      )}
    </dialog>
  )
}
