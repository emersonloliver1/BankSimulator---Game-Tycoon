"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Settings, AlertTriangle, X, Loader2 } from "lucide-react"
import { api } from "@/lib/api"

interface LateFeesConfigProps {
  sessionId: number
  initialPolicy: {
    late_fee_rate: number
    late_penalty_pct: number
    card_late_fee_rate: number
  }
  onSaved?: () => void
  onClose: () => void
}

interface SliderRowProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  suffix: string
  onChange: (v: number) => void
}

function SliderRow({ label, value, min, max, step, suffix, onChange }: SliderRowProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted-foreground">{label}</span>
        <span className="font-mono text-sm font-bold text-emerald-400 tabular-nums">
          {value.toFixed(1)}{suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-2 rounded-full appearance-none cursor-pointer bg-game-track accent-emerald-500"
      />
      <div className="flex justify-between">
        <span className="text-[9px] text-muted-foreground/60 font-mono">{min}</span>
        <span className="text-[9px] text-muted-foreground/60 font-mono">{max}</span>
      </div>
    </div>
  )
}

export function LateFeesConfig({
  sessionId,
  initialPolicy,
  onSaved,
  onClose,
}: LateFeesConfigProps) {
  const [lateFeeRate, setLateFeeRate] = useState(initialPolicy.late_fee_rate)
  const [latePenaltyPct, setLatePenaltyPct] = useState(initialPolicy.late_penalty_pct)
  const [cardLateFeeRate, setCardLateFeeRate] = useState(initialPolicy.card_late_fee_rate)
  const [saving, setSaving] = useState(false)

  const showWarning = lateFeeRate > 2.0 || cardLateFeeRate > 2.0

  async function handleSave() {
    setSaving(true)
    try {
      await api.updatePolicy(sessionId, {
        late_fee_rate: lateFeeRate,
        late_penalty_pct: latePenaltyPct,
        card_late_fee_rate: cardLateFeeRate,
      })
      onSaved?.()
    } catch {
      // silently fail — caller can handle via onSaved absence
    } finally {
      setSaving(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="w-full max-w-sm rounded-xl bg-card/95 backdrop-blur-sm border border-game-border p-5 shadow-xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <Settings className="w-4 h-4 text-emerald-400" />
          <h3 className="text-sm font-black uppercase tracking-wide text-secondary-foreground">
            Politica de Juros Mora
          </h3>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-md hover:bg-game-surface transition-colors text-muted-foreground hover:text-foreground"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Sliders */}
      <div className="space-y-4">
        <SliderRow
          label="Taxa Mora Emprestimos"
          value={lateFeeRate}
          min={0.5} max={3.0} step={0.1}
          suffix="% a.m."
          onChange={setLateFeeRate}
        />
        <SliderRow
          label="Multa Atraso"
          value={latePenaltyPct}
          min={0} max={5.0} step={0.5}
          suffix="%"
          onChange={setLatePenaltyPct}
        />
        <SliderRow
          label="Taxa Mora Cartoes"
          value={cardLateFeeRate}
          min={0.5} max={5.0} step={0.1}
          suffix="% a.m."
          onChange={setCardLateFeeRate}
        />
      </div>

      {/* Warning */}
      {showWarning && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="mt-4 flex items-start gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400"
        >
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <p className="text-xs font-medium leading-relaxed">
            Taxa alta reduz satisfacao e aumenta inadimplencia
          </p>
        </motion.div>
      )}

      {/* Save button */}
      <button
        onClick={handleSave}
        disabled={saving}
        className="mt-5 w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition-all border cursor-pointer bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border-emerald-500/30 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
        {saving ? "Salvando..." : "Salvar"}
      </button>
    </motion.div>
  )
}
