// Seeder data contoh untuk database LOKAL: invoice (biasa + kasbon), kuitansi, dan tukar voucher.
//
//   npm run db:seed              isi data contoh (data contoh lama dihapus dulu, jadi aman dijalankan ulang)
//   npm run db:seed -- --hapus   hapus data contoh saja
//
// Data dimasukkan lewat API aplikasi sendiri (server dijalankan sementara di proses ini), jadi nomor otomatis,
// validasi, dan hitungan laba sama persis dengan input lewat aplikasi. ID data contoh dicatat di server/.seed.json
// agar bisa dihapus tepat tanpa menyentuh data lain. Hanya berjalan di database test_* (bukan produksi).
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { resolve } from 'node:path'
import { buatApp } from './app.ts'
import { exec, one, pool } from './db.ts'

const FILE_ID = resolve(import.meta.dirname, '.seed.json')
type IdSeed = { invoice: number[]; kuitansi: number[]; voucher: number[] }

// ---------- Pengaman: jangan pernah jalan di produksi ----------
const namaDb = process.env.DB_NAME ?? ''
if (process.env.NODE_ENV === 'production' || !namaDb.startsWith('test_')) {
  console.error(`Seeder dibatalkan: hanya untuk database lokal test_* (DB_NAME sekarang "${namaDb || 'kosong'}", NODE_ENV=${process.env.NODE_ENV ?? '-'}).`)
  process.exit(1)
}

// ---------- Tanggal relatif terhadap hari ini ----------
const hariIni = new Date()
/** Tanggal ISO: n bulan lalu (negatif = ke depan), pada tanggal h (dijepit ke akhir bulan) */
function tgl(bulanLalu: number, h: number) {
  const d = new Date(Date.UTC(hariIni.getFullYear(), hariIni.getMonth() - bulanLalu, 1))
  const akhir = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  d.setUTCDate(Math.min(h, akhir))
  return d.toISOString().slice(0, 10)
}
const tglHariIni = tgl(0, hariIni.getDate())
/** Jangan buat dokumen di masa depan */
const paling = (iso: string) => (iso > tglHariIni ? tglHariIni : iso)

// ---------- Data contoh ----------
type Item = { deskripsi: string; jumlah: number; keterangan?: string }
type ContohInvoice = {
  bulanLalu: number; hari: number; sapaan: string; nama: string; alamat: string; lokasi: string; item: Item[]
  /** "Bayar sebelum": sekian hari setelah tanggal invoice */
  tempo?: number
  bayar?: { bulanLalu: number; hari: number; jumlah: number; untuk?: string }[]
  kasbon?: { kali: number; mulaiBulanLalu: number }
}

const INVOICE: ContohInvoice[] = [
  { bulanLalu: 5, hari: 4, sapaan: 'Bapak', nama: 'Andi Pratama', alamat: 'Jl. Dago No. 12, Coblong, Kota Bandung', lokasi: 'Dago',
    item: [{ deskripsi: 'Biaya kemitraan cabang Dago', jumlah: 7500000 }, { deskripsi: 'Biaya pelatihan staf', jumlah: 1500000, keterangan: '3 orang' }],
    bayar: [{ bulanLalu: 5, hari: 10, jumlah: 9000000 }] },
  { bulanLalu: 5, hari: 18, sapaan: 'Ibu', nama: 'Siti Rahmawati', alamat: 'Jl. Soekarno-Hatta No. 221, Kota Bandung', lokasi: 'Buah Batu',
    item: [{ deskripsi: 'Pengadaan perlengkapan outlet', jumlah: 4250000 }],
    bayar: [{ bulanLalu: 4, hari: 2, jumlah: 4250000 }] },
  { bulanLalu: 4, hari: 9, sapaan: 'Bapak', nama: 'Budi Santoso', alamat: 'Jl. Cihampelas No. 88, Kota Bandung', lokasi: 'Cihampelas',
    item: [{ deskripsi: 'Biaya akuisisi cabang Cihampelas', jumlah: 12000000 }, { deskripsi: 'Biaya administrasi', jumlah: 500000 }],
    bayar: [{ bulanLalu: 4, hari: 15, jumlah: 6000000, untuk: 'Pembayaran tahap 1' }, { bulanLalu: 3, hari: 14, jumlah: 6500000, untuk: 'Pelunasan tahap 2' }] },
  { bulanLalu: 3, hari: 6, sapaan: 'Ibu', nama: 'Dewi Lestari', alamat: 'Jl. Pasteur No. 5, Sukajadi, Kota Bandung', lokasi: 'Pasteur',
    item: [{ deskripsi: 'Sewa peralatan bulan berjalan', jumlah: 3200000 }],
    bayar: [{ bulanLalu: 3, hari: 20, jumlah: 1600000, untuk: 'Pembayaran sebagian' }], tempo: 30 },
  { bulanLalu: 3, hari: 22, sapaan: 'Bapak', nama: 'Eko Saputra', alamat: 'Jl. Kopo No. 140, Bojongloa Kaler, Kota Bandung', lokasi: 'Kopo',
    item: [{ deskripsi: 'Biaya kemitraan cabang Kopo', jumlah: 8000000 }, { deskripsi: 'Branding dan papan nama', jumlah: 2250000 }],
    bayar: [{ bulanLalu: 2, hari: 3, jumlah: 10250000 }] },
  { bulanLalu: 2, hari: 11, sapaan: 'Ibu', nama: 'Fitri Handayani', alamat: 'Jl. Setiabudi No. 45, Kota Bandung', lokasi: 'Setiabudi',
    item: [{ deskripsi: 'Pelatihan manajemen outlet', jumlah: 2750000, keterangan: '2 hari' }], tempo: 30 },
  { bulanLalu: 2, hari: 25, sapaan: 'Bapak', nama: 'Andi Pratama', alamat: 'Jl. Dago No. 12, Coblong, Kota Bandung', lokasi: 'Dago',
    item: [{ deskripsi: 'Perpanjangan kemitraan tahun kedua', jumlah: 5000000 }],
    bayar: [{ bulanLalu: 1, hari: 5, jumlah: 5000000 }] },
  { bulanLalu: 1, hari: 8, sapaan: 'Bapak', nama: 'Gilang Ramadhan', alamat: 'Jl. Antapani No. 17, Kota Bandung', lokasi: 'Antapani',
    item: [{ deskripsi: 'Biaya kemitraan cabang Antapani', jumlah: 7500000 }, { deskripsi: 'Stok awal bahan', jumlah: 3100000 }],
    bayar: [{ bulanLalu: 1, hari: 16, jumlah: 5000000, untuk: 'Uang muka kemitraan' }] },
  { bulanLalu: 1, hari: 19, sapaan: 'Ibu', nama: 'Hana Puspita', alamat: 'Jl. Riau No. 30, Kota Bandung', lokasi: 'Riau',
    item: [{ deskripsi: 'Renovasi ruang tunggu', jumlah: 6400000 }], tempo: 21 },
  { bulanLalu: 0, hari: 2, sapaan: 'Bapak', nama: 'Irfan Maulana', alamat: 'Jl. Cibaduyut No. 9, Kota Bandung', lokasi: 'Cibaduyut',
    item: [{ deskripsi: 'Biaya akuisisi cabang Cibaduyut', jumlah: 11000000 }],
    bayar: [{ bulanLalu: 0, hari: 4, jumlah: 11000000 }] },
  { bulanLalu: 0, hari: 5, sapaan: 'Ibu', nama: 'Siti Rahmawati', alamat: 'Jl. Soekarno-Hatta No. 221, Kota Bandung', lokasi: 'Buah Batu',
    item: [{ deskripsi: 'Pengadaan perlengkapan tambahan', jumlah: 1850000 }], tempo: 10 },
  // Kasbon dengan angsuran
  { bulanLalu: 5, hari: 1, sapaan: 'Bapak', nama: 'Joko Susilo', alamat: 'Jl. Kiaracondong No. 60, Kota Bandung', lokasi: '',
    item: [{ deskripsi: 'Kasbon pembelian motor operasional', jumlah: 6000000 }], kasbon: { kali: 6, mulaiBulanLalu: 4 },
    bayar: [{ bulanLalu: 4, hari: 2, jumlah: 1000000 }, { bulanLalu: 3, hari: 1, jumlah: 1000000 }, { bulanLalu: 2, hari: 3, jumlah: 1000000 }, { bulanLalu: 1, hari: 2, jumlah: 1000000 }] },
  { bulanLalu: 6, hari: 10, sapaan: 'Ibu', nama: 'Kartika Sari', alamat: 'Jl. Margahayu No. 3, Kota Bandung', lokasi: '',
    item: [{ deskripsi: 'Kasbon biaya pendidikan anak', jumlah: 5000000 }], kasbon: { kali: 10, mulaiBulanLalu: 5 },
    bayar: [{ bulanLalu: 5, hari: 10, jumlah: 500000 }, { bulanLalu: 4, hari: 12, jumlah: 500000 }] },
  { bulanLalu: 4, hari: 20, sapaan: 'Bapak', nama: 'Lukman Hakim', alamat: 'Jl. Ujungberung No. 77, Kota Bandung', lokasi: '',
    item: [{ deskripsi: 'Kasbon perbaikan rumah', jumlah: 1500000 }], kasbon: { kali: 3, mulaiBulanLalu: 3 },
    bayar: [{ bulanLalu: 3, hari: 20, jumlah: 500000 }, { bulanLalu: 2, hari: 20, jumlah: 500000 }, { bulanLalu: 1, hari: 20, jumlah: 500000 }] },
  { bulanLalu: 0, hari: 1, sapaan: 'Ibu', nama: 'Maya Anggraini', alamat: 'Jl. Arcamanik No. 21, Kota Bandung', lokasi: '',
    item: [{ deskripsi: 'Kasbon pembelian laptop kerja', jumlah: 9600000 }], kasbon: { kali: 12, mulaiBulanLalu: -1 } },
]

// Kuitansi yang tidak terkait invoice (mis. penerimaan lain); beberapa orang muncul berkali-kali
const KUITANSI_LEPAS = [
  { bulanLalu: 5, hari: 12, nama: 'Rina Wulandari', jumlah: 750000, untuk: 'Sewa ruang rapat', catatan: '' },
  { bulanLalu: 4, hari: 12, nama: 'Rina Wulandari', jumlah: 750000, untuk: 'Sewa ruang rapat', catatan: '' },
  { bulanLalu: 3, hari: 12, nama: 'Rina Wulandari', jumlah: 750000, untuk: 'Sewa ruang rapat', catatan: 'Transfer BCA' },
  { bulanLalu: 2, hari: 12, nama: 'Rina Wulandari', jumlah: 750000, untuk: 'Sewa ruang rapat', catatan: '' },
  { bulanLalu: 1, hari: 12, nama: 'Rina Wulandari', jumlah: 750000, untuk: 'Sewa ruang rapat', catatan: '' },
  { bulanLalu: 3, hari: 8, nama: 'Taufik Hidayat', jumlah: 2000000, untuk: 'Titipan dana event komunitas', catatan: '' },
  { bulanLalu: 1, hari: 27, nama: 'Taufik Hidayat', jumlah: 1500000, untuk: 'Titipan dana event komunitas', catatan: 'Tunai' },
  { bulanLalu: 2, hari: 17, nama: 'Wahyu Nugroho', jumlah: 450000, untuk: 'Penjualan merchandise', catatan: '' },
  { bulanLalu: 0, hari: 3, nama: 'Yuni Kartika', jumlah: 1200000, untuk: 'Biaya pendaftaran pelatihan', catatan: '' },
]

const PENUKAR = [
  { nama: 'Ahmad Fauzi', bank: 'Bank Central Asia (BCA)', no_rekening: '1234567890' },
  { nama: 'Bella Safitri', bank: 'Bank Rakyat Indonesia (BRI)', no_rekening: '012301004567508' },
  { nama: 'Candra Wijaya', bank: 'Bank Mandiri', no_rekening: '1310012345678' },
  { nama: 'Dina Marlina', bank: 'Bank Syariah Indonesia (BSI)', no_rekening: '7123456789' },
  { nama: 'Evan Kurniawan', bank: 'Bank Negara Indonesia (BNI)', no_rekening: '0987654321' },
  { nama: 'Farah Nabila', bank: 'SeaBank', no_rekening: '901234567890' },
  { nama: 'Galih Permana', bank: 'Bank Jago', no_rekening: '100123456789' },
]
const NOMINAL = [500000, 750000, 1000000, 1500000, 2000000, 2500000, 3000000, 5000000]

// ---------- Jalankan ----------
async function main() {
  const hapusSaja = process.argv.includes('--hapus')
  await hapusSeedLama()
  if (hapusSaja) return

  const pengguna = await one<{ id: number }>('SELECT id FROM pengguna ORDER BY id LIMIT 1')
  if (!pengguna) throw new Error('Belum ada pengguna. Jalankan dulu: npm run db:migrate')

  // Server API sementara di port acak + sesi login sementara
  const { app } = buatApp()
  const server = app.listen(0, '127.0.0.1')
  await new Promise((ok) => server.once('listening', ok))
  const dasar = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
  const token = randomBytes(32).toString('hex')
  await exec('INSERT INTO sesi (token, pengguna_id, kedaluwarsa) VALUES (?, ?, NOW() + INTERVAL 1 HOUR)', [token, pengguna.id])
  const kirim = async (url: string, body: unknown) => {
    const r = await fetch(dasar + url, { method: 'POST', headers: { cookie: `dpo_sesi=${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const j = (await r.json()) as { id?: number; error?: string }
    if (!r.ok || !j.id) throw new Error(`${url}: ${j.error ?? r.status}`)
    return j.id
  }

  const id: IdSeed = { invoice: [], kuitansi: [], voucher: [] }
  try {
    // Urutkan per tanggal agar nomor urut dokumen naik mengikuti waktu
    const kuitansiInvoice: { tanggal: string; body: Record<string, unknown> }[] = []
    for (const v of [...INVOICE].sort((a, b) => tgl(a.bulanLalu, a.hari).localeCompare(tgl(b.bulanLalu, b.hari)))) {
      const tanggal = paling(tgl(v.bulanLalu, v.hari))
      const invId = await kirim('/invoice', {
        tanggal, jatuh_tempo: v.tempo ? new Date(Date.parse(tanggal) + v.tempo * 86_400_000).toISOString().slice(0, 10) : null, sapaan: v.sapaan, nama: v.nama, alamat: v.alamat, lokasi: v.lokasi,
        item: v.item.map((x) => ({ keterangan: '', ...x })),
        angsuran_kali: v.kasbon?.kali ?? null,
        angsuran_mulai: v.kasbon ? tgl(v.kasbon.mulaiBulanLalu, Number(tanggal.slice(8))) : null,
      })
      id.invoice.push(invId)
      const total = v.item.reduce((s, x) => s + x.jumlah, 0)
      v.bayar?.forEach((b, i) => kuitansiInvoice.push({
        tanggal: paling(tgl(b.bulanLalu, b.hari)),
        body: {
          nama: `${v.nama}`, jumlah: b.jumlah, invoice_id: invId, catatan: '',
          untuk_pembayaran: v.kasbon
            ? `Angsuran ke-${i + 1} dari ${v.kasbon.kali}: ${v.item[0].deskripsi}`
            : b.untuk ? `${b.untuk}: ${v.item[0].deskripsi}` : b.jumlah >= total ? `Pelunasan ${v.item[0].deskripsi}` : v.item[0].deskripsi,
        },
      }))
    }
    const semuaKuitansi = [
      ...kuitansiInvoice,
      ...KUITANSI_LEPAS.map((k) => ({ tanggal: paling(tgl(k.bulanLalu, k.hari)), body: { nama: k.nama, jumlah: k.jumlah, untuk_pembayaran: k.untuk, catatan: k.catatan } })),
    ].sort((a, b) => a.tanggal.localeCompare(b.tanggal))
    for (const k of semuaKuitansi) id.kuitansi.push(await kirim('/kuitansi', { tanggal: k.tanggal, ...k.body }))

    // Tukar voucher: 6 bulan terakhir, 4-7 transaksi per bulan; penukar berulang agar saran nama terisi
    let n = 0
    for (let bulan = 5; bulan >= 0; bulan--) {
      const banyak = 4 + ((bulan * 3) % 4)
      for (let i = 0; i < banyak; i++, n++) {
        const p = PENUKAR[(n * 5 + bulan) % PENUKAR.length]
        const tanggal = paling(tgl(bulan, 2 + ((i * 7 + bulan * 3) % 26)))
        id.voucher.push(await kirim('/tukar-voucher', {
          tanggal, ...p, jumlah: NOMINAL[(n * 3 + i) % NOMINAL.length], admin_fee_persen: n % 3 === 0 ? 2 : 1,
          catatan: n % 6 === 0 ? 'Saldo dari promo marketplace' : '',
        }))
      }
    }
  } finally {
    writeFileSync(FILE_ID, JSON.stringify(id, null, 2)) // tetap dicatat walau gagal di tengah, agar bisa dihapus
    await exec('DELETE FROM sesi WHERE token = ?', [token])
    server.closeAllConnections()
    server.close()
  }
  console.log(`Data contoh dibuat di ${namaDb}: ${id.invoice.length} invoice (4 kasbon), ${id.kuitansi.length} kuitansi, ${id.voucher.length} tukar voucher.`)
  console.log('Hapus lagi dengan: npm run db:seed -- --hapus')
}

/** Hapus data contoh dari seeder sebelumnya (berdasarkan ID yang dicatat) */
async function hapusSeedLama() {
  if (!existsSync(FILE_ID)) return
  const id = JSON.parse(readFileSync(FILE_ID, 'utf8')) as IdSeed
  const hapus = async (tabel: string, daftar: number[]) =>
    daftar.length ? (await exec(`DELETE FROM ${tabel} WHERE id IN (${daftar.map(() => '?').join(',')})`, daftar)).affectedRows : 0
  // Kuitansi dulu, lalu invoice (item invoice ikut terhapus lewat ON DELETE CASCADE)
  const k = await hapus('kuitansi', id.kuitansi)
  const i = await hapus('invoice', id.invoice)
  const v = await hapus('tukar_voucher', id.voucher)
  rmSync(FILE_ID)
  console.log(`Data contoh lama dihapus: ${i} invoice, ${k} kuitansi, ${v} tukar voucher.`)
}

try {
  await main()
} catch (e) {
  console.error('Seeder gagal:', (e as Error).message)
  process.exitCode = 1
} finally {
  await pool.end()
}
