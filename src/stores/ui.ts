import { create } from 'zustand'

interface EstadoUi {
  menuAdminAbierto: boolean
  alternarMenuAdmin: () => void
  cerrarMenuAdmin: () => void
}

export const useUiStore = create<EstadoUi>()((set) => ({
  menuAdminAbierto: false,
  alternarMenuAdmin: () => set((s) => ({ menuAdminAbierto: !s.menuAdminAbierto })),
  cerrarMenuAdmin: () => set({ menuAdminAbierto: false }),
}))
