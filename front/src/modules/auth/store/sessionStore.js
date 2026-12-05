import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

const EMPTY_SESSION = { token: null, user: null, expiresAt: null }

/**
 * Sesión del usuario persistida en localStorage, para que la app siga abierta
 * aunque se recargue o no haya conexión.
 */
export const useSessionStore = create(
  persist(
    (set) => ({
      ...EMPTY_SESSION,

      /** Recibe el AuthResponse del back: { token, tokenType, expiresIn, user }. */
      startSession: ({ token, expiresIn, user }) =>
        set({ token, user, expiresAt: Date.now() + Number(expiresIn || 0) }),

      setUser: (user) => set({ user }),

      endSession: () => set(EMPTY_SESSION),
    }),
    {
      name: 'nubarrio-session',
      storage: createJSONStorage(() => localStorage),
      partialize: ({ token, user, expiresAt }) => ({ token, user, expiresAt }),
    },
  ),
)

export function isSessionActive(state) {
  return Boolean(state.token && state.user && state.expiresAt && state.expiresAt > Date.now())
}

export const selectUser = (state) => state.user
export const selectRole = (state) => state.user?.role ?? null
export const selectIsAuthenticated = (state) => isSessionActive(state)
