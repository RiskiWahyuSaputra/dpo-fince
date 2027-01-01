// Notifikasi singkat (pojok kanan bawah, hilang sendiri) dan dialog konfirmasi pengganti confirm().
import { createContext, useCallback, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useIsiTetap } from './useIsiTetap'
import Ikon from '../components/Ikon'

type Konfirmasi = { judul: string; pesan: ReactNode; tombol: string; selesai: (ya: boolean) => void }
type Notif = { id: number; judul: string; pesan?: string }

const Ctx = createContext<{
  beritahu: (judul: string, pesan?: string) => void
  konfirmasi: (o: { judul: string; pesan: ReactNode; tombol?: string }) => Promise<boolean>
} | null>(null)

const LAMA_TAMPIL = 3000

export function NotifikasiProvider({ children }: { children: ReactNode }) {
  const [notif, setNotif] = useState<Notif | null>(null)
  const [dialog, setDialog] = useState<Konfirmasi | null>(null)
  const isiDialog = useIsiTetap(dialog)
  const ref = useRef<HTMLDialogElement>(null)

  const beritahu = useCallback((judul: string, pesan?: string) => setNotif({ id: Date.now(), judul, pesan }), [])
  useEffect(() => {
    if (!notif) return
    const t = setTimeout(() => setNotif(null), LAMA_TAMPIL)
    return () => clearTimeout(t)
  }, [notif])

  const konfirmasi = useCallback((o: { judul: string; pesan: ReactNode; tombol?: string }) =>
    new Promise<boolean>((selesai) => setDialog({ tombol: 'Hapus', ...o, selesai })), [])
  useEffect(() => {
    if (dialog && !ref.current?.open) ref.current?.showModal()
  }, [dialog])

  // Esc, klik Batal, atau klik di luar kotak = batal
  const tutup = (ya: boolean) => {
    dialog?.selesai(ya)
    setDialog(null)
    ref.current?.close()
  }

  return (
    <Ctx.Provider value={{ beritahu, konfirmasi }}>
      {children}
      <dialog ref={ref} className="dialog-konfirmasi" aria-labelledby="judul-konfirmasi"
        onCancel={(e) => { e.preventDefault(); tutup(false) }}
        onClick={(e) => e.target === ref.current && tutup(false)}>
        {isiDialog && (
          <div className="dialog-isi">
            <span className="dialog-ikon"><Ikon nama="hapus" /></span>
            <h2 id="judul-konfirmasi">{isiDialog.judul}</h2>
            <p>{isiDialog.pesan}</p>
            <div className="dialog-aksi">
              <button type="button" className="btn-kedua" onClick={() => tutup(false)} autoFocus>Batal</button>
              <button type="button" className="btn-utama btn-utama-bahaya" onClick={() => tutup(true)}>{isiDialog.tombol}</button>
            </div>
          </div>
        )}
      </dialog>
      <div className="notif-wadah" role="status" aria-live="polite">
        {notif && (
          <div key={notif.id} className="notif" style={{ '--lama-notif': `${LAMA_TAMPIL}ms` } as CSSProperties}>
            <span className="notif-ikon"><Ikon nama="cek" /></span>
            <span className="notif-teks">
              <strong>{notif.judul}</strong>
              {notif.pesan && <small>{notif.pesan}</small>}
            </span>
            <button type="button" className="notif-tutup" onClick={() => setNotif(null)} aria-label="Tutup notifikasi"><Ikon nama="tutup" /></button>
            <span className="notif-waktu" aria-hidden="true" />
          </div>
        )}
      </div>
    </Ctx.Provider>
  )
}

export function useNotifikasi() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useNotifikasi harus di dalam NotifikasiProvider')
  return c
}
