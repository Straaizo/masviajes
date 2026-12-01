import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'

// jsdom no implementa <dialog>.showModal()/close(): polyfill mínimo para Modal, HojaInferior y el drawer
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.show = function show(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement, valor?: string) {
    if (!this.hasAttribute('open')) return
    if (valor !== undefined) this.returnValue = valor
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
}

// Las pruebas nunca salen a internet (mapas): toda llamada falla y la app usa la estimación por comuna
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Red deshabilitada en pruebas'))))
})
