"use client"

import { useMemo, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { AlertTriangle, BadgeCheck, Bell, CheckCircle2, Filter, Info, Trash2, X, XCircle } from "lucide-react"
import { useGameStore } from "@/lib/store"
import type { GameNotification } from "@/lib/types"

type NotificationFilter = "all" | "approval" | "error" | "warning"

const icons = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
  warning: AlertTriangle,
  approval: BadgeCheck,
}

const containerClasses = {
  success: "border-emerald-500/15 bg-emerald-500/[0.06] text-emerald-300",
  error: "border-red-500/15 bg-red-500/[0.06] text-red-300",
  info: "border-sky-500/15 bg-sky-500/[0.06] text-sky-300",
  warning: "border-amber-500/15 bg-amber-500/[0.06] text-amber-300",
  approval: "border-violet-500/15 bg-violet-500/[0.06] text-violet-300",
}

const filters: Array<{ key: NotificationFilter; label: string }> = [
  { key: "all", label: "Todas" },
  { key: "approval", label: "Aprovacoes" },
  { key: "error", label: "Erros" },
  { key: "warning", label: "Alertas" },
]

function formatTimestamp(timestamp: number) {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
  }).format(timestamp)
}

function matchesFilter(notification: GameNotification, filter: NotificationFilter) {
  if (filter === "all") return true
  return notification.type === filter
}

export function NotificationCenter() {
  const { notificationCenterOpen, notificationHistory, closeNotificationCenter, clearNotificationHistory } = useGameStore()
  const [filter, setFilter] = useState<NotificationFilter>("all")

  const visibleNotifications = useMemo(
    () => [...notificationHistory].reverse().filter((notification) => matchesFilter(notification, filter)),
    [filter, notificationHistory],
  )

  return (
    <AnimatePresence>
      {notificationCenterOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[140] bg-black/35 backdrop-blur-sm"
          onClick={closeNotificationCenter}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            onClick={(event) => event.stopPropagation()}
            className="absolute right-4 top-20 flex h-[min(38rem,calc(100vh-6rem))] w-[min(26rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-game-border bg-game-overlay-heavy shadow-2xl"
          >
            <div className="border-b border-game-border bg-gradient-to-r from-emerald-500/[0.08] via-transparent to-cyan-500/[0.08] px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/10">
                    <Bell className="h-4 w-4 text-emerald-400" />
                  </div>
                  <div>
                    <p className="text-[11px] font-black uppercase tracking-[0.18em] text-muted-foreground">Central</p>
                    <h2 className="text-sm font-black text-foreground">Notificacoes do turno</h2>
                  </div>
                </div>
                <button
                  onClick={closeNotificationCenter}
                  className="rounded-xl border border-game-border bg-game-surface p-2 text-muted-foreground transition-colors hover:bg-game-surface-hover hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 flex items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    <Filter className="h-3 w-3" />
                    Filtrar
                  </span>
                  {filters.map((item) => (
                    <button
                      key={item.key}
                      onClick={() => setFilter(item.key)}
                      className={`rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em] transition-all ${
                        filter === item.key
                          ? "border-emerald-500/25 bg-emerald-500/12 text-emerald-300"
                          : "border-game-border bg-game-surface text-muted-foreground hover:bg-game-surface-hover hover:text-foreground"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <button
                  onClick={clearNotificationHistory}
                  className="flex items-center gap-1 rounded-full border border-red-500/15 bg-red-500/[0.06] px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em] text-red-300 transition-all hover:bg-red-500/[0.12]"
                >
                  <Trash2 className="h-3 w-3" />
                  Limpar
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 scrollbar-thin">
              {visibleNotifications.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-muted-foreground">
                  <Bell className="h-10 w-10 opacity-30" />
                  <div>
                    <p className="text-sm font-bold text-foreground">Sem notificacoes neste filtro</p>
                    <p className="text-xs text-muted-foreground">Novos eventos do jogo vao aparecer aqui.</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {visibleNotifications.map((notification, index) => {
                    const Icon = icons[notification.type]
                    return (
                      <motion.div
                        key={notification.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.03 }}
                        className={`rounded-2xl border p-3 ${containerClasses[notification.type]}`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="mt-0.5 rounded-xl border border-current/10 bg-black/10 p-2">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-[10px] font-black uppercase tracking-[0.14em] text-current/80">
                                {notification.type === "approval" ? "Aprovacao" : notification.type}
                              </p>
                              <span className="text-[10px] font-bold text-muted-foreground">
                                {formatTimestamp(notification.timestamp)}
                              </span>
                            </div>
                            <p className="mt-1 text-sm font-medium text-foreground">{notification.message}</p>
                            {notification.action && (
                              <div className="mt-2 rounded-xl border border-current/10 bg-black/10 px-3 py-2 text-[11px] text-foreground/80">
                                <p className="font-bold">{notification.action.clientName}</p>
                                <p>{notification.action.label}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
