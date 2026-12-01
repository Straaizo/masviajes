import { Aviso, ControlSegmentado, EstadoVacio } from '@/componentes/ui'
import type { ViajeDetallado } from '@/datos/consultas'
import { formatearCLP } from '@/lib/formato'
import { HandCoins } from 'lucide-react'
import { CuadrePago } from './CuadrePago'
import { SelectorViajesPago } from './SelectorViajesPago'

export type ModoAsignacion = 'automatico' | 'manual'

export interface ViajesQueCubreProps {
  pendientes: readonly ViajeDetallado[] | undefined
  modo: ModoAsignacion
  alCambiarModo: (m: ModoAsignacion) => void
  /** La asignación automática solo existe con empresa */
  permiteAutomatico: boolean
  seleccion: ReadonlySet<string>
  alCambiar: (s: Set<string>) => void
  monto: number | null
  parcial: { id: string; faltante: number } | null
  error?: string
}

/** Columna "Viajes que cubre" del registro de pagos del admin (C5). */
export function ViajesQueCubre({
  pendientes,
  modo,
  alCambiarModo,
  permiteAutomatico,
  seleccion,
  alCambiar,
  monto,
  parcial,
  error,
}: ViajesQueCubreProps) {
  const suma = (pendientes ?? []).filter((v) => seleccion.has(v.id)).reduce((s, v) => s + (v.pago_movil ?? 0), 0)
  // Más recientes primero al elegir; la asignación automática sigue tomando los más antiguos
  const ordenados = [...(pendientes ?? [])].reverse()
  return (
    <section aria-labelledby="titulo-viajes-cubre" className="flex min-w-0 flex-col gap-4 rounded-tarjeta bg-superficie shadow-tarjeta p-4 sm:p-5">
      <h2 id="titulo-viajes-cubre" className="text-lg font-bold">
        Viajes que cubre
      </h2>
      {permiteAutomatico && (
        <ControlSegmentado
          etiqueta="Forma de asignar"
          valor={modo}
          alCambiar={alCambiarModo}
          opciones={[
            { valor: 'automatico', etiqueta: 'Repartir automáticamente' },
            { valor: 'manual', etiqueta: 'Elegir viajes' },
          ]}
        />
      )}
      {permiteAutomatico && modo === 'automatico' && (
        <Aviso tono="info">
          {monto
            ? `Asignamos los viajes pendientes más antiguos hasta cubrir ${formatearCLP(monto)}. Revisa antes de guardar.`
            : 'Ingresa el monto y asignaremos los viajes pendientes más antiguos que cubre.'}
        </Aviso>
      )}
      {pendientes === undefined ? (
        <div className="h-48 rounded-input bg-segmento motion-safe:animate-pulse" />
      ) : pendientes.length === 0 ? (
        <EstadoVacio compacta icono={HandCoins} concepto="exito" titulo="Sin viajes pendientes" descripcion="Esta empresa no tiene viajes por cobrar." />
      ) : (
        <SelectorViajesPago
          viajes={ordenados}
          seleccion={seleccion}
          alCambiar={alCambiar}
          parcial={modo === 'automatico' ? parcial : null}
          className="max-h-[420px] overflow-y-auto"
        />
      )}
      {error && <p className="text-sm font-medium text-peligro">{error}</p>}
      {/* En móvil el cuadre va en la barra de acciones (siempre visible) */}
      <CuadrePago montoPago={monto} montoViajes={suma} etiquetaViajes="Viajes cubiertos" className="max-lg:hidden" />
    </section>
  )
}
