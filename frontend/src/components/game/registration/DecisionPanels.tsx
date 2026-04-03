"use client"

import { motion } from "framer-motion"
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Ban,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileCheck,
  Lock,
  Package,
  Scale,
  Shield,
  ShieldCheck,
  Unlock,
  XCircle,
} from "lucide-react"
import type { Client, CreditCommitteeSubmitResponse, Product, RegistrationDecision, RiskFactor } from "@/lib/types"
import { PRODUCT_TYPE_LABELS } from "@/lib/types"
import { ActionButton, SectionHeader } from "./SharedComponents"
import { TerminalLines } from "./CRTEffects"
import { RiskFactorsSection, PolicyThresholdsSection } from "./PolicyRiskDisplay"
import { estimateCreditLimit, formatMoney, getProductValueLabel, isProductEligible, productTypeColors, productTypeIcons } from "./helpers"
import { ANALYSIS_STEPS, type DecisionDeskModel } from "./decision-model"

function StatusPill({
  label,
  detail,
  tone,
}: {
  label: string
  detail: string
  tone: "success" | "warning" | "danger" | "neutral"
}) {
  const styles = {
    success: "border-emerald-500/20 bg-emerald-500/10 text-emerald-400",
    warning: "border-amber-500/20 bg-amber-500/10 text-amber-400",
    danger: "border-red-500/20 bg-red-500/10 text-red-400",
    neutral: "border-cyan-500/20 bg-cyan-500/10 text-cyan-400",
  }
  return (
    <div className={`rounded-2xl border px-3 py-2 ${styles[tone]}`}>
      <p className="text-[9px] font-mono font-bold uppercase tracking-[0.15em]">{label}</p>
      <p className="mt-1 text-[10px] font-mono text-foreground/80 dark:text-white/80">{detail}</p>
    </div>
  )
}

function MetricCard({
  label,
  value,
  hint,
  accent,
}: {
  label: string
  value: string
  hint: string
  accent: string
}) {
  return (
    <div className="rounded-2xl border border-border bg-card/70 p-3">
      <p className="text-[8px] font-mono uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="mt-1 text-base font-black font-mono" style={{ color: accent }}>
        {value}
      </p>
      <p className="mt-1 text-[10px] font-mono text-muted-foreground">{hint}</p>
    </div>
  )
}

function DeskList({
  title,
  items,
  tone,
}: {
  title: string
  items: string[]
  tone: "success" | "warning" | "danger"
}) {
  const styles = {
    success: "border-emerald-500/15 bg-emerald-500/[0.04] text-emerald-400",
    warning: "border-amber-500/15 bg-amber-500/[0.04] text-amber-400",
    danger: "border-red-500/15 bg-red-500/[0.04] text-red-400",
  }
  return (
    <div className={`rounded-2xl border p-4 ${styles[tone]}`}>
      <div className="mb-3 flex items-center gap-2">
        <FileCheck className="h-4 w-4" />
        <p className="text-[9px] font-bold font-mono uppercase tracking-[0.15em]">{title}</p>
      </div>
      <div className="space-y-2">
        {items.length > 0 ? items.map((item, index) => (
          <motion.div
            key={`${title}-${index}`}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.08 * index }}
            className="flex items-start gap-2 rounded-xl border border-white/5 bg-card/55 px-3 py-2"
          >
            <ChevronRight className="mt-0.5 h-3 w-3 shrink-0 opacity-70" />
            <span className="text-[11px] font-mono leading-relaxed text-secondary-foreground">{item}</span>
          </motion.div>
        )) : (
          <p className="text-[11px] font-mono text-muted-foreground">Nenhum apontamento desta natureza na mesa.</p>
        )}
      </div>
    </div>
  )
}

export function DecisionLoadingPanel() {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_320px]">
      <div className="rounded-2xl border border-amber-500/15 bg-[linear-gradient(160deg,rgba(245,158,11,0.08),rgba(15,23,42,0.22))] p-5">
        <div className="mb-4 flex items-center gap-2">
          <Scale className="w-4 h-4 text-amber-400" />
          <span className="text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-amber-400">
            Mesa de analise
          </span>
        </div>
        <TerminalLines lines={ANALYSIS_STEPS} />
      </div>
      <div className="rounded-2xl border border-cyan-500/15 bg-[linear-gradient(180deg,rgba(8,145,178,0.12),rgba(8,145,178,0.02))] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <BriefcaseBusiness className="w-4 h-4 text-cyan-400" />
          <span className="text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-cyan-400">
            Ritmo operacional
          </span>
        </div>
        {ANALYSIS_STEPS.map((item, index) => (
          <div key={item} className="flex items-start gap-3 rounded-xl border border-cyan-500/10 bg-card/70 p-3">
            <div className="mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-cyan-500/20 bg-cyan-500/10 text-[9px] font-mono font-bold text-cyan-400">
              {index + 1}
            </div>
            <p className="text-[10px] font-mono text-muted-foreground leading-relaxed">{item}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

export function DecisionOverview({
  decision,
  model,
  canOverride,
  hasCreditDefense,
  primaryRiskFactor,
}: {
  decision: RegistrationDecision
  model: DecisionDeskModel
  canOverride: boolean
  hasCreditDefense: boolean
  primaryRiskFactor?: RiskFactor
}) {
  const heroTone = decision.approved
    ? "bg-emerald-50 dark:bg-emerald-500/[0.04] border-emerald-200 dark:border-emerald-500/15"
    : "bg-red-50 dark:bg-red-500/[0.04] border-red-200 dark:border-red-500/15"

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_340px]">
      <div className="space-y-4">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className={`rounded-2xl border p-6 ${heroTone}`}
          style={{
            boxShadow: decision.approved
              ? "0 0 40px rgba(16,185,129,0.08), inset 0 0 40px rgba(16,185,129,0.02)"
              : "0 0 40px rgba(239,68,68,0.08), inset 0 0 40px rgba(239,68,68,0.02)",
          }}
        >
          <div className="mb-4 flex flex-wrap items-center gap-2 text-[9px] font-mono uppercase tracking-[0.18em] text-muted-foreground">
            <span>Protocolo {model.protocol}</span>
            <span className="h-1 w-1 rounded-full bg-muted-foreground/40" />
            <span>{model.approvalLevel}</span>
            <span className="h-1 w-1 rounded-full bg-muted-foreground/40" />
            <span>{model.slaLabel}</span>
          </div>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className={`flex h-16 w-16 items-center justify-center rounded-2xl border ${
                decision.approved
                  ? "border-emerald-500/25 bg-emerald-500/10"
                  : "border-red-500/25 bg-red-500/10"
              }`}>
                {decision.approved ? (
                  <CheckCircle2 className="w-9 h-9 text-emerald-400" />
                ) : (
                  <XCircle className="w-9 h-9 text-red-400" />
                )}
              </div>
              <div>
                <p className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-muted-foreground">
                  Parecer recomendado
                </p>
                <p className={`mt-1 text-3xl font-black font-mono uppercase tracking-[0.18em] ${
                  decision.approved ? "text-emerald-400" : "text-red-400"
                }`}>
                  {decision.approved ? "Aprovado" : "Negado"}
                </p>
                <p className="mt-2 max-w-xl text-[11px] font-mono text-muted-foreground leading-relaxed">
                  {model.rationale}
                </p>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:w-[320px]">
              <StatusPill
                tone={decision.approved ? "success" : "danger"}
                label="Parecer"
                detail={decision.approved ? "Apto para onboarding" : "Nao aderente a politica"}
              />
              <StatusPill
                tone={canOverride ? "warning" : "neutral"}
                label="Alcada"
                detail={canOverride ? "Gestor habilitado para override" : "Sem override nesta alcada"}
              />
              <StatusPill
                tone={decision.approved ? "neutral" : hasCreditDefense ? "warning" : "danger"}
                label="Fila"
                detail={model.queueLabel}
              />
              <StatusPill
                tone="neutral"
                label="Documentos"
                detail={model.documentStatus}
              />
            </div>
          </div>
        </motion.div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Status da mesa"
            value={model.deskStatus}
            hint="Estado operacional corrente"
            accent={decision.approved ? "#10b981" : "#f87171"}
          />
          <MetricCard
            label="Oferta final"
            value={decision.offered_amount != null ? formatMoney(decision.offered_amount) : "Integral"}
            hint={decision.offered_amount != null ? "Ajustada pela politica" : "Sem redutor comercial"}
            accent={decision.offered_amount != null ? "#f59e0b" : "#38bdf8"}
          />
          <MetricCard
            label="Risco dominante"
            value={model.dominantRiskLabel}
            hint={model.dominantRiskDetail}
            accent={model.dominantRiskTone}
          />
          <MetricCard
            label="Rota"
            value={decision.approved ? "Onboarding" : hasCreditDefense ? "Defesa / comite" : "Encerramento"}
            hint={model.routeLabel}
            accent={primaryRiskFactor?.severity === "high" ? "#ef4444" : "#10b981"}
          />
        </div>

        {decision.offered_amount != null && decision.approved && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/15 dark:bg-amber-500/[0.04]"
          >
            <div className="mb-2 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span className="text-[10px] font-bold font-mono uppercase tracking-[0.12em] text-amber-400">
                Condicionante comercial
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <p className="text-[11px] font-mono text-muted-foreground leading-relaxed">
                O valor solicitado excede a faixa permitida. A mesa recomenda prosseguir com limite reduzido e registrar
                a tratativa como contraproposta institucional do banco.
              </p>
              <div className="shrink-0 text-right">
                <p className="text-[8px] font-mono uppercase tracking-wider text-muted-foreground">Valor ofertado</p>
                <p className="text-lg font-black font-mono tabular-nums text-amber-400">
                  {formatMoney(decision.offered_amount)}
                </p>
              </div>
            </div>
          </motion.div>
        )}

        <div className="grid gap-4 lg:grid-cols-3">
          <DeskList title="Impeditivos" items={model.impediments} tone={decision.approved ? "warning" : "danger"} />
          <DeskList title="Mitigadores" items={model.mitigants} tone="success" />
          <DeskList title="Condicoes" items={model.conditions} tone="warning" />
        </div>

        {decision.risk_factors && decision.risk_factors.length > 0 && (
          <RiskFactorsSection factors={decision.risk_factors} />
        )}

        {decision.policy_thresholds && (
          <PolicyThresholdsSection thresholds={decision.policy_thresholds} />
        )}
      </div>

      <div className="space-y-4">
        <div className="rounded-2xl border border-cyan-500/15 bg-[linear-gradient(180deg,rgba(8,145,178,0.12),rgba(8,145,178,0.04))] p-4">
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            <span className="text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-cyan-400">
              Trilha do processo
            </span>
          </div>
          <div className="space-y-3">
            {[
              "Dados cadastrais conferidos",
              "Consulta Serasim consolidada",
              "Score interno calculado",
              decision.approved ? "Parecer favoravel emitido" : "Parecer restritivo emitido",
            ].map((item, index) => (
              <div key={item} className="flex items-start gap-3">
                <div className="mt-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-cyan-500/20 bg-cyan-500/10">
                  <BadgeCheck className="w-3.5 h-3.5 text-cyan-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-mono font-bold text-foreground">{item}</p>
                  <p className="text-[10px] font-mono text-muted-foreground">Etapa {index + 1} registrada na mesa</p>
                </div>
              </div>
            ))}
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-amber-500/20 bg-amber-500/10">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-mono font-bold text-foreground">{model.deskStatus}</p>
                <p className="text-[10px] font-mono text-muted-foreground">{model.operatorGuidance}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card/70 p-4">
          <div className="mb-3 flex items-center gap-2">
            <Scale className="w-4 h-4 text-amber-400" />
            <span className="text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-amber-400">
              Enquadramento da mesa
            </span>
          </div>
          <div className="space-y-3 text-[11px] font-mono">
            <div className="rounded-xl border border-border/70 bg-muted/50 px-3 py-2">
              <p className="text-[8px] uppercase tracking-[0.16em] text-muted-foreground">Protocolo</p>
              <p className="mt-1 font-bold text-foreground">{model.protocol}</p>
            </div>
            <div className="rounded-xl border border-border/70 bg-muted/50 px-3 py-2">
              <p className="text-[8px] uppercase tracking-[0.16em] text-muted-foreground">Tratamento</p>
              <p className="mt-1 font-bold text-foreground">{model.routeLabel}</p>
            </div>
            <div className="rounded-xl border border-border/70 bg-muted/50 px-3 py-2">
              <p className="text-[8px] uppercase tracking-[0.16em] text-muted-foreground">SLA</p>
              <p className="mt-1 font-bold text-foreground">{model.slaLabel}</p>
            </div>
            <div className="rounded-xl border border-border/70 bg-muted/50 px-3 py-2">
              <p className="text-[8px] uppercase tracking-[0.16em] text-muted-foreground">Leitura comercial</p>
              <p className="mt-1 font-bold text-foreground">{model.commercialCondition}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function CommitteeSubmissionPanel({
  committeeLoading,
  onSubmit,
}: {
  committeeLoading: boolean
  onSubmit: () => void
}) {
  if (committeeLoading) {
    return (
      <div className="py-6">
        <TerminalLines
          lines={[
            "Encaminhando caso ao comite...",
            "Consolidando score externo e interno...",
            "Calculando capacidade de pagamento...",
            "Aplicando apetite de risco e politica...",
            "Emitindo decisao preliminar...",
          ]}
        />
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/10 dark:bg-amber-500/[0.03]">
      <div className="mb-2 flex items-center gap-2">
        <Shield className="w-4 h-4 text-amber-400" />
        <span className="text-[10px] font-bold font-mono uppercase tracking-[0.12em] text-amber-400">
          Comitê de Crédito
        </span>
      </div>
      <p className="text-[11px] font-mono text-muted-foreground mb-3 leading-relaxed">
        Encaminhe o dossie para revisao de bureau, capacidade de pagamento, historico e relacionamento.
        <span className="text-amber-400/80"> Custo operacional de analise: R$ 150,00 apenas se o caso entrar em analise.</span>
      </p>
      <ActionButton
        onClick={onSubmit}
        label="Submeter ao Comitê"
        icon={Shield}
        variant="warning"
      />
    </div>
  )
}

export function CommitteeResultPanel({
  result,
  onFinalize,
}: {
  result: CreditCommitteeSubmitResponse
  onFinalize: () => void
}) {
  const approved = result.status === "approved_immediate"
  const pending = result.status === "pending_analysis"
  const tone = approved
    ? "bg-emerald-50 dark:bg-emerald-500/[0.04] border-emerald-200 dark:border-emerald-500/15"
    : pending
      ? "bg-amber-50 dark:bg-amber-500/[0.04] border-amber-200 dark:border-amber-500/15"
      : "bg-red-50 dark:bg-red-500/[0.04] border-red-200 dark:border-red-500/15"
  const requestedAmount = Number(result.requested_terms?.desired_limit || result.requested_terms?.amount || 0)
  const approvedAmount = Number(result.recommended_terms?.approved_limit || result.recommended_terms?.amount || 0)

  return (
    <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="space-y-3">
      <div className={`rounded-2xl border p-4 text-center ${tone}`}>
        <Shield className={`mx-auto mb-2 h-10 w-10 ${approved ? "text-emerald-400" : pending ? "text-amber-400" : "text-red-400"}`} />
        <p className={`text-xl font-black font-mono uppercase tracking-[0.15em] ${
          approved ? "text-emerald-400" : pending ? "text-amber-400" : "text-red-400"
        }`}>
          {approved ? "Aprovado" : pending ? "Em Analise" : "Reprovado"}
        </p>
        <p className="mt-1 text-[10px] font-mono text-muted-foreground">
          Score do comitê: {result.committee_score.toFixed(1)}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-border bg-card/70 p-3">
          <p className="text-[8px] font-mono font-bold uppercase tracking-[0.15em] text-muted-foreground mb-2">
            Solicitado
          </p>
          <p className="text-lg font-black font-mono tabular-nums text-foreground">{formatMoney(requestedAmount)}</p>
        </div>
        <div className="rounded-xl border border-border bg-card/70 p-3">
          <p className="text-[8px] font-mono font-bold uppercase tracking-[0.15em] text-muted-foreground mb-2">
            Recomendado
          </p>
          <p className="text-lg font-black font-mono tabular-nums text-emerald-400">{formatMoney(approvedAmount)}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card/70 p-3">
        <p className="mb-2 text-[8px] font-bold font-mono uppercase tracking-[0.15em] text-muted-foreground">
          Parecer do Comitê
        </p>
        <div className="space-y-1.5">
          {result.reasons.map((reason, index) => (
            <div key={`${reason}-${index}`} className="flex items-start gap-2">
              <ArrowRight className="mt-0.5 h-3 w-3 shrink-0 text-cyan-500/50" />
              <span className="text-[10px] font-mono text-secondary-foreground leading-relaxed">{reason}</span>
            </div>
          ))}
        </div>
      </div>

      {pending && (
        <div className="text-right">
          <p className="text-[9px] font-mono uppercase text-muted-foreground tracking-wider">Custo de Analise</p>
          <p className="text-sm font-bold font-mono tabular-nums text-amber-400">
            - {formatMoney(result.analysis_fee)}
          </p>
        </div>
      )}

      <ActionButton
        onClick={onFinalize}
        label={approved ? "Concluir Aprovação" : pending ? "Registrar Pendência" : "Encerrar como Negado"}
        icon={approved ? CheckCircle2 : pending ? Shield : XCircle}
        variant={approved ? "primary" : pending ? "warning" : "ghost"}
      />
    </motion.div>
  )
}

export function ProductOffersSection({
  client,
  products,
  selectedCrossSell,
  onToggle,
}: {
  client: Client
  products: Product[]
  selectedCrossSell: Set<number>
  onToggle: (productId: number) => void
}) {
  const requestedType = client.demand_type === "buy_card"
    ? "credit_card"
    : client.demand_type === "loan_request"
      ? "personal_loan"
      : client.demand_type === "open_account"
        ? "checking_account"
        : null
  const requestedProduct = requestedType
    ? products.find((product) => product.product_type === requestedType && product.is_active)
    : null

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4 }}
      className="space-y-3"
    >
      <SectionHeader label="Produtos Disponiveis & Limites" color="cyan" />

      {requestedProduct && (
        <div
          className="rounded-2xl border p-4"
          style={{
            backgroundColor: `${productTypeColors[requestedProduct.product_type] || "#10b981"}08`,
            borderColor: `${productTypeColors[requestedProduct.product_type] || "#10b981"}20`,
            boxShadow: `0 0 20px ${(productTypeColors[requestedProduct.product_type] || "#10b981")}08`,
          }}
        >
          <div className="mb-2 flex items-center gap-2">
            <span className="text-[10px] font-mono font-bold uppercase tracking-[0.12em]" style={{ color: productTypeColors[requestedProduct.product_type] || "#10b981" }}>
              Produto solicitado
            </span>
            <span className="ml-auto rounded px-2 py-0.5 text-[9px] font-mono font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/10">
              Aprovado
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-foreground font-mono">{requestedProduct.name}</p>
              <p className="text-[10px] text-muted-foreground font-mono">
                {PRODUCT_TYPE_LABELS[requestedProduct.product_type] || requestedProduct.product_type}
                {requestedProduct.interest_rate > 0 && ` | ${requestedProduct.interest_rate}% a.a.`}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[8px] font-mono uppercase tracking-wider text-muted-foreground">
                {getProductValueLabel(requestedProduct.product_type) || "Limite"}
              </p>
              <p className="text-lg font-black font-mono tabular-nums" style={{ color: productTypeColors[requestedProduct.product_type] || "#10b981" }}>
                {formatMoney(estimateCreditLimit(client, requestedProduct))}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-border bg-muted/60 p-3 dark:border-game-border dark:bg-white/[0.015]">
        <div className="mb-3 flex items-center gap-2">
          <Package className="w-3.5 h-3.5 text-cyan-400/60" />
          <span className="text-[9px] font-mono font-bold uppercase tracking-[0.12em] text-cyan-400/80">
            Esteira de oferta complementar
          </span>
        </div>
        <div className="space-y-1.5">
          {products
            .filter((product) => product.is_active && product.product_type !== requestedType)
            .map((product, index) => {
              const eligible = isProductEligible(client, product)
              const limit = eligible ? estimateCreditLimit(client, product) : 0
              const Icon = productTypeIcons[product.product_type] || Package
              const color = productTypeColors[product.product_type] || "#10b981"
              const isSelected = selectedCrossSell.has(product.id)

              return (
                <motion.button
                  key={product.id}
                  type="button"
                  disabled={!eligible}
                  onClick={() => eligible && onToggle(product.id)}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  whileHover={eligible ? { scale: 1.01 } : undefined}
                  whileTap={eligible ? { scale: 0.98 } : undefined}
                  transition={{ delay: 0.06 * index }}
                  className={`w-full flex items-center gap-3 rounded-xl border p-2.5 text-left transition-all ${
                    isSelected
                      ? "border-cyan-500/30 bg-cyan-500/10 ring-1 ring-cyan-500/20"
                      : eligible
                        ? "border-border bg-card/65 hover:bg-muted"
                        : "border-game-border-subtle bg-game-surface/50 opacity-50 cursor-not-allowed"
                  }`}
                >
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded" style={{ backgroundColor: isSelected ? `${color}25` : `${color}12` }}>
                    <Icon className="h-3.5 w-3.5" style={{ color: eligible ? color : "#52525b" }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className={`truncate text-[12px] font-bold font-mono ${eligible ? "text-foreground" : "text-muted-foreground"}`}>
                        {product.name}
                      </p>
                      {isSelected ? (
                        <CheckCircle2 className="w-3 h-3 text-cyan-400 shrink-0" />
                      ) : eligible ? (
                        <Unlock className="w-3 h-3 text-emerald-500/50 shrink-0" />
                      ) : (
                        <Lock className="w-3 h-3 text-muted-foreground/60 shrink-0" />
                      )}
                    </div>
                    <p className="mt-0.5 text-[9px] font-mono text-muted-foreground">
                      {PRODUCT_TYPE_LABELS[product.product_type] || product.product_type}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    {isSelected ? (
                      <span className="text-[9px] font-mono font-bold text-cyan-400 uppercase">Selecionado</span>
                    ) : eligible && limit > 0 ? (
                      <>
                        <p className="text-[8px] font-mono uppercase text-muted-foreground">
                          {getProductValueLabel(product.product_type)}
                        </p>
                        <p className="text-[12px] font-black font-mono tabular-nums" style={{ color }}>
                          {formatMoney(limit)}
                        </p>
                      </>
                    ) : (
                      <span className="text-[9px] font-mono font-bold text-red-400/60 uppercase">Inelegivel</span>
                    )}
                  </div>
                </motion.button>
              )
            })}
        </div>
      </div>
    </motion.div>
  )
}

export function OverridePanel({
  approved,
  loading,
  onOverride,
}: {
  approved: boolean
  loading: boolean
  onOverride: () => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.5 }}
      className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/10 dark:bg-amber-500/[0.03]"
    >
      <div className="mb-3 flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-400" />
        <span className="text-[10px] font-bold font-mono uppercase tracking-[0.12em] text-amber-400">
          Intervencao do Gestor
        </span>
      </div>
      <p className="mb-3 text-[11px] font-mono text-muted-foreground leading-relaxed">
        {approved
          ? "O sistema aprovou este cadastro. A reversao manual pode gerar perda de cliente e desgaste operacional."
          : "O sistema negou este cadastro. A aprovacao manual desloca o risco para a alcada do gestor."}
      </p>
      <ActionButton
        onClick={onOverride}
        label={approved ? "Negar Mesmo Assim" : "Aprovar Mesmo Assim"}
        icon={approved ? Ban : CheckCircle2}
        variant={approved ? "danger" : "warning"}
        loading={loading}
      />
    </motion.div>
  )
}
