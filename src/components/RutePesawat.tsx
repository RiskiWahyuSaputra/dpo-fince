import { useEffect, useState } from 'react'

const JALUR = 'M28 64 Q150 -8 272 64'
// Pesawat menghadap ke kanan (sumbu x), diputar mengikuti arah jalur
const PESAWAT = 'M11 0 L3 -1.6 L-2 -9 L-5 -9 L-2.5 -1.7 L-8 -1.5 L-10.5 -4.5 L-12.5 -4.5 L-11 0 L-12.5 4.5 L-10.5 4.5 L-8 1.5 L-2.5 1.7 L-5 9 L-2 9 L3 1.6 Z'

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

/** Rute melengkung dari asal ke tujuan dengan pesawat yang terbang bolak-balik di atasnya */
export default function RutePesawat({ asal, tujuan, mulai = 0 }: { asal: string; tujuan: string; mulai?: number }) {
  const diam = useGerakDikurangi()
  return (
    <div className="rute">
      <svg viewBox="0 0 300 80" aria-hidden="true" focusable="false">
        <path className="rute-jalur" d={JALUR} />
        <circle className="rute-asal" cx="28" cy="64" r="5" />
        <circle className="rute-denyut" cx="272" cy="64" r="5" />
        <circle className="rute-tujuan" cx="272" cy="64" r="5" />
        {diam ? (
          // Tanpa animasi: pesawat diam di puncak rute
          <path className="rute-pesawat" d={PESAWAT} transform="translate(150 28) rotate(0)" />
        ) : (
          <g>
            <path className="rute-pesawat" d={PESAWAT} />
            <animateMotion dur="4.5s" begin={`${-mulai}s`} repeatCount="indefinite" rotate="auto" path={JALUR}
              calcMode="spline" keyTimes="0;1" keySplines="0.45 0 0.55 1" />
            <animate attributeName="opacity" dur="4.5s" begin={`${-mulai}s`} repeatCount="indefinite"
              values="0;1;1;0" keyTimes="0;0.12;0.88;1" />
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
