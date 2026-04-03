"use client"

import { useState, useMemo } from "react"
import { motion } from "framer-motion"
import {
    PiggyBank, CheckCircle2, XCircle, AlertTriangle,
    DollarSign, Clock, Percent, Loader2,
    TrendingUp, Calendar, Banknote, Shield,
} from "lucide-react"
import { useGameStore } from "@/lib/store"
import type { Client } from "@/lib/types"
import {
    SectionHeader, ActionButton, DataCell, formatMoney,
} from "./ComputerScreenShell"

// ═══════════════════════════════════════════════════════════════════
// Props
// ═══════════════════════════════════════════════════════════════════

interface PensionScreenProps {
    client: Client
    sessionId: number
    onClose: () => void
}

// ═══════════════════════════════════════════════════════════════════
// Constants
// ═══════════════════════════════════════════════════════════════════

const MATURITY_OPTIONS = [
    { months: 60, label: "5 anos", years: 5 },
    { months: 120, label: "10 anos", years: 10 },
    { months: 180, label: "15 anos", years: 15 },
    { months: 240, label: "20 anos", years: 20 },
    { months: 360, label: "30 anos", years: 30 },
]

const PLAN_INFO = {
    pgbl: {
        label: "PGBL",
        desc: "Plano Gerador de Benefício Livre",
        detail: "Dedutível no IR até 12% da renda. Ideal para quem faz declaração completa.",
        color: "#10b981",
    },
    vgbl: {
        label: "VGBL",
        desc: "Vida Gerador de Benefício Livre",
        detail: "IR incide apenas sobre os rendimentos. Ideal para declaração simplificada.",
        color: "#0ea5e9",
    },
}

// ═══════════════════════════════════════════════════════════════════
// PensionScreen
// ═══════════════════════════════════════════════════════════════════

export function PensionScreen({ client, sessionId, onClose }: PensionScreenProps) {
    const { serveClient, products } = useGameStore()
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [selectedMaturity, setSelectedMaturity] = useState<number | null>(null)
    const [planType] = useState<"pgbl" | "vgbl">("vgbl")

    const details = client.demand_details as Record<string, unknown> | undefined
    const monthlyContribution = (details?.monthly_contribution as number) || 500
    const requestedMaturity = (details?.maturity_months as number) || 120

    const effectiveMaturity = selectedMaturity ?? requestedMaturity

    // Find pension product
    const pensionProduct = products.find((p) => p.product_type === "pension" && p.is_active)

    // Contribution as % of income
    const contributionPct = useMemo(() => {
        if (client.income <= 0) return 0
        return (monthlyContribution / client.income) * 100
    }, [monthlyContribution, client.income])

    // Simulation
    const simulation = useMemo(() => {
        // Estimated annual return (conservative: 6% a.a., moderate: 8% a.a.)
        const annualReturn = 0.08
        const monthlyReturn = Math.pow(1 + annualReturn, 1 / 12) - 1
        const months = effectiveMaturity
        const totalContributed = monthlyContribution * months

        // Future value of ordinary annuity
        const futureValue = monthlyContribution * ((Math.pow(1 + monthlyReturn, months) - 1) / monthlyReturn)
        const totalReturn = futureValue - totalContributed
        const returnPct = totalContributed > 0 ? (totalReturn / totalContributed) * 100 : 0

        // Admin fee (from product or default 1.5%)
        const adminFeePct = pensionProduct?.annual_fee || 1.5
        const estimatedAdminFees = futureValue * (adminFeePct / 100) * (months / 12)

        return {
            totalContributed: Math.round(totalContributed * 100) / 100,
            futureValue: Math.round(futureValue * 100) / 100,
            totalReturn: Math.round(totalReturn * 100) / 100,
            returnPct: Math.round(returnPct * 10) / 10,
            monthlyReturn: Math.round(monthlyReturn * 100_000) / 100_000,
            adminFeePct,
            estimatedAdminFees: Math.round(estimatedAdminFees * 100) / 100,
        }
    }, [monthlyContribution, effectiveMaturity, pensionProduct])

    // Eligibility checks
    const eligibilityChecks = useMemo(() => {
        const checks = [
            {
                label: "Renda mínima",
                met: client.income >= 1500,
                detail: formatMoney(client.income) + "/mês",
            },
            {
                label: "Contribuição viável",
                met: contributionPct <= 15,
                detail: `${contributionPct.toFixed(1)}% da renda`,
            },
            {
                label: "Score de crédito",
                met: client.credit_score >= 300,
                detail: `Score: ${client.credit_score}`,
            },
            {
                label: "Cliente ativo",
                met: client.is_bank_client,
                detail: client.is_bank_client ? "Sim" : "Novo cliente",
            },
        ]
        return checks
    }, [client, contributionPct])

    const allChecksMet = eligibilityChecks.every((c) => c.met) && !!pensionProduct

    async function handleApprove() {
        if (!pensionProduct) return
        setLoading(true)
        try {
            await serveClient(client.id, {
                type: "sell_product",
                product_id: pensionProduct.id,
                monthly_contribution: monthlyContribution,
                maturity_months: effectiveMaturity,
            })
            onClose()
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Erro ao criar previdência"
            setError(message)
        } finally {
            setLoading(false)
        }
    }

    async function handleDeny() {
        setLoading(true)
        try {
            await serveClient(client.id, { type: "sell_product", denied: true })
            onClose()
        } finally {
            setLoading(false)
        }
    }

    // No pension product
    if (!pensionProduct) {
        return (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                <div className="flex items-center gap-3 p-4 rounded-lg bg-amber-500/5 border border-amber-500/10">
                    <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                    <div>
                        <p className="text-[13px] font-mono font-bold text-amber-400">Produto Indisponível</p>
                        <p className="text-[11px] font-mono text-muted-foreground mt-1">
                            Nenhum produto de previdência privada ativo. Crie um na aba de Produtos.
                        </p>
                    </div>
                </div>
                <ActionButton onClick={handleDeny} label="Dispensar Cliente" variant="danger" icon={XCircle} loading={loading} />
                <ActionButton onClick={onClose} label="Cancelar" variant="ghost" icon={XCircle} />
            </motion.div>
        )
    }

    const plan = PLAN_INFO[planType]

    return (
        <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="space-y-5"
        >
            {/* Section 1: Plano & Contribuição */}
            <div>
                <SectionHeader label="Plano de Previdência" color="violet" />

                <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="space-y-3"
                >
                    {/* Plan type badge */}
                    <div
                        className="flex items-center gap-3 px-4 py-3 rounded-lg border"
                        style={{ backgroundColor: `${plan.color}08`, borderColor: `${plan.color}20` }}
                    >
                        <div
                            className="w-10 h-10 rounded-lg flex items-center justify-center"
                            style={{ backgroundColor: `${plan.color}15` }}
                        >
                            <PiggyBank className="w-5 h-5" style={{ color: plan.color }} />
                        </div>
                        <div className="flex-1">
                            <div className="flex items-center gap-2">
                                <p className="text-[13px] font-mono font-bold" style={{ color: plan.color }}>
                                    {plan.label}
                                </p>
                                <span className="text-[9px] font-mono text-muted-foreground/60">
                                    {plan.desc}
                                </span>
                            </div>
                            <p className="text-[10px] font-mono text-muted-foreground/70 mt-0.5">
                                {plan.detail}
                            </p>
                        </div>
                    </div>

                    {/* Contribution details */}
                    <div className="rounded-lg border border-violet-500/15 overflow-hidden">
                        <div className="grid grid-cols-3 gap-px bg-game-border/30">
                            <DataCell label="Contribuição Mensal" value={formatMoney(monthlyContribution)} icon={DollarSign} color="#8b5cf6" />
                            <DataCell label="% da Renda" value={`${contributionPct.toFixed(1)}%`} icon={Percent} color="#8b5cf6" />
                            <DataCell label="Taxa Admin." value={`${simulation.adminFeePct}% a.a.`} icon={Shield} color="#8b5cf6" />
                        </div>
                    </div>
                </motion.div>
            </div>

            {/* Section 2: Prazo */}
            <div>
                <SectionHeader label="Prazo de Maturidade" color="cyan" />

                <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                >
                    <div className="flex gap-1.5">
                        {MATURITY_OPTIONS.map((opt) => (
                            <motion.button
                                key={opt.months}
                                whileHover={{ scale: 1.03 }}
                                whileTap={{ scale: 0.97 }}
                                onClick={() => setSelectedMaturity(opt.months)}
                                className={`flex-1 py-2 px-1 rounded-lg text-[10px] font-mono font-bold transition-all border ${effectiveMaturity === opt.months
                                        ? "bg-violet-500/15 border-violet-500/30 text-violet-400 shadow-[0_0_10px_rgba(139,92,246,0.1)]"
                                        : "bg-card/60 border-game-border text-muted-foreground hover:border-game-border-hover"
                                    }`}
                            >
                                {opt.label}
                            </motion.button>
                        ))}
                    </div>
                </motion.div>
            </div>

            {/* Section 3: Elegibilidade */}
            <div>
                <SectionHeader label="Análise de Elegibilidade" color={allChecksMet ? "emerald" : "amber"} />

                <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="space-y-2"
                >
                    {eligibilityChecks.map((check, i) => (
                        <motion.div
                            key={i}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.1 + i * 0.08 }}
                            className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${check.met
                                    ? "bg-emerald-500/5 border-emerald-500/10"
                                    : "bg-red-500/5 border-red-500/10"
                                }`}
                        >
                            {check.met ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                                <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                            )}
                            <span className={`text-[11px] font-mono font-bold flex-1 ${check.met ? "text-emerald-300" : "text-red-300"}`}>
                                {check.label}
                            </span>
                            {check.detail && (
                                <span className="text-[9px] font-mono text-muted-foreground/60">{check.detail}</span>
                            )}
                        </motion.div>
                    ))}
                </motion.div>
            </div>

            {/* Section 4: Simulação de Rendimento */}
            <div>
                <SectionHeader label="Projeção de Rendimento" color="emerald" />

                <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="space-y-3"
                >
                    {/* Big numbers */}
                    <div className="grid grid-cols-2 gap-1.5">
                        <div className="p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
                            <div className="flex items-center gap-1.5 mb-1">
                                <TrendingUp className="w-3 h-3 text-emerald-500/60" />
                                <span className="text-[8px] font-mono text-emerald-500/60 uppercase tracking-wider">Valor Projetado</span>
                            </div>
                            <p className="text-[18px] font-mono font-black tabular-nums text-emerald-400">
                                {formatMoney(simulation.futureValue)}
                            </p>
                            <p className="text-[9px] font-mono text-emerald-400/60">em {Math.round(effectiveMaturity / 12)} anos</p>
                        </div>
                        <div className="p-3 rounded-lg bg-violet-500/5 border border-violet-500/10">
                            <div className="flex items-center gap-1.5 mb-1">
                                <Banknote className="w-3 h-3 text-violet-500/60" />
                                <span className="text-[8px] font-mono text-violet-500/60 uppercase tracking-wider">Rendimento</span>
                            </div>
                            <p className="text-[18px] font-mono font-black tabular-nums text-violet-400">
                                +{formatMoney(simulation.totalReturn)}
                            </p>
                            <p className="text-[9px] font-mono text-violet-400/60">+{simulation.returnPct}% total</p>
                        </div>
                    </div>

                    {/* Detail row */}
                    <div className="rounded-lg border border-game-border overflow-hidden">
                        <div className="grid grid-cols-3 gap-px bg-game-border/30">
                            <DataCell label="Total Contribuído" value={formatMoney(simulation.totalContributed)} icon={DollarSign} color="#8b5cf6" />
                            <DataCell label="Prazo" value={`${effectiveMaturity} meses`} icon={Calendar} color="#06b6d4" />
                            <DataCell label="Custos Admin. Est." value={formatMoney(simulation.estimatedAdminFees)} icon={Percent} color="#f59e0b" />
                        </div>
                    </div>

                    {/* Disclaimer */}
                    <div className="px-3 py-2 rounded-lg bg-amber-500/5 border border-amber-500/10">
                        <p className="text-[9px] font-mono text-amber-400/80">
                            <AlertTriangle className="w-3 h-3 inline mr-1" />
                            Projeção estimada com retorno de 8% a.a. Valores reais podem variar conforme o mercado.
                            Rentabilidade passada não garante rentabilidade futura.
                        </p>
                    </div>
                </motion.div>
            </div>

            {/* Error */}
            {error && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-500/5 border border-red-500/15">
                    <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                    <span className="text-[10px] font-mono font-bold text-red-400">{error}</span>
                </div>
            )}

            {/* Action Buttons */}
            <div className="space-y-2 pt-2">
                <ActionButton
                    onClick={handleApprove}
                    label={`Contratar Previdência — ${formatMoney(monthlyContribution)}/mês`}
                    icon={CheckCircle2}
                    variant="primary"
                    loading={loading}
                    disabled={!allChecksMet}
                />
                <ActionButton
                    onClick={handleDeny}
                    label="Recusar Previdência"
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
