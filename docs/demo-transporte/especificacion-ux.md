# +Viajes · Demo transporte de pasajeros — Especificación UX/UI

Versión 1.0 · 27 de noviembre de 2026
Base: `docs/demo-transporte/especificacion-funcional.md` (en adelante **EF**) y el sistema de diseño de `docs/diseno/especificacion-ux.md` (en adelante **UX-1**). Este documento **no cambia** los tokens existentes de `src/estilos/index.css`; solo propone 1 token y 1 concepto nuevos (sección 5.0) y diseña dentro de lo demás.

Convenciones (las mismas de UX-1 §0): wireframes de **390 px** (móvil) y **1280 px** (escritorio); `[ ]` botón, `( )` chip/radio, `|___|` input, `▓` superficie tinta, `░` superficie suave de concepto. Microcopy en español de Chile, tuteo, sentence case; lo que va entre comillas es **exacto**. Todos los datos que aparecen son ficticios (EF §8).

---

## 1. Principios de la demo

1. **"Esto reemplaza el WhatsApp."** El despacho llega solo al teléfono del conductor: el viaje aparece en Hoy con hora, pasajero, ruta y botón Llamar. Nadie tiene que reenviar un mensaje ni preguntar "¿a qué hora era?". Cada viaje tiene un estado visible (Programado → En curso → Completado) que todos ven igual.
2. **"Esto reemplaza la planilla."** Lo que el conductor registra ya está calculado y ordenado con las mismas columnas y el mismo bloque de liquidación que el cliente usa hoy. El Excel exportado se ve como su planilla (EF §5). La palabra "Pago Móvil" y "Valor" se usan tal cual, porque es su vocabulario.
3. **Registrar en segundos, con una mano.** Completar un viaje = confirmar horas precargadas + km + peaje + medio de pago. Todo lo demás viene del despacho o de la tarifa. Teclado numérico, chips, valores por defecto; nunca más de un campo de texto libre obligatorio.
4. **La plata se ve clara y siempre igual.** Montos en Space Grotesk tabular, formato `$22.858`. Tres preguntas del dueño con respuesta en una pantalla: **cuánto se facturó, cuánto está cobrado, cuánto falta cobrar**, y **cuánto se le liquida a cada conductor**. Pagado es verde con check; pendiente es ámbar con reloj, en todas las pantallas.
5. **El cálculo se explica solo.** Toda cifra calculada muestra su desglose (bajada + km + minutos + peaje + estacionamiento = Pago Móvil; Pago Móvil × 20 % = Valor). Si algo se ingresó a mano, se marca "Monto manual". Esto genera confianza cuando el cliente compara con su Excel.
6. **Funciona en terreno sin señal.** Todo se guarda en el teléfono al instante y se sincroniza después (`IndicadorConexion`). Ningún botón queda "pensando" esperando internet.

Conservamos de UX-1: una acción principal por pantalla, color = concepto, cifras primero, mismo contenido en teléfono y computador.

### 1.1 Reglas de color de esta demo (reemplazan UX-1 §1.1 punto 2)

| Concepto | Token | Dónde |
|---|---|---|
| Acciones y tiempo | `primario` (`tiempo`) | Botones principales, horas, minutos, cronómetro, "En curso". |
| Peaje / TAG y estacionamiento | `tag` | Campos e insignias de peaje y estacionamiento; líneas del desglose. |
| Combustible | `combustible` | Todo lo de cargas; botón principal de "Registrar carga". |
| Dinero | `tinta` (nuevo concepto `dinero`, §5.0) | Tarjetas de cálculo, KPI de montos, bloque de liquidación. |
| Pagado / liquidación cerrada | `exito` | `InsigniaPago` pagado, documento completo, "Cerrada". |
| Pendiente / falta documento | `alerta` | `InsigniaPago` pendiente, documento faltante, alertas del resumen. |
| Cancelado / error | `peligro` | Viaje cancelado, errores de validación. |
| Kilómetros | `km` / `neutro` | Distancias (gris, sin color protagónico). |

Prohibido: degradados, emojis, sombras de color, verde para cualquier cosa que no sea "pagado/completo".

### 1.2 Medidas que no se negocian

Input 52 px (`h-input`) · botón principal 56 px (`h-boton`) · nav inferior 76 px (`h-nav`) · todo objetivo táctil ≥ 44 px (`h-tactil`) · contraste texto ≥ 4,5:1 (≥ 3:1 en cifras ≥ 24 px bold) · foco sobre tinta en `logo-mas` · iconos lucide 20 px (16 en insignias, 24 en estados vacíos) con `strokeWidth={2}`.

### 1.3 Formatos chilenos

| Dato | Formato | Ejemplo |
|---|---|---|
| Dinero | `$` + miles con punto, sin decimales | `$2.982.617` |
| Km | 1 decimal con coma | `18,4 km` |
| Minutos | entero + "min"; > 60 en detalle "1 h 12 min" | `32 min` |
| Hora | 24 h `HH:mm` | `05:40` |
| Fecha corta | `27 nov` · con año en tablas: `27-11-2026` | |
| Fecha larga | `Viernes 27 de noviembre` | |
| Mes | `Noviembre 2026` | |
| Teléfono | `+56 9 1234 5601` | |
| RUT | `76.123.456-7` | |
| Patente | mayúsculas con punto medio en `ChipPatente` | `KTRL·21` |
| Código | `VJ-0142` | |

### 1.4 Corrección heredada de las capturas

Las capturas (`movil-05`, `movil-06`, `escritorio-10/11`) muestran tres defectos que la demo **no** debe repetir:
1. La `BarraAccionFija` tapa contenido: toda pantalla con barra fija lleva `pb-[calc(var(--spacing-barra)+24px+env(safe-area-inset-bottom))]`; con `NavInferior` visible, `pb-[calc(var(--spacing-nav)+24px)]`.
2. El sidebar tinta del admin termina a 800 px: debe ser `sticky top-0 h-dvh`.
3. Los filtros del admin envuelven ("Hasta" en otra fila): usar un solo control de **mes** (`SelectorMes`, §5) en vez de Desde/Hasta en todas las pantallas por mes.

---

## 2. Navegación por rol

Rutas sugeridas (el layout decide el shell por prefijo):

| Rol | Prefijo | Shell |
|---|---|---|
| Conductor | `/app` | `LayoutConductor` (UX-1 §1.6): `NavInferior` < lg, barra superior blanca ≥ lg. |
| Despachador | `/despacho` | `LayoutPanel` (el shell admin de UX-1 §1.7) con menú reducido. En < lg usa `NavInferior` (no drawer), porque son 3 destinos y lo usa en la calle. |
| Administrador | `/admin` | `LayoutPanel`: sidebar tinta 264 px ≥ lg; barra tinta 56 px + drawer < lg. |

### 2.1 Conductor

| Orden | Destino | Icono lucide | Ruta |
|---|---|---|---|
| 1 | "Hoy" | `House` | `/app` |
| 2 | "Mis viajes" | `History` | `/app/viajes` |
| 3 | "Combustible" | `Fuel` | `/app/combustible` |
| 4 | "Más" | `Menu` | `/app/mas` (lista: "Pagos recibidos", "Perfil") |

- **Teléfono**: `NavInferior` 76 px con esos 4. "Más" queda activo también en `/app/pagos*` y `/app/perfil`. Badge numérico ámbar sobre "Más" con el n.º de viajes con pago pendiente (máx. "9+"), `aria-label="Más, 4 viajes con pago pendiente"`.
- **Computador (≥ lg)**: barra superior 64 px: Logo · "Hoy" "Mis viajes" "Combustible" "Pagos" "Perfil" (5 enlaces, "Más" desaparece) · `IndicadorConexion` · botón contextual.
- **Acción principal persistente**:
  - Sin viaje en curso: en Hoy, el botón "Iniciar viaje" del próximo viaje. En barra superior de escritorio: "Registrar viaje" (secundario) que abre Nuevo viaje sin despacho.
  - **Con viaje en curso**: `BarraViajeEnCurso` (§5) fija sobre la `NavInferior` en **todas** las pantallas no-flujo: 56 px, `bg-primario text-white`, "En curso · VJ-0143" + cronómetro + "Volver al viaje" con chevron. En escritorio reemplaza al botón contextual: "Volver al viaje · 00:23:10".
- Pantallas de flujo (sin `NavInferior`, con `EncabezadoPagina` + volver): Viaje en curso, Completar viaje, Nuevo viaje sin despacho, Nueva carga, Nuevo pago.

### 2.2 Despachador

| Orden | Destino | Icono | Ruta |
|---|---|---|---|
| 1 | "Despacho" | `LayoutGrid` | `/despacho` |
| 2 | "Nuevo viaje" (acción) | `Plus` | `/despacho/viajes/nuevo` |
| 3 | "Viajes" | `ListChecks` | `/despacho/viajes` (lista simple filtrable, sin montos) |
| 4 | "Perfil" | `User` | `/despacho/perfil` |

- **Teléfono**: `NavInferior` con 4 posiciones; "Nuevo viaje" se dibuja como botón circular 56 px `bg-primario` centrado en su celda (sigue siendo un `<a>` con texto visible "Nuevo viaje" de 12 px debajo). Es la acción principal persistente.
- **Computador**: sidebar tinta con "Despacho", "Viajes", y abajo usuario + "Cerrar sesión". La barra superior blanca tiene a la derecha `IndicadorConexion` y **[+ Nuevo viaje]** primario en todas las pantallas del rol.
- El despachador **nunca** ve montos (Pago Móvil, Valor, tarifas, liquidaciones). En sus pantallas los campos de dinero no se renderizan (no se ocultan con CSS).

### 2.3 Administrador

Sidebar tinta agrupado (títulos de grupo `text-xs font-semibold text-sobre-oscuro-2`, no son enlaces):

| Grupo | Destino | Icono | Ruta |
|---|---|---|---|
| — | "Resumen" | `LayoutDashboard` | `/admin` |
| Operación | "Despacho" | `LayoutGrid` | `/admin/despacho` |
| | "Viajes" | `Route` | `/admin/viajes` |
| Dinero | "Facturación" | `Building2` | `/admin/facturacion` |
| | "Pagos recibidos" | `HandCoins` | `/admin/pagos` |
| | "Liquidaciones" | `FileSpreadsheet` | `/admin/liquidaciones` |
| | "Combustible" | `Fuel` | `/admin/combustible` |
| Ajustes | "Empresas y tarifas" | `BadgeDollarSign` | `/admin/empresas` |
| | "Vehículos" | `Car` | `/admin/vehiculos` |
| | "Usuarios" | `Users` | `/admin/usuarios` |
| | "Configuración" | `Settings` | `/admin/configuracion` |

- Badges en sidebar (pastilla `bg-logo-mas text-tinta`, como "Viajes 5" de la captura): "Viajes" = viajes sin completar de días anteriores; "Combustible" = cargas con documento faltante; "Pagos recibidos" no lleva badge (el pendiente se ve en Facturación).
- **Teléfono**: barra tinta 56 px (menú · título · avatar) + drawer con los mismos grupos (UX-1 §1.7).
- **Acción principal por pantalla** (en `EncabezadoPagina.acciones`, primario a la derecha; en < md bajo el título a ancho completo):

| Pantalla | Primaria | Secundaria |
|---|---|---|
| Resumen | "Nuevo viaje" | "Exportar Excel" (icono en < md) |
| Despacho / Viajes | "Nuevo viaje" | "Exportar Excel" |
| Facturación | "Registrar pago" | "Exportar Excel" |
| Pagos recibidos | "Registrar pago" | — |
| Liquidaciones (detalle) | "Exportar Excel" | "Cerrar liquidación" |
| Combustible | — (lo registra el conductor) | "Exportar Excel" |
| Empresas / Vehículos / Usuarios | "Nueva empresa" / "Nuevo vehículo" / "Nuevo usuario" | — |

---

## 3. Pantallas

### 3.0 Convenciones comunes

- Cargando (primera lectura de Dexie > 150 ms): esqueletos `bg-segmento animate-pulse` con la forma final (no spinners de página). Tablas: 5 filas esqueleto de `TablaResponsive cargando`.
- Error de lectura local: `Aviso tono="peligro"` "No pudimos cargar los datos. Recarga la página." + `Boton variante="secundario"` "Recargar".
- Sin conexión: `IndicadorConexion` global; ninguna pantalla se bloquea (todo es local). Solo "Exportar Excel" y fotos funcionan igual. Se agrega el texto "Se sincronizará cuando vuelva la señal" en los toasts de guardado mientras `!enLinea`.
- Guardado exitoso: navegar + `notificar()`. Error al guardar: quedarse + `Aviso` peligro sobre el botón "No pudimos guardar. Tus datos siguen aquí; intenta de nuevo."
- Validación: on blur y al enviar; al enviar con errores, foco al primer campo y `AvisoErrores` "Revisa los 2 campos marcados".
- Volver con cambios sin guardar: `Modal tamano="confirmacion"` "¿Salir sin guardar?" · "Se perderán los datos ingresados." · "Seguir aquí" / "Salir".
- Montos: siempre `cifras`, alineados a la derecha en tablas y desgloses.
- `document.title` = "{título} · +Viajes".

---

## 3.A Conductor

### A1. Hoy (`/app`)

**Jerarquía**: fecha + saludo → tarjeta vehículo del día (tinta) → **Próximo viaje** (o viaje en curso) → Viajes de hoy → Tu día (resumen $) → acciones secundarias.

**Móvil (390)**
```
 Viernes 27 de noviembre             [🔔]   14 texto-2
 Hola, Rodrigo                               H1 24
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
▓ Vehículo de hoy          [KTRL·21]▓   ChipPatente
▓ Hyundai H-1 2022                  ▓   18 bold
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓   (compacta: sin odómetro ni combustible)
 Próximo viaje                 en 25 min    H2 18 · derecha text-primario 14
┌───────────────────────────────────┐
│ 10:30                (Programado) │   cifras 32 text-primario
│ María José Pérez · 3 pasajeros    │   16 semibold
│ ○ Las Condes, Av. Apoquindo 4500  │   ruta vertical (TarjetaRuta lectura)
│ ┆                                 │
│ ● Aeropuerto AMB, Terminal Nac.   │
│ [▣] Agroindustrial del Maipo      │   14 texto-2, icono Building2
│ Nota: maleta grande, esperar en   │   14, solo si notas_despacho
│ recepción.                        │
│ ┌──────────┐┌────────────────────┐│
│ │[✆]Llamar ││[▶] Iniciar viaje   ││   secundario 56 · primario 56
│ └──────────┘└────────────────────┘│   grid 1fr_2fr
└───────────────────────────────────┘
 Viajes de hoy (4)                           H2
┌───────────────────────────────────┐
│[◷] 10:30 Las Condes → Aeropuerto  │   FilaLista; icono concepto tiempo
│    María José P. · Agroindustrial │
│                      (Programado)>│
│[◷] 14:00 Aeropuerto → Providencia │
│    Juan Soto · Particular  (Prog.)>│
│[✓] 06:10 Maipú → San Bernardo     │   completado: icono neutro
│    $22.858 · (Pagado)            >│
│[✓] 05:40 Ñuñoa → Aeropuerto       │
│    $31.420 · (Pendiente)         >│
└───────────────────────────────────┘
 Tu día                                      H2
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓   ResumenDia (tinta)
▓ Cobrado hoy          Mi comisión  ▓
▓ $54.278              $10.856      ▓   cifras 24 blanco / 24 blanco
▓ ───────────────────────────────── ▓
▓ 2 viajes · 41,2 km · $31.420 por  ▓   14 sobre-oscuro
▓ cobrar                            ▓
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
[+  Registrar viaje sin despacho     ]   secundario 56 texto primario
[⛽ Registrar carga de combustible    ]   secundario 56 texto combustible
──────────── NavInferior ─────────────
```

**Con viaje en curso**: "Próximo viaje" se reemplaza por `TarjetaViajeActivo` (existente, ajustada): tarjeta `bg-primario` 72+ px "● En curso · VJ-0143" + cronómetro + "María José Pérez · Las Condes → Aeropuerto" + "Volver al viaje >". El botón "Iniciar viaje" de los demás programados queda deshabilitado con ayuda "Termina el viaje en curso para iniciar otro".

**Escritorio (1280)**
```
[Logo  Hoy  Mis viajes  Combustible  Pagos  Perfil ········· (estado)  [+ Registrar viaje]]
 Viernes 27 de noviembre
 Hola, Rodrigo
┌──────────────── col 7 ──────────────────┐ ┌────────── col 5 ─────────────┐
│ Próximo viaje                 en 25 min │ │▓ Vehículo de hoy  [KTRL·21] ▓│
│ ┌─────────────────────────────────────┐ │ │▓ Hyundai H-1 2022           ▓│
│ │ 10:30  María José Pérez · 3 pas.    │ │ ├──────────────────────────────┤
│ │ ○ Las Condes → ● Aeropuerto AMB     │ │ │▓ Tu día (ResumenDia)        ▓│
│ │ Agroindustrial del Maipo · Nota…    │ │ │▓ Cobrado $54.278  Comisión  ▓│
│ │ [✆ Llamar] [▶ Iniciar viaje]        │ │ │▓ $10.856 · 2 viajes…        ▓│
│ └─────────────────────────────────────┘ │ ├──────────────────────────────┤
│ Viajes de hoy (4)                       │ │ [+ Registrar viaje sin desp.]│
│ (ListaFilas, 4 filas)                   │ │ [⛽ Registrar carga]          │
└─────────────────────────────────────────┘ └──────────────────────────────┘
```
"Llamar" en escritorio muestra el número como texto ("+56 9 1234 5601") y sigue siendo `tel:`.

**Componentes**: `EncabezadoPagina` (sin volver), `Tarjeta variante="tinta"`, `ChipPatente`, `TarjetaProximoViaje` (nuevo dominio, §5), `TarjetaRuta` modo lectura → `RutaViaje` (§5), `Boton`/`BotonEnlace`, `ListaFilas` + `FilaLista` + `IconoFila`, `InsigniaViaje`, `InsigniaPago`, `ResumenDia` (§5), `TarjetaViajeActivo`, `NavInferior`.

**Microcopy**
| Elemento | Texto |
|---|---|
| Vehículo | "Vehículo de hoy" |
| Sin vehículo | `EstadoVacio compacta` icono `Car`: "Sin vehículo asignado hoy" · "Pídele uno a despacho. Igual puedes registrar viajes." |
| Próximo | "Próximo viaje" · tiempo relativo "en 25 min" / "en 2 h" / "atrasado 10 min" (`text-alerta`) |
| Botones | "Llamar" · "Iniciar viaje" · cargando "Iniciando…" |
| Lista | "Viajes de hoy ({n})" |
| Tu día | "Cobrado hoy" · "Mi comisión" · "{n} viajes · {km} km · {monto} por cobrar" (si 0 por cobrar: "Todo cobrado") |
| Acciones | "Registrar viaje sin despacho" · "Registrar carga de combustible" |
| Vacío (sin viajes hoy) | En lugar de Próximo + lista: `EstadoVacio` icono `CalendarCheck` concepto tiempo: "No tienes viajes asignados hoy" · "Cuando despacho te asigne uno, aparecerá aquí." · acción `BotonEnlace` secundario "Registrar viaje sin despacho" |
| Todos completados | Próximo se reemplaza por `Aviso tono="exito"` "Terminaste los viajes de hoy" · "Mañana tienes 3 viajes programados." |
| Toast al iniciar | "Viaje iniciado · VJ-0142" |
| Error al iniciar con otro en curso | `Aviso alerta` "Ya tienes un viaje en curso. Termínalo antes de iniciar otro." + "Ir al viaje" |

**Estados**: cargando = esqueleto de tarjeta vehículo (72 px) + próximo (220 px) + 3 filas. Sin conexión: igual; el `IndicadorConexion` aparece sobre la nav.
**Accesibilidad**: "Próximo viaje" es `<section aria-labelledby>`; el botón Llamar tiene `aria-label="Llamar a María José Pérez, +56 9 1234 5601"`. El tiempo relativo se recalcula cada minuto sin live region. "Iniciar viaje" deshabilitado usa `aria-disabled` + `aria-describedby` a la ayuda (sigue enfocable).

---

### A2. Viaje en curso (`/app/viajes/:id/en-curso`)

**Jerarquía**: encabezado tinta con estado + cronómetro → pasajero y ruta → notas → barra fija "Terminar viaje".

**Móvil (390)**
```
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
▓[←]  (● En curso)          VJ-0142 ▓   EncabezadoPagina variante tinta
▓                                   ▓
▓            00:23:10               ▓   Cronometro 44 bold, blanco
▓        Inicio 10:32 · 23 min      ▓   14 sobre-oscuro
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
┌───────────────────────────────────┐
│ Pasajero                          │   etiqueta 14
│ María José Pérez                  │   18 semibold
│ +56 9 1234 5601 · 3 pasajeros     │
│ [✆        Llamar al pasajero     ]│   secundario 56
└───────────────────────────────────┘
┌───────────────────────────────────┐
│ ○ Las Condes, Av. Apoquindo 4500  │   RutaViaje
│ ┆                                 │
│ ● Aeropuerto AMB, Terminal Nac.   │
│ ───────────────────────────────── │
│ Empresa   Agroindustrial del Maipo│   <dl> 2 col
│ Tarifa    Oficina central         │   (conductor sí ve la tarifa)
│ Vehículo  [KTRL·21]               │
└───────────────────────────────────┘
░ Nota de despacho                  ░   Aviso tono info
░ Maleta grande, esperar en recep.  ░
══════════════════════════════════════
[■          Terminar viaje           ]   BarraAccionFija, primario 56
```

**Escritorio (1280)**: 2 columnas (7 + 5). Izquierda: tarjeta tinta grande con cronómetro 56 px + pasajero + ruta + datos. Derecha `sticky top-24`: "Llamar al pasajero" (secundario) y "Terminar viaje" (primario), y debajo "Cancelar viaje" como `Boton variante="fantasma"` texto peligro (solo si el viaje es `origen_registro = conductor`; si vino de despacho, el conductor no cancela: texto "Si el viaje no se realizó, avisa a despacho.").

**Microcopy**
| Elemento | Texto |
|---|---|
| Estado | "En curso" |
| Bajo cronómetro | "Inicio {HH:mm} · {n} min" |
| Botones | "Llamar al pasajero" · "Terminar viaje" |
| Confirmación terminar | No hay modal: terminar fija `fin_at = ahora` y navega a Completar viaje (las horas son editables ahí). |
| Toast | "Viaje terminado. Completa los datos para guardarlo." |
| Sin teléfono | Botón Llamar oculto; texto "Sin teléfono registrado" |

**Accesibilidad**: cronómetro con `role="timer"` sin `aria-live`; `aria-label` "23 minutos en curso" actualizado cada minuto. Volver (←) lleva a Hoy, no termina el viaje. Mantener pantalla encendida con `navigator.wakeLock` si existe (try/catch).

---

### A3. Completar viaje (`/app/viajes/:id/completar`)

Se llega al terminar un viaje o desde Nuevo viaje sin despacho (A4, mismo formulario con más campos arriba). Es **la pantalla estrella de la demo**.

**Jerarquía**: resumen del viaje (código, pasajero, ruta) → Horario (azul) → Recorrido (km, peaje, estacionamiento) → Pasajeros y tarifa → **Tarjeta de cálculo en vivo** → Medio de pago → Comentario → Guardar.

**Móvil (390)**
```
[←]  Completar viaje                       EncabezadoPagina
     VJ-0142 · María José Pérez            subtitulo
 Horario                                    H2 18
┌────────────────┐┌────────────────┐
│Hora inicio     ││Hora término    │       CampoTexto type=time 52
│|10:32       ◷| ││|11:04       ◷| │       adorno Clock text-primario
└────────────────┘└────────────────┘
 Duración: 32 min                           14 text-primario cifras
 Recorrido                                  H2
 Kilómetros
|18,4                              km|      CampoNumero decimales=1
┌────────────────┐┌────────────────┐
│Peaje / TAG     ││Estacionamiento │       CampoNumero prefijo $, decimales=0
│|$ 1.850       |││|$ 0           | │       etiqueta con punto 8px tag
└────────────────┘└────────────────┘
 Pasajeros y tarifa                         H2
 N.º de pasajeros
|[−]          3             [+]    |        Stepper (§5) 52 px
 Empresa
|Agroindustrial del Maipo          ⌄|       CampoSelect
 Tarifa
|Oficina central · variable        ⌄|       CampoSelect, detalle "$2.000 + $720/km + $180/min"
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓       TarjetaCalculoViaje (§4.1)
▓ Pago Móvil                        ▓
▓ $22.858                           ▓       cifras 32 blanco
▓ ───────────────────────────────── ▓
▓ Bajada                     $2.000 ▓
▓ Km  18,4 × $720           $13.248 ▓
▓ Minutos  32 × $180         $5.760 ▓       "32" en primario-oscuro
▓ Peaje                      $1.850 ▓       tag-oscuro
▓ Estacionamiento                $0 ▓       tag-oscuro
▓ ───────────────────────────────── ▓
▓ Mi comisión · 20 %         $4.572 ▓       cifras 20 semibold blanco
▓ [✎ Ingresar monto a mano]         ▓       enlace sobre oscuro 44 px
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
 Medio de pago                              H2
(Efectivo)(Transferencia)(Pendiente)        SelectorChips columnas=3
 Efectivo marca el viaje como pagado.       ayuda dinámica 14
 Comentario de pago
|Traslado Las Condes a Pudahuel (3 |        AreaTexto, autogenerado
| pasajeros)                        |
 Se genera solo. Puedes editarlo.          ayuda
══════════════════════════════════════
 Pago Móvil $22.858 · Pendiente            BarraAccionFija.resumen
[✓          Guardar viaje            ]
```

**Escritorio (1280)**: 2 columnas dentro de `max-w-[1120px]`: izquierda (7) el formulario en una `Tarjeta p-6`; derecha (5) `sticky top-24` con la `TarjetaCalculoViaje` + medio de pago + botón "Guardar viaje" (240 px, ancho completo de la columna). Es la única excepción a "formularios en 1 columna" de UX-1, porque el cálculo en vivo debe verse mientras se escribe.

```
            [← Volver] Completar viaje · VJ-0142 · María José Pérez
┌──────────────── col 7 ──────────────────┐ ┌──────── col 5 (sticky) ──────┐
│ Horario  |10:32| |11:04|  32 min        │ │▓ Pago Móvil $22.858         ▓│
│ Recorrido |18,4 km| |$1.850| |$0|       │ │▓ desglose 5 líneas          ▓│
│ Pasajeros [−] 3 [+]                     │ │▓ Mi comisión (20 %) $4.572  ▓│
│ Empresa |____________⌄| Tarifa |_____⌄| │ ├──────────────────────────────┤
│ Comentario |__________________________| │ │ Medio de pago (chips)        │
│                                         │ │ [✓ Guardar viaje           ] │
└─────────────────────────────────────────┘ └──────────────────────────────┘
```

**Variantes de la tarjeta de cálculo** (detalle en §4.1):
- Tarifa fija por pasajero: líneas "Tarifa pasajero (A. Soto) $18.500", "Minutos extra 13 × $230 $2.990" (si minutos ≤ incluidos: "Minutos extra 0 de 45 incluidos $0"), peaje, estacionamiento.
- Pasajero no está en la lista o empresa PARTICULAR o sin tarifa: la tarjeta muestra el campo **"Pago Móvil"** como `CampoNumero` dentro de la tarjeta (input claro sobre tinta) + insignia "Monto manual"; Valor sigue calculándose en vivo.
- "Ingresar monto a mano" (con tarifa): abre la misma edición inline con dos campos "Pago Móvil" y "Mi comisión", botón "Volver al cálculo".

**Microcopy y validaciones**
| Campo | Etiqueta | Placeholder / ayuda | Validación |
|---|---|---|---|
| Hora inicio | "Hora inicio" | precargada | "Ingresa la hora de inicio" |
| Hora término | "Hora término" | precargada | "Ingresa la hora de término" · si término < inicio: ayuda (no error) "Termina al día siguiente · {n} min" |
| Duración | — | "Duración: 32 min" / "Duración: 1 h 12 min" | si > 5 h: aviso `text-alerta` "¿Seguro? El viaje dura más de 5 horas." |
| Km | "Kilómetros" | placeholder "0,0" | vacío: "Ingresa los kilómetros" · < 0: "Los kilómetros no pueden ser negativos" · > 500: aviso "Son más de 500 km. Revisa el número." |
| Peaje | "Peaje / TAG" | placeholder "0" · ayuda "En pesos, no en miles" | negativo: "Debe ser 0 o más" |
| Estacionamiento | "Estacionamiento" | placeholder "0" | igual |
| Pasajeros | "N.º de pasajeros" | — | mín. 1, máx. 15. Cambiar el n.º puede cambiar la tarifa (variantes): toast "Cambiamos la tarifa a «5 a 7 pasajeros»" |
| Empresa | "Empresa" | "Elige la empresa" | "Elige la empresa o «Particular»" |
| Tarifa | "Tarifa" | "Elige una tarifa" · detalle por opción | Si la empresa no tiene tarifas activas: campo oculto + cobro manual |
| Pago Móvil manual | "Pago Móvil" | "$ 0" · ayuda "Monto cobrado al cliente" | "Ingresa el monto cobrado" · 0: "El monto debe ser mayor a $0" |
| Medio de pago | "Medio de pago" | ayudas: Efectivo "Efectivo marca el viaje como pagado." · Transferencia "Quedará pendiente hasta que se registre el pago." · Pendiente "El cliente pagará después." | requerido: "Elige cómo pagó el cliente" |
| Comentario | "Comentario de pago" | ayuda "Se genera solo. Puedes editarlo." | máx. 200 |
| Botón | "Guardar viaje" · "Guardando…" | | |
| Toast | "Viaje guardado · $22.858" (efectivo: "Viaje guardado y pagado · $22.858") | | |

Después de guardar: a Hoy (o a Mis viajes si venía de allí). Si medio = transferencia, el toast lleva acción "Subir comprobante" → Nuevo pago con este viaje preseleccionado.

**Accesibilidad**: grupos con `<fieldset><legend>` (Horario, Recorrido, Pasajeros y tarifa, Medio de pago). La tarjeta de cálculo anuncia con 500 ms de espera vía `<output aria-live="polite">` solo "Pago Móvil $22.858, tu comisión $4.572" (patrón de `TotalCalculado`); el desglose es una `<dl>` legible al navegar. Teclado: `inputMode="decimal"` en km, `numeric` en montos; `enterKeyHint="next"`.

---

### A4. Nuevo viaje sin despacho (`/app/viajes/nuevo`)

Mismo formulario que A3 con un bloque inicial **"Pasajero y ruta"**. No hay paso "en curso": el conductor registra un viaje ya hecho (caso típico: lo tomó en la calle o le avisaron por teléfono). Opción secundaria "Iniciar ahora" para viajes que recién empiezan.

**Móvil (390)**
```
[←]  Registrar viaje
     Sin despacho · {fecha de hoy}
 ¿El viaje ya terminó?
( Ya terminó )( Empieza ahora )             ControlSegmentado
 Pasajero y ruta                            H2
 Nombre del pasajero
|Ej.: Juan Soto                       |    CampoTexto + lista de frecuentes
 Teléfono (opcional)
|+56 9                                |    type=tel
┌───────────────────────────────────┐
│ ○ Origen |¿Desde dónde?         | │      TarjetaRuta (existente)
│ ┆                            [⇅]  │
│ ● Destino |¿A dónde?            | │
└───────────────────────────────────┘
 Vehículo
|Hyundai H-1 · KTRL·21               ⌄|
 Fecha
|27-11-2026                          ◷|
 ...(Horario, Recorrido, Pasajeros y tarifa, tarjeta de cálculo,
     Medio de pago, Comentario: idéntico a A3)...
══════════════════════════════════════
[✓          Guardar viaje            ]
```
Con "Empieza ahora": se ocultan horario, recorrido, cálculo, medio de pago y comentario; el botón es "Iniciar viaje" y lleva a A2.

**Escritorio**: idéntico a A3 (formulario a la izquierda, cálculo sticky a la derecha). Con "Empieza ahora", columna única 640 px.

**Microcopy**
| Elemento | Texto / validación |
|---|---|
| Título | "Registrar viaje" · subtítulo "Sin despacho · Viernes 27 de noviembre" |
| Segmentado | "¿El viaje ya terminó?" · "Ya terminó" / "Empieza ahora" |
| Pasajero | placeholder "Ej.: Juan Soto" · "Ingresa el nombre del pasajero" |
| Frecuentes | lista bajo el campo "Pasajeros frecuentes" (`role="listbox"`), cada opción "Nombre · +56 9 1234 56xx · Empresa"; al elegir completa teléfono y empresa |
| Teléfono | placeholder "+56 9 1234 5678" · "Revisa el teléfono. Ejemplo: +56 9 1234 5678" (acepta +XX extranjeros) |
| Origen / destino | "¿Desde dónde?" / "¿A dónde?" · "Indica el origen" / "Indica el destino" |
| Fecha | "Fecha" · no puede ser futura: "La fecha no puede ser posterior a hoy" |
| Botón | "Guardar viaje" / "Iniciar viaje" |
| Toast | "Viaje registrado · VJ-0151 · $18.400" |

---

### A5. Mis viajes (`/app/viajes`)

**Móvil (390)**
```
 Mis viajes                                 H1
 Noviembre 2026            [‹] [›]          SelectorMes compacto
|🔍 Pasajero, origen o destino        |    CampoTexto type=search
(Todos)(Pendiente de pago 7)(Pagados)(Empresa ⌄)  SelectorChips variante filtro, scroll-x
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓      ResumenMes (tinta compacta)
▓ 84 viajes  Pago Móvil   Mi comisión▓
▓            $2.982.617   $620.703   ▓
▓ Por cobrar $412.300 (7 viajes)     ▓   logo-mas sobre tinta (no ámbar oscuro)
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
 Hoy · Viernes 27                 $54.278   cabecera de grupo sticky 14 semibold
┌───────────────────────────────────┐
│ 06:10 Maipú → San Bernardo  $22.858│   FilaViaje (ajustada)
│ Agroindustrial · VJ-0141   +$4.572 │   comisión 14 texto-2
│ (✓ Pagado)                       > │
├───────────────────────────────────┤
│ 05:40 Ñuñoa → Aeropuerto    $31.420│
│ Particular · VJ-0140       +$6.284 │
│ (◷ Pendiente) (Monto manual)     > │
└───────────────────────────────────┘
 Jueves 26                       $98.120
 ...
```

**Escritorio**: encabezado con buscador + filtros en una fila; `ResumenMes` como `FranjaTotales` horizontal; lista agrupada en `Tarjeta` de 1 columna `max-w-[1120px]` con filas en tabla ligera: Hora · Ruta · Empresa · Pago Móvil · Comisión · Estado de pago · chevron (`TablaResponsive` con `agrupar`, §5).

**Microcopy**
| Elemento | Texto |
|---|---|
| Buscador | placeholder "Pasajero, origen o destino" · `aria-label="Buscar viajes"` |
| Filtros | "Todos" · "Pendiente de pago {n}" · "Pagados" · "Empresa" (abre `CampoSelect` en `HojaInferior`; al elegir, el chip dice el nombre corto y lleva × "Quitar filtro de empresa") |
| Grupo | "Hoy · Viernes 27", "Ayer · Jueves 26", luego "Miércoles 25" + total del día |
| Fila | hora + ruta por comuna, empresa corta + código, monto, "+$4.572" comisión, `InsigniaPago`; programados futuros no aparecen (están en Hoy); cancelados con `InsigniaViaje` peligro y monto tachado |
| Vacío mes | `EstadoVacio` icono `Route`: "Sin viajes en noviembre" · "Los viajes que completes aparecerán aquí." |
| Vacío filtro | `EstadoVacio compacta` icono `SearchX`: "Ningún viaje coincide" · `Boton fantasma` "Limpiar filtros" |

**Accesibilidad**: cabeceras de día son `<h2>`; cada fila es un enlace con `aria-label` "VJ-0141, 06:10, Maipú a San Bernardo, $22.858, pagado". Los chips de filtro con contador anuncian "Pendiente de pago, 7 viajes".

---

### A6. Detalle de viaje (conductor) (`/app/viajes/:id`)

**Móvil (390)**
```
[←]  VJ-0141                    [⋯]        EncabezadoPagina; ⋯ = "Editar" (solo hoy y no pagado)
     Viernes 27 de noviembre
 (Completado) (✓ Pagado · Efectivo)        InsigniaViaje + InsigniaPago
┌───────────────────────────────────┐
│ María José Pérez · 3 pasajeros    │
│ +56 9 1234 5601            [✆]    │   botón 44 Llamar
│ ○ Maipú, Av. Pajaritos 2100       │
│ ┆  06:10                          │   horas en primario
│ ● San Bernardo, Planta            │
│    06:42 · 32 min                 │
└───────────────────────────────────┘
┌──────────┐┌──────────┐┌──────────┐
│⊙ Km      ││◷ Minutos ││▣ Peaje   │      MiniDato ×3 (km, tiempo, tag)
│ 18,4     ││ 32       ││ $1.850   │
└──────────┘└──────────┘└──────────┘
▓ TarjetaCalculoViaje modo lectura  ▓      mismo desglose de A3, sin enlaces
┌───────────────────────────────────┐
│ Empresa   Agroindustrial del Maipo│   <dl>
│ Tarifa    Oficina central         │
│ Vehículo  [KTRL·21]               │
│ Comentario Traslado Maipú a San   │
│           Bernardo (3 pasajeros)  │
│ Origen    Despacho · Carla Díaz   │
└───────────────────────────────────┘
 Pago                                       H2 (solo si hay PagoRecibido)
┌───────────────────────────────────┐
│[✓] Transferencia $22.858  28 nov  │   FilaLista a detalle del pago
│    N.º op. 0045821 · Ver compr.  >│
└───────────────────────────────────┘
══════════════════════════════════════
[↑  Subir comprobante de pago        ]    solo si Pendiente; secundario
```
**Escritorio**: 7 + 5; izquierda pasajero/ruta/mini-datos/datos; derecha cálculo + pago + acción.
**Microcopy**: "Subir comprobante de pago"; "Editar" (habilitado mientras el viaje sea de hoy y `estado_pago = pendiente`; si no: ayuda en el menú "Para corregir este viaje, avisa al administrador."). Viaje programado: muestra "Iniciar viaje" en la barra. Cancelado: `Aviso peligro` "Viaje cancelado por despacho · Motivo: cliente canceló".

---

### A7. Combustible (`/app/combustible`) y Nueva carga (`/app/combustible/nueva`)

**Combustible — Móvil (390)**
```
 Combustible                                H1
 Noviembre 2026            [‹] [›]
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
▓ Total del mes                     ▓
▓ $790.000                          ▓   cifras 32 combustible-oscuro
▓ 11 cargas · 612,4 L               ▓
▓ (! 2 con documento faltante)      ▓   pastilla alerta-suave/alerta
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
[⛽        Registrar carga           ]     primario combustible 56
 Cargas                                     H2
┌───────────────────────────────────┐
│[⛽] 26 nov · Copec Vespucio $60.000│   FilaLista icono combustible
│     Diésel · 48,0 L · KTRL·21     │
│     (✓ Comprobante)(✓ Boleta)    >│   EstadoDocumentos (§4.2)
├───────────────────────────────────┤
│[⛽] 22 nov · Shell Américo  $70.000│
│     Diésel · 56,2 L               │
│     (✓ Comprobante)(! Falta boleta)>│
└───────────────────────────────────┘
──────────── NavInferior ─────────────
```
**Escritorio**: izquierda (5) tarjeta total + botón; derecha (7) lista. Filas con "Completar" (`Boton` pequeño secundario) cuando falta un documento.

**Nueva carga — Móvil (390)**
```
[←]  Registrar carga
     Hyundai H-1 · KTRL·21  [Cambiar]
 Lo esencial                                H2
┌────────────────┐┌────────────────┐
│Monto total     ││Litros          │       CampoNumero $ · L 1 decimal
│|$ 60.000      |││|48,0       L  | │
└────────────────┘└────────────────┘
 Tipo de combustible
(93)(95)(97)(Diésel ✓)                     SelectorChips columnas=4 combustible
 Estación (opcional)
|Ej.: Copec Vespucio Sur              |
 Fecha
|27-11-2026                            |
┌─ 1  Comprobante de transferencia ─────┐  BloqueDocumento (§4.2)
│ (! Falta)                             │  insignia de estado arriba a la derecha
│ ┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐  │  CampoFoto bloque
│   [📷] Tomar foto del comprobante     │
│ └ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘  │
│ Monto        |$ 60.000  | (igual al   │  autocompletado, ayuda "Del monto total"
│ Fecha        |27-11-2026|  total ✓)   │
│ N.º operación|Ej.: 0045821          | │
└───────────────────────────────────────┘
┌─ 2  Boleta ───────────────────────────┐
│ (✓ Completa)                          │
│ [▣ miniatura] boleta.jpg  [Cambiar][×]│
│ RUT emisor   |76.123.456-7          | │
│ Neto |$ 50.420|  IVA |$ 9.580|        │
│ Total        |$ 60.000              | │
│ ✓ Neto + IVA = total                  │  validación en vivo, text-exito + icono
│ Litros |48,0 L|  Tipo (Diésel ⌄)      │
│ Patente      |KTRL·21               | │
│ Fecha        |27-11-2026            | │
└───────────────────────────────────────┘
░ Puedes guardar sin la boleta y      ░    Aviso alerta solo si falta un doc
░ subirla después. Quedará como       ░
░ «Falta boleta».                     ░
══════════════════════════════════════
[⛽          Guardar carga            ]     BarraAccionFija combustible
```
**Escritorio**: columna única 640 px; los dos bloques de documento lado a lado en `xl` (2 × 300 px) bajo "Lo esencial".

**Autocompletar entre bloques** (sin pisar lo escrito por el usuario): Monto total → Comprobante.monto y Boleta.total; Litros → Boleta.litros; Tipo → Boleta.tipo; Fecha → ambas fechas; Patente del vehículo → Boleta.patente; Boleta.total → Neto = round(total/1,19) e IVA = total − neto (solo si neto e IVA están vacíos). Cada campo autocompletado muestra ayuda "Copiado de «Monto total»" hasta que se edite.

**Microcopy y validaciones**
| Campo | Etiqueta | Placeholder / ayuda | Validación |
|---|---|---|---|
| Monto total | "Monto total" | "$ 0" | "Ingresa el monto pagado" |
| Litros | "Litros" | "0,0" | "Ingresa los litros" · > 120: aviso "Son más de 120 litros. Revisa." |
| Tipo | "Tipo de combustible" · "93", "95", "97", "Diésel" | preseleccionado el del vehículo | requerido |
| Estación | "Estación" (opcional) | "Ej.: Copec Vespucio Sur" | — |
| Foto comprobante | "Foto del comprobante" | "Tomar foto del comprobante" / escritorio "Subir foto o arrastrar aquí" · ayuda "Que se lean el monto y el n.º de operación" | — |
| N.º operación | "N.º de operación" | "Ej.: 0045821" | — |
| Monto comprobante ≠ total | — | — | aviso no bloqueante `text-alerta`: "No coincide con el monto total ($60.000)." |
| Foto boleta | "Foto de la boleta" | ayuda "Que se lean el RUT, el total y los litros" | — |
| RUT emisor | "RUT emisor" | "76.123.456-7" | formato: "Revisa el RUT. Ejemplo: 76.123.456-7" |
| Neto / IVA / Total | "Neto", "IVA", "Total" | — | neto+IVA ≠ total (±1): error bloqueante en Total "Neto + IVA ($59.990) no suma el total ($60.000)" · IVA ≠ 19 % del neto: aviso "El IVA no es el 19 % del neto ($9.580). Revisa la boleta." |
| Botón | "Guardar carga" · "Guardando…" | | |
| Toast | completa: "Carga guardada · $60.000" · incompleta: "Carga guardada · Falta boleta" con acción "Completar" | | |

Un documento se considera **completo** si tiene foto **y** su monto/total. Se puede guardar con 0, 1 o 2 documentos (EF: estado derivado).

**Accesibilidad**: cada bloque es `<fieldset>` con `<legend>` "Comprobante de transferencia" / "Boleta"; la insignia de estado está dentro del legend como texto ("Falta" / "Completo") para que el lector la lea. La validación neto+IVA se anuncia por `aria-live="polite"` solo al salir del campo Total.

---

### A8. Pagos recibidos (conductor) (`/app/pagos`) y Nuevo pago (`/app/pagos/nuevo`)

**Pagos — Móvil (390)**
```
[←]  Pagos recibidos                        (desde Más)
░ Tienes 7 viajes con pago pendiente ░     Aviso alerta
░ por $412.300.                       ░
░ [Subir comprobante]                 ░
 Comprobantes subidos                       H2
┌───────────────────────────────────┐
│[↓] $54.278 · 26 nov               │   FilaLista icono HandCoins concepto dinero
│    Banco Estado · 2 viajes        │
│    N.º op. 0045821               >│
└───────────────────────────────────┘
```
**Nuevo pago — Móvil (390)**
```
[←]  Subir comprobante
 Foto del comprobante
┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─┐
  [📷] Tomar foto del comprobante
└ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─┘
┌────────────────┐┌────────────────┐
│Monto           ││Fecha           │
│|$ 54.278      |││|26-11-2026    |│
└────────────────┘└────────────────┘
 Origen
|Ej.: Banco Estado, Juan Soto         |
 N.º de operación (opcional)
|Ej.: 0045821                          |
 ¿Qué viajes paga?                         H2
┌───────────────────────────────────┐
│[■] 26 nov · Ñuñoa → Aeropuerto     │   SelectorViajesPago (§5): checkbox 44
│    Particular · VJ-0140   $31.420  │
│[■] 26 nov · Maipú → San Bernardo   │
│    Agroindustrial · VJ-0138 $22.858│
│[ ] 25 nov · Providencia → Las Cond.│
│    Constructora · VJ-0133 $14.900  │
└───────────────────────────────────┘
▓ Seleccionado      $54.278         ▓      barra de cuadre tinta compacta
▓ Monto del pago    $54.278  ✓ Cuadra▓     texto blanco + icono CircleCheck exito-oscuro
══════════════════════════════════════
[↑          Guardar pago             ]
```
Cuadre (`CuadrePago`): "Cuadra" (icono `CircleCheck` `exito-oscuro`), "Faltan $8.000 por asociar" o "Los viajes suman $8.000 más que el pago" (icono `TriangleAlert`, texto `logo-mas`). Se permite guardar si no cuadra (aviso, no bloqueo): los viajes cubiertos completamente pasan a Pagado; regla EF 9.

**Microcopy**: "Subir comprobante" · "Monto" · "Fecha" · "Origen" placeholder "Ej.: Banco Estado, Juan Soto" ("Indica quién transfirió") · "¿Qué viajes paga?" · vacío: `EstadoVacio compacta` "No tienes viajes pendientes de pago" · botón "Guardar pago" · toast "Pago guardado · 2 viajes quedaron pagados". Vacío de lista: `EstadoVacio` icono `HandCoins` "Aún no subes comprobantes" · "Cuando un cliente te transfiera, sube aquí el comprobante."

---

### A9. Perfil (`/app/perfil`)

Igual al actual (captura `movil-09-perfil`) con estos cambios: bloque datos (nombre, RUT, correo, teléfono), "Vehículo habitual" (tinta compacta con `ChipPatente`), "Sincronización" (estado + "Sincronizar ahora" + "{n} registros pendientes"), "Cuenta demo" (§7: "Cambiar de cuenta demo") y "Cerrar sesión" (`Boton variante="secundario"` texto peligro). Se eliminan referencias a odómetro y TAG.
Microcopy de cerrar sesión con pendientes: `Modal` "¿Cerrar sesión?" · "Tienes 3 registros sin sincronizar. Se guardarán en este teléfono." · "Cancelar" / "Cerrar sesión".

---

## 3.B Despachador

### B1. Despacho del día — Tablero (`/despacho`, también `/admin/despacho`)

Patrón completo en §4.4. Aquí, layout y microcopy.

**Móvil (390)**
```
 Despacho                                   H1
 Viernes 27 de noviembre   [‹][Hoy][›]      SelectorDia
 (Conductor: Todos ⌄)                       chip filtro → HojaInferior
[Programados 5][En curso 1][Completados 4]  pestañas con contadores
 ─────────────────────────────────────
┌───────────────────────────────────┐
│ 10:30                (Programado) │   TarjetaDespacho (§5)
│ María José Pérez · 3 pas.         │
│ Las Condes → Aeropuerto AMB       │
│ [KTRL·21] Rodrigo Muñoz           │   ChipPatente compacto + conductor
│ Agroindustrial del Maipo          │
│                         [⋯]       │   44×44: Ver, Editar, Duplicar, Cancelar
├───────────────────────────────────┤
│ 14:00 (Programado)(! Sin conductor)│
│ Juan Soto · 1 pas.                │
│ Aeropuerto → Providencia          │
│ [Asignar conductor]               │   Boton secundario 44
└───────────────────────────────────┘
──────── NavInferior (4, "Nuevo viaje" central) ─────────
```
En móvil se usan **pestañas** (no secciones apiladas) para que lo programado quede arriba sin scroll. Pestaña inicial: "Programados" (o "En curso" si alguno supera 2 h).

**Escritorio (1280)**
```
[sidebar] Despacho                               (estado)   [+ Nuevo viaje]
          Viernes 27 de noviembre  [‹][Hoy][›]   Conductor (Todos ⌄)  Vehículo (Todos ⌄)
          ┌── Programados (5) ──────┐┌── En curso (1) ─────────┐┌── Completados (4) ─────┐
          │ 10:30 María José Pérez  ││ ● 09:50 · 00:42:10      ││ ✓ 06:10 Maipú → S.Bdo. │
          │ Las Condes → Aeropuerto ││ Pedro Lagos · 2 pas.    ││ R. Muñoz · KTRL·21     │
          │ R. Muñoz · KTRL·21  [⋯] ││ Ñuñoa → Santiago Centro ││ 06:10–06:42 · 18,4 km  │
          ├─────────────────────────┤│ C. Herrera · PHXD·58    ││                        │
          │ 14:00 Juan Soto         │└─────────────────────────┘│ ...                    │
          │ (! Sin conductor)       │                           │                        │
          │ [Asignar conductor]     │                           │                        │
          └─────────────────────────┘                           └────────────────────────┘
          Mañana · Sábado 28 (3 programados)  Ver >
```
Columnas de igual ancho, fondo `bg-segmento`, padding 12, encabezado sticky con contador; tarjetas blancas. Scroll propio por columna solo si supera `100dvh − 200px`.

**Microcopy**
| Elemento | Texto |
|---|---|
| Título | "Despacho" |
| Día | "Hoy" · `aria-label` "Día anterior" / "Día siguiente" |
| Filtros | "Conductor: Todos" · "Vehículo: Todos" |
| Columnas | "Programados ({n})" · "En curso ({n})" · "Completados ({n})" |
| En curso > 2 h | `Insignia alerta` "Más de 2 h" |
| Sin conductor | `Insignia alerta` "Sin conductor" · botón "Asignar conductor" (abre `CampoSelect` en `HojaInferior`/popover) |
| Atrasado | programado con hora pasada > 15 min: `Insignia alerta` "Atrasado 20 min" |
| Menú ⋯ | "Ver detalle" · "Editar" · "Duplicar" · "Cancelar viaje" (texto peligro) |
| Vacío columna | 14 `text-texto-2` centrado: "Sin viajes programados" / "Ninguno en curso" / "Aún no se completan viajes" |
| Vacío día | `EstadoVacio` icono `CalendarPlus` concepto tiempo: "No hay viajes para este día" · acción "Nuevo viaje" |
| Cancelar | `Modal confirmacion` "¿Cancelar el viaje VJ-0145?" · `AreaTexto` "Motivo" placeholder "Ej.: el cliente canceló" (error "Indica el motivo") · "Volver" / `peligro-solido` "Cancelar viaje" · toast "Viaje cancelado" con "Deshacer" |
| Duplicar | abre el formulario con datos copiados y fecha = mañana · toast "Viaje duplicado. Revisa la fecha y la hora." |

**Estados**: cargando = 3 columnas con 2 tarjetas esqueleto. Sin conexión: los viajes creados muestran icono `CloudOff` 16 con `aria-label` "Pendiente de sincronizar".
**Accesibilidad**: cada columna es `<section aria-labelledby>` con `<h2>`; tarjetas `<article>` con el enlace al detalle en el nombre del pasajero. Pestañas móviles con `role="tablist"`/`tab`/`tabpanel`. **Sin arrastrar y soltar**: los cambios de estado los hace el conductor; el despachador solo asigna/edita/cancela.

---

### B2. Nuevo / editar viaje (`/despacho/viajes/nuevo`, `/despacho/viajes/:id/editar`)

**Móvil (390)**
```
[←]  Nuevo viaje
 Cuándo                                     H2
┌────────────────┐┌────────────────┐
│Fecha           ││Hora            │
│|28-11-2026    |││|05:30        ◷|│
└────────────────┘└────────────────┘
(Hoy)(Mañana ✓)(Pasado mañana)              chips atajo de fecha
 Pasajero                                   H2
 Nombre del pasajero
|María                                 |   autocompletar frecuentes
 ┌─────────────────────────────────┐
 │ María José Pérez                │       listbox, filas 56
 │ +56 9 1234 5601 · Agroindustrial│
 │ María Ignacia Rojas             │
 │ +56 9 1234 5617 · Particular    │
 └─────────────────────────────────┘
 Teléfono
|+56 9 1234 5601                       |
 N.º de pasajeros
|[−]          3             [+]        |   Stepper
 Ruta                                       H2
┌───────────────────────────────────┐
│ ○ Origen |Las Condes, Av. Apoq…  | │     TarjetaRuta
│ ┆                            [⇅]  │
│ ● Destino |Aeropuerto AMB        | │
└───────────────────────────────────┘
 Empresa
|Agroindustrial del Maipo             ⌄|
 Tarifa sugerida: Oficina central  Cambiar  ayuda 14, sin montos
 Asignación                                 H2
 Conductor
|Rodrigo Muñoz · 2 viajes ese día     ⌄|   detalle "Libre" / "Ocupado 05:00–06:00"
 Vehículo
|Hyundai H-1 · KTRL·21                ⌄|   preselecciona el habitual
 Notas para el conductor (opcional)
|Ej.: maleta grande, esperar en       |
| recepción                            |
══════════════════════════════════════
[✓          Crear viaje              ]
```
**Escritorio**: `Tarjeta p-6` 640 px, una columna; Fecha/Hora y Conductor/Vehículo en pares. En ≥ xl, a la derecha, panel "Día de Rodrigo Muñoz" (lista compacta de sus viajes ese día) que se actualiza al cambiar conductor o fecha.

**Microcopy y validaciones**
| Campo | Etiqueta | Placeholder / ayuda | Validación |
|---|---|---|---|
| Fecha | "Fecha" | — | "Elige la fecha" · pasada: aviso "La fecha ya pasó. ¿Es un viaje atrasado?" |
| Hora | "Hora" | — | "Indica la hora" |
| Pasajero | "Nombre del pasajero" | "Escribe para buscar frecuentes" | "Ingresa el nombre del pasajero" |
| Teléfono | "Teléfono" | "+56 9 1234 5678" | "Revisa el teléfono. Ejemplo: +56 9 1234 5678" |
| Pasajeros | "N.º de pasajeros" | — | 1 a 15 |
| Origen / destino | "Origen" / "Destino" | "¿Dónde se recoge?" / "¿A dónde va?" | "Indica el origen" / "Indica el destino" |
| Empresa | "Empresa" | "Elige la empresa o «Particular»" | "Elige la empresa" |
| Tarifa | "Tarifa sugerida: {nombre}" + enlace "Cambiar" | — | — |
| Conductor | "Conductor" | "Elige un conductor" · opción "Sin asignar por ahora" | tope: aviso `text-alerta` "Rodrigo tiene un viaje a las 05:00 (VJ-0144)." |
| Vehículo | "Vehículo" | "Elige un vehículo" | — |
| Notas | "Notas para el conductor" (opcional) | "Ej.: maleta grande, esperar en recepción" | máx. 300 |
| Botones | "Crear viaje" / editar "Guardar cambios" · cargando "Guardando…" · en editar, secundarios "Duplicar" y "Cancelar viaje" (fantasma peligro) | | |
| Toast | "Viaje creado · VJ-0146 · asignado a Rodrigo Muñoz" / "Cambios guardados" | | |

Editar un viaje en curso o completado: solo notas y teléfono; el resto en lectura con `Aviso info` "El viaje ya empezó. Solo puedes editar las notas y el teléfono."

---

### B3. Detalle de viaje (despachador) (`/despacho/viajes/:id`)

Mismo layout que A6 **sin** tarjeta de cálculo, montos ni tarifa; agrega línea de tiempo.

```
[←]  VJ-0142                         [Editar]
     Viernes 27 de noviembre · (En curso)
┌ Línea de tiempo ──────────────────┐        LineaTiempoViaje (§5)
│ ● Creado 26 nov 18:02 · Carla Díaz│
│ ● Asignado a Rodrigo Muñoz        │
│ ● Iniciado 10:32                  │        primario
│ ○ Terminado —                     │
└───────────────────────────────────┘
 Pasajero / Ruta / Asignación (como A6, sin dinero)
══════════════════════════════════════
[Duplicar]        [Editar viaje]             BarraAccionFija 1fr_2fr
```
Completado: "Inicio 10:32 · Término 11:04 · 32 min · 18,4 km" e `InsigniaPago` **sin monto**. Cancelado: `Aviso peligro` con motivo, quién y cuándo.

---

## 3.C Administrador

Shell `LayoutPanel` (UX-1 §1.7). `SelectorMes` (§5) en la barra superior de Resumen, Viajes, Facturación, Combustible y Liquidaciones; el mes vive en la URL (`?mes=2026-11`, adaptar `usePeriodoUrl`).

### C1. Resumen del mes (`/admin`)

**Escritorio (1280)**
```
[sidebar] Resumen                 [‹ Noviembre 2026 ›]  [⇩ Exportar Excel] [+ Nuevo viaje]
          ┌──────────┐┌──────────┐┌──────────┐┌──────────┐┌▓▓▓▓▓▓▓▓▓▓▓▓▓▓┐
          │Total     ││Comisión  ││Pago      ││Combusti- │▓Pendiente a   ▓   5 KPI
          │servicios ││empresa   ││conductor.││ble       │▓cobrar        ▓   el 5.º en tinta
          │$5.904.230││$590.423  ││$1.180.846││$1.580.000│▓$1.236.400    ▓
          │172 viajes││10 %      ││2 conduct.││22 cargas │▓41 viajes  >  ▓
          └──────────┘└──────────┘└──────────┘└──────────┘└▓▓▓▓▓▓▓▓▓▓▓▓▓▓┘
          ┌ Cobrado vs pendiente ──────────────────────────────────────────┐  BarraApilada
          │ ███████████████████████████████████████████░░░░░░░░░░░         │  exito / alerta
          │ ● Cobrado $4.667.830 · 79 %     ● Pendiente $1.236.400 · 21 %  │
          └────────────────────────────────────────────────────────────────┘
          ┌ Servicios por día ── [Día|Semana] ┐┌ Servicios por empresa ──────┐
          │ barras diarias, eje "$ mil",      ││ Agroindustrial  ████ $2,1 M │
          │ hoy en primario, resto tinta-2    ││ Colegio Aromos  ███  $1,3 M │
          │ Ver como tabla                    ││ Particular      ██   $1,1 M │
          └───────────────────────────────────┘│ Constructora    ██   $0,8 M │
                                               │ Planta Norte    █    $0,6 M │
                                               └─────────────────────────────┘
          Alertas (5)                           Viajes recientes      Ver todos >
          ┌──────────────────────────────┐     ┌──────────────────────────────────┐
          │[!] 2 viajes sin completar de │     │ VJ-0142  Las Condes → AMB        │
          │    días anteriores          >│     │ R. Muñoz  $22.858   (Pendiente)  │
          │[!] 2 cargas sin boleta      >│     │ ...                              │
          │[!] 1 carga sin comprobante  >│     └──────────────────────────────────┘
          │[!] 5 viajes con monto manual>│
          │[!] 3 pagos pendientes de más │
          │    de 30 días · $186.300    >│
          └──────────────────────────────┘
```
**Móvil (390)**: primero "Pendiente a cobrar" (tinta, ancho completo; es la pregunta del dueño), luego KPI 2×2, barra cobrado/pendiente, Alertas, Por empresa, gráfico diario (barras de 6 px, eje cada 5 días, sin scroll horizontal), recientes como `FilaLista`.

**Componentes**: `TarjetaDato` (concepto `dinero` en montos, `combustible` en combustible), `Tarjeta variante="tinta"` para pendiente (enlace a Facturación), `BarraApilada` (requiere conceptos `exito`/`alerta`, §5), `GraficoServicios` (adaptación de `GraficoGastoSemanal`, una serie), `BarrasPorEmpresa` (§5), `ListaFilas` + `IconoFila` alerta, `TituloSeccion`, `BotonExportar`.

**Microcopy**
| Elemento | Texto |
|---|---|
| KPI | "Total servicios" ("{n} viajes") · "Comisión empresa" ("10 %") · "Pago conductores" ("{n} conductores") · "Combustible" ("{n} cargas") · "Pendiente a cobrar" ("{n} viajes") |
| Barra | "Cobrado vs pendiente" · "Cobrado $4.667.830 · 79 %" / "Pendiente $1.236.400 · 21 %" |
| Gráfico | "Servicios por día" · "Día" / "Semana" · "Ver como tabla" / "Ver como gráfico" |
| Por empresa | "Servicios por empresa"; cada fila enlaza a Facturación de esa empresa |
| Alertas | "Alertas ({n})" · "{n} viajes sin completar de días anteriores" · "{n} cargas sin boleta" · "{n} carga sin comprobante" · "{n} viajes con monto manual" · "{n} pagos pendientes de más de 30 días · {monto}"; cada una abre la lista filtrada |
| Sin alertas | `EstadoVacio compacta` icono `CircleCheck`: "Todo en orden" · "No hay pendientes que revisar este mes." |
| Mes sin datos | `EstadoVacio` icono `CalendarX`: "Sin movimientos en diciembre 2026" · "Elige otro mes o crea un viaje." |
| Exportar | `resumen-2026-11.xlsx` |

**Accesibilidad**: KPI en `<dl>`; gráficos `role="img"` con `aria-label` resumen ("Servicios por día de noviembre: máximo $312.400 el 14 de noviembre") y alternativa "Ver como tabla" con `<table>`. Las barras por empresa tienen tabla `sr-only` equivalente.

---

### C2. Viajes (`/admin/viajes`)

**Escritorio (1280)**
```
[sidebar] Viajes · 172 viajes     [‹ Noviembre 2026 ›] [⇩ Exportar Excel] [+ Nuevo viaje]
          (Todos)(Programados 8)(En curso 1)(Completados 160)(Cancelados 3)
          |🔍 Código, pasajero, origen o destino| Conductor⌄ Vehículo⌄ Empresa⌄ Pago⌄ [× Limpiar]
          FranjaTotales: Pago Móvil $5.904.230 · Valor $1.180.846 · Peaje $84.300 · Pendiente $1.236.400
          ┌───────────────────────────────────────────────────────────────────────────────────┐
          │Fecha↓ Patente Pasajero    Ruta             KM   Peaje  Pago Móvil  Valor  Empresa    Pago        │
          │27-11  KTRL·21 María J. P. Las Condes→AMB   18,4 $1.850   $22.858  $4.572 Agroindus. (Pendiente) │
          │27-11  KTRL·21 Pedro Lagos Maipú→S.Bernardo 18,4     $0   $22.858  $4.572 Agroindus. (✓ Pagado)  │
          │27-11  PHXD·58 Juan Soto   Ñuñoa→AMB        27,9 $3.700 ✎ $31.420  $6.284 Particular (Pendiente) │
          └───────────────────────────────────────────────────────────────────────────────────┘
          Mostrando 1–20 de 172                                       [Anterior] [Siguiente]
```
Columnas en el orden de la planilla (EF §5) con prioridad: **1** Fecha, Ruta, Pago Móvil, Pago; **2** Patente, Pasajero, KM, Peaje, Valor, Empresa; **3** Fono, Hora inicio, Hora término, Medio de pago, Comentario, Estacionamiento (ocultas por defecto; botón "Columnas" para mostrarlas, preferencia en `preferencias.ts`). Monto manual: icono `PencilLine` 16 `text-texto-2` + `sr-only` "Monto manual".

**Móvil (390)**: `FilaLista` por viaje: título "Las Condes → Aeropuerto", subtítulo "27 nov · 10:32 · R. Muñoz · KTRL·21", meta "$22.858", etiquetas `InsigniaPago` (+ `InsigniaViaje` si no está completado). Filtros en "Filtros (2)" → `HojaInferior` (UX-1 §1.7).

**Microcopy**: buscador "Código, pasajero, origen o destino"; filtros "Conductor", "Vehículo", "Empresa", "Estado de pago" ("Todos", "Pendiente", "Pagado"); "Limpiar filtros"; vacío con filtros: "Ningún viaje coincide con los filtros" + "Limpiar filtros"; archivo `viajes-2026-11.xlsx` (columnas EF §5).

---

### C3. Detalle de viaje (admin) (`/admin/viajes/:id`)

**Escritorio (1280)**
```
[sidebar] [← Viajes]  VJ-0142 · Viernes 27 de noviembre  (Completado)(Pendiente)   [Editar] [Registrar pago]
          ┌──────────────── col 7 ──────────────────┐ ┌───────── col 5 ──────────────┐
          │ Pasajero, ruta, horas (como A6)          │ │▓ TarjetaCalculoViaje lectura▓│
          │ MiniDato: Km 18,4 · Minutos 32 · Peaje   │ │▓ Pago Móvil $22.858         ▓│
          │ Datos: Conductor, Vehículo, Empresa,     │ │▓ desglose · Valor $4.572    ▓│
          │ Tarifa, Medio de pago, Comentario        │ ├──────────────────────────────┤
          │ LineaTiempoViaje                         │ │ Pago                         │
          └──────────────────────────────────────────┘ │ (Pendiente) Sin pagos aún    │
                                                       │ [Registrar pago]             │
                                                       └──────────────────────────────┘
```
**Editar** (`/admin/viajes/:id/editar`): campos de B2 + campos de A3 en una página, con la tarjeta de cálculo sticky. Al cambiar km/minutos/peaje/tarifa la tarjeta muestra "Antes $22.858 → Ahora $24.300" (antes tachado en `text-sobre-oscuro-2`) hasta guardar. Si el viaje está en una liquidación **cerrada**: `Aviso alerta` "Este viaje está en la liquidación cerrada de noviembre. Reábrela para editarlo." y formulario deshabilitado.
**Microcopy**: "Editar" · "Guardar cambios" · toast "Viaje actualizado · Pago Móvil $24.300" · menú ⋯ "Marcar como pagado en efectivo" · en el pago asociado "Quitar pago" → confirmación "¿Quitar la asociación con este pago?" · "El viaje volverá a quedar pendiente." · "Cancelar" / "Quitar".
**Móvil**: secciones apiladas, cálculo después de los datos, `BarraAccionFija` "Editar" / "Registrar pago".

---

### C4. Facturación por empresa (`/admin/facturacion`, detalle `/admin/facturacion/:empresaId`)

**Escritorio (1280)**
```
[sidebar] Facturación           [‹ Noviembre 2026 ›]   [⇩ Exportar Excel] [+ Registrar pago]
          FranjaTotales: Facturado $5.904.230 · Pagado $4.667.830 · Pendiente $1.236.400
          ┌─────────────────────────────────────────────────────────────────────────────┐
          │Empresa                     Viajes  Total        Pagado      Pendiente  Avance      │
          │Agroindustrial del Maipo      48   $2.104.300  $1.820.000   $284.300  ████░ 86 %  │
          │Colegio Los Aromos            40   $1.302.800  $1.302.800         $0  (✓ Pagado)  │
          │PARTICULAR                    38   $1.096.430    $812.130   $284.300  ███░░ 74 %  │
          │Constructora Cordillera       26     $812.400    $360.000   $452.400  ██░░░ 44 %  │
          │Agroindustrial Planta Norte   20     $588.300    $372.900   $215.400  ███░░ 63 %  │
          └─────────────────────────────────────────────────────────────────────────────┘
```
Avance: `BarraApilada` mini (80×8, sin leyenda, `exito`/`alerta`) + porcentaje; al 100 % se reemplaza por `InsigniaPago` "Pagado". Pendiente > 0 en `text-alerta`.

**Detalle empresa (mes)**: título "Agroindustrial del Maipo" · subtítulo "Noviembre 2026"; 3 `TarjetaDato` (Total, Pagado, Pendiente); `ControlSegmentado` "Pendientes (6)" / "Todos (48)"; tabla (Fecha, Pasajero, Ruta, Pago Móvil, Pago) con checkbox por fila y barra de selección "3 viajes seleccionados · $68.574 · [Registrar pago]"; sección "Pagos del mes". Acciones: "Exportar Excel" (`facturacion-agroindustrial-del-maipo-2026-11.xlsx`, mismas columnas de EF §5 filtradas por empresa) y "Registrar pago" (empresa preseleccionada).
**Móvil**: empresas como `FilaLista` (título empresa, subtítulo "48 viajes · $2.104.300", meta "Pendiente $284.300" en alerta o `InsigniaPago` pagado).
**Vacío**: icono `Building2` "Sin viajes facturables en noviembre".

---

### C5. Pagos recibidos (admin) (`/admin/pagos`, nuevo `/admin/pagos/nuevo`)

**Lista — Escritorio**: tabla Fecha · Empresa/origen · N.º operación · Monto · Viajes ("3 viajes") · Registrado por · Comprobante (`BotonVerFoto`). Filtros: mes, empresa. `FranjaTotales`: "Recibido en noviembre $4.667.830 · 62 pagos". Móvil: `FilaLista` (título monto + empresa, subtítulo fecha · n.º op., meta "3 viajes").

**Registrar pago** (escritorio 2 columnas, móvil apilado):
```
[← Pagos recibidos]  Registrar pago
┌── col 5: Datos del pago ─────────────┐ ┌── col 7: Viajes que cubre ──────────────────────┐
│ Empresa |Constructora Cordillera  ⌄| │ │ [ Asignar automáticamente ][ Elegir viajes ]    │
│ Monto   |$ 300.000               |   │ │ ░ Asignamos los viajes pendientes más antiguos  ░│
│ Fecha   |27-11-2026              |   │ │ ░ hasta cubrir $300.000. Revisa antes de guardar░│
│ Origen  |Transferencia Banco Chile|  │ │ [✓] 03 nov VJ-0012 Providencia→Las Condes $14.900│
│ N.º op. |0098812                 |   │ │ [✓] 03 nov VJ-0013 Las Condes→Providencia $14.900│
│ Comprobante [📷 Subir foto]          │ │ ...                                               │
└──────────────────────────────────────┘ │ [ ] 21 nov VJ-0109 …  $16.200 (Parcial · faltan  │
                                         │                                $7.800)           │
                                         │▓ Pago $300.000 · Viajes cubiertos $291.600      ▓│
                                         │▓ Sobran $8.400                                   ▓│
                                         └──────────────────────────────────────────────────┘
                                                               [Cancelar] [✓ Guardar pago]
```
Un viaje pasa a Pagado solo si queda **cubierto completo**; el que no alcanza queda desmarcado con `Insignia alerta` "Parcial · faltan $7.800" (EF 9). Sin empresa (particular): solo "Elegir viajes".

**Microcopy**: "Registrar pago" · "Empresa" placeholder "Elige la empresa (vacío si es particular)" · "Monto" ("Ingresa el monto recibido") · "Fecha" · "Origen" placeholder "Ej.: Transferencia Banco Chile" · "N.º de operación" · "Comprobante" · "Asignar automáticamente" / "Elegir viajes" · cuadre "Cuadra" / "Faltan $X por asociar" / "Sobran $X" · "Guardar pago" · toast "Pago registrado · 18 viajes quedaron pagados" · comprobante en `Modal` "Comprobante · 0098812" (imagen `max-h-[70dvh]`, botón "Descargar").

---

### C6. Combustible (admin) (`/admin/combustible`)

**Escritorio**
```
Combustible · 22 cargas          [‹ Noviembre 2026 ›]                  [⇩ Exportar Excel]
(Todas)(Completas 19)(Falta boleta 2)(Falta comprobante 1)    Conductor⌄  Vehículo⌄
FranjaTotales (combustible): Total $1.580.000 · Litros 1.224,6 L · Promedio $1.290/L
│Fecha  Conductor  Vehículo Estación        Litros  Monto    Comprobante   Boleta       │
│26-11  R. Muñoz   KTRL·21  Copec Vespucio  48,0 L  $60.000  (✓) Ver       (✓) Ver      │
│22-11  R. Muñoz   KTRL·21  Shell Américo   56,2 L  $70.000  (✓) Ver       (! Falta)    │
```
Clic en fila → `Modal formulario` "Carga del 26 nov" con los dos documentos lado a lado (foto + datos) y verificaciones con icono + texto: "Neto + IVA = total", "IVA 19 % del neto", "Comprobante = monto total" (éxito o alerta cada una). Móvil: `FilaLista` con `EstadoDocumentos` como etiquetas.
**Vacío**: icono `Fuel` concepto combustible "Sin cargas en noviembre".

---

### C7. Liquidaciones (`/admin/liquidaciones`) y Detalle (`/admin/liquidaciones/:conductorId/:aaaa-mm`)

**Lista — Escritorio**
```
Liquidaciones                          [‹ Octubre 2026 ›]
│Conductor        Viajes  Total servicios  Descuentos    Pendiente     Estado        │
│Rodrigo Muñoz      86     $2.982.617     $1.708.965    $1.273.652   (Borrador)   >│
│Claudia Herrera    41     $1.421.300       $781.715      $639.585   (✓ Cerrada)  >│
```
"Borrador" = `Insignia neutro` icono `PencilLine`; "Cerrada" = `Insignia exito` icono `Lock`.

**Detalle — Escritorio (1280)**
```
[← Liquidaciones]  Liquidación · Rodrigo Muñoz · Octubre 2026   (Borrador)
                                         [Cerrar liquidación]  [⇩ Exportar Excel]
┌── col 5: BloqueLiquidacion (§4.5) ──────────┐ ┌── col 7: Viajes del mes (86) ───────────────┐
│ Total Servicios               $2.982.617    │ │ TablaPlanilla: Patente Fecha Cliente Fono   │
│ Descuentos                                  │ │ Origen Destino Inicio Término Tag/Peaje KM  │
│   10 % comisión                 $298.262    │ │ Pago Móvil Valor Empresa Medio Comentario   │
│   Pago Conductor                $620.703    │ │ Estacionamiento (scroll horizontal,         │
│   Combustible 02/10             $100.000    │ │ encabezado azul claro, 1.ª col. sticky)     │
│   ... (11 líneas)                           │ │ Totales: Pago Móvil $2.982.617 ·            │
│ Total Descuentos              $1.708.965    │ │          Valor $620.703                     │
│▓ Pendiente                    $1.273.652   ▓│ └─────────────────────────────────────────────┘
└─────────────────────────────────────────────┘
```
**Móvil**: bloque arriba a ancho completo; `BarraAccionFija` "Exportar Excel" (secundario) / "Cerrar liquidación" (primario); viajes debajo como lista por día con enlace "Ver los 86 viajes".

**Microcopy**
| Elemento | Texto |
|---|---|
| Título | "Liquidación · {conductor} · {Mes aaaa}" |
| Estado | "Borrador · se actualiza con cada viaje" / "Cerrada el 01-11-2026 por Ana Torres" |
| Cerrar | `Modal confirmacion` "¿Cerrar la liquidación de octubre?" · "Los montos quedarán congelados y los viajes y cargas de octubre no se podrán editar hasta que la reabras." · "Cancelar" / "Cerrar liquidación" · toast "Liquidación cerrada · Pendiente $1.273.652" |
| Reabrir | secundario "Reabrir" · "¿Reabrir la liquidación?" · "Se volverá a calcular con los datos actuales." · "Cancelar" / "Reabrir" |
| Exportar | `liquidacion-rodrigo-munoz-2026-10.xlsx` · toast "Excel descargado" |
| Cambio tras reabrir | `Aviso info` "El pendiente cambió de $1.273.652 a $1.281.900 desde el cierre." |
| Vacío | "Rodrigo Muñoz no tiene viajes en diciembre 2026" |

---

### C8. Empresas y tarifas (`/admin/empresas`) y Detalle de empresa (`/admin/empresas/:id`)

**Lista — Escritorio**: tabla Empresa · Tipo ("Contrato"/"Particular") · Tarifas ("2 variables", "Fija por pasajero · 5 pasajeros", "Variable · 2 variantes por pasajeros") · Viajes del mes · Estado ("Activa"/"Inactiva"). "Nueva empresa" → `Modal formulario` (Nombre, RUT opcional, Contacto, Teléfono, Tipo con `ControlSegmentado` "Contrato"/"Particular"). PARTICULAR siempre al final con `Insignia neutro` "Del sistema", sin desactivar ni borrar.

**Detalle — Escritorio (1280)**
```
[← Empresas]  Agroindustrial del Maipo   (Contrato)(Activa)              [Editar empresa]
 RUT 76.123.456-7 · Contacto: Paula Vidal · +56 9 1234 5690
 Tarifas (2)                                                          [+ Nueva tarifa]
┌── col 7: tarifas ───────────────────────────┐ ┌── col 5: Simulador (sticky) ─────────┐
│ ┌ Oficina central ── (Variable)(Activa) ──┐ │ │ Simulador                            │
│ │ Bajada $2.000 · Km $720 · Min $180      │ │ │ Tarifa (Oficina central ⌄)           │
│ │ Comisión conductor 20 % · desde 01-10-26│ │ │ |18,4 km| |32 min| |$1.850| |$0|     │
│ │                  [Editar] [Desactivar]  │ │ │ Pasajeros [−] 3 [+]                  │
│ └─────────────────────────────────────────┘ │ │▓ Pago Móvil $22.858                 ▓│
│ ┌ Planta San Bernardo ── (Variable) ──────┐ │ │▓ desglose · Valor $4.572 (20 %)     ▓│
│ │ Bajada $2.000 · Km $780 · Min $200      │ │ │ Comparar con (Planta San Bernardo ⌄) │
│ └─────────────────────────────────────────┘ │ │ $24.602 · +$1.744 vs. Oficina central│
└─────────────────────────────────────────────┘ └──────────────────────────────────────┘
 Viajes de este mes (48) · Ver en Facturación >
```
Editor y simulador: §4.6. **Móvil**: tarjetas de tarifa apiladas; botón "Simular" en cada una abre el simulador en `HojaInferior` (90dvh) con esa tarifa.
**Microcopy**: "Tarifas ({n})" · "Nueva tarifa" · "Editar" · "Desactivar" / "Activar" · toast "Tarifa desactivada. Los viajes ya guardados no cambian." · vacío: `EstadoVacio` icono `BadgeDollarSign` "Esta empresa no tiene tarifas" · "Sin tarifa, los viajes se cobran con monto manual." · acción "Nueva tarifa".

---

### C9. Vehículos (`/admin/vehiculos`)

Reutiliza la pantalla actual (capturas `*-13-admin-vehiculos`) sin odómetro, TAG ni combustible. Tabla: Patente (`ChipPatente`) · Marca y modelo · Año · Conductor habitual · Viajes del mes · Estado. `ModalVehiculo`: "Patente" (placeholder "KTRL·21"; acepta "KTRL21"; error "Revisa la patente. Ejemplo: KTRL·21"), "Marca", "Modelo", "Año" (`CampoNumero` 1990–2027, "Revisa el año"), "Conductor habitual" (`CampoSelect` con "Sin conductor habitual"), `Interruptor` "Activo". Desactivar: "¿Desactivar KTRL·21?" · "No aparecerá al crear viajes. Su historial se mantiene." · "Cancelar" / "Desactivar". Vacío: icono `Car` "Aún no hay vehículos" · acción "Nuevo vehículo".

### C10. Usuarios (`/admin/usuarios`)

Tabla: Nombre · RUT · Correo · Teléfono · Rol · Estado. El rol es `Insignia neutro` con icono distinto (no color, para no chocar con los colores de concepto): Administrador `ShieldCheck`, Despachador `Headset`, Conductor `CarFront`. Chips de filtro "Todos", "Conductores", "Despachadores", "Administradores". `Modal` "Nuevo usuario": "Nombre", "RUT", "Correo", "Teléfono", "Rol" (`SelectorChips` 3 columnas), "Vehículo habitual" (solo si rol = Conductor). Validaciones: "Ingresa el nombre" · "Revisa el RUT. Ejemplo: 12.345.678-5" · "Revisa el correo. Ejemplo: nombre@empresa.cl" · "Ya existe un usuario con este correo". La propia cuenta no se desactiva: interruptor deshabilitado con ayuda "No puedes desactivar tu propia cuenta". Toast "Usuario creado · clave inicial viajes123".

### C11. Configuración (`/admin/configuracion`)

Columna 640 px con 3 tarjetas:
1. **"Comisiones"**: `CampoNumero` "Comisión de la empresa" unidad "%" (0–50, 1 decimal; ayuda "Se descuenta del total de servicios en la liquidación.") · "Comisión del conductor por defecto" "%" (ayuda "Se usa cuando la tarifa no define otra."). "Guardar cambios" habilitado solo con cambios. Toast "Configuración guardada. Las liquidaciones en borrador se recalcularon."
2. **"Formato"** (lectura): "Moneda: pesos chilenos ($2.982.617)" · "Fechas: dd-mm-aaaa" · "Redondeo: al peso".
3. **"Datos de demostración"**: texto "Vuelve a cargar los viajes, cargas y pagos de ejemplo." + `Boton variante="peligro-solido"` "Restablecer datos demo" → `Modal` "¿Restablecer los datos de demostración?" · "Se borrarán los cambios hechos en este navegador." · "Cancelar" / "Restablecer". Toast "Datos demo restablecidos".

---

## 4. Patrones clave nuevos

### 4.1 Tarjeta tinta de cálculo en vivo (`TarjetaCalculoViaje`)

Evolución de `TotalCalculado`: misma superficie (`sobre-oscuro rounded-tarjeta bg-tinta p-5 lg:p-6 text-white`), mismo anuncio diferido de 500 ms.

```
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
▓ Pago Móvil            (Monto manual)▓   14 sobre-oscuro · insignia solo si manual
▓ $22.858                             ▓   cifras 32/40 bold blanco
▓ ─────────────────────────────────── ▓   border-tinta-2
▓ Bajada                       $2.000 ▓   etiqueta 14 sobre-oscuro · monto cifras 14 blanco
▓ Km · 18,4 × $720            $13.248 ▓   "18,4" texto blanco
▓ Minutos · 32 × $180          $5.760 ▓   "32" en primario-oscuro (tiempo)
▓ ● Peaje                      $1.850 ▓   punto 8 px + etiqueta en tag-oscuro
▓ ● Estacionamiento                $0 ▓   idem
▓ ─────────────────────────────────── ▓
▓ Mi comisión · 20 %           $4.572 ▓   cifras 20 semibold blanco
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
```

| Regla | Detalle |
|---|---|
| Colores sobre tinta | Dinero en **blanco** (el concepto dinero es la propia tarjeta tinta). Tiempo `primario-oscuro` (token nuevo, §5.0). Peaje y estacionamiento `tag-oscuro`. Nunca `primario`, `tag` o `alerta` sobre tinta (no llegan a 4,5:1). Pendiente sobre tinta: `logo-mas`. Pagado sobre tinta: `exito-oscuro` (nuevo). |
| Etiqueta del Valor | Conductor: "Mi comisión · 20 %". Admin: "Valor conductor · 20 %". Comisión por monto: "Mi comisión · monto fijo". Valor sobrescrito: insignia "Editado" junto a la etiqueta. |
| Datos incompletos | Pago Móvil muestra "$0" en `text-sobre-oscuro-2` y la línea guía "Ingresa km y hora de término para calcular". Las líneas con dato faltante muestran "—". |
| Fija por pasajero | Líneas: "Tarifa pasajero · A. Soto $18.500" · "Minutos extra · 13 × $230 $2.990" (o "Minutos extra · 0 (45 incluidos) $0") · Peaje · Estacionamiento. |
| Manual | Sin líneas de desglose (solo Peaje y Estacionamiento informativos); el Pago Móvil es un `CampoNumero` dentro de la tarjeta (input blanco estándar 52 px; su anillo de foco es `logo-mas` por `.sobre-oscuro`). |
| Antes/ahora (admin editando) | Bajo el monto: "Antes $22.858" tachado `text-sobre-oscuro-2` 14. |
| Modo lectura | `modo="lectura"` quita enlaces y edición; se usa en detalles. |
| Escritorio | Sticky en la columna derecha (`lg:sticky lg:top-24`). |
| Accesibilidad | El desglose es `<dl>`; la línea de km tiene texto accesible "18,4 kilómetros por 720 pesos". `<output aria-live="polite">` solo con Pago Móvil y Valor, 500 ms después del último cambio. Las cifras visibles llevan `aria-hidden` para no duplicar (patrón actual). |

### 4.2 Bloque de 2 documentos para combustible (`BloqueDocumento` + `EstadoDocumentos`)

**Estados por documento** (siempre icono + texto, nunca solo color):

| Estado | Condición | Insignia |
|---|---|---|
| Completo | foto + monto/total | `exito`, `CircleCheck`, "Comprobante" / "Boleta" |
| Sin foto | datos sin foto | `alerta`, `Camera`, "Falta foto" |
| Falta | sin foto ni monto | `alerta`, `CircleDashed`, "Falta comprobante" / "Falta boleta" |
| Con diferencias | neto + IVA ≠ total o comprobante ≠ total | `alerta`, `TriangleAlert`, "Revisar boleta" |

**Estado de la carga** (derivado, EF §2): "Completa" (exito) · "Falta boleta" · "Falta comprobante" · "Faltan documentos" (alerta).

**BloqueDocumento** (formulario):
- `Tarjeta` con borde izquierdo 4 px: `combustible` cuando está completo, `borde-input` discontinuo cuando falta. Cabecera: número en círculo 24 px `bg-combustible-suave text-combustible` ("1", "2") + título H3 + insignia de estado a la derecha.
- Contenido: `CampoFoto variante="bloque"` arriba (en escritorio admite arrastrar y soltar), datos debajo en grilla de 2 columnas desde 360 px.
- Los campos autocompletados muestran ayuda "Copiado de «Monto total»".
- Plegable: en móvil, al completar un bloque se colapsa a una fila resumen "Boleta · $60.000 · 76.123.456-7 [Editar]" para reducir scroll.

**EstadoDocumentos** (listas): dos insignias pequeñas en fila: `(✓ Comprobante) (! Falta boleta)`. En tablas admin, dos columnas con insignia + "Ver" (`BotonVerFoto`).

### 4.3 Estado de pago consistente (`InsigniaPago`)

| Estado | Tono | Icono | Texto | Texto con medio |
|---|---|---|---|---|
| Pagado | `exito` | `CircleCheck` | "Pagado" | "Pagado · Efectivo" / "Pagado · Transferencia" |
| Pendiente | `alerta` | `Clock` | "Pendiente" | "Pendiente · Transferencia" (el conductor dijo transferencia pero no hay comprobante) |
| Parcial (solo en asignación de pagos) | `alerta` | `CircleDashed` | "Parcial · faltan $7.800" | — |
| No aplica (programado, en curso, cancelado) | — | — | no se muestra | — |

Reglas:
- Se muestra en: filas de Hoy (completados), Mis viajes, detalle (conductor, despachador sin monto, admin), tabla de viajes admin, facturación, liquidación (tabla de viajes), tarjetas del tablero (columna Completados).
- El estado de **viaje** (`InsigniaViaje`) y el de **pago** nunca usan el mismo color: Programado `neutro` + `CalendarClock`; En curso `primario` (punto pulsante, sin animación si `prefers-reduced-motion`); Completado `neutro` + `Check`; Cancelado `peligro` + `Ban`. Verde queda reservado para "pagado".
- Pendientes con más de 30 días: la misma insignia + texto "· 34 días" en admin.
- Totales: "Cobrado" siempre con punto `exito`, "Pendiente"/"Por cobrar" siempre con punto `alerta` (en `BarraApilada`, `FranjaTotales`, KPI).

### 4.4 Tablero de despacho

| Aspecto | Móvil (< lg) | Escritorio (≥ lg) |
|---|---|---|
| Estructura | Pestañas "Programados / En curso / Completados" con contador | 3 columnas iguales, fondo `bg-segmento`, radio 16 |
| Orden en columna | Programados por hora asc.; En curso por inicio asc. (el más antiguo arriba); Completados por término desc. | igual |
| Tarjeta | `TarjetaDespacho`: hora (cifras 18 primario) + insignias, pasajero · n.º, ruta por comuna, `ChipPatente compacto` + conductor, empresa; menú ⋯ 44×44 | igual, 1 línea menos (ruta y empresa en la misma línea si caben) |
| Alertas en tarjeta | "Sin conductor", "Atrasado 20 min", "Más de 2 h" (`Insignia alerta`); borde izquierdo 4 px `alerta` | igual |
| En curso | cronómetro vivo `cifras` 14 primario "00:42:10" | igual |
| Filtros | Chip "Conductor: Todos" → `HojaInferior` | Selects en la fila del encabezado |
| Día | `SelectorDia` con "Hoy" | igual + enlace "Mañana · Sábado 28 (3 programados)" bajo el tablero |
| Actualización | Dexie `liveQuery` (se propaga entre pestañas): una tarjeta que cambia de columna hace un destello de 600 ms `bg-primario-suave` (desactivado con reduced motion) y se anuncia en una región `aria-live="polite"` sr-only: "VJ-0142 pasó a En curso" | igual |

### 4.5 Bloque de liquidación (réplica de la planilla) (`BloqueLiquidacion`)

Debe "parecerse a su Excel" a primera vista: grilla con líneas, etiquetas a la izquierda, montos a la derecha, encabezado azul claro.

```
┌───────────────────────────────────────────────┐
│░ Liquidación octubre 2026 · Rodrigo Muñoz    ░│  encabezado bg-primario-suave text-etiqueta 14 semibold
├───────────────────────────────┬───────────────┤
│ Total Servicios               │   $2.982.617  │  16 semibold, cifras
├───────────────────────────────┴───────────────┤
│ Descuentos                                    │  14 texto-2
├───────────────────────────────┬───────────────┤
│   10 % comisión               │     $298.262  │  sangría 16
│   Pago Conductor              │     $620.703  │
│   ● Combustible 02/10         │     $100.000  │  punto 8 px combustible; fila enlaza a la carga
│   ● Combustible 05/10         │     $100.000  │
│   …                           │               │
│   ● Combustible 29/10         │      $60.000  │
├───────────────────────────────┼───────────────┤
│ Total Descuentos              │   $1.708.965  │  16 semibold, borde superior 2 px borde-input
├───────────────────────────────┼───────────────┤
│▓ Pendiente                    │   $1.273.652 ▓│  fila tinta, texto blanco, cifras 24 bold
└───────────────────────────────┴───────────────┘
```
- Implementación: `<table>` real con `<caption>` ("Liquidación de octubre 2026 de Rodrigo Muñoz"), `<th scope="row">` en etiquetas; bordes `border-borde`, filas 40 px (48 en móvil), cifras tabulares a la derecha.
- Las etiquetas usan **exactamente** el texto de la planilla: "Total Servicios", "10 % comisión" (el % sale de Configuración), "Pago Conductor", "Combustible dd/mm", "Total Descuentos", "Pendiente".
- Más de 6 cargas en móvil: se muestran 3 + fila "Ver 8 cargas más" (botón 44) que expande; en escritorio todas.
- Cerrada: candado `Lock` en el encabezado + "Cerrada el 01-11-2026"; montos congelados. Borrador: el encabezado dice "Borrador · se actualiza con cada viaje".
- Pendiente negativo (descuentos > total): fila en `bg-peligro-suave` texto `peligro` con "−$12.300" y ayuda "Los descuentos superan los servicios del mes."
- `TablaPlanilla` (viajes del mes): encabezado `bg-primario-suave`, columnas EF §5 en orden, fila final "Totales" con Pago Móvil y Valor; primera columna sticky; filas 40 px; es lo mismo que exporta el Excel.

### 4.6 Editor de tarifas con simulador (`EditorTarifa` + `SimuladorTarifa`)

Página `/admin/empresas/:id/tarifas/nueva` y `/…/:tarifaId` (no modal: tiene lista de pasajeros y simulador). Escritorio: formulario 7 col + simulador sticky 5 col; móvil: simulador colapsable al final ("Probar esta tarifa").

```
[← Agroindustrial del Maipo]  Nueva tarifa
 Nombre de la tarifa |Oficina central                     |
 Modelo  [ Variable ][ Fija por pasajero ]                     ControlSegmentado
 ── Variable ──────────────────────────────────────────────
 Bajada |$ 2.000|   Costo por km |$ 720|   Costo por minuto |$ 180|
 [ ] Aplicar solo a un rango de pasajeros                       Interruptor
     Desde |1|  Hasta |4|
 ── Fija por pasajero ─────────────────────────────────────
 Minutos incluidos |45 min|   Minuto extra |$ 230|
 Pasajeros (5)                                   [+ Agregar pasajero]
 ┌────────────────────────────────┬─────────────┬──────┐
 │ Nombre del pasajero            │ Monto       │      │
 │ |A. Soto                     | │ |$ 18.500|  │ [🗑] │   fila 52 px, eliminar 44×44
 │ |B. Fuentes                  | │ |$ 21.000|  │ [🗑] │
 └────────────────────────────────┴─────────────┴──────┘
 ── Comisión del conductor ────────────────────────────────
 [ Porcentaje ][ Monto fijo ]   |20| %     ayuda "Por defecto: 20 % (Configuración)"
 ── Vigencia ──────────────────────────────────────────────
 Desde |01-12-2026|   Hasta (opcional) |__________|
 [ ] Activa
                                       [Cancelar] [✓ Guardar tarifa]
```

**Simulador** (mismo componente en el editor y en el detalle de empresa):
- Entradas: variable → "Km", "Minutos", "Peaje", "Estacionamiento", "Pasajeros" (stepper); fija → "Pasajero" (`CampoSelect` de la lista + "Otro (manual)"), "Minutos", "Peaje", "Estacionamiento".
- Valores iniciales de ejemplo: 18,4 km · 32 min · $1.850 · $0 · 3 pasajeros (fija: primer pasajero, 58 min).
- Salida: `TarjetaCalculoViaje modo="lectura"` con desglose completo.
- "Comparar con" (`CampoSelect` de otras tarifas de la empresa): línea bajo la tarjeta "Planta San Bernardo: $24.602 · +$1.744" (diferencia en `text-texto-2`, sin verde/rojo: no es bueno ni malo).
- En el editor el simulador usa los valores **no guardados** (en vivo).

**Validaciones**
| Caso | Mensaje |
|---|---|
| Nombre vacío | "Ponle un nombre a la tarifa" |
| Bajada/km/minuto vacío o negativo | "Ingresa un monto de $0 o más" |
| Rango inválido | "«Hasta» debe ser mayor o igual a «Desde»" |
| Rango traslapado con otra tarifa activa | "Se traslapa con «1 a 4 pasajeros» (1 a 4). Ajusta el rango." |
| Fija sin pasajeros | "Agrega al menos un pasajero" |
| Pasajero repetido | "Este pasajero ya está en la lista" |
| % fuera de 0–100 | "El porcentaje debe estar entre 0 y 100" |
| Vigencia hasta < desde | "La fecha de término debe ser posterior al inicio" |
| Guardar | toast "Tarifa guardada. Se aplicará a los viajes nuevos." |

Accesibilidad: la lista de pasajeros es una `<table>` con inputs etiquetados (`aria-label="Nombre del pasajero 2"`, "Monto del pasajero 2"); "Agregar pasajero" mueve el foco al nombre de la nueva fila; eliminar pide "Deshacer" por toast (no modal).

---

## 5. Componentes nuevos o variantes

### 5.0 Tokens y conceptos (únicos cambios al sistema)

```css
/* agregar en @theme (src/estilos/index.css) cuando el núcleo esté listo */
--color-primario-oscuro: #93c5fd;   /* tiempo sobre tinta: 10,9:1 sobre #0f172a */
--color-exito-oscuro: #86efac;      /* pagado sobre tinta: 12,6:1 */
```
- `Concepto` (`conceptos.ts`) pasa a `'tiempo' | 'tag' | 'combustible' | 'km' | 'neutro' | 'dinero' | 'exito' | 'alerta'`. `dinero`: texto `text-tinta`, suave `bg-segmento`, borde `border-tinta`, sólido `bg-tinta`. `exito`/`alerta`: sus tokens existentes. Lo usan `TarjetaDato`, `IconoFila`, `EstadoVacio`, `BarraApilada`, `SelectorChips`.

### 5.1 Genéricos (`src/componentes/ui`)

| Componente | Tipo | API sugerida | Notas |
|---|---|---|---|
| `Stepper` | nuevo | `{ etiqueta: string; valor: number; alCambiar(n: number): void; min?: number; max?: number; unidad?: string }` | 52 px; botones − / + 44×44 con `aria-label="Quitar un pasajero"`/"Agregar un pasajero"; input central `inputMode="numeric"`; `role="group"`. |
| `SelectorMes` | nuevo | `{ valor: string /* '2026-11' */; alCambiar(v: string): void; minimo?: string; maximo?: string; compacto?: boolean }` | "‹ Noviembre 2026 ›"; botones 44 con `aria-label="Mes anterior"`; el texto abre lista de meses. Reemplaza Desde/Hasta en pantallas mensuales. |
| `SelectorDia` | nuevo | `{ valor: string /* '2026-11-27' */; alCambiar(v: string): void }` | "‹ Hoy ›" + fecha larga; botón "Hoy" aparece si no es hoy. |
| `Pestanas` | nuevo | `{ etiqueta: string; pestanas: { valor: T; etiqueta: string; contador?: number }[]; valor: T; alCambiar(v: T): void }` + `PanelPestana` | ARIA tabs con flechas; estilo de `ControlSegmentado` con contador en pastilla. |
| `Casilla` | nuevo | `{ etiqueta: ReactNode; marcada: boolean; alCambiar(b: boolean): void; indeterminada?: boolean; descripcion?: ReactNode }` | Área táctil de fila completa ≥ 44; cuadro 22 px radio 6; marcado `bg-primario` + `Check` blanco. Para selección de viajes y "Recordarme". |
| `MenuAcciones` | nuevo | `{ etiqueta: string /* aria-label */; acciones: { texto: string; icono?: LucideIcon; alPresionar(): void; peligro?: boolean; deshabilitada?: string /* motivo */ }[] }` | Botón ⋯ 44×44; < sm abre `HojaInferior`, ≥ sm popover `role="menu"`. |
| `BarraSeleccion` | nuevo | `{ cantidad: number; resumen: ReactNode; acciones: ReactNode; alLimpiar(): void }` | Aparece al seleccionar filas; en móvil reemplaza a la `BarraAccionFija`. |
| `ListaDesglose` | nuevo | `{ filas: { etiqueta: ReactNode; valor: string; concepto?: Concepto; destacado?: boolean; sangria?: boolean }[]; sobreOscuro?: boolean }` | `<dl>` de 2 columnas; base de `TarjetaCalculoViaje` y de verificaciones. |
| `Boton` | variante | `tamano: 'normal' \| 'compacto'` (compacto = 44 px, para acciones dentro de tarjetas/filas) | La acción principal sigue en 56 px. |
| `NavInferior` | variante | ítem `{ destacado?: true }` → círculo 56 `bg-primario` | Para "Nuevo viaje" del despachador. Badge `{ contador?: number }`. |
| `TablaResponsive` | variante | `seleccionable?: { seleccion: Set<string>; alCambiar(s: Set<string>): void }` · `agruparPor?: (fila: T) => { clave: string; titulo: ReactNode; total?: ReactNode }` · `pie?: ReactNode` (fila de totales) · `encabezadoTono?: 'neutro' \| 'planilla'` | `planilla` = `bg-primario-suave` como el Excel. |
| `BarraApilada` | variante | `concepto` acepta `exito`/`alerta`/`dinero`; `mini?: boolean` (80×8 sin leyenda) | |
| `TarjetaDato` | variante | `variante?: 'clara' \| 'tinta'`; `a?: string` (toda la tarjeta enlace) | KPI "Pendiente a cobrar". |

### 5.2 Específicos de dominio

| Componente | Carpeta | API sugerida |
|---|---|---|
| `InsigniaViaje` | `componentes/viaje` | `{ estado: 'programado' \| 'en_curso' \| 'completado' \| 'cancelado' }` (reemplaza el mapa de `InsigniaEstado`) |
| `InsigniaPago` | `componentes/viaje` | `{ estado: 'pendiente' \| 'pagado' \| 'parcial'; medio?: 'efectivo' \| 'transferencia' \| 'pendiente'; faltante?: number; dias?: number; sobreOscuro?: boolean }` |
| `RutaViaje` | `componentes/viaje` | `{ origen: string; destino: string; horaInicio?: string; horaFin?: string; compacta?: boolean }` (lectura; `TarjetaRuta` queda para edición) |
| `TarjetaCalculoViaje` | `componentes/viaje` | `{ calculo: ResultadoCalculo /* de src/lib */; modo?: 'edicion' \| 'lectura'; rol: 'conductor' \| 'admin'; manual?: { pagoMovil: number \| null; alCambiar(n: number \| null): void }; anterior?: number; alEditarManual?(): void }` |
| `FormularioCompletarViaje` | `componentes/viaje` | `{ viaje?: Viaje; modo: 'completar' \| 'sin_despacho' \| 'editar_admin'; alGuardar(datos): Promise<void> }` — una sola implementación para A3, A4 y C3. |
| `LineaTiempoViaje` | `componentes/viaje` | `{ eventos: { tipo: 'creado' \| 'asignado' \| 'iniciado' \| 'terminado' \| 'completado' \| 'pagado' \| 'cancelado'; fecha: string; detalle?: string }[] }` (`<ol>`) |
| `TarjetaProximoViaje` | `componentes/conductor` | `{ viaje: Viaje; ahora: Date; bloqueado?: boolean }` |
| `BarraViajeEnCurso` | `componentes/conductor` | `{ viaje: Viaje }` — fija sobre `NavInferior`, oculta en pantallas de flujo |
| `ResumenDia` / `ResumenMes` | `componentes/conductor` | `{ viajes: number; km: number; cobrado: number; comision: number; porCobrar: number }` |
| `BloqueDocumento` | `componentes/combustible` | `{ numero: 1 \| 2; tipo: 'comprobante' \| 'boleta'; valor; alCambiar; autocompletados?: Record<string, string> }` |
| `EstadoDocumentos` | `componentes/combustible` | `{ comprobante: EstadoDoc; boleta: EstadoDoc; compacto?: boolean }` |
| `SelectorViajesPago` | `componentes/pagos` | `{ viajes: Viaje[]; seleccion: Set<string>; alCambiar; montoPago: number \| null; modo: 'manual' \| 'automatico' }` |
| `CuadrePago` | `componentes/pagos` | `{ montoPago: number; montoViajes: number }` → "Cuadra" / "Faltan $X por asociar" / "Sobran $X" |
| `TarjetaDespacho` | `componentes/despacho` | `{ viaje: ViajeDetallado; ahora: Date; alAccion(accion: 'ver' \| 'editar' \| 'duplicar' \| 'cancelar' \| 'asignar'): void }` |
| `TableroDespacho` | `componentes/despacho` | `{ fecha: string; viajes: ViajeDetallado[]; filtros }` — decide pestañas vs. columnas con `useEsTabla`/media query `lg` |
| `BloqueLiquidacion` | `componentes/liquidacion` | `{ liquidacion: ResultadoLiquidacion; cargas: { fecha: string; monto: number; id: string }[]; estado: 'borrador' \| 'cerrada'; cerradaAt?: string }` |
| `TablaPlanilla` | `componentes/liquidacion` | `{ viajes: ViajeDetallado[]; totales: boolean }` — mismas columnas que el Excel |
| `EditorTarifa` | `componentes/tarifas` | `{ tarifa?: Tarifa; empresa: Empresa; otrasTarifas: Tarifa[]; alGuardar(t: Tarifa): Promise<void> }` |
| `SimuladorTarifa` | `componentes/tarifas` | `{ tarifas: Tarifa[]; tarifaInicial: string; borrador?: Tarifa }` |
| `BarrasPorEmpresa` | `componentes/admin` | `{ datos: { empresa: string; monto: number; a: string }[] }` |

Se eliminan o archivan (EF §7): `BarraCombustible` en tarjeta de vehículo, `ModalAgregarTag`, `ModalRechazar`, `Tramo`, insignias "Por revisar/Aprobado/Rechazado", `TotalCalculado` (lo absorbe `TarjetaCalculoViaje`).

---

## 6. Flujos

### 6.1 Flujo principal de la demo

| # | Quién / dónde | Acción | Qué cambia | Qué ven los demás |
|---|---|---|---|---|
| 1 | Despachador · B2 | "Crear viaje" (mañana 05:30, María José Pérez, 3 pas., Las Condes → Aeropuerto, Agroindustrial, Rodrigo Muñoz, KTRL·21) | Viaje `programado`, `origen_registro=despacho` · toast "Viaje creado · VJ-0146 · asignado a Rodrigo Muñoz" | Aparece en columna Programados del tablero (admin y despacho). |
| 2 | Conductor · A1 Hoy | Ve "Próximo viaje 05:30" con pasajero, ruta, empresa, nota y "Llamar" | — | — |
| 3 | Conductor · A1 | "Iniciar viaje" | `en_curso`, `inicio_at=ahora` · navega a A2 · toast "Viaje iniciado · VJ-0146" | Tablero: la tarjeta pasa a En curso con cronómetro (destello + anuncio). |
| 4 | Conductor · A2 | "Terminar viaje" | `fin_at=ahora` (aún `en_curso` hasta guardar) · navega a A3 | Tablero sigue En curso con "Terminado, completando datos" en `text-texto-2`. |
| 5 | Conductor · A3 | Ingresa 18,4 km, peaje $1.850; ve Pago Móvil $22.858 y su comisión $4.572 en vivo; elige medio de pago | — | — |
| 6a | Conductor · A3 | Efectivo → "Guardar viaje" | `completado`, `estado_pago=pagado` · toast "Viaje guardado y pagado · $22.858" | Completados; `InsigniaPago` Pagado · Efectivo en todas partes. |
| 6b | Conductor · A3 | Transferencia → "Guardar viaje" → acción del toast "Subir comprobante" → A8 | `completado`, `pendiente`; si sube comprobante que cubre: `pagado` · toast "Pago guardado · 1 viaje quedó pagado" | Facturación y resumen actualizan cobrado/pendiente. |
| 6c | Conductor · A3 | Pendiente → "Guardar viaje" | `completado`, `pendiente` · badge de "Más" +1 | Suma a "Pendiente a cobrar" del resumen. |
| 7 | Admin · C4 → C5 | Facturación → Agroindustrial → "Registrar pago" $300.000 → "Asignar automáticamente" → revisa → "Guardar pago" | Viajes cubiertos pasan a `pagado`; parcial queda pendiente · toast "Pago registrado · 18 viajes quedaron pagados" | Conductor ve Pagado en Mis viajes; barra cobrado/pendiente cambia. |
| 8 | Admin · C7 | Liquidaciones → Rodrigo Muñoz → octubre: bloque idéntico a la planilla | Borrador calculado en vivo | — |
| 9 | Admin · C7 | "Exportar Excel" | Descarga `liquidacion-rodrigo-munoz-2026-10.xlsx` (hoja "Viajes" + bloque) · toast "Excel descargado" | — |
| 10 | Admin · C7 | "Cerrar liquidación" → confirmar | `cerrada`, montos congelados · toast "Liquidación cerrada · Pendiente $1.273.652" | Viajes y cargas de octubre bloqueados para edición (aviso en detalle). |

### 6.2 Flujos secundarios

- **Viaje sin despacho**: Hoy → "Registrar viaje sin despacho" → A4 "Ya terminó" → Guardar → aparece en Mis viajes y en Completados del tablero con insignia `neutro` "Sin despacho".
- **Carga de combustible en 2 tiempos**: en la bomba: monto + litros + foto comprobante → "Guardar carga" (toast "Carga guardada · Falta boleta" + "Completar"). Más tarde: Combustible → fila con "Falta boleta" → "Completar" → abre Nueva carga en modo edición con el bloque 2 expandido. Admin ve la alerta "1 carga sin boleta" en el Resumen hasta que se complete.
- **Cancelación**: despachador ⋯ → "Cancelar viaje" con motivo → conductor ve la fila tachada en Hoy con "Cancelado" y toast al abrir la app: "Despacho canceló el viaje de las 14:00 (VJ-0147)".
- **Cambio de tarifa**: admin desactiva una tarifa → viajes ya guardados no cambian; nuevos viajes de esa empresa sugieren la siguiente activa o caen a monto manual (aviso en A3: "La empresa no tiene tarifa activa. Ingresa el monto a mano.").

### 6.3 Sin conexión

| Situación | Comportamiento | Texto |
|---|---|---|
| Conductor inicia/termina/completa sin señal | Todo se guarda en Dexie al instante; entra a la outbox. Sin bloqueos. | `IndicadorConexion` "Sin conexión · 2 registros pendientes"; toasts con sufijo "· se sincronizará cuando vuelva la señal" |
| Fotos (combustible, comprobantes) | Se comprimen y guardan locales (Blob); se suben con la outbox. | En la fila: icono `CloudOff` 16 + `sr-only` "Foto pendiente de subir" |
| Vuelve la señal | Sincroniza en orden de creación. | "Sincronizando 3 registros…" → "Todo sincronizado" (3 s) |
| Falla la sincronización | Reintento automático con espera creciente; botón manual. | "No pudimos sincronizar · Reintentar" |
| Despachador crea un viaje sin señal | Se crea local y queda pendiente; el conductor lo recibe al sincronizar ambos. | Tarjeta con `CloudOff` "Pendiente de sincronizar" |
| Conflicto (en producción) | Último en guardar gana, salvo viajes `completado` editados por el conductor sin señal después de que el admin los editó: se conserva la versión del admin y el conductor ve `Aviso` "El administrador modificó este viaje. Revisa los datos." | — |
| Exportar Excel | Funciona sin conexión (se genera en el navegador). | — |
| **En la demo** | Todo es local y la sincronización es simulada. Los 4 roles comparten la misma base del navegador, y Dexie `liveQuery` propaga cambios entre pestañas: abrir despachador y conductor en dos ventanas del mismo navegador muestra el flujo "en tiempo real". | — |

Para mostrar el modo sin conexión en la demo: en Perfil (solo en datos demo) un `Interruptor` "Simular sin conexión" que fuerza `enLinea=false`.

---

## 7. Datos de demo para lucir la presentación

**Fecha de referencia**: viernes 27 de noviembre de 2026 (la semilla calcula fechas relativas a "hoy" para que siempre se vea vigente).

| Al abrir como… | Debe verse | Datos necesarios |
|---|---|---|
| **Conductor** (conductor@demo.cl, "Rodrigo Muñoz") | Viaje **en curso** con cronómetro en ~00:23 (inicio = ahora − 23 min) → la `BarraViajeEnCurso` y la tarjeta azul se ven de inmediato. Debajo, 2 programados más hoy (14:00 particular, 18:30 Colegio Los Aromos 6 pasajeros → muestra variante 5–7) y 2 completados de madrugada (05:40 Ñuñoa → Aeropuerto pendiente; 06:10 pagado en efectivo). | Hoy: 1 `en_curso`, 2 `programado`, 2 `completado`. Mañana: 3 programados. |
| | "Tu día": cobrado $54.278, comisión $10.856, $31.420 por cobrar. | |
| | Badge "Más" con 7 pendientes. Mis viajes noviembre: 84 viajes, $2.9 M. | |
| | Combustible: 11 cargas, $790.000; **1 con "Falta boleta"** y 1 con "Revisar boleta" (neto+IVA no cuadra por $10). | |
| **Despachador** | Tablero de hoy con las 3 columnas pobladas: 5 programados (1 **sin conductor**, 1 **atrasado**), 1-2 en curso (uno del conductor 2 con "Más de 2 h"), 4+ completados. Pasajeros frecuentes para el autocompletado (8 nombres). | Conductor 2 con viaje en curso iniciado hace 2 h 10 min. |
| **Admin** | Resumen de noviembre con las 5 alertas visibles (2 viajes de días anteriores sin completar, 2 cargas sin boleta, 1 sin comprobante, 5 con monto manual, 3 pagos > 30 días) y barra cobrado 79 % / pendiente 21 %. | Mezcla de estados de pago realista; 3 viajes de octubre aún pendientes. |
| | **Liquidación de octubre** del conductor principal con los números de aceptación (Total $2.982.617 · comisión $298.262 · pago conductor $620.703 · 11 cargas $790.000 · descuentos $1.708.965 · pendiente $1.273.652), en **borrador** para poder cerrarla en vivo. Octubre del conductor 2: **cerrada** (muestra el estado). | |
| | Facturación: "Colegio Los Aromos" 100 % pagado (verde), "Constructora Cordillera" 44 % (ámbar), para contraste visual. | |
| | Empresas y tarifas: las 5 de EF §8, con "Agroindustrial Planta Norte" fija por pasajero (5 pasajeros ficticios "A. Soto", "B. Fuentes", "C. Rojas", "D. Vera", "E. Pino"; 45 min incluidos, $230/min extra). | |
| | Pagos recibidos: 1 pago con foto de comprobante ficticia (imagen genérica generada, sin datos bancarios reales) asociado a 18 viajes. | |

**Casos que conviene tener en la semilla** (cada uno demuestra una regla):
- Viaje que cruza medianoche (23:40 → 00:25 = 45 min) en Mis viajes.
- Viaje particular con monto manual redondo ($25.000) e insignia "Monto manual".
- Viaje de tarifa fija con minutos extra (58 min → 13 × $230).
- Viaje de 6 pasajeros a Colegio Los Aromos que toma la variante "5 a 7 pasajeros".
- Viaje cancelado con motivo ("El cliente canceló").

**Guion sugerido de 8 minutos** (orden de pantallas): Admin Resumen (plata clara y alertas, 1 min) → Despachador crea viaje para Rodrigo (1 min) → Conductor (otra ventana): lo ve en Hoy, termina el viaje en curso, completa con cálculo en vivo y paga con transferencia + comprobante (3 min) → Admin: Facturación y registro de pago automático (1 min) → Liquidación de octubre idéntica a la planilla + Exportar Excel + Cerrar (2 min).

**Ayuda para presentar**: en la pantalla de ingreso, las 4 cuentas demo como botones de un toque (ya existe el patrón); en Perfil y en el menú de usuario del panel, "Cambiar de cuenta demo" para saltar de rol sin escribir la clave.
