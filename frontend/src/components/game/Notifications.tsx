"use client"

import { motion, AnimatePresence } from "framer-motion"
import { CheckCircle2, XCircle, Info, AlertTriangle, X, BadgeCheck } from "lucide-react"
import { useGameStore } from "@/lib/store"

const icons = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
  warning: AlertTriangle,
  approval: BadgeCheck,
}

const colors = {
  success: "border-emerald-700/50 bg-emerald-950/80 text-emerald-300",
  error: "border-red-700/50 bg-red-950/80 text-red-300",
  info: "border-sky-700/50 bg-sky-950/80 text-sky-300",
  warning: "border-amber-700/50 bg-amber-950/80 text-amber-300",
  approval: "border-violet-700/50 bg-violet-950/80 text-violet-300",
}

export function Notifications() {
  const { notifications, removeNotification } = useGameStore()

  // Approval notifications are rendered separately in game/page.tsx
  const regularNotifications = notifications.filter((n) => n.type !== "approval")

  return (
    <div className="fixed top-16 right-4 z-[100] flex flex-col gap-2 w-72">
      <AnimatePresence>
        {regularNotifications.map((n) => {
          const Icon = icons[n.type]
          return (
            <motion.div
              key={n.id}
              initial={{ x: 100, opacity: 0, scale: 0.9 }}
              animate={{ x: 0, opacity: 1, scale: 1 }}
              exit={{ x: 100, opacity: 0, scale: 0.9 }}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border backdrop-blur-md ${colors[n.type]}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <p className="text-sm flex-1">{n.message}</p>
              <button
                onClick={() => removeNotification(n.id)}
                className="p-0.5 rounded hover:bg-white/10 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
