"use client"

import { motion } from "framer-motion"
import { ArrowLeftRight, CheckCircle2, ChevronRight, Clock, DollarSign, Percent, Shield, XCircle } from "lucide-react"
import type { CreditCommitteeSubmitResponse } from "@/lib/types"
import { ActionButton, SectionHeader } from "./chrome"
import { calcMonthlyPayment, formatMoney } from "./helpers"
import type { CounterOffer, LoanProposalCompletion, ReactionType, SentProposal } from "./types"

function OutcomeHero({
  title,
  subtitle,
  tone,
  icon: Icon,
}: {
  title: string
  subtitle: string
  tone: "success" | "warning" | "danger"
  icon: typeof CheckCircle2
}) {
  const styles = {
    success: "border-emerald-500/20 bg-emerald-500/[0.06] text-emerald-300",
    warning: "border-amber-500/20 bg-amber-500/[0.06] text-amber-300",
    danger: "border-red-500/20 bg-red-500/[0.06] text-red-300",
  }
  return (
    <div className={`rounded-2xl border p-6 text-center ${styles[tone]}`}>
      <Icon className="mx-auto mb-3 h-12 w-12" />
      <p className="font-mono text-2xl font-black uppercase tracking-[0.18em]">{title}</p>
      <p className="mt-2 text-[11px] font-mono text-muted-foreground">{subtitle}</p>
    </div>
  )
}

function ProposalSnapshot({ proposal, label }: { proposal: SentProposal; label: string }) {
  return (
    <div className="rounded-2xl border border-white/8 bg-slate-950/55 p-4">
      <SectionHeader label={label} color="slate" />
      <div className="grid gap-3 md:grid-cols-4">
        <div>
          <p className="text-[8px] font-mono uppercase tracking-[0.16em] text-muted-foreground">Valor</p>
          <p className="mt-1 font-mono text-sm font-black text-white">{formatMoney(proposal.amount)}</p>
        </div>
        <div>
          <p className="text-[8px] font-mono uppercase tracking-[0.16em] text-muted-foreground">Prazo</p>
          <p className="mt-1 font-mono text-sm font-black text-white">{proposal.term_months} meses</p>
        </div>
        <div>
          <p className="text-[8px] font-mono uppercase tracking-[0.16em] text-muted-foreground">Taxa</p>
          <p className="mt-1 font-mono text-sm font-black text-white">{proposal.interest_rate.toFixed(2)}% a.m.</p>
        </div>
        <div>
          <p className="text-[8px] font-mono uppercase tracking-[0.16em] text-muted-foreground">Parcela</p>
          <p className="mt-1 font-mono text-sm font-black text-white">{formatMoney(proposal.monthly_payment)}</p>
        </div>
      </div>
    </div>
  )
}

export function ClientReaction({
  reaction,
  originalProposal,
  counterOffer,
  onAcceptCounter,
  onRejectCounter,
  onClose,
  acceptingCounter,
  rejectReason,
}: {
  reaction: ReactionType
  originalProposal: SentProposal
  counterOffer?: CounterOffer | null
  onAcceptCounter: () => void
  onRejectCounter: () => void
  onClose: (result: LoanProposalCompletion) => void
  acceptingCounter: boolean
  rejectReason?: string
}) {
  if (reaction === "accepted") {
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
        <OutcomeHero title="Aceito" subtitle="Cliente aderiu a condicao apresentada pela mesa." tone="success" icon={CheckCircle2} />
        <ProposalSnapshot proposal={originalProposal} label="Condicao Aceita" />
        <ActionButton onClick={() => onClose({ status: "approved" })} label="> Concluir" icon={CheckCircle2} />
      </motion.div>
    )
  }

  if (reaction === "rejected") {
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
        <OutcomeHero title="Recusado" subtitle={rejectReason || "Cliente nao aceitou as condicoes apresentadas."} tone="danger" icon={XCircle} />
        <ProposalSnapshot proposal={originalProposal} label="Condicao Recusada" />
        <ActionButton onClick={() => onClose({ status: "client_rejected" })} label="> Fechar" icon={XCircle} variant="ghost" />
      </motion.div>
    )
  }

  const revised = counterOffer
    ? {
        amount: counterOffer.amount,
        term_months: counterOffer.term_months,
        interest_rate: counterOffer.interest_rate,
        monthly_payment: counterOffer.monthly_payment || calcMonthlyPayment(counterOffer.amount, counterOffer.interest_rate, counterOffer.term_months),
      }
    : originalProposal

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <OutcomeHero title="Contraproposta" subtitle="Cliente pediu revisao comercial. Fluxo continua na mesma jornada." tone="warning" icon={ArrowLeftRight} />
      <div className="grid gap-3 lg:grid-cols-2">
        <ProposalSnapshot proposal={originalProposal} label="Proposta Original" />
        <ProposalSnapshot proposal={revised} label="Retorno do Cliente" />
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <ActionButton onClick={onRejectCounter} label="Recusar" icon={XCircle} variant="danger" />
        <ActionButton onClick={onAcceptCounter} label="Aceitar Contraproposta" icon={CheckCircle2} variant="warning" loading={acceptingCounter} />
      </div>
    </motion.div>
  )
}

export function CommitteeDecision({
  result,
  onClose,
}: {
  result: CreditCommitteeSubmitResponse
  onClose: (payload: LoanProposalCompletion) => void
}) {
  const approved = result.status === "approved_immediate"
  const pending = result.status === "pending_analysis"
  const tone = approved ? "success" : pending ? "warning" : "danger"
  const requestedAmount = Number(result.requested_terms?.amount || 0)
  const approvedAmount = Number(result.recommended_terms?.amount || 0)
  const rate = Number(result.recommended_terms?.monthly_rate || 0)
  const meta = result.committee_meta

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <OutcomeHero
        title={approved ? "Aprovado" : pending ? "Em Analise" : "Reprovado"}
        subtitle={meta?.status_stamp || "Parecer do comite registrado para esta operacao."}
        tone={tone}
        icon={approved ? CheckCircle2 : pending ? Shield : XCircle}
      />

      <div className="grid gap-3 md:grid-cols-4">
        <div className="rounded-xl border border-white/8 bg-slate-950/55 p-3">
          <p className="text-[8px] font-mono uppercase tracking-[0.16em] text-muted-foreground">Solicitado</p>
          <p className="mt-1 font-mono text-sm font-black text-white">{formatMoney(requestedAmount)}</p>
        </div>
        <div className="rounded-xl border border-emerald-500/15 bg-emerald-500/[0.05] p-3">
          <p className="text-[8px] font-mono uppercase tracking-[0.16em] text-emerald-300/80">Recomendado</p>
          <p className="mt-1 font-mono text-sm font-black text-white">{formatMoney(approvedAmount)}</p>
        </div>
        <div className="rounded-xl border border-cyan-500/15 bg-cyan-500/[0.05] p-3">
          <p className="text-[8px] font-mono uppercase tracking-[0.16em] text-cyan-300/80">Taxa</p>
          <p className="mt-1 font-mono text-sm font-black text-white">{rate.toFixed(2)}% a.m.</p>
        </div>
        <div className="rounded-xl border border-amber-500/15 bg-amber-500/[0.05] p-3">
          <p className="text-[8px] font-mono uppercase tracking-[0.16em] text-amber-300/80">Score</p>
          <p className="mt-1 font-mono text-sm font-black text-white">{result.committee_score.toFixed(1)}</p>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <div className="rounded-2xl border border-white/8 bg-slate-950/55 p-4">
          <SectionHeader label="Trilha Operacional" color="slate" />
          <div className="space-y-2 text-[10px] font-mono text-muted-foreground">
            <p className="flex items-center gap-2"><Shield className="h-3 w-3 text-cyan-400" /> {meta?.route_label || "Fluxo de comite"}</p>
            <p className="flex items-center gap-2"><Clock className="h-3 w-3 text-amber-400" /> {meta?.sla_label || "Sem SLA informado"}</p>
            <p className="flex items-center gap-2"><DollarSign className="h-3 w-3 text-emerald-400" /> Custo operacional: {formatMoney(result.analysis_fee || 0)}</p>
            <p className="flex items-center gap-2"><Percent className="h-3 w-3 text-violet-400" /> Fila: {meta?.queue_position ?? "N/A"}</p>
          </div>
        </div>
        <div className="rounded-2xl border border-white/8 bg-slate-950/55 p-4 lg:col-span-2">
          <SectionHeader label="Parecer do Comite" color={approved ? "emerald" : pending ? "amber" : "red"} />
          <div className="space-y-2">
            {result.reasons.map((reason, index) => (
              <div key={`${reason}-${index}`} className="flex items-start gap-2 rounded-xl border border-white/6 bg-card/60 px-3 py-2">
                <ChevronRight className="mt-0.5 h-3 w-3 shrink-0 text-cyan-400/60" />
                <span className="text-[11px] font-mono text-secondary-foreground">{reason}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ActionButton
        onClick={() => onClose({
          status: approved ? "approved" : pending ? "pending_analysis" : "rejected",
          caseId: result.case_id,
          message: pending ? `Comitê em análise: ${result.client_name}` : undefined,
        })}
        label={approved ? "> Concluir Aprovação" : pending ? "> Registrar Pendência" : "> Encerrar"}
        icon={approved ? CheckCircle2 : pending ? Shield : XCircle}
        variant={approved ? "primary" : pending ? "warning" : "ghost"}
      />
    </motion.div>
  )
}
