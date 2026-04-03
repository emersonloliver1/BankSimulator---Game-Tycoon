"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Landmark, Play, Settings, ChevronRight, RotateCcw } from "lucide-react"
import { useGameStore } from "@/lib/store"
import { useAuthStore } from "@/lib/auth-store"
import { useRouter } from "next/navigation"
import Link from "next/link"
import type { SessionState } from "@/lib/types"
import { MusicControl } from "@/components/game/MusicControl"
import { ThemeToggle } from "@/components/ThemeToggle"

const PERIOD_LABELS: Record<string, string> = {
  morning: "Manhã",
  afternoon: "Tarde",
}

export default function HomePage() {
  const router = useRouter()
  const { startGame, loadSession, isLoading } = useGameStore()
  const [showNewGame, setShowNewGame] = useState(false)
  const [bankName, setBankName] = useState("")
  const { user, logout, loadFromStorage } = useAuthStore()
  const [activeSession, setActiveSession] = useState<{ id: number; bankName: string; day: number; period: string; score: number } | null>(null)
  const [resuming, setResuming] = useState(false)

  useEffect(() => {
    loadFromStorage()
  }, [loadFromStorage])

  useEffect(() => {
    const token = localStorage.getItem('banksim_token')
    if (!token) return
    import('@/lib/api').then(({ api }) => {
      api.getMySessions().then((data) => {
        const active = data.sessions?.find((session: SessionState) => session.status === 'active')
        if (active) {
          setActiveSession({
            id: active.id,
            bankName: active.bank?.name || 'Banco',
            day: active.current_day || 1,
            period: active.current_period || 'morning',
            score: active.score || 0,
          })
        }
      }).catch(() => {})
    })
  }, [user])

  const handleResume = async () => {
    if (!activeSession) return
    setResuming(true)
    await loadSession(activeSession.id)
    router.push("/game")
  }

  const handleStart = async () => {
    if (!bankName.trim()) return
    await startGame("sandbox", "owner", bankName.trim())
    router.push("/game")
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background relative overflow-hidden">
      {/* Theme toggle */}
      <div className="absolute top-4 right-4 z-20">
        <ThemeToggle />
      </div>

      {/* Background effects */}
      <div className="absolute inset-0">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-emerald-900/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-1/4 left-1/3 w-[400px] h-[400px] bg-sky-900/8 blur-[100px] rounded-full" />
        <div
          className="absolute inset-0 opacity-[0.015]"
          style={{
            backgroundImage: `
              linear-gradient(var(--game-grid-line) 1px, transparent 1px),
              linear-gradient(90deg, var(--game-grid-line) 1px, transparent 1px)
            `,
            backgroundSize: "60px 60px",
          }}
        />
      </div>

      <div className="relative z-10 flex flex-col items-center">
        {/* Logo */}
        <motion.div
          initial={{ y: -30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="flex items-center gap-3 mb-2"
        >
          <Landmark className="w-10 h-10 text-primary" />
          <h1 className="text-5xl font-black tracking-tight text-foreground">
            Bank<span className="text-primary">Sim</span>
          </h1>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="text-sm text-muted-foreground mb-12 tracking-wider uppercase font-semibold"
        >
          Simulador Bancário Tycoon
        </motion.p>

        {user ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-3 mb-8 px-4 py-2 rounded-xl bg-game-surface border border-game-border"
          >
            <div className="w-8 h-8 rounded-full bg-emerald-600/20 flex items-center justify-center">
              <span className="text-sm font-bold text-primary">
                {user.username[0].toUpperCase()}
              </span>
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">{user.username}</p>
              <p className="text-[10px] text-muted-foreground">{user.email}</p>
            </div>
            <button
              onClick={logout}
              className="ml-4 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-red-400 transition-colors"
            >
              Sair
            </button>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-2 mb-8"
          >
            <Link href="/login" className="px-3 py-1.5 text-sm font-semibold text-primary hover:text-primary/80 transition-colors">
              Entrar
            </Link>
            <span className="text-border">|</span>
            <Link href="/register" className="px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors">
              Criar conta
            </Link>
          </motion.div>
        )}

        <AnimatePresence mode="wait">
          {!showNewGame ? (
            <motion.div
              key="menu"
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -20, opacity: 0 }}
              className="flex flex-col gap-3 w-72"
            >
              {activeSession && (
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleResume}
                  disabled={resuming}
                  className="flex items-center justify-between px-5 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold transition-colors"
                >
                  <div className="flex flex-col items-start">
                    <div className="flex items-center gap-2">
                      <RotateCcw className="w-5 h-5" />
                      <span>{resuming ? "Carregando..." : "Continuar Partida"}</span>
                    </div>
                    <span className="text-[10px] font-medium text-emerald-200/70 mt-0.5 ml-7">
                      {activeSession.bankName} — Dia {activeSession.day}, {PERIOD_LABELS[activeSession.period] || activeSession.period} — {activeSession.score} pts
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4" />
                </motion.button>
              )}

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setShowNewGame(true)}
                className={`flex items-center justify-between px-5 py-3.5 rounded-xl font-bold transition-colors ${
                  activeSession
                    ? "border border-border bg-muted/50 hover:bg-muted text-secondary-foreground"
                    : "bg-emerald-600 hover:bg-emerald-500 text-white"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Play className="w-5 h-5" />
                  <span>Nova Partida</span>
                </div>
                <ChevronRight className="w-4 h-4" />
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="flex items-center justify-between px-5 py-3.5 rounded-xl border border-border bg-muted/50 hover:bg-muted text-secondary-foreground font-semibold transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Settings className="w-5 h-5 text-muted-foreground" />
                  <span>Configurações</span>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </motion.button>
            </motion.div>
          ) : (
            <motion.div
              key="new-game"
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -20, opacity: 0 }}
              className="flex flex-col gap-5 w-80"
            >
              {/* Bank name */}
              <div>
                <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold mb-1.5 block">
                  Nome do Banco
                </label>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="Ex: Banco Horizon"
                  className="w-full px-4 py-2.5 rounded-lg bg-muted border border-border text-foreground placeholder-muted-foreground focus:border-primary focus:outline-none transition-colors"
                  autoFocus
                />
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                <button
                  onClick={() => setShowNewGame(false)}
                  className="px-4 py-2.5 rounded-lg border border-border text-muted-foreground hover:text-foreground hover:border-border/80 text-sm font-semibold transition-colors"
                >
                  Voltar
                </button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleStart}
                  disabled={!bankName.trim() || isLoading}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm transition-colors"
                >
                  {isLoading ? "Criando..." : "Iniciar Jogo"}
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer */}
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1 }}
        className="absolute bottom-6 text-[10px] text-muted-foreground/50 uppercase tracking-widest"
      >
        BankSim v0.1.0
      </motion.p>
      <MusicControl />
    </div>
  )
}
