"use client"

import {
  Fingerprint, BadgeCheck, UserPlus, DollarSign, MapPin,
} from "lucide-react"
import type { Client } from "@/lib/types"
import { DEMAND_LABELS } from "@/lib/types"
import { formatDocument, getClientDocument, getClientDocumentLabel, getClientFinancialValue } from "@/lib/utils"
import { formatMoney, getRiskConfig, demandIcons, demandColors, getPersonalityConfig } from "./helpers"
import { ClientAvatar } from "./ClientAvatar"

export function ClientProfileBanner({ client }: { client: Client }) {
  const risk = getRiskConfig(client.risk_profile)
  const DemandIcon = demandIcons[client.demand_type] || UserPlus
  const dColor = demandColors[client.demand_type] || "#10b981"
  const personality = client.personality ? getPersonalityConfig(client.personality) : null

  return (
    <div className="px-5 py-4 border-b border-emerald-500/[0.12] bg-emerald-50 dark:bg-emerald-500/[0.015]">
      <div className="flex items-center gap-4">
        <ClientAvatar name={client.name} riskProfile={client.risk_profile} />

        <div className="flex-1 min-w-0">
          {/* Name */}
          <h2 className="text-[17px] font-black text-foreground font-mono truncate leading-tight">
            {client.name}
          </h2>

          {/* Documento + Address */}
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground font-mono mt-1 mb-2.5">
            <Fingerprint className="w-3 h-3 text-muted-foreground shrink-0" />
            <span>{getClientDocument(client) ? `${getClientDocumentLabel(client)} ${formatDocument(getClientDocument(client))}` : `Sem ${getClientDocumentLabel(client)}`}</span>
            <span className="text-muted-foreground/40">|</span>
            <MapPin className="w-3 h-3 text-muted-foreground shrink-0" />
            <span className="truncate">{client.address || "Endereco nao informado"}</span>
          </div>

          {/* Badges row */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Income */}
            <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-[9px] font-bold font-mono text-emerald-700 dark:text-emerald-400 border border-emerald-500/25">
              <DollarSign className="w-2.5 h-2.5" />
              {formatMoney(getClientFinancialValue(client))}/mes
            </span>

            {/* Risk */}
            <span
              className="px-2 py-0.5 rounded text-[9px] font-bold font-mono uppercase tracking-wider border"
              style={{ backgroundColor: `${risk.color}10`, color: risk.color, borderColor: `${risk.color}15` }}
            >
              {risk.label} Risco
            </span>

            {/* Personality */}
            {personality && (
              <span
                className="flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold font-mono border"
                style={{ backgroundColor: `${personality.color}10`, color: personality.color, borderColor: `${personality.color}15` }}
              >
                <personality.icon className="w-2.5 h-2.5" />
                {personality.label}
              </span>
            )}

            {/* Client status */}
            {client.is_bank_client ? (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-500/15 text-[9px] font-bold font-mono text-cyan-700 dark:text-cyan-400 border border-cyan-500/25">
                <BadgeCheck className="w-2.5 h-2.5" /> Cliente
              </span>
            ) : (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-violet-500/15 text-[9px] font-bold font-mono text-violet-700 dark:text-violet-400 border border-violet-500/25">
                <UserPlus className="w-2.5 h-2.5" /> Novo
              </span>
            )}

            {/* Demand type */}
            <span
              className="flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold font-mono border"
              style={{ backgroundColor: `${dColor}10`, color: dColor, borderColor: `${dColor}15` }}
            >
              <DemandIcon className="w-2.5 h-2.5" />
              {DEMAND_LABELS[client.demand_type]}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
