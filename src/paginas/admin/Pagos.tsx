import { HandCoins, Plus } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { fechaTabla } from '@/componentes/combustible'
import { CLASE_ACCION_MES, CLASE_ACCION_PRINCIPAL } from '@/componentes/comunes/accionesEncabezado'
import { SelectFiltro } from '@/componentes/comunes/SelectFiltro'
import { BotonVerFoto } from '@/componentes/comunes/piezas'
import { DetallePago, RegistrarPagoAdmin } from '@/componentes/pagos'
import { Boton, EncabezadoPagina, EstadoVacio, SelectorMes, TablaResponsive, type ColumnaTabla } from '@/componentes/ui'
import { useEmpresas, usePagos, useViajes, type PagoDetallado } from '@/datos/consultas'
import { formatearCLP } from '@/lib/formato'
import { nombrePeriodo, parsearPeriodo, periodoActual } from '@/lib/periodo'
import { useEsTabla } from '@/hooks/useEsTabla'
import { useSesion } from '@/stores/sesion'

const SIN_EMPRESA = 'sin-empresa'

const nombreEmpresa = (p: PagoDetallado) =>
  p.empresa ? (p.empresa.tipo === 'particular' ? 'Particular' : p.empresa.nombre) : 'Particular'

/** Origen sin repetir el nombre de la empresa ("Banco Demo · Agroindustrial del Maipo" → "Banco Demo"). */
function origenSinEmpresa(p: PagoDetallado): string {
  const empresa = nombreEmpresa(p).toLowerCase()
  return p.origen
    .split(' · ')
    .filter((parte) => parte.trim() && !empresa.includes(parte.trim().toLowerCase()))
    .join(' · ')
}

const textoViajes = (p: PagoDetallado) => (p.viajes.length === 1 ? '1 viaje' : `${p.viajes.length} viajes`)

const comprobante = (p: PagoDetallado) =>
  p.comprobante_local ? (
    <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} role="presentation">
      <BotonVerFoto fotoId={p.comprobante_local} etiqueta="Ver" titulo={`Comprobante · ${p.numero_operacion || fechaTabla(p.fecha)}`} />
    </span>
  ) : (
    <span className="text-texto-2">Sin foto</span>
  )

const columnasTabla: ColumnaTabla<PagoDetallado>[] = [
  { clave: 'fecha', titulo: 'Fecha', prioridad: 1, celda: (p) => <span className="cifras">{fechaTabla(p.fecha)}</span> },
  {
    clave: 'empresa',
    titulo: 'Empresa / origen',
    prioridad: 1,
    celda: (p) => {
      const origen = origenSinEmpresa(p)
      return (
        <span>
          <span className="font-semibold">{nombreEmpresa(p)}</span>
          {origen && <span className="block text-xs text-texto-2">{origen}</span>}
        </span>
      )
    },
  },
  { clave: 'viajes', titulo: 'Viajes', prioridad: 1, celda: textoViajes },
  { clave: 'operacion', titulo: 'N.º operación', prioridad: 1, celda: (p) => <span className="cifras">{p.numero_operacion || '—'}</span> },
  { clave: 'comprobante', titulo: 'Comprobante', prioridad: 1, celda: comprobante },
  { clave: 'monto', titulo: 'Monto', prioridad: 1, alineacion: 'derecha', celda: (p) => <span className="cifras font-semibold">{formatearCLP(p.monto)}</span> },
]

const columnasMovil: ColumnaTabla<PagoDetallado>[] = [
  { clave: 'empresa', titulo: 'Empresa', prioridad: 1, celda: (p) => <span className="font-semibold">{nombreEmpresa(p)}</span> },
  {
    clave: 'detalle',
    titulo: 'Detalle',
    prioridad: 1,
    celda: (p) => [fechaTabla(p.fecha), textoViajes(p), origenSinEmpresa(p)].filter(Boolean).join(' · '),
  },
  { clave: 'monto', titulo: 'Monto', prioridad: 1, celda: (p) => <span className="cifras font-semibold">{formatearCLP(p.monto)}</span> },
]

/** C5 · Pagos recibidos (admin): lista por mes y empresa, detalle y registro de pagos. */
export function Pagos() {
  const usuario = useSesion((s) => s.usuario)
  const esTabla = useEsTabla()
  const [params, setParams] = useSearchParams()
  const mesParam = params.get('mes')
  const periodo = parsearPeriodo(mesParam) ? (mesParam as string) : periodoActual()
  const empresaFiltro = params.get('empresa') ?? ''
  const [abierto, setAbierto] = useState<string | null>(null)
  const empresas = useEmpresas()
  const pagos = usePagos({ periodo, empresaId: empresaFiltro && empresaFiltro !== SIN_EMPRESA ? empresaFiltro : undefined })
  // Viajes del mes pagados en efectivo al completarlos: no generan "pago recibido", pero sí cuentan como pagados
  const pagadosEnEfectivo = useViajes({
    periodo,
    estado: 'completado',
    estadoPago: 'pagado',
    empresaId: empresaFiltro && empresaFiltro !== SIN_EMPRESA ? empresaFiltro : undefined,
  })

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

  if (params.get('nuevo') && usuario)
    return (
      <RegistrarPagoAdmin
        usuarioId={usuario.id}
        empresaInicial={params.get('empresa')}
        viajesIniciales={params.get('viajes')?.split(',').filter(Boolean)}
        alTerminar={() => cambiar({ nuevo: null, viajes: null, empresa: null })}
      />
    )

  const filtrados = empresaFiltro === SIN_EMPRESA ? pagos?.filter((p) => !p.empresa_id || p.empresa?.tipo === 'particular') : pagos
  const total = filtrados?.reduce((s, p) => s + p.monto, 0) ?? 0
  const mes = nombrePeriodo(periodo).split(' ')[0]?.toLowerCase()
  const deViajesDelMes =
    filtrados?.reduce((s, p) => s + p.viajes.filter((v) => v.fecha.startsWith(periodo)).reduce((t, v) => t + (v.pago_movil ?? 0), 0), 0) ?? 0
  const efectivoDelMes =
    pagadosEnEfectivo?.filter((v) => v.medio_pago === 'efectivo').reduce((t, v) => t + (v.pago_movil ?? 0), 0) ?? 0
  const incluyeAnteriores = filtrados?.some((p) => p.viajes.some((v) => v.fecha < `${periodo}-01`)) ?? false

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina
        titulo="Pagos recibidos"
        subtitulo={nombrePeriodo(periodo)}
        acciones={
          <>
            <SelectorMes valor={periodo} alCambiar={(p) => cambiar({ mes: p === periodoActual() ? null : p })} compacto className={CLASE_ACCION_MES} />
            <Boton tamano="normal" className={CLASE_ACCION_PRINCIPAL} icono={<Plus aria-hidden="true" size={18} strokeWidth={2} />} onClick={() => cambiar({ nuevo: '1' })}>
              Registrar pago
            </Boton>
          </>
        }
      />
      <div className="sm:max-w-[280px]">
        <SelectFiltro
          etiqueta="Empresa"
          todos="Todas las empresas"
          valor={empresaFiltro}
          alCambiar={(v) => cambiar({ empresa: v })}
          opciones={[
            ...(empresas ?? []).filter((e) => e.tipo !== 'particular').map((e) => ({ valor: e.id, etiqueta: e.nombre })),
            { valor: SIN_EMPRESA, etiqueta: 'Particular' },
          ]}
        />
      </div>
      <div role="status" aria-live="polite" className="flex flex-wrap items-baseline gap-x-6 gap-y-1 rounded-tarjeta bg-superficie shadow-tarjeta px-4 py-3">
        <span className="text-sm text-texto-2">Recibido en {mes}</span>
        <span className="cifras text-xl font-bold">{formatearCLP(total)}</span>
        <span className="text-sm text-texto-2">{filtrados?.length === 1 ? '1 pago' : `${filtrados?.length ?? 0} pagos`}</span>
        {incluyeAnteriores && (
          <span className="w-full text-sm text-texto-2">
            Incluye pagos de viajes de meses anteriores · De viajes de {mes}: <span className="cifras font-semibold text-texto">{formatearCLP(deViajesDelMes)}</span>
          </span>
        )}
        {efectivoDelMes > 0 && (
          <span className="w-full text-sm text-texto-2">
            Además, <span className="cifras font-semibold text-texto">{formatearCLP(efectivoDelMes)}</span> de viajes de {mes} se cobraron en efectivo al completarlos (no requieren comprobante). Las dos cosas se suman como «pagado» en Cobros por empresa.
          </span>
        )}
      </div>
      <TablaResponsive
        tituloAccesible={`Pagos recibidos en ${nombrePeriodo(periodo)}`}
        columnas={esTabla ? columnasTabla : columnasMovil}
        filas={filtrados ?? []}
        cargando={filtrados === undefined}
        claveFila={(p) => p.id}
        alPresionarFila={(p) => setAbierto(p.id)}
        vacio={<EstadoVacio icono={HandCoins} concepto="dinero" titulo={`Sin pagos registrados en ${mes}`} descripcion="Registra los pagos que recibas de las empresas o pasajeros." />}
      />
      <DetallePago pagoId={abierto} alCerrar={() => setAbierto(null)} />
    </div>
  )
}
