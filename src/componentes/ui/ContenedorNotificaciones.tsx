import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/cn'
import { useNotificacionesUi } from '@/stores/notificaciones'

export interface ContenedorNotificacionesProps {
  /** Qué hay en el borde inferior en móvil, para quedar encima: NavInferior, BarraAccionFija o nada */
  sobre?: 'nav' | 'barra' | 'borde'
  className?: string
}

// --alto-indicador: lo define el layout cuando el IndicadorConexion flotante está visible (móvil)
const posicionSobre = {
  nav: 'bottom-[calc(var(--spacing-nav)+env(safe-area-inset-bottom)+16px+var(--alto-indicador,0px))]',
  barra: 'bottom-[calc(var(--spacing-barra)+env(safe-area-inset-bottom)+16px+var(--alto-indicador,0px))]',
  borde: 'bottom-[calc(env(safe-area-inset-bottom)+16px+var(--alto-indicador,0px))]',
} as const

/**
 * Muestra el toast de `notificar()`. Se monta una vez por layout. La región aria-live existe siempre
 * para que los lectores de pantalla anuncien cada notificación.
 */
export function ContenedorNotificaciones({ sobre = 'nav', className }: ContenedorNotificacionesProps) {
  const actual = useNotificacionesUi((s) => s.actual)
  const cerrar = useNotificacionesUi((s) => s.cerrar)
  // Id del toast en pausa: al cerrarse se desmonta sin mouseleave/blur, así la pausa no pasa al siguiente
  const [pausaId, setPausaId] = useState<number | null>(null)

  // Con acción ("Deshacer") no se cierra mientras tenga foco o el puntero encima
  const pausada = !!actual?.accion && pausaId === actual.id

  useEffect(() => {
    if (!actual || pausada) return
    const id = window.setTimeout(() => cerrar(actual.id), actual.duracion)
    return () => window.clearTimeout(id)
  }, [actual, pausada, cerrar])

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4',
        posicionSobre[sobre],
        'lg:inset-x-auto lg:right-6 lg:bottom-6 lg:justify-end lg:px-0',
        className,
      )}
    >
      {actual && (
        <div
          key={actual.id}
          onMouseEnter={() => setPausaId(actual.id)}
          onMouseLeave={() => setPausaId(null)}
          onFocus={() => setPausaId(actual.id)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setPausaId(null)
          }}
          className="sobre-oscuro pointer-events-auto flex w-full max-w-[480px] items-center gap-2 rounded-tarjeta bg-tinta py-1 pr-1 pl-4 text-sm text-white shadow-lg lg:w-auto lg:min-w-[320px]"
        >
          <p className="min-w-0 flex-1 py-2">{actual.texto}</p>
          {actual.accion && (
            <button
              type="button"
              onClick={() => {
                actual.accion?.alPresionar()
                cerrar(actual.id)
              }}
              className="inline-flex min-h-tactil shrink-0 items-center rounded-input px-3 font-semibold text-logo-mas hover:bg-tinta-2"
            >
              {actual.accion.texto}
            </button>
          )}
          <button
            type="button"
            aria-label="Cerrar notificación"
            onClick={() => cerrar(actual.id)}
            className="grid size-tactil shrink-0 place-items-center rounded-input text-sobre-oscuro hover:bg-tinta-2 hover:text-white"
          >
            <X aria-hidden="true" size={18} strokeWidth={2} />
          </button>
        </div>
      )}
    </div>
  )
}
