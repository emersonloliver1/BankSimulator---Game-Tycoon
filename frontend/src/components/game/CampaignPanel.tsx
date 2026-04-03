"use client"

import { useEffect, useState, useCallback } from "react"
import { motion } from "framer-motion"
import {
  Megaphone,
  TrendingUp,
  DollarSign,
  Clock,
  Users,
  XCircle,
  Loader2,
  Zap,
} from "lucide-react"
import { api } from "@/lib/api"
import { useGameStore } from "@/lib/store"
import type { Campaign, CampaignCreateRequest } from "@/lib/types"

function fmt(v: number) {
  if (v >= 1e6) return "R$ " + (v / 1e6).toFixed(1) + "M"
  if (v >= 1e3) return "R$ " + (v / 1e3).toFixed(1) + "K"
  return "R$ " + v.toFixed(0)
}

const PRODUCT_LABELS: Record<string, string> = {
  personal_loan: "Emprestimo Pessoal",
  payroll_loan: "Consignado",
  credit_card: "Cartao de Credito",
  insurance: "Seguros",
  cdb: "CDB",
  pension: "Previdencia",
  mortgage: "Financiamento",
  account: "Conta Corrente",
}

const PRODUCT_OPTIONS = [
  "personal_loan",
  "payroll_loan",
  "credit_card",
  "insurance",
  "cdb",
  "pension",
  "mortgage",
  "account",
] as const

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  active: { label: "Ativa", color: "text-emerald-400" },
  completed: { label: "Concluida", color: "text-sky-400" },
  cancelled: { label: "Cancelada", color: "text-red-400" },
}

// ── Active Campaign View ──────────────────────────────────

function ActiveCampaignView({
  campaign,
  onCancel,
}: {
  campaign: Campaign
  onCancel: () => void
}) {
  const [cancelling, setCancelling] = useState(false)
  const progress =
    campaign.duration_days > 0
      ? ((campaign.duration_days - campaign.days_remaining) / campaign.duration_days) * 100
      : 100

  const roi =
    campaign.results.cost_total > 0
      ? ((campaign.results.revenue_generated - campaign.results.cost_total) /
          campaign.results.cost_total) *
        100
      : 0

  const statusConfig = STATUS_CONFIG[campaign.status] ?? { label: campaign.status, color: "text-muted-foreground" }

  const handleCancel = useCallback(async () => {
    setCancelling(true)
    await onCancel()
    setCancelling(false)
  }, [onCancel])

  return (
    <div className="space-y-4">
      {/* Campaign Header */}
      <motion.div
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-4 rounded-xl bg-gradient-to-br from-pink-500/10 to-transparent border border-pink-500/15"
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-pink-400" />
            <span className="text-sm font-black text-foreground">{campaign.name}</span>
          </div>
          <span className={`text-[10px] font-bold uppercase ${statusConfig.color}`}>
            {statusConfig.label}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 text-[11px]">
          <div>
            <span className="text-muted-foreground">Produto</span>
            <p className="font-bold text-foreground">
              {PRODUCT_LABELS[campaign.product_type] ?? campaign.product_type}
            </p>
          </div>
          <div>
            <span className="text-muted-foreground">Bonus</span>
            <p className="font-bold text-foreground">{campaign.bonus_description}</p>
          </div>
          <div>
            <span className="text-muted-foreground">Custo/dia</span>
            <p className="font-bold text-amber-400">{fmt(campaign.marketing_cost)}</p>
          </div>
          <div>
            <span className="text-muted-foreground">Multiplicador</span>
            <p className="font-bold text-emerald-400">{campaign.demand_multiplier.toFixed(1)}x</p>
          </div>
        </div>
      </motion.div>

      {/* Progress */}
      <div className="p-4 rounded-xl bg-game-surface border border-game-border">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground">
              Progresso
            </span>
          </div>
          <span className="text-[10px] font-mono font-bold text-muted-foreground">
            {campaign.days_remaining} dias restantes
          </span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-game-track overflow-hidden">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-pink-500 to-pink-400"
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          />
        </div>
      </div>

      {/* Results */}
      <div className="p-4 rounded-xl bg-game-surface border border-game-border">
        <h4 className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground mb-3">
          Resultados Parciais
        </h4>
        <div className="grid grid-cols-3 gap-3">
          <div className="text-center">
            <Users className="w-4 h-4 text-sky-400 mx-auto mb-1" />
            <p className="text-lg font-black text-foreground tabular-nums">
              {campaign.results.clients_attracted}
            </p>
            <p className="text-[9px] text-muted-foreground">Clientes</p>
          </div>
          <div className="text-center">
            <DollarSign className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
            <p className="text-lg font-black text-emerald-400 tabular-nums">
              {fmt(campaign.results.revenue_generated)}
            </p>
            <p className="text-[9px] text-muted-foreground">Receita</p>
          </div>
          <div className="text-center">
            <TrendingUp className="w-4 h-4 text-amber-400 mx-auto mb-1" />
            <p className="text-lg font-black text-amber-400 tabular-nums">
              {fmt(campaign.results.cost_total)}
            </p>
            <p className="text-[9px] text-muted-foreground">Custo Total</p>
          </div>
        </div>

        {/* ROI */}
        <div className="mt-3 pt-3 border-t border-game-border flex items-center justify-between">
          <span className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground">
            ROI
          </span>
          <span
            className={`text-sm font-black tabular-nums ${
              roi >= 0 ? "text-emerald-400" : "text-red-400"
            }`}
          >
            {roi >= 0 ? "+" : ""}
            {roi.toFixed(1)}%
          </span>
        </div>
      </div>

      {/* Cancel */}
      {campaign.status === "active" && (
        <motion.button
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.99 }}
          onClick={handleCancel}
          disabled={cancelling}
          className="w-full py-2.5 rounded-xl border border-red-500/25 bg-red-500/[0.06] text-red-400 hover:bg-red-500/[0.12] transition-all text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2"
        >
          {cancelling ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <XCircle className="w-3.5 h-3.5" />
          )}
          Cancelar Campanha
        </motion.button>
      )}
    </div>
  )
}

// ── Create Campaign Form ──────────────────────────────────

function CreateCampaignForm({ onCreate }: { onCreate: (data: CampaignCreateRequest) => Promise<void> }) {
  const [name, setName] = useState("")
  const [productType, setProductType] = useState<string>("personal_loan")
  const [bonusDescription, setBonusDescription] = useState("")
  const [marketingCost, setMarketingCost] = useState(10000)
  const [demandMultiplier, setDemandMultiplier] = useState(1.5)
  const [durationDays, setDurationDays] = useState(5)
  const [creating, setCreating] = useState(false)

  const totalCost = marketingCost * durationDays

  const handleCreate = useCallback(async () => {
    if (!name.trim() || !bonusDescription.trim()) return
    setCreating(true)
    await onCreate({
      name: name.trim(),
      product_type: productType,
      bonus_description: bonusDescription.trim(),
      marketing_cost: marketingCost,
      demand_multiplier: demandMultiplier,
      duration_days: durationDays,
    })
    setCreating(false)
  }, [name, productType, bonusDescription, marketingCost, demandMultiplier, durationDays, onCreate])

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl bg-game-surface border border-game-border text-center">
        <Megaphone className="w-8 h-8 text-pink-400 mx-auto mb-2 opacity-60" />
        <p className="text-xs text-muted-foreground">
          Nenhuma campanha ativa. Crie uma para atrair mais clientes!
        </p>
      </div>

      {/* Form */}
      <div className="space-y-3">
        {/* Name */}
        <div>
          <label className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground block mb-1">
            Nome da Campanha
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Super Taxa Zero"
            className="w-full px-3 py-2 rounded-lg bg-game-surface border border-game-border text-sm text-foreground placeholder-muted-foreground/40 focus:outline-none focus:border-pink-500/40"
          />
        </div>

        {/* Product Type */}
        <div>
          <label className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground block mb-1">
            Produto
          </label>
          <select
            value={productType}
            onChange={(e) => setProductType(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-game-surface border border-game-border text-sm text-foreground focus:outline-none focus:border-pink-500/40"
          >
            {PRODUCT_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {PRODUCT_LABELS[opt]}
              </option>
            ))}
          </select>
        </div>

        {/* Bonus Description */}
        <div>
          <label className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground block mb-1">
            Descricao do Bonus
          </label>
          <input
            type="text"
            value={bonusDescription}
            onChange={(e) => setBonusDescription(e.target.value)}
            placeholder="Ex: Taxa reduzida por 6 meses"
            className="w-full px-3 py-2 rounded-lg bg-game-surface border border-game-border text-sm text-foreground placeholder-muted-foreground/40 focus:outline-none focus:border-pink-500/40"
          />
        </div>

        {/* Marketing Cost Slider */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground">
              Custo Diario de Marketing
            </label>
            <span className="text-xs font-black text-amber-400 tabular-nums">
              {fmt(marketingCost)}
            </span>
          </div>
          <input
            type="range"
            min={5000}
            max={50000}
            step={1000}
            value={marketingCost}
            onChange={(e) => setMarketingCost(Number(e.target.value))}
            className="w-full accent-pink-500"
          />
          <div className="flex justify-between text-[9px] text-muted-foreground/50">
            <span>R$ 5K</span>
            <span>R$ 50K</span>
          </div>
        </div>

        {/* Demand Multiplier Slider */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground">
              Multiplicador de Demanda
            </label>
            <span className="text-xs font-black text-emerald-400 tabular-nums">
              {demandMultiplier.toFixed(1)}x
            </span>
          </div>
          <input
            type="range"
            min={12}
            max={30}
            step={1}
            value={Math.round(demandMultiplier * 10)}
            onChange={(e) => setDemandMultiplier(Number(e.target.value) / 10)}
            className="w-full accent-pink-500"
          />
          <div className="flex justify-between text-[9px] text-muted-foreground/50">
            <span>1.2x</span>
            <span>3.0x</span>
          </div>
        </div>

        {/* Duration Slider */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground">
              Duracao (dias)
            </label>
            <span className="text-xs font-black text-sky-400 tabular-nums">
              {durationDays} dias
            </span>
          </div>
          <input
            type="range"
            min={3}
            max={10}
            step={1}
            value={durationDays}
            onChange={(e) => setDurationDays(Number(e.target.value))}
            className="w-full accent-pink-500"
          />
          <div className="flex justify-between text-[9px] text-muted-foreground/50">
            <span>3 dias</span>
            <span>10 dias</span>
          </div>
        </div>

        {/* Total Cost Preview */}
        <div className="p-3 rounded-xl bg-amber-500/[0.06] border border-amber-500/15 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <DollarSign className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground">
              Custo Total Estimado
            </span>
          </div>
          <span className="text-sm font-black text-amber-400 tabular-nums">{fmt(totalCost)}</span>
        </div>

        {/* Create Button */}
        <motion.button
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.99 }}
          onClick={handleCreate}
          disabled={creating || !name.trim() || !bonusDescription.trim()}
          className={`w-full py-3 rounded-xl font-bold text-sm uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
            name.trim() && bonusDescription.trim() && !creating
              ? "bg-gradient-to-r from-pink-600 to-pink-500 text-white shadow-lg shadow-pink-900/20"
              : "bg-game-surface text-muted-foreground border border-game-border cursor-not-allowed"
          }`}
        >
          {creating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Zap className="w-4 h-4" />
          )}
          Lancar Campanha
        </motion.button>
      </div>
    </div>
  )
}

// ── Main Panel ──────────────────────────────────────

export function CampaignPanel() {
  const session = useGameStore((s) => s.session)
  const addNotification = useGameStore((s) => s.addNotification)
  const [campaign, setCampaign] = useState<Campaign | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!session) return
    let cancelled = false
    const load = async () => {
      try {
        const c = await api.getCampaign(session.id)
        if (!cancelled) setCampaign(c)
      } catch {
        if (!cancelled) setCampaign(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [session])

  const handleCreate = useCallback(
    async (data: CampaignCreateRequest) => {
      if (!session) return
      try {
        const result = await api.createCampaign(session.id, data)
        setCampaign(result)
        addNotification("success", `Campanha "${result.name}" lancada!`)
      } catch (e) {
        addNotification("error", e instanceof Error ? e.message : "Erro ao criar campanha")
      }
    },
    [session, addNotification],
  )

  const handleCancel = useCallback(async () => {
    if (!session || !campaign) return
    try {
      const result = await api.cancelCampaign(session.id, campaign.id)
      setCampaign(result)
      addNotification("info", "Campanha cancelada.")
    } catch (e) {
      addNotification("error", e instanceof Error ? e.message : "Erro ao cancelar campanha")
    }
  }, [session, campaign, addNotification])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40 text-muted-foreground">
        <Loader2 className="w-5 h-5 animate-spin mr-2" />
        Carregando campanhas...
      </div>
    )
  }

  if (campaign && campaign.status === "active") {
    return <ActiveCampaignView campaign={campaign} onCancel={handleCancel} />
  }

  return <CreateCampaignForm onCreate={handleCreate} />
}
