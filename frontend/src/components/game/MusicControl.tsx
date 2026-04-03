"use client"

import { useState, useEffect, useCallback } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Volume2, VolumeX, Music } from "lucide-react"
import { musicEngine } from "@/lib/music-engine"

export function MusicControl() {
  const [isPlaying, setIsPlaying] = useState(false)
  const [volume, setVolume] = useState(0.3)
  const [showSlider, setShowSlider] = useState(false)

  const toggle = useCallback(() => {
    if (!musicEngine) return
    musicEngine.toggle()
    setIsPlaying(musicEngine.playing)
  }, [])

  const handleVolume = useCallback((v: number) => {
    if (!musicEngine) return
    setVolume(v)
    musicEngine.setVolume(v)
  }, [])

  // Auto-start music after first user interaction
  useEffect(() => {
    const handleFirstClick = () => {
      if (musicEngine && !musicEngine.playing) {
        musicEngine.start()
        setIsPlaying(true)
      }
      document.removeEventListener("click", handleFirstClick)
    }
    document.addEventListener("click", handleFirstClick)
    return () => document.removeEventListener("click", handleFirstClick)
  }, [])

  return (
    <div className="fixed bottom-4 right-4 z-[90] flex items-center gap-2">
      <AnimatePresence>
        {showSlider && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 120, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-card/90 border border-border backdrop-blur-sm overflow-hidden"
          >
            <VolumeX className="w-3 h-3 text-muted-foreground shrink-0" />
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => handleVolume(parseFloat(e.target.value))}
              className="w-full h-1 bg-game-track rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-emerald-500"
            />
            <Volume2 className="w-3 h-3 text-muted-foreground shrink-0" />
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={toggle}
        onMouseEnter={() => setShowSlider(true)}
        onMouseLeave={() => setTimeout(() => setShowSlider(false), 2000)}
        className={`relative p-3 rounded-full border backdrop-blur-sm transition-all ${
          isPlaying
            ? "bg-emerald-950/60 border-emerald-700/40 text-emerald-400"
            : "bg-card/60 border-border text-muted-foreground hover:text-foreground"
        }`}
      >
        <Music className="w-4 h-4" />
        {isPlaying && (
          <motion.div
            className="absolute inset-0 rounded-full border border-emerald-500/30"
            animate={{ scale: [1, 1.4, 1], opacity: [0.5, 0, 0.5] }}
            transition={{ repeat: Infinity, duration: 2 }}
          />
        )}
      </motion.button>
    </div>
  )
}
