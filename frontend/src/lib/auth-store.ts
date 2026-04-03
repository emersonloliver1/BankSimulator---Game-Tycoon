"use client"

import { create } from 'zustand'
import type { AuthResponse, AuthUser } from './types'

interface AuthStore {
  user: AuthUser | null
  token: string | null
  isLoading: boolean
  error: string | null

  register: (email: string, username: string, password: string) => Promise<boolean>
  login: (username: string, password: string) => Promise<boolean>
  logout: () => void
  loadFromStorage: () => Promise<void>
}

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  token: null,
  isLoading: false,
  error: null,

  register: async (email, username, password) => {
    set({ isLoading: true, error: null })
    try {
      const res = await fetch(`${BASE_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, username, password }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({ detail: 'Erro ao registrar' }))
        set({ isLoading: false, error: data.detail || 'Erro ao registrar' })
        return false
      }
      const data: AuthResponse = await res.json()
      localStorage.setItem('banksim_token', data.token)
      set({ user: data.user, token: data.token, isLoading: false, error: null })
      return true
    } catch {
      set({ isLoading: false, error: 'Erro de conexão' })
      return false
    }
  },

  login: async (username, password) => {
    set({ isLoading: true, error: null })
    try {
      const res = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({ detail: 'Credenciais inválidas' }))
        set({ isLoading: false, error: data.detail || 'Credenciais inválidas' })
        return false
      }
      const data: AuthResponse = await res.json()
      localStorage.setItem('banksim_token', data.token)
      set({ user: data.user, token: data.token, isLoading: false, error: null })
      return true
    } catch {
      set({ isLoading: false, error: 'Erro de conexão' })
      return false
    }
  },

  logout: () => {
    localStorage.removeItem('banksim_token')
    set({ user: null, token: null, error: null })
  },

  loadFromStorage: async () => {
    const token = localStorage.getItem('banksim_token')
    if (!token) return
    set({ isLoading: true })
    try {
      const res = await fetch(`${BASE_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const user: AuthUser = await res.json()
        set({ user, token, isLoading: false })
      } else {
        localStorage.removeItem('banksim_token')
        set({ isLoading: false })
      }
    } catch {
      set({ isLoading: false })
    }
  },
}))
