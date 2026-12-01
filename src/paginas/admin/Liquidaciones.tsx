import { FileSpreadsheet } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { FranjaTotales } from '@/componentes/comunes/FranjaTotales'
import { InsigniaLiquidacion } from '@/componentes/liquidacion'
import { EncabezadoPagina, EstadoVacio, SelectorMes, TablaResponsive, type ColumnaTabla } from '@/componentes/ui'
import { CLASE_ACCION_MES } from '@/componentes/comunes/accionesEncabezado'
import { useLiquidaciones, type LiquidacionEnVivo } from '@/datos/consultas'
import { useEsTabla } from '@/hooks/useEsTabla'
import { formatearCLP } from '@/lib/formato'
import { desplazarPeriodo, nombrePeriodo, parsearPeriodo, periodoActual } from '@/lib/periodo'

const montoPendiente = (n: number) => (
  <span className={n < 0 ? 'cifras font-semibold text-peligro' : 'cifras font-semibold'}>{n < 0 ? `−${formatearCLP(-n)}` : formatearCLP(n)}</span>
)

const columnasTabla: ColumnaTabla<LiquidacionEnVivo>[] = [
  { clave: 'conductor', titulo: 'Conductor', prioridad: 1, celda: (l) => <span className="font-semibold">{l.conductor?.nombre ?? '—'}</span> },
  { clave: 'viajes', titulo: 'Viajes', prioridad: 1, alineacion: 'derecha', celda: (l) => <span className="cifras">{l.resumen.cantidad_viajes}</span> },
  { clave: 'total', titulo: 'Total servicios', prioridad: 1, alineacion: 'derecha', celda: (l) => <span className="cifras">{formatearCLP(l.resumen.total_servicios)}</span> },
  { clave: 'descuentos', titulo: 'Descuentos', prioridad: 1, alineacion: 'derecha', celda: (l) => <span className="cifras">{formatearCLP(l.resumen.total_descuentos)}</span> },
  { clave: 'pendiente', titulo: 'Saldo del mes', prioridad: 1, alineacion: 'derecha', celda: (l) => montoPendiente(l.resumen.pendiente) },
  { clave: 'estado', titulo: 'Estado', prioridad: 1, celda: (l) => <InsigniaLiquidacion estado={l.estado} /> },
]

const columnasMovil: ColumnaTabla<LiquidacionEnVivo>[] = [
  { clave: 'conductor', titulo: 'Conductor', prioridad: 1, celda: (l) => <span className="font-semibold">{l.conductor?.nombre ?? '—'}</span> },
  {
    clave: 'viajes',
    titulo: 'Viajes',
    prioridad: 1,
    celda: (l) => (
      <span className="flex flex-col">
        <span>{l.resumen.cantidad_viajes === 1 ? '1 viaje' : `${l.resumen.cantidad_viajes} viajes`}</span>
        <span className="whitespace-nowrap">
          Servicios <span className="cifras">{formatearCLP(l.resumen.total_servicios)}</span>
        </span>
      </span>
    ),
  },
  {
    clave: 'pendiente',
    titulo: 'Saldo del mes',
    prioridad: 1,
    celda: (l) => (
      <span className="flex flex-col items-end leading-tight">
        <span className="text-xs font-normal text-texto-2">Saldo del mes</span>
        {montoPendiente(l.resumen.pendiente)}
      </span>
    ),
  },
  { clave: 'estado', titulo: 'Estado', prioridad: 1, enMeta: true, celda: (l) => <InsigniaLiquidacion estado={l.estado} /> },
]

/** C7 · Liquidaciones del mes por conductor (por defecto el mes anterior, el que se liquida). */
export function Liquidaciones() {
  const esTabla = useEsTabla()
  const [params, setParams] = useSearchParams()
  const mesParam = params.get('mes')
  const porDefecto = desplazarPeriodo(periodoActual(), -1)
  const periodo = parsearPeriodo(mesParam) ? (mesParam as string) : porDefecto
  const lista = useLiquidaciones(periodo)
  const total = lista?.reduce((s, l) => s + l.resumen.total_servicios, 0) ?? 0
  const pendiente = lista?.reduce((s, l) => s + l.resumen.pendiente, 0) ?? 0
  const cerradas = lista?.filter((l) => l.estado === 'cerrada').length ?? 0

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina
        titulo="Liquidaciones"
        subtitulo="Lo que corresponde a cada conductor en el mes, igual que tu planilla Excel"
        acciones={
          <SelectorMes
            valor={periodo}
            alCambiar={(p) => setParams(p === porDefecto ? {} : { mes: p }, { replace: true })}
            compacto
            className={CLASE_ACCION_MES}
          />
        }
      />
      <FranjaTotales
        datos={[
          { etiqueta: 'Total servicios', valor: formatearCLP(total) },
          { etiqueta: 'Saldo del mes', valor: formatearCLP(pendiente) },
          { etiqueta: 'Cerradas', valor: `${cerradas} de ${lista?.length ?? 0}` },
        ]}
      />
      <TablaResponsive
        tituloAccesible={`Liquidaciones de ${nombrePeriodo(periodo)}`}
        columnas={esTabla ? columnasTabla : columnasMovil}
        filas={lista ?? []}
        cargando={lista === undefined}
        claveFila={(l) => l.conductor_id}
        enlaceFila={(l) => `/admin/liquidaciones/${l.conductor_id}/${periodo}`}
        vacio={<EstadoVacio icono={FileSpreadsheet} titulo={`Sin liquidaciones en ${nombrePeriodo(periodo).toLowerCase()}`} />}
      />
    </div>
  )
}
