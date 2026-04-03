'use client'

import { Banknote, RefreshCw, ShieldCheck } from 'lucide-react'

import type { PortfolioLoansSummary } from '@/lib/types'

import { formatMoneyCompact } from './formatters'

export function SummaryDashboard({ summary }: { summary: PortfolioLoansSummary | null }) {
  if (!summary) return null

  const hasOverdue = summary.total_overdue > 0

  return (
    <div className="space-y-2">
      <div className="rounded-[1.35rem] border border-emerald-500/15 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.18),transparent_52%),linear-gradient(135deg,rgba(6,18,17,0.95),rgba(7,17,28,0.9))] p-4">
        <div className="mb-2 flex items-center gap-2">
          <Banknote className="h-4 w-4 text-emerald-400" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400/80">
            Carteira de Credito
          </span>
        </div>
        <p className="text-2xl font-black text-emerald-300">{formatMoneyCompact(summary.total_outstanding)}</p>
        <p className="mt-1 text-[10px] text-muted-foreground">
          {summary.total_active_loans} emprestimo{summary.total_active_loans !== 1 ? 's' : ''} ativo
          {summary.total_active_loans !== 1 ? 's' : ''}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-game-border bg-game-surface p-3">
          <p className="mb-1 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Receita Dia</p>
          <p className="text-base font-black tabular-nums text-emerald-400">{formatMoneyCompact(summary.daily_revenue)}</p>
        </div>

        <div className={`rounded-xl border p-3 ${hasOverdue ? 'border-red-500/15 bg-red-500/[0.06]' : 'border-game-border bg-game-surface'}`}>
          <p className="mb-1 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Inadimplencia</p>
          <div className="flex items-center gap-1.5">
            <p className={`text-base font-black tabular-nums ${hasOverdue ? 'text-red-400' : 'text-muted-foreground'}`}>
              {summary.overdue_percentage.toFixed(1)}%
            </p>
            {hasOverdue && <span className="text-[9px] text-red-400/70">({summary.total_overdue})</span>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-cyan-500/15 bg-cyan-500/[0.05] p-3">
          <div className="mb-1 flex items-center gap-1.5">
            <RefreshCw className="h-3 w-3 text-cyan-300" />
            <p className="text-[9px] font-bold uppercase tracking-wider text-cyan-200/80">Renegociado</p>
          </div>
          <p className="text-base font-black tabular-nums text-cyan-200">{summary.renegotiated_cases}</p>
          <p className="text-[9px] text-cyan-100/60">{formatMoneyCompact(summary.renegotiated_amount)}</p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-game-border bg-game-surface px-3 py-2">
          <ShieldCheck className={`h-3.5 w-3.5 ${summary.collection_dept_active ? 'text-cyan-400' : 'text-muted-foreground/60'}`} />
          <span className="text-[10px] text-muted-foreground">Dept. Cobranca</span>
          <span
            className={`ml-auto rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase ${
              summary.collection_dept_active
                ? 'border-cyan-500/20 bg-cyan-500/15 text-cyan-400'
                : 'border-border/50 bg-game-track text-muted-foreground'
            }`}
          >
            {summary.collection_dept_active ? 'Ativo' : 'Inativo'}
          </span>
        </div>
      </div>
    </div>
  )
}
