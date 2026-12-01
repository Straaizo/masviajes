import { Children, useSyncExternalStore, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface BarraAccionFijaProps {
  /** 1 o 2 botones. Con 2: secundario primero (izquierda), principal después (derecha) */
  children: ReactNode
  /** Línea opcional sobre los botones (p. ej. "Total $41.256") */
  resumen?: ReactNode
  /** Mantenerla fija también desde lg (default false: en escritorio es el pie del formulario) */
  fijaEnEscritorio?: boolean
  className?: string
}

function suscribirTeclado(aviso: () => void) {
  const vv = window.visualViewport
  if (!vv) return () => {}
  vv.addEventListener('resize', aviso)
  return () => vv.removeEventListener('resize', aviso)
}

/** true cuando el teclado en pantalla ocupa más del 30 % del alto. */
function tecladoAbierto() {
  const vv = window.visualViewport
  return !!vv && vv.height < window.innerHeight * 0.7
}

/**
 * Barra de acciones al borde inferior en móvil. El layout del conductor ya reserva su alto en las
 * pantallas de flujo (handle `flujo: true`); en otras pantallas agrega `pb-[calc(var(--spacing-barra)+24px)]`.
 * Se oculta mientras el teclado está abierto.
 */
export function BarraAccionFija({ children, resumen, fijaEnEscritorio = false, className }: BarraAccionFijaProps) {
  const oculta = useSyncExternalStore(suscribirTeclado, tecladoAbierto, () => false)
  // toArray descarta false/null de los hijos condicionales ({cond && <Boton>})
  const dos = Children.toArray(children).length > 1

  return (
    <div
      className={cn(
        'fixed inset-x-0 bottom-0 z-30 border-t border-borde bg-superficie px-5 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]',
        'shadow-[0_-4px_12px_rgb(15_23_42/0.06)]',
        !fijaEnEscritorio && 'lg:static lg:z-auto lg:border-t-0 lg:bg-transparent lg:px-0 lg:pb-0 lg:pt-6 lg:shadow-none',
        oculta && 'max-lg:hidden',
        className,
      )}
    >
      {resumen && <div className={cn('mb-3 text-sm', !fijaEnEscritorio && 'lg:text-right')}>{resumen}</div>}
      <div
        className={cn(
          'grid gap-3',
          dos ? 'grid-cols-[1fr_2fr]' : 'grid-cols-1',
          !fijaEnEscritorio && 'lg:flex lg:justify-end lg:[&>*]:min-w-[240px]',
        )}
      >
        {children}
      </div>
    </div>
  )
}
