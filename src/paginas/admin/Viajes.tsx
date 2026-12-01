import { Plus, Search, SearchX } from 'lucide-react'
import { useTextoDiferido } from '@/hooks/useTextoDiferido'
import { useMemo } from 'react'
import { CLASE_ACCION_EXPORTAR, CLASE_ACCION_MES, CLASE_ACCION_PRINCIPAL } from '@/componentes/comunes/accionesEncabezado'
import { BarraFiltros } from '@/componentes/comunes/BarraFiltros'
import { BotonExportar } from '@/componentes/comunes/BotonExportar'
import { FranjaTotales } from '@/componentes/comunes/FranjaTotales'
import { SelectFiltro } from '@/componentes/comunes/SelectFiltro'
import {
  Boton,
  BotonEnlace,
  CampoTexto,
  ChipPatente,
  EncabezadoPagina,
  EstadoVacio,
  SelectorChips,
  SelectorMes,
  TablaResponsive,
  type ColumnaTabla,
} from '@/componentes/ui'
import { InsigniaPagoViaje, InsigniaViaje } from '@/componentes/viaje'
import { filtrarViajes, useConductores, useEmpresas, useVehiculos, useViajes, type ViajeDetallado } from '@/datos/consultas'
import { useEsTabla } from '@/hooks/useEsTabla'
import { useFiltrosUrl } from '@/hooks/useFiltrosUrl'
import { ETIQUETAS_MEDIO_PAGO } from '@/lib/etiquetas'
import type { HojaExcel } from '@/lib/excel'
import { formatearCLP, formatearHora, formatearKm, formatearPatente } from '@/lib/formato'
import { fechaCorta, fechaDesdeIso, nombrePeriodo, parsearPeriodo, periodoActual } from '@/lib/periodo'
import { extraerComuna } from '@/lib/tarifas'
import type { EstadoPago, EstadoViaje } from '@/tipos/modelo'

const CLAVES = ['mes', 'estado', 'q', 'conductor', 'vehiculo', 'empresa', 'pago', 'pagina'] as const
const TAMANO_PAGINA = 20
const ORDEN_ESTADO: Record<EstadoViaje, number> = { en_curso: 0, completado: 1, programado: 2, cancelado: 3 }

const ruta = (v: ViajeDetallado) => `${extraerComuna(v.origen) || v.origen} → ${extraerComuna(v.destino) || v.destino}`
const empresaCorta = (v: ViajeDetallado) => (v.empresa?.tipo === 'particular' ? 'Particular' : (v.empresa?.nombre ?? '—'))
const fechaTabla = (f: string) => `${f.slice(8, 10)}-${f.slice(5, 7)}-${f.slice(0, 4)}`
const inicial = (nombre?: string) => {
  const [a, b] = (nombre ?? '').split(' ')
  return b ? `${a?.charAt(0)}. ${b}` : (a ?? '')
}

function PagoMovil({ viaje }: { viaje: ViajeDetallado }) {
  if (viaje.pago_movil === null) return <span className="text-sm text-texto-2">{viaje.estado === 'cancelado' ? 'Sin cobro' : 'Por calcular'}</span>
  return (
    <span className="cifras inline-flex items-center justify-end gap-1 font-semibold">
      {viaje.monto_manual && (
        <span className="rounded bg-segmento px-1.5 py-0.5 font-sans text-[11px] font-semibold text-etiqueta">Precio manual</span>
      )}
      {formatearCLP(viaje.pago_movil)}
    </span>
  )
}

function EstadoFila({ viaje }: { viaje: ViajeDetallado }) {
  return viaje.estado === 'completado' ? <InsigniaPagoViaje viaje={viaje} conMedio={false} /> : <InsigniaViaje estado={viaje.estado} />
}

/** C2 · Viajes del mes (admin): filtros, totales, tabla con columnas de la planilla y exportación. */
export function Viajes() {
  const esTabla = useEsTabla()
  const { valores, cambiar, limpiar, activos } = useFiltrosUrl(CLAVES)
  const [buscado, setBuscado] = useTextoDiferido(valores.q, (q) => cambiar({ q, pagina: '' }))
  const mes = parsearPeriodo(valores.mes) ? valores.mes : periodoActual()
  const delMes = useViajes({ periodo: mes, orden: 'desc' })
  const conductores = useConductores(false)
  const vehiculos = useVehiculos()
  const empresas = useEmpresas()

  const sinEstado = useMemo(
    () =>
      filtrarViajes(delMes ?? [], {
        busqueda: valores.q || undefined,
        conductorId: valores.conductor || undefined,
        vehiculoId: valores.vehiculo || undefined,
        empresaId: valores.empresa || undefined,
        estadoPago: (valores.pago || undefined) as EstadoPago | undefined,
      }),
    [delMes, valores.q, valores.conductor, valores.vehiculo, valores.empresa, valores.pago],
  )
  // Completados (y en curso) primero, del más reciente al más antiguo; luego los programados del más próximo al más lejano
  const filas = useMemo(() => {
    const lista = valores.estado ? sinEstado.filter((v) => v.estado === valores.estado) : sinEstado
    return lista
      .map((v, i) => ({ v, i }))
      .sort((a, b) => {
        const grupo = ORDEN_ESTADO[a.v.estado] - ORDEN_ESTADO[b.v.estado]
        if (grupo !== 0) return grupo
        return a.v.estado === 'programado' ? b.i - a.i : a.i - b.i
      })
      .map(({ v }) => v)
  }, [sinEstado, valores.estado])
  const contar = (e: EstadoViaje) => sinEstado.filter((v) => v.estado === e).length
  const pagina = Math.max(1, Number(valores.pagina) || 1)
  const visibles = filas.slice((pagina - 1) * TAMANO_PAGINA, pagina * TAMANO_PAGINA)

  const completados = filas.filter((v) => v.estado === 'completado')
  const suma = (f: (v: ViajeDetallado) => number) => completados.reduce((s, v) => s + f(v), 0)
  const totales = {
    pagoMovil: suma((v) => v.pago_movil ?? 0),
    valor: suma((v) => v.valor ?? 0),
    peaje: suma((v) => v.peaje),
    pendiente: suma((v) => (v.estado_pago === 'pendiente' ? (v.pago_movil ?? 0) : 0)),
  }

  const opcionesEstado = [
    { valor: 'todos', etiqueta: 'Todos' },
    { valor: 'programado', etiqueta: `Programados ${contar('programado')}` },
    { valor: 'en_curso', etiqueta: `En curso ${contar('en_curso')}` },
    { valor: 'completado', etiqueta: `Completados ${contar('completado')}` },
    { valor: 'cancelado', etiqueta: `Cancelados ${contar('cancelado')}` },
  ]

  const columnasTabla: ColumnaTabla<ViajeDetallado>[] = [
    {
      clave: 'fecha',
      titulo: 'Fecha y hora',
      prioridad: 1,
      celda: (v) => (
        <span className="cifras whitespace-nowrap">
          {fechaTabla(v.fecha).slice(0, 5)}
          <span className="font-normal text-texto-2"> · {v.inicio_at ? formatearHora(v.inicio_at) : (v.hora_programada ?? '—')}</span>
        </span>
      ),
    },
    { clave: 'codigo', titulo: 'Código', prioridad: 2, celda: (v) => <span className="cifras text-texto-2">{v.codigo}</span> },
    { clave: 'patente', titulo: 'Patente', prioridad: 2, celda: (v) => (v.vehiculo ? <ChipPatente compacto patente={v.vehiculo.patente} /> : '—') },
    { clave: 'pasajero', titulo: 'Pasajero', prioridad: 2, celda: (v) => <span className="block max-w-[220px] truncate">{v.nombre_pasajero}</span> },
    { clave: 'fono', titulo: 'Teléfono', prioridad: 3, soloMuyAncho: true, celda: (v) => <span className="cifras">{v.telefono_pasajero || '—'}</span> },
    { clave: 'ruta', titulo: 'Ruta', prioridad: 1, celda: (v) => <span className="block max-w-[200px] truncate">{ruta(v)}</span> },
    { clave: 'inicio', titulo: 'Hora inicio', prioridad: 3, celda: (v) => <span className="cifras">{v.inicio_at ? formatearHora(v.inicio_at) : (v.hora_programada ?? '—')}</span> },
    { clave: 'termino', titulo: 'Hora término', prioridad: 3, soloMuyAncho: true, celda: (v) => <span className="cifras">{v.fin_at ? formatearHora(v.fin_at) : '—'}</span> },
    { clave: 'km', titulo: 'Km', alineacion: 'derecha', prioridad: 3, celda: (v) => (v.km !== null ? formatearKm(v.km).replace(' km', '') : '—') },
    {
      clave: 'peaje',
      titulo: 'Peaje',
      alineacion: 'derecha',
      prioridad: 3,
      celda: (v) => (v.estado === 'completado' ? <span className="cifras">{formatearCLP(v.peaje)}</span> : <span className="text-texto-2">—</span>),
    },
    { clave: 'pago_movil', titulo: 'Total viaje', alineacion: 'derecha', prioridad: 1, celda: (v) => <PagoMovil viaje={v} /> },
    { clave: 'valor', titulo: 'Pago conductor', alineacion: 'derecha', prioridad: 2, celda: (v) => <span className="cifras">{v.valor !== null ? formatearCLP(v.valor) : '—'}</span> },
    { clave: 'empresa', titulo: 'Empresa', prioridad: 3, celda: (v) => <span className="block max-w-[180px] truncate">{empresaCorta(v)}</span> },
    { clave: 'medio', titulo: 'Medio de pago', prioridad: 3, soloMuyAncho: true, celda: (v) => (v.estado === 'completado' ? ETIQUETAS_MEDIO_PAGO[v.medio_pago] : '—') },
    { clave: 'estacionamiento', titulo: 'Estacionamiento', alineacion: 'derecha', prioridad: 3, soloMuyAncho: true, celda: (v) => <span className="cifras">{formatearCLP(v.estacionamiento)}</span> },
    { clave: 'estado', titulo: 'Estado', prioridad: 1, fijaDerecha: true, celda: (v) => <EstadoFila viaje={v} /> },
  ]

  const columnasMovil: ColumnaTabla<ViajeDetallado>[] = [
    { clave: 'ruta', titulo: 'Ruta', prioridad: 1, celda: ruta },
    {
      clave: 'sub',
      titulo: 'Detalle',
      prioridad: 1,
      celda: (v) =>
        [
          fechaCorta(fechaDesdeIso(v.fecha)),
          v.inicio_at ? formatearHora(v.inicio_at) : v.hora_programada,
          inicial(v.conductor?.nombre),
          v.vehiculo ? formatearPatente(v.vehiculo.patente) : null,
        ]
          .filter(Boolean)
          .join(' · '),
    },
    { clave: 'pago_movil', titulo: 'Total viaje', prioridad: 1, celda: (v) => <PagoMovil viaje={v} /> },
    { clave: 'estado', titulo: 'Estado', prioridad: 1, celda: (v) => <EstadoFila viaje={v} /> },
  ]

  function hojasExcel(): HojaExcel[] {
    return [
      {
        nombre: 'Viajes',
        columnas: [
          { titulo: 'Patente', tipo: 'texto', ancho: 10 },
          { titulo: 'Fecha', tipo: 'fecha' },
          { titulo: 'Nombre Cliente', tipo: 'texto' },
          { titulo: 'Fono Cliente', tipo: 'texto', ancho: 16 },
          { titulo: 'Origen', tipo: 'texto', ancho: 30 },
          { titulo: 'Destino', tipo: 'texto', ancho: 30 },
          { titulo: 'Hora Inicio', tipo: 'texto', ancho: 10 },
          { titulo: 'Hora Término', tipo: 'texto', ancho: 10 },
          { titulo: 'Tag/Peaje', tipo: 'clp' },
          { titulo: 'KM', tipo: 'km' },
          { titulo: 'Pago Móvil', tipo: 'clp' },
          { titulo: 'Valor', tipo: 'clp' },
          { titulo: 'Empresa/Particular', tipo: 'texto' },
          { titulo: 'Medio de Pago', tipo: 'texto', ancho: 14 },
          { titulo: 'Comentario de Pago', tipo: 'texto', ancho: 40 },
          { titulo: 'Estacionamiento', tipo: 'clp', ancho: 16 },
        ],
        filas: filas.map((v) => [
          v.vehiculo ? formatearPatente(v.vehiculo.patente) : '',
          fechaDesdeIso(v.fecha),
          v.nombre_pasajero,
          v.telefono_pasajero,
          v.origen,
          v.destino,
          v.inicio_at ? formatearHora(v.inicio_at) : (v.hora_programada ?? ''),
          v.fin_at ? formatearHora(v.fin_at) : '',
          v.peaje,
          v.km,
          v.pago_movil,
          v.valor,
          empresaCorta(v),
          v.estado === 'completado' ? ETIQUETAS_MEDIO_PAGO[v.medio_pago] : '',
          v.comentario,
          v.estacionamiento,
        ]),
      },
    ]
  }

  const cantidad = delMes?.length ?? 0

  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina
        titulo="Viajes"
        subtitulo={delMes ? `${cantidad} ${cantidad === 1 ? 'viaje' : 'viajes'} en ${nombrePeriodo(mes).toLowerCase()}` : undefined}
        acciones={
          <>
            <SelectorMes compacto valor={mes} alCambiar={(m) => cambiar({ mes: m === periodoActual() ? '' : m, pagina: '' })} className={CLASE_ACCION_MES} />
            <BotonExportar nombreArchivo={`viajes-${mes}.xlsx`} hojas={hojasExcel} deshabilitado={filas.length === 0} className={CLASE_ACCION_EXPORTAR} />
            <BotonEnlace a="/admin/despacho/nuevo" tamano="normal" icono={<Plus aria-hidden="true" size={18} strokeWidth={2} />} className={CLASE_ACCION_PRINCIPAL}>
              Nuevo viaje
            </BotonEnlace>
          </>
        }
      />

      <BarraFiltros
        activos={activos(['mes', 'estado', 'q', 'pagina'])}
        alLimpiar={() => limpiar(['mes'])}
        claseGrilla="xl:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))_auto]"
        siempreVisible={
          <SelectorChips
            etiqueta="Estado del viaje"
            ocultarEtiqueta
            variante="filtro"
            opciones={opcionesEstado}
            valor={valores.estado || 'todos'}
            alCambiar={(e) => cambiar({ estado: e === 'todos' ? '' : e, pagina: '' })}
          />
        }
        buscador={
          <CampoTexto
            type="search"
            etiqueta="Buscar viajes"
            ocultarEtiqueta
            placeholder="Código, pasajero o comuna"
            prefijo={<Search aria-hidden="true" size={20} strokeWidth={2} />}
            value={buscado}
            onChange={(e) => setBuscado(e.target.value)}
          />
        }
      >
        <SelectFiltro
          etiqueta="Conductor"
          valor={valores.conductor}
          alCambiar={(v) => cambiar({ conductor: v, pagina: '' })}
          opciones={(conductores ?? []).map((c) => ({ valor: c.id, etiqueta: c.nombre }))}
        />
        <SelectFiltro
          etiqueta="Vehículo"
          valor={valores.vehiculo}
          alCambiar={(v) => cambiar({ vehiculo: v, pagina: '' })}
          opciones={(vehiculos ?? []).map((x) => ({ valor: x.id, etiqueta: `${formatearPatente(x.patente)} · ${x.marca}` }))}
        />
        <SelectFiltro
          etiqueta="Empresa"
          valor={valores.empresa}
          alCambiar={(v) => cambiar({ empresa: v, pagina: '' })}
          opciones={(empresas ?? []).map((e) => ({ valor: e.id, etiqueta: e.tipo === 'particular' ? 'Particular' : e.nombre }))}
        />
        <SelectFiltro
          etiqueta="Estado de pago"
          valor={valores.pago}
          alCambiar={(v) => cambiar({ pago: v, pagina: '' })}
          opciones={[
            { valor: 'pendiente', etiqueta: 'Por cobrar' },
            { valor: 'pagado', etiqueta: 'Pagado' },
          ]}
        />
      </BarraFiltros>

      <FranjaTotales
        datos={[
          { etiqueta: 'Total servicios', valor: formatearCLP(totales.pagoMovil) },
          { etiqueta: 'Pago conductores', valor: formatearCLP(totales.valor) },
          { etiqueta: 'Peaje', valor: formatearCLP(totales.peaje), tono: 'tag' },
          { etiqueta: 'Por cobrar', valor: formatearCLP(totales.pendiente), tono: 'alerta' },
        ]}
      />

      <TablaResponsive
        columnas={esTabla ? columnasTabla : columnasMovil}
        filas={visibles}
        claveFila={(v) => v.id}
        enlaceFila={(v) => `/admin/viajes/${v.id}`}
        cargando={delMes === undefined}
        tituloAccesible={`Viajes de ${nombrePeriodo(mes)}`}
        paginacion={
          filas.length > TAMANO_PAGINA
            ? { pagina, tamanoPagina: TAMANO_PAGINA, total: filas.length, alCambiar: (p) => cambiar({ pagina: p === 1 ? '' : String(p) }) }
            : undefined
        }
        vacio={
          activos(['mes', 'pagina']) > 0 ? (
            <EstadoVacio
              icono={SearchX}
              titulo="Ningún viaje coincide con los filtros"
              accion={
                <Boton variante="secundario" onClick={() => limpiar(['mes'])}>
                  Limpiar filtros
                </Boton>
              }
            />
          ) : (
            <EstadoVacio icono={SearchX} titulo={`Sin viajes en ${nombrePeriodo(mes).toLowerCase()}`} descripcion="Elige otro mes o crea un viaje." />
          )
        }
      />
    </div>
  )
}
