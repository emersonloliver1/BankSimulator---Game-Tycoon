export function formatMoney(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function formatMoneyCompact(value: number): string {
  if (value >= 1_000_000) return `R$ ${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `R$ ${(value / 1_000).toFixed(1)}K`
  return `R$ ${value.toFixed(0)}`
}

export function formatDay(dateStr: string): string {
  try {
    const date = new Date(dateStr)
    const day = String(date.getDate()).padStart(2, '0')
    const month = String(date.getMonth() + 1).padStart(2, '0')
    return `${day}/${month}`
  } catch {
    return dateStr
  }
}

type LoanStatusKey = 'active' | 'overdue' | 'defaulted' | 'paid_off'

const STATUS_CONFIG: Record<LoanStatusKey, { label: string; bg: string; text: string; border: string }> = {
  active: { label: 'Em Dia', bg: 'bg-emerald-500/15', text: 'text-emerald-400', border: 'border-emerald-500/20' },
  overdue: { label: 'Atrasado', bg: 'bg-amber-500/15', text: 'text-amber-400', border: 'border-amber-500/20' },
  defaulted: { label: 'Inadimplente', bg: 'bg-red-500/15', text: 'text-red-400', border: 'border-red-500/20' },
  paid_off: { label: 'Quitado', bg: 'bg-muted-foreground/15', text: 'text-muted-foreground', border: 'border-muted-foreground/20' },
}

export function getLoanStatusConfig(status: string) {
  return STATUS_CONFIG[status as LoanStatusKey] ?? STATUS_CONFIG.active
}

const BILL_STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  paid: { label: 'Paga', color: 'text-emerald-400' },
  open: { label: 'Aberta', color: 'text-sky-400' },
  overdue: { label: 'Atrasada', color: 'text-red-400' },
  partial: { label: 'Parcial', color: 'text-amber-400' },
  pending: { label: 'Pendente', color: 'text-sky-400' },
  late_paid: { label: 'Paga c/ Juros', color: 'text-cyan-400' },
  defaulted: { label: 'Inadimplente', color: 'text-red-500' },
}

export function getBillConfig(status: string) {
  return BILL_STATUS_CONFIG[status] ?? { label: status, color: 'text-muted-foreground' }
}

const PAYMENT_STATUS_CONFIG: Record<string, { bg: string; border: string; text: string; icon: 'check' | 'x' | 'clock' | 'late' | 'swap' }> = {
  paid: { bg: 'bg-emerald-500/20', border: 'border-emerald-500/30', text: 'text-emerald-400', icon: 'check' },
  missed: { bg: 'bg-red-500/20', border: 'border-red-500/30', text: 'text-red-400', icon: 'x' },
  late_paid: { bg: 'bg-cyan-500/20', border: 'border-cyan-500/30', text: 'text-cyan-400', icon: 'late' },
  pending: { bg: 'bg-zinc-500/10', border: 'border-zinc-500/20 border-dashed', text: 'text-zinc-500', icon: 'clock' },
  restructured: { bg: 'bg-violet-500/15', border: 'border-violet-500/20', text: 'text-violet-300', icon: 'swap' },
}

export function getPaymentConfig(status: string) {
  return PAYMENT_STATUS_CONFIG[status] ?? PAYMENT_STATUS_CONFIG.pending
}
