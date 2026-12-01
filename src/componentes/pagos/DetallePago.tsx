import { Check, Link2, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { FotoDocumento, fechaTabla } from '@/componentes/combustible'
import { SelectFiltro } from '@/componentes/comunes/SelectFiltro'
import { Aviso, Boton, ListaDesglose, Modal, notificar } from '@/componentes/ui'
import { usePago, useViajesPendientesPago, type PagoDetallado } from '@/datos/consultas'
import { asociarPagoAEmpresa, asociarPagoAViajes, desasociarViajeDePago, eliminarPago, ErrorNegocio } from '@/datos/repositorio'
import { formatearCLP } from '@/lib/formato'
import { sugerirViajesParaPago } from '@/lib/pagos'
import { fechaCorta, fechaDesdeIso } from '@/lib/periodo'
import { extraerComuna } from '@/lib/tarifas'
import { CuadrePago } from './CuadrePago'
import { SelectorViajesPago } from './SelectorViajesPago'

export interface DetallePagoProps {
  pagoId: string | null
  alCerrar: () => void
  /** Admin: puede asociar más viajes (conductor: solo los suyos) */
  conductorId?: string
}

const ERROR_GENERICO = 'No pudimos guardar. Intenta de nuevo.'
const mensaje = (e: unknown) => (e instanceof ErrorNegocio ? e.message : ERROR_GENERICO)

/** Modal con el detalle de un pago: datos, comprobante, viajes asociados (quitar / asociar) y eliminar. */
export function DetallePago({ pagoId, alCerrar, conductorId }: DetallePagoProps) {
  const pago = usePago(pagoId ?? undefined)
  const abierto = pagoId !== null
  return (
    <Modal
      abierto={abierto}
      alCerrar={alCerrar}
      titulo={pago ? `Pago de ${formatearCLP(pago.monto)}` : 'Pago'}
      descripcion={pago ? `${fechaTabla(pago.fecha)} · ${pago.origen || 'Sin origen'}` : undefined}
      className="sm:max-w-[640px]"
    >
      {pago ? <Contenido pago={pago} alCerrar={alCerrar} conductorId={conductorId} /> : <div className="h-40 rounded-input bg-segmento motion-safe:animate-pulse" />}
    </Modal>
  )
}

function Contenido({ pago, alCerrar, conductorId }: { pago: PagoDetallado; alCerrar: () => void; conductorId?: string }) {
  const [asociando, setAsociando] = useState(false)
  const [confirmarEliminar, setConfirmarEliminar] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  async function quitar(viajeId: string, codigo: string) {
    setError(null)
    try {
      await desasociarViajeDePago(pago.id, viajeId)
      notificar({ texto: `${codigo} quitado del pago` })
    } catch (e) {
      setError(mensaje(e))
    }
  }

  async function eliminar() {
    setOcupado(true)
    try {
      await eliminarPago(pago.id)
      notificar({ texto: 'Pago eliminado · sus viajes volvieron a pendiente' })
      setConfirmarEliminar(false)
      alCerrar()
    } catch (e) {
      setError(mensaje(e))
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {error && <Aviso tono="peligro">{error}</Aviso>}
      <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
        <ListaDesglose
          filas={[
            { etiqueta: 'Empresa', valor: pago.empresa ? (pago.empresa.tipo === 'particular' ? 'Particular' : pago.empresa.nombre) : 'Sin empresa' },
            { etiqueta: 'N.º de operación', valor: pago.numero_operacion || '—' },
            { etiqueta: 'Registrado por', valor: pago.registrador?.nombre ?? '—' },
            {
              etiqueta: 'Viajes cubiertos',
              valor: `${pago.viajes.length === 1 ? '1 viaje' : `${pago.viajes.length} viajes`} · ${formatearCLP(pago.total_viajes)}`,
            },
            { etiqueta: 'Monto del pago', valor: formatearCLP(pago.monto), destacado: true },
          ]}
        />
        <FotoDocumento fotoId={pago.comprobante_local} alt={`Comprobante del pago ${pago.numero_operacion}`} className="h-44 sm:h-full" />
      </div>

      <section aria-labelledby="titulo-viajes-pago" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="titulo-viajes-pago" className="text-base font-semibold">
            Viajes asociados ({pago.viajes.length})
          </h3>
          {!asociando && (
            <Boton variante="fantasma" tamano="compacto" icono={<Link2 aria-hidden="true" size={18} strokeWidth={2} />} onClick={() => setAsociando(true)}>
              Asociar viajes
            </Boton>
          )}
        </div>
        {pago.viajes.length === 0 ? (
          <p className="text-sm text-texto-2">Este pago aún no tiene viajes asociados.</p>
        ) : (
          <ul className="divide-y divide-borde rounded-tarjeta border border-borde">
            {pago.viajes.map((v) => (
              <li key={v.id} className="flex items-center gap-3 py-1 pr-1 pl-4">
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block truncate font-semibold">
                    {fechaCorta(fechaDesdeIso(v.fecha))} · {extraerComuna(v.origen) || v.origen} → {extraerComuna(v.destino) || v.destino}
                  </span>
                  <span className="text-texto-2">{v.codigo}</span>
                </span>
                <span className="cifras text-sm font-semibold">{formatearCLP(v.pago_movil ?? 0)}</span>
                <Boton
                  soloIcono
                  variante="fantasma"
                  aria-label={`Quitar ${v.codigo} del pago`}
                  className="text-texto-2 hover:text-peligro"
                  icono={<X aria-hidden="true" size={18} strokeWidth={2} />}
                  onClick={() => void quitar(v.id, v.codigo)}
                />
              </li>
            ))}
          </ul>
        )}
        {asociando && (
          <AsociarViajes
            pago={pago}
            conductorId={conductorId}
            alTerminar={() => setAsociando(false)}
            alError={setError}
          />
        )}
      </section>

      <div className="flex justify-end border-t border-borde pt-4">
        <Boton variante="peligro" tamano="normal" icono={<Trash2 aria-hidden="true" size={18} strokeWidth={2} />} onClick={() => setConfirmarEliminar(true)}>
          Eliminar pago
        </Boton>
      </div>

      <Modal
        abierto={confirmarEliminar}
        alCerrar={() => setConfirmarEliminar(false)}
        tamano="confirmacion"
        titulo="¿Eliminar este pago?"
        descripcion="Los viajes asociados volverán a quedar pendientes de pago."
        acciones={
          <>
            <Boton variante="secundario" tamano="normal" onClick={() => setConfirmarEliminar(false)}>
              Cancelar
            </Boton>
            <Boton variante="peligro-solido" tamano="normal" cargando={ocupado} onClick={() => void eliminar()}>
              Eliminar pago
            </Boton>
          </>
        }
      />
    </div>
  )
}

function AsociarViajes({
  pago,
  conductorId,
  alTerminar,
  alError,
}: {
  pago: PagoDetallado
  conductorId?: string
  alTerminar: () => void
  alError: (m: string | null) => void
}) {
  const pendientes = useViajesPendientesPago({ empresaId: pago.empresa_id ?? undefined, conductorId })
  const [seleccion, setSeleccion] = useState<Set<string> | null>(null)
  const [empresaFiltro, setEmpresaFiltro] = useState('')
  const [guardando, setGuardando] = useState(false)
  const disponible = Math.max(0, pago.diferencia)
  const sugerida = pendientes ? new Set(sugerirViajesParaPago(disponible, pendientes).viaje_ids) : new Set<string>()
  const actual = seleccion ?? sugerida
  const suma = (pendientes ?? []).filter((v) => actual.has(v.id)).reduce((s, v) => s + (v.pago_movil ?? 0), 0)
  // Pago sin empresa: permite acotar por empresa; la lista se muestra del más reciente al más antiguo
  const empresas = [...new Map((pendientes ?? []).filter((v) => v.empresa).map((v) => [v.empresa!.id, v.empresa!])).values()]
  const visibles = [...(pendientes ?? [])].filter((v) => !empresaFiltro || v.empresa_id === empresaFiltro).reverse()

  async function guardar() {
    alError(null)
    setGuardando(true)
    try {
      const ids = [...actual]
      if (pago.empresa_id) await asociarPagoAEmpresa(pago.id, pago.empresa_id, ids)
      else await asociarPagoAViajes(pago.id, ids)
      notificar({ texto: ids.length === 1 ? '1 viaje quedó pagado' : `${ids.length} viajes quedaron pagados` })
      alTerminar()
    } catch (e) {
      alError(mensaje(e))
    } finally {
      setGuardando(false)
    }
  }

  if (!pendientes) return <div className="h-24 rounded-input bg-segmento motion-safe:animate-pulse" />
  if (pendientes.length === 0)
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-tarjeta bg-fondo p-4 text-sm">
        No hay viajes pendientes para asociar.
        <Boton variante="secundario" tamano="compacto" onClick={alTerminar}>
          Cerrar
        </Boton>
      </div>
    )

  return (
    <div className="flex flex-col gap-3 rounded-tarjeta bg-fondo p-3">
      <p className="text-sm text-texto-2">
        Marcamos los pendientes más antiguos que caben en lo que falta del pago ({formatearCLP(disponible)}). Revisa antes de guardar.
      </p>
      <CuadrePago montoPago={disponible} montoViajes={suma} />
      {!pago.empresa_id && empresas.length > 1 && (
        <SelectFiltro
          etiqueta="Empresa"
          todos="Todas las empresas"
          valor={empresaFiltro}
          alCambiar={setEmpresaFiltro}
          opciones={empresas.map((e) => ({ valor: e.id, etiqueta: e.tipo === 'particular' ? 'Particular' : e.nombre }))}
        />
      )}
      <SelectorViajesPago viajes={visibles} seleccion={actual} alCambiar={setSeleccion} etiqueta="Viajes pendientes para asociar" className="max-h-80 overflow-y-auto" />
      <div className="flex flex-wrap justify-end gap-2">
        <Boton variante="secundario" tamano="normal" onClick={alTerminar}>
          Cancelar
        </Boton>
        <Boton
          tamano="normal"
          cargando={guardando}
          disabled={actual.size === 0}
          icono={<Check aria-hidden="true" size={18} strokeWidth={2} />}
          onClick={() => void guardar()}
        >
          Asociar {actual.size === 1 ? '1 viaje' : `${actual.size} viajes`}
        </Boton>
      </div>
    </div>
  )
}
