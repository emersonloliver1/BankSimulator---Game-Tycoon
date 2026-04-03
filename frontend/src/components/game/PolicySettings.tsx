"use client"

import { useState, useEffect, useCallback } from "react"
import { motion } from "framer-motion"
import {
  Settings, Shield, DollarSign, FileCheck,
  CreditCard, Save, Check, Loader2, Building2,
} from "lucide-react"
import { api } from "@/lib/api"
import type { BankPolicy, PolicyPayload } from "@/lib/types"

interface PolicySettingsProps {
  sessionId: number
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatBRL(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0 })
}

function parseBRL(raw: string): number {
  const cleaned = raw.replace(/[^\d]/g, "")
  return cleaned === "" ? 0 : parseInt(cleaned, 10)
}

function scoreColor(score: number): string {
  if (score >= 700) return "#10b981"
  if (score >= 400) return "#f59e0b"
  return "#ef4444"
}

function scoreTextClass(score: number): string {
  if (score >= 700) return "text-emerald-400"
  if (score >= 400) return "text-amber-400"
  return "text-red-400"
}

const GRADE_CONFIG: { grade: string; label: string; range: string; color: string; border: string; bg: string }[] = [
  { grade: "A", label: "Grade A", range: "800+", color: "text-emerald-400", border: "border-emerald-500/20", bg: "bg-emerald-500/10" },
  { grade: "B", label: "Grade B", range: "650-799", color: "text-cyan-400", border: "border-cyan-500/20", bg: "bg-cyan-500/10" },
  { grade: "C", label: "Grade C", range: "500-649", color: "text-amber-400", border: "border-amber-500/20", bg: "bg-amber-500/10" },
  { grade: "D", label: "Grade D", range: "350-499", color: "text-orange-400", border: "border-orange-500/20", bg: "bg-orange-500/10" },
  { grade: "E", label: "Grade E", range: "0-349", color: "text-red-400", border: "border-red-500/20", bg: "bg-red-500/10" },
]

const PRODUCT_LABELS: Record<string, string> = {
  checking: "Conta Corrente",
  savings: "Poupanca",
  credit_card: "Cartao de Credito",
  personal_loan: "Credito Pessoal",
  payroll_loan: "Consignado",
}

// ---------------------------------------------------------------------------
// Default policy values (used if backend returns nothing yet)
// ---------------------------------------------------------------------------

const DEFAULT_POLICY: PolicyPayload = {
  min_score_checking: 0,
  min_score_savings: 0,
  min_score_credit_card: 450,
  min_score_personal_loan: 520,
  min_score_payroll_loan: 600,
  min_income_checking: 0,
  min_income_savings: 0,
  min_income_credit_card: 1200,
  min_income_personal_loan: 1800,
  min_income_payroll_loan: 2200,
  income_proof_policy: "above_threshold",
  income_proof_threshold: 5000,
  max_credit_score_a: 50000,
  max_credit_score_b: 30000,
  max_credit_score_c: 15000,
  max_credit_score_d: 5000,
  max_credit_score_e: 0,
  min_score_mortgage: 700,
  min_income_mortgage: 8000,
  min_score_working_capital: 600,
  min_income_working_capital: 15000,
  mortgage_down_payment_pct: 20,
  pension_admin_fee_pct: 2.0,
  late_fee_rate: 1.0,
  late_penalty_pct: 2.0,
  card_late_fee_rate: 1.5,
}

function toPolicyPayload(policy: BankPolicy): PolicyPayload {
  const { id, bank_id, ...rest } = policy
  void id
  void bank_id
  return rest
}

// ---------------------------------------------------------------------------
// Collection companies marketplace
// ---------------------------------------------------------------------------

interface CollectionCompany {
  name: string
  description: string
  specialty: string
  monthlyCost: number
  efficiency: number  // 0.3 to 0.9
  tier: 'basic' | 'standard' | 'premium'
}

const COLLECTION_COMPANIES: CollectionCompany[] = [
  {
    name: "CobraCerta Assessoria",
    description: "Empresa popular com atendimento automatizado por SMS e ligacoes. Boa para carteiras pequenas.",
    specialty: "Alto volume, baixo custo",
    monthlyCost: 3000,
    efficiency: 0.4,
    tier: 'basic',
  },
  {
    name: "Realiza Cobrancas",
    description: "Assessoria com equipe dedicada e negociadores experientes. Equilibrio entre custo e resultado.",
    specialty: "Renegociacao especializada",
    monthlyCost: 6500,
    efficiency: 0.6,
    tier: 'standard',
  },
  {
    name: "Recupera+ Partners",
    description: "Boutique premium com abordagem personalizada. Analise de perfil do devedor e estrategias sob medida.",
    specialty: "Alta recuperacao, clientes VIP",
    monthlyCost: 12000,
    efficiency: 0.8,
    tier: 'premium',
  },
  {
    name: "DataCob Analytics",
    description: "Fintech de cobranca com IA e machine learning. Prioriza devedores com maior probabilidade de pagamento.",
    specialty: "Tecnologia e dados",
    monthlyCost: 9000,
    efficiency: 0.7,
    tier: 'standard',
  },
]

const TIER_CONFIG = {
  basic: { label: "BASICO", bg: "bg-zinc-500/15", text: "text-zinc-400", border: "border-zinc-500/30", barColor: "#71717a" },
  standard: { label: "PADRAO", bg: "bg-cyan-500/15", text: "text-cyan-400", border: "border-cyan-500/30", barColor: "#22d3ee" },
  premium: { label: "PREMIUM", bg: "bg-amber-500/15", text: "text-amber-400", border: "border-amber-500/30", barColor: "#f59e0b" },
}

// ---------------------------------------------------------------------------
// Inline sub-components
// ---------------------------------------------------------------------------

function SectionHeader({ icon: Icon, label, color }: { icon: typeof Settings; label: string; color: string }) {
  return (
    <div className="flex items-center gap-2.5 mb-4">
      <div className={`w-8 h-8 rounded-lg ${color} flex items-center justify-center`}>
        <Icon className="w-4 h-4" />
      </div>
      <h3 className="text-sm font-black uppercase tracking-[0.12em] text-secondary-foreground">{label}</h3>
    </div>
  )
}

function ScoreSlider({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (v: number) => void
}) {
  const pct = (value / 1000) * 100
  const color = scoreColor(value)

  return (
    <div className="p-3 rounded-xl bg-game-surface border border-game-border hover:bg-game-surface-hover transition-colors">
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-xs font-semibold text-muted-foreground">{label}</span>
        <span className={`text-sm font-mono font-black tabular-nums ${scoreTextClass(value)}`}>{value}</span>
      </div>
      <div className="relative group">
        <div className="h-2 rounded-full bg-game-track overflow-hidden">
          <motion.div
            className="h-full rounded-full"
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.2 }}
            style={{ background: `linear-gradient(90deg, ${color}88, ${color})` }}
          />
        </div>
        <input
          type="range"
          min={0}
          max={1000}
          step={10}
          value={value}
          onChange={(e) => onChange(parseInt(e.target.value, 10))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        {/* Thumb indicator */}
        <motion.div
          className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 shadow-lg pointer-events-none"
          animate={{ left: `calc(${pct}% - 8px)` }}
          transition={{ duration: 0.2 }}
          style={{
            borderColor: color,
            background: "var(--card)",
            boxShadow: `0 0 8px ${color}50`,
          }}
        />
      </div>
      {/* Range markers */}
      <div className="flex justify-between mt-1">
        <span className="text-[8px] text-muted-foreground/60 font-mono">0</span>
        <span className="text-[8px] text-muted-foreground/60 font-mono">500</span>
        <span className="text-[8px] text-muted-foreground/60 font-mono">1000</span>
      </div>
    </div>
  )
}

function MoneyInput({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (v: number) => void
}) {
  const [focused, setFocused] = useState(false)
  const [raw, setRaw] = useState(formatBRL(value))

  return (
    <div className="p-3 rounded-xl bg-game-surface border border-game-border hover:bg-game-surface-hover transition-colors">
      <label className="text-xs font-semibold text-muted-foreground block mb-2">{label}</label>
      <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-all ${
        focused
          ? "border-emerald-500/40 bg-emerald-500/[0.04] shadow-[0_0_12px_rgba(16,185,129,0.08)]"
          : "border-game-border bg-game-surface"
      }`}>
        <DollarSign className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
        <input
          type="text"
          value={focused ? raw : formatBRL(value)}
          onChange={(e) => {
            setRaw(e.target.value)
            onChange(parseBRL(e.target.value))
          }}
          onFocus={() => {
            setFocused(true)
            setRaw(value.toString())
          }}
          onBlur={() => {
            setFocused(false)
            setRaw(formatBRL(value))
          }}
          className="flex-1 bg-transparent text-sm font-mono font-bold text-foreground outline-none tabular-nums placeholder-muted-foreground"
          placeholder="R$ 0"
        />
      </div>
    </div>
  )
}

function RadioOption({
  label,
  selected,
  onClick,
}: {
  label: string
  selected: boolean
  onClick: () => void
}) {
  return (
    <motion.button
      whileHover={{ scale: 1.01 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={`flex items-center gap-3 p-3 rounded-xl border transition-all w-full text-left ${
        selected
          ? "border-emerald-500/30 bg-emerald-500/[0.06] shadow-[0_0_16px_rgba(16,185,129,0.06)]"
          : "border-game-border bg-game-surface hover:bg-game-surface-hover"
      }`}
    >
      <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
        selected ? "border-emerald-400" : "border-border"
      }`}>
        {selected && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="w-2 h-2 rounded-full bg-emerald-400"
          />
        )}
      </div>
      <span className={`text-sm font-semibold ${selected ? "text-emerald-300" : "text-muted-foreground"}`}>{label}</span>
    </motion.button>
  )
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export default function PolicySettings({ sessionId }: PolicySettingsProps) {
  const [policy, setPolicy] = useState<BankPolicy | null>(null)
  const [draft, setDraft] = useState<PolicyPayload>(DEFAULT_POLICY)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Collection department state
  const [collectionActive, setCollectionActive] = useState(false)
  const [collectionCost, setCollectionCost] = useState(0)
  const [collectionCompanyName, setCollectionCompanyName] = useState<string | null>(null)
  const [collectionEfficiency, setCollectionEfficiency] = useState(0.5)
  const [togglingCollection, setTogglingCollection] = useState(false)

  // Load from backend
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      api.getPolicy(sessionId).catch(() => null),
      api.getCollectionDeptStatus(sessionId).catch(() => null),
    ]).then(([policyData, collectionData]) => {
      if (cancelled) return
      if (policyData) {
        setPolicy(policyData)
        setDraft(toPolicyPayload(policyData))
      } else {
        setDraft({ ...DEFAULT_POLICY })
      }
      if (collectionData) {
        setCollectionActive(collectionData.active)
        setCollectionCost(collectionData.monthly_cost)
        setCollectionCompanyName(collectionData.company_name ?? null)
        setCollectionEfficiency(collectionData.efficiency ?? 0.5)
      }
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => { cancelled = true }
  }, [sessionId])

  // Dirty tracking
  const isDirty = useCallback(() => {
    if (!policy) return true // no saved policy yet → treat as dirty
    return JSON.stringify(toPolicyPayload(policy)) !== JSON.stringify(draft)
  }, [policy, draft])

  // Updater helper
  const update = useCallback(<K extends keyof PolicyPayload>(
    key: K,
    value: PolicyPayload[K],
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }))
    setSaved(false)
  }, [])

  // Save
  const handleSave = useCallback(async () => {
    setSaving(true)
    setError(null)
    try {
      const updated = await api.updatePolicy(sessionId, draft)
      setPolicy(updated)
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } catch (error) {
      setError(error instanceof Error ? error.message : "Erro ao salvar politicas")
    } finally {
      setSaving(false)
    }
  }, [sessionId, draft])

  type CreditLimitKey = Extract<keyof PolicyPayload, `max_credit_score_${string}`>

  // Animation
  const container = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.06 } },
  }
  const item = {
    hidden: { opacity: 0, y: 12 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: "easeOut" as const } },
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 text-muted-foreground animate-spin" />
      </div>
    )
  }

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="visible"
      className="space-y-6 pb-8"
    >
      {/* Page title */}
      <motion.div variants={item} className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
          <Settings className="w-5 h-5 text-emerald-400" />
        </div>
        <div>
          <h2 className="text-lg font-black text-foreground tracking-tight">Politicas do Banco</h2>
          <p className="text-xs text-muted-foreground">Configure as regras de aprovacao e limites</p>
        </div>
      </motion.div>

      {/* ── Section 1: Score Minimo por Produto ── */}
      <motion.section variants={item} className="p-5 rounded-2xl bg-card/60 border border-game-border">
        <SectionHeader icon={Shield} label="Score Minimo por Produto" color="bg-emerald-500/15 text-emerald-400" />
        <div className="space-y-3">
          <ScoreSlider label={PRODUCT_LABELS.checking} value={draft.min_score_checking} onChange={(v) => update("min_score_checking", v)} />
          <ScoreSlider label={PRODUCT_LABELS.savings} value={draft.min_score_savings} onChange={(v) => update("min_score_savings", v)} />
          <ScoreSlider label={PRODUCT_LABELS.credit_card} value={draft.min_score_credit_card} onChange={(v) => update("min_score_credit_card", v)} />
          <ScoreSlider label={PRODUCT_LABELS.personal_loan} value={draft.min_score_personal_loan} onChange={(v) => update("min_score_personal_loan", v)} />
          <ScoreSlider label={PRODUCT_LABELS.payroll_loan} value={draft.min_score_payroll_loan} onChange={(v) => update("min_score_payroll_loan", v)} />
        </div>
      </motion.section>

      {/* ── Section 2: Renda Minima por Produto ── */}
      <motion.section variants={item} className="p-5 rounded-2xl bg-card/60 border border-game-border">
        <SectionHeader icon={DollarSign} label="Renda Minima por Produto" color="bg-cyan-500/15 text-cyan-400" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <MoneyInput label={PRODUCT_LABELS.checking} value={draft.min_income_checking} onChange={(v) => update("min_income_checking", v)} />
          <MoneyInput label={PRODUCT_LABELS.savings} value={draft.min_income_savings} onChange={(v) => update("min_income_savings", v)} />
          <MoneyInput label={PRODUCT_LABELS.credit_card} value={draft.min_income_credit_card} onChange={(v) => update("min_income_credit_card", v)} />
          <MoneyInput label={PRODUCT_LABELS.personal_loan} value={draft.min_income_personal_loan} onChange={(v) => update("min_income_personal_loan", v)} />
          <MoneyInput label={PRODUCT_LABELS.payroll_loan} value={draft.min_income_payroll_loan} onChange={(v) => update("min_income_payroll_loan", v)} />
        </div>
      </motion.section>

      {/* ── Section 3: Comprovante de Renda ── */}
      <motion.section variants={item} className="p-5 rounded-2xl bg-card/60 border border-game-border">
        <SectionHeader icon={FileCheck} label="Comprovante de Renda" color="bg-amber-500/15 text-amber-400" />
        <div className="space-y-2">
          <RadioOption
            label="Sempre exigir"
            selected={draft.income_proof_policy === "always"}
            onClick={() => update("income_proof_policy", "always")}
          />
          <RadioOption
            label="Nunca exigir"
            selected={draft.income_proof_policy === "never"}
            onClick={() => update("income_proof_policy", "never")}
          />
          <div className="space-y-2">
            <RadioOption
              label="Acima de um valor"
              selected={draft.income_proof_policy === "above_threshold"}
              onClick={() => update("income_proof_policy", "above_threshold")}
            />
            {draft.income_proof_policy === "above_threshold" && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="ml-7"
              >
                <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-all border-amber-500/20 bg-amber-500/[0.04]`}>
                  <span className="text-xs text-muted-foreground">Acima de</span>
                  <DollarSign className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                  <input
                    type="text"
                    value={formatBRL(draft.income_proof_threshold)}
                    onChange={(e) => update("income_proof_threshold", parseBRL(e.target.value))}
                    className="flex-1 bg-transparent text-sm font-mono font-bold text-amber-300 outline-none tabular-nums"
                  />
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </motion.section>

      {/* ── Section 4: Limites de Credito por Faixa ── */}
      <motion.section variants={item} className="p-5 rounded-2xl bg-card/60 border border-game-border">
        <SectionHeader icon={CreditCard} label="Limites de Credito por Faixa" color="bg-violet-500/15 text-violet-400" />
        <div className="space-y-3">
          {GRADE_CONFIG.map(({ grade, label, range, color, border, bg }) => {
            const key = `max_credit_score_${grade.toLowerCase()}` as CreditLimitKey
            const value = draft[key]

            return (
              <div
                key={grade}
                className={`p-3 rounded-xl bg-game-surface border ${border} hover:bg-game-surface-hover transition-colors space-y-2.5`}
              >
                {/* Row 1: Badge + Grade info */}
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center flex-shrink-0`}>
                    <span className={`text-sm font-black ${color}`}>{grade}</span>
                  </div>
                  <div className="min-w-0">
                    <p className={`text-xs font-bold ${color}`}>{label}</p>
                    <p className="text-[10px] text-muted-foreground font-mono">Score {range}</p>
                  </div>
                </div>
                {/* Row 2: Money input full width */}
                <div className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border ${border} bg-game-overlay/30`}>
                  <span className="text-[10px] text-muted-foreground font-bold">R$</span>
                  <input
                    type="text"
                    value={value.toLocaleString("pt-BR")}
                    onChange={(e) => {
                      const parsed = parseBRL(e.target.value)
                      update(key, parsed)
                    }}
                    className={`flex-1 bg-transparent text-sm font-mono font-black ${color} outline-none tabular-nums text-right`}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </motion.section>

      {/* ── Section 5: Taxas de Mora e Multa ── */}
      <motion.section variants={item} className="p-5 rounded-2xl bg-card/60 border border-game-border">
        <SectionHeader icon={DollarSign} label="Taxas de Mora e Multa" color="bg-orange-500/15 text-orange-400" />
        <div className="space-y-3">
          {/* Loan late fee rate */}
          <div className="p-3 rounded-xl bg-game-surface border border-game-border hover:bg-game-surface-hover transition-colors">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-semibold text-muted-foreground">Juros de Mora (Emprestimos)</span>
              <span className="text-sm font-mono font-black tabular-nums text-orange-400">{draft.late_fee_rate.toFixed(1)}% a.m.</span>
            </div>
            <div className="relative group">
              <div className="h-2 rounded-full bg-game-track overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  animate={{ width: `${((draft.late_fee_rate - 0.5) / 2.5) * 100}%` }}
                  transition={{ duration: 0.2 }}
                  style={{ background: `linear-gradient(90deg, #f9731688, #f97316)` }}
                />
              </div>
              <input
                type="range"
                min={0.5}
                max={3.0}
                step={0.1}
                value={draft.late_fee_rate}
                onChange={(e) => update("late_fee_rate", parseFloat(e.target.value))}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <motion.div
                className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 shadow-lg pointer-events-none"
                animate={{ left: `calc(${((draft.late_fee_rate - 0.5) / 2.5) * 100}% - 8px)` }}
                transition={{ duration: 0.2 }}
                style={{ borderColor: "#f97316", background: "var(--card)", boxShadow: "0 0 8px #f9731650" }}
              />
            </div>
            <div className="flex justify-between mt-1">
              <span className="text-[8px] text-muted-foreground/60 font-mono">0.5%</span>
              <span className="text-[8px] text-muted-foreground/60 font-mono">3.0%</span>
            </div>
          </div>

          {/* Late penalty percentage */}
          <div className="p-3 rounded-xl bg-game-surface border border-game-border hover:bg-game-surface-hover transition-colors">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-semibold text-muted-foreground">Multa por Atraso</span>
              <span className="text-sm font-mono font-black tabular-nums text-orange-400">{draft.late_penalty_pct.toFixed(1)}%</span>
            </div>
            <div className="relative group">
              <div className="h-2 rounded-full bg-game-track overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  animate={{ width: `${(draft.late_penalty_pct / 5) * 100}%` }}
                  transition={{ duration: 0.2 }}
                  style={{ background: `linear-gradient(90deg, #f9731688, #f97316)` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={5}
                step={0.5}
                value={draft.late_penalty_pct}
                onChange={(e) => update("late_penalty_pct", parseFloat(e.target.value))}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <motion.div
                className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 shadow-lg pointer-events-none"
                animate={{ left: `calc(${(draft.late_penalty_pct / 5) * 100}% - 8px)` }}
                transition={{ duration: 0.2 }}
                style={{ borderColor: "#f97316", background: "var(--card)", boxShadow: "0 0 8px #f9731650" }}
              />
            </div>
            <div className="flex justify-between mt-1">
              <span className="text-[8px] text-muted-foreground/60 font-mono">0%</span>
              <span className="text-[8px] text-muted-foreground/60 font-mono">5%</span>
            </div>
          </div>

          {/* Card late fee rate */}
          <div className="p-3 rounded-xl bg-game-surface border border-game-border hover:bg-game-surface-hover transition-colors">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-semibold text-muted-foreground">Juros de Mora (Cartoes)</span>
              <span className="text-sm font-mono font-black tabular-nums text-orange-400">{draft.card_late_fee_rate.toFixed(1)}% a.m.</span>
            </div>
            <div className="relative group">
              <div className="h-2 rounded-full bg-game-track overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  animate={{ width: `${((draft.card_late_fee_rate - 0.5) / 4.5) * 100}%` }}
                  transition={{ duration: 0.2 }}
                  style={{ background: `linear-gradient(90deg, #f9731688, #f97316)` }}
                />
              </div>
              <input
                type="range"
                min={0.5}
                max={5.0}
                step={0.1}
                value={draft.card_late_fee_rate}
                onChange={(e) => update("card_late_fee_rate", parseFloat(e.target.value))}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <motion.div
                className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 shadow-lg pointer-events-none"
                animate={{ left: `calc(${((draft.card_late_fee_rate - 0.5) / 4.5) * 100}% - 8px)` }}
                transition={{ duration: 0.2 }}
                style={{ borderColor: "#f97316", background: "var(--card)", boxShadow: "0 0 8px #f9731650" }}
              />
            </div>
            <div className="flex justify-between mt-1">
              <span className="text-[8px] text-muted-foreground/60 font-mono">0.5%</span>
              <span className="text-[8px] text-muted-foreground/60 font-mono">5.0%</span>
            </div>
          </div>

          {/* Warning for high rates */}
          {(draft.late_fee_rate > 2.0 || draft.card_late_fee_rate > 3.0 || draft.late_penalty_pct > 3.0) && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20"
            >
              <p className="text-[10px] text-amber-400 font-semibold leading-relaxed">
                Taxas elevadas reduzem a satisfacao dos clientes e aumentam a probabilidade de inadimplencia.
              </p>
            </motion.div>
          )}
        </div>
      </motion.section>

      {/* ── Section 6: Assessorias de Cobranca (Marketplace) ── */}
      <motion.section variants={item} className="p-5 rounded-2xl bg-card/60 border border-game-border">
        <SectionHeader icon={Building2} label="Assessorias de Cobranca" color="bg-rose-500/15 text-rose-400" />

        {!collectionActive ? (
          /* ── Marketplace: nenhuma empresa contratada ── */
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground -mt-1 mb-2">
              Contrate uma assessoria para gerenciar inadimplentes automaticamente
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {COLLECTION_COMPANIES.map((company) => {
                const tier = TIER_CONFIG[company.tier]
                const effPct = Math.round(company.efficiency * 100)

                return (
                  <motion.div
                    key={company.name}
                    whileHover={{ scale: 1.01 }}
                    className={`relative p-4 rounded-xl bg-game-surface border border-game-border hover:bg-game-surface-hover transition-colors flex flex-col gap-3`}
                  >
                    {/* Tier badge */}
                    <span className={`absolute top-3 right-3 text-[9px] font-black tracking-widest px-2 py-0.5 rounded-md ${tier.bg} ${tier.text} ${tier.border} border`}>
                      {tier.label}
                    </span>

                    {/* Name */}
                    <div>
                      <p className="text-sm font-bold text-foreground pr-16">{company.name}</p>
                      <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">{company.description}</p>
                    </div>

                    {/* Specialty tag */}
                    <span className="inline-block self-start text-[10px] font-semibold px-2 py-0.5 rounded-md bg-game-overlay/40 border border-game-border text-muted-foreground">
                      {company.specialty}
                    </span>

                    {/* Cost */}
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-lg font-black text-foreground tabular-nums">{formatBRL(company.monthlyCost)}</span>
                      <span className="text-[10px] text-muted-foreground font-semibold">/mes</span>
                    </div>

                    {/* Efficiency bar */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-semibold text-muted-foreground">Eficiencia</span>
                        <span className={`text-xs font-mono font-black tabular-nums ${tier.text}`}>{effPct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-game-track overflow-hidden">
                        <motion.div
                          className="h-full rounded-full"
                          initial={{ width: 0 }}
                          animate={{ width: `${effPct}%` }}
                          transition={{ duration: 0.6, ease: "easeOut" }}
                          style={{ background: `linear-gradient(90deg, ${tier.barColor}88, ${tier.barColor})` }}
                        />
                      </div>
                    </div>

                    {/* Contratar button */}
                    <motion.button
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      disabled={togglingCollection}
                      onClick={async () => {
                        setTogglingCollection(true)
                        try {
                          const result = await api.toggleCollectionDept(
                            sessionId, true, company.name, company.monthlyCost, company.efficiency,
                          )
                          setCollectionActive(result.active)
                          setCollectionCost(result.monthly_cost)
                          setCollectionCompanyName(result.company_name)
                          setCollectionEfficiency(result.efficiency)
                        } catch (err) {
                          setError(err instanceof Error ? err.message : "Erro ao contratar assessoria")
                        } finally {
                          setTogglingCollection(false)
                        }
                      }}
                      className={`mt-auto w-full py-2 rounded-lg text-xs font-bold transition-all border ${
                        togglingCollection
                          ? "bg-game-surface border-game-border text-muted-foreground cursor-not-allowed opacity-50"
                          : `${tier.bg} ${tier.border} ${tier.text} hover:brightness-125 cursor-pointer`
                      }`}
                    >
                      {togglingCollection ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin mx-auto" />
                      ) : (
                        "Contratar"
                      )}
                    </motion.button>
                  </motion.div>
                )
              })}
            </div>

            {/* Hint */}
            <div className="px-3 py-2 rounded-lg bg-game-overlay/20 border border-game-border/50">
              <p className="text-[10px] text-muted-foreground leading-relaxed">
                Sem assessoria contratada, voce deve gerenciar inadimplentes manualmente pela aba Carteira.
                Acoes disponiveis: Cobrar, Renegociar ou Dar baixa.
              </p>
            </div>
          </div>
        ) : (
          /* ── Contrato ativo ── */
          (() => {
            const activeCompany = COLLECTION_COMPANIES.find((c) => c.name === collectionCompanyName)
            const tier = activeCompany ? TIER_CONFIG[activeCompany.tier] : TIER_CONFIG.standard
            const effPct = Math.round(collectionEfficiency * 100)

            return (
              <div className="space-y-4">
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`p-5 rounded-xl bg-game-surface border-2 ${tier.border} relative overflow-hidden`}
                >
                  {/* Decorative glow */}
                  <div
                    className="absolute inset-0 opacity-[0.04] pointer-events-none"
                    style={{ background: `radial-gradient(ellipse at top right, ${tier.barColor}, transparent 60%)` }}
                  />

                  <div className="relative space-y-4">
                    {/* Header */}
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`text-[9px] font-black tracking-widest px-2 py-0.5 rounded-md ${tier.bg} ${tier.text} ${tier.border} border`}>
                            {tier.label}
                          </span>
                          <span className="text-[9px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-md">
                            CONTRATO ATIVO
                          </span>
                        </div>
                        <p className="text-base font-black text-foreground mt-2">
                          {collectionCompanyName || "Assessoria Contratada"}
                        </p>
                      </div>
                      <Building2 className={`w-8 h-8 ${tier.text} opacity-40 flex-shrink-0`} />
                    </div>

                    {/* Description */}
                    {activeCompany && (
                      <p className="text-[11px] text-muted-foreground leading-relaxed">
                        {activeCompany.description}
                      </p>
                    )}

                    {/* Specialty */}
                    {activeCompany && (
                      <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-md bg-game-overlay/40 border border-game-border text-muted-foreground">
                        {activeCompany.specialty}
                      </span>
                    )}

                    {/* Stats row */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3 rounded-lg bg-game-overlay/30 border border-game-border">
                        <p className="text-[10px] text-muted-foreground font-semibold mb-0.5">Custo Mensal</p>
                        <p className="text-sm font-black text-foreground tabular-nums">{formatBRL(collectionCost)}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-game-overlay/30 border border-game-border">
                        <p className="text-[10px] text-muted-foreground font-semibold mb-1">Eficiencia: {effPct}%</p>
                        <div className="h-2 rounded-full bg-game-track overflow-hidden">
                          <motion.div
                            className="h-full rounded-full"
                            initial={{ width: 0 }}
                            animate={{ width: `${effPct}%` }}
                            transition={{ duration: 0.6, ease: "easeOut" }}
                            style={{ background: `linear-gradient(90deg, ${tier.barColor}88, ${tier.barColor})` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Info text */}
                    <div className="px-3 py-2 rounded-lg bg-game-overlay/20 border border-game-border/50">
                      <p className="text-[10px] text-muted-foreground leading-relaxed">
                        A assessoria cobra clientes inadimplentes automaticamente, tenta renegociar atrasos e faz write-off
                        apenas apos 4 parcelas perdidas. Custo mensal deduzido no fim de cada dia.
                      </p>
                    </div>

                    {/* Cancel button */}
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      disabled={togglingCollection}
                      onClick={async () => {
                        setTogglingCollection(true)
                        try {
                          const result = await api.toggleCollectionDept(sessionId, false)
                          setCollectionActive(result.active)
                          setCollectionCost(result.monthly_cost)
                          setCollectionCompanyName(result.company_name)
                          setCollectionEfficiency(result.efficiency)
                        } catch (err) {
                          setError(err instanceof Error ? err.message : "Erro ao cancelar contrato")
                        } finally {
                          setTogglingCollection(false)
                        }
                      }}
                      className={`w-full py-2.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                        togglingCollection
                          ? "bg-game-surface border-game-border text-muted-foreground opacity-50 cursor-not-allowed"
                          : "bg-red-500/10 border-red-500/20 text-red-400 hover:bg-red-500/15 hover:border-red-500/30"
                      }`}
                    >
                      {togglingCollection ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin mx-auto" />
                      ) : (
                        "Cancelar Contrato"
                      )}
                    </motion.button>
                  </div>
                </motion.div>
              </div>
            )
          })()
        )}
      </motion.section>

      {/* ── Error message ── */}
      {error && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm font-semibold text-center"
        >
          {error}
        </motion.div>
      )}

      {/* ── Save Button ── */}
      <motion.div variants={item} className="flex justify-end">
        <motion.button
          whileHover={isDirty() && !saving ? { scale: 1.03 } : {}}
          whileTap={isDirty() && !saving ? { scale: 0.97 } : {}}
          onClick={handleSave}
          disabled={!isDirty() || saving}
          className={`flex items-center gap-2.5 px-6 py-3 rounded-xl font-bold text-sm transition-all ${
            saved
              ? "bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 shadow-lg shadow-emerald-900/20"
              : isDirty() && !saving
              ? "bg-emerald-500/15 border border-emerald-500/25 text-emerald-300 hover:bg-emerald-500/25 hover:shadow-lg hover:shadow-emerald-900/20 cursor-pointer"
              : "bg-game-surface border border-game-border text-muted-foreground cursor-not-allowed"
          }`}
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : saved ? (
            <motion.div initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring" }}>
              <Check className="w-4 h-4" />
            </motion.div>
          ) : (
            <Save className="w-4 h-4" />
          )}
          {saving ? "Salvando..." : saved ? "Salvo!" : "Salvar Politicas"}
        </motion.button>
      </motion.div>
    </motion.div>
  )
}
