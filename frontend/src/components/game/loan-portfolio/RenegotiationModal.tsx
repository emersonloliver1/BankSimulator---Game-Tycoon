'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { BadgeDollarSign, CheckCircle2, Loader2, RefreshCw, ShieldAlert, Sparkles } from 'lucide-react'

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { api } from '@/lib/api'
import type {
  RenegotiationPreview,
  RenegotiationSubmitResult,
} from '@/lib/types'

import { formatMoney } from './formatters'

type RenegotiationTarget = {
  id: number
  type: 'loan' | 'card'
  name: string
  subtitle: string
}

interface RenegotiationModalProps {
  sessionId: number
  target: RenegotiationTarget | null
  onClose: () => void
  onCompleted: () => Promise<void> | void
}

export function RenegotiationModal({
  sessionId,
  target,
  onClose,
  onCompleted,
}: RenegotiationModalProps) {
  const [preview, setPreview] = useState<RenegotiationPreview | null>(null)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [result, setResult] = useState<RenegotiationSubmitResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!target) return
    let mounted = true
    setLoading(true)
    setPreview(null)
    setResult(null)
    setSelectedKey(null)

    const fetchPreview = async () => {
      try {
        const data = target.type === 'loan'
          ? await api.getLoanRenegotiationPreview(sessionId, target.id)
          : await api.getCardRenegotiationPreview(sessionId, target.id)
        if (!mounted) return
        setPreview(data)
        setSelectedKey(data.recommended_offer_key ?? data.offers[0]?.key ?? null)
      } finally {
        if (mounted) setLoading(false)
      }
    }

    void fetchPreview()
    return () => {
      mounted = false
    }
  }, [sessionId, target])

  async function handleSubmit() {
    if (!target || !selectedKey || submitting) return
    setSubmitting(true)
    try {
      const response = target.type === 'loan'
        ? await api.submitLoanRenegotiation(sessionId, target.id, { offer_key: selectedKey })
        : await api.submitCardRenegotiation(sessionId, target.id, { offer_key: selectedKey })
      setResult(response)
      await onCompleted()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-w-3xl border border-cyan-400/20 bg-[radial-gradient(circle_at_top_right,rgba(34,211,238,0.18),transparent_32%),radial-gradient(circle_at_bottom_left,rgba(245,158,11,0.16),transparent_34%),linear-gradient(145deg,rgba(7,15,21,0.98),rgba(17,24,39,0.94))] p-0 text-white"
      >
        <div className="overflow-hidden rounded-xl">
          <DialogHeader className="border-b border-white/10 px-6 py-5">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.25em] text-cyan-200/70">
              <RefreshCw className="h-3.5 w-3.5" />
              Desk de Recuperacao
            </div>
            <DialogTitle className="text-2xl font-black text-white">
              {target?.name ?? 'Renegociacao'}
            </DialogTitle>
            <DialogDescription className="max-w-2xl text-[12px] text-slate-300">
              {target?.subtitle}. Monte uma proposta formal, estime a chance de aceite e aplique o novo acordo sem sair da carteira.
            </DialogDescription>
          </DialogHeader>

          {loading ? (
            <div className="flex min-h-[340px] items-center justify-center gap-3 text-slate-300">
              <Loader2 className="h-5 w-5 animate-spin" />
              Carregando cenarios de renegociacao...
            </div>
          ) : preview ? (
            <div className="space-y-5 px-6 py-5">
              <div className="grid gap-3 md:grid-cols-3">
                <MetricCard label="Divida consolidada" value={formatMoney(preview.debt_amount)} accent="text-amber-300" />
                <MetricCard label={preview.payment_label} value={formatMoney(preview.current_payment)} accent="text-rose-300" />
                <MetricCard label="Historico anterior" value={preview.last_case ? `Dia ${preview.last_case.created_day}` : 'Nenhum'} accent="text-cyan-200" />
              </div>

              {!preview.eligible ? (
                <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-red-200">
                  <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em]">
                    <ShieldAlert className="h-4 w-4" />
                    Inelegivel
                  </div>
                  <ul className="space-y-1 text-sm">
                    {preview.reasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <>
                  <div className="rounded-[1.4rem] border border-white/10 bg-white/[0.03] p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-cyan-100/70">
                          Pacotes Disponiveis
                        </p>
                        <p className="mt-1 text-sm text-slate-300">
                          A recomendacao automatica busca maximizar recuperacao sem derrubar a chance de aceite.
                        </p>
                      </div>
                      <div className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-200">
                        Recomendado: {preview.recommended_offer_key ?? 'manual'}
                      </div>
                    </div>

                    <div className="grid gap-3 md:grid-cols-3">
                      {preview.offers.map((offer, index) => {
                        const selected = selectedKey === offer.key
                        return (
                          <motion.button
                            key={offer.key}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.05 }}
                            onClick={() => setSelectedKey(offer.key)}
                            className={[
                              'relative overflow-hidden rounded-[1.25rem] border p-4 text-left transition-all',
                              selected
                                ? 'border-cyan-300/50 bg-cyan-300/[0.12] shadow-[0_0_30px_rgba(34,211,238,0.12)]'
                                : 'border-white/10 bg-white/[0.02] hover:border-cyan-400/25 hover:bg-white/[0.05]',
                            ].join(' ')}
                          >
                            <div className="mb-3 flex items-center justify-between">
                              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white">{offer.label}</p>
                              {preview.recommended_offer_key === offer.key && (
                                <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.2em] text-amber-200">
                                  IA
                                </span>
                              )}
                            </div>
                            <div className="space-y-2">
                              <OfferLine label="Nova parcela" value={formatMoney(offer.monthly_payment)} accent="text-emerald-300" />
                              <OfferLine label="Prazo" value={`${offer.term_months}x`} />
                              <OfferLine label="Taxa anual" value={`${offer.interest_rate.toFixed(2)}%`} />
                              <OfferLine label="Alivio" value={`${offer.payment_relief_pct.toFixed(1)}%`} accent="text-cyan-200" />
                              <OfferLine label="Desconto de encargos" value={`${offer.late_fee_discount_pct.toFixed(0)}%`} />
                              <OfferLine label="Recuperacao projetada" value={formatMoney(offer.projected_recovery)} />
                            </div>
                            {selected && (
                              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-[linear-gradient(90deg,#22d3ee,#f59e0b)]" />
                            )}
                          </motion.button>
                        )
                      })}
                    </div>
                  </div>

                  <AnimatePresence>
                    {result && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        className={`rounded-2xl border p-4 ${
                          result.accepted
                            ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-100'
                            : 'border-amber-400/25 bg-amber-400/10 text-amber-100'
                        }`}
                      >
                        <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em]">
                          {result.accepted ? <CheckCircle2 className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                          {result.message}
                        </div>
                        <p className="text-sm">
                          Chance estimada: {(result.reaction_chance * 100).toFixed(0)}%. {result.reaction_reason}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-3">
                    <div className="flex items-center gap-2 text-[11px] text-slate-300">
                      <BadgeDollarSign className="h-4 w-4 text-cyan-200" />
                      O novo acordo substitui o atraso atual e volta o contrato para acompanhamento normal.
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={onClose}
                        className="rounded-xl border border-white/10 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300 transition-colors hover:bg-white/[0.05]"
                      >
                        Fechar
                      </button>
                      <button
                        onClick={() => void handleSubmit()}
                        disabled={!selectedKey || submitting}
                        className="rounded-xl border border-cyan-300/30 bg-cyan-300/15 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.18em] text-cyan-100 transition-all hover:bg-cyan-300/25 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {submitting ? 'Aplicando...' : 'Enviar Proposta'}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function MetricCard({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">{label}</p>
      <p className={`mt-2 text-lg font-black ${accent ?? 'text-white'}`}>{value}</p>
    </div>
  )
}

function OfferLine({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[10px] uppercase tracking-[0.18em] text-slate-400">{label}</span>
      <span className={`text-sm font-bold ${accent ?? 'text-slate-100'}`}>{value}</span>
    </div>
  )
}
