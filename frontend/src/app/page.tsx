"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Landmark, Play, Settings, ChevronRight, Briefcase, Gamepad2 } from "lucide-react"
import { useGameStore } from "@/lib/store"
import { useAuthStore } from "@/lib/auth-store"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { ROLE_LABELS } from "@/lib/types"
import type { PlayerRole, GameMode } from "@/lib/types"
import { MusicControl } from "@/components/game/MusicControl"

const roles: PlayerRole[] = ["teller", "analyst", "manager", "director", "owner"]

export default function HomePage() {
  const router = useRouter()
  const { startGame, isLoading } = useGameStore()
  const [showNewGame, setShowNewGame] = useState(false)
  const [mode, setMode] = useState<GameMode>("career")
  const [role, setRole] = useState<PlayerRole>("teller")
  const [bankName, setBankName] = useState("")
  const { user, logout, loadFromStorage } = useAuthStore()

  useEffect(() => {
    loadFromStorage()
  }, [loadFromStorage])

  const handleStart = async () => {
    if (!bankName.trim()) return
    await startGame(mode, mode === "career" ? "teller" : role, bankName.trim())
    router.push("/game")
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-zinc-950 relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-emerald-900/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-1/4 left-1/3 w-[400px] h-[400px] bg-sky-900/8 blur-[100px] rounded-full" />
        <div
          className="absolute inset-0 opacity-[0.015]"
          style={{
            backgroundImage: `
              linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)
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
          <Landmark className="w-10 h-10 text-emerald-500" />
          <h1 className="text-5xl font-black tracking-tight text-zinc-100">
            Bank<span className="text-emerald-400">Sim</span>
          </h1>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="text-sm text-zinc-500 mb-12 tracking-wider uppercase font-semibold"
        >
          Simulador Bancário Tycoon
        </motion.p>

        {user ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-3 mb-8 px-4 py-2 rounded-xl bg-zinc-900/60 border border-zinc-800/50"
          >
            <div className="w-8 h-8 rounded-full bg-emerald-600/20 flex items-center justify-center">
              <span className="text-sm font-bold text-emerald-400">
                {user.username[0].toUpperCase()}
              </span>
            </div>
            <div>
              <p className="text-sm font-semibold text-zinc-200">{user.username}</p>
              <p className="text-[10px] text-zinc-500">{user.email}</p>
            </div>
            <button
              onClick={logout}
              className="ml-4 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 hover:text-red-400 transition-colors"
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
            <Link href="/login" className="px-3 py-1.5 text-sm font-semibold text-emerald-400 hover:text-emerald-300 transition-colors">
              Entrar
            </Link>
            <span className="text-zinc-700">|</span>
            <Link href="/register" className="px-3 py-1.5 text-sm font-semibold text-zinc-400 hover:text-zinc-300 transition-colors">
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
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setShowNewGame(true)}
                className="flex items-center justify-between px-5 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-colors"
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
                className="flex items-center justify-between px-5 py-3.5 rounded-xl border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800/50 text-zinc-300 font-semibold transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Settings className="w-5 h-5 text-zinc-500" />
                  <span>Configurações</span>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-600" />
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
                <label className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold mb-1.5 block">
                  Nome do Banco
                </label>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="Ex: Banco Horizon"
                  className="w-full px-4 py-2.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-200 placeholder-zinc-600 focus:border-emerald-700 focus:outline-none transition-colors"
                  autoFocus
                />
              </div>

              {/* Mode */}
              <div>
                <label className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold mb-1.5 block">
                  Modo de Jogo
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setMode("career")}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-semibold transition-all ${
                      mode === "career"
                        ? "border-emerald-600 bg-emerald-950/40 text-emerald-300"
                        : "border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-zinc-700"
                    }`}
                  >
                    <Briefcase className="w-4 h-4" />
                    Carreira
                  </button>
                  <button
                    onClick={() => setMode("sandbox")}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-semibold transition-all ${
                      mode === "sandbox"
                        ? "border-sky-600 bg-sky-950/40 text-sky-300"
                        : "border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-zinc-700"
                    }`}
                  >
                    <Gamepad2 className="w-4 h-4" />
                    Sandbox
                  </button>
                </div>
              </div>

              {/* Role (only sandbox) */}
              <AnimatePresence>
                {mode === "sandbox" && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                  >
                    <label className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold mb-1.5 block">
                      Papel
                    </label>
                    <div className="flex flex-col gap-1.5">
                      {roles.map((r) => (
                        <button
                          key={r}
                          onClick={() => setRole(r)}
                          className={`px-3 py-2 rounded-lg border text-sm text-left font-medium transition-all ${
                            role === r
                              ? "border-sky-600 bg-sky-950/40 text-sky-300"
                              : "border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-zinc-700"
                          }`}
                        >
                          {ROLE_LABELS[r]}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Actions */}
              <div className="flex gap-2">
                <button
                  onClick={() => setShowNewGame(false)}
                  className="px-4 py-2.5 rounded-lg border border-zinc-800 text-zinc-400 hover:text-zinc-300 hover:border-zinc-700 text-sm font-semibold transition-colors"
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
        className="absolute bottom-6 text-[10px] text-zinc-700 uppercase tracking-widest"
      >
        BankSim v0.1.0
      </motion.p>
      <MusicControl />
    </div>
  )
}
