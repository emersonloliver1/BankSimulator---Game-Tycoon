import type {
  AdvancePeriodResponse,
  Bank,
  BankPolicy,
  ChatInteractResponse,
  ChatResolveResponse,
  ChatStartResponse,
  Client,
  ClientReactionResponse,
  CollectionActionResponse,
  CompleteRegistrationResponse,
  CreditCommitteeCase,
  CreditCommitteeSubmitResponse,
  CreditCardSummary,
  DaySummary,
  Employee,
  EmployeesResponse,
  EventsResponse,
  GoalsResponse,
  IncomeVerificationResponse,
  Loan,
  LoanDetailRead,
  LoanEvaluation,
  LoanProposalResponse,
  Portfolio,
  PortfolioClient,
  PortfolioLoansSummary,
  Product,
  ProductRecommendation,
  ProductsResponse,
  QueueResponse,
  RenegotiationPreview,
  RenegotiationSubmitResult,
  CreditDefenseResponse,
  QuickLoanContractResponse,
  RegistrationDecision,
  RegistrationOverrideResponse,
  SerasimConsultResponse,
  ServeClientResponse,
  SessionState,
  SessionsResponse,
  StartGameResponse,
  Transaction,
  TransactionCategory,
  GuicheTickResponse,
  PortfolioProvisionResponse,
  CollateralInfo,
  TreasurySummary,
  BondPortfolio,
  GovernmentBond,
  BondSaleResponse,
  CashFlowProjection,
  TreasuryPosition,
  BaselIndicators,
  SuspiciousActivityListResponse,
  ActivityDecisionResponse,
  AuditHistoryResponse,
  DailyBalanceSheet,
  DailyRegulatorySnapshot,
  DailyBriefing,
  EmployeeTargetsResponse,
  Campaign,
  NPCActionsResponse,
  BuyBondRequest,
  CampaignCreateRequest,
  CollateralValidation,
  BriefingPriority,
  TrainingType,
} from './types'

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

type JsonRecord = Record<string, unknown>
type TransactionApiModel = {
  id: number
  type: 'revenue' | 'expense'
  category: TransactionCategory
  description: string
  amount: number
  day: number
  period: 'morning' | 'afternoon'
  event_time: string
}

function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('banksim_token')
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }
  }
  return headers
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const maxRetries = 2
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(`${BASE_URL}${path}`, {
        headers: getAuthHeaders(),
        ...options,
      })
      if (!res.ok) {
        const error = await res.json().catch(() => ({ detail: res.statusText }))
        throw new Error(error.detail || `HTTP ${res.status}`)
      }
      return res.json()
    } catch (err) {
      const isNetworkError = err instanceof TypeError
      if (isNetworkError && attempt < maxRetries) {
        await new Promise(r => setTimeout(r, 1000 * (attempt + 1)))
        continue
      }
      throw err
    }
  }
  throw new Error('Request failed after retries')
}

function mapTransaction(model: TransactionApiModel): Transaction {
  return {
    id: String(model.id),
    timestamp: new Date(model.event_time).getTime(),
    type: model.type,
    category: model.category,
    description: model.description,
    amount: model.amount,
    day: model.day,
    period: model.period,
  }
}

// Game session
export const api = {
  health: () => request<{ status: string }>('/health'),

  startGame: (data: { mode: string; player_role: string; bank_name: string }) =>
    request<StartGameResponse>('/api/game/new', { method: 'POST', body: JSON.stringify(data) }),

  getSession: (id: number) =>
    request<SessionState>(`/api/game/${id}`),

  advancePeriod: (id: number) =>
    request<AdvancePeriodResponse>(`/api/game/${id}/advance`, { method: 'POST' }),

  getSummary: (id: number) =>
    request<DaySummary>(`/api/game/${id}/summary`),

  // Clients
  getQueue: (id: number) =>
    request<QueueResponse>(`/api/game/${id}/queue`),

  serveClient: (sessionId: number, clientId: number, action: Record<string, unknown>) =>
    request<ServeClientResponse>(`/api/game/${sessionId}/serve/${clientId}`, {
      method: 'POST',
      body: JSON.stringify(action),
    }),

  getClient: (sessionId: number, clientId: number) =>
    request<Client>(`/api/game/${sessionId}/client/${clientId}`),

  // Loans
  evaluateLoan: (sessionId: number, data: Record<string, unknown>) =>
    request<LoanEvaluation>(`/api/game/${sessionId}/loan/evaluate`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  approveLoan: (sessionId: number, data: Record<string, unknown>) =>
    request<{ loan: Loan; evaluation: LoanEvaluation }>(`/api/game/${sessionId}/loan/approve`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  denyLoan: (sessionId: number, clientId: number) =>
    request<JsonRecord>(`/api/game/${sessionId}/loan/deny`, {
      method: 'POST',
      body: JSON.stringify({ client_id: clientId }),
    }),

  getLoans: (sessionId: number) =>
    request<Loan[]>(`/api/game/${sessionId}/loans`),

  // Bank
  getBank: (sessionId: number) =>
    request<Bank>(`/api/game/${sessionId}/bank`),

  getFinancials: (sessionId: number) =>
    request<JsonRecord>(`/api/game/${sessionId}/financials`),

  getEmployees: (sessionId: number) =>
    request<EmployeesResponse>(`/api/game/${sessionId}/employees`),

  hireEmployee: (sessionId: number, data: Record<string, unknown>) =>
    request<Employee>(`/api/game/${sessionId}/employee/hire`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  fireEmployee: (sessionId: number, employeeId: number) =>
    request<JsonRecord>(`/api/game/${sessionId}/employee/${employeeId}/fire`, { method: 'POST' }),

  trainEmployee: (sessionId: number, employeeId: number) =>
    request<JsonRecord>(`/api/game/${sessionId}/employee/${employeeId}/train`, { method: 'POST' }),

  getProducts: (sessionId: number) =>
    request<ProductsResponse>(`/api/game/${sessionId}/products`),

  getGoals: (sessionId: number) =>
    request<GoalsResponse>(`/api/game/${sessionId}/goals`),

  getEvents: (sessionId: number) =>
    request<EventsResponse>(`/api/game/${sessionId}/events`),

  getMySessions: () =>
    request<SessionsResponse>('/api/game/my-sessions'),

  saveTimer: (sessionId: number, timeRemaining: number) =>
    request<{ ok: boolean }>(`/api/game/${sessionId}/save-timer`, {
      method: 'POST',
      body: JSON.stringify({ time_remaining: timeRemaining }),
    }),

  tick: (sessionId: number) =>
    request<{ new_clients: Client[]; budget_exhausted: boolean }>(`/api/game/${sessionId}/tick`, { method: 'POST' }),

  guicheTick: (sessionId: number) =>
    request<GuicheTickResponse>(`/api/game/${sessionId}/guiche/tick`, { method: 'POST' }),

  // Registration
  verifyIncome: (sessionId: number, clientId: number) =>
    request<IncomeVerificationResponse>(`/api/game/${sessionId}/client/${clientId}/verify-income`, { method: 'POST' }),

  consultSerasim: (sessionId: number, clientId: number) =>
    request<SerasimConsultResponse>(`/api/game/${sessionId}/client/${clientId}/consult-serasim`, { method: 'POST' }),

  evaluateRegistration: (sessionId: number, clientId: number) =>
    request<RegistrationDecision>(`/api/game/${sessionId}/client/${clientId}/evaluate-registration`, { method: 'POST' }),

  completeRegistration: (sessionId: number, clientId: number, approved: boolean, crossSellIds?: number[]) =>
    request<CompleteRegistrationResponse>(`/api/game/${sessionId}/client/${clientId}/complete-registration?approved=${approved}`, {
      method: 'POST',
      ...(crossSellIds && crossSellIds.length > 0 ? { body: JSON.stringify({ cross_sell_ids: crossSellIds }) } : {}),
    }),

  overrideRegistration: (sessionId: number, clientId: number, approve: boolean, reason?: string) =>
    request<RegistrationOverrideResponse>(`/api/game/${sessionId}/client/${clientId}/override`, {
      method: 'POST',
      body: JSON.stringify({ approve, reason }),
    }),

  requestCreditDefense: (sessionId: number, clientId: number) =>
    request<CreditDefenseResponse>(`/api/game/${sessionId}/client/${clientId}/credit-defense`, { method: 'POST' }),

  submitCreditCommittee: (sessionId: number, clientId: number, data: Record<string, unknown>) =>
    request<CreditCommitteeSubmitResponse>(`/api/game/${sessionId}/client/${clientId}/credit-committee/submit`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getPendingCreditCommitteeCases: (sessionId: number) =>
    request<CreditCommitteeCase[]>(`/api/game/${sessionId}/credit-committee/pending`),

  quickLoanContract: (sessionId: number, clientId: number, productId: number) =>
    request<QuickLoanContractResponse>(`/api/game/${sessionId}/client/${clientId}/quick-loan-contract`, {
      method: 'POST',
      body: JSON.stringify({ product_id: productId }),
    }),

  // Products CRUD
  createProduct: (sessionId: number, data: Record<string, unknown>) =>
    request<Product>(`/api/game/${sessionId}/product`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateProduct: (sessionId: number, productId: number, data: Record<string, unknown>) =>
    request<Product>(`/api/game/${sessionId}/product/${productId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deleteProduct: (sessionId: number, productId: number) =>
    request<JsonRecord>(`/api/game/${sessionId}/product/${productId}`, { method: 'DELETE' }),

  recommendProduct: (sessionId: number) =>
    request<ProductRecommendation>(`/api/game/${sessionId}/product/recommend`, { method: 'POST' }),

  // Policy
  getPolicy: (sessionId: number) =>
    request<BankPolicy>(`/api/game/${sessionId}/policy`),

  updatePolicy: (sessionId: number, data: Record<string, unknown>) =>
    request<BankPolicy>(`/api/game/${sessionId}/policy`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  // Portfolio
  getPortfolio: (sessionId: number) =>
    request<Portfolio>(`/api/game/${sessionId}/portfolio`),

  // Loan Portfolio
  getLoanPortfolio: (sessionId: number) =>
    request<PortfolioLoansSummary>(`/api/game/${sessionId}/loan-portfolio`),

  getLoanPortfolioLoans: (sessionId: number) =>
    request<{ loans: LoanDetailRead[] }>(`/api/game/${sessionId}/loan-portfolio/loans`),

  getLoanPortfolioOverdue: (sessionId: number) =>
    request<{ loans: LoanDetailRead[] }>(`/api/game/${sessionId}/loan-portfolio/overdue`),

  getLoanPortfolioCards: (sessionId: number) =>
    request<{ cards: CreditCardSummary[] }>(`/api/game/${sessionId}/loan-portfolio/cards`),

  getPortfolioAccounts: (sessionId: number) =>
    request<{ accounts: import('./types').AccountSummary[] }>(`/api/game/${sessionId}/loan-portfolio/accounts`),

  getProfitHistory: (sessionId: number, days: number = 30) =>
    request<{ snapshots: import('./types').ProfitSnapshot[] }>(`/api/game/${sessionId}/loan-portfolio/profit-history?days=${days}`),

  getDaySummaries: (sessionId: number) =>
    request<{ summaries: import('./types').DaySummary[] }>(`/api/game/${sessionId}/day-summaries`),

  getTransactions: async (sessionId: number): Promise<{ transactions: Transaction[] }> => {
    const data = await request<{ transactions: TransactionApiModel[] }>(`/api/game/${sessionId}/transactions`)
    return { transactions: data.transactions.map(mapTransaction) }
  },

  createTransaction: async (
    sessionId: number,
    payload: {
      type: 'revenue' | 'expense'
      category: TransactionCategory
      description: string
      amount: number
      day: number
      period: 'morning' | 'afternoon'
    },
  ): Promise<Transaction> => {
    const data = await request<TransactionApiModel>(`/api/game/${sessionId}/transactions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return mapTransaction(data)
  },

  collectLoan: (sessionId: number, loanId: number, action: string) =>
    request<CollectionActionResponse>(`/api/game/${sessionId}/loan/${loanId}/collect`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),

  collectCard: (sessionId: number, cardId: number, action: string) =>
    request<CollectionActionResponse>(`/api/game/${sessionId}/card/${cardId}/collect`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),

  getLoanRenegotiationPreview: (sessionId: number, loanId: number) =>
    request<RenegotiationPreview>(`/api/game/${sessionId}/loan/${loanId}/renegotiation/preview`),

  submitLoanRenegotiation: (sessionId: number, loanId: number, data: Record<string, unknown>) =>
    request<RenegotiationSubmitResult>(`/api/game/${sessionId}/loan/${loanId}/renegotiation/submit`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getCardRenegotiationPreview: (sessionId: number, cardId: number) =>
    request<RenegotiationPreview>(`/api/game/${sessionId}/card/${cardId}/renegotiation/preview`),

  submitCardRenegotiation: (sessionId: number, cardId: number, data: Record<string, unknown>) =>
    request<RenegotiationSubmitResult>(`/api/game/${sessionId}/card/${cardId}/renegotiation/submit`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Loan Proposals
  getLoanProposal: (sessionId: number, clientId: number, productId?: number) =>
    request<LoanProposalResponse>(
      `/api/game/${sessionId}/loan-proposal/${clientId}${productId ? `?product_id=${productId}` : ''}`,
      { method: 'POST' },
    ),

  submitLoanProposal: (sessionId: number, clientId: number, proposal: {
    amount: number; term_months: number; interest_rate: number; mode: string;
    package_type?: string; product_id?: number; preapproved?: boolean
  }) =>
    request<ClientReactionResponse>(`/api/game/${sessionId}/loan-proposal/${clientId}/submit`, {
      method: 'POST',
      body: JSON.stringify(proposal),
    }),

  acceptCounterProposal: (sessionId: number, clientId: number, proposal: {
    amount: number; term_months: number; interest_rate: number; mode: string;
    product_id?: number
  }) =>
    request<ClientReactionResponse>(`/api/game/${sessionId}/loan-proposal/${clientId}/accept-counter`, {
      method: 'POST',
      body: JSON.stringify(proposal),
    }),

  // Collection Department
  toggleCollectionDept: (sessionId: number, enabled: boolean, companyName?: string, monthlyCost?: number, efficiency?: number) =>
    request<{ active: boolean; monthly_cost: number; company_name: string | null; efficiency: number }>(
      `/api/game/${sessionId}/collection-dept/toggle?enabled=${enabled}${companyName ? `&company_name=${encodeURIComponent(companyName)}` : ''}${monthlyCost ? `&monthly_cost=${monthlyCost}` : ''}${efficiency ? `&efficiency=${efficiency}` : ''}`,
      { method: 'POST' },
    ),

  getCollectionDeptStatus: (sessionId: number) =>
    request<{ active: boolean; monthly_cost: number; company_name: string | null; efficiency: number }>(`/api/game/${sessionId}/collection-dept/status`),

  // Credit Card issuance
  issueCreditCard: (sessionId: number, clientId: number, data: { product_id: number; credit_limit: number; used_amount?: number }) =>
    request<import('./types').IssueCreditCardResponse>(`/api/game/${sessionId}/credit-card/${clientId}/issue`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Product Recommendations
  getProductRecommendations: (sessionId: number, clientId: number) =>
    request<import('./types').RecommendationsResponse>(`/api/game/${sessionId}/client/${clientId}/recommendations`),

  // Chat endpoints
  startChat: async (sessionId: number, clientId: number, productId: number): Promise<ChatStartResponse> => {
    const res = await fetch(`${BASE_URL}/api/game/${sessionId}/chat/${clientId}/start`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ product_id: productId }),
    })
    if (!res.ok) throw new Error((await res.json()).detail || res.statusText)
    return res.json()
  },

  chatInteract: async (sessionId: number, clientId: number, data: {
    choice_id: string
    choice_quality: string
    turn: number
    total_turns: number
    good_turns: number
    bad_turns: number
    product_id: number
  }): Promise<ChatInteractResponse> => {
    const res = await fetch(`${BASE_URL}/api/game/${sessionId}/chat/${clientId}/interact`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    })
    if (!res.ok) throw new Error((await res.json()).detail || res.statusText)
    return res.json()
  },

  chatResolve: async (sessionId: number, clientId: number, data: {
    product_id: number
    good_turns: number
    bad_turns: number
    demand_match: boolean
  }): Promise<ChatResolveResponse> => {
    const res = await fetch(`${BASE_URL}/api/game/${sessionId}/chat/${clientId}/resolve`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    })
    if (!res.ok) throw new Error((await res.json()).detail || res.statusText)
    return res.json()
  },

  getCardLimitRecommendation: (sessionId: number, cardId: number) =>
    request<Record<string, unknown>>(`/api/game/${sessionId}/card/${cardId}/recommend-increase`),

  getInsurancePolicies: (sessionId: number) =>
    request<Record<string, unknown>[]>(`/api/game/${sessionId}/portfolio/insurance`),

  getCDBInvestments: (sessionId: number) =>
    request<Record<string, unknown>[]>(`/api/game/${sessionId}/portfolio/cdb`),

  getSelicInfo: (sessionId: number) =>
    request<Record<string, unknown>>(`/api/game/${sessionId}/cdb/selic-info`),

  getPortfolioClients: async (sessionId: number): Promise<{ clients: PortfolioClient[] }> => {
    const res = await fetch(`${BASE_URL}/api/game/${sessionId}/portfolio/clients`, {
      headers: getAuthHeaders(),
    })
    if (!res.ok) throw new Error((await res.json()).detail || res.statusText)
    return res.json()
  },

  getPortfolioOpportunities: (sessionId: number) =>
    request<import('./portfolio-opportunities').PortfolioOpportunitiesResponse>(`/api/game/${sessionId}/portfolio/opportunities`),

  // Interbank
  getInterbankSummary: (sessionId: number) =>
    request<import('./types').InterbankSummary>(`/api/game/${sessionId}/interbank`),

  borrowInterbank: (sessionId: number, amount: number, termDays: number) =>
    request<import('./types').InterbankBorrowResponse>(`/api/game/${sessionId}/interbank/borrow?amount=${amount}&term_days=${termDays}`, {
      method: 'POST',
    }),

  // Market / Competitors
  getMarketRanking: (sessionId: number) =>
    request<import('./types').MarketRanking>(`/api/game/${sessionId}/market/ranking`),

  getMarketEvents: (sessionId: number) =>
    request<{ events: import('./types').MarketEvent[] }>(`/api/game/${sessionId}/market/events`),

  // Shareholders
  getShareholders: (sessionId: number) =>
    request<import('./types').OwnershipStructure>(`/api/game/${sessionId}/shareholders`),

  sellShares: (sessionId: number, pct: number, investorType: string) =>
    request<Record<string, unknown>>(`/api/game/${sessionId}/shareholders/sell`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pct, investor_type: investorType }),
    }),

  buyBackShares: (sessionId: number, shareholderId: number, pct: number) =>
    request<Record<string, unknown>>(`/api/game/${sessionId}/shareholders/buyback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shareholder_id: shareholderId, pct }),
    }),

  executeIPO: (sessionId: number, sharesPct: number) =>
    request<Record<string, unknown>>(`/api/game/${sessionId}/shareholders/ipo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shares_pct: sharesPct }),
    }),

  getValuation: (sessionId: number) =>
    request<import('./types').ValuationData>(`/api/game/${sessionId}/shareholders/valuation`),

  getDividendHistory: (sessionId: number) =>
    request<{ dividends: import('./types').DividendInfo[] }>(`/api/game/${sessionId}/shareholders/dividends`),

  // Prestige
  getPrestigeProfile: () =>
    request<import('./types').PrestigeProfile>(`/api/prestige/profile`),

  getPrestigePerks: () =>
    request<import('./types').PrestigePerk[]>(`/api/prestige/perks`),

  calculatePrestige: (sessionId: number) =>
    request<import('./types').PrestigeCalculation>(`/api/prestige/calculate/${sessionId}`, { method: 'POST' }),

  executePrestige: (sessionId: number, chosenPerkId: string) =>
    request<Record<string, unknown>>(`/api/prestige/execute/${sessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chosen_perk_id: chosenPerkId }),
    }),

  // Advanced Products
  evaluateMortgage: (sessionId: number, data: Record<string, unknown>) =>
    request<import('./types').MortgageEvaluation>(`/api/game/${sessionId}/mortgage/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),

  approveMortgage: (sessionId: number, data: Record<string, unknown>) =>
    request<Record<string, unknown>>(`/api/game/${sessionId}/mortgage/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),

  evaluateWorkingCapital: (sessionId: number, data: Record<string, unknown>) =>
    request<import('./types').WorkingCapitalEvaluation>(`/api/game/${sessionId}/working-capital/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),

  approveWorkingCapital: (sessionId: number, data: Record<string, unknown>) =>
    request<Record<string, unknown>>(`/api/game/${sessionId}/working-capital/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),

  createPension: (sessionId: number, data: Record<string, unknown>) =>
    request<Record<string, unknown>>(`/api/game/${sessionId}/pension/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),

  getPensions: (sessionId: number) =>
    request<{ pensions: import('./types').PensionFundInfo[] }>(`/api/game/${sessionId}/portfolio/pensions`),

  // ========== Phase 1: Provisioning & Collateral ==========

  getProvisionSummary: (sessionId: number) =>
    request<PortfolioProvisionResponse>(`/api/game/${sessionId}/provision`),

  validateCollateral: (sessionId: number, data: CollateralValidation) =>
    request<CollateralInfo>(`/api/game/${sessionId}/collateral/validate`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    }),

  // ========== Phase 2: Treasury ==========

  getTreasury: (sessionId: number) =>
    request<TreasurySummary>(`/api/game/${sessionId}/treasury`),

  getBonds: (sessionId: number) =>
    request<BondPortfolio>(`/api/game/${sessionId}/treasury/bonds`),

  buyBond: (sessionId: number, data: BuyBondRequest) =>
    request<GovernmentBond>(`/api/game/${sessionId}/treasury/bonds/buy`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    }),

  sellBond: (sessionId: number, bondId: number) =>
    request<BondSaleResponse>(`/api/game/${sessionId}/treasury/bonds/${bondId}/sell`, {
      method: 'POST',
      headers: getAuthHeaders(),
    }),

  getCashFlow: (sessionId: number) =>
    request<CashFlowProjection>(`/api/game/${sessionId}/treasury/cashflow`),

  getCompulsory: (sessionId: number) =>
    request<TreasuryPosition>(`/api/game/${sessionId}/treasury/compulsory`),

  // ========== Phase 3: Compliance ==========

  getBasel: (sessionId: number) =>
    request<BaselIndicators>(`/api/game/${sessionId}/compliance/basel`),

  getPLDAlerts: (sessionId: number) =>
    request<SuspiciousActivityListResponse>(`/api/game/${sessionId}/compliance/pld`),

  reportPLD: (sessionId: number, alertId: number) =>
    request<ActivityDecisionResponse>(`/api/game/${sessionId}/compliance/pld/${alertId}/report`, {
      method: 'POST',
      headers: getAuthHeaders(),
    }),

  archivePLD: (sessionId: number, alertId: number) =>
    request<ActivityDecisionResponse>(`/api/game/${sessionId}/compliance/pld/${alertId}/archive`, {
      method: 'POST',
      headers: getAuthHeaders(),
    }),

  getAudits: (sessionId: number) =>
    request<AuditHistoryResponse>(`/api/game/${sessionId}/compliance/audits`),

  getBalanceSheet: (sessionId: number) =>
    request<DailyBalanceSheet>(`/api/game/${sessionId}/compliance/balance-sheet`),

  getRegulatorySnapshot: (sessionId: number) =>
    request<DailyRegulatorySnapshot>(`/api/game/${sessionId}/compliance/regulatory`),

  // ========== Phase 4: Branch Management ==========

  createBriefing: (sessionId: number, priorities: BriefingPriority[]) =>
    request<DailyBriefing>(`/api/game/${sessionId}/briefing`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ priorities }),
    }),

  getBriefing: (sessionId: number, day: number) =>
    request<DailyBriefing>(`/api/game/${sessionId}/briefing/${day}`),

  getEmployeeTargets: (sessionId: number) =>
    request<EmployeeTargetsResponse>(`/api/game/${sessionId}/employee-targets`),

  createCampaign: (sessionId: number, data: CampaignCreateRequest) =>
    request<Campaign>(`/api/game/${sessionId}/campaign`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    }),

  getCampaign: (sessionId: number) =>
    request<Campaign | null>(`/api/game/${sessionId}/campaign`),

  cancelCampaign: (sessionId: number, campaignId: number) =>
    request<Campaign>(`/api/game/${sessionId}/campaign/${campaignId}/cancel`, {
      method: 'POST',
      headers: getAuthHeaders(),
    }),

  getNPCActions: (sessionId: number) =>
    request<NPCActionsResponse>(`/api/game/${sessionId}/npc-actions`),

  buyDesk: (sessionId: number) =>
    request<{ success: boolean; new_max_tellers: number; cost: number; next_cost: number; message: string }>(
      `/api/game/${sessionId}/agency/buy-desk`, { method: 'POST' },
    ),

  trainEmployeeSpecialized: (sessionId: number, employeeId: number, trainingType: TrainingType) =>
    request<{ employee_id: number; training_type: string; new_skill: number; specialization: string | null; cost: number }>(
      `/api/game/${sessionId}/employee/${employeeId}/train`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ training_type: trainingType }),
      },
    ),
}
