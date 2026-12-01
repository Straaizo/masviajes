import { Building2, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { ModalEmpresa } from '@/componentes/admin/ModalEmpresa'
import { Boton, EncabezadoPagina, EstadoVacio, Insignia, notificar, TablaResponsive, type ColumnaTabla } from '@/componentes/ui'
import { useEmpresasConTarifas, useViajes, type EmpresaConTarifas } from '@/datos/consultas'
import { crearEmpresa } from '@/datos/repositorio'
import { useEsTabla } from '@/hooks/useEsTabla'
import { ETIQUETAS_TIPO_EMPRESA } from '@/lib/etiquetas'
import { periodoActual } from '@/lib/periodo'

interface Fila extends EmpresaConTarifas {
  viajesMes: number
}

/** "2 variables" · "Fija por pasajero · 5 pasajeros" · "Variable · 2 variantes por pasajeros" */
function resumenTarifas(e: EmpresaConTarifas): string {
  const activas = e.tarifas.filter((t) => t.activa)
  if (activas.length === 0) return e.tipo === 'particular' ? 'Precio manual' : 'Sin tarifas activas'
  const fijas = activas.filter((t) => t.modelo === 'fija_pasajero')
  const variables = activas.filter((t) => t.modelo === 'variable')
  const partes: string[] = []
  if (variables.length) {
    const conRango = variables.filter((t) => t.modelo === 'variable' && (t.pasajeros_min !== null || t.pasajeros_max !== null))
    partes.push(
      conRango.length > 1
        ? `Variable · ${conRango.length} variantes por pasajeros`
        : variables.length === 1
          ? 'Variable'
          : `${variables.length} tarifas por km`,
    )
  }
  for (const f of fijas) if (f.modelo === 'fija_pasajero') partes.push(`Fija por pasajero · ${f.pasajeros.length} pasajeros`)
  return partes.join(' · ')
}

/** Empresas y tarifas (spec UX C8): lista con alta de empresa; PARTICULAR al final. */
export function Empresas() {
  const navegar = useNavigate()
  const esTabla = useEsTabla()
  const empresas = useEmpresasConTarifas()
  const viajes = useViajes({ periodo: periodoActual(), estado: 'completado' })
  const [nueva, setNueva] = useState(false)

  const filas = useMemo<Fila[] | undefined>(() => {
    if (!empresas) return undefined
    const conteo = new Map<string, number>()
    for (const v of viajes ?? []) conteo.set(v.empresa_id, (conteo.get(v.empresa_id) ?? 0) + 1)
    return empresas.map((e) => ({ ...e, viajesMes: conteo.get(e.id) ?? 0 }))
  }, [empresas, viajes])

  const columnas: ColumnaTabla<Fila>[] = [
    {
      clave: 'nombre',
      titulo: 'Empresa',
      prioridad: 1,
      celda: (e) => <span className="font-semibold">{e.tipo === 'particular' ? 'Particular' : e.nombre}</span>,
    },
    { clave: 'tarifas', titulo: 'Tarifas', prioridad: 1, celda: (e) => <span className="text-texto-2">{resumenTarifas(e)}</span> },
    {
      clave: 'viajes',
      titulo: 'Viajes del mes',
      prioridad: 1,
      alineacion: 'derecha',
      celda: (e) =>
        esTabla ? (
          <span className="cifras">{e.viajesMes}</span>
        ) : (
          <span className="text-sm whitespace-nowrap text-texto-2">
            <span className="cifras font-semibold text-texto">{e.viajesMes}</span> {e.viajesMes === 1 ? 'viaje' : 'viajes'}
          </span>
        ),
    },
    {
      clave: 'tipo',
      titulo: 'Tipo',
      prioridad: 1,
      celda: (e) =>
        e.tipo === 'particular' ? (
          <Insignia tono="neutro">Viajes sin empresa</Insignia>
        ) : (
          <Insignia tono="neutro">{ETIQUETAS_TIPO_EMPRESA[e.tipo]}</Insignia>
        ),
    },
    {
      clave: 'estado',
      titulo: 'Estado',
      prioridad: 1,
      // En móvil solo se marca la excepción ("Inactiva")
      celda: (e) => (e.activa ? esTabla ? <Insignia tono="exito">Activa</Insignia> : null : <Insignia tono="alerta">Inactiva</Insignia>),
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina
        titulo="Empresas y tarifas"
        subtitulo={filas ? `${filas.length} empresas` : undefined}
        acciones={
          <Boton tamano="normal" icono={<Plus aria-hidden="true" size={18} strokeWidth={2} />} onClick={() => setNueva(true)} className="max-md:w-full">
            Nueva empresa
          </Boton>
        }
      />
      <TablaResponsive
        columnas={columnas}
        filas={filas ?? []}
        claveFila={(e) => e.id}
        enlaceFila={(e) => `/admin/empresas/${e.id}`}
        cargando={filas === undefined}
        tituloAccesible="Empresas y sus tarifas"
        multilineaMovil
        vacio={<EstadoVacio icono={Building2} titulo="Aún no hay empresas" descripcion="Crea la primera para asignarle tarifas." />}
      />
      <ModalEmpresa
        abierto={nueva}
        alCerrar={() => setNueva(false)}
        alGuardar={async (datos) => {
          const empresa = await crearEmpresa(datos)
          notificar({ texto: 'Empresa creada. Agrégale una tarifa.' })
          setNueva(false)
          navegar(`/admin/empresas/${empresa.id}`)
        }}
      />
    </div>
  )
}
