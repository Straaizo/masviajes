import { CircleDollarSign, Clock, HandCoins, Plus, Wallet } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { fechaTabla } from '@/componentes/combustible'
import { TituloSeccion } from '@/componentes/comunes/piezas'
import { BotonExcel, construirLibroFacturacion, nombreArchivoFacturacion } from '@/componentes/liquidacion'
import { BarraSeleccion, Boton, ControlSegmentado, EncabezadoPagina, EstadoVacio, FilaLista, IconoFila, ListaFilas, TablaResponsive, TarjetaDato, type ColumnaTabla } from '@/componentes/ui'
import { InsigniaPagoViaje, RutaViaje } from '@/componentes/viaje'
import { usePagos, type FilaFacturacion, type ViajeDetallado } from '@/datos/consultas'
import { formatearCLP } from '@/lib/formato'
import { nombrePeriodo } from '@/lib/periodo'
import { DetallePago } from './DetallePago'

const columnas: ColumnaTabla<ViajeDetallado>[] = [
  { clave: 'ruta', titulo: 'Ruta', prioridad: 1, celda: (v) => <RutaViaje origen={v.origen} destino={v.destino} compacta /> },
  { clave: 'fecha', titulo: 'Fecha', prioridad: 1, celda: (v) => <span className="cifras">{fechaTabla(v.fecha)} · {v.nombre_pasajero}</span> },
  { clave: 'monto', titulo: 'Total del viaje', prioridad: 1, alineacion: 'derecha', celda: (v) => <span className="cifras font-semibold">{formatearCLP(v.pago_movil ?? 0)}</span> },
  { clave: 'pago', titulo: 'Pago', prioridad: 1, celda: (v) => <InsigniaPagoViaje viaje={v} conMedio={false} /> },
  { clave: 'codigo', titulo: 'Código', prioridad: 2, celda: (v) => <span className="cifras">{v.codigo}</span> },
]

export interface DetalleFacturacionEmpresaProps {
  fila: FilaFacturacion
  periodo: string
  alVolver: () => void
}

/** C4 · Facturación de una empresa en el mes: totales, viajes (pendientes/todos) con selección y pagos del mes. */
export function DetalleFacturacionEmpresa({ fila, periodo, alVolver }: DetalleFacturacionEmpresaProps) {
  const navegar = useNavigate()
  const pendientes = fila.viajes.filter((v) => v.estado_pago === 'pendiente')
  const [vista, setVista] = useState<'pendientes' | 'todos'>(pendientes.length ? 'pendientes' : 'todos')
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set())
  const [pagoAbierto, setPagoAbierto] = useState<string | null>(null)
  const pagos = usePagos({ empresaId: fila.empresa.id, periodo })
  const filas = vista === 'pendientes' ? pendientes : fila.viajes
  const elegidos = fila.viajes.filter((v) => seleccion.has(v.id))
  const sumaElegidos = elegidos.reduce((s, v) => s + (v.pago_movil ?? 0), 0)
  const nombre = fila.empresa.tipo === 'particular' ? 'Particular' : fila.empresa.nombre

  function registrarPago(viajes: string[] = []) {
    const q = new URLSearchParams({ nuevo: '1', empresa: fila.empresa.id })
    if (viajes.length) q.set('viajes', viajes.join(','))
    navegar(`/admin/pagos?${q.toString()}`)
  }

  return (
    <div className="flex flex-col gap-6 pb-24 lg:pb-0">
      <EncabezadoPagina
        titulo={nombre}
        subtitulo={nombrePeriodo(periodo)}
        volverA={alVolver}
        acciones={
          <>
            <BotonExcel
              nombreArchivo={nombreArchivoFacturacion(fila.empresa.nombre, periodo)}
              generar={() =>
                construirLibroFacturacion({
                  periodo,
                  empresa: fila.empresa.nombre,
                  viajes: fila.viajes,
                  resumen: [{ empresa: fila.empresa.nombre, cantidad: fila.cantidad, total: fila.total, pagado: fila.pagado, pendiente: fila.pendiente }],
                })
              }
              className="max-md:flex-1"
            />
            <Boton tamano="normal" icono={<Plus aria-hidden="true" size={18} strokeWidth={2} />} onClick={() => registrarPago([...seleccion])} className="max-md:flex-1">
              Registrar pago
            </Boton>
          </>
        }
      />
      <div className="grid grid-cols-3 gap-2 sm:gap-3 [&>*]:min-h-0 max-sm:[&>*]:p-3">
        <TarjetaDato etiqueta="Total" valor={formatearCLP(fila.total)} concepto="dinero" icono={<CircleDollarSign aria-hidden="true" size={18} strokeWidth={2} />} detalle={`${fila.cantidad} ${fila.cantidad === 1 ? 'viaje' : 'viajes'}`} />
        <TarjetaDato etiqueta="Cobrado" valor={formatearCLP(fila.pagado)} concepto="exito" icono={<Wallet aria-hidden="true" size={18} strokeWidth={2} />} detalle="De este mes" />
        <TarjetaDato etiqueta="Por cobrar" valor={formatearCLP(fila.pendiente)} concepto={fila.pendiente > 0 ? 'alerta' : 'neutro'} icono={<Clock aria-hidden="true" size={18} strokeWidth={2} />} detalle={`${pendientes.length} ${pendientes.length === 1 ? 'viaje' : 'viajes'}`} />
      </div>

      <section aria-labelledby="titulo-viajes-empresa" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titulo-viajes-empresa" className="text-lg font-bold">
            Viajes del mes
          </h2>
          <ControlSegmentado
            etiqueta="Viajes a mostrar"
            valor={vista}
            alCambiar={setVista}
            className="w-full sm:w-auto"
            opciones={[
              { valor: 'pendientes', etiqueta: `Pendientes (${pendientes.length})` },
              { valor: 'todos', etiqueta: `Todos (${fila.cantidad})` },
            ]}
          />
        </div>
        <TablaResponsive
          tituloAccesible={`Viajes de ${nombre} en ${nombrePeriodo(periodo)}`}
          columnas={columnas}
          filas={filas}
          claveFila={(v) => v.id}
          seleccionable={{
            seleccion,
            alCambiar: setSeleccion,
            etiquetaFila: (v) => `Seleccionar ${v.codigo}`,
            deshabilitada: (v) => v.estado_pago === 'pagado',
          }}
          vacio={<EstadoVacio icono={HandCoins} concepto="exito" titulo="No hay viajes pendientes" descripcion="Todos los viajes del mes están pagados." />}
        />
        <BarraSeleccion
          cantidad={seleccion.size}
          textoCantidad={(n) => (n === 1 ? '1 viaje seleccionado' : `${n} viajes seleccionados`)}
          resumen={<span className="cifras">{formatearCLP(sumaElegidos)}</span>}
          alLimpiar={() => setSeleccion(new Set())}
          acciones={
            <Boton tamano="normal" onClick={() => registrarPago([...seleccion])}>
              Registrar pago
            </Boton>
          }
        />
      </section>

      <section aria-labelledby="titulo-pagos-empresa">
        <TituloSeccion id="titulo-pagos-empresa">Pagos recibidos</TituloSeccion>
        {pagos && pagos.length > 0 ? (
          <ListaFilas aria-label="Pagos del mes">
            {pagos.map((p) => (
              <FilaLista
                key={p.id}
                alPresionar={() => setPagoAbierto(p.id)}
                icono={<IconoFila icono={HandCoins} concepto="dinero" />}
                titulo={<span className="cifras">{formatearCLP(p.monto)}</span>}
                subtitulo={`${fechaTabla(p.fecha)} · ${p.numero_operacion ? `N.º op. ${p.numero_operacion}` : p.origen || 'Sin origen'}`}
                meta={<span className="text-sm text-texto-2">{p.viajes.length === 1 ? '1 viaje' : `${p.viajes.length} viajes`}</span>}
              />
            ))}
          </ListaFilas>
        ) : (
          <p className="rounded-tarjeta bg-superficie shadow-tarjeta p-4 text-sm text-texto-2">Sin pagos registrados este mes.</p>
        )}
      </section>
      <DetallePago pagoId={pagoAbierto} alCerrar={() => setPagoAbierto(null)} />
    </div>
  )
}
