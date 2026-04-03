import { create } from 'zustand'
import type {
  Agency,
  Bank,
  Client,
  DaySummary,
  Employee,
  EmployeesResponse,
  EventsResponse,
  GameEvent,
  GameNotification,
  GameMode,
  GameSession,
  GameSidePanel,
  GoalsResponse,
  GuicheState,
  GuicheTickResult,
  PlayerRole,
  Portfolio,
  PortfolioClient,
  Product,
  ProductsResponse,
  QueueResponse,
  ServeClientResponse,
  StartGameResponse,
  Transaction,
  TransactionCategory,
  WeeklyGoal,
  WeekReport,
  PortfolioProvisionResponse,
  TreasurySummary,
  BaselIndicators,
  SuspiciousActivityListResponse,
  DailyRegulatorySnapshot,
  Campaign,
  EmployeeTargetsResponse,
  NPCActionsResponse,
  BriefingPriority,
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
  daySummaries: DaySummary[]
  weekReport: WeekReport | null
  transactions: Transaction[]

  portfolio: Portfolio | null
  portfolioVersion: number
  periodBudgetExhausted: boolean
  guicheStates: GuicheState[]
  guicheLastResults: GuicheTickResult[]
  // Banking Terminal
  bankingTerminalOpen: boolean
  bankingTerminalClient: Client | null
  bankingTerminalSource: 'queue' | 'portfolio' | null
  portfolioClients: PortfolioClient[]
  timeSpeed: number

  // Realism state
  provision: PortfolioProvisionResponse | null
  treasury: TreasurySummary | null
  basel: BaselIndicators | null
  pldAlerts: SuspiciousActivityListResponse | null
  regulatory: DailyRegulatorySnapshot | null
  campaign: Campaign | null
  employeeTargets: EmployeeTargetsResponse | null
  npcActions: NPCActionsResponse | null
  briefingOpen: boolean

  // Realism actions
  refreshProvision: () => Promise<void>
  refreshTreasury: () => Promise<void>
  refreshCompliance: () => Promise<void>
  refreshCampaign: () => Promise<void>
  refreshEmployeeTargets: () => Promise<void>
  refreshNPCActions: () => Promise<void>
  submitBriefing: (priorities: BriefingPriority[]) => Promise<void>
  openBriefing: () => void
  closeBriefing: () => void

  // UI state
  selectedClient: Client | null
  registrationClient: Client | null
  computerScreenClient: Client | null
  sidePanel: GameSidePanel | null
  isLoading: boolean
  notifications: GameNotification[]
  notificationHistory: GameNotification[]
  notificationCenterOpen: boolean
  unreadNotifications: number

  // Actions
  startGame: (mode: GameMode, playerRole: PlayerRole, bankName: string) => Promise<void>
  loadSession: (id: number) => Promise<void>
  refreshQueue: () => Promise<void>
  refreshAll: () => Promise<void>
  advancePeriod: () => Promise<void>
  serveClient: (clientId: number, action: Record<string, unknown>) => Promise<ServeClientResponse | undefined>
  selectClient: (client: Client | null) => void
  openRegistration: (client: Client) => void
  closeRegistration: () => void
  openComputerScreen: (client: Client) => void
  closeComputerScreen: () => void
  refreshProducts: () => Promise<void>
  refreshPortfolio: () => Promise<void>
  togglePanel: (panel: GameSidePanel) => void
  trainEmployee: (sessionId: number, employeeId: number) => Promise<void>
  fireEmployee: (sessionId: number, employeeId: number) => Promise<void>
  hireEmployee: (role: string, name?: string, salary?: number) => Promise<boolean>
  buyDesk: () => Promise<boolean>
  addNotification: (type: 'success' | 'error' | 'info' | 'warning' | 'approval', message: string, options?: { id?: string; action?: GameNotification['action']; persistent?: boolean; meta?: Record<string, unknown> }) => void
  removeNotification: (id: string) => void
  toggleNotificationCenter: () => void
  closeNotificationCenter: () => void
  clearNotificationHistory: () => void
  updateClientMood: () => void
  tick: () => Promise<void>
  guicheTick: () => Promise<void>
  addTransaction: (type: 'revenue' | 'expense', category: TransactionCategory, description: string, amount: number) => void
  setTimeSpeed: (speed: number) => void
  openBankingTerminal: (client?: Client | null, source?: 'queue' | 'portfolio') => void
  closeBankingTerminal: () => void
  loadPortfolioClients: () => Promise<void>
}

function safeArray<T>(val: unknown): T[] {
  return Array.isArray(val) ? val : []
}

function getEmployees(payload: EmployeesResponse): Employee[] {
  return safeArray(payload?.employees)
}

function getProducts(payload: ProductsResponse): Product[] {
  return safeArray(payload?.products)
}

function getGoals(payload: GoalsResponse): WeeklyGoal[] {
  return safeArray(payload?.goals)
}

function getEvents(payload: EventsResponse): GameEvent[] {
  return safeArray(payload?.events)
}

function getQueue(payload: QueueResponse): Client[] {
  return safeArray(payload?.queue)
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
  daySummaries: [],
  weekReport: null,
  transactions: [],
  portfolio: null,
  portfolioVersion: 0,
  periodBudgetExhausted: false,
  guicheStates: [],
  guicheLastResults: [],
  bankingTerminalOpen: false,
  bankingTerminalClient: null,
  bankingTerminalSource: null,
  portfolioClients: [],
  timeSpeed: 1,
  provision: null,
  treasury: null,
  basel: null,
  pldAlerts: null,
  regulatory: null,
  campaign: null,
  employeeTargets: null,
  npcActions: null,
  briefingOpen: false,
  selectedClient: null,
  registrationClient: null,
  computerScreenClient: null,
  sidePanel: null,
  isLoading: false,
  notifications: [],
  notificationHistory: [],
  notificationCenterOpen: false,
  unreadNotifications: 0,

  startGame: async (mode, playerRole, bankName) => {
    set({ isLoading: true })
    try {
      const data: StartGameResponse = await api.startGame({ mode, player_role: playerRole, bank_name: bankName })
      const s = data.session
      set({
        session: s,
        bank: s.bank || null,
        agency: null,
        queue: safeArray(s.queue),
        employees: [],
        products: [],
        goals: safeArray(s.goals),
        events: safeArray(s.events),
        daySummaries: [],
        weekReport: null,
        transactions: [],
        periodBudgetExhausted: false,
        isLoading: false,
      })
      // Load data not included in session response
      await get().refreshAll()
    } catch (e) {
      set({ isLoading: false })
      get().addNotification('error', `Erro ao iniciar: ${e instanceof Error ? e.message : 'Erro desconhecido'}`)
    }
  },

  loadSession: async (id) => {
    set({ isLoading: true })
    try {
      const [sessionData, bankData, employeeData, productData, goalsData, eventsData, queueData, summariesData] = await Promise.all([
        api.getSession(id),
        api.getBank(id),
        api.getEmployees(id),
        api.getProducts(id),
        api.getGoals(id),
        api.getEvents(id),
        api.getQueue(id),
        api.getDaySummaries(id),
      ])
      let persistedTransactions: Transaction[] = []
      try {
        const txData = await api.getTransactions(id)
        persistedTransactions = safeArray(txData?.transactions)
      } catch {
        // Keep compatibility when transaction table/route is unavailable.
      }
      set({
        session: sessionData,
        bank: sessionData.bank ?? bankData,
        agency: sessionData.agency ?? null,
        employees: getEmployees(employeeData),
        products: getProducts(productData),
        goals: getGoals(goalsData),
        events: getEvents(eventsData),
        queue: getQueue(queueData),
        daySummaries: safeArray(summariesData?.summaries),
        transactions: persistedTransactions,
        periodBudgetExhausted: false,
        isLoading: false,
      })
    } catch (e) {
      set({ isLoading: false })
      get().addNotification('error', `Erro ao carregar sessão: ${e instanceof Error ? e.message : 'Erro'}`)
    }
  },

  refreshProvision: async () => {
    const { session } = get()
    if (!session) return
    try { set({ provision: await api.getProvisionSummary(session.id) }) } catch { /* silent */ }
  },

  refreshTreasury: async () => {
    const { session } = get()
    if (!session) return
    try { set({ treasury: await api.getTreasury(session.id) }) } catch { /* silent */ }
  },

  refreshCompliance: async () => {
    const { session } = get()
    if (!session) return
    try {
      const [basel, pld, reg] = await Promise.all([
        api.getBasel(session.id),
        api.getPLDAlerts(session.id),
        api.getRegulatorySnapshot(session.id),
      ])
      set({ basel, pldAlerts: pld, regulatory: reg })
    } catch { /* silent */ }
  },

  refreshCampaign: async () => {
    const { session } = get()
    if (!session) return
    try { set({ campaign: await api.getCampaign(session.id) }) } catch { /* silent */ }
  },

  refreshEmployeeTargets: async () => {
    const { session } = get()
    if (!session) return
    try { set({ employeeTargets: await api.getEmployeeTargets(session.id) }) } catch { /* silent */ }
  },

  refreshNPCActions: async () => {
    const { session } = get()
    if (!session) return
    try { set({ npcActions: await api.getNPCActions(session.id) }) } catch { /* silent */ }
  },

  submitBriefing: async (priorities) => {
    const { session } = get()
    if (!session) return
    try {
      await api.createBriefing(session.id, priorities)
      set({ briefingOpen: false })
    } catch (e) {
      get().addNotification('error', `Erro no briefing: ${e instanceof Error ? e.message : 'Erro'}`)
    }
  },

  openBriefing: () => set({ briefingOpen: true }),
  closeBriefing: () => set({ briefingOpen: false }),

  refreshQueue: async () => {
    const { session } = get()
    if (!session) return
    try {
      const data = await api.getQueue(session.id)
      set({ queue: getQueue(data) })
    } catch { /* silent */ }
  },

  refreshAll: async () => {
    const { session } = get()
    if (!session) return
    try {
      const [bankData, employeeData, goalsData, eventsData, queueData, sessionData, productData] = await Promise.all([
        api.getBank(session.id),
        api.getEmployees(session.id),
        api.getGoals(session.id),
        api.getEvents(session.id),
        api.getQueue(session.id),
        api.getSession(session.id),
        api.getProducts(session.id),
      ])
      set({
        bank: bankData,
        agency: sessionData.agency ?? get().agency,
        employees: getEmployees(employeeData),
        products: getProducts(productData),
        goals: getGoals(goalsData),
        events: getEvents(eventsData),
        queue: getQueue(queueData),
      })
      get().refreshNPCActions()
    } catch { /* silent */ }
  },

  advancePeriod: async () => {
    const { session } = get()
    if (!session) return
    try {
      const data = await api.advancePeriod(session.id)
      const newSummary = data.summary || null
      set((state) => ({
        session: data.session,
        bank: data.session.bank || state.bank,
        queue: safeArray(data.session.queue),
        goals: safeArray(data.session.goals),
        daySummary: newSummary,
        daySummaries: newSummary ? [...state.daySummaries, newSummary] : state.daySummaries,
        weekReport: data.week_report || state.weekReport,
        periodBudgetExhausted: false,
      }))
      await get().refreshAll()
      await get().refreshPortfolio()
      // Record periodic transactions from summary
      if (newSummary) {
        const day = newSummary.day

        // RECEITAS
        if (newSummary.loan_revenue > 0)
          get().addTransaction('revenue', 'pagamento_emprestimo', `Pagamentos dia ${day}`, newSummary.loan_revenue)
        if (newSummary.late_fee_revenue > 0)
          get().addTransaction('revenue', 'juros_mora', `Juros mora emprestimos dia ${day}`, newSummary.late_fee_revenue)
        if (newSummary.card_fee_revenue > 0)
          get().addTransaction('revenue', 'anuidade_cartao', `Anuidades cartoes dia ${day}`, newSummary.card_fee_revenue)
        if (newSummary.card_late_fee_revenue > 0)
          get().addTransaction('revenue', 'juros_cartao', `Juros mora cartoes dia ${day}`, newSummary.card_late_fee_revenue)
        // card_revenue includes fees; subtract already-registered fees
        const cardBase = (newSummary.card_revenue || 0) - (newSummary.card_fee_revenue || 0) - (newSummary.card_late_fee_revenue || 0)
        if (cardBase > 0)
          get().addTransaction('revenue', 'cartao', `Faturas cartoes dia ${day}`, cardBase)
        if (newSummary.collection_recovered > 0)
          get().addTransaction('revenue', 'cobranca', `Cobranca dia ${day}`, newSummary.collection_recovered)
        if ((newSummary.pension_admin_revenue || 0) > 0)
          get().addTransaction('revenue', 'previdencia', `Taxa de administracao previdencia dia ${day}`, newSummary.pension_admin_revenue || 0)

        // DESPESAS
        if (newSummary.collection_cost > 0)
          get().addTransaction('expense', 'custo_cobranca', `Custo cobranca dia ${day}`, newSummary.collection_cost)
        if (newSummary.defaulted_loan_amount > 0)
          get().addTransaction('expense', 'inadimplencia', `Inadimpl. emprestimos dia ${day}`, newSummary.defaulted_loan_amount)
        if (newSummary.defaulted_card_amount > 0)
          get().addTransaction('expense', 'inadimplencia_cartao', `Inadimpl. cartoes dia ${day}`, newSummary.defaulted_card_amount)
        if (newSummary.salary_expense > 0)
          get().addTransaction('expense', 'salarios', `Folha dia ${day}`, newSummary.salary_expense)
      }
      if (data.event) {
        get().addNotification('info', data.event.title)
      }
      for (const item of data.committee_results || []) {
        const pendingId = `committee-pending-${item.case_id}`
        get().removeNotification(pendingId)
        const approved = item.status === 'approved_final' || item.status === 'approved_immediate'
        const productLabel = item.product_type === 'working_capital'
          ? 'capital de giro'
          : item.product_type === 'mortgage'
            ? 'financiamento'
            : item.product_type === 'credit_card'
              ? 'cartão'
              : 'crédito'
        get().addNotification(
          approved ? 'success' : 'error',
          approved
            ? `Comitê aprovou ${productLabel} para ${item.client_name}`
            : `Comitê reprovou ${productLabel} para ${item.client_name}`,
          { persistent: true, meta: { caseId: item.case_id, committeeStatus: item.status } },
        )
      }
      if (data.week_report) {
        set({ sidePanel: 'reports' })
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
      // Keep UI responsive locally, then sync the authoritative bank state from the backend.
      set((state) => ({
        queue: state.queue.map((c) =>
          c.id === clientId ? { ...c, status: 'served' as const } : c
        ),
        selectedClient: null,
        session: result.session || state.session,
      }))
      // Remove from queue after animation
      setTimeout(() => {
        set((state) => ({ queue: state.queue.filter((c) => c.id !== clientId) }))
      }, 500)
      // Record transaction
      const revenue = Number(result.revenue) || 0
      const actionType = String(action.type || '')
      if (revenue > 0) {
        const productType = String(result.product_type || action.product_type || '')
        const productCategoryMap: Record<string, TransactionCategory> = {
          insurance: 'seguro',
          credit_card: 'cartao',
          cdb: 'cdb',
          premium_savings: 'poupanca',
          pension: 'previdencia',
          personal_loan: 'emprestimo',
          payroll_loan: 'emprestimo',
          mortgage: 'financiamento',
          working_capital: 'capital_giro',
        }
        const categoryMap: Record<string, TransactionCategory> = {
          open_account: 'abertura_conta',
          deposit: 'deposito',
          withdrawal: 'saque',
          complaint: 'reclamacao',
          approve_loan: 'emprestimo',
          approve_mortgage: 'financiamento',
          approve_working_capital: 'capital_giro',
          deny_loan: 'emprestimo',
          sell_product: productCategoryMap[productType] || 'atendimento',
        }
        const client = get().queue.find((c) => c.id === clientId)
        get().addTransaction('revenue', categoryMap[actionType] || 'atendimento', client?.name || 'Cliente', revenue)
      }
      // Record loan disbursement as expense
      if (actionType === 'approve_loan' || actionType === 'approve_mortgage' || actionType === 'approve_working_capital') {
        const loanAmount = Number(action.amount || result.loan_amount || 0)
        if (loanAmount > 0) {
          const client = get().queue.find((c) => c.id === clientId)
          const expenseLabel = actionType === 'approve_mortgage'
            ? 'Financiamento'
            : actionType === 'approve_working_capital'
              ? 'Capital de Giro'
              : 'Emprestimo'
          get().addTransaction('expense', 'desembolso_emprestimo', `${expenseLabel}: ${client?.name || 'Cliente'}`, loanAmount)
        }
      }
      await get().refreshAll()
      if (result.success) {
        await get().refreshPortfolio()
      }
      get().addNotification('success', result.message || 'Cliente atendido!')
      return result
    } catch (e) {
      get().addNotification('error', `Erro: ${e instanceof Error ? e.message : 'Erro'}`)
    }
  },

  selectClient: (client) => set({ selectedClient: client }),

  openRegistration: (client) => set({ registrationClient: client, selectedClient: null }),

  closeRegistration: () => set({ registrationClient: null }),

  openComputerScreen: (client) => set({ computerScreenClient: client, selectedClient: null }),

  closeComputerScreen: () => set({ computerScreenClient: null }),

  refreshProducts: async () => {
    const { session } = get()
    if (!session) return
    try {
      const data = await api.getProducts(session.id)
      set({ products: getProducts(data) })
    } catch { /* silent */ }
  },

  refreshPortfolio: async () => {
    const { session } = get()
    if (!session) return
    try {
      const [data, bankData] = await Promise.all([
        api.getPortfolio(session.id),
        api.getBank(session.id),
      ])
      set((state) => ({ portfolio: data, bank: bankData, portfolioVersion: state.portfolioVersion + 1 }))
    } catch { /* silent */ }
  },

  trainEmployee: async (sessionId, employeeId) => {
    try {
      const emp = get().employees.find((e) => e.id === employeeId)
      await api.trainEmployee(sessionId, employeeId)
      const employees = await api.getEmployees(sessionId)
      set({ employees: getEmployees(employees) })
      get().addTransaction('expense', 'treinamento', emp?.name || 'Funcionario', 350)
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

  hireEmployee: async (role, name, salary) => {
    const { session } = get()
    if (!session) return false
    try {
      const data: Record<string, unknown> = { role }
      if (name) data.name = name
      if (salary) data.salary = salary
      const result = await api.hireEmployee(session.id, data)
      set((state) => ({ employees: [...state.employees, result] }))
      const cost = (result.salary * 0.6)
      get().addTransaction('expense', 'contratacao', `Contratação: ${result.name}`, cost)
      get().addNotification('success', `${result.name} contratado(a)!`)
      return true
    } catch (e) {
      get().addNotification('error', `Erro: ${e instanceof Error ? e.message : 'Erro'}`)
      return false
    }
  },

  buyDesk: async () => {
    const { session } = get()
    if (!session) return false
    try {
      const result = await api.buyDesk(session.id)
      set((state) => ({
        agency: state.agency ? { ...state.agency, max_tellers: result.new_max_tellers } : state.agency,
        bank: state.bank ? { ...state.bank, capital: state.bank.capital - result.cost } : state.bank,
      }))
      get().addNotification('success', result.message)
      get().addTransaction('expense', 'infraestrutura' as TransactionCategory, 'Novo guichê', result.cost)
      return true
    } catch (e) {
      get().addNotification('error', e instanceof Error ? e.message : 'Erro ao comprar guichê')
      return false
    }
  },

  togglePanel: (panel) =>
    set((state) => ({ sidePanel: state.sidePanel === panel ? null : panel })),

  addNotification: (type, message, options) => {
    const id = options?.id || `${Date.now()}-${Math.random().toString(36).slice(2)}`
    const notification = { id, type, message, timestamp: Date.now(), ...options }
    set((state) => ({
      notifications: [...state.notifications.filter((n) => n.id !== id), notification],
      notificationHistory: [...state.notificationHistory, notification].slice(-80),
      unreadNotifications: state.notificationCenterOpen ? 0 : state.unreadNotifications + 1,
    }))
    if (!options?.persistent) {
      setTimeout(() => get().removeNotification(id), 4000)
    }
  },

  removeNotification: (id) =>
    set((state) => ({ notifications: state.notifications.filter((n) => n.id !== id) })),

  toggleNotificationCenter: () =>
    set((state) => ({
      notificationCenterOpen: !state.notificationCenterOpen,
      unreadNotifications: state.notificationCenterOpen ? state.unreadNotifications : 0,
    })),

  closeNotificationCenter: () => set({ notificationCenterOpen: false }),

  clearNotificationHistory: () => set({ notificationHistory: [], unreadNotifications: 0 }),

  updateClientMood: () => {
    set((state) => ({
      queue: state.queue.map((c) => {
        if (c.status !== 'waiting') return c
        // Mood decays based on personality
        const decayRate = c.personality === 'impaciente' ? 2
          : c.personality === 'cauteloso' ? 0.5
          : c.personality === 'desconfiado' ? 1.5
          : c.personality === 'fiel' ? 0.3
          : 1 // receptivo / default
        const newMood = Math.max(0, c.patience - decayRate)
        return { ...c, patience: newMood }
      }),
    }))
  },

  tick: async () => {
    const { session } = get()
    if (!session || session.status !== 'active') return
    try {
      const data = await api.tick(session.id)
      if (data.new_clients?.length) {
        set((state) => {
          const existingIds = new Set(state.queue.map((c) => c.id))
          const fresh = data.new_clients.filter((c: Client) => !existingIds.has(c.id))
          return { queue: [...state.queue, ...fresh] }
        })
      }
      if (data.budget_exhausted) {
        set({ periodBudgetExhausted: true })
      }
    } catch { /* silent */ }
  },

  guicheTick: async () => {
    const { session } = get()
    if (!session || session.status !== 'active') return
    if (session.current_period !== 'morning' && session.current_period !== 'afternoon') return
    try {
      const data = await api.guicheTick(session.id)
      // Merge results: preserve last result for tellers still in cooldown
      set((state) => {
        const newResultMap = new Map(data.results.map((r: GuicheTickResult) => [r.employee_id, r]))
        // Start with previous results
        const merged = state.guicheLastResults.filter((r) => !newResultMap.has(r.employee_id))
        // Add new results
        for (const r of data.results) merged.push(r)
        // Remove results for tellers now idle (cooldown finished)
        const idleIds = new Set(
          data.guiche_states.filter((s: GuicheState) => s.status === 'idle').map((s: GuicheState) => s.employee_id)
        )
        return {
          guicheStates: data.guiche_states,
          guicheLastResults: merged.filter((r) => !idleIds.has(r.employee_id)),
        }
      })
      // Remove served clients from queue and process results
      if (data.results.length > 0) {
        const servedIds = new Set(data.results.map((r) => r.client_id))
        set((state) => ({
          queue: state.queue.map((c) =>
            servedIds.has(c.id) ? { ...c, status: 'served' as const } : c
          ),
        }))
        // Remove after animation
        setTimeout(() => {
          set((state) => ({
            queue: state.queue.filter((c) => !servedIds.has(c.id)),
          }))
        }, 1200)
        // Record transactions and notify
        const currencyFormatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
        for (const r of data.results) {
          if (r.revenue > 0) {
            const guicheCategoryMap: Record<string, TransactionCategory> = {
              deposit: 'deposito',
              complaint: 'reclamacao',
              withdrawal: 'saque',
              buy_insurance: 'seguro',
              buy_pension: 'previdencia',
            }
            get().addTransaction('revenue', guicheCategoryMap[r.action_type] || 'atendimento', `${r.employee_name} → ${r.client_name}`, r.revenue)
          }
          const guicheActionLabelMap: Record<string, string> = {
            deposit: 'depósito',
            complaint: 'reclamação',
            withdrawal: 'saque',
            buy_insurance: 'seguro',
            buy_pension: 'previdência privada',
          }
          const actionLabel = guicheActionLabelMap[r.action_type] || 'atendimento'
          const outcome = r.success ? 'fechou' : 'não concluiu'
          const revenueSummary = r.revenue > 0 ? ` | receita +${currencyFormatter.format(r.revenue)}` : ''
          get().addNotification('info', `Guichê: ${r.employee_name} ${outcome} ${actionLabel} com ${r.client_name}${revenueSummary}`)
        }
        // Refresh bank capital
        await get().refreshAll()
      }
    } catch { /* silent */ }
  },

  addTransaction: (type, category, description, amount) => {
    const { session } = get()
    const localId = `${Date.now()}-${Math.random().toString(36).slice(2)}`
    const transaction: Transaction = {
      id: localId,
      timestamp: Date.now(),
      type,
      category,
      description,
      amount: Math.abs(amount),
      day: session?.current_day ?? 1,
      period: session?.current_period ?? 'morning',
    }
    set((state) => ({
      transactions: [...state.transactions, transaction],
    }))
    if (!session) return
    void api.createTransaction(session.id, {
      type: transaction.type,
      category: transaction.category,
      description: transaction.description,
      amount: transaction.amount,
      day: transaction.day,
      period: transaction.period,
    }).then((persisted) => {
      set((state) => ({
        transactions: state.transactions.map((item) => (
          item.id === localId ? persisted : item
        )),
      }))
    }).catch(() => {
      // Silent fallback keeps local transaction history available.
    })
  },

  setTimeSpeed: (speed) => set({ timeSpeed: speed }),

  openBankingTerminal: (client, source) => {
    set({ bankingTerminalOpen: true, bankingTerminalClient: client ?? null, bankingTerminalSource: source ?? null, selectedClient: null })
  },

  closeBankingTerminal: () => {
    const state = get()
    set({ bankingTerminalOpen: false, bankingTerminalClient: null, bankingTerminalSource: null })
    if (state.session) {
      state.refreshQueue()
      state.refreshPortfolio()
    }
  },

  loadPortfolioClients: async () => {
    const session = get().session
    if (!session) return
    try {
      const res = await api.getPortfolioClients(session.id)
      set({ portfolioClients: res.clients })
    } catch (e) {
      console.error('Failed to load portfolio clients:', e)
    }
  },
}))
