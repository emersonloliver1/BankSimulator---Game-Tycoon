import { create } from 'zustand'
import type {
  Bank, Agency, Employee, Client, Product, GameSession,
  WeeklyGoal, GameEvent, DaySummary,
} from './types'
import { api } from './api'

interface GameStore {
  // State
  session: GameSession | null
  bank: Bank | null
  agency: Agency | null
  queue: Client[]
  employees: Employee[]
  products: Product[]
  goals: WeeklyGoal[]
  events: GameEvent[]
  daySummary: DaySummary | null

  // UI state
  selectedClient: Client | null
  sidePanel: 'finances' | 'team' | 'products' | 'events' | 'goals' | null
  isLoading: boolean
  notifications: Array<{ id: string; type: 'success' | 'error' | 'info' | 'warning'; message: string; timestamp: number }>

  // Actions
  startGame: (mode: string, playerRole: string, bankName: string) => Promise<void>
  loadSession: (id: number) => Promise<void>
  refreshQueue: () => Promise<void>
  refreshAll: () => Promise<void>
  advancePeriod: () => Promise<void>
  serveClient: (clientId: number, action: Record<string, unknown>) => Promise<any>
  selectClient: (client: Client | null) => void
  togglePanel: (panel: 'finances' | 'team' | 'products' | 'events' | 'goals') => void
  trainEmployee: (sessionId: number, employeeId: number) => Promise<void>
  fireEmployee: (sessionId: number, employeeId: number) => Promise<void>
  addNotification: (type: 'success' | 'error' | 'info' | 'warning', message: string) => void
  removeNotification: (id: string) => void
  updateClientPatience: () => void
}

export const useGameStore = create<GameStore>((set, get) => ({
  session: null,
  bank: null,
  agency: null,
  queue: [],
  employees: [],
  products: [],
  goals: [],
  events: [],
  daySummary: null,
  selectedClient: null,
  sidePanel: null,
  isLoading: false,
  notifications: [],

  startGame: async (mode, playerRole, bankName) => {
    set({ isLoading: true })
    try {
      const data = await api.startGame({ mode, player_role: playerRole, bank_name: bankName })
      // API returns { session: { id, bank, queue, goals, ... } }
      const s = data.session || data
      set({
        session: s,
        bank: s.bank || data.bank || null,
        agency: s.agency || data.agency || null,
        queue: s.queue || data.queue || [],
        employees: s.employees || data.employees || [],
        products: s.products || data.products || [],
        goals: s.goals || data.goals || [],
        events: s.events || [],
        isLoading: false,
      })
    } catch (e) {
      set({ isLoading: false })
      get().addNotification('error', `Erro ao iniciar: ${e instanceof Error ? e.message : 'Erro desconhecido'}`)
    }
  },

  loadSession: async (id) => {
    set({ isLoading: true })
    try {
      const [sessionData, bankData, empData, prodData, goalsData, eventsData, queueData] = await Promise.all([
        api.getSession(id),
        api.getBank(id),
        api.getEmployees(id),
        api.getProducts(id),
        api.getGoals(id),
        api.getEvents(id),
        api.getQueue(id),
      ])
      set({
        session: sessionData,
        bank: bankData,
        employees: Array.isArray(empData) ? empData : (empData.employees || []),
        products: Array.isArray(prodData) ? prodData : (prodData.products || []),
        goals: Array.isArray(goalsData) ? goalsData : (goalsData.goals || []),
        events: Array.isArray(eventsData) ? eventsData : (eventsData.events || []),
        queue: Array.isArray(queueData) ? queueData : (queueData.queue || []),
        isLoading: false,
      })
    } catch (e) {
      set({ isLoading: false })
      get().addNotification('error', `Erro ao carregar sessão: ${e instanceof Error ? e.message : 'Erro'}`)
    }
  },

  refreshQueue: async () => {
    const { session } = get()
    if (!session) return
    try {
      const data = await api.getQueue(session.id)
      // API returns { queue: [...] } or direct array
      const queue = Array.isArray(data) ? data : (data.queue || [])
      set({ queue })
    } catch { /* silent */ }
  },

  refreshAll: async () => {
    const { session } = get()
    if (!session) return
    try {
      const [bankData, empData, goalsData, eventsData, queueData] = await Promise.all([
        api.getBank(session.id),
        api.getEmployees(session.id),
        api.getGoals(session.id),
        api.getEvents(session.id),
        api.getQueue(session.id),
      ])
      set({
        bank: bankData,
        employees: Array.isArray(empData) ? empData : (empData.employees || []),
        goals: Array.isArray(goalsData) ? goalsData : (goalsData.goals || []),
        events: Array.isArray(eventsData) ? eventsData : (eventsData.events || []),
        queue: Array.isArray(queueData) ? queueData : (queueData.queue || []),
      })
    } catch { /* silent */ }
  },

  advancePeriod: async () => {
    const { session } = get()
    if (!session) return
    try {
      const data = await api.advancePeriod(session.id)
      const newQueue = data.new_clients || data.queue || []
      set({
        session: data.session || session,
        queue: newQueue.length > 0 ? newQueue : get().queue,
        events: data.event ? [...get().events, data.event] : get().events,
        daySummary: data.summary || null,
      })
      if (data.event) {
        get().addNotification('info', data.event.title || data.event.description || 'Novo evento')
      }
      if (data.summary) {
        get().addNotification('info', `Resumo: ${data.summary.clients_served || 0} clientes atendidos`)
      }
    } catch (e) {
      get().addNotification('error', `Erro ao avançar: ${e instanceof Error ? e.message : 'Erro'}`)
    }
  },

  serveClient: async (clientId, action) => {
    const { session } = get()
    if (!session) return
    try {
      const result = await api.serveClient(session.id, clientId, action)
      // Update queue - mark client as served
      set((state) => ({
        queue: state.queue.map((c) =>
          c.id === clientId ? { ...c, status: 'served' as const } : c
        ),
        selectedClient: null,
        session: {
          ...state.session!,
          score: (state.session?.score || 0) + (result.score_change || 0),
        },
      }))
      // Remove from queue after animation
      setTimeout(() => {
        set((state) => ({ queue: state.queue.filter((c) => c.id !== clientId) }))
      }, 500)
      const msg = result.success
        ? `+${result.score_change || 0} pts | Receita: R$${(result.revenue || 0).toFixed(0)}`
        : 'Atendimento falhou'
      get().addNotification(result.success ? 'success' : 'warning', msg)
      return result
    } catch (e) {
      get().addNotification('error', `Erro: ${e instanceof Error ? e.message : 'Erro'}`)
    }
  },

  selectClient: (client) => set({ selectedClient: client }),

  trainEmployee: async (sessionId, employeeId) => {
    try {
      await api.trainEmployee(sessionId, employeeId)
      const employees = await api.getEmployees(sessionId)
      set({ employees })
      get().addNotification('success', 'Funcionário em treinamento!')
    } catch (e) {
      get().addNotification('error', `Erro: ${e instanceof Error ? e.message : 'Erro'}`)
    }
  },

  fireEmployee: async (sessionId, employeeId) => {
    try {
      await api.fireEmployee(sessionId, employeeId)
      set((state) => ({ employees: state.employees.filter((e) => e.id !== employeeId) }))
      get().addNotification('info', 'Funcionário demitido.')
    } catch (e) {
      get().addNotification('error', `Erro: ${e instanceof Error ? e.message : 'Erro'}`)
    }
  },


  togglePanel: (panel) =>
    set((state) => ({ sidePanel: state.sidePanel === panel ? null : panel })),

  addNotification: (type, message) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`
    set((state) => ({
      notifications: [...state.notifications, { id, type, message, timestamp: Date.now() }],
    }))
    setTimeout(() => get().removeNotification(id), 4000)
  },

  removeNotification: (id) =>
    set((state) => ({ notifications: state.notifications.filter((n) => n.id !== id) })),

  updateClientPatience: () => {
    set((state) => ({
      queue: state.queue.map((c) =>
        c.status === 'waiting' ? { ...c, patience: Math.max(0, c.patience - 1) } : c
      ).map((c) =>
        c.patience <= 0 && c.status === 'waiting' ? { ...c, status: 'left_angry' as const } : c
      ),
    }))
    // Remove angry clients after brief display
    setTimeout(() => {
      set((state) => ({ queue: state.queue.filter((c) => c.status !== 'left_angry') }))
    }, 1500)
  },
}))
