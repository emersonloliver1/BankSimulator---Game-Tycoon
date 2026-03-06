const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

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
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: getAuthHeaders(),
    ...options,
  })
  if (!res.ok) {
    const error = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(error.detail || `HTTP ${res.status}`)
  }
  return res.json()
}

// Game session
export const api = {
  health: () => request<{ status: string }>('/health'),

  startGame: (data: { mode: string; player_role: string; bank_name: string }) =>
    request<any>('/api/game/new', { method: 'POST', body: JSON.stringify(data) }),

  getSession: (id: number) =>
    request<any>(`/api/game/${id}`),

  advancePeriod: (id: number) =>
    request<any>(`/api/game/${id}/advance`, { method: 'POST' }),

  getSummary: (id: number) =>
    request<any>(`/api/game/${id}/summary`),

  // Clients
  getQueue: (id: number) =>
    request<any[]>(`/api/game/${id}/queue`),

  serveClient: (sessionId: number, clientId: number, action: Record<string, unknown>) =>
    request<any>(`/api/game/${sessionId}/serve/${clientId}`, {
      method: 'POST',
      body: JSON.stringify(action),
    }),

  getClient: (sessionId: number, clientId: number) =>
    request<any>(`/api/game/${sessionId}/client/${clientId}`),

  // Loans
  evaluateLoan: (sessionId: number, data: Record<string, unknown>) =>
    request<any>(`/api/game/${sessionId}/loan/evaluate`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  approveLoan: (sessionId: number, data: Record<string, unknown>) =>
    request<any>(`/api/game/${sessionId}/loan/approve`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  denyLoan: (sessionId: number, clientId: number) =>
    request<any>(`/api/game/${sessionId}/loan/deny`, {
      method: 'POST',
      body: JSON.stringify({ client_id: clientId }),
    }),

  getLoans: (sessionId: number) =>
    request<any[]>(`/api/game/${sessionId}/loans`),

  // Bank
  getBank: (sessionId: number) =>
    request<any>(`/api/game/${sessionId}/bank`),

  getFinancials: (sessionId: number) =>
    request<any>(`/api/game/${sessionId}/financials`),

  getEmployees: (sessionId: number) =>
    request<any[]>(`/api/game/${sessionId}/employees`),

  hireEmployee: (sessionId: number, data: Record<string, unknown>) =>
    request<any>(`/api/game/${sessionId}/employee/hire`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  fireEmployee: (sessionId: number, employeeId: number) =>
    request<any>(`/api/game/${sessionId}/employee/${employeeId}/fire`, { method: 'POST' }),

  trainEmployee: (sessionId: number, employeeId: number) =>
    request<any>(`/api/game/${sessionId}/employee/${employeeId}/train`, { method: 'POST' }),

  getProducts: (sessionId: number) =>
    request<any[]>(`/api/game/${sessionId}/products`),

  getGoals: (sessionId: number) =>
    request<any[]>(`/api/game/${sessionId}/goals`),

  getEvents: (sessionId: number) =>
    request<any[]>(`/api/game/${sessionId}/events`),
}
