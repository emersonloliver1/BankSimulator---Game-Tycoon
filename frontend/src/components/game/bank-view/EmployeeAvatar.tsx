"use client"

import { motion } from "framer-motion"
import { useMemo } from "react"

interface EmployeeAvatarProps {
  name: string
  role: string
  skill: number
  motivation: number
  size?: "sm" | "md" | "lg"
}

const ROLE_COLORS: Record<string, { skin: string; outfit: string; accent: string }> = {
  teller: { skin: "#f0c9a0", outfit: "#10b981", accent: "#34d399" },
  analyst: { skin: "#e8b88a", outfit: "#06b6d4", accent: "#22d3ee" },
  manager: { skin: "#f0c9a0", outfit: "#f59e0b", accent: "#fbbf24" },
  director: { skin: "#e8b88a", outfit: "#8b5cf6", accent: "#a78bfa" },
  owner: { skin: "#f0c9a0", outfit: "#ef4444", accent: "#f87171" },
}

const HAIR_STYLES = [
  { d: "M8 4C8 2 10 1 14 1C18 1 20 2 20 4L20 7L8 7Z", type: "short" },
  { d: "M7 4C7 1 10 0 14 0C18 0 21 1 21 4L21 8L7 8Z", type: "medium" },
  { d: "M6 5C6 1 9 0 14 0C19 0 22 1 22 5L22 10L6 10Z", type: "tall" },
]

const HAIR_COLORS = ["#2c1810", "#4a3020", "#1a1a2e", "#8b6f47", "#c4a67a", "#3d2b1f"]

function hashName(name: string): number {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = ((hash << 5) - hash + name.charCodeAt(i)) | 0
  }
  return Math.abs(hash)
}

const SIZES = { sm: 32, md: 44, lg: 56 }

export function EmployeeAvatar({ name, role, skill, motivation, size = "md" }: EmployeeAvatarProps) {
  const hash = useMemo(() => hashName(name), [name])
  const colors = ROLE_COLORS[role] || ROLE_COLORS.teller
  const hair = HAIR_STYLES[hash % HAIR_STYLES.length]
  const hairColor = HAIR_COLORS[hash % HAIR_COLORS.length]
  const px = SIZES[size]

  const mouthPath =
    motivation > 60
      ? "M11 17 Q14 20 17 17"
      : motivation > 30
        ? "M11 18 L17 18"
        : "M11 19 Q14 17 17 19"

  const eyeSize = skill > 70 ? 1.8 : skill > 40 ? 1.5 : 1.2

  return (
    <motion.div
      className="relative"
      style={{ width: px, height: px }}
      whileHover={{ scale: 1.1 }}
    >
      {/* Holographic glow */}
      <motion.div
        className="absolute inset-0 rounded-full blur-md -z-10"
        style={{ backgroundColor: `${colors.accent}30` }}
        animate={{ opacity: [0.3, 0.6, 0.3] }}
        transition={{ repeat: Infinity, duration: 2.5, ease: "easeInOut" }}
      />

      <svg viewBox="0 0 28 28" width={px} height={px} className="drop-shadow-lg">
        {/* Body */}
        <ellipse cx="14" cy="26" rx="8" ry="4" fill={colors.outfit} opacity={0.9} />
        <rect x="9" y="20" width="10" height="6" rx="3" fill={colors.outfit} />

        {/* Neck */}
        <rect x="12" y="18" width="4" height="3" rx="1" fill={colors.skin} />

        {/* Head */}
        <ellipse cx="14" cy="12" rx="7" ry="8" fill={colors.skin} />

        {/* Hair */}
        <path d={hair.d} fill={hairColor} />

        {/* Eyes */}
        <circle cx="11" cy="13" r={eyeSize} fill="#1a1a2e" />
        <circle cx="17" cy="13" r={eyeSize} fill="#1a1a2e" />
        <circle cx={11 + 0.4} cy={12.6} r={eyeSize * 0.35} fill="white" />
        <circle cx={17 + 0.4} cy={12.6} r={eyeSize * 0.35} fill="white" />

        {/* Mouth */}
        <path d={mouthPath} stroke="#8b5e3c" strokeWidth="0.7" fill="none" strokeLinecap="round" />

        {/* Role badge */}
        {role === "analyst" && (
          <rect x="18" y="11" width="4" height="2.5" rx="0.5" fill="#06b6d4" opacity={0.7} />
        )}
      </svg>

      {/* Skill sparkle */}
      {skill > 70 && (
        <motion.div
          className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full"
          style={{ backgroundColor: colors.accent }}
          animate={{ scale: [0.8, 1.2, 0.8], opacity: [0.5, 1, 0.5] }}
          transition={{ repeat: Infinity, duration: 1.5 }}
        />
      )}
    </motion.div>
  )
}
