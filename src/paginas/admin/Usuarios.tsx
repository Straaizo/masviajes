import { CarFront, Headset, Plus, ShieldCheck, Users } from 'lucide-react'
import { useState } from 'react'
import { ModalUsuario } from '@/componentes/admin/ModalUsuario'
import { Boton, EncabezadoPagina, EstadoVacio, Insignia, notificar, SelectorChips, TablaResponsive, type ColumnaTabla } from '@/componentes/ui'
import { useUsuarios, useVehiculos } from '@/datos/consultas'
import { asignarConductorHabitual, crearUsuario, editarUsuario } from '@/datos/repositorio'
import { ETIQUETAS_ROL } from '@/lib/etiquetas'
import { useSesion } from '@/stores/sesion'
import type { Rol, Usuario } from '@/tipos/modelo'

const ICONO_ROL = { admin: ShieldCheck, despachador: Headset, conductor: CarFront } as const

type Filtro = 'todos' | Rol
const FILTROS: readonly { valor: Filtro; etiqueta: string }[] = [
  { valor: 'todos', etiqueta: 'Todos' },
  { valor: 'conductor', etiqueta: 'Conductores' },
  { valor: 'despachador', etiqueta: 'Despachadores' },
  { valor: 'admin', etiqueta: 'Administradores' },
]

/** Usuarios (spec UX C10): filtro por rol, alta y edición. */
export function Usuarios() {
  const propio = useSesion((s) => s.usuario)
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const usuarios = useUsuarios(filtro === 'todos' ? {} : { rol: filtro })
  const vehiculos = useVehiculos()
  const [editando, setEditando] = useState<Usuario | 'nuevo' | null>(null)
  const usuarioEditado = editando !== 'nuevo' && editando !== null ? editando : undefined

  const columnas: ColumnaTabla<Usuario>[] = [
    { clave: 'nombre', titulo: 'Nombre', prioridad: 1, celda: (u) => <span className="font-semibold">{u.nombre}</span> },
    { clave: 'correo', titulo: 'Correo', prioridad: 1, celda: (u) => <span className="break-all">{u.correo}</span> },
    {
      clave: 'rol',
      titulo: 'Rol',
      prioridad: 1,
      celda: (u) => {
        const Icono = ICONO_ROL[u.rol]
        return (
          <Insignia tono="neutro" icono={<Icono aria-hidden="true" size={16} strokeWidth={2} />}>
            {ETIQUETAS_ROL[u.rol]}
          </Insignia>
        )
      },
    },
    { clave: 'rut', titulo: 'RUT', prioridad: 2, celda: (u) => <span className="whitespace-nowrap tabular-nums">{u.rut}</span> },
    {
      clave: 'telefono',
      titulo: 'Teléfono',
      prioridad: 2,
      celda: (u) => <span className="whitespace-nowrap tabular-nums">{u.telefono ?? '—'}</span>,
    },
    {
      clave: 'estado',
      titulo: 'Estado',
      prioridad: 1,
      celda: (u) => <Insignia tono={u.activo ? 'exito' : 'alerta'}>{u.activo ? 'Activo' : 'Inactivo'}</Insignia>,
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina
        titulo="Usuarios"
        subtitulo={usuarios ? `${usuarios.length} ${usuarios.length === 1 ? 'usuario' : 'usuarios'}` : undefined}
        acciones={
          <Boton tamano="normal" icono={<Plus aria-hidden="true" size={18} strokeWidth={2} />} onClick={() => setEditando('nuevo')} className="max-md:w-full">
            Nuevo usuario
          </Boton>
        }
      />
      <SelectorChips etiqueta="Filtrar por rol" ocultarEtiqueta variante="filtro" opciones={FILTROS} valor={filtro} alCambiar={setFiltro} />
      <TablaResponsive
        columnas={columnas}
        filas={usuarios ?? []}
        claveFila={(u) => u.id}
        alPresionarFila={(u) => setEditando(u)}
        cargando={usuarios === undefined}
        tituloAccesible="Usuarios de la empresa"
        vacio={<EstadoVacio icono={Users} titulo="No hay usuarios con este rol" />}
      />
      <ModalUsuario
        key={usuarioEditado?.id ?? 'nuevo'}
        abierto={editando !== null}
        usuario={usuarioEditado}
        propioId={propio?.id}
        vehiculos={vehiculos ?? []}
        alCerrar={() => setEditando(null)}
        alGuardar={async (datos, vehiculoId) => {
          const guardado = usuarioEditado ? await editarUsuario(usuarioEditado.id, datos) : await crearUsuario(datos)
          // Vehículo habitual: se asigna el elegido y se libera el anterior
          const anterior = (vehiculos ?? []).find((v) => v.conductor_habitual_id === guardado.id)
          if (anterior && anterior.id !== vehiculoId) await asignarConductorHabitual(anterior.id, null)
          if (vehiculoId && anterior?.id !== vehiculoId) await asignarConductorHabitual(vehiculoId, guardado.id)
          notificar({ texto: usuarioEditado ? 'Cambios guardados' : 'Usuario creado · clave inicial viajes123' })
          setEditando(null)
        }}
      />
    </div>
  )
}
