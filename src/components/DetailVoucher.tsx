import { useEffect, useRef } from 'react'
import { isEwallet } from '../lib/bank'
import { Link } from 'react-router-dom'
import { tanggalIndo } from '../lib/format'
import type { TukarVoucher } from '../lib/types'
import { useAuth } from '../lib/auth'
import { useIsiTetap } from '../lib/useIsiTetap'
import Ikon from './Ikon'
import KirimVoucher from './KirimVoucher'
import RincianVoucher from './RincianVoucher'
import TombolSalin from './TombolSalin'

/** Pop-up detail satu tukar voucher, dibuka dari tombol Lihat di tabel */
export default function DetailVoucher({ v: aktif, onTutup, onHapus }: { v: TukarVoucher | null; onTutup: () => void; onHapus: (v: TukarVoucher) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const v = useIsiTetap(aktif)
  const { bisa } = useAuth()
  useEffect(() => {
    if (aktif && !ref.current?.open) ref.current?.showModal()
    if (!aktif && ref.current?.open) ref.current.close()
  }, [aktif])

  return (
    <dialog ref={ref} className="dialog-konfirmasi dialog-detail" aria-labelledby="judul-detail"
      onClose={onTutup} onClick={(e) => e.target === ref.current && ref.current?.close()}>
      {v && (
        <div className="dialog-form">
          <header className="detail-kepala">
            <span className="stat-ikon stat-ungu"><Ikon nama="voucher" /></span>
            <div>
              <h2 id="judul-detail">{v.nama}</h2>
              <p>Tukar voucher · {tanggalIndo(v.tanggal)}</p>
            </div>
            <button type="button" className="notif-tutup" onClick={() => ref.current?.close()} aria-label="Tutup"><Ikon nama="tutup" /></button>
          </header>

          <dl className="detail-rekening">
            <div><dt>{isEwallet(v.bank) ? 'E-wallet' : 'Bank'}</dt><dd>{v.bank}</dd></div>
            <div><dt>{isEwallet(v.bank) ? 'No. HP' : 'No. rekening'}</dt><dd className="mono salin-sebaris">{v.no_rekening}<TombolSalin teks={v.no_rekening} label="Nomor rekening" /></dd></div>
            {v.catatan && <div className="lebar"><dt>Catatan</dt><dd>{v.catatan}</dd></div>}
          </dl>

          <RincianVoucher jumlah={Number(v.jumlah)} fee={Number(v.admin_fee_persen)} nama={v.nama} />

          <KirimVoucher v={{ tanggal: v.tanggal, nama: v.nama, bank: v.bank, no_rekening: v.no_rekening, jumlah: Number(v.jumlah), fee: Number(v.admin_fee_persen) }} />

          <div className="detail-aksi">
            {bisa('voucher.hapus') ? <button type="button" className="btn-teks-bahaya" onClick={() => onHapus(v)}><Ikon nama="hapus" />Hapus</button> : <span />}
            {bisa('voucher.kelola') && <Link className="btn-utama" to={`/tukar-voucher/${v.id}/ubah`}><Ikon nama="ubah" />Ubah</Link>}
          </div>
        </div>
      )}
    </dialog>
  )
}
