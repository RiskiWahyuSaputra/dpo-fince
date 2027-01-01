import { useEffect, useRef } from 'react'
import { labaVoucher, rupiah } from '../lib/format'
import { useIsiTetap } from '../lib/useIsiTetap'
import Ikon from './Ikon'
import KirimVoucher from './KirimVoucher'
import RincianVoucher from './RincianVoucher'

export type DataBerhasil = { ubah: boolean; tanggal: string; nama: string; bank: string; no_rekening: string; jumlah: number; fee: number }

/** Pop-up setelah tukar voucher tersimpan: ringkasan + pilihan tambah lagi atau ke daftar */
export default function DialogBerhasil({ d: aktif, onTambahLagi, onKeDaftar }: { d: DataBerhasil | null; onTambahLagi: () => void; onKeDaftar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const d = useIsiTetap(aktif)
  useEffect(() => {
    if (aktif && !ref.current?.open) ref.current?.showModal()
    if (!aktif && ref.current?.open) ref.current.close()
  }, [aktif])

  return (
    // Esc atau klik di luar = ke daftar, karena data sudah tersimpan
    <dialog ref={ref} className="dialog-konfirmasi dialog-berhasil" aria-labelledby="judul-berhasil"
      onCancel={(e) => { e.preventDefault(); onKeDaftar() }}
      onClick={(e) => e.target === ref.current && onKeDaftar()}>
      {d && (
        <div className="dialog-isi">
          <span className="dialog-ikon ikon-berhasil"><Ikon nama="cek" /></span>
          <h2 id="judul-berhasil">{d.ubah ? 'Perubahan tersimpan' : 'Tukar voucher tersimpan'}</h2>
          <p>Transfer <strong>{rupiah(d.jumlah - labaVoucher(d.jumlah, d.fee))}</strong> ke <strong>{d.nama}</strong><br />
            <span className="sub">{d.bank} · <span className="mono">{d.no_rekening}</span></span></p>
          <div className="berhasil-rincian"><RincianVoucher jumlah={d.jumlah} fee={d.fee} nama={d.nama} /></div>
          <KirimVoucher v={d} />
          <div className="dialog-aksi">
            {d.ubah
              ? <button type="button" className="btn-utama kolom-penuh" onClick={onKeDaftar} autoFocus>Kembali ke daftar</button>
              : <>
                  <button type="button" className="btn-kedua" onClick={onTambahLagi}><Ikon nama="tambah" />Tambah lagi</button>
                  <button type="button" className="btn-utama" onClick={onKeDaftar} autoFocus>Ke daftar</button>
                </>}
          </div>
        </div>
      )}
    </dialog>
  )
}
