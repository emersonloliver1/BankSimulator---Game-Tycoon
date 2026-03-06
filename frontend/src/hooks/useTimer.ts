"use client"

import { useState, useEffect, useRef } from "react"
import { useGameStore } from "@/lib/store"

export function useTimer() {
  const { session, advancePeriod } = useGameStore()
  const [timeLeft, setTimeLeft] = useState(session?.timer_duration ?? 900)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    if (session?.timer_duration) {
      setTimeLeft(session.timer_duration)
    }
  }, [session?.timer_duration])

  useEffect(() => {
    if (!session || session.status !== "active") return

    intervalRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          advancePeriod()
          return session.timer_duration
        }
        return prev - 1
      })
    }, 1000)

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [session?.id, session?.status, session?.timer_duration, advancePeriod])

  return { timeLeft, isRunning: session?.status === "active" }
}
