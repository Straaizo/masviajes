import { Ban, Camera, Clock, Copy, Fuel, Gauge, HandCoins, House, LayoutGrid, ListChecks, Menu, Pencil, Play, Plus, Route, Ticket, Trash2, User } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import {
  AreaTexto,
  Aviso,
  BarraAccionFija,
  BarraApilada,
  BarraCombustible,
  BarraSeleccion,
  Boton,
  BotonEnlace,
  CampoFoto,
  CampoNumero,
  CampoSelect,
  CampoTexto,
  Casilla,
  ChipPatente,
  ContenedorNotificaciones,
  ControlSegmentado,
  EncabezadoPagina,
  EstadoVacio,
  FilaLista,
  HojaInferior,
  IconoFila,
  IndicadorConexion,
  Insignia,
  InsigniaEstado,
  Interruptor,
  ListaDesglose,
  ListaFilas,
  Logo,
  MenuAcciones,
  Modal,
  NavInferior,
  notificar,
  PanelPestana,
  Pestanas,
  SelectorChips,
  SelectorDia,
  SelectorMes,
  Stepper,
  TablaResponsive,
  Tarjeta,
  TarjetaDato,
  type ColumnaTabla,
  type OrdenTabla,
} from '@/componentes/ui'
import { InsigniaPago, InsigniaViaje, LineaTiempoViaje, RutaViaje, TarjetaCalculoViaje } from '@/componentes/viaje'
import { CONFIGURACION_DEFECTO, tarifasSemilla } from '@/datos/semilla'
import { formatearCLP } from '@/lib/formato'
import { hoyIso, periodoActual } from '@/lib/periodo'
import { calcularCobroViaje } from '@/lib/tarifas'
import type { EstadoViaje, MedioPago, Tarifa } from '@/tipos/modelo'

const tarifaDemo = tarifasSemilla.find((t) => t.id === 't-maipo-oficina') as Tarifa
const ahoraDemo = new Date()
const haceMinutos = (m: number) => new Date(ahoraDemo.getTime() - m * 60_000).toISOString()

const opcionesTipo = [
  { valor: 'efectivo', etiqueta: 'Efectivo' },
  { valor: 'transferencia', etiqueta: 'Transferencia' },
  { valor: 'pendiente', etiqueta: 'Pendiente' },
] as const

const niveles = [
  { valor: '1/4', etiqueta: '1/4' },
  { valor: '3/8', etiqueta: '3/8' },
  { valor: '1/2', etiqueta: '1/2' },
  { valor: '5/8', etiqueta: '5/8' },
  { valor: 'lleno', etiqueta: 'Lleno' },
] as const

const combustibles = [
  { valor: '93', etiqueta: '93' },
  { valor: '95', etiqueta: '95' },
  { valor: '97', etiqueta: '97' },
  { valor: 'diesel', etiqueta: 'Diésel', descripcion: 'Petróleo' },
] as const

const filtros = [
  { valor: 'todos', etiqueta: 'Todos' },
  { valor: 'por_revisar', etiqueta: 'Por revisar' },
  { valor: 'aprobado', etiqueta: 'Aprobados' },
  { valor: 'rechazado', etiqueta: 'Rechazados' },
  { valor: 'en_curso', etiqueta: 'En curso' },
] as const

const vehiculos = [
  { valor: 'v1', etiqueta: 'Toyota Hilux', detalle: 'RTJK·45' },
  { valor: 'v2', etiqueta: 'Nissan Navara', detalle: 'PLWX·12' },
  { valor: 'v3', etiqueta: 'Peugeot Partner', detalle: 'KD·34·21' },
] as const

interface FilaViaje {
  id: string
  codigo: string
  ruta: string
  conductor: string
  km: number
  estado: EstadoViaje
}

const viajes: FilaViaje[] = [
  { id: '1', codigo: 'VJ-0142', ruta: 'Santiago → Rancagua', conductor: 'Juan Pérez', km: 87.4, estado: 'programado' },
  { id: '2', codigo: 'VJ-0143', ruta: 'Rancagua → Talca', conductor: 'María Soto', km: 172.1, estado: 'completado' },
  { id: '3', codigo: 'VJ-0144', ruta: 'Talca → Chillán', conductor: 'Pedro Rojas', km: 151, estado: 'cancelado' },
]

const columnas: ColumnaTabla<FilaViaje>[] = [
  { clave: 'codigo', titulo: 'Código', celda: (f) => f.codigo, prioridad: 2 },
  { clave: 'ruta', titulo: 'Ruta', celda: (f) => f.ruta, prioridad: 1 },
  { clave: 'conductor', titulo: 'Conductor', celda: (f) => f.conductor, prioridad: 1 },
  { clave: 'km', titulo: 'Km', celda: (f) => f.km.toLocaleString('es-CL'), alineacion: 'derecha', ordenable: true, prioridad: 1 },
  { clave: 'estado', titulo: 'Estado', celda: (f) => <InsigniaEstado estado={f.estado} />, prioridad: 1 },
]

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">{titulo}</h2>
      {children}
    </section>
  )
}

/** Documentación visual de los componentes base (solo en desarrollo: /dev/ui). */
export function CatalogoUi() {
  const [tipo, setTipo] = useState<MedioPago>('transferencia')
  const [nivel, setNivel] = useState<string | null>('1/2')
  const [combustible, setCombustible] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<string>('todos')
  const [tag, setTag] = useState(true)
  const [vehiculo, setVehiculo] = useState<string | null>(null)
  const [litros, setLitros] = useState<number | null>(38.2)
  const [precio, setPrecio] = useState<number | null>(1289)
  const [foto, setFoto] = useState<File | null>(null)
  const [fotoOdometro, setFotoOdometro] = useState<File | null>(null)
  const [modal, setModal] = useState<'confirmacion' | 'formulario' | 'hoja' | null>(null)
  const [orden, setOrden] = useState<OrdenTabla>({ clave: 'km', direccion: 'desc' })
  const [cargandoTabla, setCargandoTabla] = useState(false)
  const [pasajeros, setPasajeros] = useState(3)
  const [mes, setMes] = useState(periodoActual())
  const [dia, setDia] = useState(hoyIso())
  const [pestana, setPestana] = useState<'programados' | 'en_curso' | 'completados'>('programados')
  const [recordar, setRecordar] = useState(true)
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set())
  const [kmDemo, setKmDemo] = useState<number | null>(18.4)
  const [manualDemo, setManualDemo] = useState<number | null>(15000)
  const calculoDemo = calcularCobroViaje({ tarifa: tarifaDemo, config: CONFIGURACION_DEFECTO, km: kmDemo ?? 0, minutos: 32, peaje: 1850, estacionamiento: 0 })
  const calculoManual = calcularCobroViaje({ tarifa: null, config: CONFIGURACION_DEFECTO, km: 9.5, minutos: 30, peaje: 0, estacionamiento: 0, pago_movil_manual: manualDemo })

  const filasOrdenadas = [...viajes].sort((a, b) => (orden.direccion === 'asc' ? a.km - b.km : b.km - a.km))

  return (
    <main className="mx-auto flex max-w-[1120px] flex-col gap-10 px-5 pt-6 pb-40 lg:px-8">
      <EncabezadoPagina titulo="Catálogo de componentes" subtitulo="Documentación visual · src/componentes/ui" />

      <Seccion titulo="Boton y BotonEnlace">
        <div className="grid gap-3 sm:grid-cols-2">
          <Boton anchoCompleto icono={<Play size={20} aria-hidden="true" />}>Comenzar viaje</Boton>
          <Boton variante="secundario" anchoCompleto>Secundario</Boton>
          <Boton variante="combustible" anchoCompleto icono={<Fuel size={20} aria-hidden="true" />}>Guardar carga</Boton>
          <Boton variante="tag" anchoCompleto icono={<Plus size={20} aria-hidden="true" />}>Agregar pórtico</Boton>
          <Boton variante="peligro-solido" anchoCompleto>Rechazar viaje</Boton>
          <Boton cargando textoCargando="Guardando…" anchoCompleto>Guardar</Boton>
        </div>
        <div className="flex flex-wrap gap-2">
          <Boton tamano="normal" variante="fantasma" icono={<Plus size={18} aria-hidden="true" />}>Agregar TAG</Boton>
          <Boton variante="peligro" tamano="normal">Eliminar</Boton>
          <Boton soloIcono variante="secundario" aria-label="Tomar foto" icono={<Camera size={20} aria-hidden="true" />} />
          <Boton disabled tamano="normal">Deshabilitado</Boton>
          <BotonEnlace a="/dev/ui" tamano="normal" icono={<Play size={18} aria-hidden="true" />}>BotonEnlace</BotonEnlace>
          <BotonEnlace a="/dev/ui" tamano="normal" variante="secundario">Enlace secundario</BotonEnlace>
        </div>
      </Seccion>

      <Seccion titulo="Campos">
        <div className="grid gap-4 md:grid-cols-2">
          <CampoTexto etiqueta="Origen" placeholder="Santiago" />
          <CampoTexto etiqueta="Estación" opcional placeholder="Copec Ruta 5" />
          <CampoTexto
            etiqueta="Odómetro inicial"
            inputMode="numeric"
            defaultValue="84.312"
            ayuda="Precargado desde el vehículo"
            adorno={
              <CampoFoto variante="boton" etiqueta="Foto del odómetro" valor={fotoOdometro} alCambiar={setFotoOdometro} />
            }
          />
          <CampoTexto etiqueta="RUT o correo" error="Ingresa un RUT válido o un correo" defaultValue="12.345.678-0" />
          <CampoNumero etiqueta="Litros" unidad="L" decimales={1} valor={litros} alCambiar={setLitros} min={1} max={200} />
          <CampoNumero etiqueta="Precio por litro" prefijo="$" valor={precio} alCambiar={setPrecio} />
          <CampoSelect
            etiqueta="Vehículo"
            placeholder="Elige un vehículo"
            opciones={vehiculos}
            valor={vehiculo}
            alCambiar={setVehiculo}
            ayuda="Bajo lg abre una hoja inferior; desde lg, lista anclada"
          />
          <CampoSelect etiqueta="Vehículo (error)" opciones={vehiculos} valor={null} alCambiar={() => {}} error="Elige un vehículo" />
          <AreaTexto etiqueta="Observaciones" opcional maximo={500} placeholder="Algo que el administrador deba saber" />
          <AreaTexto etiqueta="Motivo del rechazo" error="Escribe el motivo" />
          <CampoFoto etiqueta="Foto de la boleta" valor={foto} alCambiar={setFoto} ayuda="Que se lean el total y la fecha" />
          <CampoFoto etiqueta="Foto de la boleta (error)" valor={null} alCambiar={() => {}} error="La foto pesa más de 10 MB." />
        </div>
      </Seccion>

      <Seccion titulo="ControlSegmentado, SelectorChips e Interruptor">
        <ControlSegmentado etiqueta="Medio de pago" opciones={opcionesTipo} valor={tipo} alCambiar={setTipo} />
        <SelectorChips etiqueta="Nivel de combustible" opciones={niveles} valor={nivel} alCambiar={setNivel} concepto="combustible" columnas={5} />
        <SelectorChips etiqueta="Tipo de combustible" opciones={combustibles} valor={combustible} alCambiar={setCombustible} columnas={4} error={combustible ? undefined : 'Elige el tipo de combustible'} />
        <SelectorChips etiqueta="Estado" ocultarEtiqueta variante="filtro" opciones={filtros} valor={filtro} alCambiar={setFiltro} />
        <Tarjeta className="flex flex-col divide-y divide-borde py-0">
          <Interruptor etiqueta="Registrar pórticos TAG" descripcion="Anota cada pórtico por el que pases" activo={tag} alCambiar={setTag} concepto="tag" />
          <Interruptor etiqueta="Recordar forma de pago" activo={false} alCambiar={() => {}} deshabilitado />
        </Tarjeta>
      </Seccion>

      <Seccion titulo="Boton compacto">
        <div className="flex flex-wrap gap-2">
          <Boton tamano="compacto" variante="secundario" icono={<Pencil size={18} aria-hidden="true" />}>Editar</Boton>
          <Boton tamano="compacto" variante="fantasma">Ver comprobante</Boton>
          <Boton tamano="compacto">Registrar pago</Boton>
        </div>
      </Seccion>

      <Seccion titulo="Stepper, SelectorMes y SelectorDia">
        <div className="grid gap-4 md:grid-cols-2">
          <Stepper etiqueta="N.º de pasajeros" valor={pasajeros} alCambiar={setPasajeros} min={1} max={15} etiquetaQuitar="Quitar un pasajero" etiquetaAgregar="Agregar un pasajero" />
          <Stepper etiqueta="Con error" valor={0} alCambiar={() => {}} min={0} error="Debe haber al menos 1 pasajero" />
          <SelectorMes valor={mes} alCambiar={setMes} />
          <SelectorMes valor={mes} alCambiar={setMes} compacto />
          <SelectorDia valor={dia} alCambiar={setDia} className="md:col-span-2" />
        </div>
      </Seccion>

      <Seccion titulo="Pestanas">
        <Pestanas
          id="catalogo-pestanas"
          etiqueta="Estado de los viajes"
          valor={pestana}
          alCambiar={setPestana}
          pestanas={[
            { valor: 'programados', etiqueta: 'Programados', contador: 4 },
            { valor: 'en_curso', etiqueta: 'En curso', contador: 1 },
            { valor: 'completados', etiqueta: 'Completados', contador: 12 },
          ]}
        />
        {(['programados', 'en_curso', 'completados'] as const).map((p) => (
          <PanelPestana key={p} id="catalogo-pestanas" valor={p} activo={pestana}>
            <Tarjeta>Contenido del panel {p}</Tarjeta>
          </PanelPestana>
        ))}
      </Seccion>

      <Seccion titulo="Casilla, MenuAcciones y BarraSeleccion">
        <Tarjeta className="flex flex-col py-1">
          <Casilla etiqueta="Recordarme" descripcion="En este dispositivo" marcada={recordar} alCambiar={setRecordar} />
          <Casilla etiqueta="Selección parcial" marcada={false} indeterminada alCambiar={() => {}} />
          <Casilla etiqueta="Deshabilitada" marcada deshabilitada alCambiar={() => {}} />
        </Tarjeta>
        <div className="flex items-center gap-3">
          <span className="text-sm text-texto-2">MenuAcciones (hoja inferior bajo sm, popover desde sm):</span>
          <MenuAcciones
            etiqueta="Acciones del viaje VJ-0142"
            acciones={[
              { texto: 'Editar', icono: Pencil, alPresionar: () => notificar({ texto: 'Editar' }) },
              { texto: 'Duplicar', icono: Copy, alPresionar: () => notificar({ texto: 'Viaje duplicado' }) },
              { texto: 'Marcar como pagado', icono: HandCoins, alPresionar: () => {}, deshabilitada: 'El viaje aún no está completado' },
              { texto: 'Cancelar viaje', icono: Ban, alPresionar: () => {}, peligro: true },
            ]}
          />
        </div>
        <BarraSeleccion
          cantidad={seleccion.size || 2}
          resumen={<span className="cifras">Suma $41.256</span>}
          alLimpiar={() => setSeleccion(new Set())}
          acciones={<Boton tamano="normal">Asociar pago</Boton>}
          className="max-lg:static"
        />
      </Seccion>

      <Seccion titulo="ListaDesglose">
        <div className="grid gap-3 md:grid-cols-2">
          <Tarjeta>
            <ListaDesglose
              filas={[
                { etiqueta: 'Total Servicios', valor: '$2.982.617' },
                { etiqueta: '10 % comisión', valor: '$298.262', sangria: true },
                { etiqueta: 'Combustible 02/10', valor: '$100.000', sangria: true, concepto: 'combustible' },
                { etiqueta: 'Peaje', valor: '$1.850', sangria: true, concepto: 'tag' },
                { etiqueta: 'Pendiente', valor: '$1.273.652', destacado: true },
              ]}
            />
          </Tarjeta>
          <Tarjeta variante="tinta">
            <ListaDesglose
              sobreOscuro
              filas={[
                { etiqueta: 'Bajada', valor: '$2.100' },
                { etiqueta: 'Minutos', valor: '$4.800', concepto: 'tiempo' },
                { etiqueta: 'Peaje', valor: '$1.850', concepto: 'tag' },
                { etiqueta: 'Pagado', valor: '$8.750', concepto: 'exito' },
                { etiqueta: 'Total', valor: '$8.750', destacado: true },
              ]}
            />
          </Tarjeta>
        </div>
      </Seccion>

      <Seccion titulo="NavInferior (destacado y contador)">
        <p className="text-sm text-texto-2">Solo visible bajo lg. Despachador con Nuevo viaje destacado; conductor con badge en Más.</p>
        <div className="relative h-24 overflow-hidden rounded-tarjeta border border-borde [transform:translateZ(0)] lg:hidden">
          <NavInferior
            etiqueta="Navegación de ejemplo del despachador"
            enlaces={[
              { a: '/dev/ui', etiqueta: 'Despacho', Icono: LayoutGrid, exacto: true },
              { a: '/dev/ui/nuevo', etiqueta: 'Nuevo viaje', Icono: Plus, destacado: true },
              { a: '/dev/ui/viajes', etiqueta: 'Viajes', Icono: ListChecks },
              { a: '/dev/ui/perfil', etiqueta: 'Perfil', Icono: User },
            ]}
          />
        </div>
        <div className="relative h-24 overflow-hidden rounded-tarjeta border border-borde [transform:translateZ(0)] lg:hidden">
          <NavInferior
            etiqueta="Navegación de ejemplo del conductor"
            enlaces={[
              { a: '/dev/ui/hoy', etiqueta: 'Hoy', Icono: House, exacto: true },
              { a: '/dev/ui/viajes', etiqueta: 'Mis viajes', Icono: Route },
              { a: '/dev/ui/combustible', etiqueta: 'Combustible', Icono: Fuel },
              { a: '/dev/ui/mas', etiqueta: 'Más', Icono: Menu, activoEn: ['/dev/ui'], contador: 4, descripcionContador: 'viajes con pago pendiente' },
            ]}
          />
        </div>
      </Seccion>

      <Seccion titulo="Modal y HojaInferior">
        <div className="flex flex-wrap gap-2">
          <Boton tamano="normal" variante="secundario" onClick={() => setModal('confirmacion')}>Confirmación</Boton>
          <Boton tamano="normal" variante="secundario" onClick={() => setModal('formulario')}>Formulario</Boton>
          <Boton tamano="normal" variante="secundario" onClick={() => setModal('hoja')}>Hoja inferior</Boton>
        </div>
        <Modal
          abierto={modal === 'confirmacion'}
          alCerrar={() => setModal(null)}
          titulo="¿Eliminar el pórtico?"
          descripcion="Podrás deshacerlo durante unos segundos."
          tamano="confirmacion"
          acciones={
            <>
              <Boton variante="secundario" onClick={() => setModal(null)}>Cancelar</Boton>
              <Boton
                variante="peligro-solido"
                onClick={() => {
                  setModal(null)
                  notificar({ texto: 'Pórtico eliminado', accion: { texto: 'Deshacer', alPresionar: () => notificar({ texto: 'Pórtico restaurado' }) } })
                }}
              >
                Eliminar
              </Boton>
            </>
          }
        />
        <Modal
          abierto={modal === 'formulario'}
          alCerrar={() => setModal(null)}
          titulo="Agregar pórtico"
          cerrarConFondo={false}
          acciones={
            <>
              <Boton variante="secundario" onClick={() => setModal(null)}>Cancelar</Boton>
              <Boton variante="tag" onClick={() => setModal(null)}>Agregar</Boton>
            </>
          }
        >
          <div className="flex flex-col gap-4">
            <CampoTexto etiqueta="Nombre del pórtico" placeholder="Pórtico Angostura" />
            <CampoNumero etiqueta="Monto" prefijo="$" valor={null} alCambiar={() => {}} />
          </div>
        </Modal>
        <HojaInferior
          abierto={modal === 'hoja'}
          alCerrar={() => setModal(null)}
          titulo="Filtros"
          acciones={
            <>
              <Boton variante="secundario" onClick={() => setFiltro('todos')}>Limpiar</Boton>
              <Boton onClick={() => setModal(null)}>Ver resultados</Boton>
            </>
          }
        >
          <SelectorChips etiqueta="Estado" opciones={filtros} valor={filtro} alCambiar={setFiltro} />
        </HojaInferior>
      </Seccion>

      <Seccion titulo="Aviso y Notificacion">
        <Aviso tono="combustible" titulo="Combustible bajo" accion={<BotonEnlace a="/dev/ui" variante="combustible" tamano="normal">Registrar carga</BotonEnlace>}>
          Quedan cerca de 1/4 de estanque. Registra una carga cuando puedas.
        </Aviso>
        <Aviso tono="alerta" titulo="Viaje pausado">Llevas 25 minutos en pausa.</Aviso>
        <Aviso tono="peligro" titulo="Revisa 2 campos">El odómetro final es menor que el inicial.</Aviso>
        <Aviso tono="exito">Viaje aprobado.</Aviso>
        <Aviso tono="info">Los datos se guardan en este teléfono.</Aviso>
        <div className="flex flex-wrap gap-2">
          <Boton tamano="normal" variante="secundario" onClick={() => notificar({ texto: 'Carga guardada' })}>Notificación simple</Boton>
          <Boton
            tamano="normal"
            variante="secundario"
            icono={<Trash2 size={18} aria-hidden="true" />}
            onClick={() => notificar({ texto: 'Pórtico eliminado', accion: { texto: 'Deshacer', alPresionar: () => {} } })}
          >
            Con "Deshacer"
          </Boton>
        </div>
      </Seccion>

      <Seccion titulo="IndicadorConexion">
        <div className="flex flex-wrap items-center gap-3">
          <IndicadorConexion posicion="enLinea" enLinea={false} pendientes={3} />
          <IndicadorConexion posicion="enLinea" enLinea={false} pendientes={0} />
          <IndicadorConexion posicion="enLinea" enLinea pendientes={3} sincronizando />
          <IndicadorConexion posicion="enLinea" enLinea pendientes={3} errorSincronizacion alReintentar={() => {}} />
          <span className="text-sm text-texto-2">(en línea sin pendientes no se muestra)</span>
        </div>
      </Seccion>

      <Seccion titulo="EncabezadoPagina">
        <Tarjeta className="flex flex-col gap-4">
          <EncabezadoPagina titulo="Nuevo viaje" volverA="/dev/ui" />
          <EncabezadoPagina
            titulo="Viajes"
            subtitulo="248 registros"
            acciones={<Boton tamano="normal" icono={<Plus size={18} aria-hidden="true" />}>Asignar viaje</Boton>}
          />
        </Tarjeta>
        <EncabezadoPagina variante="tinta" titulo="Viaje en curso" subtitulo="VJ-0142 · desde las 14:05" volverA={() => {}} className="rounded-tarjeta px-3" />
      </Seccion>

      <Seccion titulo="EstadoVacio">
        <div className="grid gap-3 md:grid-cols-2">
          <Tarjeta>
            <EstadoVacio
              icono={Route}
              concepto="tiempo"
              titulo="Aún no tienes viajes"
              descripcion="Cuando inicies tu primer viaje aparecerá aquí."
              accion={<BotonEnlace a="/dev/ui" tamano="normal">Iniciar viaje</BotonEnlace>}
            />
          </Tarjeta>
          <Tarjeta>
            <EstadoVacio compacta icono={Ticket} concepto="tag" titulo="Sin pórticos" descripcion="Agrega los pórticos por los que pases." />
          </Tarjeta>
        </div>
      </Seccion>

      <Seccion titulo="FilaLista">
        <ListaFilas aria-label="Últimos viajes">
          <FilaLista
            icono={<IconoFila icono={Route} concepto="tiempo" />}
            titulo="Santiago → Rancagua"
            subtitulo="VJ-0142 · 14:05"
            meta={<span className="cifras text-lg font-semibold">87 km</span>}
            etiquetas={<InsigniaEstado estado="programado" />}
            a="/dev/ui"
          />
          <FilaLista icono={<IconoFila icono={Fuel} concepto="combustible" />} titulo="Copec Ruta 5" subtitulo="38,2 L · Tarjeta flota" meta={<span className="cifras font-semibold">$49.240</span>} alPresionar={() => {}} />
          <FilaLista titulo="Fila sin acción" subtitulo="Solo lectura" />
        </ListaFilas>
      </Seccion>

      <Seccion titulo="TablaResponsive">
        <Boton tamano="normal" variante="secundario" className="self-start" onClick={() => setCargandoTabla((c) => !c)}>
          {cargandoTabla ? 'Ver datos' : 'Ver cargando'}
        </Boton>
        <TablaResponsive
          columnas={columnas}
          filas={filasOrdenadas}
          claveFila={(f) => f.id}
          tituloAccesible="Viajes"
          cargando={cargandoTabla}
          orden={orden}
          alOrdenar={(clave) => setOrden((o) => ({ clave, direccion: o.clave === clave && o.direccion === 'desc' ? 'asc' : 'desc' }))}
          enlaceFila={() => '/dev/ui'}
          paginacion={{ pagina: 1, tamanoPagina: 20, total: 3, alCambiar: () => {} }}
        />
        <TablaResponsive
          columnas={columnas}
          filas={[]}
          claveFila={(f) => f.id}
          tituloAccesible="Viajes vacíos"
          vacio={<EstadoVacio icono={Route} titulo="No hay viajes con estos filtros" />}
        />
        <p className="text-sm text-texto-2">Seleccionable, agrupada, con pie de totales y encabezado planilla:</p>
        <TablaResponsive
          columnas={columnas}
          filas={viajes}
          claveFila={(f) => f.id}
          tituloAccesible="Viajes seleccionables"
          seleccionable={{ seleccion, alCambiar: setSeleccion, etiquetaFila: (f) => `Seleccionar ${f.codigo}` }}
          agruparPor={(f) => (f.estado === 'completado' ? { clave: 'a', titulo: 'Jueves 26 de noviembre', total: '172,1 km' } : { clave: 'b', titulo: 'Viernes 27 de noviembre', total: '238,4 km' })}
          pieCeldas={{ codigo: 'Totales', km: '410,5' }}
          encabezadoTono="planilla"
        />
      </Seccion>

      <Seccion titulo="Tarjetas, datos y gráficos">
        <Tarjeta variante="tinta" className="flex flex-col gap-3">
          <Logo />
          <ChipPatente patente="RTJK45" />
          <BarraCombustible nivel={0.62} />
          <Boton tamano="normal" variante="secundario" className="self-start">Foco amarillo sobre tinta</Boton>
        </Tarjeta>
        <Tarjeta>
          <p className="mb-2 text-sm text-texto-2">BarraCombustible sobre claro</p>
          <BarraCombustible nivel={0.38} sobre="claro" />
        </Tarjeta>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <TarjetaDato etiqueta="Minutos" valor="90" unidad="min" concepto="tiempo" icono={<Clock size={18} />} />
          <TarjetaDato etiqueta="TAG" valor="$3.370" concepto="tag" icono={<Ticket size={18} />} detalle="2 pórticos" />
          <TarjetaDato etiqueta="Distancia" valor="87,4" unidad="km" concepto="km" icono={<Gauge size={18} />} />
          <TarjetaDato etiqueta="Combustible" valor="" concepto="combustible" icono={<Fuel size={18} />} cargando />
        </div>
        <Tarjeta>
          <BarraApilada
            segmentos={[
              { etiqueta: 'TAG', valor: 3370, concepto: 'tag' },
              { etiqueta: 'Combustible', valor: 41256, concepto: 'combustible' },
            ]}
          />
        </Tarjeta>
        <Tarjeta className="flex flex-col gap-3">
          <BarraApilada
            segmentos={[
              { etiqueta: 'Cobrado', valor: 1709000, concepto: 'exito' },
              { etiqueta: 'Por cobrar', valor: 1273652, concepto: 'alerta' },
            ]}
          />
          <div className="flex items-center gap-3 text-sm text-texto-2">
            mini:
            <BarraApilada
              mini
              segmentos={[
                { etiqueta: 'Pagado', valor: 3, concepto: 'exito' },
                { etiqueta: 'Pendiente', valor: 1, concepto: 'alerta' },
              ]}
            />
          </div>
        </Tarjeta>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <TarjetaDato etiqueta="Total servicios" valor="$2.982.617" concepto="dinero" />
          <TarjetaDato etiqueta="Por cobrar" valor="$1.273.652" variante="tinta" detalle="42 viajes" a="/dev/ui" />
          <TarjetaDato etiqueta="Cobrado" valor="$1.709.000" concepto="exito" />
        </div>
      </Seccion>

      <Seccion titulo="Insignias">
        <div className="flex flex-wrap gap-2">
          <Insignia tono="tag">TAG manual</Insignia>
          <Insignia tono="combustible">Sin boleta</Insignia>
          <InsigniaEstado estado="programado" />
          <InsigniaEstado estado="en_curso" />
          <InsigniaEstado estado="completado" />
          <InsigniaEstado estado="cancelado" />
        </div>
      </Seccion>

      <Seccion titulo="Dominio de viaje (src/componentes/viaje)">
        <div className="flex flex-wrap gap-2">
          <InsigniaViaje estado="programado" />
          <InsigniaViaje estado="en_curso" />
          <InsigniaViaje estado="completado" />
          <InsigniaViaje estado="cancelado" />
          <InsigniaPago estado="pagado" medio="efectivo" />
          <InsigniaPago estado="pendiente" medio="transferencia" />
          <InsigniaPago estado="pendiente" dias={34} />
          <InsigniaPago estado="parcial" faltante={7800} />
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <Tarjeta className="flex flex-col gap-3">
            <RutaViaje origen="Av. Apoquindo 4500, Las Condes" destino="Aeropuerto de Santiago, Pudahuel" horaInicio="10:32" horaFin="11:04" />
            <RutaViaje compacta origen="Av. Apoquindo 4500, Las Condes" destino="Aeropuerto de Santiago, Pudahuel" />
          </Tarjeta>
          <Tarjeta>
            <LineaTiempoViaje
              eventos={[
                { tipo: 'creado', fecha: haceMinutos(180), detalle: 'Desde despacho' },
                { tipo: 'iniciado', fecha: haceMinutos(60) },
                { tipo: 'terminado', fecha: haceMinutos(28) },
                { tipo: 'completado', fecha: haceMinutos(25) },
                { tipo: 'pagado', fecha: haceMinutos(5), detalle: `${formatearCLP(21998)} · Banco Demo` },
              ]}
            />
          </Tarjeta>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="flex flex-col gap-3">
            <CampoNumero etiqueta="Km (prueba en vivo)" unidad="km" decimales={1} valor={kmDemo} alCambiar={setKmDemo} />
            <TarjetaCalculoViaje calculo={calculoDemo} tarifa={tarifaDemo} km={kmDemo} minutos={32} rol="conductor" alEditarManual={() => notificar({ texto: 'Ingresar monto a mano' })} />
          </div>
          <TarjetaCalculoViaje
            calculo={calculoManual}
            tarifa={null}
            km={9.5}
            minutos={30}
            rol="conductor"
            manual={{ valor: manualDemo, alCambiar: setManualDemo }}
          />
          <TarjetaCalculoViaje calculo={calculoDemo} tarifa={tarifaDemo} km={kmDemo} minutos={32} rol="admin" modo="lectura" anterior={20500} />
        </div>
        <p className="text-sm text-texto-2">
          FormularioCompletarViaje lee Dexie: se prueba en las pantallas de completar viaje, nuevo viaje sin despacho y edición admin.
        </p>
      </Seccion>

      <Seccion titulo="BarraAccionFija">
        <p className="text-sm text-texto-2">Fija abajo en móvil; desde lg es el pie del formulario, alineado a la derecha.</p>
        <BarraAccionFija resumen={<span>Total <strong className="cifras">$41.256</strong></span>}>
          <Boton variante="secundario">Cancelar</Boton>
          <Boton variante="combustible">Guardar carga</Boton>
        </BarraAccionFija>
      </Seccion>

      <ContenedorNotificaciones sobre="barra" />
    </main>
  )
}
