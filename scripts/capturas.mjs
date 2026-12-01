// Genera capturas de las rutas principales (conductor, despachador y admin) en teléfono (390) y computador (1280).
// Uso: npm run build && npm run capturas   (levanta vite preview en :4180)
//      npm run capturas -- --bypass-lock     (si vite preview falla por el lock de otro proceso)
import { spawn, spawnSync } from 'node:child_process'
import { mkdir, rm } from 'node:fs/promises'
import { chromium } from 'playwright'

const BASE = 'http://localhost:4180'
const SALIDA = 'docs/capturas'
const VISTAS = [
  { nombre: 'movil', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { nombre: 'escritorio', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
]

const extra = process.argv.includes('--bypass-lock') ? ' --bypass-lock' : ''
const servidor = spawn(`npx vite preview --port 4180 --strictPort${extra}`, { shell: true, stdio: 'ignore' })

async function esperarServidor() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(BASE)
      if (r.ok) return
    } catch {
      // aún no levanta
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error('vite preview no respondió')
}

async function capturar(pagina, vista, nombre) {
  await pagina.waitForLoadState('networkidle')
  await pagina.waitForTimeout(400)
  await pagina.screenshot({ path: `${SALIDA}/${vista}-${nombre}.png`, fullPage: true })
  console.log(`  ${vista}-${nombre}.png`)
}

const CLAVE_SESION = 'mas-viajes-demo-sesion'

async function ingresar(pagina, correo) {
  await pagina.goto(`${BASE}/ingreso`)
  await pagina.getByLabel('RUT o correo').fill(correo)
  await pagina.getByLabel('Contraseña', { exact: true }).fill('viajes123')
  await pagina.getByRole('button', { name: 'Ingresar' }).click()
  await pagina.waitForURL(/\/(app|despacho|admin)/)
}

async function salir(pagina) {
  await pagina.evaluate((clave) => {
    localStorage.removeItem(clave)
    sessionStorage.removeItem(clave)
  }, CLAVE_SESION)
}

let omitidos = 0
async function paso(descripcion, fn) {
  try {
    await fn()
  } catch (error) {
    omitidos++
    console.warn(`  [omitido] ${descripcion}: ${error.message.split('\n')[0]}`)
  }
}

async function capturarRutas(pagina, vista, rutas) {
  for (const [ruta, nombre] of rutas) {
    await paso(nombre, async () => {
      await pagina.goto(BASE + ruta)
      await capturar(pagina, vista, nombre)
    })
  }
}

// Ids fijos de la semilla (src/datos/semilla.ts)
const VIAJE_DEMO = 'vj-demo-0001'
const hoy = new Date()
const mesAnterior = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)
const PERIODO_ANTERIOR = `${mesAnterior.getFullYear()}-${String(mesAnterior.getMonth() + 1).padStart(2, '0')}`

try {
  await esperarServidor()
  await rm(SALIDA, { recursive: true, force: true })
  await mkdir(SALIDA, { recursive: true })
  const navegador = await chromium.launch({ channel: 'chrome' })

  for (const { nombre: vista, ...opciones } of VISTAS) {
    console.log(vista)
    const contexto = await navegador.newContext({ ...opciones, locale: 'es-CL', timezoneId: 'America/Santiago' })
    const pagina = await contexto.newPage()

    await pagina.goto(`${BASE}/ingreso`)
    await capturar(pagina, vista, '01-ingreso')

    // Conductor (los flujos se capturarán cuando existan las pantallas)
    await ingresar(pagina, 'conductor@demo.cl')
    await capturar(pagina, vista, '02-conductor-hoy')
    await capturarRutas(pagina, vista, [
      ['/app/viajes', '03-conductor-mis-viajes'],
      [`/app/viajes/${VIAJE_DEMO}`, '04-conductor-detalle-viaje'],
      ['/app/combustible', '05-conductor-combustible'],
      ['/app/pagos', '06-conductor-pagos'],
      ['/app/perfil', '07-conductor-perfil'],
      ['/app/viaje/nuevo', '07c-conductor-viaje-sin-despacho'],
      ['/app/combustible/nueva', '07d-conductor-nueva-carga'],
      ['/app/pagos/nuevo', '07e-conductor-nuevo-pago'],
    ])
    // Flujo del viaje: en curso (desde Hoy) y completar
    try {
      await pagina.goto(`${BASE}/app`)
      await pagina.waitForLoadState('networkidle')
      const enlace = pagina.locator('a[href*="/en-curso"]').first()
      if (await enlace.count()) {
        const destino = await enlace.getAttribute('href')
        await pagina.goto(BASE + destino)
        await capturar(pagina, vista, '07a-conductor-viaje-en-curso')
        await pagina.goto(BASE + destino.replace('/en-curso', '/completar'))
        await capturar(pagina, vista, '07b-conductor-completar-viaje')
      } else {
        console.warn('  [omitido] sin viaje en curso en la semilla')
        omitidos++
      }
    } catch (error) {
      console.warn(`  [omitido] flujo del viaje: ${error.message.split(String.fromCharCode(10))[0]}`)
      omitidos++
    }
    await salir(pagina)

    // Despachador
    await ingresar(pagina, 'despacho@demo.cl')
    await capturar(pagina, vista, '08-despacho-tablero')
    await capturarRutas(pagina, vista, [
      ['/despacho/nuevo', '09-despacho-nuevo-viaje'],
      ['/despacho/viajes', '09b-despacho-viajes'],
      ['/despacho/perfil', '09c-despacho-perfil'],
      [`/despacho/viaje/${VIAJE_DEMO}`, '10-despacho-detalle'],
    ])
    await salir(pagina)

    // Administrador
    await ingresar(pagina, 'admin@demo.cl')
    await capturar(pagina, vista, '11-admin-resumen')
    await capturarRutas(pagina, vista, [
      ['/admin/despacho', '12-admin-despacho'],
      ['/admin/viajes', '13-admin-viajes'],
      [`/admin/viajes/${VIAJE_DEMO}`, '14-admin-detalle-viaje'],
      ['/admin/facturacion', '15-admin-facturacion'],
      ['/admin/pagos', '16-admin-pagos'],
      ['/admin/combustible', '17-admin-combustible'],
      ['/admin/liquidaciones', '18-admin-liquidaciones'],
      [`/admin/liquidaciones/u-conductor/${PERIODO_ANTERIOR}`, '19-admin-detalle-liquidacion'],
      ['/admin/empresas', '20-admin-empresas'],
      ['/admin/empresas/e-maipo', '21-admin-detalle-empresa'],
      ['/admin/vehiculos', '22-admin-vehiculos'],
      ['/admin/usuarios', '23-admin-usuarios'],
      ['/admin/configuracion', '24-admin-configuracion'],
    ])
    if (vista === 'movil') {
      await paso('menú admin', async () => {
        await pagina.getByRole('button', { name: /menú/i }).first().click()
        await pagina.waitForTimeout(300)
        await capturar(pagina, vista, '25-admin-menu')
      })
    }
    await salir(pagina)
    await contexto.close()
  }
  await navegador.close()
  if (omitidos > 0) {
    console.warn(`${omitidos} capturas omitidas`)
    process.exitCode = 1
  }
} finally {
  // En Windows el proceso hijo es una shell: hay que cerrar el árbol completo
  if (process.platform === 'win32') spawnSync(`taskkill /pid ${servidor.pid} /f /t`, { shell: true, stdio: 'ignore' })
  else servidor.kill()
}
