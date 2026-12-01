import { cn } from '@/lib/cn'

/**
 * Marca de +Viajes: una ruta (origen → destino) en un cuadro cobalto y el nombre "+Viajes".
 * El "+" va dentro del nombre, como letra, para que no se lea como un botón de "agregar".
 * `claro` = sobre fondo oscuro (texto blanco, "+" amarillo).
 */
export function Logo({ className, claro = true, soloIcono }: { className?: string; claro?: boolean; soloIcono?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <MarcaRuta />
      {!soloIcono && (
        <span className={cn('font-titulo text-xl font-bold tracking-tight', claro ? 'text-white' : 'text-texto')}>
          <span className={claro ? 'text-logo-mas' : 'text-primario'}>+</span>Viajes
        </span>
      )}
    </span>
  )
}

/** Ícono de la marca: punto de partida, camino curvo y destino amarillo. */
export function MarcaRuta({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn('grid size-9 shrink-0 place-items-center rounded-[11px] bg-logo', className)}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
        <path d="M6.5 16.5c0-4 3-5 5.5-5s5.5-1 5.5-5" stroke="#fff" strokeOpacity=".9" strokeWidth="2" strokeLinecap="round" />
        <circle cx="6.5" cy="17.5" r="2.6" fill="#fff" />
        <circle cx="17.5" cy="6.5" r="2.6" fill="#ffd34d" />
      </svg>
    </span>
  )
}
