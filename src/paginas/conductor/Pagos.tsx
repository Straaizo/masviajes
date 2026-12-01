import { HandCoins, Upload } from 'lucide-react'
import { useState } from 'react'
import { fechaTabla } from '@/componentes/combustible'
import { TituloSeccion } from '@/componentes/comunes/piezas'
import { DetallePago } from '@/componentes/pagos'
import { Aviso, BotonEnlace, EncabezadoPagina, EstadoVacio, FilaLista, IconoFila, ListaFilas } from '@/componentes/ui'
import { usePagos, useViajesPendientesPago } from '@/datos/consultas'
import { formatearCLP } from '@/lib/formato'
import { fechaCorta, fechaDesdeIso, listaMeses } from '@/lib/periodo'
import { sumaPagoMovil } from '@/lib/pagos'
import { useSesion } from '@/stores/sesion'

/** A8 · Pagos recibidos del conductor: pendientes por cobrar y comprobantes subidos. */
export function Pagos() {
  const usuario = useSesion((s) => s.usuario)
  const pagos = usePagos({ registradoPor: usuario?.id })
  const pendientes = useViajesPendientesPago({ conductorId: usuario?.id })
  const [abierto, setAbierto] = useState<string | null>(null)
  const montoPendiente = pendientes ? sumaPagoMovil(pendientes) : 0

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina
        titulo="Cobros a pasajeros"
        subtitulo="Comprobantes de transferencias de tus pasajeros"
        acciones={
          <BotonEnlace a="/app/pagos/nuevo" tamano="normal" className="max-md:w-full" icono={<Upload aria-hidden="true" size={18} strokeWidth={2} />}>
            Subir comprobante
          </BotonEnlace>
        }
      />

      {pendientes && pendientes.length > 0 && (
        <Aviso tono="alerta" titulo={pendientes.length === 1 ? 'Tienes 1 viaje con pago pendiente' : `Tienes ${pendientes.length} viajes con pago pendiente`}>
          Suman <span className="cifras font-semibold">{formatearCLP(montoPendiente)}</span> en total ({listaMeses(pendientes.map((v) => v.fecha))}). Cuando el cliente te transfiera, sube el comprobante y elige qué viajes paga.
        </Aviso>
      )}

      <section aria-labelledby="titulo-comprobantes">
        <TituloSeccion id="titulo-comprobantes">Comprobantes subidos</TituloSeccion>
        {pagos === undefined ? (
          <ListaFilas aria-label="Comprobantes (cargando)">
            {Array.from({ length: 3 }, (_, i) => (
              <li key={i} className="flex min-h-20 flex-col justify-center gap-2 p-4">
                <span className="h-4 w-1/2 rounded bg-segmento motion-safe:animate-pulse" />
                <span className="h-3 w-1/3 rounded bg-segmento motion-safe:animate-pulse" />
              </li>
            ))}
          </ListaFilas>
        ) : pagos.length === 0 ? (
          <div className="rounded-tarjeta bg-superficie shadow-tarjeta">
            <EstadoVacio
              icono={HandCoins}
              concepto="dinero"
              titulo="Aún no subes comprobantes"
              descripcion="Cuando un cliente te transfiera, sube aquí el comprobante."
            />
          </div>
        ) : (
          <ListaFilas aria-label="Comprobantes subidos">
            {pagos.map((p) => (
              <FilaLista
                key={p.id}
                alPresionar={() => setAbierto(p.id)}
                icono={<IconoFila icono={HandCoins} concepto="dinero" />}
                titulo={
                  <span>
                    <span className="cifras">{formatearCLP(p.monto)}</span> · {fechaCorta(fechaDesdeIso(p.fecha))}
                  </span>
                }
                subtitulo={`${p.origen || 'Sin origen'} · ${p.viajes.length === 1 ? '1 viaje' : `${p.viajes.length} viajes`}`}
                meta={<span className="text-sm text-texto-2">{p.numero_operacion ? `N.º op. ${p.numero_operacion}` : fechaTabla(p.fecha)}</span>}
              />
            ))}
          </ListaFilas>
        )}
      </section>

      <DetallePago pagoId={abierto} alCerrar={() => setAbierto(null)} conductorId={usuario?.id} />
    </div>
  )
}
