import {
  UserPlus, HandCoins, CreditCard, DollarSign, HandCoins as HandCoins2,
  Shield, TrendingUp, Package,
  Smile, ShieldAlert, Zap, Eye, Heart,
} from "lucide-react"
import type { Client, Product } from "@/lib/types"
import { formatDocument, getClientFinancialValue } from "@/lib/utils"

export function formatCPF(cpf: string): string {
  return formatDocument(cpf)
}

export function formatMoney(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

export function getScoreColor(score: number, max: number): string {
  const pct = score / max
  if (pct >= 0.7) return "#10b981"
  if (pct >= 0.4) return "#f59e0b"
  return "#ef4444"
}

export function getGradeLetter(score: number): string {
  if (score >= 800) return "A"
  if (score >= 600) return "B"
  if (score >= 400) return "C"
  if (score >= 200) return "D"
  return "E"
}

export function getInitials(name: string): string {
  return name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()
}

export function getAvatarGradient(name: string): [string, string] {
  const pairs: [string, string][] = [
    ["#10b981", "#059669"],
    ["#0ea5e9", "#0284c7"],
    ["#8b5cf6", "#7c3aed"],
    ["#f59e0b", "#d97706"],
    ["#ec4899", "#db2777"],
    ["#06b6d4", "#0891b2"],
    ["#f97316", "#ea580c"],
  ]
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return pairs[Math.abs(hash) % pairs.length]
}

export function getRiskConfig(risk: string) {
  if (risk === "low") return { label: "Baixo", color: "#10b981" }
  if (risk === "medium") return { label: "Medio", color: "#f59e0b" }
  return { label: "Alto", color: "#ef4444" }
}

export function getPersonalityConfig(personality: string) {
  const configs: Record<string, { label: string; color: string; icon: typeof Smile; tip: string }> = {
    receptivo: { label: "Receptivo", color: "#10b981", icon: Smile, tip: "Aberto a ofertas e cross-sell" },
    cauteloso: { label: "Cauteloso", color: "#f59e0b", icon: Eye, tip: "Precisa de mais informacoes antes de decidir" },
    impaciente: { label: "Impaciente", color: "#ef4444", icon: Zap, tip: "Quer agilidade, baixa tolerancia a espera" },
    desconfiado: { label: "Desconfiado", color: "#f97316", icon: ShieldAlert, tip: "Questiona taxas e condicoes" },
    fiel: { label: "Fiel", color: "#8b5cf6", icon: Heart, tip: "Valoriza relacionamento, propenso a ficar" },
  }
  return configs[personality] || { label: personality, color: "#6b7280", icon: Smile, tip: "" }
}

export const demandIcons: Record<string, typeof UserPlus> = {
  open_account: UserPlus,
  loan_request: HandCoins,
  buy_card: CreditCard,
}

export const demandColors: Record<string, string> = {
  open_account: "#10b981",
  loan_request: "#f59e0b",
  buy_card: "#f43f5e",
}

export function getDemandSummary(client: Client): string {
  const d = client.demand_details || {}
  switch (client.demand_type) {
    case "open_account": {
      const type = (d.account_type as string) === "savings" ? "Poupanca" : "Corrente"
      const dep = d.initial_deposit ? ` | Dep. ${formatMoney(Number(d.initial_deposit))}` : ""
      return `Conta ${type}${dep}`
    }
    case "loan_request": {
      const amt = Number(d.amount) || 10000
      const term = Number(d.term_months) || 12
      return `${formatMoney(amt)} | ${term} meses`
    }
    case "buy_card":
      return "Cartao de Credito"
    default:
      return "—"
  }
}

export const FAKE_STREETS = [
  "Rua das Flores", "Av. Paulista", "Rua XV de Novembro", "Av. Brasil",
  "Rua Sao Paulo", "Rua Tiradentes", "Av. Rio Branco", "Rua Santos Dumont",
  "Rua Marechal Deodoro", "Av. Getulio Vargas", "Rua Rui Barbosa", "Rua Dom Pedro II",
  "Av. Independencia", "Rua Sete de Setembro", "Rua Bahia", "Av. Amazonas",
]
export const FAKE_NEIGHBORHOODS = [
  "Centro", "Jardim America", "Vila Nova", "Boa Vista", "Santa Monica",
  "Liberdade", "Consolacao", "Pinheiros", "Moema", "Brooklin",
]
export const FAKE_CITIES = [
  "Sao Paulo - SP", "Rio de Janeiro - RJ", "Belo Horizonte - MG",
  "Curitiba - PR", "Porto Alegre - RS", "Salvador - BA",
  "Brasilia - DF", "Fortaleza - CE", "Recife - PE", "Campinas - SP",
]

export function generateFakeAddress(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  const abs = Math.abs(hash)
  const street = FAKE_STREETS[abs % FAKE_STREETS.length]
  const num = (abs % 2000) + 10
  const neighborhood = FAKE_NEIGHBORHOODS[abs % FAKE_NEIGHBORHOODS.length]
  const city = FAKE_CITIES[abs % FAKE_CITIES.length]
  return `${street}, ${num} - ${neighborhood}, ${city}`
}

export const productTypeIcons: Record<string, typeof Package> = {
  credit_card: CreditCard,
  personal_loan: HandCoins,
  payroll_loan: HandCoins,
  insurance: Shield,
  checking_account: DollarSign,
  savings_account: DollarSign,
  cdb: TrendingUp,
  premium_savings: TrendingUp,
}

export const productTypeColors: Record<string, string> = {
  credit_card: "#f43f5e",
  personal_loan: "#f59e0b",
  payroll_loan: "#f59e0b",
  insurance: "#06b6d4",
  checking_account: "#10b981",
  savings_account: "#10b981",
  cdb: "#8b5cf6",
  premium_savings: "#8b5cf6",
}

export function estimateCreditLimit(client: Client, product: Product): number {
  const baseIncome = getClientFinancialValue(client) || 2000
  const scoreMultiplier = Math.max(0.5, (client.serasim_score || client.credit_score || 500) / 1000)
  const internalMultiplier = Math.max(0.5, (client.internal_score || 50) / 100)

  switch (product.product_type) {
    case "credit_card":
      return Math.round((baseIncome * 3 * scoreMultiplier * internalMultiplier) / 100) * 100
    case "personal_loan":
      return Math.round((baseIncome * 12 * scoreMultiplier * internalMultiplier) / 1000) * 1000
    case "payroll_loan":
      return Math.round((baseIncome * 18 * scoreMultiplier * internalMultiplier) / 1000) * 1000
    case "insurance":
      // Premium mensal que o banco recebe do cliente
      return Math.round(baseIncome * 0.03 * scoreMultiplier)
    case "cdb":
    case "premium_savings":
      return Math.round((baseIncome * 6 * scoreMultiplier) / 100) * 100
    case "mortgage":
      return Math.round((baseIncome * 120 * scoreMultiplier * internalMultiplier) / 10000) * 10000
    case "working_capital":
      return Math.round((baseIncome * 24 * scoreMultiplier * internalMultiplier) / 1000) * 1000
    case "pension":
      return Math.round(baseIncome * 0.12 * scoreMultiplier)
    default:
      return Math.round((baseIncome * 6 * scoreMultiplier) / 100) * 100
  }
}

export function getProductValueLabel(productType: string): string {
  switch (productType) {
    case "insurance":
      return "Premio/mes"
    case "personal_loan":
    case "payroll_loan":
      return "Ate"
    case "cdb":
    case "premium_savings":
      return "Deposito"
    case "checking_account":
    case "savings_account":
      return ""
    default:
      return "Limite"
  }
}

export function isProductEligible(client: Client, product: Product): boolean {
  const score = client.serasim_score || client.credit_score || 500
  const income = getClientFinancialValue(client)
  return score >= product.min_credit_score && income >= product.min_income
}
