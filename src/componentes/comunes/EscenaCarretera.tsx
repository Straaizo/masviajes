import { useEffect, useRef } from 'react'
import { cn } from '@/lib/cn'

// Escena del ingreso: carretera en perspectiva a la hora azul. Solo SVG y requestAnimationFrame (sin librerías).
const ANCHO = 800
const ALTO = 640
const HORIZONTE = 392
const CENTRO = 400
const GUIONES = 9
const POSTES = 6
const KM_RUTA = 24
const MIN_RUTA = 35
/** Duración de una vuelta completa de la tarjeta "en vivo" (ms) */
const VUELTA_MS = 40_000

const yEn = (p: number) => HORIZONTE + (ALTO - HORIZONTE) * p * p
const semiAncho = (y: number) => 30 + ((y - HORIZONTE) / (ALTO - HORIZONTE)) * 380

/** Siluetas de la ciudad (determinista para que no cambie entre renders). */
function edificios(): string {
  let semilla = 11
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647
  let x = 0
  let d = ''
  while (x < ANCHO) {
    const w = 18 + azar() * 34
    const h = 14 + azar() * 46
    if (Math.abs(x - CENTRO) > 70) d += `M${x.toFixed(0)} ${HORIZONTE}V${(HORIZONTE - h).toFixed(0)}h${w.toFixed(0)}V${HORIZONTE}Z`
    x += w + 3
  }
  return `${d}M560 ${HORIZONTE}V300h16V${HORIZONTE}ZM560 300l8-16 8 16Z`
}
const CIUDAD = edificios()

export function EscenaCarretera({ className }: { className?: string }) {
  const svg = useRef<SVGSVGElement>(null)
  const km = useRef<HTMLSpanElement>(null)
  const minutos = useRef<HTMLSpanElement>(null)
  const barra = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const raiz = svg.current
    if (!raiz) return
    const guiones = [...raiz.querySelectorAll<SVGPolygonElement>('[data-guion]')]
    const postes = [...raiz.querySelectorAll<SVGGElement>('[data-poste]')]
    const van = raiz.querySelector<SVGGElement>('[data-van]')
    const luces = [...raiz.querySelectorAll<SVGCircleElement>('[data-luz]')]
    const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

    let t = 0.3
    let avance = 0.42
    let ultimo = 0
    let cuadro = 0

    function pintar(ahora: number) {
      guiones.forEach((g, i) => {
        const p = (t + i / GUIONES) % 1
        const q = Math.min(1, p + 0.035)
        const w1 = 1 + 7 * p
        const w2 = 1 + 7 * q
        g.setAttribute('points', `${CENTRO - w1},${yEn(p)} ${CENTRO + w1},${yEn(p)} ${CENTRO + w2},${yEn(q)} ${CENTRO - w2},${yEn(q)}`)
      })
      postes.forEach((g, i) => {
        const lado = i % 2 ? 1 : -1
        const p = (t * 0.9 + Math.floor(i / 2) / POSTES) % 1
        const y = yEn(p)
        const x = CENTRO + lado * (semiAncho(y) + 14 + 60 * p)
        const alto = 8 + 150 * p * p
        const lx = x - lado * (6 + 26 * p)
        const [linea, foco, halo] = g.children as unknown as [SVGLineElement, SVGCircleElement, SVGCircleElement]
        linea.setAttribute('x1', String(x))
        linea.setAttribute('x2', String(x))
        linea.setAttribute('y1', String(y))
        linea.setAttribute('y2', String(y - alto))
        linea.setAttribute('stroke-width', String(1 + 4 * p))
        foco.setAttribute('cx', String(lx))
        foco.setAttribute('cy', String(y - alto))
        foco.setAttribute('r', String(1 + 4 * p))
        halo.setAttribute('cx', String(lx))
        halo.setAttribute('cy', String(y - alto))
        halo.setAttribute('r', String(2 + 9 * p))
        g.style.opacity = String(Math.min(1, p * 4))
      })
      van?.setAttribute('transform', `translate(400 ${(452 + Math.sin(ahora / 180) * 1.2).toFixed(2)}) scale(.72) translate(-400 -540)`)
      luces.forEach((c) => c.setAttribute('opacity', (0.7 + Math.sin(ahora / 400) * 0.3).toFixed(2)))
      if (km.current) km.current.textContent = `${(avance * KM_RUTA).toFixed(1).replace('.', ',')} de ${KM_RUTA},0 km`
      if (minutos.current) minutos.current.textContent = `${Math.max(1, Math.round(MIN_RUTA * (1 - avance)))} min`
      if (barra.current) barra.current.style.width = `${(avance * 100).toFixed(1)}%`
    }

    function bucle(ahora: number) {
      const dt = Math.min(50, ahora - (ultimo || ahora))
      ultimo = ahora
      t += dt / 2600
      avance = (avance + dt / VUELTA_MS) % 1
      pintar(ahora)
      cuadro = requestAnimationFrame(bucle)
    }

    pintar(0)
    if (!quieto && typeof requestAnimationFrame === 'function') cuadro = requestAnimationFrame(bucle)
    return () => cancelAnimationFrame(cuadro)
  }, [])

  return (
    <div className={cn('absolute inset-0', className)}>
      <svg ref={svg} viewBox={`0 0 ${ANCHO} ${ALTO}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="absolute inset-0 size-full">
        <defs>
          <linearGradient id="ec-cielo" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0c0e2a" />
            <stop offset=".42" stopColor="#212c84" />
            <stop offset=".66" stopColor="#4b5fd6" />
            <stop offset=".8" stopColor="#a9b3f3" />
          </linearGradient>
          <radialGradient id="ec-sol">
            <stop offset="0" stopColor="#fff1c4" />
            <stop offset=".45" stopColor="#ffd34d" stopOpacity=".55" />
            <stop offset="1" stopColor="#ffd34d" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ec-asfalto" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2b2f55" />
            <stop offset="1" stopColor="#111331" />
          </linearGradient>
          <radialGradient id="ec-cola">
            <stop offset="0" stopColor="#ff4d3a" />
            <stop offset="1" stopColor="#ff4d3a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width={ANCHO} height={ALTO} fill="url(#ec-cielo)" />
        <circle cx="400" cy="372" r="150" fill="url(#ec-sol)" />
        <circle cx="400" cy="384" r="40" fill="#ffe7a3" />
        <path d="M0 372 90 300l70 36 90-74 80 60 80-72 90 68 80-46 90 58 70-40 60 30v60H0Z" fill="#3445b8" opacity=".8" />
        <path d="m250 262 22 18-10 4-12-10-12 10Zm160-12 22 18-12 2-10-8-12 10Z" fill="#dbe0ff" opacity=".8" />
        <path d="m0 380 120-40 100 26 110-36 130 32 100-26 130 32 110-20v44H0Z" fill="#1f2766" />
        <path d={CIUDAD} fill="#151a4a" />
        <rect y={HORIZONTE - 4} width={ANCHO} height={ALTO - HORIZONTE + 4} fill="#10132f" />
        <polygon
          points={`${CENTRO - 30},${HORIZONTE} ${CENTRO + 30},${HORIZONTE} ${CENTRO + 410},${ALTO} ${CENTRO - 410},${ALTO}`}
          fill="url(#ec-asfalto)"
        />
        <g stroke="#a5b1f5" strokeWidth="3" opacity=".5">
          <line x1={CENTRO - 26} y1={HORIZONTE} x2={CENTRO - 370} y2={ALTO} />
          <line x1={CENTRO + 26} y1={HORIZONTE} x2={CENTRO + 370} y2={ALTO} />
        </g>
        <g fill="#e6e9fb">
          {Array.from({ length: GUIONES }, (_, i) => (
            <polygon key={i} data-guion="" />
          ))}
        </g>
        <g>
          {Array.from({ length: POSTES * 2 }, (_, i) => (
            <g key={i} data-poste="">
              <line stroke="#0a0c22" />
              <circle fill="#ffe7a3" />
              <circle fill="#ffe7a3" opacity=".18" />
            </g>
          ))}
        </g>
        <g data-van="" transform="translate(400 452) scale(.72) translate(-400 -540)">
          <ellipse cx="400" cy="606" rx="96" ry="10" fill="#000" opacity=".45" />
          <rect x="316" y="470" width="168" height="134" rx="18" fill="#22232a" />
          <rect x="330" y="482" width="140" height="56" rx="10" fill="#0f1016" />
          <path d="M336 486h40l-20 46h-24z" fill="#3a3c4a" opacity=".6" />
          <rect x="324" y="548" width="152" height="6" rx="3" fill="#18191f" />
          <rect x="370" y="566" width="60" height="18" rx="3" fill="#ffd34d" />
          <circle data-luz="" cx="334" cy="560" r="26" fill="url(#ec-cola)" />
          <circle data-luz="" cx="466" cy="560" r="26" fill="url(#ec-cola)" />
          <rect x="324" y="552" width="22" height="16" rx="5" fill="#ff5a47" />
          <rect x="454" y="552" width="22" height="16" rx="5" fill="#ff5a47" />
        </g>
      </svg>

      {/* Viaje "en vivo" de ejemplo: refuerza la idea del producto sin datos reales */}
      <div
        aria-hidden="true"
        className="absolute inset-x-4 bottom-4 hidden grid-cols-[auto_1fr_auto] sm:grid items-center gap-x-3 gap-y-2.5 rounded-[18px] border border-white/20 bg-white/12 px-4 py-3 text-white backdrop-blur-md sm:inset-x-6 sm:bottom-6 sm:px-5 sm:py-4"
      >
        <span className="size-2.5 rounded-full bg-[#4ade80] shadow-[0_0_0_4px_rgb(74_222_128/0.25)]" />
        <span className="min-w-0">
          <span className="block truncate font-semibold">Aeropuerto SCL → Las Condes</span>
          <span className="block text-[13px] text-white/75">
            <span ref={km} className="cifras">10,1 de 24,0 km</span> · 3 pasajeros
          </span>
        </span>
        <span className="text-right">
          <span ref={minutos} className="cifras block font-semibold">
            20 min
          </span>
          <span className="block text-[13px] text-white/75">en ruta</span>
        </span>
        <span className="col-span-3 h-1.5 overflow-hidden rounded-full bg-white/20">
          <span ref={barra} className="block h-full w-[42%] rounded-full bg-gradient-to-r from-[#a5b1f5] to-logo-mas" />
        </span>
      </div>
    </div>
  )
}
