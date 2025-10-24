import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User, LoginCredentials, AuthResponse } from '@/types/auth'

interface AuthState {
  user: User | null
  accessToken: string | null
  refreshToken: string | null
  isAuthenticated: boolean
  isLoading: boolean
  error: string | null
  _hasHydrated: boolean
}

interface AuthActions {
  login: (credentials: LoginCredentials) => Promise<void>
  logout: () => void
  refreshAccessToken: () => Promise<void>
  setError: (error: string | null) => void
  setLoading: (loading: boolean) => void
}

type AuthStore = AuthState & AuthActions

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      // Initial state
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
      _hasHydrated: false,

      // Actions
      login: async (credentials: LoginCredentials) => {
        set({ isLoading: true, error: null })
        
        try {
          const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/login`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(credentials),
          })

          if (!response.ok) {
            const errorData = await response.json()
            throw new Error(errorData.message || 'Login failed')
          }

          const data: AuthResponse = await response.json()
          
          // Fetch Teamwork user information
          let teamworkUser = data.user
          try {
            const teamworkResponse = await fetch('/api/teamwork/me')
            if (teamworkResponse.ok) {
              const teamworkData = await teamworkResponse.json()
              // Merge Teamwork user data with auth user data
              teamworkUser = {
                ...data.user,
                ...teamworkData.user,
                // Keep the auth system's id as primary, but store Teamwork ID separately
                id: teamworkData.user.teamworkUserId || teamworkData.user.id || data.user.id,
              }
            }
          } catch (teamworkError) {
            console.error('Failed to fetch Teamwork user info:', teamworkError)
            // Continue with basic user info if Teamwork fetch fails
          }
          
          set({
            user: teamworkUser,
            accessToken: data.accessToken,
            refreshToken: data.refreshToken,
            isAuthenticated: true,
            isLoading: false,
            error: null,
          })

          // Redirect the user to Workspace Plans after successful login
          if (typeof window !== 'undefined') {
            window.location.assign('/workspace/plans')
          }
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Login failed',
            isLoading: false,
          })
          throw error
        }
      },

      logout: () => {
        // Clear all auth data
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
          error: null,
        })

        // Optional: notify backend to invalidate tokens
        if (get().refreshToken) {
          fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/auth/logout`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${get().accessToken}`,
            },
            body: JSON.stringify({ refreshToken: get().refreshToken }),
          }).catch(() => {
            // Ignore errors during logout
          })
        }
      },

      refreshAccessToken: async () => {
        const { refreshToken } = get()
        if (!refreshToken) {
          throw new Error('No refresh token available')
        }

        try {
          const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/auth/refresh`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ refreshToken }),
          })

          if (!response.ok) {
            throw new Error('Token refresh failed')
          }

          const data = await response.json()
          set({ accessToken: data.accessToken })
        } catch (error) {
          // If refresh fails, logout user
          get().logout()
          throw error
        }
      },

      setError: (error: string | null) => set({ error }),
      setLoading: (loading: boolean) => set({ isLoading: loading }),
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state._hasHydrated = true
        }
      },
    }
  )
)
