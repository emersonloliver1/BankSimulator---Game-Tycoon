"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { useGameStore } from "@/lib/store"
import { useClientPatience } from "@/hooks/useClientPatience"
import { HUD } from "@/components/game/HUD"
import { ClientQueue } from "@/components/game/ClientQueue"
import { BankView } from "@/components/game/BankView"
import { ActionBar } from "@/components/game/ActionBar"
import { SidePanel } from "@/components/game/SidePanel"
import { Notifications } from "@/components/game/Notifications"
import { MusicControl } from "@/components/game/MusicControl"

export default function GamePage() {
  const router = useRouter()
  const { session } = useGameStore()

  useClientPatience()

  useEffect(() => {
    if (!session) {
      router.push("/")
    }
  }, [session, router])

  if (!session) return null

  return (
    <div className="h-screen flex flex-col bg-[#050809] overflow-hidden select-none">
      {/* Ambient vignette */}
      <div className="fixed inset-0 pointer-events-none z-[60]"
        style={{ boxShadow: "inset 0 0 150px 30px rgba(0,0,0,0.4)" }}
      />

      <HUD />

      <div className="flex flex-1 overflow-hidden relative">
        <ClientQueue />
        <BankView />
        <SidePanel />
      </div>

      <ActionBar />
      <Notifications />
      <MusicControl />
    </div>
  )
}
