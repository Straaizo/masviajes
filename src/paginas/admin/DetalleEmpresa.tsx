import { BadgeDollarSign, ChevronRight, Pencil, Plus, Power, PowerOff } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ModalEmpresa } from '@/componentes/admin/ModalEmpresa'
import { EditorTarifa } from '@/componentes/tarifas/EditorTarifa'
import { SimuladorTarifa } from '@/componentes/tarifas/SimuladorTarifa'
import { TarjetaTarifa } from '@/componentes/tarifas/TarjetaTarifa'
import { Aviso, Boton, EncabezadoPagina, EstadoVacio, HojaInferior, Insignia, notificar, Tarjeta, clasesEnlaceAccion } from '@/componentes/ui'
import { useConfiguracion, useEmpresa, useViajes, type EmpresaConTarifas } from '@/datos/consultas'
import {
  cambiarEstadoEmpresa,
  cambiarEstadoTarifa,
  crearTarifa,
  editarEmpresa,
  editarTarifa,
  type DatosTarifa,
} from '@/datos/repositorio'
import { ETIQUETAS_TIPO_EMPRESA } from '@/lib/etiquetas'
import { periodoActual } from '@/lib/periodo'
import type { Tarifa } from '@/tipos/modelo'

/** Detalle de empresa con CRUD de tarifas y simulador (spec UX C8 y §4.6). `?tarifa=nueva|<id>` abre el editor. */
export function DetalleEmpresa() {
  const { id } = useParams()
  const empresa = useEmpresa(id)
  const [params, setParams] = useSearchParams()
  const editando = params.get('tarifa')

  if (empresa === undefined) {
    return (
      <div className="flex flex-col gap-6" aria-busy="true">
        <EncabezadoPagina titulo="Empresa" volverA="/admin/empresas" />
        <div className="h-72 rounded-tarjeta bg-segmento motion-safe:animate-pulse" />
      </div>
    )
  }
  if (empresa === null) {
    return (
      <div className="flex flex-col gap-6">
        <EncabezadoPagina titulo="Empresa" volverA="/admin/empresas" />
        <Aviso tono="peligro" titulo="No encontramos la empresa">
          Vuelve a la lista de empresas.
        </Aviso>
      </div>
    )
  }

  const cerrarEditor = () =>
    setParams(
      (p) => {
        const sig = new URLSearchParams(p)
        sig.delete('tarifa')
        return sig
      },
      { replace: true },
    )

  if (editando) {
    const tarifa = editando === 'nueva' ? undefined : empresa.tarifas.find((t) => t.id === editando)
    return <VistaEditor empresa={empresa} tarifa={tarifa} alCerrar={cerrarEditor} />
  }
  return (
    <VistaDetalle
      empresa={empresa}
      alEditarTarifa={(tarifaId) => setParams((p) => new URLSearchParams({ ...Object.fromEntries(p), tarifa: tarifaId }))}
    />
  )
}

function VistaEditor({ empresa, tarifa, alCerrar }: { empresa: EmpresaConTarifas; tarifa?: Tarifa; alCerrar: () => void }) {
  async function guardar(datos: DatosTarifa) {
    if (tarifa) await editarTarifa(tarifa.id, datos)
    else await crearTarifa(datos)
    notificar({ texto: 'Tarifa guardada. Se aplicará a los viajes nuevos.' })
    alCerrar()
  }
  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina titulo={tarifa ? `Editar «${tarifa.nombre}»` : 'Nueva tarifa'} subtitulo={empresa.nombre} volverA={alCerrar} />
      <EditorTarifa
        tarifa={tarifa}
        empresa={empresa}
        otrasTarifas={empresa.tarifas.filter((t) => t.id !== tarifa?.id)}
        alGuardar={guardar}
        alCancelar={alCerrar}
      />
    </div>
  )
}

function VistaDetalle({ empresa, alEditarTarifa }: { empresa: EmpresaConTarifas; alEditarTarifa: (id: string) => void }) {
  const navegar = useNavigate()
  const config = useConfiguracion()
  const periodo = periodoActual()
  const viajesMes = useViajes({ periodo, empresaId: empresa.id, estado: 'completado' })
  const [editarDatos, setEditarDatos] = useState(false)
  const [simulando, setSimulando] = useState<Tarifa | null>(null)
  const sistema = empresa.tipo === 'particular'
  const pctDefecto = config?.comision_conductor_pct_defecto ?? 20
  const activas = empresa.tarifas.filter((t) => t.activa)

  async function alternarTarifa(t: Tarifa) {
    try {
      await cambiarEstadoTarifa(t.id, !t.activa)
      notificar({
        texto: t.activa ? 'Tarifa desactivada. Los viajes ya guardados no cambian.' : 'Tarifa activada',
        accion: { texto: 'Deshacer', alPresionar: () => void cambiarEstadoTarifa(t.id, t.activa).catch(console.error) },
      })
    } catch (e) {
      console.error('No se pudo cambiar la tarifa', e)
      notificar({ texto: 'No pudimos cambiar la tarifa. Intenta de nuevo.' })
    }
  }

  async function alternarEmpresa() {
    try {
      await cambiarEstadoEmpresa(empresa.id, !empresa.activa)
      notificar({ texto: empresa.activa ? 'Empresa desactivada. No aparecerá al crear viajes.' : 'Empresa activada' })
    } catch (e) {
      console.error('No se pudo cambiar la empresa', e)
      notificar({ texto: 'No pudimos cambiar la empresa. Intenta de nuevo.' })
    }
  }

  const datosContacto = [empresa.rut && `RUT ${empresa.rut}`, empresa.contacto && `Contacto: ${empresa.contacto}`, empresa.telefono].filter(
    (d): d is string => !!d,
  )

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina
        titulo={sistema ? 'Particular' : empresa.nombre}
        subtitulo={
          <span className="inline-flex flex-wrap items-center gap-2">
            <Insignia tono="neutro">{ETIQUETAS_TIPO_EMPRESA[empresa.tipo]}</Insignia>
            <Insignia tono={empresa.activa ? 'exito' : 'alerta'}>{empresa.activa ? 'Activa' : 'Inactiva'}</Insignia>
            {sistema && <Insignia tono="neutro">Del sistema</Insignia>}
          </span>
        }
        volverA="/admin/empresas"
        acciones={
          <>
            <Boton variante="secundario" tamano="normal" icono={<Pencil aria-hidden="true" size={18} strokeWidth={2} />} onClick={() => setEditarDatos(true)}>
              Editar empresa
            </Boton>
            {!sistema && (
              <Boton
                variante={empresa.activa ? 'peligro' : 'secundario'}
                tamano="normal"
                icono={empresa.activa ? <PowerOff aria-hidden="true" size={18} strokeWidth={2} /> : <Power aria-hidden="true" size={18} strokeWidth={2} />}
                onClick={alternarEmpresa}
              >
                {empresa.activa ? 'Desactivar' : 'Activar'}
              </Boton>
            )}
          </>
        }
      />
      {datosContacto.length > 0 && (
        <p className="-mt-3 flex flex-wrap gap-x-3 gap-y-1 text-sm text-texto-2">
          {datosContacto.map((d) => (
            <span key={d} className="whitespace-nowrap">
              {d}
            </span>
          ))}
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <section aria-labelledby="titulo-tarifas" className="flex min-w-0 flex-col gap-3 lg:col-span-7">
          <div className="flex min-h-tactil flex-wrap items-center justify-between gap-2">
            <h2 id="titulo-tarifas" className="text-lg font-bold">
              Tarifas ({empresa.tarifas.length})
            </h2>
            <Boton tamano="normal" icono={<Plus aria-hidden="true" size={18} strokeWidth={2} />} onClick={() => alEditarTarifa('nueva')}>
              Nueva tarifa
            </Boton>
          </div>
          {empresa.tarifas.length === 0 ? (
            <Tarjeta>
              <EstadoVacio
                icono={BadgeDollarSign}
                titulo="Esta empresa no tiene tarifas"
                descripcion="Sin tarifa, el precio de cada viaje se escribe a mano."
                accion={
                  <Boton icono={<Plus aria-hidden="true" size={20} strokeWidth={2} />} onClick={() => alEditarTarifa('nueva')}>
                    Nueva tarifa
                  </Boton>
                }
              />
            </Tarjeta>
          ) : (
            <ul className="flex flex-col gap-3">
              {[...activas, ...empresa.tarifas.filter((t) => !t.activa)].map((t) => (
                <li key={t.id}>
                  <TarjetaTarifa
                    tarifa={t}
                    pctDefecto={pctDefecto}
                    alEditar={() => alEditarTarifa(t.id)}
                    alCambiarEstado={() => void alternarTarifa(t)}
                    alSimular={() => setSimulando(t)}
                  />
                </li>
              ))}
            </ul>
          )}
          <Link
            to={`/admin/facturacion?mes=${periodo}&empresa=${empresa.id}`}
            className={clasesEnlaceAccion}
          >
            Viajes de este mes ({viajesMes?.length ?? 0}) · Ver en Cobros por empresa
            <ChevronRight aria-hidden="true" size={16} strokeWidth={2} />
          </Link>
        </section>

        {empresa.tarifas.length > 0 && (
          <aside aria-labelledby="titulo-simulador" className="hidden lg:sticky lg:top-24 lg:col-span-5 lg:block">
            <Tarjeta className="flex flex-col gap-4 p-5">
              <div>
                <h2 id="titulo-simulador" className="text-lg font-bold">
                  Simulador
                </h2>
                <p className="text-sm text-texto-2">Prueba cuánto se cobra y cuánto recibe el conductor.</p>
              </div>
              <SimuladorTarifa tarifas={empresa.tarifas} tarifaInicial={activas[0]?.id} />
            </Tarjeta>
          </aside>
        )}
      </div>

      <HojaInferior abierto={simulando !== null} alCerrar={() => setSimulando(null)} titulo={`Simular · ${simulando?.nombre ?? ''}`}>
        {simulando && <SimuladorTarifa key={simulando.id} tarifas={empresa.tarifas} tarifaInicial={simulando.id} />}
      </HojaInferior>

      <ModalEmpresa
        abierto={editarDatos}
        empresa={empresa}
        alCerrar={() => setEditarDatos(false)}
        alGuardar={async (datos) => {
          await editarEmpresa(empresa.id, datos)
          notificar({ texto: 'Cambios guardados' })
          setEditarDatos(false)
          navegar(`/admin/empresas/${empresa.id}`, { replace: true })
        }}
      />
    </div>
  )
}
