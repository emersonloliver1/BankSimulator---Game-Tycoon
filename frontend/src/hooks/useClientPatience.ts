"use client"

import { useEffect, useRef } from "react"
import { useGameStore } from "@/lib/store"

const TICK_EVERY_SECONDS = 8
const GUICHE_TICK_EVERY_SECONDS = 10
const MOOD_TICK_EVERY_SECONDS = 3
const AUTO_ADVANCE_DELAY_MS = 2000

export function useClientPatience() {
  const { updateClientMood, tick, guicheTick, session, timeSpeed } = useGameStore()
  const sessionId = session?.id
  const sessionStatus = session?.status
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const tickCounterRef = useRef(0)
  const guicheCounterRef = useRef(0)
  const moodCounterRef = useRef(0)
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Main game loop
  useEffect(() => {
    if (!sessionId || sessionStatus !== "active") return

    tickCounterRef.current = 0
    guicheCounterRef.current = 0
    moodCounterRef.current = 0
    intervalRef.current = setInterval(() => {
      tickCounterRef.current += timeSpeed
      guicheCounterRef.current += timeSpeed
      moodCounterRef.current += timeSpeed

      if (moodCounterRef.current >= MOOD_TICK_EVERY_SECONDS) {
        moodCounterRef.current = 0
        updateClientMood()
      }
      if (tickCounterRef.current >= TICK_EVERY_SECONDS) {
        tickCounterRef.current = 0
        tick()
      }
      if (guicheCounterRef.current >= GUICHE_TICK_EVERY_SECONDS) {
        guicheCounterRef.current = 0
        guicheTick()
      }
    }, 1000)

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [sessionId, sessionStatus, updateClientMood, tick, guicheTick, timeSpeed])

  // Auto-advance when budget exhausted and queue empty
  const periodBudgetExhausted = useGameStore((s) => s.periodBudgetExhausted)
  const queue = useGameStore((s) => s.queue)
  const advancePeriod = useGameStore((s) => s.advancePeriod)

  useEffect(() => {
    // Clear any pending auto-advance if conditions no longer met
    if (!periodBudgetExhausted || sessionStatus !== "active") {
      if (autoAdvanceTimerRef.current) {
        clearTimeout(autoAdvanceTimerRef.current)
        autoAdvanceTimerRef.current = null
      }
      return
    }

    const activeClients = queue.filter(
      (c) => c.status === "waiting" || c.status === "being_served"
    )

    if (activeClients.length === 0) {
      // All clients handled and no more coming — schedule auto-advance
      if (!autoAdvanceTimerRef.current) {
        autoAdvanceTimerRef.current = setTimeout(() => {
          autoAdvanceTimerRef.current = null
          // Re-check conditions at execution time via fresh state
          const state = useGameStore.getState()
          const stillEmpty = state.queue.filter(
            (c) => c.status === "waiting" || c.status === "being_served"
          ).length === 0
          if (stillEmpty && state.periodBudgetExhausted && state.session?.status === "active") {
            state.advancePeriod()
          }
        }, AUTO_ADVANCE_DELAY_MS)
      }
    } else {
      // Clients still present — cancel pending advance
      if (autoAdvanceTimerRef.current) {
        clearTimeout(autoAdvanceTimerRef.current)
        autoAdvanceTimerRef.current = null
      }
    }

    return () => {
      if (autoAdvanceTimerRef.current) {
        clearTimeout(autoAdvanceTimerRef.current)
        autoAdvanceTimerRef.current = null
      }
    }
  }, [periodBudgetExhausted, queue, sessionStatus, advancePeriod])
}
