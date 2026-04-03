"use client"

import type { Client } from "@/lib/types"
import { getClientFinancialValue } from "@/lib/utils"

export function formatMoney(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

export function getFinancialContext(client: Client): { base: number; label: string } {
  return {
    base: Math.max(getClientFinancialValue(client), 1),
    label: client.person_type === "pj" ? "faturamento" : "renda",
  }
}

export function calcMonthlyPayment(amount: number, ratePercent: number, termMonths: number): number {
  if (amount <= 0 || termMonths <= 0) return 0
  const r = ratePercent / 100
  if (r === 0) return amount / termMonths
  const factor = Math.pow(1 + r, termMonths)
  return amount * (r * factor) / (factor - 1)
}

export function getCommitmentColor(pct: number): string {
  if (pct <= 35) return "#10b981"
  if (pct <= 50) return "#f59e0b"
  return "#ef4444"
}

export function getCommitmentLabel(pct: number): string {
  if (pct <= 35) return "Saudavel"
  if (pct <= 50) return "Alerta"
  return "Critico"
}

export function getInitials(name: string): string {
  return name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()
}

export function getAvatarGradient(name: string): [string, string] {
  const pairs: [string, string][] = [
    ["#10b981", "#0f766e"],
    ["#0ea5e9", "#155e75"],
    ["#f59e0b", "#b45309"],
    ["#ef4444", "#991b1b"],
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
