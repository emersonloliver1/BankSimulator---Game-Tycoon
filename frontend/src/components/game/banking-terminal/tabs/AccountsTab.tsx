'use client'

import { motion } from 'framer-motion'
import {
  Building2, PiggyBank, Briefcase, Wallet,
  DollarSign, Hash,
} from 'lucide-react'
import type { Client, Account } from '@/lib/types'
import {
  SectionHeader,
  formatMoney,
} from '@/components/game/computer-screen/ComputerScreenShell'

interface AccountsTabProps {
  client: Client
  sessionId: number
}

const ACCOUNT_TYPE_CONFIG: Record<string, {
  label: string
  icon: typeof Building2
  color: string
  bgGradient: string
}> = {
  checking: {
    label: 'Conta Corrente',
    icon: Building2,
    color: '#10b981',
    bgGradient: 'linear-gradient(135deg, #10b98115, #10b98108)',
  },
  savings: {
    label: 'Poupanca',
    icon: PiggyBank,
    color: '#0ea5e9',
    bgGradient: 'linear-gradient(135deg, #0ea5e915, #0ea5e908)',
  },
  salary: {
    label: 'Conta Salario',
    icon: Briefcase,
    color: '#8b5cf6',
    bgGradient: 'linear-gradient(135deg, #8b5cf615, #8b5cf608)',
  },
}

export function AccountsTab({ client }: AccountsTabProps) {
  const accounts = client.accounts || []

  if (accounts.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="flex flex-col items-center justify-center py-16 gap-3"
      >
        <Wallet className="w-10 h-10 text-muted-foreground/20" />
        <p className="text-[12px] font-mono text-muted-foreground/40">
          Nenhuma conta encontrada
        </p>
        <p className="text-[10px] font-mono text-muted-foreground/30">
          Este cliente ainda nao possui contas no banco
        </p>
      </motion.div>
    )
  }

  // Total balance
  const totalBalance = accounts.reduce((sum, acc) => sum + acc.balance, 0)

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
    >
      {/* Total Balance */}
      <div className="p-4 rounded-lg bg-emerald-500/[0.04] border border-emerald-500/15">
        <div className="flex items-center gap-2 mb-2">
          <DollarSign className="w-4 h-4 text-emerald-400/60" />
          <span className="text-[9px] font-mono uppercase tracking-[0.2em] font-bold text-emerald-400/50">
            Saldo Total
          </span>
        </div>
        <motion.p
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className="text-2xl font-mono font-black text-emerald-400 tabular-nums"
        >
          {formatMoney(totalBalance)}
        </motion.p>
        <p className="text-[9px] font-mono text-muted-foreground/40 mt-1">
          {accounts.length} conta{accounts.length > 1 ? 's' : ''} ativa{accounts.length > 1 ? 's' : ''}
        </p>
      </div>

      {/* Account Cards */}
      <div>
        <SectionHeader label="Contas" color="emerald" />
        <div className="space-y-3">
          {accounts.map((account, i) => (
            <AccountCard key={account.id} account={account} index={i} />
          ))}
        </div>
      </div>
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// AccountCard
// ═══════════════════════════════════════════════════════════════════

function AccountCard({ account, index }: { account: Account; index: number }) {
  const config = ACCOUNT_TYPE_CONFIG[account.account_type] || {
    label: account.account_type,
    icon: Wallet,
    color: '#10b981',
    bgGradient: 'linear-gradient(135deg, #10b98115, #10b98108)',
  }
  const Icon = config.icon

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.05 + index * 0.08, duration: 0.3 }}
      className="rounded-lg border overflow-hidden"
      style={{ borderColor: `${config.color}15` }}
    >
      {/* Header */}
      <div
        className="flex items-center gap-3 px-4 py-3"
        style={{ background: config.bgGradient }}
      >
        <div
          className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
          style={{
            backgroundColor: `${config.color}15`,
            boxShadow: `0 0 12px ${config.color}10`,
          }}
        >
          <Icon className="w-4.5 h-4.5" style={{ color: config.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[12px] font-mono font-bold text-foreground/90">
            {config.label}
          </p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <Hash className="w-3 h-3 text-muted-foreground/40" />
            <span className="text-[9px] font-mono text-muted-foreground/50">
              {account.account_number || `#${String(account.id).padStart(6, '0')}`}
            </span>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[8px] font-mono uppercase tracking-[0.15em] text-muted-foreground/50 mb-0.5">
            Saldo
          </p>
          <p
            className="text-[15px] font-mono font-black tabular-nums"
            style={{ color: account.balance >= 0 ? config.color : '#ef4444' }}
          >
            {formatMoney(account.balance)}
          </p>
        </div>
      </div>
    </motion.div>
  )
}
