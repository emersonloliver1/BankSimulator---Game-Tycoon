"use client"

import { useEffect } from "react"
import { useGameStore } from "@/lib/store"

export function useTimer() {
  const { session, timeSpeed, setTimeSpeed, queue } = useGameStore()
  const sessionStatus = session?.status

  // Auto-reset speed to 1x when waiting clients appear
  const waitingCount = queue.filter((c) => c.status === "waiting").length
  useEffect(() => {
    if (waitingCount > 0 && timeSpeed > 1) {
      setTimeSpeed(1)
    }
  }, [waitingCount, timeSpeed, setTimeSpeed])

  return { timeLeft: 0, isRunning: sessionStatus === "active", timeSpeed }
}
