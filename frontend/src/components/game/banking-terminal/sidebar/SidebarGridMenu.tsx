'use client'

import { motion } from 'framer-motion'
import {
  Users, TrendingUp, CheckCircle, Gift,
  AlertTriangle, UserPlus, Frown, ShieldAlert,
} from 'lucide-react'
import type { PortfolioClient } from '@/lib/types'
import { CATEGORIES, type CategoryKey } from './filters'

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Users,
  TrendingUp,
  CheckCircle,
  Gift,
  AlertTriangle,
  UserPlus,
  Frown,
  ShieldAlert,
}

interface SidebarGridMenuProps {
  clients: PortfolioClient[]
  onSelectCategory: (key: CategoryKey) => void
}

export function SidebarGridMenu({ clients, onSelectCategory }: SidebarGridMenuProps) {
  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-center gap-1.5 px-3 py-2 border-b border-emerald-500/[0.08]">
        <Users className="w-3 h-3 text-emerald-400" />
        <span className="text-[9px] font-mono font-bold uppercase tracking-[0.15em] text-emerald-400">
          Central de Clientes
        </span>
      </div>

      {/* Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-2.5">
        <div className="grid grid-cols-2 gap-2">
          {CATEGORIES.map((cat, i) => {
            const Icon = ICON_MAP[cat.icon] || Users
            const count = cat.filter(clients).length

            return (
              <motion.button
                key={cat.key}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.05, duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                onClick={() => onSelectCategory(cat.key)}
                className="group relative flex flex-col items-center gap-1.5 p-3 rounded-lg border transition-all duration-200 cursor-pointer"
                style={{
                  borderColor: `${cat.color}15`,
                  backgroundColor: `${cat.color}05`,
                }}
                whileHover={{
                  scale: 1.03,
                  borderColor: `${cat.color}40`,
                  backgroundColor: `${cat.color}12`,
                }}
                whileTap={{ scale: 0.97 }}
              >
                {/* Glow effect on hover */}
                <div
                  className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
                  style={{
                    boxShadow: `0 0 20px ${cat.color}15, inset 0 0 20px ${cat.color}08`,
                  }}
                />

                {/* Icon */}
                <div
                  className="relative w-8 h-8 rounded-md flex items-center justify-center border transition-colors duration-200"
                  style={{
                    backgroundColor: `${cat.color}10`,
                    borderColor: `${cat.color}20`,
                    color: cat.color,
                  }}
                >
                  <Icon className="w-4 h-4" />
                </div>

                {/* Label */}
                <span
                  className="relative text-[8px] font-mono font-bold uppercase tracking-[0.1em] text-center leading-tight transition-colors duration-200"
                  style={{ color: `${cat.color}cc` }}
                >
                  {cat.label}
                </span>

                {/* Count badge */}
                <span
                  className="relative text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center"
                  style={{
                    backgroundColor: count > 0 ? `${cat.color}18` : 'rgba(255,255,255,0.03)',
                    color: count > 0 ? cat.color : 'rgba(255,255,255,0.2)',
                  }}
                >
                  {count}
                </span>
              </motion.button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
