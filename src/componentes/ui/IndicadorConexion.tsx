import { CloudCheck, CloudOff, RefreshCw, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { usePendientesSincronizar } from '@/datos/consultas'
import { reintentarSincronizacion, useSincronizacion } from '@/datos/sincronizacion'
import { useConexion } from '@/hooks/useConexion'
import { cn } from '@/lib/cn'

export interface IndicadorConexionProps {
  /** Por defecto lo lee de useConexion() */
  enLinea?: boolean
  /** Registros sin sincronizar. Por defecto usePendientesSincronizar() */
  pendientes?: number
  /** Por defecto el estado de datos/sincronizacion */
  sincronizando?: boolean
  /** Muestra "No pudimos sincronizar · Reintentar" */
  errorSincronizacion?: boolean
  alReintentar?: () => void
  /** 'flotante' = pastilla fija abajo (móvil); 'enLinea' = dentro de una barra superior (escritorio) */
  posicion?: 'flotante' | 'enLinea'
  /** Solo flotante: qué hay en el borde inferior para quedar justo encima */
  sobre?: 'nav' | 'barra' | 'borde'
  className?: string
}

type Estado = 'sincronizando' | 'sin-conexion' | 'error' | 'sincronizado'

const estilos: Record<Estado, { clases: string; Icono: LucideIcon; anuncio: string }> = {
  sincronizando: { clases: 'bg-primario-suave text-primario', Icono: RefreshCw, anuncio: 'Sincronizando registros' },
  'sin-conexion': {
    clases: 'bg-alerta-suave text-alerta',
    Icono: CloudOff,
    anuncio: 'Sin conexión. Tus registros se guardan en el teléfono',
  },
  error: { clases: 'bg-peligro-suave text-peligro', Icono: CloudOff, anuncio: 'No pudimos sincronizar' },
  sincronizado: { clases: 'bg-exito-suave text-exito', Icono: CloudCheck, anuncio: 'Todo sincronizado' },
}

const posicionSobre = {
  nav: 'bottom-[calc(var(--spacing-nav)+env(safe-area-inset-bottom)+8px)]',
  barra: 'bottom-[calc(var(--spacing-barra)+env(safe-area-inset-bottom)+8px)]',
  borde: 'bottom-[calc(env(safe-area-inset-bottom)+16px)]',
} as const

function registros(n: number) {
  return `${n} ${n === 1 ? 'registro' : 'registros'}`
}

/** Estado de conexión y sincronización. No se muestra en línea sin pendientes. */
export function IndicadorConexion({
  enLinea: enLineaProp,
  pendientes: pendientesProp,
  sincronizando: sincronizandoProp,
  errorSincronizacion: errorProp,
  alReintentar: alReintentarProp,
  posicion = 'flotante',
  sobre = 'nav',
  className,
}: IndicadorConexionProps) {
  const enLineaNavegador = useConexion()
  const pendientesDb = usePendientesSincronizar()
  const enLinea = enLineaProp ?? enLineaNavegador
  const pendientes = pendientesProp ?? pendientesDb
  const estadoSync = useSincronizacion()
  const sincronizando = sincronizandoProp ?? estadoSync.sincronizando
  const errorSincronizacion = errorProp ?? estadoSync.error
  const alReintentar = alReintentarProp ?? (() => void reintentarSincronizacion())

  // "Todo sincronizado" durante 3 s cuando los pendientes llegan a 0 estando en línea
  const [pendientesPrevios, setPendientesPrevios] = useState(pendientes)
  const [recienSincronizado, setRecienSincronizado] = useState(false)
  if (pendientes !== pendientesPrevios) {
    setPendientesPrevios(pendientes)
    if (pendientesPrevios > 0 && pendientes === 0 && enLinea) setRecienSincronizado(true)
  }
  useEffect(() => {
    if (!recienSincronizado) return
    const id = window.setTimeout(() => setRecienSincronizado(false), 3000)
    return () => window.clearTimeout(id)
  }, [recienSincronizado])

  const estado: Estado | null = !enLinea
    ? 'sin-conexion'
    : errorSincronizacion
      ? 'error'
      : sincronizando
        ? 'sincronizando'
        : recienSincronizado
          ? 'sincronizado'
          : null

  let texto = ''
  if (estado === 'sin-conexion')
    texto =
      pendientes > 0
        ? `Sin conexión · ${registros(pendientes)} ${pendientes === 1 ? 'pendiente' : 'pendientes'}`
        : 'Sin conexión · tus registros se guardan en el teléfono'
  else if (estado === 'sincronizando') texto = `Sincronizando ${registros(pendientes)}…`
  else if (estado === 'error') texto = 'No pudimos sincronizar'
  else if (estado === 'sincronizado') texto = 'Todo sincronizado'

  const flotante = posicion === 'flotante'
  const estilo = estado ? estilos[estado] : null

  return (
    <div
      className={cn(
        flotante && 'pointer-events-none fixed inset-x-0 z-30 flex justify-center px-4',
        flotante && posicionSobre[sobre],
        className,
      )}
    >
      {/* Solo se anuncia el cambio de estado, no cada cambio del número */}
      <span role="status" aria-live="polite" className="sr-only">
        {estilo?.anuncio ?? ''}
      </span>
      {estilo && (
        <div
          className={cn(
            'pointer-events-auto inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-full px-3 text-xs font-semibold',
            flotante && 'shadow-sm',
            estilo.clases,
          )}
        >
          <estilo.Icono
            aria-hidden="true"
            size={16}
            strokeWidth={2}
            className={cn('shrink-0', estado === 'sincronizando' && 'motion-safe:animate-spin')}
          />
          <span className="truncate">{texto}</span>
          {estado === 'error' && alReintentar && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={alReintentar}
                className="-my-2 inline-flex min-h-tactil items-center px-1 font-semibold underline underline-offset-2"
              >
                Reintentar
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
