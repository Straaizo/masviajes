# Revisión 1 · QA + UX/UI (27-nov-2026)

Nota UX actual: **7/10**. Objetivo del supervisor: **≥ 8/10**.
Capturas: `docs/capturas/` (390 px y 1280 px), extras en `docs/capturas/qa/` y `docs/capturas/ux/`.
Ya resuelto por el coordinador: `FilaLista` acepta `multilinea` (line-clamp-2) y su `<li>` tiene `min-w-0`; el toast con "Deshacer" ya no queda pegado.

Los ítems están repartidos por dueño para que dos desarrolladores trabajen en paralelo sin tocar los mismos archivos.

---

## A · Conductor + datos + layout del conductor

Archivos: `src/paginas/conductor/**`, `src/paginas/Ingreso.tsx`, `src/componentes/conductor/**`, `src/componentes/viaje/**`, `src/datos/**`, `src/lib/**`, `src/app/layouts/LayoutConductor.tsx`, `src/app/rutas.tsx`, `src/componentes/ui/{IndicadorConexion,ContenedorNotificaciones,BarraAccionFija,NavInferior,SelectorChips,ControlSegmentado}.tsx`, `src/stores/**`, `src/hooks/**`.

Crítico / Alto
- A1. Inicio móvil con scroll horizontal (scrollWidth 567 en 390). `Inicio.tsx:63` → `grid grid-cols-1 gap-6` (o `grid-cols-[minmax(0,1fr)]`) y `min-w-0` en los hijos (`lg:col-span-7`, section ~139). Verificar 320/360/390.
- A2. Viaje rechazado no se puede corregir ni reenviar (`ViajeFinalizado.tsx` ~275-300 `ViajeCerrado`). Título "Viaje rechazado" con icono de peligro (no check verde), motivo visible y botón "Corregir y reenviar" que reabre el cierre (odómetro, nivel, observaciones; TAG y cargas editables) y vuelve a `por_revisar`/`finalizado` según reglas. Agregar en `repositorio.ts` la función necesaria (p. ej. `reabrirViajeRechazado(id)` / reutilizar `finalizarViaje`).
- A3. Historial móvil pierde el destino; filas de ~170 px. `FilaViaje.tsx:41-78`: usar `multilinea`, ocultar `IconoFila` bajo sm (`max-sm:hidden`), minutos al subtítulo, quitar chip "Viaje" (solo "Transporte" cuando corresponda), dejar TAG, combustible y estado.
- A4. Viaje finalizado móvil: el formulario obligatorio queda bajo 4 tarjetas y "Costo total $0". Reemplazar las 4 TarjetaDato por una fila compacta de 4 mini-datos (como en Viaje en curso, `grid-cols-4`, cifra `text-lg`); costo total en una línea cuando es 0; formulario arriba.
- A5. Barra superior del conductor (escritorio): "Volver al viaje" aparece estando en el viaje y en Finalizado; "Iniciar viaje" duplica el CTA de Inicio. `LayoutConductor.tsx:106-122`: ocultar el botón en `/app` y en `/app/viaje/*`.
- A6. Viaje en curso móvil: mini-dato "Km 82.345 inicial" es el odómetro, no la distancia, y "Combus…" se trunca. `ViajeEnCurso.tsx:226,240`: etiquetas "Odómetro" y "Estanque", `text-xs` sin truncar.

Medio
- A7. Detalle de solo lectura para el conductor: hoy Historial lleva a `/app/viaje/:id/fin`, que muestra "Viaje finalizado" con check verde también para aprobados/rechazados y sin listas de TAG y cargas. Crear ruta `/app/historial/:id` (o adaptar la vista cerrada) con estado correcto (InsigniaEstado), pórticos y cargas.
- A8. Sincronización al reconectar: modo local → al volver `online`, simular el envío vaciando la outbox (con pequeño retraso y estado "Sincronizando…") y mostrar "Todo sincronizado" en el IndicadorConexion. Implementar en `src/datos/` (p. ej. `sincronizacion.ts` con evento online + backoff) y montarlo una vez (LayoutConductor o main). Mantener la interfaz lista para reemplazar por Supabase.
- A9. Toast tapa el indicador "Sin conexión" en móvil. Subir el toast 40 px cuando el indicador está visible (variable CSS compartida, p. ej. `--alto-indicador`).
- A10. Patentes sin "·" en selectores de vehículo: `NuevoViaje.tsx:283`, `RegistrarCarga.tsx:280` → `formatearPatente`. Quitar "Diésel" del texto cerrado del select para que no se trunque.
- A11. Odómetro inicial precargado con decimal (82.344,8) menor que "Último registro: 82.345 km" (`NuevoViaje.tsx:180`): precargar con el mismo valor que la ayuda (redondeado).
- A12. Botón intercambiar origen/destino deja ~50 px de hueco: posicionarlo `absolute` entre los dos inputs o sobre la línea de ruta.
- A13. Viaje en curso: ocultar totales "$0" en cabeceras de Pórticos TAG y Cargas cuando no hay registros; "00:00:01" y "0 minutos en ruta" son redundantes (mostrar minutos solo si ≥ 1); el botón "Agregar TAG" muestra anillo de foco al entrar (no enfocar programáticamente o usar `focusVisible: false`).
- A14. Registrar carga: chip seleccionado de combustible naranjo y de forma de pago azul en el mismo formulario. Usar color de concepto solo para el tipo de combustible y tinta/neutro para forma de pago (o naranjo en ambos, coherente).
- A15. Chips con scroll horizontal se cortan en el padding ("Mant", "V"): contenedor con `-mx-5 px-5 scroll-px-5` (o el margen del layout) para que corten en el borde de pantalla.

Bajo
- A16. "1 viajes" → singular (`ResumenSemanal.tsx:35`); resumen semanal en grilla de 3 columnas (viajes · km · min) en móvil.
- A17. Código de viaje partido ("VJ-" / "0133") en el subtítulo de Viaje finalizado: `whitespace-nowrap`.
- A18. Cargas conductor móvil: subtítulo corta la hora; quitar "$/L" del subtítulo en móvil o `multilinea`.
- A19. Inicio escritorio: "Registrar carga de combustible" se parte en 2 líneas en el botón secundario.
- A20. Modal TAG: indicador nativo del `datalist` (▼) no coincide con ChevronDown lucide (`ModalAgregarTag.tsx:165`).
- A21. Login móvil: hero muy alto (~300 px); `pt-12 → pt-8` y titular más compacto para que "Ingresar" quede arriba en 667 px de alto.
- A22. `animate-spin` sin `motion-safe:` en Boton/CampoFoto/IndicadorConexion (opcional, la regla global ya lo cubre).
- A23. Login sin conexión: no mostrar el aviso de "necesitas conexión" (modo local) — solo verificar coherencia.

---

## B · Panel admin + componentes de tabla/filtros/encabezado

Archivos: `src/paginas/admin/**`, `src/componentes/admin/**`, `src/app/layouts/LayoutAdmin.tsx`, `src/componentes/ui/{TablaResponsive,CampoTexto,EncabezadoPagina,ChipPatente,TarjetaDato,Logo}.tsx`, `src/componentes/ui/index.ts` (solo agregar exports), `src/estilos/index.css` (solo agregar tokens).

Alto
- B1. Tablas admin a 1280 px ocultan columnas clave (Resumen: Costo y Estado; Viajes: Estado; Vehículos: Estado; Cargas: Pago y Boleta; a 1440 Resumen aún oculta Estado). `TablaResponsive.tsx:124`: columna final de estado `sticky right-0 bg-superficie` con sombra de scroll; reducir columnas (fecha como 2.ª línea del código, quitar "Min" en Resumen, "$/L" y "Hora" en Detalle, prioridad 3 oculta bajo 2xl); Ruta truncada a ancho fijo con `title`. Ningún dato clave debe requerir scroll a ≥ 1280.
- B2. Resumen 1024: H1 truncado a "R…". `EncabezadoPagina.tsx:67` → `min-w-[12rem] flex-1` para que las acciones bajen de línea.
- B3. Buscadores: lupa pegada al placeholder ("QCódigo…"). `CampoTexto.tsx:50` usa `pl-8` con prefijo en `left-4`: agregar prop `prefijoIcono` (o detectar icono) que aplique `pl-11`.
- B4. Listas admin móvil: la insignia de estado ocupa una 3.ª línea (~104 px por fila). Ponerla en `meta` bajo el monto (`flex flex-col items-end gap-1`).
- B5. Alertas del Resumen cortan el dato crítico ("vence en 8 …"): usar `multilinea` de FilaLista o plazo en el subtítulo ("Vence en 8 días · KXBD·83"); en escritorio alertas `lg:col-span-5` y tabla `lg:col-span-7`; alinear cabeceras "Alertas" y "Viajes recientes" con `TituloSeccion`.
- B6. KPIs Resumen 1280: "vs. semana anterior" en 2 líneas y cifras a distinta altura. `Variacion` (`piezas.tsx:19`) solo icono + "25 %" con `whitespace-nowrap`; un texto único "Comparado con la semana anterior" sobre la grilla; etiqueta "Minutos"; grilla `grid-cols-2 md:grid-cols-3 xl:grid-cols-5` (sin 5.ª tarjeta huérfana a 1024).
- B7. Barra de filtros escritorio con selects huérfanos y "Limpiar filtros" suelto. `BarraFiltros.tsx:28` → `grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] items-end gap-3`, buscador `col-span-2`, "Limpiar" dentro de la grilla.
- B8. Microcopy sin contexto: Conductores móvil "14 mar 2027" → "Licencia hasta 14 mar 2027" (`piezas.tsx:31`); Cargas "✓ Sí" → "Con boleta", "Falta" → "Sin boleta" (`CargasAdmin.tsx:27,31`).

Medio
- B9. "Mantención" usa `alerta #92400e` que en barra parece el naranjo de combustible (rompe color por concepto). `Resumen.tsx:28` y Vehículos: gris (`bg-texto-2`) o nuevo token ámbar claro distinguible.
- B10. Barra superior admin repite el H1. Móvil: logo en la barra (`LayoutAdmin.tsx:106`); escritorio: migas ("Viajes / VJ-0127") o quitar el texto (`:147`).
- B11. Vehículos: "Asignar viaje" como botón principal compite con la tarea; pasarlo a secundario o quitarlo (`Vehiculos.tsx:163`). Subtítulos "Toca un…" → "Selecciona un…" en escritorio (`Vehiculos.tsx:160`, `Conductores.tsx:100`).
- B12. Admin móvil: etiqueta "Buscar", input y botón "Filtros" en 3 filas → input + botón icono 52 px en una fila (`flex gap-2`), etiqueta `sr-only`.
- B13. Resumen móvil: período, rango, exportar y asignar en 2 filas desordenadas → período (flex-1) + botón icono exportar en una fila, "Asignar viaje" a ancho completo, rango como subtítulo del H1.
- B14. Leyenda del gráfico muestra totales de 8 semanas junto a KPIs semanales: rotular "Total 8 semanas".
- B15. Detalle admin escritorio: columna derecha angosta (patente baja de línea, "19.711 km → 19.972 km" se parte): `lg:grid-cols-[minmax(0,1fr)_340px]` y `whitespace-nowrap` (`DetalleViaje.tsx:232`).
- B16. Aprobar sin "Siguiente por revisar": mantener "Deshacer" en el toast y agregar en el pie del detalle un botón "Siguiente por revisar" tras aprobar/rechazar.
- B17. Reportes móvil: 5 chips en 4 filas → `CampoSelect` bajo md (o fila con scroll); "Exportar Excel" a ancho completo al final.
- B18. Configuración móvil: botones apilados con anchos distintos → `flex-col-reverse w-full`, principal arriba; "Restablecer datos de demostración" → "Restablecer datos". Escritorio: índice lateral sin estado activo → estado activo o quitarlo.

Bajo
- B19. Variante compacta de `ChipPatente` (`h-6 px-1.5 text-xs`) para tablas.
- B20. Cifras pequeñas (< 16 px) en tablas/fechas con Inter + `tabular-nums` (el "1" de Space Grotesk se lee raro); Space Grotesk solo en cifras héroe.
- B21. Estado de flota escritorio con gran vacío: no estirar la tarjeta o agregar contenido útil (próximos vencimientos).
- B22. "+" amarillo del logo sobre barra blanca (1,67:1): en fondo claro usar `text-combustible` (prop del Logo).
