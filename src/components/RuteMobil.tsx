import { useEffect, useState } from 'react'

const JALUR = 'M44 58 L256 58'
// Mobil menghadap ke kanan; titik (0,0) = dasar roda
const BODI = 'M-17 -4 L-17 -9 Q-17 -11.5 -14.5 -11.5 L-8 -12 L-4 -17.5 Q-3 -19 -1 -19 L7.5 -19 Q9.5 -19 10.5 -17 L13.5 -12 L16.5 -11 Q18.5 -10.4 18.5 -8 L18.5 -4 Z'
const KACA_DEPAN = 'M5 -12 L5 -16.8 L8 -16.8 L10.8 -12 Z'
const KACA_BELAKANG = 'M-5.5 -12 L-2.2 -16.8 L3 -16.8 L3 -12 Z'

function useGerakDikurangi() {
  const [kurangi, setKurangi] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)')
    const ubah = () => setKurangi(m.matches)
    m.addEventListener('change', ubah)
    return () => m.removeEventListener('change', ubah)
  }, [])
  return kurangi
}

function Roda({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} -3.6)`}>
      <g className="rute-roda">
        <circle r="3.6" className="rute-ban" />
        <circle r="1.5" className="rute-velg" />
        <rect x="-0.5" y="-3.2" width="1" height="2" className="rute-velg" />
      </g>
    </g>
  )
}

function Mobil() {
  return (
    <g className="rute-mobil" transform="scale(1.35)">
      <g className="rute-goyang">
        <path className="rute-bodi" d={BODI} />
        <path className="rute-kaca" d={KACA_DEPAN} />
        <path className="rute-kaca" d={KACA_BELAKANG} />
        <rect className="rute-lampu" x="16.5" y="-9" width="2" height="1.8" rx="0.6" />
      </g>
      <Roda x={-9} />
      <Roda x={11} />
    </g>
  )
}

/** Jalan dari asal ke tujuan dengan mobil yang melaju di atasnya */
export default function RuteMobil({ asal, tujuan, mulai = 0 }: { asal: string; tujuan: string; mulai?: number }) {
  const diam = useGerakDikurangi()
  return (
    <div className="rute">
      <svg viewBox="0 22 300 46" aria-hidden="true" focusable="false">
        <line className="rute-jalan" x1="28" y1="60" x2="272" y2="60" />
        <line className="rute-marka" x1="34" y1="60" x2="266" y2="60" />
        <circle className="rute-asal" cx="28" cy="60" r="5" />
        <circle className="rute-denyut" cx="272" cy="60" r="5" />
        <circle className="rute-tujuan" cx="272" cy="60" r="5" />
        {diam ? (
          // Tanpa animasi: mobil diam di tengah jalan
          <g transform="translate(150 58)"><Mobil /></g>
        ) : (
          <g>
            <Mobil />
            <animateMotion dur="5s" begin={`${-mulai}s`} repeatCount="indefinite" path={JALUR}
              calcMode="spline" keyTimes="0;1" keySplines="0.45 0 0.55 1" />
            <animate attributeName="opacity" dur="5s" begin={`${-mulai}s`} repeatCount="indefinite"
              values="0;1;1;0" keyTimes="0;0.1;0.9;1" />
          </g>
        )}
      </svg>
      <div className="rute-kota">
        <span>{asal || 'Berangkat'}</span>
        <span>{tujuan}</span>
      </div>
    </div>
  )
}
