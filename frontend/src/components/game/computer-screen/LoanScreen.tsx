"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import {
  HandCoins,
  CheckCircle2,
  XCircle,
  DollarSign,
  Clock,
  TrendingUp,
  Shield,
  CreditCard,
  Activity,
  BadgeCheck,
  Package,
  Percent,
  AlertTriangle,
} from "lucide-react"
import { useGameStore } from "@/lib/store"
import type { Client, Product } from "@/lib/types"
import { PRODUCT_TYPE_LABELS } from "@/lib/types"
import {
  SectionHeader,
  DataCell,
  ActionButton,
  formatMoney,
  ScoreBar,
  getScoreColor,
} from "./ComputerScreenShell"

// ═══════════════════════════════════════════════════════════════════
// Props
// ═══════════════════════════════════════════════════════════════════

interface LoanScreenProps {
  client: Client
  sessionId: number
  onClose: () => void
  onOpenLoanProposal: (client: Client) => void
}

// ═══════════════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════════════

const PRODUCT_TYPE_ICONS: Record<string, typeof Shield> = {
  insurance: Shield,
  credit_card: CreditCard,
  personal_loan: DollarSign,
  payroll_loan: DollarSign,
  checking_account: Package,
  savings_account: Package,
  cdb: TrendingUp,
  premium_savings: TrendingUp,
}

function getRiskBadgeConfig(risk: string) {
  if (risk === "low") return { label: "Baixo", color: "#10b981", bg: "#10b98110" }
  if (risk === "medium") return { label: "Medio", color: "#f59e0b", bg: "#f59e0b10" }
  return { label: "Alto", color: "#ef4444", bg: "#ef444410" }
}

function getSatisfactionLabel(satisfaction: number): string {
  if (satisfaction >= 80) return "Muito Satisfeito"
  if (satisfaction >= 60) return "Satisfeito"
  if (satisfaction >= 40) return "Neutro"
  if (satisfaction >= 20) return "Insatisfeito"
  return "Muito Insatisfeito"
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return "N/A"
  try {
    return new Date(dateStr).toLocaleDateString("pt-BR")
  } catch {
    return dateStr
  }
}

// ═══════════════════════════════════════════════════════════════════
// Eligibility Check Item
// ═══════════════════════════════════════════════════════════════════

function EligibilityItem({
  label,
  met,
  detail,
  index,
}: {
  label: string
  met: boolean
  detail?: string
  index: number
}) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.1 + index * 0.08, duration: 0.3 }}
      className="flex items-center gap-2.5 py-1.5"
    >
      {met ? (
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
      ) : (
        <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
      )}
      <span
        className="text-[11px] font-mono"
        style={{ color: met ? "#a7f3d0" : "#fca5a5" }}
      >
        {label}
      </span>
      {detail && (
        <span className="text-[9px] font-mono text-muted-foreground/50 ml-auto">
          {detail}
        </span>
      )}
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// Recommendation Card
// ═══════════════════════════════════════════════════════════════════

function RecommendationCard({ product, index }: { product: Product; index: number }) {
  const Icon = PRODUCT_TYPE_ICONS[product.product_type] || Package

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 + index * 0.08, duration: 0.3 }}
      className="flex items-center gap-3 p-3 rounded-lg bg-cyan-500/[0.04] border border-cyan-500/10"
    >
      <div
        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
        style={{
          background: "linear-gradient(135deg, #06b6d415, #0891b215)",
          border: "1px solid #06b6d410",
        }}
      >
        <Icon className="w-4 h-4 text-cyan-400" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-mono font-bold text-cyan-300 truncate">
          {product.name}
        </p>
        <p className="text-[9px] font-mono text-muted-foreground/50">
          {PRODUCT_TYPE_LABELS[product.product_type] || product.product_type}
          {product.annual_fee > 0 && ` | ${formatMoney(product.annual_fee)}/ano`}
          {product.interest_rate > 0 && ` | ${(product.interest_rate / 12).toFixed(2)}% a.m.`}
        </p>
      </div>
      <BadgeCheck className="w-3.5 h-3.5 text-cyan-500/40 shrink-0" />
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// LoanScreen
// ═══════════════════════════════════════════════════════════════════

export function LoanScreen({ client, sessionId, onClose, onOpenLoanProposal }: LoanScreenProps) {
  const { serveClient, products } = useGameStore()
  const [isDenying, setIsDenying] = useState(false)

  // ── Credit data ──
  const creditScore = client.serasim_score ?? client.credit_score
  const internalScore = client.internal_score

  // ── Loan products for eligibility check ──
  const loanProducts = products.filter(
    (p) => (p.product_type === "personal_loan" || p.product_type === "payroll_loan") && p.is_active
  )

  // ── Eligibility requirements ──
  const eligibilityItems: { label: string; met: boolean; detail?: string }[] = []

  if (loanProducts.length > 0) {
    const bestLoan = loanProducts.reduce((best, p) =>
      p.min_credit_score < best.min_credit_score ? p : best
    , loanProducts[0])

    eligibilityItems.push({
      label: `Score de credito minimo: ${bestLoan.min_credit_score}`,
      met: creditScore >= bestLoan.min_credit_score,
      detail: `Atual: ${creditScore}`,
    })

    eligibilityItems.push({
      label: `Renda minima: ${formatMoney(bestLoan.min_income)}`,
      met: client.income >= bestLoan.min_income,
      detail: `Atual: ${formatMoney(client.income)}`,
    })
  } else {
    eligibilityItems.push({
      label: "Score de credito >= 300",
      met: creditScore >= 300,
      detail: `Atual: ${creditScore}`,
    })

    eligibilityItems.push({
      label: "Renda minima: R$ 1.000,00",
      met: client.income >= 1000,
      detail: `Atual: ${formatMoney(client.income)}`,
    })
  }

  eligibilityItems.push({
    label: "Cliente do banco",
    met: client.is_bank_client,
    detail: client.is_bank_client ? "Sim" : "Nao",
  })

  eligibilityItems.push({
    label: "Perfil de risco aceitavel",
    met: client.risk_profile !== "high",
    detail: getRiskBadgeConfig(client.risk_profile).label,
  })

  const allMet = eligibilityItems.every((item) => item.met)

  // ── Recommendation products (upsell) ──
  const recommendationTypes = ["insurance", "credit_card", "cdb", "premium_savings"]
  const recommendations = products.filter(
    (p) =>
      p.is_active &&
      recommendationTypes.includes(p.product_type) &&
      creditScore >= p.min_credit_score &&
      client.income >= p.min_income
  )

  // ── Risk badge config ──
  const riskBadge = getRiskBadgeConfig(client.risk_profile)

  // ── Account info ──
  const account = client.accounts?.[0]

  // ── Deny handler ──
  async function handleDeny() {
    setIsDenying(true)
    try {
      await serveClient(client.id, { type: "deny_loan" })
      onClose()
    } catch {
      setIsDenying(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
    >
      {/* ── Header ── */}
      <div className="flex items-center gap-3">
        <div
          className="w-9 h-9 rounded-lg flex items-center justify-center"
          style={{
            background: "linear-gradient(135deg, #f59e0b20, #d9770620)",
            border: "1px solid #f59e0b15",
          }}
        >
          <HandCoins className="w-4.5 h-4.5 text-amber-400" />
        </div>
        <div>
          <h3 className="text-sm font-mono font-black text-amber-400 uppercase tracking-wide">
            Solicitacao de Credito
          </h3>
          <p className="text-[10px] font-mono text-muted-foreground/60">
            Analise de elegibilidade e proposta de emprestimo
          </p>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* Section 1: Elegibilidade para Credito                      */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <div>
        <SectionHeader label="Elegibilidade para Credito" color="amber" />

        {/* Score indicators */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          {/* Credit Score */}
          <div className="p-3 bg-card/80 rounded-lg border border-amber-500/10">
            <div className="flex items-center gap-1.5 mb-2">
              <Activity className="w-3 h-3 text-amber-400/60" />
              <span className="text-[9px] font-mono font-bold uppercase tracking-[0.15em] text-amber-400/60">
                Score de Credito
              </span>
            </div>
            <div className="flex items-baseline gap-2 mb-2">
              <span
                className="text-xl font-mono font-black tabular-nums"
                style={{ color: getScoreColor(creditScore, 1000) }}
              >
                {creditScore}
              </span>
              <span className="text-[9px] font-mono text-muted-foreground/40">/ 1000</span>
            </div>
            <ScoreBar value={creditScore} max={1000} height="h-2" />
          </div>

          {/* Internal Score */}
          <div className="p-3 bg-card/80 rounded-lg border border-amber-500/10">
            <div className="flex items-center gap-1.5 mb-2">
              <BadgeCheck className="w-3 h-3 text-amber-400/60" />
              <span className="text-[9px] font-mono font-bold uppercase tracking-[0.15em] text-amber-400/60">
                Score Interno
              </span>
            </div>
            <div className="flex items-baseline gap-2 mb-2">
              <span
                className="text-xl font-mono font-black tabular-nums"
                style={{ color: getScoreColor(internalScore, 100) }}
              >
                {internalScore}
              </span>
              <span className="text-[9px] font-mono text-muted-foreground/40">/ 100</span>
            </div>
            <ScoreBar value={internalScore} max={100} height="h-2" />
          </div>
        </div>

        {/* Income */}
        <div className="grid grid-cols-2 gap-1 mb-4 rounded-lg overflow-hidden border border-amber-500/10">
          <DataCell
            label="Renda Mensal"
            value={formatMoney(client.income)}
            icon={DollarSign}
            color="#f59e0b"
          />
          <DataCell
            label="Comprometimento Max (30%)"
            value={formatMoney(client.income * 0.3)}
            icon={Percent}
            color="#f59e0b"
          />
        </div>

        {/* Eligibility checklist */}
        <div className="p-3 bg-card/80 rounded-lg border border-amber-500/10 mb-3">
          <div className="flex items-center gap-1.5 mb-2">
            <AlertTriangle className="w-3 h-3 text-amber-400/50" />
            <span className="text-[9px] font-mono font-bold uppercase tracking-[0.15em] text-amber-400/50">
              Requisitos
            </span>
          </div>
          <div className="divide-y divide-game-border/30">
            {eligibilityItems.map((item, i) => (
              <EligibilityItem
                key={i}
                label={item.label}
                met={item.met}
                detail={item.detail}
                index={i}
              />
            ))}
          </div>
        </div>

        {/* Verdict badge */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5, duration: 0.3 }}
          className={`flex items-center justify-center gap-2.5 py-3 px-4 rounded-lg border ${
            allMet
              ? "bg-emerald-500/10 border-emerald-500/20"
              : "bg-red-500/10 border-red-500/20"
          }`}
        >
          {allMet ? (
            <CheckCircle2 className="w-4.5 h-4.5 text-emerald-400" />
          ) : (
            <XCircle className="w-4.5 h-4.5 text-red-400" />
          )}
          <span
            className="text-[12px] font-mono font-black uppercase tracking-[0.12em]"
            style={{ color: allMet ? "#34d399" : "#f87171" }}
          >
            {allMet ? "Aprovado para Credito" : "Nao Atende Requisitos"}
          </span>
        </motion.div>
      </div>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* Section 2: Historico de Emprestimos                        */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <div>
        <SectionHeader label="Historico de Emprestimos" color="amber" />

        <div className="space-y-3">
          {/* Account info */}
          {account && (
            <div className="grid grid-cols-3 gap-1 rounded-lg overflow-hidden border border-amber-500/10">
              <DataCell
                label="Tipo de Conta"
                value={account.account_type || "Corrente"}
                icon={CreditCard}
                color="#f59e0b"
              />
              <DataCell
                label="Numero"
                value={account.account_number || String(account.id).padStart(6, "0")}
                icon={Package}
                color="#f59e0b"
              />
              <DataCell
                label="Saldo"
                value={formatMoney(account.balance)}
                icon={DollarSign}
                color="#10b981"
              />
            </div>
          )}

          {/* Relationship & satisfaction */}
          <div className="grid grid-cols-2 gap-3">
            {/* Relationship start */}
            <div className="p-3 bg-card/80 rounded-lg border border-amber-500/10">
              <div className="flex items-center gap-1.5 mb-1.5">
                <Clock className="w-3 h-3 text-amber-400/50" />
                <span className="text-[9px] font-mono font-bold uppercase tracking-[0.15em] text-amber-400/50">
                  Cliente Desde
                </span>
              </div>
              <p className="text-[13px] font-mono font-bold text-foreground/90">
                {formatDate(client.relationship_start)}
              </p>
            </div>

            {/* Risk profile */}
            <div className="p-3 bg-card/80 rounded-lg border border-amber-500/10">
              <div className="flex items-center gap-1.5 mb-1.5">
                <Shield className="w-3 h-3 text-amber-400/50" />
                <span className="text-[9px] font-mono font-bold uppercase tracking-[0.15em] text-amber-400/50">
                  Perfil de Risco
                </span>
              </div>
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-mono font-bold uppercase tracking-wider border"
                style={{
                  backgroundColor: riskBadge.bg,
                  color: riskBadge.color,
                  borderColor: `${riskBadge.color}20`,
                }}
              >
                <div
                  className="w-2 h-2 rounded-full"
                  style={{
                    backgroundColor: riskBadge.color,
                    boxShadow: `0 0 6px ${riskBadge.color}60`,
                  }}
                />
                Risco {riskBadge.label}
              </span>
            </div>
          </div>

          {/* Satisfaction */}
          <div className="p-3 bg-card/80 rounded-lg border border-amber-500/10">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <TrendingUp className="w-3 h-3 text-amber-400/50" />
                <span className="text-[9px] font-mono font-bold uppercase tracking-[0.15em] text-amber-400/50">
                  Satisfacao
                </span>
              </div>
              <span
                className="text-[10px] font-mono font-bold"
                style={{ color: getScoreColor(client.satisfaction, 100) }}
              >
                {client.satisfaction}/100 — {getSatisfactionLabel(client.satisfaction)}
              </span>
            </div>
            <ScoreBar value={client.satisfaction} max={100} height="h-2" />
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* Section 3: Recomendacoes                                   */}
      {/* ═══════════════════════════════════════════════════════════ */}
      {recommendations.length > 0 && (
        <div>
          <SectionHeader label="Recomendacoes" color="cyan" />
          <p className="text-[9px] font-mono text-muted-foreground/50 mb-3">
            Produtos complementares que o cliente se qualifica — sugestoes de venda cruzada
          </p>
          <div className="space-y-2">
            {recommendations.map((product, i) => (
              <RecommendationCard key={product.id} product={product} index={i} />
            ))}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* Action Buttons                                             */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <div className="space-y-2 pt-2">
        <ActionButton
          onClick={() => onOpenLoanProposal(client)}
          label="Iniciar Proposta de Credito"
          icon={HandCoins}
          variant="primary"
        />

        <ActionButton
          onClick={handleDeny}
          label="Negar Credito"
          icon={XCircle}
          variant="danger"
          loading={isDenying}
        />

        <ActionButton
          onClick={onClose}
          label="Cancelar"
          variant="ghost"
        />
      </div>
    </motion.div>
  )
}
