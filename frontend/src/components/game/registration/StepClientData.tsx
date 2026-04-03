"use client"

import { useState, useCallback } from "react"
import { motion } from "framer-motion"
import {
  FileSearch, UserCheck, Fingerprint, MapPin, DollarSign,
  Activity, Heart, Eye, CheckCircle2, AlertTriangle, ArrowRight, BadgeCheck, User,
} from "lucide-react"
import { api } from "@/lib/api"
import type { Client } from "@/lib/types"
import { DEMAND_LABELS } from "@/lib/types"
import { formatDocument, getClientDocument, getClientDocumentLabel, getClientFinancialLabel, getClientFinancialValue } from "@/lib/utils"
import type { IncomeVerification } from "./types"
import {
  formatMoney, getRiskConfig, getDemandSummary,
  demandIcons, demandColors, generateFakeAddress, getPersonalityConfig,
} from "./helpers"
import { DataCell, SectionHeader, ActionButton } from "./SharedComponents"

export function StepClientData({
  client,
  sessionId,
  onNext,
}: {
  client: Client
  sessionId: number
  onNext: () => void
}) {
  const [incomeData, setIncomeData] = useState<IncomeVerification | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [filledAddress, setFilledAddress] = useState<string | null>(null)
  const displayAddress = filledAddress || client.address || ""
  const hasAddress = displayAddress.length > 0

  const handleVerifyIncome = useCallback(async () => {
    setVerifying(true)
    try {
      const data = await api.verifyIncome(sessionId, client.id)
      setIncomeData({
        declared: data.declared_amount,
        actual: data.verified_amount,
        match: data.match,
      })
    } catch {
      /* ignore */
    } finally {
      setVerifying(false)
    }
  }, [sessionId, client])

  const demandSummary = getDemandSummary(client)

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="space-y-4"
    >
      {/* Existing client badge */}
      {client.is_bank_client && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <div className="min-w-0">
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
              Cliente existente
            </span>
            {client.accounts && client.accounts.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-1">
                {client.accounts.map((acc) => (
                  <span key={acc.id} className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400/70">
                    {acc.account_number || `#${acc.id}`} ({acc.account_type})
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Personal data */}
      <div>
        <SectionHeader label={client.person_type === "pj" ? "Dados Empresariais" : "Dados Pessoais"} />
        <div className="grid grid-cols-2 gap-px rounded-lg overflow-hidden bg-emerald-100 dark:bg-emerald-500/[0.06]">
          <DataCell label={client.person_type === "pj" ? "Nome Fantasia" : "Nome Completo"} value={client.name} mono={false} icon={UserCheck} />
          <DataCell label={getClientDocumentLabel(client)} value={getClientDocument(client) ? formatDocument(getClientDocument(client)) : "Nao informado"} icon={Fingerprint} />
          {client.person_type === "pj" && (
            <>
              <DataCell label="Razao Social" value={client.company_legal_name || "Nao informada"} mono={false} icon={User} span2 />
              <DataCell label="Porte" value={client.company_size || "Nao informado"} mono={false} icon={BadgeCheck} />
            </>
          )}
          {hasAddress ? (
            <DataCell label="Endereco" value={displayAddress} mono={false} icon={MapPin} span2 />
          ) : (
            <div className="col-span-2 p-3 bg-card">
              <div className="flex items-center gap-1.5 mb-1">
                <MapPin className="w-3 h-3 text-emerald-600 dark:text-emerald-400/60" />
                <span className="text-[8px] uppercase tracking-[0.2em] font-bold text-emerald-600 dark:text-emerald-400/60">
                  Endereco
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-bold text-amber-600 dark:text-amber-400/70 font-mono">Nao informado</span>
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setFilledAddress(generateFakeAddress(client.name))}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-500/15 border border-amber-500/30
                    text-[9px] font-mono font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400
                    hover:bg-amber-500/25 hover:border-amber-500/40 transition-all"
                >
                  <MapPin className="w-3 h-3" />
                  Preencher
                </motion.button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Financial data */}
      <div>
        <SectionHeader label="Dados Financeiros" />
        <div className="grid grid-cols-3 gap-px rounded-lg overflow-hidden bg-emerald-100 dark:bg-emerald-500/[0.06]">
          <DataCell label={getClientFinancialLabel(client)} value={formatMoney(getClientFinancialValue(client))} icon={DollarSign} color="#10b981" />
          <DataCell
            label="Perfil de Risco"
            value={getRiskConfig(client.risk_profile).label}
            icon={Activity}
            color={getRiskConfig(client.risk_profile).color}
          />
          <DataCell
            label="Satisfacao"
            value={`${client.satisfaction}%`}
            icon={Heart}
            color={client.satisfaction > 60 ? "#10b981" : client.satisfaction > 30 ? "#f59e0b" : "#ef4444"}
          />
        </div>
      </div>

      {/* Personality & Behavioral Profile */}
      {client.personality && (() => {
        const p = getPersonalityConfig(client.personality)
        const PersonalityIcon = p.icon
        return (
          <div className="p-3 rounded-lg border" style={{ backgroundColor: `${p.color}06`, borderColor: `${p.color}15` }}>
            <div className="flex items-center gap-2">
              <div
                className="w-7 h-7 rounded flex items-center justify-center"
                style={{ backgroundColor: `${p.color}15` }}
              >
                <PersonalityIcon className="w-3.5 h-3.5" style={{ color: p.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold font-mono uppercase tracking-[0.1em]" style={{ color: p.color }}>
                    Perfil: {p.label}
                  </span>
                </div>
                <p className="text-[10px] font-mono text-muted-foreground mt-0.5">{p.tip}</p>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Request details */}
      <div>
        <SectionHeader label="Solicitacao" color="amber" />
        <div className="grid grid-cols-2 gap-px rounded-lg overflow-hidden bg-amber-100 dark:bg-amber-500/[0.04]">
          <DataCell
            label="Tipo"
            value={DEMAND_LABELS[client.demand_type]}
            icon={demandIcons[client.demand_type]}
            color={demandColors[client.demand_type]}
          />
          <DataCell label="Detalhes" value={demandSummary} />
        </div>
      </div>

      {/* Relationship info */}
      {client.is_bank_client && (
        <div className="p-3 rounded-lg bg-cyan-50 dark:bg-cyan-50 dark:bg-cyan-500/[0.04] border border-cyan-200 dark:border-cyan-500/10">
          <div className="flex items-center gap-2">
            <BadgeCheck className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <span className="text-[11px] font-bold font-mono text-cyan-700 dark:text-cyan-400">
              Cliente existente | Score interno: {client.internal_score}/100
            </span>
            {client.relationship_start && (
              <span className="text-[10px] text-cyan-400/50 font-mono ml-auto">
                Desde {new Date(client.relationship_start).toLocaleDateString("pt-BR")}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Income verification */}
      {!incomeData ? (
        <ActionButton
          onClick={handleVerifyIncome}
          label={verifying ? "Verificando..." : `Solicitar Comprovante de ${client.person_type === "pj" ? "Faturamento" : "Renda"}`}
          icon={FileSearch}
          variant="warning"
          loading={verifying}
        />
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`p-3 rounded-lg border ${
            incomeData.match ? "bg-emerald-50 dark:bg-emerald-500/[0.04] border-emerald-200 dark:border-emerald-500/10" : "bg-red-50 dark:bg-red-500/[0.04] border-red-200 dark:border-red-500/10"
          }`}
        >
          <div className="flex items-center gap-2 mb-2">
            <Eye className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="text-[9px] font-mono font-bold uppercase tracking-[0.15em] text-muted-foreground">
              {client.person_type === "pj" ? "Comprovante de Faturamento" : "Comprovante de Renda"}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-[8px] text-muted-foreground font-mono uppercase tracking-wider mb-0.5">Declarada</p>
              <p className="text-sm font-mono font-bold text-foreground">{formatMoney(incomeData.declared)}</p>
            </div>
            <div>
              <p className="text-[8px] text-muted-foreground font-mono uppercase tracking-wider mb-0.5">Verificada</p>
              <p className={`text-sm font-mono font-bold ${incomeData.match ? "text-emerald-400" : "text-red-400"}`}>
                {formatMoney(incomeData.actual)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-game-border">
            {incomeData.match ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <motion.div animate={{ scale: [1, 1.1, 1] }} transition={{ repeat: Infinity, duration: 0.8 }}>
                <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
              </motion.div>
            )}
            <span className={`text-[10px] font-bold font-mono ${incomeData.match ? "text-emerald-400" : "text-red-400"}`}>
              {incomeData.match ? `${client.person_type === "pj" ? "FATURAMENTO" : "RENDA"} COMPATIVEL` : "DISCREPANCIA DETECTADA"}
            </span>
          </div>
        </motion.div>
      )}

      {/* Next */}
      <ActionButton onClick={onNext} label="> Prosseguir" icon={ArrowRight} />
    </motion.div>
  )
}
