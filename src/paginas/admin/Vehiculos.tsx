import { Car, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ModalVehiculo } from '@/componentes/admin/ModalVehiculo'
import { Boton, ChipPatente, EncabezadoPagina, EstadoVacio, Insignia, notificar, TablaResponsive, type ColumnaTabla } from '@/componentes/ui'
import { useConductores, useVehiculos, useViajes } from '@/datos/consultas'
import { crearVehiculo, editarVehiculo } from '@/datos/repositorio'
import { periodoActual } from '@/lib/periodo'
import type { Vehiculo } from '@/tipos/modelo'

interface Fila extends Vehiculo {
  conductor?: string
  viajesMes: number
}

/** Vehículos (spec UX C9): tabla con alta, edición y desactivación. */
export function Vehiculos() {
  const vehiculos = useVehiculos()
  const conductores = useConductores(false)
  const viajes = useViajes({ periodo: periodoActual(), estado: 'completado' })
  const [editando, setEditando] = useState<Vehiculo | 'nuevo' | null>(null)

  const filas = useMemo<Fila[] | undefined>(() => {
    if (!vehiculos) return undefined
    const conteo = new Map<string, number>()
    for (const v of viajes ?? []) conteo.set(v.vehiculo_id, (conteo.get(v.vehiculo_id) ?? 0) + 1)
    return vehiculos.map((v) => ({
      ...v,
      conductor: conductores?.find((c) => c.id === v.conductor_habitual_id)?.nombre,
      viajesMes: conteo.get(v.id) ?? 0,
    }))
  }, [vehiculos, conductores, viajes])

  const columnas: ColumnaTabla<Fila>[] = [
    { clave: 'patente', titulo: 'Patente', prioridad: 1, celda: (v) => <ChipPatente patente={v.patente} /> },
    { clave: 'modelo', titulo: 'Marca y modelo', prioridad: 1, celda: (v) => `${v.marca} ${v.modelo}` },
    {
      clave: 'viajes',
      titulo: 'Viajes del mes',
      prioridad: 1,
      alineacion: 'derecha',
      celda: (v) => (
        <span className="cifras">
          {v.viajesMes}
          <span className="font-sans text-sm text-texto-2 md:sr-only"> {v.viajesMes === 1 ? 'viaje este mes' : 'viajes este mes'}</span>
        </span>
      ),
    },
    { clave: 'anio', titulo: 'Año', prioridad: 2, celda: (v) => <span className="tabular-nums">{v.anio ?? '—'}</span> },
    {
      clave: 'conductor',
      titulo: 'Conductor habitual',
      prioridad: 1,
      celda: (v) => (v.conductor ? v.conductor : <span className="text-sm text-texto-2">Sin conductor habitual</span>),
    },
    {
      clave: 'estado',
      titulo: 'Estado',
      prioridad: 1,
      celda: (v) => <Insignia tono={v.estado === 'activo' ? 'exito' : 'alerta'}>{v.estado === 'activo' ? 'Activo' : 'Inactivo'}</Insignia>,
    },
  ]

  const vehiculoEditado = editando !== 'nuevo' && editando !== null ? editando : undefined

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina
        titulo="Vehículos"
        subtitulo={filas ? `${filas.filter((v) => v.estado === 'activo').length} activos de ${filas.length}` : undefined}
        acciones={
          <Boton tamano="normal" icono={<Plus aria-hidden="true" size={18} strokeWidth={2} />} onClick={() => setEditando('nuevo')} className="max-md:w-full">
            Nuevo vehículo
          </Boton>
        }
      />
      <TablaResponsive
        columnas={columnas}
        filas={filas ?? []}
        claveFila={(v) => v.id}
        alPresionarFila={(v) => setEditando(v)}
        cargando={filas === undefined}
        tituloAccesible="Vehículos de la flota"
        vacio={
          <EstadoVacio
            icono={Car}
            titulo="Aún no hay vehículos"
            accion={
              <Boton icono={<Plus aria-hidden="true" size={20} strokeWidth={2} />} onClick={() => setEditando('nuevo')}>
                Nuevo vehículo
              </Boton>
            }
          />
        }
      />
      <ModalVehiculo
        key={vehiculoEditado?.id ?? 'nuevo'}
        abierto={editando !== null}
        vehiculo={vehiculoEditado}
        conductores={conductores ?? []}
        alCerrar={() => setEditando(null)}
        alGuardar={async (datos) => {
          if (vehiculoEditado) await editarVehiculo(vehiculoEditado.id, datos)
          else await crearVehiculo(datos)
          notificar({ texto: vehiculoEditado ? 'Cambios guardados' : 'Vehículo creado' })
          setEditando(null)
        }}
      />
    </div>
  )
}
