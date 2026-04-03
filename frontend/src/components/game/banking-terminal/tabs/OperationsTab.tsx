'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowDownToLine, ArrowUpFromLine, UserPlus,
  CheckCircle2, AlertTriangle, DollarSign,
  TrendingUp, TrendingDown, Building2, PiggyBank,
  Briefcase, CreditCard, Wallet, Hash,
} from 'lucide-react'
import { useGameStore } from '@/lib/store'
import type { Client, Account } from '@/lib/types'
import {
  SectionHeader,
  DataCell,
  ActionButton,
  formatMoney,
} from '@/components/game/computer-screen/ComputerScreenShell'

interface OperationsTabProps {
  client: Client
  sessionId: number
  onOperationLog: (message: string) => void
}

type OperationType = 'deposit' | 'withdrawal' | 'open_account'

const ACCOUNT_TYPES = [
  { value: 'checking', label: 'Conta Corrente', icon: Building2, color: '#10b981' },
  { value: 'savings', label: 'Poupanca', icon: PiggyBank, color: '#0ea5e9' },
  { value: 'salary', label: 'Conta Salario', icon: Briefcase, color: '#8b5cf6' },
] as const

export function OperationsTab({ client, sessionId, onOperationLog }: OperationsTabProps) {
  const [activeOp, setActiveOp] = useState<OperationType | null>(null)

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-4"
    >
      {!activeOp ? (
        <OperationSelector onSelect={setActiveOp} client={client} />
      ) : activeOp === 'deposit' ? (
        <DepositOperation
          client={client}
          sessionId={sessionId}
          onOperationLog={onOperationLog}
          onBack={() => setActiveOp(null)}
        />
      ) : activeOp === 'withdrawal' ? (
        <WithdrawalOperation
          client={client}
          sessionId={sessionId}
          onOperationLog={onOperationLog}
          onBack={() => setActiveOp(null)}
        />
      ) : (
        <AccountOpeningOperation
          client={client}
          sessionId={sessionId}
          onOperationLog={onOperationLog}
          onBack={() => setActiveOp(null)}
        />
      )}
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// Operation Selector
// ═══════════════════════════════════════════════════════════════════

function OperationSelector({
  onSelect,
  client,
}: {
  onSelect: (op: OperationType) => void
  client: Client
}) {
  const hasAccounts = (client.accounts?.length ?? 0) > 0

  const operations = [
    {
      type: 'deposit' as OperationType,
      label: 'Deposito',
      description: 'Creditar valor em conta',
      icon: ArrowDownToLine,
      color: '#0ea5e9',
      disabled: !hasAccounts,
      disabledReason: 'Cliente sem conta',
    },
    {
      type: 'withdrawal' as OperationType,
      label: 'Saque',
      description: 'Retirar valor da conta',
      icon: ArrowUpFromLine,
      color: '#8b5cf6',
      disabled: !hasAccounts,
      disabledReason: 'Cliente sem conta',
    },
    {
      type: 'open_account' as OperationType,
      label: 'Abertura de Conta',
      description: 'Abrir nova conta bancaria',
      icon: UserPlus,
      color: '#10b981',
      disabled: false,
    },
  ]

  return (
    <div className="space-y-3">
      <SectionHeader label="Selecione a Operacao" color="emerald" />
      {operations.map((op, i) => {
        const Icon = op.icon
        return (
          <motion.button
            key={op.type}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.08, duration: 0.25 }}
            onClick={() => !op.disabled && onSelect(op.type)}
            disabled={op.disabled}
            className={`w-full flex items-center gap-3 p-4 rounded-lg border text-left transition-all ${
              op.disabled
                ? 'bg-card/30 border-game-border/20 opacity-40 cursor-not-allowed'
                : 'border-game-border/40 bg-card/50 hover:bg-card/80 hover:border-game-border'
            }`}
          >
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
              style={{
                background: `linear-gradient(135deg, ${op.color}15, ${op.color}08)`,
                border: `1px solid ${op.color}15`,
              }}
            >
              <Icon className="w-5 h-5" style={{ color: op.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[12px] font-mono font-bold text-foreground/90">{op.label}</p>
              <p className="text-[9px] font-mono text-muted-foreground/50 mt-0.5">
                {op.disabled ? op.disabledReason : op.description}
              </p>
            </div>
          </motion.button>
        )
      })}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// Deposit Operation
// ═══════════════════════════════════════════════════════════════════

function DepositOperation({
  client,
  sessionId,
  onOperationLog,
  onBack,
}: {
  client: Client
  sessionId: number
  onOperationLog: (msg: string) => void
  onBack: () => void
}) {
  const serveClient = useGameStore((s) => s.serveClient)
  const accounts = client.accounts || []
  const [selectedAccountIdx, setSelectedAccountIdx] = useState(0)
  const account = accounts[selectedAccountIdx]
  const currentBalance = account?.balance ?? 0

  const [amount, setAmount] = useState<number>(
    Number(client.demand_details?.amount) || 1000
  )
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)

  const isValid = amount >= 1
  const newBalance = currentBalance + (isValid ? amount : 0)

  function handleAmountChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.')
    setAmount(parseFloat(raw) || 0)
  }

  async function handleConfirm() {
    if (!isValid || isSubmitting) return
    setIsSubmitting(true)
    try {
      await serveClient(client.id, { type: 'deposit', amount })
      onOperationLog(`Deposito de ${formatMoney(amount)} realizado`)
      setSuccess(true)
    } catch {
      setIsSubmitting(false)
    }
  }

  if (success) {
    return <SuccessMessage message={`Deposito de ${formatMoney(amount)} confirmado`} onBack={onBack} />
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <OperationHeader
        icon={ArrowDownToLine}
        label="Deposito"
        description="Creditar valor em conta"
        color="#0ea5e9"
        onBack={onBack}
      />

      {/* Account selector */}
      {accounts.length > 1 && (
        <div>
          <SectionHeader label="Conta Destino" color="sky" />
          <div className="space-y-1">
            {accounts.map((acc, i) => (
              <button
                key={acc.id}
                onClick={() => setSelectedAccountIdx(i)}
                className={`w-full flex items-center justify-between p-2.5 rounded-lg border text-left transition-all text-[10px] font-mono ${
                  i === selectedAccountIdx
                    ? 'border-sky-500/30 bg-sky-500/[0.06]'
                    : 'border-game-border/30 bg-card/40 hover:bg-card/60'
                }`}
              >
                <span className="text-foreground/80">
                  {acc.account_type} - {acc.account_number || `#${acc.id}`}
                </span>
                <span className="text-sky-400 font-bold tabular-nums">{formatMoney(acc.balance)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Account info */}
      <div>
        <SectionHeader label="Conta Destino" color="sky" />
        <div className="grid grid-cols-3 gap-1 rounded-lg overflow-hidden border border-sky-500/10">
          <DataCell label="Tipo" value={account?.account_type || 'Corrente'} icon={CreditCard} color="#0ea5e9" />
          <DataCell label="Numero" value={String(account?.account_number || account?.id || '---')} icon={Wallet} color="#0ea5e9" />
          <DataCell label="Saldo Atual" value={formatMoney(currentBalance)} icon={DollarSign} color="#0ea5e9" />
        </div>
      </div>

      {/* Amount input */}
      <div>
        <SectionHeader label="Valor do Deposito" color="sky" />
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sky-400/60 font-mono text-lg font-bold pointer-events-none">
            R$
          </span>
          <input
            type="text"
            value={amount || ''}
            onChange={handleAmountChange}
            className="font-mono text-2xl font-black text-sky-400 bg-card/80 border border-sky-500/20 rounded-lg px-4 py-3 w-full text-center focus:outline-none focus:border-sky-500/40 focus:ring-1 focus:ring-sky-500/20"
            style={{ paddingLeft: '3.5rem' }}
            placeholder="0.00"
          />
        </div>
        {!isValid && amount !== 0 && (
          <p className="text-[10px] font-mono text-red-400 mt-1.5 ml-1">Valor minimo: R$ 1,00</p>
        )}
      </div>

      {/* Preview */}
      <div>
        <SectionHeader label="Preview" color="sky" />
        <div className="flex items-center justify-between gap-3 p-4 rounded-lg border border-sky-500/10 bg-sky-500/[0.03]">
          <div className="flex-1 text-center">
            <p className="text-[9px] font-mono uppercase tracking-[0.15em] text-muted-foreground/50 mb-1">Saldo Atual</p>
            <p className="text-base font-mono font-black text-sky-400 tabular-nums">{formatMoney(currentBalance)}</p>
          </div>
          <div className="flex flex-col items-center gap-0.5">
            <TrendingUp className="w-4 h-4 text-emerald-400/60" />
            <span className="text-[8px] font-mono text-emerald-400/40">+{isValid ? formatMoney(amount) : 'R$ 0,00'}</span>
          </div>
          <div className="flex-1 text-center">
            <p className="text-[9px] font-mono uppercase tracking-[0.15em] text-muted-foreground/50 mb-1">Apos Deposito</p>
            <p className="text-base font-mono font-black text-emerald-400 tabular-nums">{formatMoney(newBalance)}</p>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="space-y-2 pt-1">
        <ActionButton onClick={handleConfirm} label="Confirmar Deposito" icon={CheckCircle2} variant="primary" disabled={!isValid} loading={isSubmitting} />
        <ActionButton onClick={onBack} label="Voltar" variant="ghost" />
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// Withdrawal Operation
// ═══════════════════════════════════════════════════════════════════

function WithdrawalOperation({
  client,
  sessionId,
  onOperationLog,
  onBack,
}: {
  client: Client
  sessionId: number
  onOperationLog: (msg: string) => void
  onBack: () => void
}) {
  const serveClient = useGameStore((s) => s.serveClient)
  const bank = useGameStore((s) => s.bank)
  const account = client.accounts?.[0]
  const currentBalance = account?.balance ?? 0

  const [amount, setAmount] = useState<number>(
    Number(client.demand_details?.amount) || 500
  )
  const [isProcessing, setIsProcessing] = useState(false)
  const [success, setSuccess] = useState(false)

  const newBalance = currentBalance - amount
  const isOverEighty = amount > currentBalance * 0.8
  const isInsufficient = amount > currentBalance
  const isBankCapitalInsufficient = bank ? amount > bank.capital : false
  const isInvalidAmount = amount < 1

  function getNewBalanceColor(): string {
    if (newBalance < 0) return '#ef4444'
    if (newBalance < currentBalance * 0.2) return '#f59e0b'
    return '#10b981'
  }

  async function handleConfirm() {
    setIsProcessing(true)
    try {
      await serveClient(client.id, { type: 'withdrawal', amount })
      onOperationLog(`Saque de ${formatMoney(amount)} realizado`)
      setSuccess(true)
    } catch {
      setIsProcessing(false)
    }
  }

  if (success) {
    return <SuccessMessage message={`Saque de ${formatMoney(amount)} confirmado`} onBack={onBack} />
  }

  return (
    <div className="space-y-5">
      <OperationHeader
        icon={ArrowUpFromLine}
        label="Saque"
        description="Retirada de valor da conta"
        color="#8b5cf6"
        onBack={onBack}
      />

      {/* Account info */}
      <div>
        <SectionHeader label="Conta Origem" color="violet" />
        <div className="grid grid-cols-3 gap-1 rounded-lg overflow-hidden border border-violet-500/10">
          <DataCell label="Tipo" value={account?.account_type || 'Corrente'} icon={Wallet} color="#8b5cf6" />
          <DataCell label="Numero" value={account?.id ? String(account.id).padStart(6, '0') : '------'} icon={DollarSign} color="#8b5cf6" />
          <DataCell label="Saldo Atual" value={formatMoney(currentBalance)} icon={DollarSign} color="#10b981" />
        </div>
      </div>

      {/* Amount input */}
      <div>
        <SectionHeader label="Valor do Saque" color="violet" />
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-violet-400/60 font-mono text-lg font-bold">R$</span>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value) || 0)}
            className="font-mono text-2xl font-black text-violet-400 bg-card/80 border border-violet-500/20 rounded-lg px-4 py-3 w-full text-center focus:outline-none focus:border-violet-500/40"
            min={0}
            step={50}
          />
        </div>
      </div>

      {/* Preview */}
      <div>
        <SectionHeader label="Preview" color="violet" />
        <div className="flex items-center justify-between gap-3 p-4 bg-card/80 rounded-lg border border-violet-500/10">
          <div className="text-center flex-1">
            <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground/50 mb-1">Saldo Atual</p>
            <p className="text-lg font-mono font-black text-emerald-400">{formatMoney(currentBalance)}</p>
          </div>
          <div className="flex flex-col items-center gap-1 px-2">
            <TrendingDown className="w-5 h-5 text-violet-400/60" />
            <span className="text-[9px] font-mono text-violet-400/40">-{formatMoney(amount)}</span>
          </div>
          <div className="text-center flex-1">
            <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground/50 mb-1">Apos Saque</p>
            <p className="text-lg font-mono font-black" style={{ color: getNewBalanceColor() }}>{formatMoney(newBalance)}</p>
          </div>
        </div>
      </div>

      {/* Alerts */}
      <div className="space-y-2">
        {isOverEighty && !isInsufficient && (
          <AlertBanner color="amber" message="Valor superior a 80% do saldo disponivel" />
        )}
        {isInsufficient && (
          <AlertBanner color="red" message="Saldo insuficiente para esta operacao" />
        )}
        {isBankCapitalInsufficient && (
          <AlertBanner color="red" message="Capital do banco insuficiente" />
        )}
      </div>

      {/* Actions */}
      <div className="space-y-2 pt-2">
        <ActionButton
          onClick={handleConfirm}
          label="Confirmar Saque"
          icon={CheckCircle2}
          variant="primary"
          disabled={isInsufficient || isInvalidAmount || isBankCapitalInsufficient}
          loading={isProcessing}
        />
        {isInsufficient && (
          <ActionButton
            onClick={() => setAmount(currentBalance)}
            label="Sugerir Valor Disponivel"
            variant="warning"
          />
        )}
        <ActionButton onClick={onBack} label="Voltar" variant="ghost" />
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// Account Opening Operation
// ═══════════════════════════════════════════════════════════════════

function AccountOpeningOperation({
  client,
  sessionId,
  onOperationLog,
  onBack,
}: {
  client: Client
  sessionId: number
  onOperationLog: (msg: string) => void
  onBack: () => void
}) {
  const serveClient = useGameStore((s) => s.serveClient)
  const addNotification = useGameStore((s) => s.addNotification)
  const refreshQueue = useGameStore((s) => s.refreshQueue)
  const refreshPortfolio = useGameStore((s) => s.refreshPortfolio)
  const existingTypes = new Set(client.accounts?.map((a) => a.account_type) || [])

  const [accountType, setAccountType] = useState(() => {
    const available = ACCOUNT_TYPES.find((t) => !existingTypes.has(t.value))
    return available?.value || 'checking'
  })
  const [deposit, setDeposit] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [createdNumber, setCreatedNumber] = useState<string | null>(null)

  function handleDepositChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.')
    setDeposit(parseFloat(raw) || 0)
  }

  async function handleOpenAccount() {
    if (isSubmitting) return
    setIsSubmitting(true)
    try {
      const result = await serveClient(client.id, {
        type: 'open_account',
        account_type: accountType,
        initial_deposit: deposit,
      })
      const accNumber = (result as Record<string, unknown>)?.account_number as string | undefined
      setCreatedNumber(accNumber || null)
      onOperationLog(`Conta ${accountType} aberta${accNumber ? ` (#${accNumber})` : ''}`)
      setSuccess(true)
      refreshQueue()
      refreshPortfolio()
    } catch {
      addNotification('error', 'Erro ao abrir conta')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (success) {
    return (
      <SuccessMessage
        message={`Conta aberta com sucesso${createdNumber ? ` - #${createdNumber}` : ''}`}
        onBack={onBack}
      />
    )
  }

  const selectedConfig = ACCOUNT_TYPES.find((t) => t.value === accountType)

  return (
    <div className="space-y-5">
      <OperationHeader
        icon={UserPlus}
        label="Abertura de Conta"
        description="Abrir nova conta bancaria"
        color="#10b981"
        onBack={onBack}
      />

      {/* Existing accounts */}
      {(client.accounts?.length ?? 0) > 0 && (
        <div className="p-3 rounded-lg bg-cyan-500/[0.04] border border-cyan-500/10">
          <div className="flex items-center gap-1.5 mb-2">
            <CreditCard className="w-3 h-3 text-cyan-400/60" />
            <span className="text-[9px] font-mono font-bold uppercase tracking-[0.15em] text-cyan-400/60">
              Contas Existentes
            </span>
          </div>
          <div className="space-y-1">
            {client.accounts!.map((acc) => (
              <div key={acc.id} className="flex items-center justify-between text-[10px] font-mono">
                <span className="text-cyan-300/80">{acc.account_number || `#${acc.id}`} ({acc.account_type})</span>
                <span className="text-cyan-400/60 tabular-nums">{formatMoney(acc.balance)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Account type selector */}
      <div>
        <SectionHeader label="Tipo de Conta" color="emerald" />
        <div className="space-y-2">
          {ACCOUNT_TYPES.map((type, i) => {
            const Icon = type.icon
            const isExisting = existingTypes.has(type.value)
            const isSelected = accountType === type.value
            return (
              <motion.button
                key={type.value}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.08, duration: 0.25 }}
                onClick={() => !isExisting && setAccountType(type.value)}
                disabled={isExisting}
                className={`w-full flex items-center gap-3 p-3 rounded-lg border text-left transition-all ${
                  isExisting
                    ? 'bg-card/30 border-game-border/20 opacity-40 cursor-not-allowed'
                    : isSelected
                      ? 'border-emerald-500/30 bg-emerald-500/[0.06]'
                      : 'border-game-border/40 bg-card/50 hover:bg-card/80 hover:border-game-border'
                }`}
              >
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${type.color}15, ${type.color}08)`,
                    border: `1px solid ${isSelected ? `${type.color}40` : `${type.color}12`}`,
                  }}
                >
                  <Icon className="w-4 h-4" style={{ color: type.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-bold text-foreground/90">{type.label}</span>
                    {isExisting && (
                      <span className="text-[7px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/15">
                        JA POSSUI
                      </span>
                    )}
                  </div>
                </div>
                {isSelected && !isExisting && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                )}
              </motion.button>
            )
          })}
        </div>
      </div>

      {/* Initial deposit */}
      <div>
        <SectionHeader label="Deposito Inicial (opcional)" color="emerald" />
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-400/60 font-mono text-lg font-bold pointer-events-none">R$</span>
          <input
            type="text"
            value={deposit || ''}
            onChange={handleDepositChange}
            className="font-mono text-2xl font-black text-emerald-400 bg-card/80 border border-emerald-500/20 rounded-lg px-4 py-3 w-full text-center focus:outline-none focus:border-emerald-500/40 focus:ring-1 focus:ring-emerald-500/20"
            style={{ paddingLeft: '3.5rem' }}
            placeholder="0.00"
          />
        </div>
      </div>

      {/* Summary */}
      <div>
        <SectionHeader label="Resumo" color="emerald" />
        <div className="grid grid-cols-2 gap-1 rounded-lg overflow-hidden border border-emerald-500/10">
          <DataCell label="Tipo" value={selectedConfig?.label || accountType} icon={Wallet} color="#10b981" />
          <DataCell label="Deposito Inicial" value={formatMoney(deposit)} icon={DollarSign} color="#10b981" />
        </div>
      </div>

      {/* Actions */}
      <div className="space-y-2 pt-1">
        <ActionButton
          onClick={handleOpenAccount}
          label="Confirmar Abertura"
          icon={CheckCircle2}
          variant="primary"
          disabled={deposit < 0 || existingTypes.has(accountType)}
          loading={isSubmitting}
        />
        <ActionButton onClick={onBack} label="Voltar" variant="ghost" />
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// Shared Sub-components
// ═══════════════════════════════════════════════════════════════════

function OperationHeader({
  icon: Icon,
  label,
  description,
  color,
  onBack,
}: {
  icon: typeof ArrowDownToLine
  label: string
  description: string
  color: string
  onBack: () => void
}) {
  return (
    <div className="flex items-center gap-3">
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={onBack}
        className="p-1.5 rounded-lg bg-card/60 border border-game-border/30 hover:bg-card/80 transition-all text-muted-foreground/60 hover:text-foreground"
      >
        <ArrowDownToLine className="w-3.5 h-3.5 rotate-90" />
      </motion.button>
      <div
        className="w-9 h-9 rounded-lg flex items-center justify-center"
        style={{
          background: `linear-gradient(135deg, ${color}20, ${color}10)`,
          border: `1px solid ${color}15`,
        }}
      >
        <Icon className="w-4.5 h-4.5" style={{ color }} />
      </div>
      <div>
        <h3 className="text-sm font-mono font-black uppercase tracking-wide" style={{ color }}>
          {label}
        </h3>
        <p className="text-[10px] font-mono text-muted-foreground/60">{description}</p>
      </div>
    </div>
  )
}

function AlertBanner({ color, message }: { color: 'amber' | 'red'; message: string }) {
  const styles = {
    amber: { bg: 'bg-amber-500/10', border: 'border-amber-500/20', txt: 'text-amber-300' },
    red: { bg: 'bg-red-500/10', border: 'border-red-500/20', txt: 'text-red-300' },
  }
  const s = styles[color]
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`flex items-center gap-3 p-3 rounded-lg ${s.bg} border ${s.border}`}
    >
      <AlertTriangle className={`w-4 h-4 ${s.txt} shrink-0`} />
      <span className={`text-[11px] font-mono ${s.txt}`}>{message}</span>
    </motion.div>
  )
}

function SuccessMessage({ message, onBack }: { message: string; onBack: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex flex-col items-center py-10 gap-4"
    >
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center"
        style={{ boxShadow: '0 0 30px rgba(16,185,129,0.15)' }}
      >
        <CheckCircle2 className="w-7 h-7 text-emerald-400" />
      </motion.div>
      <p className="text-[13px] font-mono font-bold text-emerald-400">{message}</p>
      <ActionButton onClick={onBack} label="Nova Operacao" variant="ghost" />
    </motion.div>
  )
}
