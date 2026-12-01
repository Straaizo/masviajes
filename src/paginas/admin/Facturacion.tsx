import { Building2, Plus } from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { BotonExcel, construirLibroFacturacion, nombreArchivoFacturacion } from '@/componentes/liquidacion'
import { CLASE_ACCION_EXPORTAR, CLASE_ACCION_MES, CLASE_ACCION_PRINCIPAL } from '@/componentes/comunes/accionesEncabezado'
import { DetalleFacturacionEmpresa } from '@/componentes/pagos/DetalleFacturacionEmpresa'
import { Aviso, BarraApilada, Boton, EncabezadoPagina, EstadoVacio, SelectorMes, TablaResponsive, type ColumnaTabla } from '@/componentes/ui'
import { InsigniaPago } from '@/componentes/viaje'
import { useFacturacion, type FilaFacturacion } from '@/datos/consultas'
import { useEsTabla } from '@/hooks/useEsTabla'
import { formatearCLP } from '@/lib/formato'
import { nombrePeriodo, parsearPeriodo, periodoActual } from '@/lib/periodo'

const nombre = (f: FilaFacturacion) => (f.empresa.tipo === 'particular' ? 'Particular' : f.empresa.nombre)
const avance = (f: FilaFacturacion) => (f.total > 0 ? Math.round((f.pagado / f.total) * 100) : 0)

function Avance({ fila, conTexto }: { fila: FilaFacturacion; conTexto?: boolean }) {
  if (fila.pendiente <= 0) return <InsigniaPago estado="pagado" />
  // Móvil: solo el texto, para no restarle ancho al nombre de la empresa
  if (conTexto) return <span className="cifras text-xs whitespace-nowrap text-texto-2">{avance(fila)} % pagado</span>
  return (
    <span className="inline-flex items-center gap-2">
      <BarraApilada
        mini
        segmentos={[
          { etiqueta: 'Pagado', valor: fila.pagado, concepto: 'exito' },
          { etiqueta: 'Por cobrar', valor: fila.pendiente, concepto: 'neutro', vacio: true },
        ]}
      />
      <span className="cifras text-sm whitespace-nowrap text-texto-2">
        {avance(fila)} %
      </span>
    </span>
  )
}

const porCobrar = (f: FilaFacturacion) =>
  f.pendiente > 0 ? <span className="cifras font-semibold text-alerta">{formatearCLP(f.pendiente)}</span> : <span className="cifras text-texto-2">$0</span>

const columnasTabla: ColumnaTabla<FilaFacturacion>[] = [
  { clave: 'empresa', titulo: 'Empresa', prioridad: 1, celda: (f) => <span className="font-semibold">{nombre(f)}</span> },
  { clave: 'viajes', titulo: 'Viajes', prioridad: 1, alineacion: 'derecha', celda: (f) => <span className="cifras">{f.cantidad}</span> },
  { clave: 'total', titulo: 'Total', prioridad: 1, alineacion: 'derecha', celda: (f) => <span className="cifras">{formatearCLP(f.total)}</span> },
  { clave: 'pagado', titulo: 'Pagado', prioridad: 1, alineacion: 'derecha', celda: (f) => <span className={f.pagado > 0 ? 'cifras text-exito' : 'cifras text-texto-2'}>{formatearCLP(f.pagado)}</span> },
  { clave: 'pendiente', titulo: 'Por cobrar', prioridad: 1, alineacion: 'derecha', celda: porCobrar },
  { clave: 'avance', titulo: 'Avance', prioridad: 1, celda: (f) => <Avance fila={f} /> },
]

const columnasMovil: ColumnaTabla<FilaFacturacion>[] = [
  { clave: 'empresa', titulo: 'Empresa', prioridad: 1, celda: (f) => <span className="font-semibold">{nombre(f)}</span> },
  { clave: 'resumen', titulo: 'Viajes', prioridad: 1, celda: (f) => `${f.cantidad} ${f.cantidad === 1 ? 'viaje' : 'viajes'} · Total ${formatearCLP(f.total)}` },
  {
    clave: 'pendiente',
    titulo: 'Por cobrar',
    prioridad: 1,
    celda: (f) => (
      <span className="flex flex-col items-end leading-tight">
        {porCobrar(f)}
        <span className="text-xs font-normal text-texto-2">por cobrar</span>
      </span>
    ),
  },
  { clave: 'avance', titulo: 'Avance', prioridad: 1, enMeta: true, celda: (f) => <Avance fila={f} conTexto /> },
]

/** C4 · Facturación por empresa del mes (detalle con `?empresa=id`). */
export function Facturacion() {
  const navegar = useNavigate()
  const esTabla = useEsTabla()
  const [params, setParams] = useSearchParams()
  const mesParam = params.get('mes')
  const periodo = parsearPeriodo(mesParam) ? (mesParam as string) : periodoActual()
  const empresaId = params.get('empresa')
  // Primero quien más debe: es lo que la dueña busca al entrar
  const filasCrudas = useFacturacion(periodo)
  const filas = useMemo(() => filasCrudas && [...filasCrudas].sort((a, b) => b.pendiente - a.pendiente || b.total - a.total), [filasCrudas])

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
      { replace: false },
    )
  }

  if (empresaId && filas) {
    const fila = filas.find((f) => f.empresa.id === empresaId)
    if (fila) return <DetalleFacturacionEmpresa key={`${empresaId}-${periodo}`} fila={fila} periodo={periodo} alVolver={() => cambiar({ empresa: null })} />
    return (
      <div className="flex flex-col gap-6">
        <EncabezadoPagina titulo="Cobros por empresa" volverA={() => cambiar({ empresa: null })} />
        <Aviso tono="info">Esta empresa no tiene viajes facturables en {nombrePeriodo(periodo).toLowerCase()}.</Aviso>
      </div>
    )
  }

  const total = filas?.reduce((s, f) => s + f.total, 0) ?? 0
  const pagado = filas?.reduce((s, f) => s + f.pagado, 0) ?? 0
  const mes = nombrePeriodo(periodo).split(' ')[0]?.toLowerCase()

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina
        titulo="Cobros por empresa"
        subtitulo="Por empresa, viajes completados del mes"
        acciones={
          <>
            <SelectorMes valor={periodo} alCambiar={(p) => cambiar({ mes: p === periodoActual() ? null : p })} compacto className={CLASE_ACCION_MES} />
            <BotonExcel
              nombreArchivo={nombreArchivoFacturacion(null, periodo)}
              deshabilitado={!filas?.length}
              compactoEnMovil
              className={CLASE_ACCION_EXPORTAR}
              generar={() =>
                construirLibroFacturacion({
                  periodo,
                  empresa: null,
                  viajes: (filas ?? []).flatMap((f) => f.viajes),
                  resumen: (filas ?? []).map((f) => ({ empresa: f.empresa.nombre, cantidad: f.cantidad, total: f.total, pagado: f.pagado, pendiente: f.pendiente })),
                })
              }
            />
            <Boton tamano="normal" className={CLASE_ACCION_PRINCIPAL} icono={<Plus aria-hidden="true" size={18} strokeWidth={2} />} onClick={() => navegar('/admin/pagos?nuevo=1')}>
              Registrar pago
            </Boton>
          </>
        }
      />
      <section aria-label="Resumen de cobro" className="flex flex-col gap-4 rounded-tarjeta bg-superficie shadow-tarjeta p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <p className="text-sm text-texto-2">Total a cobrar en {mes}</p>
          <p className="cifras text-2xl font-bold">{formatearCLP(total)}</p>
        </div>
        <BarraApilada
          segmentos={[
            { etiqueta: 'Pagado', valor: pagado, concepto: 'exito' },
            { etiqueta: 'Por cobrar', valor: total - pagado, concepto: 'alerta' },
          ]}
        />
      </section>
      <TablaResponsive
        tituloAccesible={`Facturación por empresa de ${nombrePeriodo(periodo)}`}
        columnas={esTabla ? columnasTabla : columnasMovil}
        filas={filas ?? []}
        cargando={filas === undefined}
        claveFila={(f) => f.empresa.id}
        alPresionarFila={(f) => cambiar({ empresa: f.empresa.id })}
        vacio={<EstadoVacio icono={Building2} titulo={`Sin viajes facturables en ${mes}`} />}
      />
    </div>
  )
}
