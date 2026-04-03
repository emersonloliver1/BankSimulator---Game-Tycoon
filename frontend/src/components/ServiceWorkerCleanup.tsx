"use client"

import { useEffect } from "react"

/**
 * Unregisters any stale service workers that may have been registered
 * by previous builds or other tools. A phantom sw.js can intercept
 * fetch requests and corrupt responses, causing CORS-like failures.
 */
export function ServiceWorkerCleanup() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          registration.unregister().then((success) => {
            if (success) {
              console.log("[ServiceWorkerCleanup] Unregistered stale SW:", registration.scope)
            }
          })
        }
      })
    }
  }, [])

  return null
}
