"use client"

import { useState, useCallback } from "react"
import { motion } from "framer-motion"
import {
  CheckCircle2, DollarSign, Package, ArrowRight, Landmark, HandCoins,
  Clock, Percent, TrendingDown, Loader2, Briefcase,
} from "lucide-react"
import { api } from "@/lib/api"
import type { CompleteRegistrationResponse, PreApprovedLoan, QuickLoanContractResponse } from "@/lib/types"
import { ActionButton } from "./SharedComponents"
import { formatMoney } from "./helpers"

interface DirectLoanContractProps {
  sessionId: number
  clientId: number
  clientName: string
  preApprovedLoans: PreApprovedLoan[]
  completionResult: CompleteRegistrationResponse
  onComplete: (contracted: boolean) => void
  onOpenCreditFlow?: () => void
  creditFlowLabel?: string
}

function LoanTypeBadge({ productType }: { productType: string }) {
  const isPayroll = productType === "payroll_loan"
  const Icon = isPayroll ? Briefcase : HandCoins
  const label = isPayroll ? "Consignado" : "Credito Pessoal"
  const bg = isPayroll
    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/25"
    : "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/25"

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[8px] font-mono font-bold uppercase tracking-[0.12em] ${bg}`}>
      <Icon className="w-2.5 h-2.5" />
      {label}
    </span>
  )
}

function MetricCell({ icon: Icon, label, value, color }: {
  icon: typeof DollarSign
  label: string
  value: string
  color: string
}) {
  return (
    <div className="p-2 rounded-md bg-card/60 border border-game-border">
      <div className="flex items-center gap-1 mb-0.5">
        <Icon className="w-2.5 h-2.5" style={{ color }} />
        <span className="text-[8px] uppercase tracking-[0.15em] font-bold" style={{ color }}>
          {label}
        </span>
      </div>
      <p className="text-[12px] font-black font-mono tabular-nums text-foreground">{value}</p>
    </div>
  )
}

export function DirectLoanContract({
  sessionId,
  clientId,
  clientName,
  preApprovedLoans,
  completionResult,
  onComplete,
  onOpenCreditFlow,
  creditFlowLabel,
}: DirectLoanContractProps) {
  const [contractingId, setContractingId] = useState<number | null>(null)
  const [contractedLoans, setContractedLoans] = useState<QuickLoanContractResponse[]>([])
  const [error, setError] = useState<string | null>(null)

  const handleContract = useCallback(async (loan: PreApprovedLoan) => {
    setContractingId(loan.product_id)
    setError(null)
    try {
      const result = await api.quickLoanContract(sessionId, clientId, loan.product_id)
      setContractedLoans(prev => [...prev, result])
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao contratar emprestimo")
    } finally {
      setContractingId(null)
    }
  }, [sessionId, clientId])

  const getContracted = (productId: number) =>
    contractedLoans.find(c => c.product_name === preApprovedLoans.find(l => l.product_id === productId)?.product_name)

  const hasContracted = contractedLoans.length > 0

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="space-y-4"
    >
      {/* Section 1: Registration Success Header */}
      <div
        className="p-6 rounded-lg border text-center bg-emerald-50 dark:bg-emerald-500/[0.04] border-emerald-200 dark:border-emerald-500/15"
        style={{ boxShadow: "0 0 40px rgba(16,185,129,0.08), inset 0 0 40px rgba(16,185,129,0.02)" }}
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 15 }}
        >
          <CheckCircle2 className="w-14 h-14 text-emerald-400 mx-auto mb-3" />
        </motion.div>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="text-2xl font-black font-mono uppercase tracking-[0.15em] text-emerald-400"
          style={{ textShadow: "0 0 20px rgba(16,185,129,0.4)" }}
        >
          Cadastro Concluido
        </motion.p>
        <p className="text-[11px] font-mono text-muted-foreground mt-1">
          {clientName} agora e cliente do banco
        </p>
      </div>

      {/* Section 2: Created Accounts */}
      {completionResult.created_accounts.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="p-4 rounded-lg bg-cyan-50 dark:bg-cyan-500/[0.03] border border-cyan-200 dark:border-cyan-500/10"
        >
          <div className="flex items-center gap-2 mb-3">
            <Landmark className="w-4 h-4 text-cyan-400" />
            <span className="text-[10px] font-bold font-mono uppercase tracking-[0.12em] text-cyan-400">
              Contas Criadas
            </span>
          </div>
          <div className="space-y-2">
            {completionResult.created_accounts.map((acctNumber, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.5 + i * 0.1 }}
                className="flex items-center justify-between p-2.5 rounded-lg bg-card/60 border border-game-border"
              >
                <div className="flex items-center gap-2">
                  <DollarSign className="w-3.5 h-3.5 text-cyan-400/60" />
                  <span className="text-[10px] font-mono text-muted-foreground">Conta</span>
                </div>
                <span className="text-sm font-black font-mono tabular-nums text-cyan-400 tracking-wider">
                  {acctNumber}
                </span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Section 3: Created Products */}
      {completionResult.created_products.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="p-4 rounded-lg bg-violet-50 dark:bg-violet-500/[0.03] border border-violet-200 dark:border-violet-500/10"
        >
          <div className="flex items-center gap-2 mb-3">
            <Package className="w-4 h-4 text-violet-400" />
            <span className="text-[10px] font-bold font-mono uppercase tracking-[0.12em] text-violet-400">
              Produtos Ativados
            </span>
          </div>
          <div className="space-y-1.5">
            {completionResult.created_products.map((name, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.7 + i * 0.08 }}
                className="flex items-center gap-2 p-2 rounded-lg bg-card/60 border border-game-border"
              >
                <CheckCircle2 className="w-3 h-3 text-violet-400 shrink-0" />
                <span className="text-[11px] font-mono font-bold text-foreground">{name}</span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Section 4: Pre-Approved Loans */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.8 }}
        className="p-4 rounded-lg bg-amber-50 dark:bg-amber-500/[0.03] border border-amber-200 dark:border-amber-500/10"
      >
        <div className="flex items-center gap-2 mb-3">
          <HandCoins className="w-4 h-4 text-amber-400" />
          <span className="text-[10px] font-bold font-mono uppercase tracking-[0.12em] text-amber-400">
            Emprestimos Pre-Aprovados
          </span>
        </div>

        <div className="space-y-3">
          {preApprovedLoans.map((loan, i) => {
            const contracted = getContracted(loan.product_id)
            const isContracting = contractingId === loan.product_id

            return (
              <motion.div
                key={loan.product_id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.9 + i * 0.1 }}
                className="p-3 rounded-lg bg-card/60 border border-game-border space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <LoanTypeBadge productType={loan.product_type} />
                  {contracted && (
                    <span className="text-[8px] font-mono font-bold uppercase tracking-wider text-emerald-400">
                      Contratado
                    </span>
                  )}
                </div>

                <p className="text-[11px] font-mono font-bold text-foreground">{loan.product_name}</p>

                <div className="grid grid-cols-2 gap-1.5">
                  <MetricCell
                    icon={DollarSign}
                    label="Valor"
                    value={formatMoney(loan.amount)}
                    color="#f59e0b"
                  />
                  <MetricCell
                    icon={Clock}
                    label="Parcelas"
                    value={`${loan.term_months} meses`}
                    color="#06b6d4"
                  />
                  <MetricCell
                    icon={TrendingDown}
                    label="Taxa"
                    value={`${loan.interest_rate}% a.a.`}
                    color="#8b5cf6"
                  />
                  <MetricCell
                    icon={Percent}
                    label="Mensalidade"
                    value={formatMoney(loan.monthly_payment)}
                    color="#10b981"
                  />
                </div>

                {contracted ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20"
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span className="text-[10px] font-mono font-bold uppercase tracking-[0.1em] text-emerald-700 dark:text-emerald-400">
                        Emprestimo Contratado!
                      </span>
                    </div>
                    <span className="text-[10px] font-mono font-bold tabular-nums text-muted-foreground">
                      Total: {formatMoney(contracted.monthly_payment * contracted.term_months)}
                    </span>
                  </motion.div>
                ) : (
                  <motion.button
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => handleContract(loan)}
                    disabled={isContracting || contractingId !== null}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border
                      bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-400
                      hover:bg-emerald-500/25 hover:border-emerald-500/40
                      text-[10px] font-mono font-bold uppercase tracking-[0.12em] transition-all
                      disabled:opacity-40 disabled:pointer-events-none"
                  >
                    {isContracting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Contratando...
                      </>
                    ) : (
                      <>
                        <HandCoins className="w-3.5 h-3.5" />
                        Contratar
                      </>
                    )}
                  </motion.button>
                )}
              </motion.div>
            )
          })}
        </div>

        {error && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-2 text-[10px] font-mono text-red-500 text-center"
          >
            {error}
          </motion.p>
        )}
      </motion.div>

      {/* Bottom Buttons */}
      <div className="space-y-2">
        {onOpenCreditFlow && (
          <ActionButton
            onClick={onOpenCreditFlow}
            label={`> Prosseguir para ${creditFlowLabel || 'Operação de Crédito'}`}
            icon={Briefcase}
            variant="primary"
          />
        )}
        {hasContracted ? (
          <ActionButton
            onClick={() => onComplete(true)}
            label="> Concluir"
            icon={ArrowRight}
            variant={onOpenCreditFlow ? "ghost" : "primary"}
          />
        ) : (
          <ActionButton
            onClick={() => onComplete(false)}
            label="> Fechar sem contratar"
            icon={ArrowRight}
            variant="ghost"
          />
        )}
      </div>
    </motion.div>
  )
}
