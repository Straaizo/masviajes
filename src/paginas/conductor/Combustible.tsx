import { Fuel, TriangleAlert } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { cargaConPendiente, EstadoDocumentos } from '@/componentes/combustible'
import { TituloSeccion } from '@/componentes/comunes/piezas'
import { BotonEnlace, EncabezadoPagina, EstadoVacio, FilaLista, IconoFila, ListaFilas, SelectorMes } from '@/componentes/ui'
import { useCargas, usePeriodoCerrado } from '@/datos/consultas'
import { ETIQUETAS_COMBUSTIBLE } from '@/lib/etiquetas'
import { formatearCLP, formatearLitros, formatearPatente } from '@/lib/formato'
import { fechaCorta, fechaDesdeIso, nombrePeriodo, parsearPeriodo, periodoActual } from '@/lib/periodo'
import { useSesion } from '@/stores/sesion'

/** A7 · Combustible del conductor: total del mes, registrar carga y lista con estado de documentos. */
export function Combustible() {
  const usuario = useSesion((s) => s.usuario)
  const [params, setParams] = useSearchParams()
  const mesParam = params.get('mes')
  const periodo = parsearPeriodo(mesParam) ? (mesParam as string) : periodoActual()
  const cargas = useCargas({ conductorId: usuario?.id, periodo })
  // Mes con liquidación cerrada: las cargas se ven pero ya no se completan
  const cerrado = usePeriodoCerrado(usuario?.id, periodo) === true

  const total = cargas?.reduce((s, c) => s + c.monto, 0) ?? 0
  const litros = cargas?.reduce((s, c) => s + (c.litros ?? 0), 0) ?? 0
  const conFalta = cargas?.filter(cargaConPendiente).length ?? 0
  const mesTexto = nombrePeriodo(periodo).split(' ')[0]?.toLowerCase() ?? ''

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina
        titulo="Combustible"
        acciones={
          <SelectorMes
            compacto
            valor={periodo}
            alCambiar={(p) => setParams(p === periodoActual() ? {} : { mes: p }, { replace: true })}
            className="w-full md:w-72"
          />
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start [&>*]:min-w-0">
        <div className="flex flex-col gap-4 lg:sticky lg:top-24 lg:col-span-5">
          <section aria-label="Total del mes" className="sobre-oscuro rounded-tarjeta bg-tinta p-5 text-white lg:p-6">
            <p className="text-sm text-sobre-oscuro">Total de {nombrePeriodo(periodo).toLowerCase()}</p>
            {cargas === undefined ? (
              <span className="mt-2 block h-10 w-40 rounded bg-tinta-2 motion-safe:animate-pulse" aria-label="Cargando" />
            ) : (
              <p className="cifras mt-1 text-[32px] leading-10 font-bold text-combustible-oscuro lg:text-[40px] lg:leading-[48px]">
                {formatearCLP(total)}
              </p>
            )}
            <p className="mt-1 text-sm text-sobre-oscuro">
              {cargas?.length === 1 ? '1 carga' : `${cargas?.length ?? 0} cargas`} · {formatearLitros(litros)}
            </p>
            {conFalta > 0 && (
              <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-tinta-2 px-3 py-1 text-sm font-semibold text-logo-mas">
                <TriangleAlert aria-hidden="true" size={16} strokeWidth={2} />
                {conFalta === 1 ? '1 con documento pendiente' : `${conFalta} con documento pendiente`}
              </p>
            )}
          </section>
          <BotonEnlace a="/app/combustible/nueva" variante="combustible" anchoCompleto icono={<Fuel aria-hidden="true" size={20} strokeWidth={2} />}>
            Registrar carga
          </BotonEnlace>
        </div>

        <section aria-labelledby="titulo-cargas" className="lg:col-span-7">
          <TituloSeccion id="titulo-cargas">Cargas</TituloSeccion>
          {cargas === undefined ? (
            <ListaFilas aria-label="Cargas (cargando)">
              {Array.from({ length: 4 }, (_, i) => (
                <li key={i} className="flex min-h-20 flex-col justify-center gap-2 p-4">
                  <span className="h-4 w-2/3 rounded bg-segmento motion-safe:animate-pulse" />
                  <span className="h-3 w-1/3 rounded bg-segmento motion-safe:animate-pulse" />
                </li>
              ))}
            </ListaFilas>
          ) : cargas.length === 0 ? (
            <div className="rounded-tarjeta bg-superficie shadow-tarjeta">
              <EstadoVacio
                icono={Fuel}
                concepto="combustible"
                titulo={`Sin cargas en ${mesTexto}`}
                descripcion="Cuando cargues combustible, registra el monto y las fotos del comprobante y la boleta."
              />
            </div>
          ) : (
            <ListaFilas aria-label="Cargas del mes">
              {cargas.map((c) => {
                const pendiente = cargaConPendiente(c)
                return (
                  <FilaLista
                    key={c.id}
                    a={`/app/combustible/nueva?carga=${c.id}`}
                    icono={<IconoFila icono={Fuel} concepto="combustible" />}
                    titulo={`${fechaCorta(fechaDesdeIso(c.fecha))} · ${c.estacion || 'Sin estación'}`}
                    subtitulo={[
                      ETIQUETAS_COMBUSTIBLE[c.tipo_combustible],
                      c.litros ? formatearLitros(c.litros) : null,
                      c.vehiculo ? formatearPatente(c.vehiculo.patente) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    etiquetas={<EstadoDocumentos carga={c} />}
                    meta={
                      <span className="flex flex-col items-end gap-2">
                        <span className="cifras text-base font-semibold">{formatearCLP(c.monto)}</span>
                        {pendiente && !cerrado && (
                          <span className="hidden h-9 items-center rounded-input border border-borde px-3 text-sm font-semibold text-primario sm:inline-flex">
                            Completar
                          </span>
                        )}
                      </span>
                    }
                  />
                )
              })}
            </ListaFilas>
          )}
        </section>
      </div>
    </div>
  )
}
