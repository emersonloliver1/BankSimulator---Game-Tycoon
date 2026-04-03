"use client"

import { useTheme } from "next-themes"
import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { Sun, Moon } from "lucide-react"

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  if (!mounted) return <div className={`w-9 h-9 ${className}`} />

  const isDark = theme === "dark"

  return (
    <motion.button
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.9 }}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className={`relative p-2 rounded-lg transition-colors hover:bg-game-surface-hover ${className}`}
      title={isDark ? "Tema claro" : "Tema escuro"}
    >
      <motion.div
        initial={false}
        animate={{ rotate: isDark ? 0 : 180, scale: [0.8, 1] }}
        transition={{ duration: 0.3, ease: "easeOut" }}
      >
        {isDark ? (
          <Moon className="w-4 h-4 text-muted-foreground hover:text-foreground transition-colors" />
        ) : (
          <Sun className="w-4 h-4 text-amber-500 hover:text-amber-400 transition-colors" />
        )}
      </motion.div>
    </motion.button>
  )
}
