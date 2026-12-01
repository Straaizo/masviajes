import { HandCoins, Plus, UserRound } from 'lucide-react'
import { EncabezadoPagina, FilaLista, IconoFila, Insignia, ListaFilas } from '@/componentes/ui'
import { useViajesPendientesPago } from '@/datos/consultas'
import { useSesion } from '@/stores/sesion'

/** Destino "Más" de la NavInferior (móvil): Pagos recibidos y Perfil. */
export function Mas() {
  const usuario = useSesion((s) => s.usuario)
  const pendientes = useViajesPendientesPago({ conductorId: usuario?.id })
  const n = pendientes?.length ?? 0
  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina titulo="Más" />
      <ListaFilas aria-label="Más opciones">
        <FilaLista
          a="/app/pagos"
          icono={<IconoFila icono={HandCoins} concepto="exito" />}
          multilinea
          titulo="Cobros a pasajeros"
          subtitulo="Anota los pagos en efectivo o sube la foto de la transferencia"
          etiquetas={n > 0 ? <Insignia tono="alerta">{`${n} por cobrar`}</Insignia> : undefined}
        />
        <FilaLista a="/app/perfil" icono={<IconoFila icono={UserRound} />} titulo="Perfil" subtitulo="Tus datos, tu vehículo y cerrar sesión" />
        <FilaLista a="/app/viajes/nuevo" icono={<IconoFila icono={Plus} concepto="tiempo" />} titulo="Registrar viaje directo" subtitulo="Un viaje que te pidieron sin pasar por despacho" />
      </ListaFilas>
    </div>
  )
}
