# +Viajes · Especificación UX/UI

Versión 1.0 · 27 de noviembre de 2026
Alcance: app del conductor (PWA) y panel del administrador. Este documento no cambia los tokens de `src/estilos/index.css`; diseña dentro de ellos.

---

## 0. Cómo leer este documento

- Los nombres de clases usan los tokens de `@theme` (`bg-tinta`, `text-tag`, `h-input`, `rounded-tarjeta`, etc.).
- Los wireframes ASCII son de **390 px** (móvil) y **1280 px** (escritorio). `[ ]` es botón, `( )` es chip o radio, `|___|` es input, `▓` es superficie tinta.
- Todo el microcopy está en español de Chile, tuteo, en sentence case (solo la primera letra en mayúscula). Los textos entre comillas son **exactos**.

---

## 1. Principios y patrones globales

### 1.1 Principios

1. **Una acción principal por pantalla.** Siempre está en azul `primario` (o naranjo `combustible` si la acción es de combustible) y en el mismo lugar: abajo en el móvil, arriba a la derecha o al final del formulario en escritorio.
2. **El color es el concepto.** Azul = tiempo y acciones; verde azulado = TAG; naranjo = combustible; tinta = vehículo y encabezados. Ningún otro uso (ver problemas 5.12 y 5.13).
3. **Cifras primero.** Lo que el usuario necesita leer de un vistazo (minutos, km, $) va en Space Grotesk, tabular, grande; la etiqueta va arriba en pequeño.
4. **Nunca se pierde un dato.** Todo se guarda localmente al instante; sin conexión se sigue trabajando y se sincroniza después. Las acciones destructivas se pueden deshacer.
5. **Escribir lo menos posible.** Valores por defecto (vehículo asignado, odómetro anterior, tipo de combustible del vehículo, forma de pago habitual), chips en vez de listas y teclado numérico cuando corresponde.
6. **Mismo contenido, distinto acomodo.** Teléfono y computador muestran la misma información y los mismos textos; solo cambia la distribución (columnas, navegación, posición de la barra de acciones).

### 1.2 Breakpoints

Se usan los de Tailwind por defecto, sin agregar nuevos:

| Nombre | Desde | Uso |
|---|---|---|
| (base) | 0 | Teléfono. Diseño de referencia a 390 px; debe funcionar desde 320 px. |
| `sm` | 640 px | Teléfono horizontal / tablet chica: grillas de 2 columnas más anchas. |
| `md` | 768 px | Tablet: admin pasa de tarjetas a tabla con scroll horizontal. |
| `lg` | 1024 px | **Cambio de navegación** en ambos roles (conductor: barra superior; admin: sidebar fijo). |
| `xl` | 1280 px | Escritorio de referencia: 2 columnas en conductor, 5 KPIs en una fila en admin. |

### 1.3 Anchos máximos y márgenes

| Contexto | Ancho máximo del contenido | Margen lateral |
|---|---|---|
| Conductor, pantallas de resumen (Inicio, Historial, Cargas, Perfil, Viaje en curso) | `max-w-[1120px]` centrado | 20 px (`px-5`) < lg · 32 px (`px-8`) ≥ lg |
| Conductor, formularios (Nuevo viaje, Registrar carga, Viaje finalizado) | `max-w-[640px]` centrado | igual |
| Ingreso | Hoja: `max-w-[440px]` | 24 px |
| Admin, contenido | `max-w-[1440px]` (problema 5.20) | 16 px < md · 24 px md · 32 px ≥ lg |
| Modales | `max-w-[480px]` (formulario) · `max-w-[400px]` (confirmación) | 16 px |

### 1.4 Escala de espaciado

Solo estos valores (múltiplos de 4): **4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48** (`1 2 3 4 5 6 8 10 12`).

- Entre campos de un formulario: 16 (`gap-4`).
- Entre secciones de una pantalla: 24 (`gap-6`); en escritorio 32 (`gap-8`).
- Padding de tarjeta: 16 (`p-4`); tarjeta tinta destacada: 20 (`p-5`); en escritorio 24 (`p-6`).
- Título de sección → contenido: 12 (`mb-3`).
- Grillas de tarjetas: 12 (`gap-3`) móvil, 16 (`gap-4`) escritorio.

### 1.5 Jerarquía tipográfica

| Rol | Fuente | Tamaño / interlineado | Peso | Clase sugerida |
|---|---|---|---|---|
| Hero (Ingreso) | Space Grotesk | 32/38 móvil · 40/46 lg | 700 | `text-[32px] leading-[38px] lg:text-[40px]` → crear `text-hero` (ver 5.3) |
| Cronómetro | Space Grotesk tabular | 44/48 móvil · 56/60 lg | 700 | `cifras text-[44px] lg:text-[56px]` |
| H1 de página | Space Grotesk | 24/32 móvil · 28/36 lg | 700 | `text-2xl lg:text-[28px]` |
| H2 de sección | Space Grotesk | 18/26 | 700 | `text-lg font-bold` |
| H3 / título de tarjeta | Space Grotesk | 16/24 | 600 | `text-base font-semibold font-titulo` |
| Cifra grande (KPI, total) | Space Grotesk tabular | 24/32 (KPI) · 32/40 (total calculado, costo total) | 700 | `cifras text-2xl` / `cifras text-[32px]` |
| Cifra mediana (mini-tarjetas, filas) | Space Grotesk tabular | 18/24 | 600 | `cifras text-lg font-semibold` |
| Cuerpo | Inter | 16/24 | 400 | `text-base` |
| Cuerpo secundario | Inter | 14/20 | 400 | `text-sm text-texto-2` |
| Etiqueta de campo | Inter | 14/20 | 500 | `text-sm font-medium text-etiqueta` |
| Micro (nav, insignias, ejes de gráfico) | Inter | 12/16 | 600 | `text-xs font-semibold` — **mínimo absoluto**, nunca para información crítica |

Reglas: nunca mayúsculas sostenidas salvo patente y códigos (`VJ-0142`); nunca menos de 12 px; las unidades (`km`, `L`, `min`) van en `text-sm text-texto-2` junto a la cifra, no dentro de ella.

### 1.6 App del conductor: adaptación a escritorio

```
< lg (teléfono)                          ≥ lg (computador)
┌──────────────────────┐                 ┌──────────────────────────────────────────────────────┐
│ contenido            │                 │ BarraSuperior 64px blanca: Logo · Inicio Historial    │
│                      │                 │ Cargas Perfil ······· IndicadorConexion · [▶ Iniciar] │
│                      │                 ├──────────────────────────────────────────────────────┤
│                      │                 │      max-w 1120, grid 12 col: 7 (principal) + 5      │
├──────────────────────┤                 │                                                      │
│ NavInferior 76px     │                 │                                                      │
└──────────────────────┘                 └──────────────────────────────────────────────────────┘
```

- `LayoutConductor` deja de limitar a 480 px (problema 5.1). Estructura:
  - `< lg`: `NavInferior` fija (como hoy) + contenido full width con `px-5`.
  - `≥ lg`: `NavInferior` oculta (`lg:hidden`); aparece `BarraSuperiorConductor` (sticky, `h-16`, `bg-superficie border-b border-borde`) con logo, los mismos 4 enlaces horizontales (icono 20 + texto 14 semibold, activo `text-primario` con subrayado 2 px `bg-primario`), a la derecha `IndicadorConexion` y un botón contextual: "Iniciar viaje" o "Volver al viaje" (si hay uno en curso). No se elige navegación lateral porque son solo 4 destinos y el ancho se aprovecha mejor para 2 columnas.
- **Pantallas de flujo** (Nuevo viaje, Viaje en curso, Registrar carga, Viaje finalizado) ocultan la `NavInferior` en móvil y muestran `EncabezadoPagina` con botón "Volver"; así la `BarraAccionFija` ocupa el borde inferior sin competir con la navegación (problema 5.2). Implementación: `handle: { flujo: true }` en la ruta y `useMatches()` en el layout.
- En escritorio la `BarraAccionFija` deja de ser fija: se vuelve el pie del formulario (`lg:static`, alineado a la derecha, botones `min-w-[240px]`). Excepción: Viaje en curso, donde las acciones viven en la columna derecha sticky.

### 1.7 Panel admin: adaptación a teléfono

- `≥ lg`: sidebar tinta fijo de 264 px (como hoy) + `BarraSuperiorAdmin` blanca de 64 px dentro de la columna de contenido (título de página a la izquierda; a la derecha selector de periodo cuando aplica, `IndicadorConexion`, menú de usuario con nombre y "Cerrar sesión").
- `< lg`: barra superior **tinta**, sticky, 56 px: botón menú (44×44) · título de la página actual (16 semibold blanco, truncado) · avatar. El menú se abre como **drawer** desde la izquierda (`w-[300px]`, `bg-tinta`, sobre un fondo `bg-tinta/60`), con foco atrapado, cierre con `Esc`, clic en el fondo o al navegar, y bloqueo del scroll del body (problema 5.17).
- Acciones de la cabecera de página ("Exportar Excel", "Asignar viaje"): en `< md` pasan a una fila bajo el título; "Asignar viaje" se mantiene visible (primario) y "Exportar Excel" pasa a botón de icono con `aria-label="Exportar Excel"`.
- **Tablas**: `< md` se renderizan como lista de `FilaLista` (tarjeta por registro, máx. 4 datos); `md`–`lg` tabla con scroll horizontal y primera columna sticky; `≥ lg` tabla completa. Ver `TablaResponsive` (2.12).
- Filtros: `≥ lg` en una fila sobre la tabla; `< lg` un botón "Filtros (n)" que abre `HojaInferior` con los mismos campos y botones "Limpiar" / "Ver resultados".

---

## 2. Componentes compartidos

Existentes (se mantienen, con los ajustes de la sección 5): `Boton`, `CampoTexto`, `ControlSegmentado`, `Tarjeta`, `TarjetaDato`, `Insignia`, `InsigniaEstado`, `ChipPatente`, `BarraCombustible`, `Logo`, `NavInferior`.

Estados comunes a todos los controles interactivos:

| Estado | Tratamiento |
|---|---|
| Hover (solo puntero fino) | Fondo un paso más oscuro/suave (`hover:bg-fondo`, `hover:bg-primario-hover`). Envolver en `@media (hover:hover)` para que no quede "pegado" en táctil. |
| Foco | Anillo 2 px sólido con offset 2 px. Sobre claro: `primario`. **Sobre tinta: `logo-mas` (#FBBF24)**, porque el azul sobre tinta da 2,7:1 (problema 5.4). |
| Deshabilitado | `opacity-50 cursor-not-allowed`, sin hover. Explicar por qué con texto de ayuda cuando no es obvio. |
| Error | Borde `peligro` 2 px + icono `CircleAlert` 16 + mensaje `text-sm text-peligro` bajo el campo. |
| Cargando | Spinner `LoaderCircle` 20 `animate-spin` reemplaza al icono; texto cambia a gerundio ("Guardando…"); `aria-busy="true"`; botón deshabilitado para evitar doble envío. |
| Vacío | `EstadoVacio` (2.8). |

### 2.1 `Boton` (ajuste) y `BotonEnlace` (nuevo)

```ts
// Agregar a BotonProps
cargando?: boolean            // muestra spinner, deshabilita y pone aria-busy
textoCargando?: string        // "Guardando…"
// Nueva variante
variante: ... | 'peligro-solido'   // bg-peligro text-white, para confirmar eliminar/rechazar

// Nuevo: mismo estilo, renderiza <Link>
<BotonEnlace a="/app/viaje/nuevo" variante="primario" icono={<Play/>}>Iniciar viaje</BotonEnlace>
```
Reemplaza los `Link` con clases copiadas de `Inicio.tsx:71-82` y `PaginaError.tsx:15-20`.

### 2.2 `Interruptor`

```ts
interface InterruptorProps {
  etiqueta: string               // "Registrar pórticos TAG"
  descripcion?: string           // "Anota cada pórtico por el que pases"
  activo: boolean
  alCambiar: (activo: boolean) => void
  deshabilitado?: boolean
  concepto?: 'tiempo' | 'tag' | 'combustible'   // color del riel activo; default tiempo
}
```
- `<button role="switch" aria-checked>`; la fila completa (etiqueta + descripción + riel) es el área táctil, mín. 56 px de alto.
- Riel 52×32, perilla 28 blanca; inactivo `bg-borde-input`; activo color del concepto.
- Texto de estado no se muestra (el riel basta), pero `aria-describedby` apunta a la descripción.

### 2.3 `SelectorChips`

```ts
interface SelectorChipsProps<T extends string> {
  etiqueta: string                          // "Nivel de combustible"
  opciones: readonly { valor: T; etiqueta: string; descripcion?: string }[]
  valor: T | null                           // selección única
  alCambiar: (valor: T) => void
  concepto?: Concepto                        // color del chip seleccionado
  error?: string
  columnas?: number                          // fuerza grilla (p. ej. 5 para niveles, 4 para 93/95/97/Diésel)
}
```
- Semántica `role="radiogroup"` con `role="radio" aria-checked`, flechas izquierda/derecha mueven selección, `Tab` entra/sale (roving tabindex).
- Chip: alto 44 (`h-tactil`), radio 12, `border border-borde-input bg-superficie text-texto font-semibold`; seleccionado: `bg-{concepto}-suave border-{concepto} border-2 text-{concepto}` + icono `Check` 16 a la izquierda (el color no es la única señal).
- Variante filtro (`SelectorChips multiple={false} variante="filtro"`): radio `rounded-full`, scroll horizontal sin barra en móvil (`overflow-x-auto snap-x`), seleccionado `bg-tinta text-white`.

### 2.4 `CampoSelect`

```ts
interface CampoSelectProps<T extends string> {
  etiqueta: string
  opciones: readonly { valor: T; etiqueta: string; detalle?: string }[]
  valor: T | null
  alCambiar: (valor: T) => void
  placeholder?: string       // "Elige un vehículo"
  error?: string
  ayuda?: string
}
```
- `< lg`: se ve como `CampoTexto` (52 px, chevron `ChevronDown` a la derecha) y al tocar abre `HojaInferior` con lista de opciones (filas 56 px, `detalle` en `text-sm text-texto-2`, check en la elegida). Con más de 8 opciones agrega buscador arriba.
- `≥ lg`: popover anclado (combobox ARIA: `role="combobox" aria-expanded aria-controls`, lista `role="listbox"`), navegación con flechas, `Enter` elige, `Esc` cierra.
- Usar `<select>` nativo solo en filtros simples del admin (estado), estilizado con `appearance-none`.

### 2.5 `AreaTexto`

```ts
type AreaTextoProps = ComponentProps<'textarea'> & {
  etiqueta: string
  error?: string
  ayuda?: string
  maximo?: number      // muestra contador "38/500"
  opcional?: boolean   // agrega " (opcional)" a la etiqueta en text-texto-2
}
```
Mín. 96 px de alto (3 líneas), autoajuste hasta 240 px, radio 12, mismos bordes y foco que `CampoTexto`. El contador pasa a `text-peligro` al superar el máximo y se anuncia con `aria-live="polite"` solo al llegar al 90%.

### 2.6 `Modal` y `HojaInferior`

```ts
interface ModalProps {
  abierto: boolean
  alCerrar: () => void
  titulo: string
  descripcion?: string
  children: ReactNode
  acciones?: ReactNode              // pie con botones
  tamano?: 'confirmacion' | 'formulario'
  cerrarConFondo?: boolean          // default true; false si hay datos sin guardar
}
// HojaInferior = mismas props; Modal la usa automáticamente < sm
```
- Se construye sobre `<dialog>` nativo (`showModal()`): foco atrapado, `Esc` cierra, fondo `::backdrop` `bg-tinta/60`. El foco inicial va al primer campo (formulario) o al botón seguro (confirmación: "Cancelar").
- `< sm` se renderiza como **hoja inferior**: radio superior 28 (`rounded-t-hoja`), asa 36×4 `bg-borde-input` centrada, alto máx. 90dvh, pie de acciones pegado abajo con `pb-[env(safe-area-inset-bottom)]`. Se puede cerrar arrastrando el asa hacia abajo (> 80 px).
- `≥ sm`: modal centrado, radio 16 (`rounded-tarjeta`), padding 24, título H2.
- Al cerrar, el foco vuelve al elemento que lo abrió.
- Si el formulario tiene cambios y se intenta cerrar: confirmación inline "¿Descartar el pórtico?" con "Seguir editando" / "Descartar".

### 2.7 `EncabezadoPagina`

```ts
interface EncabezadoPaginaProps {
  titulo: string
  subtitulo?: string            // fecha, código, contador
  volverA?: string | (() => void) // muestra botón ← "Volver"
  acciones?: ReactNode          // derecha (escritorio) / bajo el título (< md en admin)
  variante?: 'clara' | 'tinta'  // tinta para Viaje en curso
}
```
- Botón volver: `ArrowLeft` 24 en área 44×44, `aria-label="Volver"`; en escritorio muestra texto "Volver".
- El `titulo` siempre es el `<h1>` de la página y actualiza `document.title` como "Nuevo viaje · +Viajes".
- Móvil: alto mín. 56, sticky solo en pantallas de flujo.

### 2.8 `EstadoVacio`

```ts
interface EstadoVacioProps {
  icono: LucideIcon
  titulo: string            // "Aún no tienes viajes"
  descripcion?: string
  accion?: ReactNode        // BotonEnlace
  concepto?: Concepto       // color del círculo del icono
}
```
Centrado, icono 24 en círculo 56 `bg-{concepto}-suave`, título 16 semibold, descripción 14 `text-texto-2` máx. 320 px, acción debajo. Variante `compacta` (dentro de una tarjeta, horizontal, sin acción grande).

### 2.9 `IndicadorConexion`

```ts
interface IndicadorConexionProps {
  enLinea: boolean
  pendientes: number         // registros en Dexie sin sincronizar
  sincronizando?: boolean
  alReintentar?: () => void
}
```
| Estado | Texto | Estilo |
|---|---|---|
| En línea, 0 pendientes | (no se muestra) | — |
| En línea, sincronizando | "Sincronizando 3 registros…" | `bg-primario-suave text-primario`, icono `RefreshCw` girando |
| Sin conexión | "Sin conexión · 3 registros pendientes" (si 0: "Sin conexión · tus registros se guardan en el teléfono") | `bg-alerta-suave text-alerta`, icono `CloudOff` |
| Error de sincronización | "No pudimos sincronizar · Reintentar" | `bg-peligro-suave text-peligro`, botón texto "Reintentar" |
| Recién sincronizado | "Todo sincronizado" (3 s y desaparece) | `bg-exito-suave text-exito`, icono `CloudCheck` |

- Móvil: pastilla de 32 px de alto, `text-xs font-semibold`, **fija justo encima de la NavInferior o de la BarraAccionFija** (centrada, `bottom: calc(nav + 8px)`), no tapa contenido porque el layout suma 40 px de padding inferior cuando está visible.
- Escritorio: dentro de la barra superior, a la izquierda del botón contextual.
- `role="status" aria-live="polite"`; solo se anuncia cuando cambia de estado, no cada vez que cambia el número.

### 2.10 `BarraAccionFija`

```ts
interface BarraAccionFijaProps {
  children: ReactNode           // 1 o 2 botones
  resumen?: ReactNode           // opcional: línea sobre los botones (p. ej. "Total $41.256")
  fijaEnEscritorio?: boolean    // default false
}
```
- Móvil: `fixed inset-x-0 bottom-0 bg-superficie border-t border-borde px-5 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]`, sombra superior suave `shadow-[0_-4px_12px_rgb(15_23_42/0.06)]`. Con dos botones: grilla `grid-cols-[1fr_2fr]` (secundario a la izquierda, principal a la derecha).
- El contenido de la página recibe `pb-[calc(56px+24px+env(safe-area-inset-bottom))]` para que nada quede oculto.
- Cuando el teclado está abierto (`visualViewport.height` < 70% de `innerHeight`), la barra se oculta para no tapar el campo activo; el formulario se envía igual con "Ir" del teclado.
- `≥ lg`: `static`, sin borde, alineada a la derecha, al final del formulario.

### 2.11 `FilaLista`

```ts
interface FilaListaProps {
  icono?: ReactNode             // cuadro 40×40 radio 10 con color de concepto
  titulo: ReactNode             // "Santiago → Rancagua"
  subtitulo?: ReactNode         // "VJ-0142 · 14:05"
  meta?: ReactNode              // derecha: cifra o insignia
  etiquetas?: ReactNode         // fila de Insignias bajo el subtítulo
  a?: string                    // si existe, toda la fila es <Link>
  alPresionar?: () => void
}
```
Alto mín. 64, padding 16, separador `border-b border-borde` entre filas dentro de una `Tarjeta` con `p-0`. Hover `bg-fondo`; foco con anillo interior (`outline-offset-[-2px]`). Si es enlace, chevron `ChevronRight` 20 `text-texto-2` al final.

### 2.12 `TablaResponsive`

```ts
interface ColumnaTabla<T> {
  clave: string
  titulo: string
  celda: (fila: T) => ReactNode
  alineacion?: 'izquierda' | 'derecha'   // cifras siempre a la derecha
  ordenable?: boolean
  prioridad: 1 | 2 | 3                   // 1 = visible en tarjeta móvil
}
interface TablaResponsiveProps<T> {
  columnas: ColumnaTabla<T>[]
  filas: T[]
  claveFila: (fila: T) => string
  alPresionarFila?: (fila: T) => void
  cargando?: boolean
  vacio?: ReactNode                        // EstadoVacio
  tituloAccesible: string                  // <caption class="sr-only">
  orden?: { clave: string; direccion: 'asc' | 'desc' }
  alOrdenar?: (clave: string) => void
}
```
- `≥ md`: `<table>` real. Encabezado 40 px `bg-fondo text-xs font-semibold text-texto-2`; filas 56 px; cifras `cifras text-right`; hover de fila `bg-fondo`; fila clicable con `cursor-pointer` y un enlace real en la primera celda (accesible por teclado). Orden con `aria-sort` y botón en el encabezado.
- `md`–`lg`: contenedor `overflow-x-auto` con primera columna `sticky left-0 bg-superficie` y sombra a la derecha cuando hay scroll.
- `< md`: una `FilaLista` por registro usando columnas de prioridad 1 (título, subtítulo, meta, etiquetas).
- Cargando: 5 filas esqueleto (`bg-segmento animate-pulse`, respetar `prefers-reduced-motion`).
- Paginación: "Mostrando 1–20 de 248" + botones "Anterior" / "Siguiente" (44 px). Nada de scroll infinito en admin.

### 2.13 `CampoFoto`

```ts
interface CampoFotoProps {
  etiqueta: string              // "Foto de la boleta"
  valor: File | string | null   // File local o URL subida
  alCambiar: (archivo: File | null) => void
  opcional?: boolean
  error?: string
  ayuda?: string                // "Que se lean el total y la fecha"
  variante?: 'bloque' | 'boton' // 'boton' = icono 44×44 como adorno de CampoTexto (odómetro)
}
```
- Usa `<input type="file" accept="image/*" capture="environment">` oculto; en escritorio sin `capture` (abre el selector de archivos) y acepta arrastrar y soltar.
- Variante `bloque` vacía: zona 96 px, borde discontinuo `border-borde-input`, icono `Camera` 24 + "Tomar foto" (móvil) / "Subir foto o arrastrar aquí" (escritorio).
- Con foto: miniatura 64×64 radio 12 + nombre/peso + botones "Cambiar" y "Quitar" (`aria-label="Quitar foto de la boleta"`).
- Comprimir en cliente a máx. 1600 px lado mayor, JPEG 0,8 antes de guardarla en Dexie.
- Error: "No pudimos leer la imagen. Intenta de nuevo." / "La foto pesa más de 10 MB."

### 2.14 `Aviso` (alerta en línea) y `Notificacion` (toast)

```ts
<Aviso tono="combustible" | "alerta" | "peligro" | "exito" | "info" titulo="Combustible bajo" accion={<Boton …/>}>
  Quedan cerca de 1/4 de estanque. Registra una carga cuando puedas.
</Aviso>

notificar({ texto: 'Pórtico eliminado', accion: { texto: 'Deshacer', alPresionar }, duracion: 6000 })
```
- `Aviso`: tarjeta radio 16, `bg-{tono}-suave`, borde izquierdo 4 px del tono, icono 20, texto 14. `role="status"` (o `role="alert"` solo para peligro).
- `Notificacion`: una a la vez, abajo centrada en móvil (sobre la barra fija), abajo a la derecha en escritorio, `bg-tinta text-white`, botón de acción en `text-logo-mas`. 6 s por defecto; con acción "Deshacer" no se cierra mientras tenga foco o hover. `role="status"`.

### 2.15 `CampoNumero` (especialización de `CampoTexto`)

```ts
<CampoNumero etiqueta="Litros" unidad="L" decimales={1} valor={38.2} alCambiar={…} min={1} max={200} />
```
- `inputMode="decimal"` (o `numeric` si `decimales=0`), acepta coma como separador, formatea al salir del campo (`38,2`, `84.312`). La unidad va como adorno fijo a la derecha `text-texto-2`.
- Precio: prefijo `$` a la izquierda.
- Valor cifras en `cifras` tabular para que no "baile" al escribir.

### 2.16 `BarraApilada`

```ts
<BarraApilada segmentos={[{ etiqueta: 'TAG', valor: 3370, concepto: 'tag' }, { etiqueta: 'Combustible', valor: 41256, concepto: 'combustible' }]} />
```
Alto 12, radio completo, 2 px blancos entre segmentos, mínimo visual 4 px por segmento > 0. Leyenda debajo: punto 10 px + etiqueta + monto + porcentaje (`TAG $3.370 · 8%`). `role="img"` con `aria-label` que describe ambos montos.

---

## 3. Pantallas

Convenciones de todas las pantallas del conductor:
- Fondo `bg-fondo`; tarjetas blancas con borde; tarjetas de vehículo/resumen en tinta.
- Al guardar con éxito se navega y se muestra `Notificacion`; al fallar se mantiene la pantalla con `Aviso` de peligro arriba del botón.
- Validación: al salir de cada campo (on blur) y al enviar; al enviar con errores, el foco va al primer campo inválido y se muestra arriba un `Aviso` "Revisa los 2 campos marcados".

---

### 3.1 Ingreso (`/ingreso`)

**Móvil (390)**
```
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
▓  [◈] +Viajes               ▓   48 px arriba
▓                            ▓
▓  Cada kilómetro,           ▓   hero 32/38 blanco
▓  registrado.               ▓
▓  Viajes, pórticos TAG y    ▓   16 sobre-oscuro
▓  cargas de tu flota en un  ▓
▓  solo lugar.               ▓
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
╭────────────────────────────╮   hoja blanca radio 28
│ Ingresa a tu cuenta        │   H2 20
│ RUT o correo               │
│ |12.345.678-5            | │
│ Contraseña                 │
│ |••••••••            [👁]| │   botón mostrar 44×44
│ [■] Recordarme   ¿Olvidaste│
│                  tu contr.?│
│ [        Ingresar        ] │   56 primario
│ ┌────────────────────────┐ │
│ │[⇩] Instala +Viajes en  │ │   tarjeta borde, fondo fondo
│ │ tu teléfono            │ │
│ │ Ábrela como una app y  │ │
│ │ úsala sin conexión.    │ │
│ │ [Instalar]   [Ahora no]│ │
│ └────────────────────────┘ │
╰────────────────────────────╯
```

**Escritorio (1280)**
```
┌───────────────────────────────────┬──────────────────────────────────────┐
│▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│                                      │
│▓ [◈] +Viajes                     ▓│     Ingresa a tu cuenta              │
│▓                                 ▓│     RUT o correo                     │
│▓ Cada kilómetro,                 ▓│     |________________________|       │
│▓ registrado.          (40/46)    ▓│     Contraseña                       │
│▓ Viajes, pórticos TAG y cargas…  ▓│     |________________________|       │
│▓                                 ▓│     [■] Recordarme  ¿Olvidaste…?     │
│▓ ◷ Minutos  ◎ TAG  ⛽ Combustible ▓│     [        Ingresar        ]       │
│▓ (3 líneas de beneficio, 14 px)  ▓│                                      │
│▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│     (tarjeta instalar: se oculta)    │
└───────────────────────────────────┴──────────────────────────────────────┘
       50% tinta                         50% blanco, formulario máx. 400 px centrado
```
- `≥ lg`: grilla `grid-cols-2`, panel tinta a la izquierda a altura completa; formulario centrado vertical y horizontalmente en blanco. La hoja pierde el radio. En `sm`–`lg`, hoja centrada `max-w-[440px]` con radio 28 completo sobre fondo tinta.
- Tarjeta de instalación: solo si (a) se recibió `beforeinstallprompt` o (b) es iOS Safari no instalado (`!navigator.standalone`). Nunca en escritorio de admin. Si se toca "Ahora no", no se vuelve a mostrar por 30 días (localStorage con try/catch).

**Microcopy**
| Elemento | Texto |
|---|---|
| Hero | "Cada kilómetro, registrado." |
| Subtítulo | "Viajes, pórticos TAG y cargas de combustible de tu flota en un solo lugar." |
| Título hoja | "Ingresa a tu cuenta" |
| Campo 1 | Etiqueta "RUT o correo", placeholder "12.345.678-5 o nombre@empresa.cl" |
| Campo 2 | Etiqueta "Contraseña"; botón `aria-label` "Mostrar contraseña" / "Ocultar contraseña" |
| Check | "Recordarme" |
| Enlace | "¿Olvidaste tu contraseña?" → `/recuperar` |
| Botón | "Ingresar" · cargando "Ingresando…" |
| Instalar (Android/escritorio) | Título "Instala +Viajes en tu teléfono" · texto "Ábrela como una app, con acceso directo y uso sin conexión." · botones "Instalar" / "Ahora no" |
| Instalar (iOS) | Mismo título · pasos numerados: "1. Toca Compartir [icono Share] en la barra de Safari." "2. Elige «Agregar a inicio»." "3. Toca «Agregar»." · botón "Entendido" |
| Validación RUT/correo vacío | "Ingresa tu RUT o correo" |
| Validación formato | "Revisa el RUT o el correo. Ejemplo: 12.345.678-5" |
| Contraseña vacía | "Ingresa tu contraseña" |
| Credenciales inválidas | `Aviso` peligro sobre el botón: "El RUT/correo o la contraseña no coinciden." (no indicar cuál falló) |
| Sin conexión | `Aviso` alerta: "Necesitas conexión para ingresar la primera vez." |
| Bloqueo (5 intentos) | "Demasiados intentos. Espera 5 minutos o recupera tu contraseña." |

**Comportamiento**
- RUT se formatea mientras se escribe si el texto no contiene `@` (`12345678k` → `12.345.678-K`).
- `autoCapitalize="none" autoCorrect="off" spellCheck={false}` en el identificador; `enterKeyHint="next"` y en contraseña `"go"`.
- Tras ingresar, redirige por rol: conductor → `/app`, admin → `/admin` (en móvil también al admin; el admin puede cambiar a la vista conductor desde su menú solo si además conduce).
- Accesibilidad: el hero es `<h1>`; "Ingresa a tu cuenta" es `<h2>`. Los pasos iOS son `<ol>`. El icono Compartir lleva `aria-hidden` y el texto dice "Compartir".

---

### 3.2 Inicio (`/app`)

**Orden de contenido**: saludo + fecha + notificaciones → tarjeta del vehículo → acción principal (iniciar / volver al viaje) → registrar carga → Tu día (2×2) → Último viaje.

**Móvil (390)**
```
 Viernes 27 de noviembre      [🔔•]   14 texto-2 / campana con punto si hay no leídas
 Hola, Camila                          H1 24
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
▓ Vehículo asignado     [RTJK·45]  ▓   chip amarillo
▓ Toyota Hilux 2.4 4x4             ▓   18 bold
▓                                  ▓
▓ Odómetro          TAG            ▓
▓ 84.312 km         ● Activo       ▓   tag-oscuro
▓                                  ▓
▓ Combustible             5/8 · 62%▓   combustible-oscuro
▓ ██████████████████▒▒▒▒▒▒▒▒▒▒     ▓   con marcas 1/4 1/2 3/4
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
[▶  Iniciar viaje                  ]   56 primario
[⛽ Registrar carga de combustible  ]   56 secundario texto combustible

 Tu día                                H2 18
┌───────────────┐┌───────────────┐
│◷ Minutos      ││◎ TAG          │
│ 90 min        ││ $3.370        │
└───────────────┘└───────────────┘
┌───────────────┐┌───────────────┐
│⊙ Distancia    ││⛽ Combustible  │
│ 128,4 km      ││ 38,2 L        │
└───────────────┘└───────────────┘
 Último viaje                Ver todo
┌──────────────────────────────────┐
│[↝] Santiago → Rancagua  Por rev. │
│    VJ-0142 · 102 min · 128,4 km >│
└──────────────────────────────────┘
──────── NavInferior ───────────────
```

**Con viaje en curso**: la acción principal cambia a una tarjeta-botón azul (no se puede iniciar otro):
```
┌──────────────────────────────────┐  bg-primario text-white radio 16, alto 72
│ ● En curso · VJ-0143      01:12:40│  cronómetro en vivo, cifras
│ Volver al viaje en curso        > │
└──────────────────────────────────┘
```
Si está pausado: "● Pausado" en pastilla `bg-alerta-suave text-alerta` y el cronómetro detenido.

**Escritorio (1280)**
```
[BarraSuperior: Logo  Inicio Historial Cargas Perfil ······ (Sin conexión…)  [▶ Iniciar viaje]]
 Viernes 27 de noviembre
 Hola, Camila                                                         [🔔]
┌─────────────── col 7 ─────────────────────┐ ┌──────── col 5 ─────────────┐
│▓ Tarjeta vehículo (horizontal):           ▓│ │ Tu día                     │
│▓ Toyota Hilux [RTJK·45] │ Odómetro │ TAG  ▓│ │ ┌────────┐┌────────┐       │
│▓ ────────── barra combustible ─────────── ▓│ │ │Minutos ││TAG     │       │
├───────────────────────────────────────────┤ │ └────────┘└────────┘       │
│[▶ Iniciar viaje      ][⛽ Registrar carga ]│ │ ┌────────┐┌────────┐       │
│  (2 botones lado a lado, 56 px)           │ │ │Distanc.││Combust.│       │
├───────────────────────────────────────────┤ │ └────────┘└────────┘       │
│ Últimos viajes (3 filas FilaLista)  Ver todo│ └────────────────────────────┘
└───────────────────────────────────────────┘
```
En escritorio "Último viaje" se amplía a los **3 últimos** porque hay espacio.

**Microcopy**
| Elemento | Texto |
|---|---|
| Saludo | "Hola, {nombre}" (antes de 12:00 igual "Hola"; no "Buenos días" para evitar errores de zona) |
| Notificaciones | `aria-label` "Notificaciones, 2 sin leer" / "Notificaciones" |
| Vehículo | "Vehículo asignado" |
| TAG | "Activo" / "Sin TAG" (texto `sobre-oscuro-2`) |
| Combustible | "Combustible" · valor "5/8 · 62%" |
| Botones | "Iniciar viaje" · "Volver al viaje en curso" · "Registrar carga de combustible" |
| Tu día | Etiquetas "Minutos", "TAG", "Distancia", "Combustible" |
| Último viaje | "Último viaje" / escritorio "Últimos viajes" · enlace "Ver todo" |
| Sin vehículo asignado | Tarjeta tinta reemplazada por `EstadoVacio` compacto: "No tienes un vehículo asignado" · "Podrás elegir uno al iniciar el viaje o pídelo a tu administrador." |
| Sin viajes hoy | Tu día muestra ceros ("0 min", "$0", "0,0 km", "0,0 L") en `text-texto-2`, no vacío. |
| Sin viajes nunca | Último viaje: `EstadoVacio` compacto "Aún no registras viajes" · "Cuando termines tu primer viaje aparecerá aquí." |

**Accesibilidad**
- Tarjeta vehículo: `<section aria-labelledby>` con `<dl>` (ya está así).
- `BarraCombustible` con `aria-valuetext="5/8 de estanque, 62%"`.
- El cronómetro de la tarjeta "en curso" **no** es live region (anunciaría cada segundo); el `aria-label` del enlace incluye "Viaje VJ-0143 en curso, 1 hora 12 minutos".

---

### 3.3 Nuevo viaje (`/app/viaje/nuevo`)

**Orden**: tipo → vehículo → ruta (origen/destino) → motivo o carga → odómetro inicial (+cámara) → nivel de combustible → switch TAG → botón fijo.

**Móvil (390)**
```
[←]  Nuevo viaje                       EncabezadoPagina, sin NavInferior
┌──────────────────────────────────┐
│[  Viaje  ][ Transporte de carga ]│   ControlSegmentado (radiogroup)
└──────────────────────────────────┘
 Vehículo
|Toyota Hilux · RTJK·45        ⌄|    CampoSelect, por defecto el asignado
┌──────────────────────────────────┐
│ ○  Origen                        │   tarjeta única con 2 inputs
│ ┆  |Santiago, bodega central  |  │   línea punteada 2px primario
│ ┆                         [⇅]    │   botón invertir 44×44
│ ●  Destino                       │
│    |¿A dónde vas?             |  │
└──────────────────────────────────┘
 Motivo del viaje                      (Transporte: "Qué transportas")
|Ej.: reunión con proveedor       |
 Odómetro inicial
|84.312                   km  [📷]|   CampoNumero + CampoFoto 'boton'
 Último registro: 84.312 km
 Nivel de combustible
(1/4)(3/8)(1/2)(5/8)(Lleno)            SelectorChips columnas=5, naranjo
┌──────────────────────────────────┐
│ Registrar pórticos TAG     [●══] │   Interruptor concepto tag
│ Anota cada pórtico por el que    │
│ pases.                           │
└──────────────────────────────────┘
══════════════════════════════════
[▶       Comenzar viaje           ]    BarraAccionFija
```

**Escritorio (1280)**: columna única centrada `max-w-[640px]` dentro de una `Tarjeta p-6`; origen/destino igual (la línea de ruta funciona mejor vertical); los chips en una fila; pie con "Cancelar" (fantasma) a la izquierda y "Comenzar viaje" (primario, 240 px) a la derecha. Nada en dos columnas: es un formulario de una sola pasada.

```
            [← Volver]  Nuevo viaje
            ┌──────────────── 640 ─────────────────┐
            │ [ Viaje ][ Transporte de carga ]      │
            │ Vehículo |______________________⌄|    │
            │ ○ Origen  |______________________|    │
            │ ┆                              [⇅]    │
            │ ● Destino |______________________|    │
            │ Motivo    |______________________|    │
            │ Odómetro inicial |________ km [📷]|   │
            │ Nivel (1/4)(3/8)(1/2)(5/8)(Lleno)     │
            │ Registrar pórticos TAG         [●══]  │
            │ ───────────────────────────────────── │
            │ [Cancelar]              [▶ Comenzar]  │
            └──────────────────────────────────────┘
```

**Microcopy y validaciones**
| Campo | Etiqueta | Placeholder / ayuda | Validación (mensaje) |
|---|---|---|---|
| Tipo | "Tipo de viaje" (sr-only) · opciones "Viaje", "Transporte de carga" | — | Siempre tiene valor ("Viaje" por defecto) |
| Vehículo | "Vehículo" | "Elige un vehículo" · detalle de cada opción "84.312 km · Diésel" | "Elige el vehículo que vas a usar" |
| Origen | "Origen" | "¿Desde dónde sales?" · por defecto el destino del último viaje | "Indica el origen" |
| Destino | "Destino" | "¿A dónde vas?" | "Indica el destino" · si = origen: "El destino no puede ser igual al origen" |
| Invertir | `aria-label` "Intercambiar origen y destino" | — | — |
| Motivo (Viaje) | "Motivo del viaje" | "Ej.: reunión con proveedor" | "Cuéntanos el motivo del viaje" |
| Carga (Transporte) | "Qué transportas" | "Ej.: insumos de cocina, 12 cajas" | "Describe la carga" |
| Odómetro | "Odómetro inicial" | ayuda "Último registro: 84.312 km" | vacío: "Ingresa el odómetro"; menor al último: "Es menor al último registro (84.312 km). Revisa el número." (bloquea); > último + 1.000: advertencia no bloqueante en `text-alerta` "Son 1.250 km más que el último registro. ¿Está bien?" |
| Foto odómetro | `aria-label` "Tomar foto del odómetro" | — | Opcional. Con foto: el botón muestra miniatura 32 px |
| Nivel | "Nivel de combustible" · opciones "1/4", "3/8", "1/2", "5/8", "Lleno" | preseleccionado el nivel final del último viaje | "Elige el nivel del estanque" |
| TAG | "Registrar pórticos TAG" · descripción "Anota cada pórtico por el que pases." | Activo por defecto si `vehiculo.tiene_tag`; si no tiene, deshabilitado con descripción "Este vehículo no tiene TAG." | — |
| Botón | "Comenzar viaje" · cargando "Comenzando…" | — | — |

- Al comenzar: se crea el viaje en Dexie con `inicio_at = ahora`, se navega a `/app/viaje/:id` con `replace` (que "Atrás" no vuelva al formulario) y notificación "Viaje iniciado".
- Si ya hay un viaje en curso y se entra a esta URL: redirigir a ese viaje con aviso "Ya tienes un viaje en curso. Finalízalo antes de iniciar otro."
- Salir con datos escritos: confirmación "¿Salir sin comenzar el viaje?" · "Se perderán los datos ingresados." · "Seguir aquí" / "Salir".
- Origen y destino: autocompletado con los últimos 10 lugares del conductor (lista bajo el campo, `role="listbox"`), sin mapas en esta versión.

**Accesibilidad**: la línea de ruta y los círculos son decorativos (`aria-hidden`); los campos se agrupan en `<fieldset><legend class="sr-only">Ruta</legend>`. Los chips de nivel anuncian "3/8 de estanque".

---

### 3.4 Viaje en curso (`/app/viaje/:id`)

**Orden**: header tinta (estado, código, ruta, cronómetro) → 3 mini-tarjetas → alerta combustible bajo (condicional) → Pórticos TAG → Cargas de combustible → barra fija Pausar / Finalizar.

**Móvil (390)**
```
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
▓[←]  (● En curso)        VJ-0143 ▓   pastilla bg-primario text-white
▓ Santiago → Rancagua             ▓   16 semibold blanco
▓                                 ▓
▓       01:12:40                  ▓   cronómetro 44 bold blanco, centrado
▓       72 minutos en ruta        ▓   14 sobre-oscuro
▓       Inicio 14:05 · Pausas 0 min▓
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
┌──────────┐┌──────────┐┌──────────┐
│⊙ Km      ││◎ TAG     ││⛽ Combust.│   mini-tarjetas: etiqueta 12, cifra 18
│ 84.312   ││ $3.370   ││ 5/8      │
│ inicial  ││ 2 pórt.  ││ $41.256  │
└──────────┘└──────────┘└──────────┘
┌▌Combustible bajo ─────────────────┐  Aviso tono combustible (solo si ≤ 1/4)
│▌Iniciaste con 1/4 de estanque.    │
│▌ [Registrar carga]                │
└───────────────────────────────────┘
 Pórticos TAG              $3.370     H2 + total en text-tag
┌──────────────────────────────────┐
│[◎] Pórtico Nos            $1.230 │   FilaLista, icono tag-suave
│    14:22 · Lector                │
│[◎] Pórtico Angostura      $2.140 │
│    14:48 · Manual  (Manual)      │   Insignia alerta "Manual"
│ [+ Agregar TAG]                  │   botón secundario texto tag, ancho completo
└──────────────────────────────────┘
 Cargas de combustible     $41.256
┌──────────────────────────────────┐
│[⛽] Copec Ruta 5 km 60    $41.256 │
│    38,2 L Diésel · 15:10         │
│ [+ Registrar carga]              │
└──────────────────────────────────┘
══════════════════════════════════
[ ❙❙ Pausar ][■ Finalizar viaje    ]   1fr / 2fr ; Finalizar primario
```

**Pausado**: pastilla "● Pausado" (`bg-alerta-suave text-alerta`), cronómetro en `text-sobre-oscuro-2` con el texto "En pausa desde 15:32 · 8 min" debajo; botón izquierdo cambia a "▶ Reanudar" (primario) y "Finalizar viaje" pasa a secundario. "Agregar TAG" y "Registrar carga" siguen disponibles.

**Escritorio (1280)**
```
┌──────────────────────── col 8 ───────────────────────────┐ ┌──────── col 4 (sticky top-80) ────────┐
│▓ (● En curso) VJ-0143   Santiago → Rancagua            ▓│ │▓          01:12:40                   ▓│
│▓ Inicio 14:05 · Hilux RTJK·45                          ▓│ │▓     72 minutos en ruta              ▓│
├──────────────────────────────────────────────────────────┤ │▓  [ ❙❙ Pausar ]                      ▓│
│ [Km 84.312] [TAG $3.370] [Combustible 5/8]               │ │▓  [ ■ Finalizar viaje ]              ▓│
│ Aviso combustible bajo                                   │ │└─────────────────────────────────────┘│
│ ┌ Pórticos TAG ───────────── [+ Agregar TAG] ┐           │ │ Resumen de costos                     │
│ │ FilaLista…                                  │           │ │ TAG          $3.370                   │
│ └─────────────────────────────────────────────┘           │ │ Combustible  $41.256                  │
│ ┌ Cargas de combustible ──── [+ Registrar carga] ┐       │ │ ─────────────                         │
│ └────────────────────────────────────────────────┘       │ │ Total        $44.626                  │
└──────────────────────────────────────────────────────────┘ └───────────────────────────────────────┘
```
En escritorio el cronómetro y las acciones viven en la columna derecha (no hay barra fija).

**Modal "Agregar TAG"** (HojaInferior en móvil)
```
 Agregar pórtico TAG                 [×]
 Pórtico
|Buscar pórtico (ej.: Nos)        ⌄|   CampoSelect con buscador; últimos usados arriba
 Monto
|$ 1.230                           |   CampoNumero, se autocompleta según tarifa conocida
 Hora
|14:48                             |   por defecto ahora; editable
[Cancelar]           [Agregar pórtico]   botón principal en color tag (bg-tag)
```
| Elemento | Texto / validación |
|---|---|
| Título | "Agregar pórtico TAG" |
| Pórtico | etiqueta "Pórtico" · placeholder "Buscar pórtico (ej.: Nos)" · opción final "Usar «{texto}» como nombre" · error "Elige o escribe el pórtico" |
| Monto | etiqueta "Monto" · error vacío "Ingresa el monto" · > $20.000 advertencia "Es un monto alto para un pórtico. ¿Está bien?" |
| Hora | etiqueta "Hora" · error "La hora debe estar dentro del viaje (desde 14:05)" |
| Botones | "Cancelar" / "Agregar pórtico" |
| Éxito | Notificación "Pórtico agregado" |
| Eliminar | Deslizar no; cada fila tiene menú `MoreVertical` 44×44 (`aria-label="Opciones de Pórtico Nos"`) con "Editar" / "Eliminar". Eliminar es inmediato con notificación "Pórtico eliminado · Deshacer" (6 s). |

El botón "Agregar pórtico" usa `bg-tag text-white` (#0F766E sobre blanco: 5,5:1). Se agrega la variante `tag` a `Boton`.

**Microcopy general**
| Elemento | Texto |
|---|---|
| Pastilla | "En curso" / "Pausado" |
| Bajo el cronómetro | "{n} minutos en ruta" (descuenta pausas) · "Inicio 14:05 · Pausas 12 min" |
| Mini-tarjetas | "Km" + "84.312" + "inicial" · "TAG" + "$3.370" + "2 pórticos" · "Combustible" + "5/8" + "$41.256" (o "sin cargas") |
| Aviso | Título "Combustible bajo" · "Iniciaste con 1/4 de estanque. Registra una carga cuando puedas." · botón "Registrar carga" |
| TAG vacío | "Aún no agregas pórticos." (EstadoVacio compacto) + botón |
| TAG desactivado | Sección reducida a una línea: "No estás registrando pórticos TAG en este viaje. [Activar]" |
| Cargas vacío | "Sin cargas en este viaje." |
| Botones | "Pausar" · "Reanudar" · "Finalizar viaje" |

**Accesibilidad**
- Cronómetro: `<time role="timer" aria-live="off">`; un texto sr-only con los minutos se actualiza **cada minuto** en una región `aria-live="polite"` solo si el usuario la enfoca (no anunciar en segundo plano).
- Mantener la pantalla encendida es opcional: no usar Wake Lock por defecto (batería).
- El cronómetro se calcula desde `inicio_at` y pausas guardadas, no con un contador en memoria, para sobrevivir recargas y el modo segundo plano.

---

### 3.5 Registrar carga (`/app/carga/nueva`)

**Orden**: viaje asociado → tipo → litros + precio → total calculado → odómetro → estación → forma de pago → foto boleta → Guardar.

**Móvil (390)**
```
[←]  Registrar carga
 (↝ Viaje VJ-0143 · Santiago → Rancagua)  [Cambiar]   chip primario-suave
 Tipo de combustible
( 93 )( 95 )( 97 )(✓Diésel)             SelectorChips columnas=4, naranjo; por defecto el del vehículo
┌───────────────┐ ┌───────────────┐
│Litros         │ │Precio por litro│
│|38,2      L  |│ │|$ 1.080      | │
└───────────────┘ └───────────────┘
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
▓ Total calculado                ▓    tarjeta tinta, aria-live polite
▓ $41.256                        ▓    32 bold, text-combustible-oscuro
▓ 38,2 L × $1.080                ▓    14 sobre-oscuro-2
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
 Odómetro
|84.402                     km   |
 Estación
|Copec Ruta 5 km 60               |    autocompleta con estaciones recientes
 Forma de pago
(✓Tarjeta flota)(Efectivo)(Reembolso)
 Foto de la boleta
┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─┐
  [📷] Tomar foto
└ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─┘
══════════════════════════════════
[⛽         Guardar carga           ]   variante combustible
```

**Sin viaje activo**: el chip dice "Sin viaje asociado" (`bg-fondo text-texto-2`) y "Cambiar" abre una hoja con los viajes de las últimas 24 h ("Asociar a un viaje") + opción "Sin viaje asociado". El vehículo pasa a ser un `CampoSelect` visible (por defecto el asignado), porque sin viaje no se puede inferir.

**Escritorio**: formulario 640 px. La tarjeta "Total calculado" se queda a la derecha de litros/precio en una fila de 3 (`grid-cols-[1fr_1fr_1.2fr]`), así el usuario ve el total sin mover la vista. Pie: "Cancelar" / "Guardar carga".

**Microcopy y validaciones**
| Campo | Etiqueta / texto | Validación |
|---|---|---|
| Chip viaje | "Viaje VJ-0143 · Santiago → Rancagua" / "Sin viaje asociado" · botón "Cambiar" | — |
| Tipo | "Tipo de combustible" · "93", "95", "97", "Diésel" | Si difiere del vehículo: advertencia "Este vehículo usa Diésel. ¿Seguro que cargaste 95?" |
| Litros | "Litros" · unidad "L" | vacío "Ingresa los litros" · ≤ 0 "Debe ser mayor a 0" · > 200 "Supera la capacidad habitual. Revisa el número." |
| Precio | "Precio por litro" · prefijo "$" · ayuda "Último: $1.080" | vacío "Ingresa el precio por litro" · fuera de $500–$3.000 "Revisa el precio por litro" |
| Total | "Total calculado" · "$41.256" · "38,2 L × $1.080"; sin datos: "$0" y "Ingresa litros y precio" | Redondeo a peso entero |
| Odómetro | "Odómetro" · ayuda "Debe ser igual o mayor a 84.312 km" | menor al inicial del viaje/último: "Es menor al último registro (84.312 km)" |
| Estación | "Estación" · placeholder "Ej.: Copec Ruta 5 km 60" | "Indica la estación" |
| Pago | "Forma de pago" · "Tarjeta flota", "Efectivo", "Reembolso" | por defecto la última usada |
| Boleta | "Foto de la boleta" · ayuda "Que se lean el total y la fecha." | Obligatoria si pago = "Efectivo" o "Reembolso": "Agrega la foto de la boleta para el reembolso". Con tarjeta flota es opcional pero se muestra `Aviso` alerta: "Sin boleta, el administrador verá esta carga como pendiente." |
| Botón | "Guardar carga" · cargando "Guardando…" | — |
| Éxito | Vuelve a la pantalla de origen (viaje en curso o Inicio/Cargas) · notificación "Carga guardada · $41.256" | — |

**Accesibilidad**: la tarjeta total es `<output aria-live="polite" for="litros precio">`; se actualiza con debounce de 500 ms para no anunciar cada tecla. Litros y precio lado a lado incluso a 320 px (cada uno ≥ 136 px); por debajo de 340 px pasan a una columna (`grid-cols-1 min-[340px]:grid-cols-2`).

---

### 3.6 Viaje finalizado (`/app/viaje/:id/fin`)

**Orden**: confirmación visual → resumen 4 datos → costo total con barra apilada → odómetro final (+ nivel final) → observaciones → Enviar.

**Móvil (390)**
```
            (✓)                       círculo 64 bg-exito-suave, Check 32 text-exito
      Viaje finalizado                H1 24 centrado
  Santiago → Rancagua · VJ-0143       14 texto-2
┌───────────────┐┌───────────────┐
│◷ Minutos      ││⊙ Distancia    │
│ 102 min       ││ 128,4 km      │
├───────────────┤├───────────────┤
│◎ TAG          ││⛽ Combustible  │
│ $3.370        ││ $41.256       │
└───────────────┘└───────────────┘
┌──────────────────────────────────┐
│ Costo total                      │
│ $44.626                          │   32 bold texto
│ ███████████████████████████▌▌    │   BarraApilada
│ ● TAG $3.370 · 8%                │
│ ● Combustible $41.256 · 92%      │
└──────────────────────────────────┘
 Odómetro final
|84.312                  km  [📷]|
 Recorriste 128,4 km                  ayuda dinámica
 Nivel de combustible al llegar
(1/4)(3/8)(1/2)(5/8)(Lleno)
 Observaciones (opcional)
|                                 |
|                                 |
                            0/500
══════════════════════════════════
[↑     Enviar y cerrar viaje      ]
       Volver al viaje                 enlace fantasma bajo el botón
```
Nota: el resumen (distancia, costo) se recalcula en vivo al escribir el odómetro final.

**Escritorio**: 2 columnas dentro de `max-w-[960px]`: izquierda (col 6) confirmación + resumen + costo total; derecha (col 6) tarjeta con odómetro, nivel, observaciones y botones al pie. Esta es la única pantalla de formulario que usa 2 columnas, porque el resumen es solo lectura.

**Microcopy y validaciones**
| Elemento | Texto |
|---|---|
| Título | "Viaje finalizado" |
| Subtítulo | "{origen} → {destino} · {código}" |
| Datos | "Minutos", "Distancia", "TAG", "Combustible" |
| Costo | "Costo total" · leyenda "TAG $3.370 · 8%" / "Combustible $41.256 · 92%" · sin costos: "Este viaje no tiene costos registrados." |
| Odómetro final | etiqueta "Odómetro final" · ayuda "Recorriste {n} km" · error vacío "Ingresa el odómetro final" · menor al inicial "Debe ser mayor al odómetro inicial (84.183 km)" · > inicial + 1.500 advertencia "Son {n} km en un viaje. ¿Está bien?" |
| Nivel | "Nivel de combustible al llegar" · error "Elige el nivel del estanque" |
| Observaciones | "Observaciones (opcional)" · placeholder "Ej.: tráfico en Ruta 5, desvío por obras" · máx. 500 |
| Botón | "Enviar y cerrar viaje" · cargando "Enviando…" · sin conexión cambia a "Guardar y enviar después" |
| Nota bajo botón | "Después de enviarlo, solo tu administrador podrá modificarlo." (14 texto-2) |
| Volver | "Volver al viaje" (reabre el viaje; ver flujo 4.4) |
| Éxito | Navega a Inicio · notificación "Viaje enviado a revisión" (sin conexión: "Viaje guardado. Se enviará cuando tengas conexión.") |

**Accesibilidad**: el `<h1>` recibe el foco al llegar (anuncia "Viaje finalizado"). El icono check es decorativo. La barra apilada tiene `role="img"` con `aria-label="TAG $3.370, 8 por ciento; combustible $41.256, 92 por ciento"`.

---

### 3.7 Historial (`/app/historial`)

**Orden**: título → buscador → chips filtro → resumen semanal tinta → lista agrupada por día.

**Móvil (390)**
```
 Historial                            H1
|🔍 Buscar por destino o código   |   input type=search
(✓Todos)(Con carga)(Transporte)(Viaje) →   scroll horizontal
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
▓ Esta semana · 23–29 nov        ▓
▓ 12 viajes    1.284,6 km        ▓   cifras 18 blancas
▓ 1.140 min                      ▓
▓ TAG $18.420   Combustible $212.300▓  tag-oscuro / combustible-oscuro
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
 Hoy · Viernes 27 de noviembre        14 semibold texto-2, sticky top
┌──────────────────────────────────┐
│[↝] Santiago → Rancagua    $44.626│
│    VJ-0142 · 14:05 · 102 min     │
│    (Transporte)(TAG $3.370)(⛽ 38,2 L)  Insignias por concepto
│    (Por revisar)                 │
├──────────────────────────────────┤
│[↝] Rancagua → Santiago    $2.140 │
│    VJ-0141 · 09:10 · 85 min      │
│    (Viaje)(TAG $2.140)  (Aprobado)│
└──────────────────────────────────┘
 Jueves 26 de noviembre
 …
 [Cargar más viajes]
```
Etiquetas: tipo "Transporte"/"Viaje" en `neutro`; "TAG $x" en `tag`; "38,2 L" en `combustible`; estado con `InsigniaEstado` (a la derecha del título en escritorio, última en móvil).

**Escritorio**: grilla col 8 (lista) + col 4 (resumen semanal sticky + buscador y filtros arriba de la lista). La lista mantiene filas (no tabla): el conductor no compara columnas.

**Microcopy**
| Elemento | Texto |
|---|---|
| Buscador | placeholder "Buscar por destino o código" · `aria-label` "Buscar viajes" · botón limpiar "Borrar búsqueda" |
| Filtros | "Todos", "Con carga", "Transporte", "Viaje" |
| Resumen | "Esta semana · 23–29 nov" · "viajes", "km", "min", "TAG", "Combustible" |
| Grupos | "Hoy · Viernes 27 de noviembre", "Ayer · Jueves 26 de noviembre", luego "Miércoles 25 de noviembre" |
| Paginación | "Cargar más viajes" (botón, no scroll infinito: accesible y predecible) |
| Vacío total | `EstadoVacio` "Aún no tienes viajes" · "Cuando inicies tu primer viaje aparecerá aquí." · acción "Iniciar viaje" |
| Vacío filtro | "No encontramos viajes con «{texto}»" · "Prueba con otro destino o código." · acción "Borrar filtros" |

Tocar un viaje abre `/app/historial/:id` (detalle de solo lectura con los mismos bloques del Viaje finalizado + listas de TAG y cargas). Ruta nueva a agregar.

**Accesibilidad**: cada grupo es `<section aria-labelledby>` con `<h2>` (el día); la lista es `<ul>`. El resultado del filtro se anuncia en `role="status"`: "12 viajes".

---

### 3.8 Cargas (`/app/cargas`)

```
 Cargas                         [+]    botón icono 44 combustible, aria-label "Registrar carga"
(✓Este mes)(Mes anterior)(Todas)
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
▓ Noviembre                       ▓
▓ $212.300       196,4 L          ▓   combustible-oscuro / blanco
▓ 6 cargas · 1 sin boleta         ▓
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
 Viernes 27 de noviembre
┌──────────────────────────────────┐
│[⛽] Copec Ruta 5 km 60    $41.256 │
│    38,2 L Diésel · $1.080/L · 15:10│
│    (Tarjeta flota)(VJ-0142)      │
├──────────────────────────────────┤
│[⛽] Shell Rancagua        $28.400 │
│    26,3 L · 18:40                │
│    (Efectivo)(Sin boleta)        │   Insignia alerta + icono
└──────────────────────────────────┘
```
- Toca una carga → hoja con el detalle y foto de la boleta; si falta boleta: botón "Agregar boleta" (CampoFoto). Editar/eliminar solo si el viaje asociado no ha sido enviado.
- Escritorio: col 8 lista + col 4 resumen; botón "Registrar carga" con texto en la cabecera.
- Vacío: "Aún no registras cargas" · "Registra la carga apenas salgas de la estación." · acción "Registrar carga".

---

### 3.9 Perfil (`/app/perfil`)

```
 Perfil
┌──────────────────────────────────┐
│ (CR)  Camila Rojas               │   avatar iniciales 56, bg-primario-suave
│       12.345.678-5 · Conductora  │
└──────────────────────────────────┘
 Vehículo asignado
┌──────────────────────────────────┐
│ Toyota Hilux 2.4 4x4  [RTJK·45]  │
│ Diésel · TAG activo · 84.312 km  │
└──────────────────────────────────┘
 Sincronización
┌──────────────────────────────────┐
│ ● Todo sincronizado              │   o "3 registros pendientes"
│   Última vez: hoy 15:42          │
│ [Sincronizar ahora]              │   deshabilitado sin conexión
└──────────────────────────────────┘
 Aplicación
┌──────────────────────────────────┐
│ Instalar +Viajes            >    │   solo si no está instalada
│ Cambiar contraseña          >    │
│ Ayuda y contacto            >    │
│ Versión 1.0.0                    │
└──────────────────────────────────┘
[ ⎋ Cerrar sesión ]                   Boton variante peligro, ancho completo
```
- Cerrar sesión con pendientes: `Modal` confirmación "¿Cerrar sesión?" · "Tienes 3 registros sin sincronizar. Si cierras sesión ahora se perderán." · "Cancelar" / "Cerrar sesión igual" (`peligro-solido`). Sin conexión y con pendientes, ofrecer primero "Sincronizar ahora" deshabilitado con texto "Conéctate para sincronizar".
- Sin pendientes: "¿Cerrar sesión?" · "Tendrás que ingresar de nuevo con tu RUT o correo." · "Cancelar" / "Cerrar sesión".
- Escritorio: 2 columnas (datos + vehículo | sincronización + aplicación), `max-w-[960px]`.

---

### 3.10 Panel admin · estructura común

**Escritorio (1280)**
```
┌────────264────────┬──────────────────────────────────────────────────────────────────┐
│▓ [◈] +Viajes      │ Resumen                     (Esta semana ⌄)  ● En línea  (AD) ⌄  │ 64 blanca
│▓                  ├──────────────────────────────────────────────────────────────────┤
│▓ ▣ Resumen        │  contenido max-w 1440, p-8                                       │
│▓ ↝ Viajes      (4)│                                                                  │ contador = por revisar
│▓ 🚗 Vehículos      │                                                                  │
│▓ 👥 Conductores    │                                                                  │
│▓ ⛽ Cargas de comb.│                                                                  │
│▓ ◎ TAG y peajes   │                                                                  │
│▓ ▥ Reportes       │                                                                  │
│▓ ⚙ Configuración  │                                                                  │
│▓                  │                                                                  │
│▓ (AD) Andrea Díaz │                                                                  │ pie del sidebar
│▓      Cerrar sesión│                                                                  │
└───────────────────┴──────────────────────────────────────────────────────────────────┘
```
- Ítem activo: `bg-tinta-2 text-white` + barra izquierda 3 px `bg-logo-mas` (no depender solo del fondo; contraste tinta-2/tinta es bajo).
- Contador en "Viajes": pastilla `bg-logo-mas text-tinta text-xs` con `aria-label="4 viajes por revisar"`.

**Móvil (390)**
```
▓[≡]  Resumen                  (AD)▓   56 sticky tinta
 (Esta semana ⌄)  [⇩] [+ Asignar viaje]
 contenido p-4
```

---

### 3.11 Admin · Resumen (`/admin`)

**Orden**: cabecera (periodo, Exportar, Asignar) → 5 KPIs → gráfico semanal + estado de flota → alertas → viajes recientes.

**Escritorio (1280, contenido ~952 px útiles)**
```
 Resumen                                [Esta semana ⌄] [⇩ Exportar Excel] [+ Asignar viaje]
┌─────────┐┌─────────┐┌─────────┐┌─────────┐┌─────────┐
│↝ Viajes ││⊙ Km     ││◷ Minutos││◎ TAG    ││⛽ Comb.  │   TarjetaDato + variación
│ 248     ││18.432,6 ││ 21.540  ││$612.480 ││$3.845.200│
│▲12% vs. ││▲4%      ││▼2%      ││▲8%      ││▲3%      │
└─────────┘└─────────┘└─────────┘└─────────┘└─────────┘
┌──────────── col 8: Gasto semanal ─────────────┐ ┌──── col 4: Estado de flota ────┐
│ Gasto por semana          ● TAG ● Combustible │ │ 12 vehículos                   │
│ ▇                                            │ │ ● En ruta        5  ▓▓▓▓▓      │
│ ▇ ▇   ▇                                      │ │ ● Disponible     6  ▓▓▓▓▓▓     │
│ ▇ ▇ ▇ ▇ ▇ ▇ ▇ ▇                              │ │ ● Mantención     1  ▓          │
│ S40 S41 …                    [Ver como tabla]│ │ Ver vehículos >                │
└──────────────────────────────────────────────┘ └────────────────────────────────┘
┌──────────── col 4: Alertas (3) ───────────────┐ ┌──── col 8: Viajes recientes ── Ver todos > ┐
│ ⚠ Carga sin boleta · Shell Rancagua $28.400  >│ │ Código  Conductor  Ruta      Min  Costo  Est.│
│ ⚠ TAG manual · Pórtico Angostura $2.140      >│ │ VJ-0142 C. Rojas   Stgo→Ran  102 $44.626 (Por revisar)│
│ ⚠ Revisión técnica vence en 9 días · RTJK·45 >│ │ …                                           │
└──────────────────────────────────────────────┘ └─────────────────────────────────────────────┘
```

**Móvil (390)**
```
▓[≡] Resumen                 (AD)▓
 (Esta semana ⌄)   [⇩] [+ Asignar viaje]
┌───────────────┐┌───────────────┐
│Viajes   248   ││Km   18.432,6  │     grid 2 col; el 5º ocupa 2 col
├───────────────┤├───────────────┤
│Minutos 21.540 ││TAG  $612.480  │
├───────────────┴┴───────────────┤
│Combustible        $3.845.200   │
└────────────────────────────────┘
 Alertas (3)                           alertas suben antes que el gráfico en móvil
 FilaLista ×3
 Gasto por semana                      gráfico 240 px alto, últimas 6 semanas
 Estado de flota
 Viajes recientes  → FilaLista ×5  [Ver todos]
```
En móvil las **alertas van antes del gráfico** porque son accionables.

**Detalles**
- Selector de periodo: "Hoy", "Esta semana", "Este mes", "Mes anterior", "Personalizado…" (abre dos campos fecha "Desde"/"Hasta"). Persiste en la URL (`?periodo=semana`) para compartir y recargar.
- KPI con variación: "▲ 12% vs. semana anterior" en `text-texto-2` con icono `TrendingUp`/`TrendingDown`; no usar rojo/verde para gasto (subir km no es "malo"), solo neutro.
- Gráfico (recharts): barras apiladas, TAG abajo `#0F766E`, combustible arriba `#C2410C`, 2 px de separación blanca, eje Y en `$` abreviado ("$1,2 M", "$800 mil"), tooltip con ambos montos y total, leyenda arriba a la derecha con montos del periodo. Botón "Ver como tabla" alterna a una tabla accesible (semana, TAG, combustible, total).
- Estado de flota: barra horizontal por estado; colores: En ruta `primario`, Disponible `exito`, Mantención `alerta`. Cada fila enlaza al listado de vehículos filtrado.
- Alertas: tipo como texto (no solo icono), monto/fecha, enlace al registro. Vacío: "Sin alertas. Todo está en orden." (icono `CircleCheck` exito).
- Viajes recientes: 8 filas; columnas Código, Conductor, Vehículo (prioridad 3), Ruta, Minutos (der.), Costo (der.), Estado. Fila → detalle.

**Microcopy**: "Resumen", "Exportar Excel" (cargando "Generando archivo…", éxito "Archivo descargado"), "Asignar viaje", "Gasto por semana", "Estado de flota", "Alertas", "Viajes recientes", "Ver todos", "Ver como tabla"/"Ver como gráfico".

**Modal "Asignar viaje"**: campos "Conductor" (CampoSelect), "Vehículo" (filtra disponibles; detalle "Disponible · 84.312 km"), "Origen", "Destino", "Motivo", "Fecha y hora" (opcional). Botones "Cancelar" / "Asignar viaje". Éxito: "Viaje asignado a Camila Rojas". El conductor lo ve en Inicio como tarjeta "Viaje asignado: Santiago → Rancagua [Comenzar]" que precarga Nuevo viaje.

---

### 3.12 Admin · Viajes (`/admin/viajes`) y Detalle (`/admin/viajes/:id`)

**Listado, escritorio**
```
 Viajes                                              [⇩ Exportar Excel] [+ Asignar viaje]
 (Todos)(Por revisar 4)(En curso 2)(Aprobados)(Rechazados)       ← pestañas de estado (SelectorChips filtro)
 [Conductor ⌄] [Vehículo ⌄] [Desde |__| Hasta |__|] [🔍 Código o destino]   [Limpiar filtros]
┌──────────────────────────────────────────────────────────────────────────────────────┐
│ Código▾  Fecha      Conductor     Vehículo   Ruta              Km     Min   Costo  Estado│
│ VJ-0142  27 nov     Camila Rojas  RTJK·45    Santiago→Rancagua 128,4  102  $44.626 (Por revisar)│
└──────────────────────────────────────────────────────────────────────────────────────┘
 Mostrando 1–20 de 248                                         [Anterior] [Siguiente]
```
**Móvil**: título + "Filtros (2)" + buscador; chips de estado con scroll horizontal; `FilaLista`: título "Santiago → Rancagua", subtítulo "VJ-0142 · Camila Rojas · 27 nov", meta "$44.626", etiquetas `InsigniaEstado`.

Filtros en la URL. Vacío con filtros: "No hay viajes con estos filtros." · "Limpiar filtros".

**Detalle, escritorio**
```
 [← Viajes]  VJ-0142  (Por revisar)                         [Rechazar] [✓ Aprobar viaje]
┌──────────────── col 8 ──────────────────────┐ ┌───────── col 4 ───────────┐
│ Santiago, bodega central → Rancagua, planta  │ │ Costo total  $44.626       │
│ Viernes 27 de noviembre · 14:05–15:47        │ │ BarraApilada               │
│ [Minutos 102][Km 128,4][TAG $3.370][Comb $41.256]│ ├────────────────────────────┤
│ ┌ Pórticos TAG (2) ─────────────────────────┐│ │ Conductor  Camila Rojas    │
│ │ Pórtico Nos      14:22  Lector   $1.230   ││ │ Vehículo   Hilux RTJK·45   │
│ │ Pórtico Angost.  14:48 (Manual)  $2.140   ││ │ Tipo       Transporte      │
│ └───────────────────────────────────────────┘│ │ Carga      Insumos cocina  │
│ ┌ Cargas (1) ───────────────────────────────┐│ │ Odómetro   84.183 → 84.312 │
│ │ Copec Ruta 5  38,2 L  $41.256  [Ver boleta]││ │ Combustible 7/8 → 5/8      │
│ └───────────────────────────────────────────┘│ │ Foto odómetro [miniatura]  │
│ Observaciones del conductor                  │ ├────────────────────────────┤
│ "Tráfico en Ruta 5"                           │ │ Historial                  │
│                                              │ │ 15:47 Enviado por C. Rojas │
└──────────────────────────────────────────────┘ └────────────────────────────┘
```
**Móvil**: una columna en este orden: encabezado (código, estado) → ruta y fecha → costo total → 4 datos → TAG → cargas → datos del viaje → observaciones → historial; **barra fija inferior** "Rechazar" (secundario peligro) / "Aprobar viaje" (primario), solo si estado = Por revisar.

**Aprobar / rechazar**
- "Aprobar viaje": sin confirmación; notificación "Viaje VJ-0142 aprobado · Deshacer" (10 s). Pasa al siguiente por revisar si existe: botón en la notificación "Siguiente por revisar".
- "Rechazar": `Modal` "Rechazar viaje VJ-0142" · `AreaTexto` obligatorio "Motivo del rechazo" placeholder "Ej.: falta la boleta de la carga en Shell Rancagua" · validación "Escribe el motivo (mínimo 10 caracteres)" · botones "Cancelar" / "Rechazar viaje" (`peligro-solido`). El conductor ve el motivo y puede corregir y reenviar.
- Alertas del viaje (TAG manual, carga sin boleta) se muestran como `Aviso` alerta arriba del detalle: "1 pórtico ingresado manualmente · 1 carga sin boleta".

---

### 3.13 Admin · Vehículos, Conductores, Cargas, TAG

Todas usan la misma plantilla: `EncabezadoPagina` (título + acción principal) → filtros → `TablaResponsive` → paginación. Detalle en página propia o `Modal` de edición.

| Pantalla | Acción principal | Filtros | Columnas (prioridad) | Fila móvil (título · subtítulo · meta · etiquetas) |
|---|---|---|---|---|
| Vehículos | "Agregar vehículo" | Estado (Disponible/En ruta/Mantención), combustible, búsqueda patente | Patente (1, ChipPatente), Vehículo (1), Combustible (2), Odómetro der. (2), TAG (2), Conductor (2), Docs (2: "Vence en 9 días" alerta), Estado (1) | "Toyota Hilux" · patente + conductor · odómetro · estado |
| Conductores | "Agregar conductor" | Estado (Activo/Inactivo), búsqueda nombre/RUT | Nombre (1), RUT (2), Vehículo (2), Viajes del mes der. (2), Km del mes der. (3), Licencia vence (2), Estado (1) | nombre · RUT · viajes del mes · estado |
| Cargas de combustible | "Exportar Excel" | Fecha, conductor, vehículo, tipo, forma de pago, "Solo sin boleta" (Interruptor) | Fecha (1), Conductor (1), Vehículo (2), Estación (2), Tipo (2), Litros der. (1), $/L der. (3), Total der. (1), Pago (2), Boleta (1: icono + "Sí"/"Falta") | estación · conductor + fecha · total · tipo + boleta |
| TAG y peajes | "Exportar Excel" | Fecha, conductor, vehículo, origen (Lector/Manual), pórtico | Fecha y hora (1), Pórtico (1), Conductor (2), Vehículo (2), Viaje (2, enlace), Origen (1: "Manual" en alerta), Monto der. (1) | pórtico · conductor + hora · monto · origen |

- Cargas y TAG muestran sobre la tabla una franja de totales del filtro: "152 cargas · 4.210,6 L · $4.546.200" / "1.284 pórticos · $612.480 · 38 manuales".
- Formularios de alta: `Modal` formulario (`HojaInferior` en móvil). Vehículo: Marca, Modelo, Patente (formatea a `RTJK·45`, valida formato chileno: "Revisa la patente. Ejemplo: RTJK·45"), Combustible (SelectorChips), Odómetro, Tiene TAG (Interruptor), Revisión técnica vence (fecha), Conductor asignado. Conductor: Nombre, RUT (valida dígito verificador: "El RUT no es válido"), Correo, Teléfono, Licencia vence, Vehículo asignado; al crear: "Le enviamos a {correo} un enlace para crear su contraseña."
- Desactivar (no eliminar) vehículos/conductores con historial: confirmación "¿Desactivar a Camila Rojas?" · "No podrá ingresar, pero sus viajes se conservan." · "Cancelar" / "Desactivar".

### 3.14 Admin · Reportes

```
 Reportes
┌ Tipo de reporte ─────────────────────────────┐
│ (✓ Viajes por conductor) (Gasto por vehículo) │
│ (TAG por pórtico) (Combustible por estación)  │
│ Periodo  [Desde |__|] [Hasta |__|]            │
│ Conductor [Todos ⌄]  Vehículo [Todos ⌄]       │
│                      [Ver reporte] [⇩ Excel]  │
└──────────────────────────────────────────────┘
 Vista previa: totales + tabla (TablaResponsive) + gráfico simple si aplica
```
- Excel: una hoja por bloque, montos como número (no texto) con formato `$#.##0`, km con 1 decimal. Nombre: `viajes-por-conductor_2026-11-01_2026-11-30.xlsx`.
- Vacío: "No hay datos para este periodo." Cargando: esqueleto de tabla. Error: "No pudimos generar el reporte. Intenta de nuevo."

### 3.15 Admin · Configuración

Secciones en tarjetas (escritorio: índice lateral izquierdo 200 px con anclas; móvil: acordeón no, tarjetas apiladas):
1. **Empresa**: nombre, RUT empresa, logo (opcional).
2. **Combustible**: precio de referencia por tipo (93/95/97/Diésel) para detectar precios anómalos; umbral "Combustible bajo" (por defecto 1/4).
3. **TAG**: catálogo de pórticos (nombre, autopista, tarifa) con tabla editable; "Agregar pórtico".
4. **Reglas de revisión**: Interruptores "Exigir boleta en todas las cargas", "Aprobar automáticamente viajes sin alertas", "Avisar documentos con {30} días de anticipación".
5. **Usuarios administradores**.

Guardado por sección ("Guardar cambios", deshabilitado si no hay cambios; éxito "Cambios guardados"). Salir con cambios sin guardar: "Tienes cambios sin guardar. ¿Salir igual?" · "Seguir editando" / "Salir sin guardar".

---

## 4. Flujos

### 4.1 Máquina de estados del viaje

```
               Comenzar viaje
   (ninguno) ─────────────────► EN CURSO ◄──── Reanudar ───┐
                                 │  │                       │
                                 │  └──── Pausar ────► PAUSADO
                                 │                          │
                   Finalizar viaje (desde EN CURSO o PAUSADO)
                                 ▼
                         FINALIZADO (borrador local, editable)
                         │            │
          Volver al viaje│            │ Enviar y cerrar viaje
           (reabre)      ▼            ▼
                     EN CURSO     POR REVISAR ──► APROBADO
                                       │
                                       └────────► RECHAZADO ──(conductor corrige y reenvía)──► POR REVISAR
```
Requiere agregar `'rechazado'` a `EstadoViaje` y `motivo_rechazo: string | null` a `Viaje` (`src/tipos/modelo.ts:5`), y una tabla/array de pausas (`{inicio, fin}`) en vez de solo `minutos_pausa` para poder mostrar "En pausa desde 15:32".

### 4.2 Flujo principal (conductor)

| Paso | Pantalla | Acción | Confirmación | Deshacer |
|---|---|---|---|---|
| 1 | Inicio | "Iniciar viaje" | — | — |
| 2 | Nuevo viaje | Completa y "Comenzar viaje" | Navega a Viaje en curso + notificación "Viaje iniciado" | "Volver al viaje"… no aplica; si se equivocó: en Viaje en curso, menú `MoreVertical` del header → "Cancelar viaje" (solo durante los primeros 10 min y sin TAG/cargas): confirmación "¿Cancelar este viaje?" · "Se eliminará el registro." · "No, seguir" / "Cancelar viaje" |
| 3 | Viaje en curso | "Pausar" | Inmediato: pastilla cambia a "Pausado", notificación "Viaje en pausa" | Botón "Reanudar" (el mismo lugar) |
| 4 | Viaje en curso | "Reanudar" | Pastilla "En curso", notificación "Viaje reanudado · Pausa de 8 min" | — |
| 5 | Viaje en curso | "Agregar TAG" → modal → "Agregar pórtico" | Fila nueva con resaltado `bg-tag-suave` 1,5 s + notificación "Pórtico agregado" | Menú de la fila → Eliminar → "Pórtico eliminado · Deshacer" (6 s) |
| 6 | Viaje en curso | "Registrar carga" → Registrar carga (viaje precargado) → "Guardar carga" | Vuelve al viaje, fila nueva resaltada, notificación "Carga guardada · $41.256" | Menú de la fila → Editar / Eliminar (con Deshacer) mientras el viaje no se envíe |
| 7 | Viaje en curso | "Finalizar viaje" | **Sin modal**: navega a Viaje finalizado, que ya funciona como confirmación (se fija `fin_at` y se detiene el cronómetro) | "Volver al viaje": borra `fin_at` y el cronómetro continúa contando desde el inicio (el tiempo en la pantalla de fin cuenta como ruta). Si pasaron > 15 min, preguntar "¿Contar estos 18 min como pausa?" · "Sí, como pausa" / "No, como ruta" |
| 8 | Viaje finalizado | Odómetro final + nivel + "Enviar y cerrar viaje" | Navega a Inicio + "Viaje enviado a revisión" | No hay deshacer: el texto bajo el botón lo advierte. Corrección posterior solo vía rechazo del admin |

Si la app se cierra en cualquier paso, al abrir Inicio muestra "Volver al viaje en curso" (estado persistido en Dexie). Si se cerró en el paso 7 (finalizado sin enviar), Inicio muestra una tarjeta `Aviso` info: "Tienes un viaje sin enviar · Santiago → Rancagua [Revisar y enviar]".

### 4.3 Sin viaje activo

- Inicio muestra "Iniciar viaje" (primario) y "Registrar carga de combustible" (secundario).
- "Registrar carga" funciona igual, con chip "Sin viaje asociado" y vehículo seleccionable. La carga aparece en Cargas y en el admin como "Sin viaje".
- "Agregar TAG" **no** existe sin viaje (los TAG siempre pertenecen a un viaje; los cobros de TAG no asociados los concilia el admin en "TAG y peajes").
- Si el conductor intenta abrir `/app/viaje/:id` de un viaje ya enviado, se muestra el detalle de solo lectura.

### 4.4 Sin conexión

- Todo se escribe primero en Dexie; la UI no espera al servidor (optimista). `IndicadorConexion` muestra pendientes.
- Fotos se guardan comprimidas localmente y se suben al reconectar.
- "Enviar y cerrar viaje" sin conexión: el viaje queda en estado local "por enviar" y el botón dice "Guardar y enviar después". En Historial el viaje muestra la insignia "Pendiente de envío" (`alerta`, icono `CloudOff`).
- Conflicto (p. ej. el admin reasignó el vehículo mientras tanto): notificación persistente "Hubo un cambio en tu vehículo asignado. Revisa el viaje VJ-0143." con enlace.

### 4.5 Admin: revisión

Resumen → alerta o fila "Por revisar" → Detalle → "Aprobar viaje" (con Deshacer 10 s y "Siguiente por revisar") o "Rechazar" (modal con motivo obligatorio). El listado de Viajes recuerda el filtro al volver del detalle (filtros en la URL, `navigate(-1)`).

---

## 5. Problemas en el código actual y mejora propuesta

| # | Archivo:línea | Problema | Mejora |
|---|---|---|---|
| 5.1 | `src/app/layouts/LayoutConductor.tsx:6` | `max-w-[480px]` fijo: en computador la app es una columna de teléfono en medio de la pantalla, no "funciona igual de bien". | Quitar el máximo del contenedor; aplicar `max-w-[1120px]`/`640px` por tipo de pantalla (1.3) y `BarraSuperiorConductor` en `lg` (1.6). |
| 5.2 | `src/app/rutas.tsx:27-30` + `LayoutConductor.tsx:10` | Las pantallas de flujo (nuevo viaje, en curso, fin, carga) quedan bajo el layout con `NavInferior`; la futura barra fija choca con la nav (dos barras apiladas = 76 + 80 px tapados). | `handle: { flujo: true }` en esas rutas; el layout oculta `NavInferior` y el padding inferior cuando `useMatches()` lo indica. |
| 5.3 | `src/paginas/Ingreso.tsx:24-34` | En escritorio el formulario ocupa todo el ancho (inputs de ~1200 px) y el sheet redondeado pierde sentido. | `lg:grid lg:grid-cols-2`; formulario `max-w-[400px] mx-auto`; en `sm–lg` hoja `max-w-[440px]` centrada (3.1). |
| 5.4 | `src/estilos/index.css:83-85` | El foco global es `outline-primario` (#1D4ED8) también sobre tinta: contraste 2,7:1 contra #0F172A (WCAG 2.4.11 pide 3:1). Afecta sidebar admin, header de login, tarjeta vehículo, header en curso. | Agregar utilidad `.sobre-oscuro :focus-visible { outline-color: var(--color-logo-mas) }` (10,7:1) y aplicar la clase en contenedores `bg-tinta`. |
| 5.5 | `src/componentes/ui/CampoTexto.tsx:38` | `focus:outline-hidden` anula el foco global y lo reemplaza por `ring-primario/20` (20% de opacidad ≈ 1,3:1) + borde de 1 px: el foco del input casi no se ve. | `focus:border-primario focus:ring-2 focus:ring-primario` (sólido) o mantener el borde a 2 px: `focus:border-2 focus:px-[15px]`. |
| 5.6 | `src/componentes/ui/CampoTexto.tsx:50` | `role="alert"` en cada mensaje de error: al enviar un formulario con 4 errores el lector de pantalla anuncia 4 alertas seguidas. | Quitar `role="alert"` del campo; al enviar, mover el foco al primer inválido y mostrar un único `Aviso` resumen con `role="alert"`. |
| 5.7 | `src/componentes/ui/CampoTexto.tsx:28` | No hay forma de marcar opcional/obligatorio. | Prop `opcional` que agrega " (opcional)" en `text-texto-2` (se marcan los opcionales, que son minoría). |
| 5.8 | `src/componentes/ui/Boton.tsx:27-58` | Sin estado `cargando`: permite doble envío (doble viaje o carga duplicada) y no hay feedback. Faltan variantes `tag` y `peligro-solido`. | Agregar `cargando`/`textoCargando` (2.1) y las dos variantes. |
| 5.9 | `src/paginas/conductor/Inicio.tsx:71-82` y `src/paginas/PaginaError.tsx:15-20` | Se copian a mano las clases de `Boton` en `Link`; cualquier ajuste del botón no llega a estos enlaces (p. ej. foco, disabled). | Crear `BotonEnlace` que reutilice el mismo mapa de variantes. |
| 5.10 | `src/paginas/conductor/Inicio.tsx:62-66` y `src/componentes/ui/BarraCombustible.tsx:20` | El nivel se muestra en % ("62%") pero el conductor lo ingresa en fracciones (1/4, 3/8, 1/2, 5/8, Lleno): dos lenguajes para el mismo dato. | Mostrar "5/8 · 62%" (fracción primero) y marcas en la barra en 1/4, 1/2, 3/4; `aria-valuetext="5/8 de estanque, 62%"`. Helper `fraccionNivel()` en `lib/combustible.ts`. |
| 5.11 | `src/paginas/conductor/Inicio.tsx:70-83` | No contempla el viaje en curso: siempre muestra "Iniciar viaje" (permitiría iniciar dos). | Tarjeta "Volver al viaje en curso" con cronómetro (3.2). |
| 5.12 | `src/componentes/ui/Insignia.tsx:42` | `por_revisar` usa tono `combustible` (naranjo): rompe la regla "naranjo = combustible"; en Historial se confundiría con la etiqueta de carga. | Tono `alerta` para "Por revisar"; "Pausado" pasa a `neutro` con icono `Pause`, o mantener `alerta` y diferenciar con icono. Agregar `rechazado: { tono: 'peligro', texto: 'Rechazado' }` y tono `peligro` (`bg-peligro-suave text-peligro`). |
| 5.13 | `src/paginas/PaginaError.tsx:12` | Icono de error en `text-combustible`: mismo problema de concepto. | `text-peligro`. |
| 5.14 | `src/componentes/ui/Insignia.tsx:12` | Tono `neutro` = `bg-fondo`: sobre el fondo de página (#F4F5F7) la insignia "Finalizado" es invisible como forma, y en tarjeta blanca casi. | `bg-segmento text-etiqueta` (#E8EBF0 / #334155, 9,4:1). |
| 5.15 | `src/paginas/conductor/Inicio.tsx:90` | Distancia pasa `formatearKm()` (incluye " km") como `valor`, mientras Minutos usa `unidad="min"`: la unidad queda en 24 px bold y color de cifra, inconsistente, y "1.284,6 km" puede desbordar la tarjeta a 320 px. | `valor={formatearDecimal(km)} unidad="km"`; igual para litros (`unidad="L"`). Agregar `formatearDecimal` en `lib/formato.ts`. |
| 5.16 | `src/paginas/conductor/Inicio.tsx:98-107` | "Último viaje" no es clicable y no tiene "Ver todo". | Usar `FilaLista` con `a="/app/historial/:id"` y enlace "Ver todo" en el título de la sección. |
| 5.17 | `src/app/layouts/LayoutAdmin.tsx:36-53` | En móvil el menú se despliega **dentro del flujo** (empuja el contenido hacia abajo), el header no es sticky, no cierra con `Esc`, no atrapa el foco ni bloquea el scroll; no se ve el título de la página actual. | Drawer superpuesto con `<dialog>` o patrón equivalente, header tinta sticky de 56 px con título (1.7). |
| 5.18 | `src/app/layouts/LayoutAdmin.tsx:64-65` | Ítem activo solo se distingue por `bg-tinta-2` sobre `bg-tinta` (contraste entre fondos ≈ 1,3:1). | Agregar barra izquierda 3 px `bg-logo-mas` y `font-semibold` al activo. |
| 5.19 | `src/app/layouts/LayoutAdmin.tsx:77` | No hay barra superior en escritorio: no hay lugar para periodo global, usuario ni cerrar sesión; tampoco enlace "Saltar al contenido". | `BarraSuperiorAdmin` (3.10) y skip link `sr-only focus:not-sr-only` como primer hijo, en ambos layouts. |
| 5.20 | `src/app/layouts/LayoutAdmin.tsx:77` | `main` sin ancho máximo: en monitores de 1920+ las tablas y KPIs se estiran y se pierde la lectura. | Envolver `<Outlet/>` en `mx-auto max-w-[1440px]`. |
| 5.21 | `src/paginas/admin/Resumen.tsx:12` | `grid-cols-1 sm:grid-cols-2 xl:grid-cols-5`: en móvil 5 tarjetas altas apiladas (≈ 560 px antes de cualquier otra cosa); en `sm–xl` la 5ª queda huérfana. | `grid-cols-2 lg:grid-cols-3 xl:grid-cols-5` y la última `col-span-2 lg:col-span-1` (o la primera en lg). |
| 5.22 | `src/paginas/admin/Resumen.tsx:13` | KPI "Viajes" en concepto `tiempo` (azul) junto a "Minutos" también azul: dos KPIs del mismo color sin ser el mismo concepto. | "Viajes" en `neutro`/`km` (tinta); azul solo para minutos. |
| 5.23 | `src/componentes/ui/ControlSegmentado.tsx:25-36` | Opciones mutuamente excluyentes con `role="group"` + `aria-pressed` (semántica de toggles independientes) y sin navegación por flechas. | `role="radiogroup"`, botones `role="radio" aria-checked`, roving tabindex con flechas. Mismo patrón para `SelectorChips`. |
| 5.24 | `src/componentes/ui/ControlSegmentado.tsx:38` | Radio `rounded-[10px]` mágico fuera de los tokens. | Token `--radius-segmento: 10px` o usar `rounded-input` con `p-1` ajustado (12 − 4 = 8 px interno → `rounded-lg`). |
| 5.25 | `src/paginas/Ingreso.tsx:54` | `href="#"`: enlace muerto que además salta al inicio de la página. | Ruta `/recuperar` con pantalla "Recuperar contraseña" (campo "RUT o correo", botón "Enviar enlace", confirmación "Si el dato está registrado, te enviamos un enlace a tu correo."). |
| 5.26 | `src/paginas/Ingreso.tsx:43-48` | Contraseña sin "Mostrar/Ocultar" y sin validación de vacío; identificador sin `autoCapitalize="none"` ni autoformato de RUT. | Adorno con `Eye`/`EyeOff` (44×44), validación "Ingresa tu contraseña", formato de RUT al escribir (3.1). |
| 5.27 | `src/paginas/Ingreso.tsx:27` | `text-[32px]` arbitrario y sin escala responsive. | Token de texto `--text-hero: 32px` / `lg:40px` (1.5). |
| 5.28 | `src/paginas/conductor/Inicio.tsx:36` | Botón notificaciones sin indicador de no leídas ni contador accesible. | Punto 8 px `bg-logo-mas` con borde blanco + `aria-label="Notificaciones, 2 sin leer"`. |
| 5.29 | `src/componentes/ui/NavInferior.tsx:18` | Nav limitada a 480 px y visible en cualquier ancho. | `lg:hidden`; en `lg` la reemplaza la barra superior. |
| 5.30 | `src/componentes/ui/BarraCombustible.tsx:21` | Riel `bg-tinta-2` asume fondo tinta; en tarjetas claras (mini-tarjeta de Viaje en curso, admin) no se verá bien. | Prop `sobre?: 'oscuro' | 'claro'` → riel `bg-segmento` en claro. |
| 5.31 | `src/componentes/ui/TarjetaDato.tsx:5-12` | Sin soporte para dato secundario (variación del KPI, "2 pórticos") ni estado cargando. | Props `detalle?: ReactNode` y `cargando?: boolean` (esqueleto de cifra 96×28). |
| 5.32 | `src/tipos/modelo.ts:5,30-49` | Falta estado `rechazado`, `motivo_rechazo`, registro de pausas y un campo de carga para "Transporte de carga" (hoy se reutiliza `motivo`). | Agregar `'rechazado'`, `motivo_rechazo`, `pausas: {inicio_at, fin_at}[]`; documentar que `motivo` guarda "Qué transportas" en tipo transporte (o campo `descripcion_carga`). |
| 5.33 | `vite.config.ts:20` | Manifest con solo un SVG: iOS no lo usa para el ícono de inicio y Android no muestra el banner de instalación sin PNG 192/512. La tarjeta "Instala +Viajes" no funcionará como se espera. | Agregar PNG 192, 512 y 512 `maskable` (fondo tinta) + `apple-touch-icon` 180 en `index.html`. |
| 5.34 | `src/app/rutas.tsx:17` y `vite.config.ts:22` | `/` siempre redirige a `/ingreso` y `start_url: '/'`: al abrir la PWA instalada con sesión activa el conductor ve el login. | El loader de `/` redirige según sesión y rol (`/app` o `/admin`). |
| 5.35 | `src/paginas/EnConstruccion.tsx:9` y `src/app/rutas.tsx:49` | El 404 muestra "Pantalla planificada para la Fase 1": texto interno visible al cliente. | Página 404 propia: "No encontramos esta página" · "Volver al inicio". |
| 5.36 | `src/paginas/conductor/Inicio.tsx:30` | `p-5` sin `pb` extra para el futuro `IndicadorConexion` sobre la nav. | El layout suma 40 px de padding inferior cuando el indicador está visible (2.9). |

---

## 6. Checklist de aceptación (para QA)

- [ ] Cada pantalla probada a 320, 390, 768, 1024 y 1280 px sin scroll horizontal (salvo tablas admin en `md–lg`, intencional).
- [ ] Todas las acciones alcanzables con teclado; foco visible sobre claro y sobre tinta.
- [ ] Ningún texto < 12 px; ninguna información crítica solo por color (las insignias tienen texto; los chips seleccionados tienen check).
- [ ] Cifras con `cifras` (tabulares) y formatos chilenos de `lib/formato.ts`.
- [ ] Doble toque en botones de guardar no crea registros duplicados.
- [ ] Modo avión: iniciar viaje, agregar TAG, registrar carga con foto, finalizar y "Guardar y enviar después"; al reconectar todo sincroniza y el indicador muestra "Todo sincronizado".
- [ ] `prefers-reduced-motion`: sin animaciones de esqueleto ni spinners giratorios largos (usar opacidad).
