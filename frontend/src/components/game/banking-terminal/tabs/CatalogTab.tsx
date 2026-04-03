'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Shield, CreditCard, DollarSign, TrendingUp,
  Package, ChevronDown, ChevronUp, CheckCircle2,
  XCircle, Loader2, Sparkles, BadgeCheck,
  Percent, Zap, Lock,
} from 'lucide-react'
import { api } from '@/lib/api'
import { useGameStore } from '@/lib/store'
import type { Client, Product, ProductRecommendationItem } from '@/lib/types'
import { PRODUCT_TYPE_LABELS } from '@/lib/types'
import { SectionHeader, formatMoney } from '@/components/game/computer-screen/ComputerScreenShell'

interface CatalogTabProps {
  client: Client
  sessionId: number
  onStartOffer: (product: Product) => void
  soldProducts: Set<number>
}

const PRODUCT_ICONS: Record<string, typeof Shield> = {
  insurance: Shield,
  credit_card: CreditCard,
  personal_loan: DollarSign,
  payroll_loan: DollarSign,
  cdb: TrendingUp,
  premium_savings: TrendingUp,
  checking_account: Package,
  savings_account: Package,
}

const PRODUCT_COLORS: Record<string, string> = {
  insurance: '#06b6d4',
  credit_card: '#f43f5e',
  personal_loan: '#f59e0b',
  payroll_loan: '#f59e0b',
  cdb: '#8b5cf6',
  premium_savings: '#8b5cf6',
  checking_account: '#10b981',
  savings_account: '#10b981',
}

export function CatalogTab({ client, sessionId, onStartOffer, soldProducts }: CatalogTabProps) {
  const products = useGameStore((s) => s.products)
  const [recommendations, setRecommendations] = useState<ProductRecommendationItem[]>([])
  const [otherProducts, setOtherProducts] = useState<ProductRecommendationItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    api.getProductRecommendations(sessionId, client.id)
      .then((data) => {
        setRecommendations(data.recommendations)
        setOtherProducts(data.other_products)
      })
      .catch(() => {
        // Fallback: no recommendations available
      })
      .finally(() => setLoading(false))
  }, [sessionId, client.id])

  function handleOffer(item: ProductRecommendationItem) {
    // Try store first, then construct from recommendation data
    const storeProduct = products.find((p) => p.id === item.product_id)
    const product: Product = storeProduct ?? {
      id: item.product_id,
      name: item.name,
      product_type: item.product_type,
      interest_rate: item.interest_rate,
      commission: item.commission,
      annual_fee: item.annual_fee,
      min_credit_score: item.min_credit_score,
      min_income: item.min_income,
      is_active: true,
    }
    onStartOffer(product)
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3">
        <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />
        <span className="text-[10px] font-mono text-muted-foreground/50">
          Analisando perfil para recomendacoes...
        </span>
      </div>
    )
  }

  const hasRecommendations = recommendations.length > 0
  const hasOther = otherProducts.length > 0

  if (!hasRecommendations && !hasOther) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center justify-center py-16 gap-3"
      >
        <Package className="w-10 h-10 text-muted-foreground/20" />
        <p className="text-[12px] font-mono text-muted-foreground/40">
          Nenhum produto disponivel para este perfil
        </p>
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-4"
    >
      {/* Recommended Products */}
      {hasRecommendations && (
        <div>
          <SectionHeader label="Produtos Recomendados" color="cyan" />
          <div className="space-y-3">
            {recommendations.map((item, i) => (
              <CatalogProductCard
                key={item.product_id}
                item={item}
                index={i}
                isRecommended
                onOffer={handleOffer}
                isSold={soldProducts.has(item.product_id)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Other Products (collapsible) */}
      {hasOther && (
        <div>
          <button
            onClick={() => setShowAll(!showAll)}
            className="flex items-center gap-2 w-full py-2 text-[10px] font-mono font-bold text-muted-foreground/60 hover:text-muted-foreground transition-colors uppercase tracking-[0.15em]"
          >
            <div className="flex-1 h-px bg-game-border/30" />
            <span className="flex items-center gap-1.5 shrink-0">
              {showAll ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              {showAll ? 'Ocultar' : 'Outros Produtos'} ({otherProducts.length})
            </span>
            <div className="flex-1 h-px bg-game-border/30" />
          </button>

          <AnimatePresence>
            {showAll && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="overflow-hidden"
              >
                <div className="space-y-2 pt-1">
                  {otherProducts.map((item, i) => (
                    <CatalogProductCard
                      key={item.product_id}
                      item={item}
                      index={i}
                      isRecommended={false}
                      onOffer={handleOffer}
                      isSold={soldProducts.has(item.product_id)}
                    />
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// CatalogProductCard
// ═══════════════════════════════════════════════════════════════════

function CatalogProductCard({
  item,
  index,
  isRecommended,
  onOffer,
  isSold,
}: {
  item: ProductRecommendationItem
  index: number
  isRecommended: boolean
  onOffer: (item: ProductRecommendationItem) => void
  isSold: boolean
}) {
  const Icon = PRODUCT_ICONS[item.product_type] || Package
  const color = PRODUCT_COLORS[item.product_type] || '#10b981'

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.05 + index * 0.06, duration: 0.3 }}
      className={`relative rounded-lg border transition-all ${
        isSold
          ? 'bg-emerald-500/[0.06] border-emerald-500/20'
          : !item.eligible
            ? 'bg-card/40 border-game-border/30 opacity-60'
            : isRecommended
              ? 'bg-cyan-500/[0.04] border-cyan-500/15 hover:border-cyan-500/30'
              : 'bg-card/60 border-game-border/50 hover:border-game-border'
      }`}
    >
      {/* Recommended badge */}
      {isRecommended && !isSold && (
        <div className="absolute -top-2 right-3 flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/20">
          <Sparkles className="w-2.5 h-2.5 text-cyan-400" />
          <span className="text-[8px] font-mono font-bold text-cyan-400 uppercase tracking-wider">
            Recomendado
          </span>
        </div>
      )}

      <div className="p-3">
        <div className="flex items-center gap-3">
          {/* Product Icon */}
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
            style={{
              background: `linear-gradient(135deg, ${color}15, ${color}08)`,
              border: `1px solid ${color}15`,
            }}
          >
            <Icon className="w-4 h-4" style={{ color }} />
          </div>

          {/* Product Info */}
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-mono font-bold text-foreground/90 truncate">
              {item.name}
            </p>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-[9px] font-mono text-muted-foreground/50">
                {PRODUCT_TYPE_LABELS[item.product_type] || item.product_type}
              </span>
            </div>
          </div>

          {/* Action */}
          {isSold ? (
            <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-emerald-500/10 shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-[9px] font-mono font-bold text-emerald-400">Vendido</span>
            </div>
          ) : !item.eligible ? (
            <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-red-500/5 shrink-0">
              <Lock className="w-3 h-3 text-red-400/50" />
              <span className="text-[9px] font-mono text-red-400/50">Inelegivel</span>
            </div>
          ) : (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => onOffer(item)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/15 hover:bg-emerald-500/20 hover:border-emerald-500/25 transition-all shrink-0"
            >
              <BadgeCheck className="w-3 h-3 text-emerald-400" />
              <span className="text-[9px] font-mono font-bold text-emerald-400">Ofertar</span>
            </motion.button>
          )}
        </div>

        {/* Details row */}
        <div className="flex items-center gap-3 mt-2 ml-12">
          {item.interest_rate > 0 && (
            <span className="flex items-center gap-1 text-[8px] font-mono text-muted-foreground/40">
              <Percent className="w-2.5 h-2.5" />
              {(item.interest_rate / 12).toFixed(2)}% a.m.
            </span>
          )}
          {item.commission > 0 && (
            <span className="flex items-center gap-1 text-[8px] font-mono text-emerald-400/50">
              <Zap className="w-2.5 h-2.5" />
              {formatMoney(item.commission)}
            </span>
          )}
          {item.annual_fee > 0 && (
            <span className="flex items-center gap-1 text-[8px] font-mono text-muted-foreground/40">
              <DollarSign className="w-2.5 h-2.5" />
              {formatMoney(item.annual_fee)}/ano
            </span>
          )}
        </div>

        {/* Eligibility indicators */}
        {!item.eligible && (
          <div className="flex items-center gap-3 mt-2 ml-12">
            <EligibilityCheck
              label="Score"
              required={item.min_credit_score}
              pass={false}
            />
            <EligibilityCheck
              label="Renda"
              required={item.min_income}
              isMoney
              pass={false}
            />
          </div>
        )}

        {/* Reasoning */}
        {item.reasoning && (
          <p className="text-[8px] font-mono text-muted-foreground/40 mt-2 ml-12 line-clamp-1">
            {item.reasoning}
          </p>
        )}
      </div>
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// EligibilityCheck
// ═══════════════════════════════════════════════════════════════════

function EligibilityCheck({
  label,
  required,
  pass,
  isMoney = false,
}: {
  label: string
  required: number
  pass: boolean
  isMoney?: boolean
}) {
  return (
    <span className="flex items-center gap-1 text-[7px] font-mono">
      {pass ? (
        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400/60" />
      ) : (
        <XCircle className="w-2.5 h-2.5 text-red-400/50" />
      )}
      <span className={pass ? 'text-emerald-400/50' : 'text-red-400/40'}>
        {label}: {isMoney ? formatMoney(required) : required}
      </span>
    </span>
  )
}
