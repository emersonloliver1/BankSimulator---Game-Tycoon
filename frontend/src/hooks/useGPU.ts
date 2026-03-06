"use client"

import { useEffect, useRef } from "react"

/**
 * Hook that requests the dedicated GPU (high-performance) for WebGL contexts.
 * Also logs which GPU renderer is being used.
 *
 * For CSS animations: GPU compositing is handled via globals.css
 * (will-change, transform: translateZ(0), backface-visibility: hidden)
 *
 * For WebGL/Canvas: pass powerPreference: "high-performance" to getContext()
 */
export function useGPU() {
  const gpuInfo = useRef<{ renderer: string; vendor: string } | null>(null)

  useEffect(() => {
    // Probe GPU by creating a temporary WebGL context
    const canvas = document.createElement("canvas")
    const gl = canvas.getContext("webgl2", { powerPreference: "high-performance" })
      || canvas.getContext("webgl", { powerPreference: "high-performance" })

    if (gl) {
      const dbg = gl.getExtension("WEBGL_debug_renderer_info")
      if (dbg) {
        gpuInfo.current = {
          renderer: gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL),
          vendor: gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL),
        }
        console.log(
          `[BankSim GPU] ${gpuInfo.current.renderer} (${gpuInfo.current.vendor})`
        )
      }
      // Lose context to free resources
      const loseCtx = gl.getExtension("WEBGL_lose_context")
      loseCtx?.loseContext()
    }

    canvas.remove()
  }, [])

  return gpuInfo
}

/**
 * Utility to get a GPU-accelerated WebGL context from a canvas.
 * Always requests high-performance (dedicated GPU).
 */
export function getHighPerfContext(canvas: HTMLCanvasElement) {
  return (
    canvas.getContext("webgl2", {
      powerPreference: "high-performance",
      antialias: true,
      alpha: true,
    }) ||
    canvas.getContext("webgl", {
      powerPreference: "high-performance",
      antialias: true,
      alpha: true,
    })
  )
}
