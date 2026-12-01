import type { LucideIcon } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { cn } from '@/lib/cn'
import { enlacesConductor } from './navegacion'

export interface EnlaceNav {
  a: string
  etiqueta: string
  Icono: LucideIcon
  /** Activo solo en la ruta exacta (sin subrutas) */
  exacto?: boolean
  /** Prefijos de ruta adicionales donde también queda activo ("Más" en /app/pagos y /app/perfil) */
  activoEn?: readonly string[]
  /** Acción principal persistente: círculo de 56 px bg-primario con la etiqueta debajo */
  destacado?: boolean
  /** Badge numérico ámbar sobre el icono (máx. "9+"); 0 o undefined no se muestra */
  contador?: number
  /** Complemento del aria-label con contador: "viajes con pago pendiente" → "Más, 4 viajes con pago pendiente" */
  descripcionContador?: string
}

export interface NavInferiorProps {
  /** Destinos (2 a 5). Default: enlaces del conductor */
  enlaces?: readonly EnlaceNav[]
  /** aria-label del nav (default "Navegación principal") */
  etiqueta?: string
}

const sinBarraFinal = (ruta: string) => (ruta.length > 1 ? ruta.replace(/\/+$/, '') : ruta)
const coincide = (ruta: string, prefijo: string) => ruta === prefijo || ruta.startsWith(`${prefijo}/`)

export function NavInferior({ enlaces = enlacesConductor, etiqueta = 'Navegación principal' }: NavInferiorProps) {
  const pathname = sinBarraFinal(useLocation().pathname)
  return (
    <nav
      aria-label={etiqueta}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-borde bg-superficie lg:hidden pb-[env(safe-area-inset-bottom)]"
    >
      <ul
        className="mx-auto grid h-nav max-w-[640px]"
        style={{ gridTemplateColumns: `repeat(${enlaces.length}, minmax(0, 1fr))` }}
      >
        {enlaces.map((enlace) => {
          const { a, etiqueta: texto, Icono, exacto, activoEn, destacado, contador, descripcionContador } = enlace
          const activo =
            (exacto ? pathname === a : coincide(pathname, a)) || (activoEn?.some((p) => coincide(pathname, p)) ?? false)
          const conContador = contador !== undefined && contador > 0
          const textoContador = conContador ? (contador > 9 ? '9+' : String(contador)) : ''
          return (
            <li key={a}>
              <Link
                to={a}
                aria-label={conContador ? `${texto}, ${contador} ${descripcionContador ?? ''}`.trim() : undefined}
                aria-current={activo ? 'page' : undefined}
                className={cn(
                  'flex h-full flex-col items-center justify-center text-[13px] font-semibold',
                  destacado ? 'gap-0.5 text-primario' : 'gap-1',
                  !destacado && (activo ? 'text-primario' : 'text-texto-2 hover:text-texto'),
                )}
              >
                <span className="relative">
                  {destacado ? (
                    <span className="grid size-14 place-items-center rounded-full bg-primario text-white">
                      <Icono aria-hidden="true" size={24} strokeWidth={2} />
                    </span>
                  ) : (
                    <Icono aria-hidden="true" size={24} strokeWidth={2} />
                  )}
                  {conContador && (
                    <span
                      aria-hidden="true"
                      className="cifras absolute -top-1.5 -right-2.5 grid h-5 min-w-5 place-items-center rounded-full bg-logo-mas px-1 text-[11px] font-bold text-tinta"
                    >
                      {textoContador}
                    </span>
                  )}
                </span>
                <span className={cn(destacado && 'leading-4')}>{texto}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
