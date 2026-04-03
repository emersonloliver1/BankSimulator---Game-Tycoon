import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import type { Client } from "./types"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDocument(value?: string): string {
  if (!value) return ""
  const raw = value.replace(/\D/g, "")
  if (raw.length === 11) {
    return `${raw.slice(0, 3)}.${raw.slice(3, 6)}.${raw.slice(6, 9)}-${raw.slice(9)}`
  }
  if (raw.length === 14) {
    return `${raw.slice(0, 2)}.${raw.slice(2, 5)}.${raw.slice(5, 8)}/${raw.slice(8, 12)}-${raw.slice(12)}`
  }
  return value
}

export function getClientDocument(client: Pick<Client, "person_type" | "cpf" | "cnpj">): string | undefined {
  return client.person_type === "pj" ? client.cnpj : client.cpf
}

export function getClientDocumentLabel(client: Pick<Client, "person_type">): string {
  return client.person_type === "pj" ? "CNPJ" : "CPF"
}

export function getClientFinancialValue(client: Pick<Client, "person_type" | "income" | "monthly_revenue">): number {
  return client.person_type === "pj" ? Number(client.monthly_revenue || 0) : Number(client.income || 0)
}

export function getClientFinancialLabel(client: Pick<Client, "person_type">): string {
  return client.person_type === "pj" ? "Faturamento Mensal" : "Renda Declarada"
}
