import { useState } from 'react'
import { AreaTexto, Boton, Modal, notificar } from '@/componentes/ui'
import { cancelarViaje, ErrorNegocio, reactivarViaje } from '@/datos/repositorio'
import type { Viaje } from '@/tipos/modelo'

export interface ModalCancelarViajeProps {
  viaje: Pick<Viaje, 'id' | 'codigo'> | null
  alCerrar: () => void
  /** Después de cancelar (p. ej. volver al tablero) */
  alCancelado?: () => void
}

/** "¿Cancelar el viaje VJ-0145?" con motivo obligatorio y toast con "Deshacer" (spec UX B1). */
export function ModalCancelarViaje({ viaje, alCerrar, alCancelado }: ModalCancelarViajeProps) {
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState<string>()
  const [guardando, setGuardando] = useState(false)

  function cerrar() {
    setMotivo('')
    setError(undefined)
    alCerrar()
  }

  async function confirmar() {
    if (!viaje) return
    if (!motivo.trim()) {
      setError('Indica el motivo')
      return
    }
    setGuardando(true)
    try {
      await cancelarViaje(viaje.id, motivo)
      const { id } = viaje
      notificar({
        texto: 'Viaje cancelado',
        accion: {
          texto: 'Deshacer',
          alPresionar: () => {
            reactivarViaje(id).catch((e: unknown) => {
              console.error('No se pudo reactivar el viaje', e)
              notificar({ texto: 'No pudimos deshacer la cancelación. Intenta de nuevo.' })
            })
          },
        },
      })
      cerrar()
      alCancelado?.()
    } catch (e) {
      setError(e instanceof ErrorNegocio ? e.message : 'No pudimos cancelar el viaje. Intenta de nuevo.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal
      abierto={viaje !== null}
      alCerrar={cerrar}
      titulo={viaje ? `¿Cancelar el viaje ${viaje.codigo}?` : 'Cancelar viaje'}
      descripcion="El conductor verá el viaje como cancelado."
      tamano="confirmacion"
      cerrarConFondo={!motivo}
      acciones={
        <>
          <Boton variante="secundario" tamano="normal" onClick={cerrar}>
            Volver
          </Boton>
          <Boton variante="peligro-solido" tamano="normal" cargando={guardando} textoCargando="Cancelando…" onClick={confirmar}>
            Cancelar viaje
          </Boton>
        </>
      }
    >
      <AreaTexto
        etiqueta="Motivo"
        placeholder="Ej.: el cliente canceló"
        value={motivo}
        maximo={200}
        error={error}
        data-autofocus
        onChange={(e) => {
          setMotivo(e.target.value)
          if (error) setError(undefined)
        }}
      />
    </Modal>
  )
}
