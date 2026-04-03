"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Package, Plus, Trash2, Edit3, ToggleLeft, ToggleRight,
  Sparkles, AlertTriangle, Check, X, Wand2, Loader2,
  CalendarClock,
} from "lucide-react"
import { api } from "@/lib/api"
import { Product, PRODUCT_TYPE_LABELS } from "@/lib/types"
import type { ProductRecommendation } from "@/lib/types"

// ── Templates ──────────────────────────────────────────────────────────

interface ProductTemplate {
  label: string
  product_type: string
  interest_rate: number
  commission: number
  annual_fee: number
  min_credit_score: number
  min_income: number
}

const TEMPLATES: ProductTemplate[] = [
  { label: "Cartao Classic",       product_type: "credit_card",     interest_rate: 14, commission: 50,  annual_fee: 0,   min_credit_score: 400, min_income: 1000 },
  { label: "Cartao Gold",          product_type: "credit_card",     interest_rate: 12, commission: 80,  annual_fee: 180, min_credit_score: 600, min_income: 3000 },
  { label: "Cartao Platinum",      product_type: "credit_card",     interest_rate: 10, commission: 120, annual_fee: 450, min_credit_score: 750, min_income: 8000 },
  { label: "Emprestimo Pessoal",   product_type: "personal_loan",   interest_rate: 25, commission: 180, annual_fee: 0,   min_credit_score: 350, min_income: 1800 },
  { label: "Consignado",           product_type: "payroll_loan",    interest_rate: 15, commission: 220, annual_fee: 0,   min_credit_score: 300, min_income: 2200 },
  { label: "Empresarial",          product_type: "personal_loan",   interest_rate: 20, commission: 300, annual_fee: 0,   min_credit_score: 600, min_income: 10000 },
  { label: "CDB",                  product_type: "cdb",             interest_rate: 0,  commission: 30,  annual_fee: 0,   min_credit_score: 0,   min_income: 0 },
  { label: "Poupanca Premium",     product_type: "premium_savings", interest_rate: 0,  commission: 25,  annual_fee: 0,   min_credit_score: 0,   min_income: 0 },
  { label: "Seguro Vida",          product_type: "insurance",       interest_rate: 0,  commission: 50,  annual_fee: 0,   min_credit_score: 0,   min_income: 0 },
  { label: "Seguro Residencial",   product_type: "insurance",       interest_rate: 0,  commission: 65,  annual_fee: 0,   min_credit_score: 0,   min_income: 0 },
  { label: "Financ. Imobiliário", product_type: "mortgage",        interest_rate: 12, commission: 2500, annual_fee: 0,  min_credit_score: 700, min_income: 8000 },
  { label: "Capital de Giro",     product_type: "working_capital", interest_rate: 28, commission: 500, annual_fee: 0,   min_credit_score: 600, min_income: 15000 },
  { label: "Previdência Privada", product_type: "pension",         interest_rate: 0,  commission: 100, annual_fee: 0,   min_credit_score: 0,   min_income: 3000 },
]

// ── Strategic effects ──────────────────────────────────────────────────

function getStrategicEffect(product: Product | ProductFormData): string | null {
  const isCreditCard = product.product_type === "credit_card"
  const isLoan = product.product_type === "personal_loan" || product.product_type === "payroll_loan"

  if (isCreditCard && product.annual_fee > 0) {
    return `Anuidade gera R$ ${(product.annual_fee / 12).toFixed(0)}/mes por cartao ativo`
  }
  if (isCreditCard && product.interest_rate < 12) {
    return "Atrai clientes de alta renda, reduz margem"
  }
  if (isLoan && product.interest_rate < 18) {
    return "Mais demanda, mais risco de inadimplencia"
  }
  if (product.min_credit_score >= 700) {
    return "Menos elegiveis, mais lucro por cliente"
  }
  if (product.product_type === "mortgage") {
    return "Alto valor, longo prazo, baixo risco com garantia real"
  }
  if (product.product_type === "working_capital") {
    return "Alta rentabilidade, prazo curto, risco medio-alto"
  }
  if (product.product_type === "pension") {
    return "Receita recorrente via taxa de administracao"
  }
  return null
}

// ── Types ──────────────────────────────────────────────────────────────

interface ProductManagementProps {
  sessionId: number
  products: Product[]
  onProductsChange: () => void
}

interface ProductFormData {
  name: string
  product_type: string
  interest_rate: number
  commission: number
  annual_fee: number
  min_credit_score: number
  min_income: number
}

const EMPTY_FORM: ProductFormData = {
  name: "",
  product_type: "credit_card",
  interest_rate: 0,
  commission: 0,
  annual_fee: 0,
  min_credit_score: 0,
  min_income: 0,
}

const PRODUCT_TYPES = [
  { value: "credit_card", label: "Cartao de Credito" },
  { value: "personal_loan", label: "Credito Pessoal" },
  { value: "payroll_loan", label: "Consignado" },
  { value: "insurance", label: "Seguro" },
  { value: "cdb", label: "CDB" },
  { value: "premium_savings", label: "Poupanca Premium" },
  { value: "mortgage", label: "Financiamento Imobiliario" },
  { value: "working_capital", label: "Capital de Giro" },
  { value: "pension", label: "Previdencia Privada" },
]

// ── Subcomponents ──────────────────────────────────────────────────────

function StrategicBadge({ text }: { text: string }) {
  return (
    <div className="group/tip relative inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-500/10 border border-violet-500/15 cursor-default">
      <Sparkles className="w-3 h-3 text-violet-400" />
      <span className="text-[9px] font-bold text-violet-400 uppercase tracking-wider">Efeito</span>
      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 rounded-lg bg-card border border-border text-[11px] text-secondary-foreground opacity-0 group-hover/tip:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50 shadow-xl">
        {text}
        <div className="absolute top-full left-1/2 -translate-x-1/2 w-2 h-2 bg-card border-r border-b border-border rotate-45 -mt-1" />
      </div>
    </div>
  )
}

function RecommendationCard({
  recommendation,
  onApply,
  onDismiss,
}: {
  recommendation: ProductRecommendation
  onApply: () => void
  onDismiss: () => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/[0.08] to-violet-500/[0.06] border border-amber-500/20 space-y-3"
    >
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-amber-500/15 flex items-center justify-center">
          <Wand2 className="w-3.5 h-3.5 text-amber-400" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-black text-foreground">Recomendacao</p>
          <p className="text-[9px] uppercase tracking-wider text-amber-400/80 font-bold">
            {PRODUCT_TYPE_LABELS[recommendation.product_type] || recommendation.product_type}
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.1, rotate: 90 }}
          whileTap={{ scale: 0.9 }}
          onClick={onDismiss}
          className="p-1 rounded-lg hover:bg-game-surface-hover text-muted-foreground"
        >
          <X className="w-3 h-3" />
        </motion.button>
      </div>

      {/* Product name & key stats */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm font-bold text-foreground">{recommendation.name}</span>
        {recommendation.annual_fee > 0 && (
          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/20">
            Anuidade R$ {recommendation.annual_fee}
          </span>
        )}
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-1.5">
        <div className="px-2 py-1 rounded-lg bg-card/60">
          <p className="text-[7px] uppercase tracking-wider text-muted-foreground font-bold">Taxa</p>
          <p className="text-[11px] font-black text-emerald-400 font-mono">{recommendation.interest_rate}%</p>
        </div>
        <div className="px-2 py-1 rounded-lg bg-card/60">
          <p className="text-[7px] uppercase tracking-wider text-muted-foreground font-bold">Comissao</p>
          <p className="text-[11px] font-black text-sky-400 font-mono">R${recommendation.commission}</p>
        </div>
        <div className="px-2 py-1 rounded-lg bg-card/60">
          <p className="text-[7px] uppercase tracking-wider text-muted-foreground font-bold">Score</p>
          <p className="text-[11px] font-black text-amber-400 font-mono">{recommendation.min_credit_score}</p>
        </div>
        <div className="px-2 py-1 rounded-lg bg-card/60">
          <p className="text-[7px] uppercase tracking-wider text-muted-foreground font-bold">Renda</p>
          <p className="text-[11px] font-black text-secondary-foreground font-mono">
            {recommendation.min_income >= 1000
              ? `${(recommendation.min_income / 1000).toFixed(0)}K`
              : recommendation.min_income}
          </p>
        </div>
      </div>

      {/* Reasoning */}
      <div className="flex items-start gap-2 p-2.5 rounded-xl bg-card/40 border border-game-border">
        <Sparkles className="w-3 h-3 text-violet-400 mt-0.5 shrink-0" />
        <p className="text-[11px] text-muted-foreground leading-relaxed">{recommendation.reasoning}</p>
      </div>

      {/* Apply button */}
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={onApply}
        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/25 text-amber-300 text-sm font-bold hover:bg-amber-500/25 transition-all"
      >
        <Check className="w-4 h-4" />
        Usar Recomendacao
      </motion.button>
    </motion.div>
  )
}

function ProductForm({
  form,
  onChange,
  onSubmit,
  onCancel,
  submitLabel,
  isLoading,
}: {
  form: ProductFormData
  onChange: (f: ProductFormData) => void
  onSubmit: () => void
  onCancel: () => void
  submitLabel: string
  isLoading: boolean
}) {
  const effect = getStrategicEffect(form)
  const isCreditCard = form.product_type === "credit_card"

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="overflow-hidden"
    >
      <div className="p-4 rounded-2xl bg-game-surface border border-game-border space-y-3">
        {/* Template selector (only for new products) */}
        {submitLabel === "Criar Produto" && (
          <div>
            <label className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-1 block">
              Template
            </label>
            <select
              value=""
              onChange={(e) => {
                const tpl = TEMPLATES[Number(e.target.value)]
                if (tpl) {
                  onChange({
                    name: tpl.label,
                    product_type: tpl.product_type,
                    interest_rate: tpl.interest_rate,
                    commission: tpl.commission,
                    annual_fee: tpl.annual_fee,
                    min_credit_score: tpl.min_credit_score,
                    min_income: tpl.min_income,
                  })
                }
              }}
              className="w-full bg-card/80 border border-game-border rounded-xl px-3 py-2 text-sm text-secondary-foreground focus:outline-none focus:border-violet-500/40 transition-colors cursor-pointer"
            >
              <option value="" disabled>
                Selecionar template...
              </option>
              {TEMPLATES.map((tpl, i) => (
                <option key={i} value={i}>
                  {tpl.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Name */}
        <div>
          <label className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-1 block">
            Nome
          </label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => onChange({ ...form, name: e.target.value })}
            placeholder="Nome do produto"
            className="w-full bg-card/80 border border-game-border rounded-xl px-3 py-2 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:border-violet-500/40 transition-colors"
          />
        </div>

        {/* Type */}
        <div>
          <label className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-1 block">
            Tipo
          </label>
          <select
            value={form.product_type}
            onChange={(e) => onChange({ ...form, product_type: e.target.value, annual_fee: e.target.value !== "credit_card" ? 0 : form.annual_fee })}
            className="w-full bg-card/80 border border-game-border rounded-xl px-3 py-2 text-sm text-secondary-foreground focus:outline-none focus:border-violet-500/40 transition-colors cursor-pointer"
          >
            {PRODUCT_TYPES.map((pt) => (
              <option key={pt.value} value={pt.value}>
                {pt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Numeric fields grid */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-1 block">
              Taxa de Juros %
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={form.interest_rate}
              onChange={(e) => onChange({ ...form, interest_rate: parseFloat(e.target.value) || 0 })}
              className="w-full bg-card/80 border border-game-border rounded-xl px-3 py-2 text-sm text-foreground font-mono focus:outline-none focus:border-violet-500/40 transition-colors"
            />
          </div>
          <div>
            <label className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-1 block">
              Comissao R$
            </label>
            <input
              type="number"
              step="5"
              min="0"
              value={form.commission}
              onChange={(e) => onChange({ ...form, commission: parseFloat(e.target.value) || 0 })}
              className="w-full bg-card/80 border border-game-border rounded-xl px-3 py-2 text-sm text-foreground font-mono focus:outline-none focus:border-violet-500/40 transition-colors"
            />
          </div>
          <div>
            <label className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-1 block">
              Score Min
            </label>
            <input
              type="number"
              step="50"
              min="0"
              max="1000"
              value={form.min_credit_score}
              onChange={(e) => onChange({ ...form, min_credit_score: parseInt(e.target.value) || 0 })}
              className="w-full bg-card/80 border border-game-border rounded-xl px-3 py-2 text-sm text-foreground font-mono focus:outline-none focus:border-violet-500/40 transition-colors"
            />
          </div>
          <div>
            <label className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-1 block">
              Renda Min R$
            </label>
            <input
              type="number"
              step="500"
              min="0"
              value={form.min_income}
              onChange={(e) => onChange({ ...form, min_income: parseFloat(e.target.value) || 0 })}
              className="w-full bg-card/80 border border-game-border rounded-xl px-3 py-2 text-sm text-foreground font-mono focus:outline-none focus:border-violet-500/40 transition-colors"
            />
          </div>
        </div>

        {/* Annual fee - only for credit cards */}
        <AnimatePresence>
          {isCreditCard && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
            >
              <div className="p-3 rounded-xl bg-amber-500/[0.04] border border-amber-500/15 space-y-2">
                <div className="flex items-center gap-2">
                  <CalendarClock className="w-3.5 h-3.5 text-amber-400" />
                  <label className="text-[9px] uppercase tracking-wider text-amber-400/80 font-bold">
                    Anuidade R$/ano
                  </label>
                </div>
                <input
                  type="number"
                  step="10"
                  min="0"
                  value={form.annual_fee}
                  onChange={(e) => onChange({ ...form, annual_fee: parseFloat(e.target.value) || 0 })}
                  className="w-full bg-card/80 border border-amber-500/20 rounded-xl px-3 py-2 text-sm text-foreground font-mono focus:outline-none focus:border-amber-500/40 transition-colors"
                  placeholder="0 = sem anuidade"
                />
                {form.annual_fee > 0 && (
                  <p className="text-[10px] text-amber-400/70">
                    Receita mensal por cartao: R$ {(form.annual_fee / 12).toFixed(2)}
                  </p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Strategic effect preview */}
        {effect && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-500/[0.06] border border-amber-500/10"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 mt-0.5 shrink-0" />
            <p className="text-[11px] text-amber-300/90 leading-relaxed">{effect}</p>
          </motion.div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-2 pt-1">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onSubmit}
            disabled={isLoading || !form.name.trim()}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-violet-500/15 border border-violet-500/20 text-violet-300 text-sm font-bold hover:bg-violet-500/25 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <div className="w-4 h-4 border-2 border-violet-400/30 border-t-violet-400 rounded-full animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            {submitLabel}
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={onCancel}
            className="p-2.5 rounded-xl hover:bg-game-surface-hover text-muted-foreground hover:text-secondary-foreground transition-all"
          >
            <X className="w-4 h-4" />
          </motion.button>
        </div>
      </div>
    </motion.div>
  )
}

// ── Delete confirmation ────────────────────────────────────────────────

function DeleteConfirm({
  productName,
  onConfirm,
  onCancel,
  isLoading,
}: {
  productName: string
  onConfirm: () => void
  onCancel: () => void
  isLoading: boolean
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="p-3 rounded-xl bg-red-500/[0.06] border border-red-500/15 space-y-2"
    >
      <p className="text-[11px] text-red-300">
        Excluir <span className="font-bold">{productName}</span>? Esta acao nao pode ser desfeita.
      </p>
      <div className="flex items-center gap-2">
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={onConfirm}
          disabled={isLoading}
          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-red-500/15 border border-red-500/20 text-red-300 text-xs font-bold hover:bg-red-500/25 transition-all disabled:opacity-40"
        >
          {isLoading ? (
            <div className="w-3.5 h-3.5 border-2 border-red-400/30 border-t-red-400 rounded-full animate-spin" />
          ) : (
            <Trash2 className="w-3.5 h-3.5" />
          )}
          Confirmar
        </motion.button>
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={onCancel}
          className="px-3 py-2 rounded-xl hover:bg-game-surface-hover text-muted-foreground text-xs font-bold transition-all"
        >
          Cancelar
        </motion.button>
      </div>
    </motion.div>
  )
}

// ── Main component ─────────────────────────────────────────────────────

export function ProductManagement({ sessionId, products, onProductsChange }: ProductManagementProps) {
  const [showNewForm, setShowNewForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [formData, setFormData] = useState<ProductFormData>(EMPTY_FORM)
  const [isLoading, setIsLoading] = useState(false)

  // Recommendation state
  const [recommendation, setRecommendation] = useState<ProductRecommendation | null>(null)
  const [isRecommending, setIsRecommending] = useState(false)

  // ── Handlers ──

  async function handleRecommend() {
    setIsRecommending(true)
    setRecommendation(null)
    try {
      const rec = await api.recommendProduct(sessionId)
      setRecommendation(rec)
    } catch {
      // error handled by api layer
    } finally {
      setIsRecommending(false)
    }
  }

  function applyRecommendation() {
    if (!recommendation) return
    setFormData({
      name: recommendation.name,
      product_type: recommendation.product_type,
      interest_rate: recommendation.interest_rate,
      commission: recommendation.commission,
      annual_fee: recommendation.annual_fee,
      min_credit_score: recommendation.min_credit_score,
      min_income: recommendation.min_income,
    })
    setShowNewForm(true)
    setEditingId(null)
    setDeletingId(null)
    setRecommendation(null)
  }

  async function handleCreate() {
    setIsLoading(true)
    try {
      await api.createProduct(sessionId, {
        name: formData.name,
        product_type: formData.product_type,
        interest_rate: formData.interest_rate,
        commission: formData.commission,
        annual_fee: formData.annual_fee,
        min_credit_score: formData.min_credit_score,
        min_income: formData.min_income,
      })
      setShowNewForm(false)
      setFormData(EMPTY_FORM)
      onProductsChange()
    } catch {
      // error handled by api layer
    } finally {
      setIsLoading(false)
    }
  }

  async function handleUpdate(productId: number) {
    setIsLoading(true)
    try {
      await api.updateProduct(sessionId, productId, {
        name: formData.name,
        product_type: formData.product_type,
        interest_rate: formData.interest_rate,
        commission: formData.commission,
        annual_fee: formData.annual_fee,
        min_credit_score: formData.min_credit_score,
        min_income: formData.min_income,
      })
      setEditingId(null)
      setFormData(EMPTY_FORM)
      onProductsChange()
    } catch {
      // error handled by api layer
    } finally {
      setIsLoading(false)
    }
  }

  async function handleDelete(productId: number) {
    setIsLoading(true)
    try {
      await api.deleteProduct(sessionId, productId)
      setDeletingId(null)
      onProductsChange()
    } catch {
      // error handled by api layer
    } finally {
      setIsLoading(false)
    }
  }

  async function handleToggleActive(product: Product) {
    try {
      await api.updateProduct(sessionId, product.id, {
        is_active: !product.is_active,
      })
      onProductsChange()
    } catch {
      // error handled by api layer
    }
  }

  function startEdit(product: Product) {
    setEditingId(product.id)
    setShowNewForm(false)
    setDeletingId(null)
    setFormData({
      name: product.name,
      product_type: product.product_type,
      interest_rate: product.interest_rate,
      commission: product.commission,
      annual_fee: product.annual_fee ?? 0,
      min_credit_score: product.min_credit_score,
      min_income: product.min_income,
    })
  }

  function startNew() {
    setShowNewForm(true)
    setEditingId(null)
    setDeletingId(null)
    setFormData(EMPTY_FORM)
  }

  // ── Render ──

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-violet-500/15 flex items-center justify-center">
            <Package className="w-4 h-4 text-violet-400" />
          </div>
          <div>
            <h3 className="text-sm font-black text-foreground tracking-tight">Produtos</h3>
            <p className="text-[10px] text-muted-foreground">
              {products.length} produto{products.length !== 1 ? "s" : ""} cadastrado{products.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>

        {!showNewForm && (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={startNew}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-500/15 border border-violet-500/20 text-violet-300 text-xs font-bold hover:bg-violet-500/25 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            Novo
          </motion.button>
        )}
      </div>

      {/* Recommend button */}
      {!showNewForm && !recommendation && (
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={handleRecommend}
          disabled={isRecommending}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500/10 to-violet-500/10 border border-amber-500/20 text-amber-300 text-xs font-bold hover:from-amber-500/15 hover:to-violet-500/15 transition-all disabled:opacity-50"
        >
          {isRecommending ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Wand2 className="w-3.5 h-3.5" />
          )}
          {isRecommending ? "Analisando saude financeira..." : "Recomendar Produto Lucrativo"}
        </motion.button>
      )}

      {/* Recommendation card */}
      <AnimatePresence>
        {recommendation && (
          <RecommendationCard
            recommendation={recommendation}
            onApply={applyRecommendation}
            onDismiss={() => setRecommendation(null)}
          />
        )}
      </AnimatePresence>

      {/* New product form */}
      <AnimatePresence>
        {showNewForm && (
          <ProductForm
            form={formData}
            onChange={setFormData}
            onSubmit={handleCreate}
            onCancel={() => {
              setShowNewForm(false)
              setFormData(EMPTY_FORM)
            }}
            submitLabel="Criar Produto"
            isLoading={isLoading}
          />
        )}
      </AnimatePresence>

      {/* Products list */}
      <div className="space-y-2">
        <AnimatePresence mode="popLayout">
          {products.map((product, index) => {
            const effect = getStrategicEffect(product)
            const isEditing = editingId === product.id
            const isDeleting = deletingId === product.id
            const isCreditCard = product.product_type === "credit_card"
            const hasAnnualFee = isCreditCard && (product.annual_fee ?? 0) > 0

            return (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ delay: index * 0.03 }}
                layout
              >
                {/* Edit form inline */}
                {isEditing ? (
                  <ProductForm
                    form={formData}
                    onChange={setFormData}
                    onSubmit={() => handleUpdate(product.id)}
                    onCancel={() => {
                      setEditingId(null)
                      setFormData(EMPTY_FORM)
                    }}
                    submitLabel="Salvar"
                    isLoading={isLoading}
                  />
                ) : isDeleting ? (
                  <DeleteConfirm
                    productName={product.name}
                    onConfirm={() => handleDelete(product.id)}
                    onCancel={() => setDeletingId(null)}
                    isLoading={isLoading}
                  />
                ) : (
                  /* Product card */
                  <div
                    className={`p-3 rounded-xl border transition-all ${
                      product.is_active
                        ? "bg-game-surface border-game-border hover:bg-game-surface-hover"
                        : "bg-card/40 border-game-border-subtle opacity-60"
                    }`}
                  >
                    {/* Row 1: name + actions */}
                    <div className="flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-foreground truncate">{product.name}</p>
                          {!product.is_active && (
                            <span className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider bg-game-track/40 text-muted-foreground">
                              Inativo
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-muted-foreground">
                          {PRODUCT_TYPE_LABELS[product.product_type] || product.product_type.replace(/_/g, " ")}
                        </p>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-1">
                        <motion.button
                          whileHover={{ scale: 1.15 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={() => handleToggleActive(product)}
                          className={`p-1.5 rounded-lg transition-all ${
                            product.is_active
                              ? "text-emerald-400 hover:bg-emerald-500/15"
                              : "text-muted-foreground hover:bg-game-surface-hover hover:text-muted-foreground"
                          }`}
                          title={product.is_active ? "Desativar" : "Ativar"}
                        >
                          {product.is_active ? (
                            <ToggleRight className="w-4 h-4" />
                          ) : (
                            <ToggleLeft className="w-4 h-4" />
                          )}
                        </motion.button>
                        <motion.button
                          whileHover={{ scale: 1.15 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={() => startEdit(product)}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-cyan-400 hover:bg-cyan-500/15 transition-all"
                          title="Editar"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </motion.button>
                        <motion.button
                          whileHover={{ scale: 1.15 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={() => {
                            setDeletingId(product.id)
                            setEditingId(null)
                          }}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/15 transition-all"
                          title="Excluir"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </motion.button>
                      </div>
                    </div>

                    {/* Row 2: stats */}
                    <div className={`mt-2.5 grid gap-1.5 ${hasAnnualFee ? "grid-cols-5" : "grid-cols-4"}`}>
                      <div className="px-2 py-1.5 rounded-lg bg-card/60">
                        <p className="text-[8px] uppercase tracking-wider text-muted-foreground font-bold">Taxa</p>
                        <p className="text-xs font-black text-emerald-400 font-mono">{product.interest_rate}%</p>
                      </div>
                      <div className="px-2 py-1.5 rounded-lg bg-card/60">
                        <p className="text-[8px] uppercase tracking-wider text-muted-foreground font-bold">Comissao</p>
                        <p className="text-xs font-black text-sky-400 font-mono">R${product.commission}</p>
                      </div>
                      {hasAnnualFee && (
                        <div className="px-2 py-1.5 rounded-lg bg-amber-500/[0.06] border border-amber-500/10">
                          <p className="text-[8px] uppercase tracking-wider text-amber-400/70 font-bold">Anuidade</p>
                          <p className="text-xs font-black text-amber-400 font-mono">R${product.annual_fee}</p>
                        </div>
                      )}
                      <div className="px-2 py-1.5 rounded-lg bg-card/60">
                        <p className="text-[8px] uppercase tracking-wider text-muted-foreground font-bold">Score</p>
                        <p className="text-xs font-black text-amber-400 font-mono">{product.min_credit_score}</p>
                      </div>
                      <div className="px-2 py-1.5 rounded-lg bg-card/60">
                        <p className="text-[8px] uppercase tracking-wider text-muted-foreground font-bold">Renda</p>
                        <p className="text-xs font-black text-secondary-foreground font-mono">
                          {product.min_income >= 1000
                            ? `${(product.min_income / 1000).toFixed(product.min_income % 1000 === 0 ? 0 : 1)}K`
                            : product.min_income}
                        </p>
                      </div>
                    </div>

                    {/* Row 3: strategic effect */}
                    {effect && (
                      <div className="mt-2">
                        <StrategicBadge text={effect} />
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>

      {/* Empty state */}
      {products.length === 0 && !showNewForm && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center justify-center py-10 space-y-3"
        >
          <div className="w-12 h-12 rounded-2xl bg-violet-500/10 flex items-center justify-center">
            <Package className="w-6 h-6 text-violet-500/40" />
          </div>
          <div className="text-center">
            <p className="text-sm font-bold text-muted-foreground">Nenhum produto</p>
            <p className="text-[11px] text-muted-foreground/60 mt-0.5">Crie seu primeiro produto bancario</p>
          </div>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={startNew}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-violet-500/15 border border-violet-500/20 text-violet-300 text-xs font-bold hover:bg-violet-500/25 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            Novo Produto
          </motion.button>
        </motion.div>
      )}
    </div>
  )
}
