"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Activity, History } from "lucide-react"
import { RealTimeTab } from "./RealTimeTab"
import { HistoryTab } from "./HistoryTab"

type TabId = "realtime" | "history"

const TABS = [
  { id: "realtime" as const, label: "Tempo Real", icon: Activity },
  { id: "history" as const, label: "Historico", icon: History },
]

export function FinancialReportPanel() {
  const [activeTab, setActiveTab] = useState<TabId>("realtime")

  return (
    <div className="space-y-3">
      <div className="flex gap-1 p-1 rounded-xl bg-game-surface border border-game-border">
        {TABS.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-all ${
                isActive
                  ? "text-emerald-400"
                  : "text-muted-foreground hover:text-secondary-foreground"
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="financial-tab-bg"
                  className="absolute inset-0 rounded-lg bg-emerald-500/10 border border-emerald-500/20"
                  transition={{ type: "spring", bounce: 0.15, duration: 0.5 }}
                />
              )}
              <Icon className="w-3.5 h-3.5 relative z-10" />
              <span className="relative z-10">{tab.label}</span>
            </button>
          )
        })}
      </div>

      {activeTab === "realtime" ? <RealTimeTab /> : <HistoryTab />}
    </div>
  )
}
