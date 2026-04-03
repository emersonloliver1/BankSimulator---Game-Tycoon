"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import {
  Shield, CreditCard, CheckCircle2, XCircle, Package,
  DollarSign, Percent, Lock, Unlock, TrendingUp, Zap, AlertTriangle, Wallet,
} from "lucide-react"
import { useGameStore } from "@/lib/store"
import type { Client, Product } from "@/lib/types"
import { PRODUCT_TYPE_LABELS } from "@/lib/types"
import {
  SectionHeader, DataCell, ActionButton, formatMoney, ScoreBar,
} from "./ComputerScreenShell"

// ═══════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════

interface ProductSaleScreenProps {
  client: Client
  sessionId: number
  onClose: () => void
}

// ═══════════════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════════════

function isProductEligible(client: Client, product: Product): boolean {
  const score = client.serasim_score || client.credit_score || 500
  const income = client.income || 0
  return score >= product.min_credit_score && income >= product.min_income
}

const productTypeIcons: Record<string, typeof Package> = {
  credit_card: CreditCard,
  insurance: Shield,
  personal_loan: DollarSign,
  payroll_loan: DollarSign,
  checking_account: DollarSign,
  savings_account: DollarSign,
  cdb: TrendingUp,
  premium_savings: TrendingUp,
}

const productTypeColors: Record<string, string> = {
  credit_card: "#f43f5e",
  insurance: "#06b6d4",
  personal_loan: "#f59e0b",
  payroll_loan: "#f59e0b",
  checking_account: "#10b981",
  savings_account: "#10b981",
  cdb: "#8b5cf6",
  premium_savings: "#8b5cf6",
}

// ═══════════════════════════════════════════════════════════════════
// Component
// ═══════════════════════════════════════════════════════════════════

export function ProductSaleScreen({ client, sessionId, onClose }: ProductSaleScreenProps) {
  const { products, serveClient } = useGameStore()
  const [selectedUpsells, setSelectedUpsells] = useState<Set<number>>(new Set())
  const [loading, setLoading] = useState(false)

  // Determine accent color based on demand type
  const isInsurance = client.demand_type === "buy_insurance"
  const accentColor = isInsurance ? "#06b6d4" : "#f43f5e"
  const accentName = isInsurance ? "cyan" : "rose"

  // Resolve the requested product
  const demandProductType = isInsurance ? "insurance" : "credit_card"
  const demandProductId = client.demand_details?.product_id as number | undefined

  const requestedProduct = demandProductId
    ? products.find((p) => p.id === demandProductId)
    : products.find((p) => p.product_type === demandProductType && p.is_active)

  // Eligibility checks
  const clientScore = client.serasim_score || client.credit_score || 500
  const clientIncome = client.income || 0
  const scoreOk = requestedProduct ? clientScore >= requestedProduct.min_credit_score : false
  const incomeOk = requestedProduct ? clientIncome >= requestedProduct.min_income : false
  const eligible = scoreOk && incomeOk

  // Credit limit calculation for credit cards
  const isCard = requestedProduct?.product_type === "credit_card"
  const desiredLimit = (client.demand_details as Record<string, unknown>)?.desired_limit as number | undefined
  const cardTier = (client.demand_details as Record<string, unknown>)?.card_tier as string | undefined

  const grantedLimit = (() => {
    if (!isCard || !requestedProduct) return 0
    const scoreFactor = Math.min(1, clientScore / 1000)
    const incomeFactor = clientIncome * 1.5
    const tierMultiplier = cardTier === "platinum" ? 2.5 : cardTier === "gold" ? 1.8 : 1.0
    const calculated = incomeFactor * scoreFactor * tierMultiplier
    const maxLimit = desiredLimit ? Math.min(calculated, desiredLimit * 1.2) : calculated
    return Math.round(Math.min(maxLimit, 50000) / 100) * 100
  })()

  // Upsell candidates: other active products the client qualifies for
  const upsellProducts = products.filter(
    (p) =>
      p.is_active &&
      p.id !== requestedProduct?.id &&
      isProductEligible(client, p)
  )

  // Toggle upsell selection
  function toggleUpsell(productId: number) {
    setSelectedUpsells((prev) => {
      const next = new Set(prev)
      if (next.has(productId)) {
        next.delete(productId)
      } else {
        next.add(productId)
      }
      return next
    })
  }

  // Actions
  async function handleSell() {
    if (!requestedProduct) return
    setLoading(true)
    try {
      await serveClient(client.id, {
        type: "sell_product",
        product_id: requestedProduct.id,
        upsell_ids: Array.from(selectedUpsells),
        ...(isCard && grantedLimit > 0 ? { credit_limit: grantedLimit } : {}),
      })
      onClose()
    } finally {
      setLoading(false)
    }
  }

  async function handleDeny() {
    if (!requestedProduct) return
    setLoading(true)
    try {
      await serveClient(client.id, {
        type: "sell_product",
        product_id: requestedProduct.id,
        denied: true,
      })
      onClose()
    } finally {
      setLoading(false)
    }
  }

  // Fallback if no product found
  if (!requestedProduct) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="space-y-4"
      >
        <div className="flex items-center gap-3 p-4 rounded-lg bg-red-500/5 border border-red-500/10">
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
          <div>
            <p className="text-[13px] font-mono font-bold text-red-400">Produto nao encontrado</p>
            <p className="text-[11px] font-mono text-red-400/60 mt-0.5">
              Nenhum produto disponivel para o tipo solicitado.
            </p>
          </div>
        </div>
        <ActionButton onClick={onClose} label="Voltar" variant="ghost" icon={XCircle} />
      </motion.div>
    )
  }

  const ProductIcon = productTypeIcons[requestedProduct.product_type] || Package
  const productColor = productTypeColors[requestedProduct.product_type] || accentColor

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
    >
      {/* ── Section 1: Eligibility ── */}
      <div>
        <SectionHeader label="Elegibilidade" color={accentName} />

        <div className="space-y-2.5 mt-3">
          {/* Score check */}
          <motion.div
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="flex items-center gap-3 p-3 rounded-lg bg-card/80 border border-game-border"
          >
            {scoreOk ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 text-red-400 shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-mono text-muted-foreground">Score minimo</p>
              <p className="text-[13px] font-mono font-bold text-foreground">
                {requestedProduct.min_credit_score}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[9px] font-mono text-muted-foreground/60 uppercase tracking-wider">Cliente</p>
              <p
                className="text-[13px] font-mono font-bold"
                style={{ color: scoreOk ? "#10b981" : "#ef4444" }}
              >
                {clientScore}
              </p>
            </div>
          </motion.div>

          {/* Income check */}
          <motion.div
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.25 }}
            className="flex items-center gap-3 p-3 rounded-lg bg-card/80 border border-game-border"
          >
            {incomeOk ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 text-red-400 shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-mono text-muted-foreground">Renda minima</p>
              <p className="text-[13px] font-mono font-bold text-foreground">
                {formatMoney(requestedProduct.min_income)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[9px] font-mono text-muted-foreground/60 uppercase tracking-wider">Cliente</p>
              <p
                className="text-[13px] font-mono font-bold"
                style={{ color: incomeOk ? "#10b981" : "#ef4444" }}
              >
                {formatMoney(clientIncome)}
              </p>
            </div>
          </motion.div>

          {/* Eligibility badge */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.4 }}
            className="flex justify-center pt-1"
          >
            {eligible ? (
              <span className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-mono font-black uppercase tracking-[0.15em] text-emerald-400">
                <Unlock className="w-3.5 h-3.5" />
                Elegivel
              </span>
            ) : (
              <span className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-red-500/10 border border-red-500/20 text-[11px] font-mono font-black uppercase tracking-[0.15em] text-red-400">
                <Lock className="w-3.5 h-3.5" />
                Inelegivel
              </span>
            )}
          </motion.div>
        </div>
      </div>

      {/* ── Section: Credit Limit (card only) ── */}
      {isCard && eligible && grantedLimit > 0 && (
        <div>
          <SectionHeader label="Limite de Credito" color="emerald" />

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="rounded-lg border border-emerald-500/20 overflow-hidden"
          >
            <div className="grid grid-cols-2 gap-px bg-game-border/30">
              {desiredLimit && (
                <div className="p-3 bg-card/80">
                  <div className="flex items-center gap-1.5 mb-1">
                    <Wallet className="w-3 h-3 text-amber-500/60" />
                    <span className="text-[8px] uppercase tracking-[0.2em] font-bold text-amber-500/60">
                      Limite Desejado
                    </span>
                  </div>
                  <p className="text-[14px] font-mono font-bold tabular-nums text-foreground">
                    {formatMoney(desiredLimit)}
                  </p>
                </div>
              )}
              <div className="p-3 bg-card/80">
                <div className="flex items-center gap-1.5 mb-1">
                  <CreditCard className="w-3 h-3 text-emerald-500/60" />
                  <span className="text-[8px] uppercase tracking-[0.2em] font-bold text-emerald-500/60">
                    Limite Concedido
                  </span>
                </div>
                <p className="text-[14px] font-mono font-bold tabular-nums text-emerald-400">
                  {formatMoney(grantedLimit)}
                </p>
              </div>
            </div>
            {cardTier && (
              <div className="px-3 py-2 border-t border-game-border/30 bg-card/60 flex items-center gap-2">
                <span className="text-[9px] font-mono text-muted-foreground/60 uppercase tracking-wider">Tier:</span>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-foreground">
                  {cardTier}
                </span>
              </div>
            )}
          </motion.div>
        </div>
      )}

      {/* ── Section 2: Requested Product ── */}
      <div>
        <SectionHeader label="Produto Solicitado" color={accentName} />

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="rounded-lg border overflow-hidden"
          style={{ borderColor: `${productColor}20` }}
        >
          {/* Product header */}
          <div
            className="flex items-center gap-3 px-4 py-3"
            style={{ backgroundColor: `${productColor}08` }}
          >
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center"
              style={{
                backgroundColor: `${productColor}15`,
                boxShadow: `0 0 12px ${productColor}15`,
              }}
            >
              <ProductIcon className="w-4.5 h-4.5" style={{ color: productColor }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[14px] font-mono font-black text-foreground truncate">
                {requestedProduct.name}
              </p>
              <p className="text-[10px] font-mono uppercase tracking-wider" style={{ color: `${productColor}99` }}>
                {PRODUCT_TYPE_LABELS[requestedProduct.product_type] || requestedProduct.product_type}
              </p>
            </div>
          </div>

          {/* Product details grid */}
          <div className="grid grid-cols-3 gap-px bg-game-border/30">
            <DataCell
              label="Taxa de Juros"
              value={`${requestedProduct.interest_rate.toFixed(1)}% a.a.`}
              icon={Percent}
              color={productColor}
            />
            <DataCell
              label="Comissao"
              value={formatMoney(requestedProduct.commission)}
              icon={Zap}
              color="#10b981"
            />
            <DataCell
              label="Anuidade"
              value={formatMoney(requestedProduct.annual_fee)}
              icon={DollarSign}
              color="#f59e0b"
            />
          </div>
        </motion.div>
      </div>

      {/* ── Section 3: Existing Client Products ── */}
      {client.accounts && client.accounts.length > 0 && (
        <div>
          <SectionHeader label="Produtos do Cliente" color="emerald" />

          <div className="space-y-1.5">
            {client.accounts.map((account) => (
              <motion.div
                key={account.id}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-card/80 border border-game-border"
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-6 h-6 rounded flex items-center justify-center"
                    style={{ backgroundColor: `${productTypeColors[account.account_type] || "#10b981"}15` }}
                  >
                    {(() => {
                      const Icon = productTypeIcons[account.account_type] || Package
                      return (
                        <Icon
                          className="w-3 h-3"
                          style={{ color: productTypeColors[account.account_type] || "#10b981" }}
                        />
                      )
                    })()}
                  </div>
                  <div>
                    <p className="text-[11px] font-mono font-bold text-foreground">
                      {PRODUCT_TYPE_LABELS[account.account_type] || account.account_type}
                    </p>
                    <p className="text-[9px] font-mono text-muted-foreground/60">ID: {account.id}</p>
                  </div>
                </div>
                <p className="text-[12px] font-mono font-bold text-emerald-400 tabular-nums">
                  {formatMoney(account.balance)}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* ── Section 4: Upsell Recommendations ── */}
      {upsellProducts.length > 0 && (
        <div>
          <SectionHeader label="Recomendacoes de Upsell" color="cyan" />

          <div className="grid grid-cols-2 gap-2">
            {upsellProducts.map((product) => {
              const Icon = productTypeIcons[product.product_type] || Package
              const color = productTypeColors[product.product_type] || "#06b6d4"
              const isSelected = selectedUpsells.has(product.id)

              return (
                <motion.button
                  key={product.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileHover={{ scale: 1.02, y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => toggleUpsell(product.id)}
                  className={`
                    relative text-left p-3 rounded-lg border transition-all
                    ${isSelected
                      ? "border-cyan-500/30 bg-cyan-500/10"
                      : "border-game-border bg-card/60 hover:bg-card/90 hover:border-game-border-hover"
                    }
                  `}
                  style={isSelected ? { boxShadow: `0 0 12px ${color}15` } : undefined}
                >
                  {/* Selection indicator */}
                  {isSelected && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="absolute top-1.5 right-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
                    </motion.div>
                  )}

                  <div className="flex items-center gap-2 mb-2">
                    <div
                      className="w-6 h-6 rounded flex items-center justify-center"
                      style={{ backgroundColor: `${color}15` }}
                    >
                      <Icon className="w-3 h-3" style={{ color }} />
                    </div>
                    <span
                      className="text-[9px] font-mono font-bold uppercase tracking-wider"
                      style={{ color: `${color}99` }}
                    >
                      {PRODUCT_TYPE_LABELS[product.product_type] || product.product_type}
                    </span>
                  </div>

                  <p className="text-[11px] font-mono font-bold text-foreground truncate leading-tight">
                    {product.name}
                  </p>

                  <div className="flex items-center justify-between mt-2">
                    <span className="text-[9px] font-mono text-muted-foreground/60">
                      Com: {formatMoney(product.commission)}
                    </span>
                    {!isSelected && (
                      <span className="text-[10px] font-mono font-bold" style={{ color }}>+</span>
                    )}
                  </div>
                </motion.button>
              )
            })}
          </div>

          {selectedUpsells.size > 0 && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-[10px] font-mono text-cyan-400/70 mt-2 text-center"
            >
              {selectedUpsells.size} produto{selectedUpsells.size > 1 ? "s" : ""} selecionado{selectedUpsells.size > 1 ? "s" : ""} para upsell
            </motion.p>
          )}
        </div>
      )}

      {/* ── Action Buttons ── */}
      <div className="space-y-2 pt-2">
        <ActionButton
          onClick={handleSell}
          label="Vender Produto"
          icon={isInsurance ? Shield : CreditCard}
          variant="primary"
          disabled={!eligible}
          loading={loading}
        />
        <ActionButton
          onClick={handleDeny}
          label="Negar Venda"
          icon={XCircle}
          variant="danger"
          loading={loading}
        />
        <ActionButton
          onClick={onClose}
          label="Cancelar"
          variant="ghost"
          icon={XCircle}
        />
      </div>
    </motion.div>
  )
}
