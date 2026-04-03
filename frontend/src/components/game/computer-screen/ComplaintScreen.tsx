"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import {
  Heart,
  CheckCircle2,
  ArrowRight,
  AlertTriangle,
  MessageSquareWarning,
  Gift,
  UserCheck,
  Clock,
  BadgeCheck,
  TrendingUp,
  TrendingDown,
} from "lucide-react"
import { useGameStore } from "@/lib/store"
import type { Client } from "@/lib/types"
import {
  SectionHeader,
  DataCell,
  ActionButton,
  formatMoney,
  ScoreBar,
} from "./ComputerScreenShell"

interface ComplaintScreenProps {
  client: Client
  sessionId: number
  onClose: () => void
}

const COMPLAINT_REASONS = [
  "Tempo de espera excessivo no atendimento",
  "Cobranca indevida em conta corrente",
  "Falha no aplicativo ao realizar transferencia",
  "Atendimento insatisfatorio em visita anterior",
  "Cartao bloqueado sem notificacao previa",
  "Taxa cobrada sem autorizacao",
  "Erro no extrato bancario",
]

function hashName(name: string): number {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  return Math.abs(hash)
}

interface ResolutionOption {
  title: string
  description: string
  icon: typeof Gift
  colorTheme: string
  colorHex: string
  impacts: { label: string; value: number; max: number }[]
  cost: number
}

const RESOLUTION_OPTIONS: ResolutionOption[] = [
  {
    title: "Resolver com Compensacao",
    description: "Oferecer compensacao financeira ao cliente",
    icon: Gift,
    colorTheme: "emerald",
    colorHex: "#10b981",
    impacts: [
      { label: "Satisfacao", value: 15, max: 20 },
      { label: "Reputacao", value: 2, max: 5 },
    ],
    cost: -50,
  },
  {
    title: "Resolver sem Compensacao",
    description: "Resolver a situacao sem custo adicional",
    icon: CheckCircle2,
    colorTheme: "amber",
    colorHex: "#f59e0b",
    impacts: [
      { label: "Satisfacao", value: 8, max: 20 },
      { label: "Reputacao", value: 1, max: 5 },
    ],
    cost: 0,
  },
  {
    title: "Escalar para Gerente",
    description: "Transferir caso para analise do gerente",
    icon: ArrowRight,
    colorTheme: "violet",
    colorHex: "#8b5cf6",
    impacts: [
      { label: "Satisfacao", value: 3, max: 20 },
      { label: "Reputacao", value: 0, max: 5 },
    ],
    cost: 0,
  },
]

function ImpactBar({
  label,
  value,
  max,
  color,
}: {
  label: string
  value: number
  max: number
  color: string
}) {
  const filled = Math.round((value / max) * 10)
  const empty = 10 - filled

  return (
    <div className="flex items-center gap-2 font-mono text-[10px]">
      <span className="w-20 text-muted-foreground/60 truncate">{label}</span>
      <span style={{ color }} className="tracking-[-0.05em]">
        {"█".repeat(filled)}
        <span className="opacity-20">{"░".repeat(empty)}</span>
      </span>
      <span
        className="font-bold text-[9px] min-w-[28px] text-right"
        style={{ color }}
      >
        {value > 0 ? `+${value}` : value}
      </span>
    </div>
  )
}

export function ComplaintScreen({
  client,
  sessionId,
  onClose,
}: ComplaintScreenProps) {
  const { serveClient } = useGameStore()
  const [selectedOption, setSelectedOption] = useState<number | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)

  // Determine complaint reason
  const complaintReason =
    (client.demand_details?.reason as string) ||
    COMPLAINT_REASONS[hashName(client.name) % COMPLAINT_REASONS.length]

  // Relationship time
  const relationshipText = client.relationship_start
    ? client.relationship_start
    : "Novo cliente"

  // Risk profile display
  const riskMap: Record<string, { label: string; color: string }> = {
    low: { label: "Baixo", color: "#10b981" },
    medium: { label: "Medio", color: "#f59e0b" },
    high: { label: "Alto", color: "#ef4444" },
  }
  const riskInfo = riskMap[client.risk_profile] || riskMap.medium

  async function handleConfirm() {
    if (selectedOption === null) return
    setIsProcessing(true)
    try {
      const resolved = selectedOption !== 2
      await serveClient(client.id, {
        type: "complaint",
        resolved,
      })
      onClose()
    } catch {
      setIsProcessing(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-5"
    >
      {/* Header */}
      <div className="flex items-center gap-3 mb-1">
        <div className="p-2 rounded-lg bg-red-500/10 border border-red-500/15">
          <AlertTriangle className="w-5 h-5 text-red-400" />
        </div>
        <div>
          <h3 className="text-[15px] font-mono font-black text-red-300 tracking-wide">
            Reclamacao
          </h3>
          <p className="text-[10px] font-mono text-muted-foreground/60">
            Tratamento de reclamacao do cliente
          </p>
        </div>
      </div>

      {/* Section: Detalhes da Reclamacao */}
      <div>
        <SectionHeader label="Detalhes da Reclamacao" color="red" />

        {/* Complaint reason box */}
        <div className="p-4 rounded-lg bg-red-500/[0.06] border border-red-500/15 mb-3">
          <div className="flex items-start gap-3">
            <MessageSquareWarning className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <p className="text-[13px] font-mono text-red-300/90 leading-relaxed font-medium">
              {complaintReason}
            </p>
          </div>
        </div>

        {/* Client info grid */}
        <div className="grid grid-cols-3 gap-1 rounded-lg overflow-hidden border border-red-500/10">
          {/* Satisfacao Atual */}
          <div className="p-3 bg-card/80">
            <div className="flex items-center gap-1.5 mb-1">
              <Heart className="w-3 h-3" style={{ color: "rgba(239,68,68,0.5)" }} />
              <span
                className="text-[8px] uppercase tracking-[0.2em] font-bold"
                style={{ color: "rgba(239,68,68,0.55)" }}
              >
                Satisfacao Atual
              </span>
            </div>
            <div className="mt-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[13px] font-mono font-black text-foreground">
                  {client.satisfaction}
                </span>
                <span className="text-[9px] font-mono text-muted-foreground/50">
                  /100
                </span>
              </div>
              <ScoreBar value={client.satisfaction} max={100} height="h-2" />
            </div>
          </div>

          {/* Tempo como Cliente */}
          <DataCell
            label="Tempo como Cliente"
            value={relationshipText}
            icon={Clock}
            color="#f59e0b"
            mono={false}
          />

          {/* Perfil de Risco */}
          <div className="p-3 bg-card/80">
            <div className="flex items-center gap-1.5 mb-1">
              <AlertTriangle
                className="w-3 h-3"
                style={{ color: `${riskInfo.color}80` }}
              />
              <span
                className="text-[8px] uppercase tracking-[0.2em] font-bold"
                style={{ color: `${riskInfo.color}99` }}
              >
                Perfil de Risco
              </span>
            </div>
            <p
              className="text-[13px] font-bold font-mono leading-tight"
              style={{ color: riskInfo.color }}
            >
              {riskInfo.label}
            </p>
          </div>
        </div>
      </div>

      {/* Section: Opcoes de Resolucao */}
      <div>
        <SectionHeader label="Opcoes de Resolucao" color="amber" />

        <div className="space-y-2">
          {RESOLUTION_OPTIONS.map((option, idx) => {
            const Icon = option.icon
            const isSelected = selectedOption === idx

            return (
              <motion.button
                key={idx}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => setSelectedOption(idx)}
                className="w-full text-left p-4 rounded-lg border transition-all"
                style={{
                  backgroundColor: isSelected
                    ? `${option.colorHex}10`
                    : "rgba(255,255,255,0.02)",
                  borderColor: isSelected
                    ? `${option.colorHex}50`
                    : "rgba(255,255,255,0.06)",
                  boxShadow: isSelected
                    ? `0 0 20px ${option.colorHex}15, inset 0 0 20px ${option.colorHex}05`
                    : "none",
                }}
              >
                <div className="flex items-start justify-between gap-4">
                  {/* Left: Icon + Text */}
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div
                      className="p-2 rounded-lg shrink-0"
                      style={{
                        backgroundColor: `${option.colorHex}15`,
                        border: `1px solid ${option.colorHex}20`,
                      }}
                    >
                      <Icon
                        className="w-4 h-4"
                        style={{ color: option.colorHex }}
                      />
                    </div>
                    <div className="min-w-0">
                      <p
                        className="text-[12px] font-mono font-bold mb-0.5"
                        style={{
                          color: isSelected ? option.colorHex : "#e4e4e7",
                        }}
                      >
                        {option.title}
                      </p>
                      <p className="text-[10px] font-mono text-muted-foreground/60">
                        {option.description}
                      </p>
                    </div>
                  </div>

                  {/* Right: Impact preview */}
                  <div className="shrink-0 space-y-1">
                    {option.impacts.map((impact) => (
                      <ImpactBar
                        key={impact.label}
                        label={impact.label}
                        value={impact.value}
                        max={impact.max}
                        color={option.colorHex}
                      />
                    ))}
                    <div className="flex items-center gap-2 font-mono text-[10px]">
                      <span className="w-20 text-muted-foreground/60 truncate">
                        Custo
                      </span>
                      <span
                        className="font-bold text-[9px]"
                        style={{
                          color:
                            option.cost < 0 ? "#ef4444" : "#10b981",
                        }}
                      >
                        {option.cost < 0
                          ? `-R$${Math.abs(option.cost)}`
                          : "R$0"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Selected indicator */}
                {isSelected && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    className="mt-3 pt-3 flex items-center gap-2"
                    style={{ borderTop: `1px solid ${option.colorHex}20` }}
                  >
                    <BadgeCheck
                      className="w-3.5 h-3.5"
                      style={{ color: option.colorHex }}
                    />
                    <span
                      className="text-[10px] font-mono font-bold uppercase tracking-wider"
                      style={{ color: `${option.colorHex}cc` }}
                    >
                      Opcao selecionada
                    </span>
                  </motion.div>
                )}
              </motion.button>
            )
          })}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="space-y-2 pt-2">
        <ActionButton
          onClick={handleConfirm}
          label="Confirmar Resolucao"
          icon={CheckCircle2}
          variant="primary"
          disabled={selectedOption === null}
          loading={isProcessing}
        />

        <ActionButton
          onClick={onClose}
          label="Cancelar"
          variant="ghost"
        />
      </div>
    </motion.div>
  )
}
