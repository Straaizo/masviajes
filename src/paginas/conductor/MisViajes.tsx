import { Route, Search, SearchX, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useTextoDiferido } from '@/hooks/useTextoDiferido'
import { nombreEmpresaCorto, horaDeViaje, ResumenMes } from '@/componentes/conductor'
import {
  Boton,
  CampoTexto,
  EncabezadoPagina,
  EstadoVacio,
  HojaInferior,
  Insignia,
  SelectorChips,
  SelectorMes,
  TablaResponsive,
  type ColumnaTabla,
} from '@/componentes/ui'
import { InsigniaPagoViaje, InsigniaViaje } from '@/componentes/viaje'
import { useEmpresas, useViajes, type ViajeDetallado } from '@/datos/consultas'
import { useEsTabla } from '@/hooks/useEsTabla'
import { cn } from '@/lib/cn'
import { formatearCLP, formatearFecha } from '@/lib/formato'
import { desplazarFechaIso, fechaDesdeIso, hoyIso, nombrePeriodo, parsearPeriodo, periodoActual } from '@/lib/periodo'
import { extraerComuna } from '@/lib/tarifas'
import { normalizar } from '@/lib/texto'
import { useSesion } from '@/stores/sesion'

type Filtro = 'todos' | 'pendiente' | 'pagados' | 'empresa'

const ruta = (v: ViajeDetallado) => `${extraerComuna(v.origen) || v.origen} → ${extraerComuna(v.destino) || v.destino}`

function tituloDia(fecha: string): string {
  const hoy = hoyIso()
  const largo = formatearFecha(fechaDesdeIso(fecha))
  const corto = largo.replace(/ de [a-záéíóúñ]+$/i, '')
  if (fecha === hoy) return `Hoy · ${corto}`
  if (fecha === desplazarFechaIso(hoy, -1)) return `Ayer · ${corto}`
  return corto
}

function Monto({ viaje }: { viaje: ViajeDetallado }) {
  if (viaje.estado !== 'completado') return <span className="cifras text-texto-2">—</span>
  return (
    <span className={cn('cifras inline-flex items-center gap-1 font-semibold')}>
      {viaje.monto_manual && (
        <span className="rounded bg-segmento px-1.5 py-0.5 font-sans text-[11px] font-semibold text-etiqueta">Precio manual</span>
      )}
      {formatearCLP(viaje.pago_movil ?? 0)}
    </span>
  )
}

function Estado({ viaje }: { viaje: ViajeDetallado }) {
  return viaje.estado === 'completado' ? <InsigniaPagoViaje viaje={viaje} conMedio={false} /> : <InsigniaViaje estado={viaje.estado} />
}

/** A5 · Mis viajes: historial del mes agrupado por día, con buscador, filtros y resumen. */
export function MisViajes() {
  const usuario = useSesion((s) => s.usuario)
  const esTabla = useEsTabla()
  const [params, setParams] = useSearchParams()
  const mesParam = params.get('mes')
  const mes = parsearPeriodo(mesParam) ? (mesParam as string) : periodoActual()
  const busqueda = params.get('q') ?? ''
  const filtro = (params.get('filtro') as Filtro | null) ?? 'todos'
  const empresaId = params.get('empresa') ?? ''
  const [hojaEmpresa, setHojaEmpresa] = useState(false)
  const empresas = useEmpresas()
  const viajesMes = useViajes({ conductorId: usuario?.id, periodo: mes, orden: 'desc' })

  function cambiar(cambios: Record<string, string>) {
    setParams(
      (p) => {
        const sig = new URLSearchParams(p)
        for (const [k, v] of Object.entries(cambios)) {
          if (v) sig.set(k, v)
          else sig.delete(k)
        }
        return sig
      },
      { replace: true },
    )
  }
  const [buscado, setBuscado] = useTextoDiferido(busqueda, (q) => cambiar({ q }))

  // Programados futuros no aparecen (están en Hoy)
  const delMes = useMemo(() => (viajesMes ?? []).filter((v) => v.estado !== 'programado'), [viajesMes])
  const completados = delMes.filter((v) => v.estado === 'completado')
  const pendientes = completados.filter((v) => v.estado_pago === 'pendiente')
  const resumen = {
    viajes: completados.length,
    pagoMovil: completados.reduce((s, v) => s + (v.pago_movil ?? 0), 0),
    comision: completados.reduce((s, v) => s + (v.valor ?? 0), 0),
    porCobrar: pendientes.reduce((s, v) => s + (v.pago_movil ?? 0), 0),
  }

  const texto = normalizar(busqueda)
  const filas = delMes.filter(
    (v) =>
      (filtro !== 'pendiente' || (v.estado === 'completado' && v.estado_pago === 'pendiente')) &&
      (filtro !== 'pagados' || v.estado_pago === 'pagado') &&
      (!empresaId || v.empresa_id === empresaId) &&
      (!texto || normalizar(`${v.codigo} ${v.nombre_pasajero} ${v.origen} ${v.destino}`).includes(texto)),
  )

  const totalesDia = new Map<string, number>()
  for (const v of filas) if (v.estado === 'completado') totalesDia.set(v.fecha, (totalesDia.get(v.fecha) ?? 0) + (v.pago_movil ?? 0))

  const empresaElegida = empresas?.find((e) => e.id === empresaId)
  const opcionesFiltro = [
    { valor: 'todos' as const, etiqueta: 'Todos' },
    { valor: 'pendiente' as const, etiqueta: `Por cobrar ${pendientes.length}` },
    { valor: 'pagados' as const, etiqueta: 'Pagados' },
    { valor: 'empresa' as const, etiqueta: empresaElegida ? nombreEmpresaCorto(empresaElegida) : 'Empresa' },
  ]
  const hayFiltros = filtro !== 'todos' || !!empresaId || !!busqueda

  const enlace = (v: ViajeDetallado) =>
    v.estado === 'en_curso' ? `/app/viajes/${v.id}/${v.fin_at ? 'completar' : 'en-curso'}` : `/app/viajes/${v.id}`

  const columnasTabla: ColumnaTabla<ViajeDetallado>[] = [
    { clave: 'hora', titulo: 'Hora', prioridad: 1, celda: (v) => <span className="cifras">{horaDeViaje(v)}</span> },
    {
      clave: 'ruta',
      titulo: 'Ruta',
      prioridad: 1,
      celda: (v) => (
        <span className={cn('flex flex-col', v.estado === 'cancelado' && 'text-texto-2 line-through')}>
          <span className="font-medium text-texto">{ruta(v)}</span>
          <span className="text-xs text-texto-2">{v.nombre_pasajero}</span>
        </span>
      ),
    },
    {
      clave: 'empresa',
      titulo: 'Empresa',
      prioridad: 2,
      celda: (v) => (
        <span className="text-texto-2">
          {nombreEmpresaCorto(v.empresa)} · <span className="cifras">{v.codigo}</span>
        </span>
      ),
    },
    { clave: 'pago', titulo: 'Total viaje', alineacion: 'derecha', prioridad: 1, celda: (v) => <Monto viaje={v} /> },
    {
      clave: 'comision',
      titulo: 'Lo que ganas',
      alineacion: 'derecha',
      prioridad: 2,
      celda: (v) => (v.estado === 'completado' ? <span className="cifras text-texto-2">+{formatearCLP(v.valor ?? 0)}</span> : '—'),
    },
    { clave: 'estado', titulo: 'Estado', prioridad: 1, celda: (v) => <Estado viaje={v} /> },
  ]

  const columnasMovil: ColumnaTabla<ViajeDetallado>[] = [
    {
      clave: 'titulo',
      titulo: 'Viaje',
      prioridad: 1,
      celda: (v) => (
        <span className={cn(v.estado === 'cancelado' && 'text-texto-2 line-through')}>
          <span className="cifras">{horaDeViaje(v)}</span> {ruta(v)}
        </span>
      ),
    },
    {
      clave: 'sub',
      titulo: 'Detalle',
      prioridad: 1,
      celda: (v) => (
        <>
          {nombreEmpresaCorto(v.empresa)} · <span className="cifras">{v.codigo}</span>
        </>
      ),
    },
    { clave: 'pago', titulo: 'Total viaje', prioridad: 1, celda: (v) => <Monto viaje={v} /> },
    {
      clave: 'comision',
      titulo: 'Lo que ganas',
      prioridad: 1,
      enMeta: true,
      celda: (v) =>
        v.estado === 'completado' ? (
          <span className="text-xs whitespace-nowrap text-texto-2">
            Ganas <span className="cifras">{formatearCLP(v.valor ?? 0)}</span>
          </span>
        ) : null,
    },
    { clave: 'estado', titulo: 'Estado', prioridad: 1, celda: (v) => <Estado viaje={v} /> },
    {
      clave: 'manual',
      titulo: 'Manual',
      prioridad: 1,
      celda: (v) => (v.monto_manual ? <Insignia>Precio manual</Insignia> : null),
    },
  ]

  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina
        titulo="Mis viajes"
        acciones={
          <SelectorMes compacto valor={mes} alCambiar={(m) => cambiar({ mes: m === periodoActual() ? '' : m })} className="max-md:w-full" />
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <CampoTexto
          type="search"
          etiqueta="Buscar viajes"
          ocultarEtiqueta
          placeholder="Pasajero, origen o destino"
          prefijo={<Search aria-hidden="true" size={20} strokeWidth={2} />}
          value={buscado}
          onChange={(e) => setBuscado(e.target.value)}
          className="lg:max-w-[360px]"
        />
        <SelectorChips
          etiqueta="Filtrar viajes"
          ocultarEtiqueta
          variante="filtro"
          aSangre
          opciones={opcionesFiltro}
          valor={filtro === 'todos' && empresaId ? 'empresa' : filtro}
          alCambiar={(v) => {
            if (v === 'empresa') setHojaEmpresa(true)
            else cambiar({ filtro: v === 'todos' ? '' : v, empresa: v === 'todos' ? '' : empresaId })
          }}
          className="min-w-0 flex-1"
        />
        {empresaId && (
          <Boton
            variante="fantasma"
            tamano="normal"
            icono={<X aria-hidden="true" size={18} strokeWidth={2} />}
            onClick={() => cambiar({ empresa: '' })}
            aria-label="Quitar filtro de empresa"
            className="self-start"
          >
            Quitar empresa
          </Boton>
        )}
      </div>

      <ResumenMes
        cargando={viajesMes === undefined}
        viajes={resumen.viajes}
        pagoMovil={resumen.pagoMovil}
        comision={resumen.comision}
        porCobrar={resumen.porCobrar}
        viajesPorCobrar={pendientes.length}
        mes={nombrePeriodo(mes).split(' ')[0]?.toLowerCase() ?? ''}
      />

      <TablaResponsive
        columnas={esTabla ? columnasTabla : columnasMovil}
        filas={filas}
        claveFila={(v) => v.id}
        enlaceFila={enlace}
        cargando={viajesMes === undefined}
        tituloAccesible={`Viajes de ${nombrePeriodo(mes)}`}
        nivelTituloGrupo={2}
        agruparPor={(v) => ({
          clave: v.fecha,
          titulo: tituloDia(v.fecha),
          total: totalesDia.has(v.fecha) ? formatearCLP(totalesDia.get(v.fecha) ?? 0) : undefined,
        })}
        vacio={
          hayFiltros ? (
            <EstadoVacio
              compacta
              icono={SearchX}
              titulo="Ningún viaje coincide"
              className="p-4"
              accion={
                <Boton variante="fantasma" tamano="normal" onClick={() => cambiar({ q: '', filtro: '', empresa: '' })}>
                  Limpiar filtros
                </Boton>
              }
            />
          ) : (
            <EstadoVacio
              icono={Route}
              titulo={`Sin viajes en ${nombrePeriodo(mes).split(' ')[0]?.toLowerCase()}`}
              descripcion="Los viajes que completes aparecerán aquí."
            />
          )
        }
      />

      <HojaInferior
        abierto={hojaEmpresa}
        alCerrar={() => setHojaEmpresa(false)}
        titulo="Filtrar por empresa"
        acciones={
          <Boton variante="secundario" onClick={() => setHojaEmpresa(false)}>
            Cerrar
          </Boton>
        }
      >
        <ul className="flex flex-col gap-2">
          {(empresas ?? []).map((e) => (
            <li key={e.id}>
              <button
                type="button"
                aria-pressed={e.id === empresaId}
                onClick={() => {
                  cambiar({ empresa: e.id, filtro: '' })
                  setHojaEmpresa(false)
                }}
                className={cn(
                  'flex min-h-tactil w-full items-center rounded-input border px-4 py-3 text-left font-medium',
                  e.id === empresaId ? 'border-tinta bg-tinta text-white' : 'border-borde bg-superficie hover:bg-fondo',
                )}
              >
                {e.tipo === 'particular' ? 'Particular' : e.nombre}
              </button>
            </li>
          ))}
        </ul>
      </HojaInferior>
    </div>
  )
}
