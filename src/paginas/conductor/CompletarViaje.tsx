import { ArrowRight, Route } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { puedeEditarViaje, sufijoSinConexion } from '@/componentes/conductor'
import { Aviso, Boton, BotonEnlace, EncabezadoPagina, EstadoVacio, Modal, notificar } from '@/componentes/ui'
import { FormularioCompletarViaje } from '@/componentes/viaje'
import { useViaje, type ViajeDetallado } from '@/datos/consultas'
import { completarViaje, type DatosCompletarViaje } from '@/datos/repositorio'
import { formatearCLP } from '@/lib/formato'
import { extraerComuna } from '@/lib/tarifas'

/** A3 · Completar viaje (también "Editar" de un viaje de hoy pendiente de pago). */
export function CompletarViaje() {
  const { id } = useParams()
  const viaje = useViaje(id)

  if (viaje === undefined)
    return (
      <div aria-busy="true" aria-label="Cargando viaje" className="flex flex-col gap-4">
        <div className="h-14 w-2/3 rounded-input bg-segmento motion-safe:animate-pulse" />
        <div className="h-96 rounded-tarjeta bg-segmento motion-safe:animate-pulse" />
      </div>
    )
  if (viaje === null)
    return (
      <EstadoVacio
        icono={Route}
        titulo="No encontramos este viaje"
        descripcion="Puede que se haya eliminado o que el enlace no sea correcto."
        accion={<BotonEnlace a="/app">Volver a Hoy</BotonEnlace>}
      />
    )
  return <Contenido viaje={viaje} />
}

function Contenido({ viaje }: { viaje: ViajeDetallado }) {
  const navegar = useNavigate()
  const [params] = useSearchParams()
  const [sucio, setSucio] = useState(false)
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const [guardado, setGuardado] = useState(false)
  const alCambiarSucio = useCallback((s: boolean) => setSucio(s), [])
  const editando = viaje.estado === 'completado'
  const volverA = params.get('desde') === 'mis-viajes' ? '/app/viajes' : editando ? `/app/viajes/${viaje.id}` : '/app'
  const titulo = editando ? 'Editar viaje' : 'Completar viaje'

  function volver() {
    if (sucio) setConfirmarSalida(true)
    else navegar(volverA)
  }

  async function guardar(datos: DatosCompletarViaje) {
    const resultado = await completarViaje(viaje.id, datos)
    setGuardado(true)
    const monto = formatearCLP(resultado.pago_movil ?? 0)
    const texto = editando
      ? `Viaje actualizado · ${monto}`
      : resultado.estado_pago === 'pagado'
        ? `Viaje guardado y pagado · ${monto}`
        : `Viaje guardado · ${monto}`
    notificar({
      texto: texto + sufijoSinConexion(),
      accion:
        resultado.medio_pago === 'transferencia' && resultado.estado_pago === 'pendiente'
          ? { texto: 'Subir comprobante', alPresionar: () => navegar(`/app/pagos/nuevo?viaje=${resultado.id}`) }
          : undefined,
    })
    navegar(params.get('desde') === 'mis-viajes' ? '/app/viajes' : editando ? `/app/viajes/${viaje.id}` : '/app')
  }

  const subtitulo = (
    <>
      <span className="cifras">{viaje.codigo}</span> · {viaje.nombre_pasajero}
      {/* La ruta va en el subtítulo para quedar alineada con el título (en móvil y escritorio) */}
      <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-texto">
        <span className="sr-only">Desde </span>
        <span className="truncate">{extraerComuna(viaje.origen) || viaje.origen}</span>
        <ArrowRight aria-hidden="true" size={16} strokeWidth={2} className="shrink-0 text-texto-2" />
        <span className="sr-only"> hasta </span>
        <span className="truncate">{extraerComuna(viaje.destino) || viaje.destino}</span>
      </span>
    </>
  )

  if (viaje.estado === 'cancelado' || (editando && !puedeEditarViaje(viaje) && !guardado)) {
    return (
      <div className="flex flex-col gap-6">
        <EncabezadoPagina titulo={titulo} subtitulo={subtitulo} volverA={`/app/viajes/${viaje.id}`} />
        <Aviso
          tono={viaje.estado === 'cancelado' ? 'peligro' : 'alerta'}
          accion={
            <BotonEnlace a={`/app/viajes/${viaje.id}`} variante="secundario" tamano="normal">
              Ver detalle
            </BotonEnlace>
          }
        >
          {viaje.estado === 'cancelado'
            ? 'Este viaje fue cancelado; no se puede completar.'
            : 'Para corregir este viaje, avisa al administrador.'}
        </Aviso>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina titulo={titulo} subtitulo={subtitulo} volverA={volver} />
      <FormularioCompletarViaje modo="completar" viaje={viaje} alGuardar={guardar} alCambiarSucio={alCambiarSucio} />
      <Modal
        abierto={confirmarSalida}
        alCerrar={() => setConfirmarSalida(false)}
        titulo="¿Salir sin guardar?"
        descripcion="Se perderán los datos ingresados."
        tamano="confirmacion"
        acciones={
          <>
            <Boton variante="secundario" onClick={() => setConfirmarSalida(false)}>
              Seguir aquí
            </Boton>
            <Boton variante="peligro-solido" onClick={() => navegar(volverA)}>
              Salir
            </Boton>
          </>
        }
      />
    </div>
  )
}
