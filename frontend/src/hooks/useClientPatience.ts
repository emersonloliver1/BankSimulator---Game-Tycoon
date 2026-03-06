"use client"

import { useEffect, useRef } from "react"
import { useGameStore } from "@/lib/store"

export function useClientPatience() {
  const { updateClientPatience, session } = useGameStore()
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    if (!session || session.status !== "active") return

    intervalRef.current = setInterval(() => {
      updateClientPatience()
    }, 1000)

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [session?.id, session?.status, updateClientPatience])
}
