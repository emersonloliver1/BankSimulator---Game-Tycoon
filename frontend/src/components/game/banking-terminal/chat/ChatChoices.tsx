'use client'

import { motion, AnimatePresence } from 'framer-motion'
import type { ChatDialogueOption } from '@/lib/types'

// ═══════════════════════════════════════════════════════════════════
// ChatChoices — Employee dialogue options
// ═══════════════════════════════════════════════════════════════════

interface ChatChoicesProps {
  options: ChatDialogueOption[]
  onSelect: (option: ChatDialogueOption) => void
  disabled: boolean
}

const qualityBorderColors: Record<ChatDialogueOption['quality'], string> = {
  good: 'border-l-emerald-500',
  neutral: 'border-l-amber-500',
  bad: 'border-l-red-500',
}

export function ChatChoices({ options, onSelect, disabled }: ChatChoicesProps) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={options.map((o) => o.id).join('-')}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="flex flex-col gap-1.5 px-3 py-2"
      >
        {options.map((option, index) => (
          <motion.button
            key={option.id}
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25, delay: index * 0.1 }}
            onClick={() => {
              if (!disabled) onSelect(option)
            }}
            disabled={disabled}
            className={`
              w-full text-left px-3 py-2.5 rounded-lg
              border border-border/30 border-l-2
              ${qualityBorderColors[option.quality]}
              bg-black/20 hover:bg-emerald-500/5
              font-mono text-[11px] leading-relaxed text-foreground/80
              transition-all duration-150
              disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-black/20
              hover:border-border/50
              cursor-pointer
            `}
          >
            <span className="block">{option.text}</span>
          </motion.button>
        ))}
      </motion.div>
    </AnimatePresence>
  )
}
