"use client"

import { useEffect, useState, useCallback } from "react"
import { motion } from "framer-motion"
import {
  Landmark, ShieldAlert, BarChart3, ArrowDownCircle,
  ArrowUpCircle, TrendingUp, TrendingDown, AlertTriangle,
  Loader2, RefreshCw,
} from "lucide-react"
import { api } from "@/lib/api"
import { useGameStore } from "@/lib/store"
import type {
  TreasurySummary,
  TreasuryPosition,
  GovernmentBond,
  CashFlowProjection,
  BondType,
} from "@/lib/types"

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function fmt(v: number | null | undefined): string {
  if (v == null) return "R$ 0"
  if (Math.abs(v) >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(2)}M`
  if (Math.abs(v) >= 1_000) return `R$ ${(v / 1_000).toFixed(1)}K`
  return `R$ ${v.toFixed(2)}`
}

function pct(v: number | null | undefined): string {
  if (v == null) return "0%"
  return `${(v * 100).toFixed(2)}%`
}

function pnlColor(v: number): string {
  if (v > 0) return "text-emerald-400"
  if (v < 0) return "text-red-400"
  return "text-zinc-400"
}

function lcrColor(v: number): string {
  if (v >= 1.0) return "text-emerald-400"
  if (v >= 0.8) return "text-yellow-400"
  return "text-red-400"
}

function lcrBg(v: number): string {
  if (v >= 1.0) return "bg-emerald-500/15 border-emerald-500/20"
  if (v >= 0.8) return "bg-yellow-500/15 border-yellow-500/20"
  return "bg-red-500/15 border-red-500/20"
}

// ---------------------------------------------------------------------------
// Tab type
// ---------------------------------------------------------------------------

type Tab = "compulsorio" | "titulos" | "fluxo"

const TAB_CONFIG: { key: Tab; label: string }[] = [
  { key: "compulsorio", label: "Compulsorio" },
  { key: "titulos", label: "Titulos" },
  { key: "fluxo", label: "Fluxo de Caixa" },
]

// ---------------------------------------------------------------------------
// Bond type labels
// ---------------------------------------------------------------------------

const BOND_LABELS: Record<BondType, string> = {
  LFT: "LFT (pos-fixado)",
  LTN: "LTN (pre-fixado)",
  NTNB: "NTN-B (IPCA+)",
}

// ---------------------------------------------------------------------------
// StatCard
// ---------------------------------------------------------------------------

function StatCard({
  label,
  value,
  icon: Icon,
  accent = "teal",
  subtitle,
}: {
  label: string
  value: string
  icon?: typeof Landmark
  accent?: string
  subtitle?: string
}) {
  const colorMap: Record<string, string> = {
    teal: "text-teal-400",
    emerald: "text-emerald-400",
    red: "text-red-400",
    yellow: "text-yellow-400",
    sky: "text-sky-400",
  }
  const bgMap: Record<string, string> = {
    teal: "bg-teal-500/10 border-teal-500/15",
    emerald: "bg-emerald-500/10 border-emerald-500/15",
    red: "bg-red-500/10 border-red-500/15",
    yellow: "bg-yellow-500/10 border-yellow-500/15",
    sky: "bg-sky-500/10 border-sky-500/15",
  }

  return (
    <div className={`p-4 rounded-xl border ${bgMap[accent] ?? bgMap.teal}`}>
      <div className="flex items-center gap-2 mb-1">
        {Icon && <Icon className={`w-4 h-4 ${colorMap[accent] ?? colorMap.teal}`} />}
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
      </div>
      <p className={`text-xl font-black ${colorMap[accent] ?? colorMap.teal}`}>{value}</p>
      {subtitle && (
        <p className="text-[10px] text-muted-foreground mt-0.5">{subtitle}</p>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Tab 1: Compulsorio
// ---------------------------------------------------------------------------

function CompulsorioTab({ position }: { position: TreasuryPosition }) {
  const hasDeficit = position.reserve_deficit > 0

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <StatCard
          label="Depositos a Vista"
          value={fmt(position.demand_deposits)}
          icon={Landmark}
          accent="sky"
        />
        <StatCard
          label="Taxa Compulsorio"
          value={pct(position.compulsory_reserve_rate)}
          icon={BarChart3}
          accent="teal"
        />
        <StatCard
          label="Valor Travado"
          value={fmt(position.compulsory_reserve_amount)}
          icon={ShieldAlert}
          accent="yellow"
        />
        <StatCard
          label="Caixa Disponivel"
          value={fmt(position.available_cash)}
          icon={TrendingUp}
          accent="emerald"
        />
      </div>

      {hasDeficit && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 rounded-xl bg-red-500/10 border border-red-500/20"
        >
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            <span className="text-sm font-bold text-red-400">Deficit de Reserva</span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">
                Deficit
              </p>
              <p className="font-black text-red-400">{fmt(position.reserve_deficit)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">
                Multa
              </p>
              <p className="font-black text-red-400">{fmt(position.penalty_amount)}</p>
            </div>
          </div>
          <p className="text-[11px] text-red-300/70 mt-2">
            Mantenha caixa suficiente para cobrir o compulsorio e evitar penalidades do Banco Central.
          </p>
        </motion.div>
      )}

      {!hasDeficit && (
        <div className="p-3 rounded-xl bg-emerald-500/[0.06] border border-emerald-500/15 text-center">
          <p className="text-sm text-emerald-400 font-semibold">
            Reservas em dia - sem deficit
          </p>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Tab 2: Titulos
// ---------------------------------------------------------------------------

function TitulosTab({
  bonds,
  bondTotalValue,
  sessionId,
  onRefresh,
}: {
  bonds: GovernmentBond[]
  bondTotalValue: number
  sessionId: number
  onRefresh: () => void
}) {
  const addNotification = useGameStore((s) => s.addNotification)

  const [buyType, setBuyType] = useState<BondType>("LFT")
  const [buyFaceValue, setBuyFaceValue] = useState("")
  const [buyMaturityDays, setBuyMaturityDays] = useState("")
  const [buyCouponRate, setBuyCouponRate] = useState("")
  const [buying, setBuying] = useState(false)
  const [sellingId, setSellingId] = useState<number | null>(null)

  const heldBonds = bonds.filter((b) => b.status === "held")

  async function handleBuy() {
    const fv = parseFloat(buyFaceValue)
    const md = parseInt(buyMaturityDays, 10)
    if (!fv || fv <= 0 || !md || md <= 0) {
      addNotification("warning", "Preencha valor e prazo validos.")
      return
    }
    setBuying(true)
    try {
      const data: { type: BondType; face_value: number; maturity_day: number; coupon_rate?: number } = {
        type: buyType,
        face_value: fv,
        maturity_day: md,
      }
      if (buyType === "NTNB") {
        const cr = parseFloat(buyCouponRate)
        if (cr > 0) data.coupon_rate = cr / 100
      }
      await api.buyBond(sessionId, data)
      addNotification("success", `Titulo ${buyType} comprado!`)
      setBuyFaceValue("")
      setBuyMaturityDays("")
      setBuyCouponRate("")
      onRefresh()
    } catch (e) {
      addNotification("error", `Erro: ${e instanceof Error ? e.message : "Erro"}`)
    } finally {
      setBuying(false)
    }
  }

  async function handleSell(bondId: number) {
    setSellingId(bondId)
    try {
      const result = await api.sellBond(sessionId, bondId)
      addNotification(
        "success",
        `Titulo vendido! Lucro: ${fmt(result.profit)} | Capital: ${fmt(result.capital)}`,
      )
      onRefresh()
    } catch (e) {
      addNotification("error", `Erro: ${e instanceof Error ? e.message : "Erro"}`)
    } finally {
      setSellingId(null)
    }
  }

  return (
    <div className="space-y-4">
      {/* Portfolio summary */}
      <div className="flex items-center justify-between p-3 rounded-xl bg-game-surface border border-game-border">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">
            Total em Titulos
          </p>
          <p className="text-lg font-black text-teal-400">{fmt(bondTotalValue)}</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">
            Titulos Ativos
          </p>
          <p className="text-lg font-black text-foreground">{heldBonds.length}</p>
        </div>
      </div>

      {/* Bonds table */}
      {heldBonds.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-game-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-game-surface text-muted-foreground text-[10px] uppercase tracking-wider">
                <th className="text-left px-3 py-2 font-bold">Tipo</th>
                <th className="text-right px-3 py-2 font-bold">Valor Face</th>
                <th className="text-right px-3 py-2 font-bold">Preco Compra</th>
                <th className="text-right px-3 py-2 font-bold">Preco Atual</th>
                <th className="text-right px-3 py-2 font-bold">PnL</th>
                <th className="text-right px-3 py-2 font-bold">Venc.</th>
                <th className="text-center px-3 py-2 font-bold">Acao</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-game-border">
              {heldBonds.map((bond) => (
                <tr key={bond.id} className="hover:bg-game-surface-hover transition-colors">
                  <td className="px-3 py-2.5 font-semibold text-foreground">{bond.type}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-secondary-foreground">
                    {fmt(bond.face_value)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-secondary-foreground">
                    {fmt(bond.purchase_price)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-secondary-foreground">
                    {fmt(bond.current_price)}
                  </td>
                  <td className={`px-3 py-2.5 text-right tabular-nums font-bold ${pnlColor(bond.unrealized_pnl)}`}>
                    {bond.unrealized_pnl >= 0 ? "+" : ""}
                    {fmt(bond.unrealized_pnl)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                    Dia {bond.maturity_day}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <button
                      onClick={() => handleSell(bond.id)}
                      disabled={sellingId === bond.id}
                      className="px-3 py-1 text-[11px] font-bold rounded-lg bg-red-500/15 text-red-400 hover:bg-red-500/25 disabled:opacity-50 transition-all"
                    >
                      {sellingId === bond.id ? (
                        <Loader2 className="w-3 h-3 animate-spin inline" />
                      ) : (
                        "Vender"
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="p-6 text-center text-muted-foreground/60 text-sm rounded-xl border border-dashed border-game-border">
          Nenhum titulo em carteira
        </div>
      )}

      {/* Buy form */}
      <div className="p-4 rounded-xl bg-game-surface border border-game-border space-y-3">
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          Comprar Titulo
        </p>

        <div className="grid grid-cols-2 gap-3">
          {/* Type select */}
          <div>
            <label className="text-[10px] text-muted-foreground block mb-1">Tipo</label>
            <select
              value={buyType}
              onChange={(e) => setBuyType(e.target.value as BondType)}
              className="w-full px-3 py-2 rounded-lg bg-game-overlay border border-game-border text-sm text-foreground focus:outline-none focus:border-teal-500/50"
            >
              {(Object.keys(BOND_LABELS) as BondType[]).map((t) => (
                <option key={t} value={t}>
                  {BOND_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          {/* Face value */}
          <div>
            <label className="text-[10px] text-muted-foreground block mb-1">Valor Face (R$)</label>
            <input
              type="number"
              min={0}
              step={1000}
              value={buyFaceValue}
              onChange={(e) => setBuyFaceValue(e.target.value)}
              placeholder="10000"
              className="w-full px-3 py-2 rounded-lg bg-game-overlay border border-game-border text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-teal-500/50"
            />
          </div>

          {/* Maturity days */}
          <div>
            <label className="text-[10px] text-muted-foreground block mb-1">
              Vencimento (dia do jogo)
            </label>
            <input
              type="number"
              min={1}
              value={buyMaturityDays}
              onChange={(e) => setBuyMaturityDays(e.target.value)}
              placeholder="30"
              className="w-full px-3 py-2 rounded-lg bg-game-overlay border border-game-border text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-teal-500/50"
            />
          </div>

          {/* Coupon rate (NTNB only) */}
          {buyType === "NTNB" && (
            <div>
              <label className="text-[10px] text-muted-foreground block mb-1">
                Cupom (% a.a.)
              </label>
              <input
                type="number"
                min={0}
                step={0.1}
                value={buyCouponRate}
                onChange={(e) => setBuyCouponRate(e.target.value)}
                placeholder="6.0"
                className="w-full px-3 py-2 rounded-lg bg-game-overlay border border-game-border text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-teal-500/50"
              />
            </div>
          )}
        </div>

        <motion.button
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          onClick={handleBuy}
          disabled={buying}
          className="w-full py-2.5 rounded-xl bg-teal-500/15 border border-teal-500/20 text-teal-400 font-bold text-sm hover:bg-teal-500/25 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
        >
          {buying ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <ArrowDownCircle className="w-4 h-4" />
              Comprar
            </>
          )}
        </motion.button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Tab 3: Fluxo de Caixa
// ---------------------------------------------------------------------------

function FluxoCaixaTab({ cashflow }: { cashflow: CashFlowProjection | null }) {
  if (!cashflow) {
    return (
      <div className="p-6 text-center text-muted-foreground/60 text-sm">
        Projecao de fluxo de caixa indisponivel neste momento.
      </div>
    )
  }

  const inflows = cashflow.projected_inflows
  const outflows = cashflow.projected_outflows
  const net = cashflow.net_flow
  const lcr = cashflow.liquidity_coverage_ratio
  const total = Math.max(inflows + outflows, 1)
  const inflowPct = (inflows / total) * 100
  const outflowPct = (outflows / total) * 100

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <StatCard
          label="Entradas Projetadas"
          value={fmt(inflows)}
          icon={ArrowDownCircle}
          accent="emerald"
        />
        <StatCard
          label="Saidas Projetadas"
          value={fmt(outflows)}
          icon={ArrowUpCircle}
          accent="red"
        />
        <StatCard
          label="Fluxo Liquido"
          value={fmt(net)}
          icon={net >= 0 ? TrendingUp : TrendingDown}
          accent={net >= 0 ? "emerald" : "red"}
        />
        <div className={`p-4 rounded-xl border ${lcrBg(lcr)}`}>
          <div className="flex items-center gap-2 mb-1">
            <BarChart3 className={`w-4 h-4 ${lcrColor(lcr)}`} />
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              LCR
            </span>
          </div>
          <p className={`text-xl font-black ${lcrColor(lcr)}`}>{lcr.toFixed(2)}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            {lcr >= 1.0 ? "Adequado" : lcr >= 0.8 ? "Atencao" : "Critico"}
          </p>
        </div>
      </div>

      {/* Visual bar - Inflows vs Outflows */}
      <div className="p-4 rounded-xl bg-game-surface border border-game-border space-y-3">
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          Entradas vs Saidas
        </p>

        <div className="space-y-2">
          {/* Inflows bar */}
          <div className="flex items-center gap-3">
            <span className="text-[10px] text-emerald-400 font-bold w-16 shrink-0">Entradas</span>
            <div className="flex-1 h-5 rounded-full bg-game-track overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-emerald-400"
                initial={{ width: 0 }}
                animate={{ width: `${inflowPct}%` }}
                transition={{ duration: 0.8, ease: "easeOut" }}
              />
            </div>
            <span className="text-[11px] font-bold tabular-nums text-emerald-400 w-20 text-right">
              {fmt(inflows)}
            </span>
          </div>

          {/* Outflows bar */}
          <div className="flex items-center gap-3">
            <span className="text-[10px] text-red-400 font-bold w-16 shrink-0">Saidas</span>
            <div className="flex-1 h-5 rounded-full bg-game-track overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-red-600 to-red-400"
                initial={{ width: 0 }}
                animate={{ width: `${outflowPct}%` }}
                transition={{ duration: 0.8, ease: "easeOut" }}
              />
            </div>
            <span className="text-[11px] font-bold tabular-nums text-red-400 w-20 text-right">
              {fmt(outflows)}
            </span>
          </div>
        </div>

        {/* Net flow indicator */}
        <div className="flex items-center justify-between pt-2 border-t border-game-border">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Fluxo Liquido
          </span>
          <span className={`text-sm font-black ${pnlColor(net)}`}>
            {net >= 0 ? "+" : ""}
            {fmt(net)}
          </span>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export function TreasuryPanel() {
  const session = useGameStore((s) => s.session)
  const addNotification = useGameStore((s) => s.addNotification)

  const [tab, setTab] = useState<Tab>("compulsorio")
  const [data, setData] = useState<TreasurySummary | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    if (!session) return
    setLoading(true)
    try {
      const result = await api.getTreasury(session.id)
      setData(result)
    } catch (e) {
      addNotification("error", `Erro ao carregar tesouraria: ${e instanceof Error ? e.message : "Erro"}`)
    } finally {
      setLoading(false)
    }
  }, [session, addNotification])

  useEffect(() => {
    load()
  }, [load])

  if (!session) return null

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center h-40 gap-2 text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span className="text-sm">Carregando tesouraria...</span>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="p-6 text-center text-muted-foreground text-sm">
        Dados de tesouraria indisponiveis.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Tab switcher */}
      <div className="flex gap-1 p-1 rounded-xl bg-game-surface border border-game-border">
        {TAB_CONFIG.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex-1 px-3 py-2 text-[11px] font-bold uppercase tracking-wider rounded-lg transition-all ${
              tab === t.key
                ? "bg-teal-500/15 text-teal-400 border border-teal-500/20"
                : "text-muted-foreground hover:text-foreground hover:bg-game-surface-hover border border-transparent"
            }`}
          >
            {t.label}
          </button>
        ))}

        {/* Refresh button */}
        <button
          onClick={load}
          disabled={loading}
          className="px-2 py-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-game-surface-hover transition-all"
          title="Atualizar"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Tab content */}
      <motion.div
        key={tab}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        {tab === "compulsorio" && <CompulsorioTab position={data.position} />}
        {tab === "titulos" && (
          <TitulosTab
            bonds={data.bonds}
            bondTotalValue={data.bond_total_value}
            sessionId={session.id}
            onRefresh={load}
          />
        )}
        {tab === "fluxo" && <FluxoCaixaTab cashflow={data.cashflow} />}
      </motion.div>
    </div>
  )
}

export default TreasuryPanel
