# Demo transporte de pasajeros · Revisión 1 (UX/UI + QA)

Nota UX actual: **7/10**. Objetivo del supervisor: **≥ 8/10**. Capturas: `docs/capturas/` (movil-*, escritorio-*).

## UX/UI

### Alta
1. Despacho > Nuevo viaje, móvil: "Crear viaje" sale a 1/3 del ancho y partido. `componentes/ui/BarraAccionFija.tsx:34`: `const dos = Children.toArray(children).length > 1` (hoy cuenta el `false`).
2. Detalle de liquidación, móvil: "Exportar Excel" angosto y "Reabrir" ancho. `paginas/admin/DetalleLiquidacion.tsx:156-157`: orden `{accionEstado}{exportar}` (secundario primero).
3. Perfil del conductor, móvil: página de 946 px con scroll horizontal. `paginas/conductor/Perfil.tsx:88`: `grid grid-cols-1 gap-6 lg:grid-cols-2 [&>*]:min-w-0`.
4. Mis viajes, móvil: KPI "Pago Móvil" truncado ("$2.701…"). `componentes/conductor/ResumenMes.tsx:21-32`: grilla `grid-cols-[auto_1fr_1fr]`, `dd` con `text-lg md:text-2xl`, sin `truncate`.
5. Detalle de viaje (conductor y admin), móvil: "1 h 18 …". `componentes/conductor/MiniDato.tsx:26`: sin `truncate`; en mini-tarjeta mostrar "78 min".
6. Viajes admin, 1280: "Valor" cortado y la columna fija "Pago" se monta encima. `paginas/admin/Viajes.tsx:111-112`: KM y Peaje a `prioridad: 3`.
7. Detalle de liquidación, escritorio: la tabla de viajes a la derecha solo muestra Patente/Fecha/Nombre/Fono; Pago Móvil, Valor y Totales fuera de vista. Bloque arriba (o `xl:col-span-4`) y tabla a ancho completo debajo, o `TablaPlanilla` con Fecha, Ruta, Empresa, Pago Móvil, Valor, Medio (las 16 columnas quedan para el Excel).
8. Tablero de despacho, móvil: pestañas truncadas ("Progr… 6"). Variante de `Pestanas` de dos líneas (`h-14 flex-col`, contador arriba `cifras text-lg`, etiqueta abajo `text-xs`, sin truncar).
9. Tablero de despacho y Combustible admin, móvil: filtros apilados ~560 px antes del primer viaje. < lg: selector de día + botón "Filtros" (SlidersHorizontal) que abre HojaInferior; como mínimo Conductor y Vehículo en `grid-cols-2`.
10. Estado inicial de la demo: el viaje en curso es Particular (Completar muestra "Monto manual", no el desglose) y "Tu día" marca $0. En `datos/semilla.ts` (`ponerViajeDemoEnCurso`): elegir el primer programado de hoy de una empresa con tarifa variable; además sembrar 2–3 viajes completados más temprano hoy para el conductor principal.
11. "Tu día" con 0 viajes muestra "Todo cobrado" en verde (`componentes/conductor/ResumenDia.tsx:31-37`): si viajes === 0, "Aún no completas viajes hoy" en `text-sobre-oscuro`.
12. Pendientes del conductor no cuadran (Mis viajes vs Pagos): `ResumenMes.tsx:40` "Por cobrar en {mes}"; aviso de `paginas/conductor/Pagos.tsx` "en total (octubre y noviembre)".
13. Pagos recibidos admin: "Recibido en noviembre $3.492.131" choca con "Cobrado $1.269.168". Agregar: "Incluye pagos de viajes de meses anteriores · De viajes de noviembre: $X".
14. "Pendiente" con dos significados: en la franja de Viajes renombrar a "Por cobrar"; reservar "Pendiente" para liquidación con subtítulo "Total servicios − Total descuentos"; en la lista móvil de Liquidaciones poner la etiqueta "Pendiente" sobre el monto.
15. Facturación: en móvil, "por cobrar" bajo el monto ámbar y "51 % pagado"; en escritorio (`Facturacion.tsx:32-43`) columnas Empresa, Viajes (solo n.º), Total, Pagado, Por cobrar, Avance. Liquidaciones (`Liquidaciones.tsx:16-20`): Viajes, Total servicios, Descuentos, Pendiente, Estado.
16. Subir comprobante (conductor y admin): el cuadre aparece tras 50 filas. `paginas/conductor/NuevoPago.tsx:145,151`: `CuadrePago` en el `resumen` de BarraAccionFija ("Seleccionado $X de $Y · Cuadra / Faltan $Z"); filtro por empresa; orden más reciente primero; icono `Check` en vez de `Upload`.
17. Detalle de viaje, bloque "Pago": "Transferencia $574.998" sin explicar. Agregar "Cubre 13 viajes · este viaje $58.300" (DetallePago y detalle del conductor).
18. KPI del Resumen admin: etiquetas en 2 líneas desalinean las cifras. `paginas/admin/Resumen.tsx:129-160`: etiqueta `line-clamp-1` o bloque de etiqueta `min-h-10` con la cifra en `mt-auto`.

### Media
19. Hoy, móvil: viaje en curso duplicado (tarjeta + barra fija). `LayoutConductor.tsx:52`: `conBarraViaje = !flujo && !!viajeActivo && pathname !== '/app'`.
20. Tarjeta de cálculo en modo manual: "Pago Móvil" repetido. `componentes/viaje/TarjetaCalculoViaje.tsx:101/125`: etiqueta del campo "Monto cobrado al cliente", quitar la ayuda.
21. Registrar viaje sin despacho: comentario "Traslado  a" con huecos (generar solo con origen y destino); tarjeta dice "Monto manual" antes de elegir empresa ("Elige la empresa para calcular"); "Empresa" justo después del pasajero; precargar hora de inicio.
22. Completar: medio de pago sin selección; preseleccionar "Pendiente" (empresa con contrato) o "Efectivo" (Particular).
23. Viaje en curso: icono `Square` de "Terminar viaje" parece casilla → `CircleStop`.
24. Insignia "En curso" sobre cabecera tinta con poco contraste → `bg-tinta-2 text-primario-oscuro`.
25. Barra superior conductor (escritorio): en Viaje en curso/Completar/Registrar queda activo "Mis viajes"; debe ser "Hoy" (`activoEn`).
26. Tarjetas de despacho: "PARTICULAR" en mayúsculas → "Particular" (helper `empresaCorta`). `componentes/despacho/TarjetaDespacho.tsx:95`.
27. Tablero escritorio: columna con scroll interno que corta la 3.ª tarjeta. `TableroDespacho.tsx:81`: quitar `max-h`/`overflow-y-auto`; tarjeta más compacta (~120 px).
28. Navegación del despachador: móvil con 2 ítems + hamburguesa; escritorio solo "Despacho". Spec UX §2.2: Despacho, Nuevo viaje (destacado), Viajes, Perfil (`LayoutDespacho.tsx:15-16`).
29. Detalle de despacho: principal "Editar viaje" (programado) o "Duplicar" (completado), volver como enlace (`DetalleDespacho.tsx:214`); quitar "Pagado · Transferencia" (el despachador no ve montos ni pagos).
30. Encabezados admin en móvil inconsistentes: estandarizar botón principal a ancho completo y debajo `[SelectorMes flex-1][icono Exportar 52 px]`.
31. Selector de mes truncado en escritorio ("Noviembre …"): `min-w-[240px]` al `SelectorPeriodo`/`SelectorMes` en acciones del encabezado.
32. Viajes admin escritorio: filtro "Estado de pago" baja a 2.ª fila; misma fila o chips.
33. Viajes admin: la tabla parte con 13 programados futuros con "—" y "$0"; ordenar completados primero o filtro por defecto "Completados"; peaje de no completados "—" (`Viajes.tsx:112`).
34. Pagos recibidos admin: en móvil empresa a la izquierda y monto a la derecha; en escritorio quitar "Registrado por" y no repetir la empresa en el origen (`paginas/admin/Pagos.tsx:20-30`).
35. Registrar carga, móvil: título "Comprobante de transferencia" en 3 líneas por la insignia (insignia bajo el título < sm, `BloqueDocumento.tsx`); borde sólido en el bloque, punteado solo en la zona de foto.
36. Combustible conductor, móvil: filas ~160 px; si está completa, una sola insignia "Documentos completos"; insignias `flex-wrap` en fila.
37. Servicios por empresa (Resumen): "$1 M" vs "$859 mil" pierde precisión; CLP completo en `BarrasPorEmpresa.tsx`.
38. Configuración: "Restablecer datos demo" rojo sólido más llamativo que Guardar; variante peligro con borde (`Configuracion.tsx:160-166`); página alineada a la izquierda como el resto.
39. Detalle de empresa: "Desactivar" de la tarifa en azul con icono destructivo → `text-peligro` (`TarjetaTarifa.tsx:88-90`); fecha "01-01-26" → "01-01-2026".
40. Empresas y tarifas (móvil): "31" sin etiqueta → "31 viajes"; mostrar solo "Inactiva" cuando corresponda.

### Baja
41. Sidebar admin: Resumen (`LayoutDashboard`) y Despacho (`LayoutGrid`) casi iguales; Resumen → `ChartColumn` (`LayoutAdmin.tsx:35`).
42. Mis viajes, móvil: "+$8.000" → "Valor $8.000".
43. Historial: "30 sept" → "30 sep" (formato chileno).
44. Alineaciones escritorio: en Completar la ruta "Pudahuel → La Florida" desalineada del título; en Registrar viaje el control "Ya terminó / Empieza ahora" más ancho que la tarjeta.
45. Microcopy móvil: liquidación dice "cerrada" 3 veces y el título se corta (conductor al subtítulo); despacho "Mañana · Lunes 30 de noviembre (6 programados)" → "Mañana: 6 programados"; chip "Pasado mañana" → "Mar 1".

## QA (sin críticos; el flujo completo y el Excel cuadran al peso)

### Alto
Q1. Pago parcial deja el viaje "Pagado" (conductor `/app/pagos/nuevo` y admin "Elegir viajes"): `src/lib/pagos.ts:58` devuelve pagado con solo tener un pago asociado. Comparar suma de pagos asociados vs `pago_movil` (pendiente/parcial si no alcanza); requiere montos en `recalcularEstadoPago` (`src/datos/repositorio.ts:704`). Alternativa adicional: no permitir guardar si los viajes suman más que el pago (o advertir claramente).
Q2. Scroll horizontal y toques fallidos en `/admin/pagos?nuevo=1` móvil (408–414 px): `src/componentes/pagos/RegistrarPagoAdmin.tsx:103` → `grid-cols-1` / `min-w-0` en las secciones.
Q3. Scroll horizontal en `/app/perfil` móvil (472 px): `src/paginas/conductor/Perfil.tsx:88` → `grid-cols-1 lg:grid-cols-2` + `min-w-0` en hijos (= UX 3).

### Medio
Q4. Viaje pagado sigue con "Medio de pago: Pendiente" (detalle admin, planilla y Excel): al asociar pago poner `medio_pago = 'transferencia'` si estaba pendiente y revertir al desasociar (repositorio), o derivarlo en `planilla.ts`.
Q5. "Guardar" no se desactiva mientras CampoFoto comprime: exponer `alProcesar(boolean)` en `src/componentes/ui/CampoFoto.tsx` y deshabilitar envío en `NuevaCarga.tsx`, `NuevoPago.tsx` y `RegistrarPagoAdmin.tsx`.
Q6. Resumen del día dice "Cobrado hoy" sumando pendientes (`src/componentes/conductor/ResumenDia.tsx:20`): "Total hoy" / "Servicios hoy" o sumar solo pagados.
Q7. Se puede cerrar el mes con viajes en curso y luego no se pueden completar: `cerrarLiquidacion` (`repositorio.ts:1104`) debe bloquear si hay viajes `en_curso` del mes (mensaje claro); deshabilitar "Iniciar viaje" en periodo cerrado.
Q8. Carga de mes cerrado editable sin aviso para el conductor: aviso + campos deshabilitados en `NuevaCarga.tsx` (modo edición) y ocultar "Completar" en `/app/combustible`.
Q9. Pestañas del tablero de despacho cortadas en 360 (= UX 8).
Q10. Scroll horizontal de 17 px en `/admin` a 360: `<table className="sr-only">` en `src/componentes/admin/BarrasPorEmpresa.tsx:49` → envolver en `<div className="sr-only">`.

### Bajo
Q11. "N.º op." vacío sin número (`paginas/admin/DetalleViaje.tsx:234`, `paginas/conductor/DetalleViaje.tsx:233`): solo si hay `numero_operacion`.
Q12. Vigencia "desde 01-01-26" (`componentes/tarifas/TarjetaTarifa.tsx:26`) → dd-mm-aaaa (= UX 39).
Q13. Detalle de tarifa fija repetido en el select ("fija por pasajero · Fija por pasajero") (`FormularioCompletarViaje.tsx:368`, `detalleTarifa` en `componentes/viaje/calculo.ts`).
Q14. Hora de término futura aceptada: aviso (no bloqueo) si el término es posterior a ahora en un viaje de hoy.
Q15. Salto h1 → h3 en `/app/viajes` (grupos por día) y `/despacho` móvil (tarjetas): h2 o h2 sr-only.
Q16. Logo de la barra superior admin/despacho móvil 36 px de alto: `min-h-tactil` en el enlace.
Q17. Doble región `role=status` "Sin conexión…" (layout + `IndicadorConexion.tsx:113`): dejar una.
Q18. Panel "Día de {conductor}" en despacho nuevo muestra la hora programada del viaje en curso en vez de `inicio_at` (`FormularioViaje.tsx`, `DiaConductor`).
Q19. El despachador ve estado de pago en tarjetas de completados: ocultarlo (spec: no ve finanzas) (= UX 29).
