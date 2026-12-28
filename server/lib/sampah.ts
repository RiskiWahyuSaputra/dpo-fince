// Tempat sampah: sebelum dihapus, salinan lengkap data disimpan sebagai JSON agar bisa dipulihkan.
// Tabel data asli tetap dihapus sungguhan, sehingga semua laporan dan query lain tidak perlu berubah.
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise'
import type { Request } from 'express'
import { pool } from '../db.ts'
import { catat, rupiah, type Jenis } from './aktivitas.ts'
import { HttpError } from './http.ts'
import { formatNomor, urutBerikut } from './nomor.ts'
import { BUKU, type Buku } from './bacaStruk.ts'

export const SIMPAN_HARI = 30
export type JenisSampah = 'invoice' | 'kuitansi' | 'tukar_voucher' | 'pengeluaran'

type Baris = Record<string, unknown>
type Salinan = { baris: Baris; item?: Baris[]; kuitansi_terkait?: number[]; foto?: { mime: string; isi: string } }

async function dalamTransaksi<T>(fn: (c: PoolConnection) => Promise<T>) {
  const c = await pool.getConnection()
  try {
    await c.beginTransaction()
    const hasil = await fn(c)
    await c.commit()
    return hasil
  } catch (e) {
    await c.rollback()
    throw e
  } finally {
    c.release()
  }
}

const ambil = async (c: PoolConnection, sql: string, p: unknown[]) => (await c.query<RowDataPacket[]>(sql, p))[0] as Baris[]

function ringkas(jenis: JenisSampah, b: Baris) {
  if (jenis === 'tukar_voucher') return `${b.nama} · ${b.bank} · ${rupiah(Number(b.jumlah))}`
  if (jenis === 'pengeluaran') return `${BUKU[b.buku as Buku] ?? 'Lion'}: ${b.toko} · ${b.kategori} · ${rupiah(Number(b.total))}`
  if (jenis === 'kuitansi') return `${b.nomor} · ${b.nama} · ${rupiah(Number(b.jumlah))}`
  return `${b.nomor} · ${b.sapaan ? `${b.sapaan} ` : ''}${b.nama}`
}

/** Pindahkan satu data ke tempat sampah lalu hapus dari tabelnya */
export async function buang(req: Request, jenis: JenisSampah, id: number) {
  return dalamTransaksi(async (c) => {
    const [baris] = await ambil(c, `SELECT * FROM ${jenis} WHERE id = ? FOR UPDATE`, [id])
    if (!baris) throw new HttpError(404, 'Data tidak ditemukan (mungkin sudah dihapus).')
    const salinan: Salinan = { baris }
    let tambahan = ''
    if (jenis === 'invoice') {
      salinan.item = await ambil(c, 'SELECT deskripsi, jumlah, keterangan, urutan FROM invoice_item WHERE invoice_id = ? ORDER BY urutan', [id])
      salinan.kuitansi_terkait = (await ambil(c, 'SELECT id FROM kuitansi WHERE invoice_id = ?', [id])).map((k) => Number(k.id))
      const total = salinan.item.reduce((s, x) => s + Number(x.jumlah), 0)
      tambahan = ` · ${rupiah(total)}`
    }
    if (jenis === 'pengeluaran') {
      // Foto struk ikut disimpan (base64) agar bisa dipulihkan
      const [f] = await ambil(c, 'SELECT mime, isi FROM pengeluaran_foto WHERE pengeluaran_id = ?', [id])
      if (f) salinan.foto = { mime: String(f.mime), isi: (f.isi as Buffer).toString('base64') }
    }
    const ringkasan = ringkas(jenis, baris) + tambahan
    await c.query('INSERT INTO tempat_sampah (jenis, objek_id, ringkasan, data, dihapus_oleh) VALUES (?, ?, ?, ?, ?)',
      [jenis, id, ringkasan, JSON.stringify(salinan), req.pengguna?.nama ?? ''])
    await c.query(`DELETE FROM ${jenis} WHERE id = ?`, [id])
    await catat(req, 'hapus', jenis, id, ringkasan, c)
  })
}

const kolomDari = (b: Baris, buang: string[] = []) => Object.keys(b).filter((k) => !buang.includes(k))

async function sisipkan(c: PoolConnection, tabel: string, b: Baris, idBebas: boolean) {
  // Pakai ID lama bila masih kosong agar tautan lama (mis. /invoice/12) tetap berlaku
  const kolom = kolomDari(b, idBebas ? [] : ['id'])
  const [r] = await c.query<ResultSetHeader>(
    `INSERT INTO ${tabel} (${kolom.join(', ')}) VALUES (${kolom.map(() => '?').join(', ')})`, kolom.map((k) => b[k]))
  return idBebas ? Number(b.id) : r.insertId
}

/** Pulihkan data dari tempat sampah. Nomor dokumen yang sudah dipakai dokumen lain diganti nomor baru. */
export async function pulihkan(req: Request, sampahId: number) {
  return dalamTransaksi(async (c) => {
    const [s] = await ambil(c, 'SELECT * FROM tempat_sampah WHERE id = ? FOR UPDATE', [sampahId])
    if (!s) throw new HttpError(404, 'Data tidak ada di tempat sampah.')
    const jenis = s.jenis as JenisSampah
    const salinan = JSON.parse(String(s.data)) as Salinan
    const b = { ...salinan.baris }
    const idBebas = !(await ambil(c, `SELECT id FROM ${jenis} WHERE id = ?`, [b.id])).length
    let catatan = ''

    if (jenis === 'invoice' || jenis === 'kuitansi') {
      const dipakai = (await ambil(c, `SELECT id FROM ${jenis} WHERE nomor_urut = ? FOR UPDATE`, [b.nomor_urut])).length > 0
      if (dipakai) {
        const urut = await urutBerikut(c, jenis)
        const lama = b.nomor
        b.nomor_urut = urut
        b.nomor = formatNomor(urut, String(b.tanggal).slice(0, 10), jenis === 'invoice' ? 'INV' : 'KUI')
        catatan = ` (nomor ${lama} sudah dipakai, diganti ${b.nomor})`
      }
    }
    if (jenis === 'pengeluaran' && b.perjalanan_id) {
      // Perjalanannya sudah dihapus: dipulihkan sebagai "belum masuk perjalanan"
      if (!(await ambil(c, 'SELECT id FROM perjalanan WHERE id = ?', [b.perjalanan_id])).length) b.perjalanan_id = null
    }
    if (jenis === 'kuitansi' && b.invoice_id) {
      // Invoice-nya ikut terhapus: kuitansi dipulihkan tanpa tautan invoice
      if (!(await ambil(c, 'SELECT id FROM invoice WHERE id = ?', [b.invoice_id])).length) b.invoice_id = null
    }
    const id = await sisipkan(c, jenis, b, idBebas)
    if (jenis === 'invoice') {
      for (const it of salinan.item ?? []) {
        await c.query('INSERT INTO invoice_item (invoice_id, urutan, deskripsi, jumlah, keterangan) VALUES (?, ?, ?, ?, ?)',
          [id, it.urutan, it.deskripsi, it.jumlah, it.keterangan])
      }
      // Sambungkan lagi kuitansi yang dulu terkait dan belum terhubung ke invoice lain
      const terkait = salinan.kuitansi_terkait ?? []
      if (terkait.length) {
        await c.query(`UPDATE kuitansi SET invoice_id = ? WHERE invoice_id IS NULL AND id IN (${terkait.map(() => '?').join(',')})`, [id, ...terkait])
      }
    }
    if (jenis === 'pengeluaran' && salinan.foto) {
      await c.query('INSERT INTO pengeluaran_foto (pengeluaran_id, mime, isi) VALUES (?, ?, ?)', [id, salinan.foto.mime, Buffer.from(salinan.foto.isi, 'base64')])
    }
    await c.query('DELETE FROM tempat_sampah WHERE id = ?', [sampahId])
    await catat(req, 'pulihkan', jenis as Jenis, id, String(s.ringkasan) + catatan, c)
    return { id, jenis, catatan: catatan.trim() }
  })
}

/** Data di tempat sampah lebih dari SIMPAN_HARI hari dihapus permanen */
export async function bersihkanKedaluwarsa() {
  await pool.query('DELETE FROM tempat_sampah WHERE dihapus_pada < NOW() - INTERVAL ? DAY', [SIMPAN_HARI])
}
