"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { motion } from "framer-motion"
import { AlertTriangle, CheckCircle2, HandCoins, Package, Shield, ShieldAlert, Target, Zap } from "lucide-react"
import type { Client, CollateralInfo, CollateralType } from "@/lib/types"
import { api } from "@/lib/api"
import { ActionButton, SectionHeader } from "./chrome"
import { calcMonthlyPayment, formatMoney, getCommitmentColor, getCommitmentLabel, getFinancialContext } from "./helpers"
import type { PackageData, PackageType, ProposalData } from "./types"

const COLLATERAL_LABELS: Record<CollateralType, string> = {
  none: "Nenhuma",
  real_estate: "Imovel",
  vehicle: "Veiculo",
  receivables: "Recebiveis",
  financial_investment: "Investimento Financeiro",
  payroll: "Folha de Pagamento",
}

function CollateralSection({
  sessionId,
  loanAmount,
  collateralType,
  collateralValue,
  onTypeChange,
  onValueChange,
  collateralInfo,
  onInfoChange,
}: {
  sessionId: number
  loanAmount: number
  collateralType: CollateralType
  collateralValue: number
  onTypeChange: (type: CollateralType) => void
  onValueChange: (value: number) => void
  collateralInfo: CollateralInfo | null
  onInfoChange: (info: CollateralInfo | null) => void
}) {
  const [validating, setValidating] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const validate = useCallback(
    async (type: CollateralType, appraised: number, amount: number) => {
      if (type === "none" || appraised <= 0) {
        onInfoChange(null)
        return
      }
      setValidating(true)
      try {
        const info = await api.validateCollateral(sessionId, {
          collateral_type: type,
          appraised_value: appraised,
          loan_amount: amount,
        })
        onInfoChange(info)
      } catch {
        onInfoChange(null)
      } finally {
        setValidating(false)
      }
    },
    [sessionId, onInfoChange],
  )

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      validate(collateralType, collateralValue, loanAmount)
    }, 400)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [collateralType, collateralValue, loanAmount, validate])

  const isInvalid = collateralInfo && collateralInfo.valid === false

  return (
    <div className="space-y-3 rounded-2xl border border-violet-500/15 bg-violet-500/[0.04] p-4">
      <SectionHeader label="Garantia (Colateral)" color="violet" />

      <div className="space-y-2">
        <label className="text-[9px] font-mono font-bold uppercase tracking-[0.14em] text-muted-foreground">
          Tipo de Garantia
        </label>
        <select
          value={collateralType}
          onChange={(e) => onTypeChange(e.target.value as CollateralType)}
          className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2 font-mono text-sm text-white focus:border-violet-500/40 focus:outline-none"
        >
          {Object.entries(COLLATERAL_LABELS).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
      </div>

      {collateralType !== "none" && (
        <div className="space-y-2">
          <label className="text-[9px] font-mono font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Valor Avaliado (R$)
          </label>
          <input
            type="number"
            min={0}
            step={1000}
            value={collateralValue || ""}
            onChange={(e) => onValueChange(Number(e.target.value))}
            placeholder="Ex: 150000"
            className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2 font-mono text-sm text-white placeholder:text-muted-foreground/50 focus:border-violet-500/40 focus:outline-none"
          />
        </div>
      )}

      {validating && (
        <p className="text-[10px] font-mono text-muted-foreground animate-pulse">Validando garantia...</p>
      )}

      {collateralInfo && !validating && collateralType !== "none" && (
        <div className="space-y-2">
          <div className="grid gap-2 md:grid-cols-3">
            <div className="rounded-xl border border-white/6 bg-slate-950/55 p-3">
              <p className="text-[8px] font-mono uppercase tracking-[0.18em] text-muted-foreground">LTV</p>
              <p className="mt-1 font-mono text-[15px] font-black tabular-nums" style={{ color: isInvalid ? "#ef4444" : "#8b5cf6" }}>
                {(collateralInfo.ltv_ratio * 100).toFixed(1)}%
              </p>
            </div>
            <div className="rounded-xl border border-white/6 bg-slate-950/55 p-3">
              <p className="text-[8px] font-mono uppercase tracking-[0.18em] text-muted-foreground">Desconto na Taxa</p>
              <p className="mt-1 font-mono text-[15px] font-black tabular-nums text-emerald-400">
                -{(collateralInfo.rate_discount * 100).toFixed(0)}% na taxa
              </p>
            </div>
            <div className="rounded-xl border border-white/6 bg-slate-950/55 p-3">
              <p className="text-[8px] font-mono uppercase tracking-[0.18em] text-muted-foreground">Maximo c/ Garantia</p>
              <p className="mt-1 font-mono text-[15px] font-black tabular-nums text-cyan-400">
                {formatMoney(collateralInfo.max_amount)}
              </p>
            </div>
          </div>

          {isInvalid ? (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/[0.07] px-3 py-2 text-[10px] font-mono uppercase tracking-[0.14em] text-red-300">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              LTV acima do permitido — garantia insuficiente para o valor solicitado
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.07] px-3 py-2 text-[10px] font-mono uppercase tracking-[0.14em] text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              Garantia valida — condicoes favoraveis habilitadas
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function InfoMetric({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-xl border border-white/6 bg-slate-950/55 p-3">
      <p className="text-[8px] font-mono uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
      <p className="mt-1 font-mono text-[15px] font-black tabular-nums" style={accent ? { color: accent } : undefined}>
        {value}
      </p>
    </div>
  )
}

function ProposalDeskBoard({
  requestedAmount,
  eligibleAmount,
  monthlyPayment,
  commitment,
  termMonths,
  rate,
  financialLabel,
}: {
  requestedAmount: number
  eligibleAmount: number
  monthlyPayment: number
  commitment: number
  termMonths: number
  rate: number
  financialLabel: string
}) {
  const commitmentColor = getCommitmentColor(commitment)

  return (
    <div className="space-y-3 rounded-2xl border border-emerald-500/15 bg-[linear-gradient(180deg,rgba(15,23,42,0.92),rgba(2,6,23,0.96))] p-4">
      <SectionHeader label="Enquadramento da Operacao" color="emerald" />
      <div className="grid gap-3 md:grid-cols-4">
        <InfoMetric label="Pedido do Cliente" value={formatMoney(requestedAmount)} />
        <InfoMetric label="Faixa Elegivel" value={formatMoney(eligibleAmount)} accent="#10b981" />
        <InfoMetric label="Parcela Projetada" value={formatMoney(monthlyPayment)} accent="#06b6d4" />
        <InfoMetric label="Comprometimento" value={`${commitment.toFixed(1)}%`} accent={commitmentColor} />
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-cyan-500/15 bg-cyan-500/[0.05] p-3">
          <p className="text-[8px] font-mono uppercase tracking-[0.18em] text-cyan-400/80">Prazo Sugerido</p>
          <p className="mt-1 text-sm font-mono font-black text-white">{termMonths} meses</p>
        </div>
        <div className="rounded-xl border border-amber-500/15 bg-amber-500/[0.05] p-3">
          <p className="text-[8px] font-mono uppercase tracking-[0.18em] text-amber-400/80">Taxa de Mesa</p>
          <p className="mt-1 text-sm font-mono font-black text-white">{rate.toFixed(2)}% a.m.</p>
        </div>
        <div className="rounded-xl border border-violet-500/15 bg-violet-500/[0.05] p-3">
          <p className="text-[8px] font-mono uppercase tracking-[0.18em] text-violet-400/80">Leitura de Capacidade</p>
          <p className="mt-1 text-sm font-mono font-black text-white">Base em {financialLabel}</p>
        </div>
      </div>
      {commitment > 35 && (
        <div className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[10px] font-mono uppercase tracking-[0.14em] ${
          commitment > 50 ? "border-red-500/20 bg-red-500/[0.07] text-red-300" : "border-amber-500/20 bg-amber-500/[0.07] text-amber-300"
        }`}>
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          {getCommitmentLabel(commitment)}: parcela acima do conforto de {financialLabel}
        </div>
      )}
    </div>
  )
}

function LoanSlider({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  format: (value: number) => string
  onChange: (value: number) => void
}) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[9px] font-mono font-bold uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
        <span className="font-mono text-[15px] font-black text-emerald-300">{format(value)}</span>
      </div>
      <div className="relative">
        <div className="h-2 w-full overflow-hidden rounded-full border border-white/10 bg-slate-950">
          <div className="h-full rounded-full bg-[linear-gradient(90deg,#0f766e,#10b981)]" style={{ width: `${pct}%` }} />
        </div>
        <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </div>
      <div className="flex items-center justify-between text-[8px] font-mono text-muted-foreground/70">
        <span>{format(min)}</span>
        <span>{format(max)}</span>
      </div>
    </div>
  )
}

function CalcDisplay({
  monthlyPayment,
  totalCost,
  incomeCommitment,
}: {
  monthlyPayment: number
  totalCost: number
  incomeCommitment: number
}) {
  const commitmentColor = getCommitmentColor(incomeCommitment)
  return (
    <div className="rounded-2xl border border-cyan-500/15 bg-cyan-500/[0.04] p-4">
      <SectionHeader label="Simulador da Mesa" color="cyan" />
      <div className="grid gap-3 md:grid-cols-3">
        <InfoMetric label="Parcela" value={formatMoney(monthlyPayment)} accent="#06b6d4" />
        <InfoMetric label="Custo Total" value={formatMoney(totalCost)} accent="#8b5cf6" />
        <InfoMetric label="Comprometimento" value={`${incomeCommitment.toFixed(1)}%`} accent={commitmentColor} />
      </div>
    </div>
  )
}

const PACKAGE_CONFIG: Record<PackageType, { icon: typeof Shield; color: string }> = {
  conservative: { icon: Shield, color: "#10b981" },
  moderate: { icon: Target, color: "#f59e0b" },
  aggressive: { icon: Zap, color: "#ef4444" },
}

function PackageCard({
  pkg,
  selected,
  onSelect,
}: {
  pkg: PackageData
  selected: boolean
  onSelect: () => void
}) {
  const config = PACKAGE_CONFIG[pkg.type]
  const Icon = config.icon
  return (
    <motion.button
      whileHover={{ scale: 1.01 }}
      whileTap={{ scale: 0.99 }}
      onClick={onSelect}
      className="rounded-2xl border p-4 text-left transition-all"
      style={{
        borderColor: selected ? `${config.color}55` : "rgba(255,255,255,0.08)",
        background: selected ? `${config.color}12` : "rgba(15,23,42,0.58)",
        boxShadow: selected ? `0 0 24px ${config.color}18` : "none",
      }}
    >
      <div className="mb-3 flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ backgroundColor: `${config.color}18` }}>
          <Icon className="h-4 w-4" style={{ color: config.color }} />
        </div>
        <div>
          <p className="text-[10px] font-mono font-bold uppercase tracking-[0.14em]" style={{ color: config.color }}>
            {pkg.label}
          </p>
          <p className="text-[9px] font-mono text-muted-foreground">Pacote com alinhamento comercial predefinido</p>
        </div>
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        <InfoMetric label="Valor" value={formatMoney(pkg.amount)} accent={config.color} />
        <InfoMetric label="Parcela" value={formatMoney(pkg.monthly_payment)} />
        <InfoMetric label="Prazo" value={`${pkg.term_months} meses`} />
        <InfoMetric label="Taxa" value={`${pkg.interest_rate.toFixed(2)}% a.m.`} />
      </div>
    </motion.button>
  )
}

export function AutoMode({
  proposal,
  client,
  onSubmit,
  submitting,
}: {
  proposal: ProposalData
  client: Client
  onSubmit: () => void
  submitting: boolean
}) {
  const requestedAmount = Number(client.demand_details?.amount || proposal.amount)
  const financial = getFinancialContext(client)

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-4">
      <ProposalDeskBoard
        requestedAmount={requestedAmount}
        eligibleAmount={proposal.amount}
        monthlyPayment={proposal.monthly_payment}
        commitment={proposal.income_commitment}
        termMonths={proposal.term_months}
        rate={proposal.interest_rate}
        financialLabel={financial.label}
      />
      <div className="rounded-2xl border border-white/8 bg-slate-950/55 p-4">
        <SectionHeader label="Parecer Comercial do Sistema" color="slate" />
        <div className="grid gap-3 md:grid-cols-3">
          <InfoMetric label="Modalidade" value="Proposta automatica" accent="#10b981" />
          <InfoMetric label="Tratamento" value="Alinhado a politica" />
          <InfoMetric label="Ritmo" value="Pronto para envio" />
        </div>
      </div>
      <ActionButton onClick={onSubmit} label="> Enviar Proposta ao Cliente" icon={HandCoins} loading={submitting} />
    </motion.div>
  )
}

export function ManualMode({
  proposal,
  client,
  sessionId,
  onSubmit,
  submitting,
  amount,
  term,
  rate,
  onAmountChange,
  onTermChange,
  onRateChange,
  collateralType,
  collateralValue,
  collateralInfo,
  onCollateralTypeChange,
  onCollateralValueChange,
  onCollateralInfoChange,
}: {
  proposal: ProposalData
  client: Client
  sessionId: number
  onSubmit: () => void
  submitting: boolean
  amount: number
  term: number
  rate: number
  onAmountChange: (value: number) => void
  onTermChange: (value: number) => void
  onRateChange: (value: number) => void
  collateralType: CollateralType
  collateralValue: number
  collateralInfo: CollateralInfo | null
  onCollateralTypeChange: (type: CollateralType) => void
  onCollateralValueChange: (value: number) => void
  onCollateralInfoChange: (info: CollateralInfo | null) => void
}) {
  const financial = getFinancialContext(client)
  const monthly = calcMonthlyPayment(amount, rate, term)
  const totalCost = monthly * term
  const commitment = financial.base > 0 ? (monthly / financial.base) * 100 : 0
  const requestedAmount = Number(client.demand_details?.amount || amount)
  const collateralInvalid = collateralInfo?.valid === false

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-4">
      <ProposalDeskBoard
        requestedAmount={requestedAmount}
        eligibleAmount={amount}
        monthlyPayment={monthly}
        commitment={commitment}
        termMonths={term}
        rate={rate}
        financialLabel={financial.label}
      />
      <div className="space-y-5 rounded-2xl border border-amber-500/15 bg-amber-500/[0.04] p-4">
        <SectionHeader label="Ajuste Manual de Condicoes" color="amber" />
        <LoanSlider label="Valor do Emprestimo" value={amount} min={proposal.min_amount} max={proposal.max_amount} step={100} format={formatMoney} onChange={onAmountChange} />
        <LoanSlider label="Prazo" value={term} min={proposal.min_term} max={proposal.max_term} step={1} format={(value) => `${value} meses`} onChange={onTermChange} />
        <LoanSlider label="Taxa" value={rate} min={proposal.min_rate} max={proposal.max_rate} step={0.01} format={(value) => `${value.toFixed(2)}%`} onChange={onRateChange} />
      </div>
      <CollateralSection
        sessionId={sessionId}
        loanAmount={amount}
        collateralType={collateralType}
        collateralValue={collateralValue}
        onTypeChange={onCollateralTypeChange}
        onValueChange={onCollateralValueChange}
        collateralInfo={collateralInfo}
        onInfoChange={onCollateralInfoChange}
      />
      <CalcDisplay monthlyPayment={monthly} totalCost={totalCost} incomeCommitment={commitment} />
      <ActionButton onClick={onSubmit} label="> Enviar Proposta ao Cliente" icon={HandCoins} loading={submitting} disabled={collateralInvalid} />
    </motion.div>
  )
}

export function PackagesMode({
  proposal,
  client,
  onSubmit,
  submitting,
  selectedPackage,
  onSelectPackage,
}: {
  proposal: ProposalData
  client: Client
  onSubmit: () => void
  submitting: boolean
  selectedPackage: PackageType | null
  onSelectPackage: (value: PackageType) => void
}) {
  const moderatePackage = proposal.packages.find((pkg) => pkg.type === (selectedPackage || "moderate")) || proposal.packages[0]
  const financial = getFinancialContext(client)
  const requestedAmount = Number(client.demand_details?.amount || moderatePackage?.amount || proposal.amount)

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-4">
      <ProposalDeskBoard
        requestedAmount={requestedAmount}
        eligibleAmount={moderatePackage?.amount || proposal.amount}
        monthlyPayment={moderatePackage?.monthly_payment || proposal.monthly_payment}
        commitment={moderatePackage?.income_commitment || proposal.income_commitment}
        termMonths={moderatePackage?.term_months || proposal.term_months}
        rate={moderatePackage?.interest_rate || proposal.interest_rate}
        financialLabel={financial.label}
      />
      <div className="rounded-2xl border border-violet-500/15 bg-violet-500/[0.04] p-4">
        <SectionHeader label="Pacotes de Mesa" color="cyan" />
        <div className="grid gap-3 lg:grid-cols-3">
          {proposal.packages.map((pkg) => (
            <PackageCard key={pkg.type} pkg={pkg} selected={selectedPackage === pkg.type} onSelect={() => onSelectPackage(pkg.type)} />
          ))}
        </div>
      </div>
      <ActionButton onClick={onSubmit} label="> Enviar Proposta ao Cliente" icon={Package} loading={submitting} disabled={!selectedPackage} />
    </motion.div>
  )
}
