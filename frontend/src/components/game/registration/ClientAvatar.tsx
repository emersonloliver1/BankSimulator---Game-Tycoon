"use client"

import { motion } from "framer-motion"
import { getInitials, getAvatarGradient, getRiskConfig } from "./helpers"

export function ClientAvatar({
  name,
  riskProfile,
  size = 68,
}: {
  name: string
  riskProfile: string
  size?: number
}) {
  const [c1, c2] = getAvatarGradient(name)
  const risk = getRiskConfig(riskProfile)
  const initials = getInitials(name)

  return (
    <div className="relative" style={{ width: size, height: size }}>
      {/* Risk ring */}
      <motion.div
        className="absolute inset-0 rounded-full"
        style={{
          border: `2px solid ${risk.color}50`,
          boxShadow: `0 0 12px ${risk.color}25`,
        }}
        animate={{ opacity: [0.5, 1, 0.5] }}
        transition={{ repeat: Infinity, duration: 3 }}
      />
      {/* Avatar body */}
      <div
        className="absolute inset-[3px] rounded-full flex items-center justify-center"
        style={{
          background: `linear-gradient(135deg, ${c1}, ${c2})`,
          boxShadow: `0 4px 20px ${c1}50`,
        }}
      >
        <span className="font-mono font-black text-white drop-shadow-sm" style={{ fontSize: size * 0.28 }}>
          {initials}
        </span>
      </div>
      {/* Status dot */}
      <div
        className="absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-[#080c08]"
        style={{ backgroundColor: risk.color, boxShadow: `0 0 8px ${risk.color}80` }}
      />
    </div>
  )
}
