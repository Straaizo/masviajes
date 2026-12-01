import { CalendarX, CircleCheck, FileWarning, Fuel, HandCoins, Hand, Plus, TrendingDown, TrendingUp, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { BarrasPorEmpresa } from '@/componentes/admin/BarrasPorEmpresa'
import { GraficoIngresosMes } from '@/componentes/admin/GraficoIngresosMes'
import { GraficoServicios } from '@/componentes/admin/GraficoServicios'
import { OperacionHoy } from '@/componentes/admin/OperacionHoy'
import { CLASE_ACCION_EXPORTAR, CLASE_ACCION_MES, CLASE_ACCION_PRINCIPAL } from '@/componentes/comunes/accionesEncabezado'
import { BotonExportar } from '@/componentes/comunes/BotonExportar'
import {
  BarraApilada,
  BotonEnlace,
  EncabezadoPagina,
  EstadoVacio,
  FilaLista,
  IconoFila,
  ListaFilas,
  SelectorMes,
  Tarjeta,
  TarjetaDato,
} from '@/componentes/ui'
import { InsigniaPagoViaje, RutaViaje } from '@/componentes/viaje'
import { DIAS_PAGO_ANTIGUO, useConfiguracion, useResumenMes, useTotalesPorMes, useViajes, useViajesPendientesPago, type ResumenMes } from '@/datos/consultas'
import { useSesion } from '@/stores/sesion'
import { formatearCLP, formatearClpCompacto } from '@/lib/formato'
import { desplazarPeriodo, hoyIso, nombrePeriodo, parsearPeriodo, periodoActual } from '@/lib/periodo'
import type { HojaExcel } from '@/lib/excel'
import { cn } from '@/lib/cn'

/** Mes del resumen en la URL (?mes=2026-11); por defecto el actual. */
function useMesUrl(): [string, (mes: string) => void] {
  const [params, setParams] = useSearchParams()
  const crudo = params.get('mes')
  const actual = periodoActual()
  const mes = parsearPeriodo(crudo) && crudo! <= actual ? crudo! : actual
  return [
    mes,
    (nuevo) =>
      setParams(
        (p) => {
          const sig = new URLSearchParams(p)
          if (nuevo === actual) sig.delete('mes')
          else sig.set('mes', nuevo)
          return sig
        },
        { replace: true },
      ),
  ]
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

/** Resumen del mes (spec UX C1): cuánto se facturó, cuánto está cobrado y cuánto falta cobrar. */
export function Resumen() {
  const [mes, cambiarMes] = useMesUrl()
  const resumen = useResumenMes(mes)
  const config = useConfiguracion()
  const recientes = useViajes({ periodo: mes, estado: 'completado', orden: 'desc' })
  const totales = useTotalesPorMes(mes)
  // Lo que se debe de meses anteriores también es plata por cobrar: si no se ve, la dueña cree que le deben menos
  const pendientesTodos = useViajesPendientesPago()
  const deudaAnterior = (pendientesTodos ?? []).filter((v) => v.fecha < `${mes}-01`).reduce((s, v) => s + (v.pago_movil ?? 0), 0)
  const usuario = useSesion((s) => s.usuario)
  const nombreMes = nombrePeriodo(mes)
  const cargando = resumen === undefined

  const conductores = new Set(recientes?.map((v) => v.conductor_id)).size
  const sinDatos = resumen !== undefined && resumen.cantidad_viajes === 0 && resumen.combustible === 0

  function hojas(): HojaExcel[] {
    if (!resumen) return []
    return [
      {
        nombre: 'Resumen',
        columnas: [
          { titulo: 'Concepto', tipo: 'texto', ancho: 28 },
          { titulo: 'Monto', tipo: 'clp' },
        ],
        filas: [
          ['Total servicios', resumen.total_servicios],
          [`Comisión empresa (${config?.comision_empresa_pct ?? 10} %)`, resumen.comision_empresa],
          ['Pago conductores', resumen.pago_conductores],
          ['Combustible', resumen.combustible],
          ['Cobrado', resumen.cobrado],
          ['Por cobrar', resumen.por_cobrar],
        ],
      },
      {
        nombre: 'Por día',
        columnas: [
          { titulo: 'Fecha', tipo: 'fecha' },
          { titulo: 'Viajes', tipo: 'entero' },
          { titulo: 'Total', tipo: 'clp' },
        ],
        filas: resumen.por_dia.map((d) => [new Date(`${d.fecha}T12:00:00`), d.viajes, d.total]),
      },
      {
        nombre: 'Por empresa',
        columnas: [
          { titulo: 'Empresa', tipo: 'texto', ancho: 30 },
          { titulo: 'Viajes', tipo: 'entero' },
          { titulo: 'Total', tipo: 'clp' },
        ],
        filas: resumen.por_empresa.map((e) => [e.nombre, e.viajes, e.total]),
      },
    ]
  }

  const anterior = totales?.at(-2)
  // Mes en curso: se compara contra los mismos días del mes anterior (no contra el mes completo)
  const resumenAnterior = useResumenMes(desplazarPeriodo(mes, -1))
  const enCurso = mes === periodoActual()
  const diaHoy = Number(hoyIso().slice(8))
  const baseComparacion = enCurso
    ? resumenAnterior?.por_dia.filter((d) => Number(d.fecha.slice(8)) <= diaHoy).reduce((s, d) => s + d.total, 0)
    : anterior?.total
  const variacion =
    baseComparacion && baseComparacion > 0 && resumen ? ((resumen.total_servicios - baseComparacion) / baseComparacion) * 100 : null
  const diferencia = baseComparacion !== undefined && resumen ? resumen.total_servicios - baseComparacion : null
  const mesComparado = anterior ? nombrePeriodo(anterior.periodo).split(' ')[0]!.toLowerCase() : ''

  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina
        titulo={saludo(usuario?.nombre)}
        subtitulo={`Resumen de ${nombreMes.toLowerCase()}`}
        acciones={
          <>
            <SelectorMes valor={mes} alCambiar={cambiarMes} compacto className={CLASE_ACCION_MES} />
            <BotonExportar nombreArchivo={`resumen-${mes}.xlsx`} hojas={hojas} deshabilitado={!resumen || sinDatos} className={CLASE_ACCION_EXPORTAR} />
            <BotonEnlace
              a="/admin/despacho/nuevo"
              tamano="normal"
              icono={<Plus aria-hidden="true" size={18} strokeWidth={2} />}
              className={CLASE_ACCION_PRINCIPAL}
            >
              Nuevo viaje
            </BotonEnlace>
          </>
        }
      />

      {sinDatos ? (
        <EstadoVacio
          icono={CalendarX}
          titulo={`Sin movimientos en ${nombreMes.toLowerCase()}`}
          descripcion="Elige otro mes o crea un viaje."
        />
      ) : (
        <>
          <section aria-label="Indicadores del mes" className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
            <TarjetaDato
              variante="tinta"
              etiqueta="Por cobrar"
              valor={formatearCLP(resumen?.por_cobrar ?? 0)}
              detalle={
                resumen ? (
                  <>
                    {plural(contarPendientes(recientes), 'viaje', 'viajes')} de este mes
                    {deudaAnterior > 0 && (
                      <span className="mt-1 block font-semibold text-white">+ {formatearCLP(deudaAnterior)} de meses anteriores</span>
                    )}
                  </>
                ) : undefined
              }
              a={`/admin/facturacion?mes=${mes}`}
              cargando={cargando}
              className="col-span-2 md:col-span-1"
            />
            <TarjetaDato
              concepto="dinero"
              etiqueta="Total servicios"
              valor={formatearCLP(resumen?.total_servicios ?? 0)}
              insignia={
                variacion !== null && diferencia !== null && anterior ? (
                  <ComparacionMes diferencia={diferencia} mes={mesComparado} aEstaFecha={enCurso} />
                ) : undefined
              }
              detalle={resumen && plural(resumen.cantidad_viajes, 'viaje', 'viajes')}
              cargando={cargando}
            />
            <TarjetaDato
              concepto="dinero"
              etiqueta="Comisión empresa"
              valor={formatearCLP(resumen?.comision_empresa ?? 0)}
              detalle={`${config?.comision_empresa_pct ?? 10} % de cada viaje`}
              cargando={cargando}
            />
            <TarjetaDato
              concepto="dinero"
              etiqueta="Pago conductores"
              valor={formatearCLP(resumen?.pago_conductores ?? 0)}
              detalle={plural(conductores, 'conductor', 'conductores')}
              cargando={cargando}
            />
            <TarjetaDato
              concepto="combustible"
              etiqueta="Combustible"
              valor={formatearCLP(resumen?.combustible ?? 0)}
              detalle={<CargasDelMes resumen={resumen} />}
              icono={<Fuel size={18} strokeWidth={2} />}
              cargando={cargando}
              a={`/admin/combustible?mes=${mes}`}
            />
          </section>

          <div className="grid gap-4 lg:grid-cols-12">
            <Tarjeta className="flex min-w-0 flex-col gap-6 p-5 sm:p-6 lg:col-span-8">
              {totales ? (
                <GraficoIngresosMes meses={totales} seleccionado={mes} alElegir={cambiarMes} />
              ) : (
                <div className="h-72 rounded-input bg-segmento motion-safe:animate-pulse" aria-hidden="true" />
              )}
              <div>
                <h2 className="mb-2 text-sm font-semibold text-texto-2">
                  {resumen
                    ? `Cobrado: ${formatearCLP(resumen.cobrado)} de ${formatearCLP(resumen.total_servicios)} (${resumen.total_servicios > 0 ? Math.round((resumen.cobrado / resumen.total_servicios) * 100) : 0} %)`
                    : 'Cobrado del mes'}
                </h2>
                {resumen ? (
                  <BarraApilada
                    segmentos={[
                      { etiqueta: 'Cobrado', valor: resumen.cobrado, concepto: 'exito' },
                      { etiqueta: 'Por cobrar', valor: resumen.por_cobrar, concepto: 'alerta', vacio: true },
                    ]}
                  />
                ) : (
                  <div className="h-12 rounded bg-segmento motion-safe:animate-pulse" aria-hidden="true" />
                )}
              </div>
            </Tarjeta>
            <Tarjeta className="min-w-0 p-5 sm:p-6 lg:col-span-4">
              <OperacionHoy a="/admin/despacho" />
            </Tarjeta>
          </div>

          <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
            <Seccion titulo="Alertas por resolver" contador={resumen ? totalAlertas(resumen) : undefined} className="lg:col-span-5 max-lg:order-1">
              {resumen ? <Alertas resumen={resumen} mes={mes} /> : <Esqueleto filas={4} />}
            </Seccion>
            <Seccion titulo="Servicios por empresa" className="lg:col-span-7 max-lg:order-2">
              {resumen ? (
                resumen.por_empresa.length > 0 ? (
                  <BarrasPorEmpresa
                    datos={resumen.por_empresa.map((e) => ({
                      empresa: e.nombre === 'PARTICULAR' ? 'Particular' : e.nombre,
                      monto: e.total,
                      viajes: e.viajes,
                      a: `/admin/facturacion?mes=${mes}&empresa=${e.empresa_id}`,
                    }))}
                  />
                ) : (
                  <p className="py-6 text-center text-sm text-texto-2">Aún no hay viajes completados este mes.</p>
                )
              ) : (
                <Esqueleto filas={5} />
              )}
            </Seccion>
            <Seccion titulo="Servicios por día" className="lg:col-span-7 max-lg:order-3">
              {resumen ? <GraficoServicios dias={resumen.por_dia} hoy={hoyIso()} nombreMes={nombreMes} /> : <Esqueleto filas={5} />}
            </Seccion>
            <Seccion
              titulo="Viajes recientes"
              accion={
                <BotonEnlace a={`/admin/viajes?mes=${mes}`} variante="fantasma" tamano="compacto">
                  Ver todos
                </BotonEnlace>
              }
              className="lg:col-span-5 max-lg:order-4"
            >
              {recientes === undefined ? (
                <Esqueleto filas={5} />
              ) : recientes.length === 0 ? (
                <p className="py-6 text-center text-sm text-texto-2">Sin viajes completados este mes.</p>
              ) : (
                <ListaFilas aria-label="Viajes recientes" className="-mx-2 shadow-none">
                  {recientes.slice(0, 5).map((v) => (
                    <FilaLista
                      key={v.id}
                      a={`/admin/viajes/${v.id}`}
                      titulo={<RutaViaje origen={v.origen} destino={v.destino} compacta />}
                      subtitulo={`${v.codigo} · ${v.conductor?.nombre ?? 'Sin conductor'}`}
                      meta={<span className="cifras font-semibold">{formatearCLP(v.pago_movil ?? 0)}</span>}
                      etiquetas={<InsigniaPagoViaje viaje={v} conMedio={false} />}
                    />
                  ))}
                </ListaFilas>
              )}
            </Seccion>
          </div>
        </>
      )}
      {resumen === undefined && <span className="sr-only">Cargando resumen…</span>}
    </div>
  )
}

/** "Buenos días, Andrea" según la hora; sin nombre, "Hola". */
function saludo(nombre: string | undefined): string {
  const hora = new Date().getHours()
  const parte = hora < 12 ? 'Buenos días' : hora < 20 ? 'Buenas tardes' : 'Buenas noches'
  const primero = nombre?.trim().split(/\s+/)[0]
  return primero ? `${parte}, ${primero}` : parte
}

/**
 * Comparación en palabras y en pesos ("$41 mil más que en noviembre a esta fecha"):
 * un porcentaje como "228,7 %" no le dice nada a quien no es contador.
 */
function ComparacionMes({ diferencia, mes, aEstaFecha }: { diferencia: number; mes: string; aEstaFecha: boolean }) {
  const sube = diferencia >= 0
  const Flecha = sube ? TrendingUp : TrendingDown
  const monto = formatearClpCompacto(Math.abs(diferencia))
  return (
    <span className={cn('inline-flex items-start gap-1.5 text-sm leading-snug font-medium', sube ? 'text-exito' : 'text-peligro')}>
      <Flecha aria-hidden="true" size={16} strokeWidth={2.2} className="mt-0.5 shrink-0" />
      <span>
        {diferencia === 0 ? 'Igual' : `${monto} ${sube ? 'más' : 'menos'}`} que {mes}
        {aEstaFecha && ' a esta fecha'}
      </span>
    </span>
  )
}

function contarPendientes(recientes: readonly { estado_pago: string }[] | undefined): number {
  return recientes?.filter((v) => v.estado_pago === 'pendiente').length ?? 0
}

function CargasDelMes({ resumen }: { resumen: ResumenMes | undefined }) {
  if (!resumen) return null
  const incompletas = resumen.alertas.cargas_incompletas.length
  return <>{incompletas > 0 ? plural(incompletas, 'carga incompleta', 'cargas incompletas') : 'Documentos al día'}</>
}

interface FilaAlerta {
  clave: string
  texto: string
  detalle?: string
  a: string
  Icono: typeof Fuel
}

function filasAlerta(r: ResumenMes, mes: string): FilaAlerta[] {
  const { viajes_sin_completar, cargas_incompletas, viajes_cobro_manual, pagos_pendientes_antiguos } = r.alertas
  const sinBoleta = cargas_incompletas.filter((c) => c.estado_documentos === 'falta_boleta' || c.estado_documentos === 'sin_documentos').length
  const sinComprobante = cargas_incompletas.filter(
    (c) => c.estado_documentos === 'falta_comprobante' || c.estado_documentos === 'sin_documentos',
  ).length
  const montoAntiguo = pagos_pendientes_antiguos.reduce((s, v) => s + (v.pago_movil ?? 0), 0)
  const filas: (FilaAlerta | null)[] = [
    viajes_sin_completar.length
      ? {
          clave: 'sin-completar',
          texto: `${plural(viajes_sin_completar.length, 'viaje', 'viajes')} sin completar de días anteriores`,
          a: '/admin/viajes?estado=programado',
          Icono: TriangleAlert,
        }
      : null,
    sinBoleta
      ? { clave: 'sin-boleta', texto: plural(sinBoleta, 'carga sin boleta', 'cargas sin boleta'), a: `/admin/combustible?mes=${mes}&documentos=falta_boleta`, Icono: Fuel }
      : null,
    sinComprobante
      ? {
          clave: 'sin-comprobante',
          texto: plural(sinComprobante, 'carga sin comprobante', 'cargas sin comprobante'),
          a: `/admin/combustible?mes=${mes}&documentos=falta_comprobante`,
          Icono: FileWarning,
        }
      : null,
    viajes_cobro_manual.length
      ? {
          clave: 'manual',
          texto: plural(viajes_cobro_manual.length, 'viaje de empresa con precio escrito a mano', 'viajes de empresa con precio escrito a mano'),
          a: `/admin/viajes?mes=${mes}&manual=1`,
          Icono: Hand,
        }
      : null,
    pagos_pendientes_antiguos.length
      ? {
          clave: 'antiguos',
          texto: `${plural(pagos_pendientes_antiguos.length, 'pago pendiente', 'pagos pendientes')} de más de ${DIAS_PAGO_ANTIGUO} días`,
          detalle: formatearCLP(montoAntiguo),
          a: '/admin/facturacion?pago=antiguos',
          Icono: HandCoins,
        }
      : null,
  ]
  return filas.filter((f): f is FilaAlerta => f !== null)
}

function totalAlertas(r: ResumenMes): number {
  return filasAlerta(r, r.periodo).length
}

function Alertas({ resumen, mes }: { resumen: ResumenMes; mes: string }) {
  const filas = filasAlerta(resumen, mes)
  if (filas.length === 0) {
    return (
      <EstadoVacio compacta icono={CircleCheck} concepto="exito" titulo="Todo en orden" descripcion="No hay pendientes que revisar este mes." />
    )
  }
  return (
    <ListaFilas aria-label="Alertas" className="-mx-2 shadow-none">
      {filas.map((f) => (
        <FilaLista
          key={f.clave}
          a={f.a}
          multilinea
          icono={<IconoFila icono={f.Icono} concepto="alerta" />}
          titulo={f.texto}
          subtitulo={f.detalle}
        />
      ))}
    </ListaFilas>
  )
}

function Seccion({
  titulo,
  contador,
  accion,
  children,
  className,
}: {
  titulo: string
  contador?: number
  accion?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <Tarjeta className={cn('flex min-w-0 flex-col p-5 sm:p-6', className)}>
      <div className="mb-2 flex min-h-tactil items-center justify-between gap-3">
        <h2 className="text-base font-semibold">
          {titulo}
          {contador !== undefined && <span className="text-texto-2"> ({contador})</span>}
        </h2>
        {accion}
      </div>
      {children}
    </Tarjeta>
  )
}

function Esqueleto({ filas }: { filas: number }) {
  return (
    <div className="flex flex-col gap-2" aria-hidden="true">
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="h-10 rounded-input bg-segmento motion-safe:animate-pulse" />
      ))}
    </div>
  )
}

