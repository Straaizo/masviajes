import { Fuel } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { DetalleCarga, estadosCarga, fechaTabla, InsigniaDocumento } from '@/componentes/combustible'
import { CLASE_ACCION_EXPORTAR, CLASE_ACCION_MES } from '@/componentes/comunes/accionesEncabezado'
import { BarraFiltros } from '@/componentes/comunes/BarraFiltros'
import { FranjaTotales } from '@/componentes/comunes/FranjaTotales'
import { SelectFiltro } from '@/componentes/comunes/SelectFiltro'
import { BotonExcel, construirLibroSimple } from '@/componentes/liquidacion'
import { ChipPatente, EncabezadoPagina, EstadoVacio, Modal, SelectorChips, SelectorMes, TablaResponsive, type ColumnaTabla } from '@/componentes/ui'
import { useCarga, useCargas, useConductores, useVehiculos, type CargaDetallada } from '@/datos/consultas'
import { ETIQUETAS_COMBUSTIBLE, ETIQUETAS_DOCUMENTOS_CARGA } from '@/lib/etiquetas'
import { formatearCLP, formatearLitros, formatearPatente } from '@/lib/formato'
import { fechaCorta, fechaDesdeIso, nombrePeriodo, parsearPeriodo, periodoActual } from '@/lib/periodo'
import type { EstadoDocumentosCarga } from '@/tipos/modelo'
import { serieFecha } from '@/componentes/liquidacion'

type FiltroDocs = 'todas' | EstadoDocumentosCarga

const columnas: ColumnaTabla<CargaDetallada>[] = [
  { clave: 'fecha', titulo: 'Fecha', prioridad: 1, celda: (c) => <span className="cifras">{fechaTabla(c.fecha)}</span> },
  { clave: 'conductor', titulo: 'Conductor', prioridad: 1, celda: (c) => c.conductor?.nombre ?? '—' },
  { clave: 'monto', titulo: 'Monto', prioridad: 1, alineacion: 'derecha', celda: (c) => <span className="cifras font-semibold">{formatearCLP(c.monto)}</span> },
  { clave: 'comprobante', titulo: 'Comprobante', prioridad: 1, celda: (c) => <InsigniaDocumento tipo="comprobante" estado={estadosCarga(c).comprobante} /> },
  { clave: 'boleta', titulo: 'Boleta', prioridad: 1, celda: (c) => <InsigniaDocumento tipo="boleta" estado={estadosCarga(c).boleta} /> },
  { clave: 'vehiculo', titulo: 'Vehículo', prioridad: 2, celda: (c) => (c.vehiculo ? <ChipPatente compacto patente={c.vehiculo.patente} /> : '—') },
  { clave: 'estacion', titulo: 'Estación', prioridad: 2, celda: (c) => c.estacion || '—' },
  { clave: 'litros', titulo: 'Litros', prioridad: 2, alineacion: 'derecha', celda: (c) => <span className="cifras">{c.litros ? formatearLitros(c.litros) : '—'}</span> },
]

/** C6 · Combustible (admin): historial con documentos, filtros, totales y detalle de cada carga. */
export function Combustible() {
  const [params, setParams] = useSearchParams()
  const mesParam = params.get('mes')
  const periodo = parsearPeriodo(mesParam) ? (mesParam as string) : periodoActual()
  const conductorId = params.get('conductor') ?? ''
  const vehiculoId = params.get('vehiculo') ?? ''
  const docs = (params.get('docs') ?? params.get('documentos') ?? 'todas') as FiltroDocs
  const cargaId = params.get('carga')
  const todas = useCargas({ periodo, conductorId: conductorId || undefined, vehiculoId: vehiculoId || undefined })
  const conductores = useConductores(false)
  const vehiculos = useVehiculos()
  const carga = useCarga(cargaId ?? undefined)

  function cambiar(cambios: Record<string, string | null>) {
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

  const cuenta = (e: EstadoDocumentosCarga) => todas?.filter((c) => c.estado_documentos === e).length ?? 0
  const cargas = docs === 'todas' ? todas : todas?.filter((c) => c.estado_documentos === docs)
  const total = cargas?.reduce((s, c) => s + c.monto, 0) ?? 0
  const litros = cargas?.reduce((s, c) => s + (c.litros ?? 0), 0) ?? 0
  const mes = nombrePeriodo(periodo).split(' ')[0]?.toLowerCase()

  const generar = () =>
    construirLibroSimple([
      {
        nombre: 'Combustible',
        columnas: [
          { titulo: 'Fecha', tipo: 'fecha' },
          { titulo: 'Conductor', tipo: 'texto' },
          { titulo: 'Patente', tipo: 'texto', ancho: 11 },
          { titulo: 'Estación', tipo: 'texto', ancho: 26 },
          { titulo: 'Tipo', tipo: 'texto', ancho: 13 },
          { titulo: 'Litros', tipo: 'litros' },
          { titulo: 'Monto', tipo: 'clp' },
          { titulo: 'N.º operación', tipo: 'texto', ancho: 14 },
          { titulo: 'RUT emisor', tipo: 'texto', ancho: 14 },
          { titulo: 'Neto', tipo: 'clp' },
          { titulo: 'IVA', tipo: 'clp' },
          { titulo: 'Documentos', tipo: 'texto', ancho: 18 },
        ],
        filas: (cargas ?? []).map((c) => [
          serieFecha(c.fecha),
          c.conductor?.nombre ?? '',
          c.vehiculo ? formatearPatente(c.vehiculo.patente) : '',
          c.estacion,
          ETIQUETAS_COMBUSTIBLE[c.tipo_combustible],
          c.litros,
          c.monto,
          c.comprobante?.numero_operacion ?? '',
          c.boleta?.rut_emisor ?? '',
          c.boleta?.neto ?? null,
          c.boleta?.iva ?? null,
          ETIQUETAS_DOCUMENTOS_CARGA[c.estado_documentos],
        ]),
        totales: { 5: Math.round(litros * 10) / 10, 6: total },
      },
    ])

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina
        titulo="Combustible"
        subtitulo={cargas ? `${cargas.length === 1 ? '1 carga' : `${cargas.length} cargas`} · ${nombrePeriodo(periodo)}` : nombrePeriodo(periodo)}
        acciones={
          <>
            <SelectorMes valor={periodo} alCambiar={(p) => cambiar({ mes: p === periodoActual() ? null : p })} compacto className={CLASE_ACCION_MES} />
            <BotonExcel nombreArchivo={`combustible-${periodo}.xlsx`} generar={generar} deshabilitado={!cargas?.length} compactoEnMovil className={CLASE_ACCION_EXPORTAR} />
          </>
        }
      />
      <BarraFiltros
        activos={(conductorId ? 1 : 0) + (vehiculoId ? 1 : 0)}
        alLimpiar={() => cambiar({ conductor: null, vehiculo: null })}
        siempreVisible={
          <SelectorChips
            variante="filtro"
            etiqueta="Estado de documentos"
            ocultarEtiqueta
            valor={docs}
            alCambiar={(v) => cambiar({ docs: v === 'todas' ? null : v, documentos: null })}
            opciones={[
              { valor: 'todas', etiqueta: `Todas ${todas?.length ?? 0}` },
              { valor: 'completa', etiqueta: `Completas ${cuenta('completa')}` },
              { valor: 'falta_boleta', etiqueta: `Falta boleta ${cuenta('falta_boleta')}` },
              { valor: 'falta_comprobante', etiqueta: `Falta comprobante ${cuenta('falta_comprobante')}` },
            ]}
          />
        }
      >
        <SelectFiltro etiqueta="Conductor" valor={conductorId} alCambiar={(v) => cambiar({ conductor: v })} opciones={(conductores ?? []).map((u) => ({ valor: u.id, etiqueta: u.nombre }))} />
        <SelectFiltro
          etiqueta="Vehículo"
          valor={vehiculoId}
          alCambiar={(v) => cambiar({ vehiculo: v })}
          opciones={(vehiculos ?? []).map((x) => ({ valor: x.id, etiqueta: `${formatearPatente(x.patente)} · ${x.marca} ${x.modelo}` }))}
        />
      </BarraFiltros>
      <FranjaTotales
        datos={[
          { etiqueta: 'Total', valor: formatearCLP(total), tono: 'combustible' },
          { etiqueta: 'Litros', valor: formatearLitros(litros) },
          { etiqueta: 'Promedio', valor: litros > 0 ? `${formatearCLP(total / litros)}/L` : '—' },
        ]}
      />
      <TablaResponsive
        tituloAccesible={`Cargas de combustible de ${nombrePeriodo(periodo)}`}
        columnas={columnas}
        filas={cargas ?? []}
        cargando={cargas === undefined}
        claveFila={(c) => c.id}
        alPresionarFila={(c) => cambiar({ carga: c.id })}
        vacio={<EstadoVacio icono={Fuel} concepto="combustible" titulo={`Sin cargas en ${mes}`} />}
      />
      <Modal
        abierto={!!cargaId}
        alCerrar={() => cambiar({ carga: null })}
        titulo={carga ? `Carga del ${fechaCorta(fechaDesdeIso(carga.fecha))}` : 'Carga'}
        className="sm:max-w-[760px]"
      >
        {carga ? <DetalleCarga carga={carga} /> : carga === null ? <p className="text-sm text-texto-2">No encontramos esta carga.</p> : <div className="h-48 rounded-input bg-segmento motion-safe:animate-pulse" />}
      </Modal>
    </div>
  )
}
