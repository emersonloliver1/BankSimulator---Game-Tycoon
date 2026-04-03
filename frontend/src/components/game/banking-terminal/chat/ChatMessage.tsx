'use client'

import { motion } from 'framer-motion'
import { Smile, Meh, Frown, Bot, User } from 'lucide-react'
import type { ChatMessage as ChatMessageType } from '@/lib/types'

// ═══════════════════════════════════════════════════════════════════
// ChatMessage — Individual chat message bubble
// ═══════════════════════════════════════════════════════════════════

interface ChatMessageProps {
  message: ChatMessageType
}

const moodIcons = {
  positive: Smile,
  neutral: Meh,
  negative: Frown,
} as const

const moodColors = {
  positive: '#10b981',
  neutral: '#f59e0b',
  negative: '#ef4444',
} as const

function formatTime(timestamp: number): string {
  const date = new Date(timestamp)
  return [date.getHours(), date.getMinutes()]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}

export function ChatMessageBubble({ message }: ChatMessageProps) {
  // System messages — centered, no bubble
  if (message.sender === 'system') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex justify-center px-4 py-1.5"
      >
        <span className="text-[10px] font-mono italic text-muted-foreground/60 text-center leading-relaxed">
          {message.text}
        </span>
      </motion.div>
    )
  }

  const isEmployee = message.sender === 'employee'
  const MoodIcon = message.mood ? moodIcons[message.mood] : null
  const moodColor = message.mood ? moodColors[message.mood] : undefined

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`flex gap-2 px-3 ${isEmployee ? 'justify-end' : 'justify-start'}`}
    >
      {/* Client avatar */}
      {!isEmployee && (
        <div className="flex-shrink-0 w-6 h-6 rounded-full bg-muted/60 border border-border/40 flex items-center justify-center mt-1">
          <Bot className="w-3 h-3 text-muted-foreground/70" />
        </div>
      )}

      <div className={`max-w-[80%] ${isEmployee ? 'items-end' : 'items-start'}`}>
        {/* Bubble */}
        <div
          className={`
            px-3 py-2 rounded-lg font-mono text-sm leading-relaxed
            ${isEmployee
              ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-100'
              : 'bg-muted/50 border border-border/40 text-foreground'
            }
          `}
        >
          <p className="text-[12px] leading-[1.6]">{message.text}</p>

          {/* Footer: mood + timestamp */}
          <div className={`flex items-center gap-2 mt-1.5 ${isEmployee ? 'justify-end' : 'justify-start'}`}>
            {/* Mood indicator for client messages */}
            {!isEmployee && MoodIcon && moodColor && (
              <MoodIcon
                className="w-3 h-3"
                style={{ color: moodColor }}
              />
            )}
            <span className="text-[8px] font-mono text-muted-foreground/40 tabular-nums">
              {formatTime(message.timestamp)}
            </span>
          </div>
        </div>
      </div>

      {/* Employee avatar */}
      {isEmployee && (
        <div className="flex-shrink-0 w-6 h-6 rounded-full bg-emerald-500/15 border border-emerald-500/20 flex items-center justify-center mt-1">
          <User className="w-3 h-3 text-emerald-400/70" />
        </div>
      )}
    </motion.div>
  )
}
