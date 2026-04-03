"use client"

import { RefObject, useEffect } from "react"

type AutoFocusMode = "primary" | "first" | false

interface UseKeyboardScopeOptions {
  rootRef: RefObject<HTMLElement | null>
  enabled?: boolean
  onEscape?: () => void
  enterActivatesPrimary?: boolean
  autoFocus?: AutoFocusMode
}

const FOCUSABLE_SELECTOR = [
  "button:not([disabled])",
  "a[href]",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",")

function isElementVisible(el: HTMLElement): boolean {
  return el.getClientRects().length > 0
}

function isEditableTarget(target: HTMLElement | null): boolean {
  if (!target) return false
  if (target.isContentEditable) return true

  const tag = target.tagName
  if (tag === "TEXTAREA" || tag === "SELECT") return true
  if (tag !== "INPUT") return false

  const input = target as HTMLInputElement
  return input.type !== "range"
}

function isRangeInput(target: HTMLElement | null): boolean {
  return target instanceof HTMLInputElement && target.type === "range"
}

function shouldPreserveArrowBehavior(target: HTMLElement | null): boolean {
  if (!target) return false
  if (target.isContentEditable) return true
  if (target.tagName === "TEXTAREA" || target.tagName === "SELECT") return true
  return isRangeInput(target)
}

function isIgnored(el: HTMLElement): boolean {
  return Boolean(el.closest("[data-kbd-ignore='true'], [data-kbd-ignore-scope='true']"))
}

function getFocusableElements(root: HTMLElement): HTMLElement[] {
  const nodes = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
  return nodes.filter((el) => isElementVisible(el) && !isIgnored(el))
}

function getTopVisibleScope(): HTMLElement | null {
  const scopes = Array.from(document.querySelectorAll<HTMLElement>("[data-kbd-scope='true']"))
    .filter((el) => isElementVisible(el))
  return scopes.length > 0 ? scopes[scopes.length - 1] : null
}

function getOwningScope(el: HTMLElement | null): HTMLElement | null {
  return el?.closest("[data-kbd-scope='true']") ?? null
}

export function useKeyboardScope({
  rootRef,
  enabled = true,
  onEscape,
  enterActivatesPrimary = false,
  autoFocus = "primary",
}: UseKeyboardScopeOptions) {
  useEffect(() => {
    const root = rootRef.current
    if (!enabled || !root) return

    root.setAttribute("data-kbd-scope", "true")
    let raf: number | null = null

    if (autoFocus) {
      raf = requestAnimationFrame(() => {
        const primary = root.querySelector<HTMLElement>("[data-kbd-role='primary']:not([disabled])")
        const first = getFocusableElements(root)[0]
        const target = autoFocus === "primary" ? (primary ?? first) : first
        target?.focus()
      })
    }

    return () => {
      if (raf !== null) cancelAnimationFrame(raf)
      root.removeAttribute("data-kbd-scope")
    }
  }, [autoFocus, enabled, rootRef])

  useEffect(() => {
    const root = rootRef.current
    if (!enabled || !root) return

    const onKeyDown = (event: KeyboardEvent) => {
      const scopeRoot = rootRef.current
      if (!scopeRoot) return

      if (getTopVisibleScope() !== scopeRoot) return

      const target = event.target instanceof HTMLElement ? event.target : null
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null
      const withinScope = !!target && scopeRoot.contains(target)
      const activeWithinScope = !!active && scopeRoot.contains(active)
      const targetScope = getOwningScope(target)
      const activeScope = getOwningScope(active)
      const canFallbackToScope = !targetScope && !activeScope

      if (targetScope && targetScope !== scopeRoot) return
      if (activeScope && activeScope !== scopeRoot) return
      if (!withinScope && !activeWithinScope && !canFallbackToScope) return

      if (event.key === "Escape" && onEscape) {
        event.preventDefault()
        onEscape()
        return
      }

      if (event.key === "Enter" && enterActivatesPrimary) {
        if (isEditableTarget(target)) return

        const activeEl = document.activeElement as HTMLElement | null
        const activeIsNativeAction =
          !!activeEl &&
          scopeRoot.contains(activeEl) &&
          (activeEl.tagName === "BUTTON" ||
            activeEl.tagName === "A" ||
            activeEl.tagName === "SELECT" ||
            (activeEl.tagName === "INPUT" && (activeEl as HTMLInputElement).type !== "range") ||
            activeEl.getAttribute("role") === "button")

        if (!activeIsNativeAction) {
          const primary = scopeRoot.querySelector<HTMLElement>("[data-kbd-role='primary']:not([disabled])")
          if (primary) {
            event.preventDefault()
            primary.click()
          }
        }
        return
      }

      if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) return
      if (shouldPreserveArrowBehavior(target)) return

      const focusable = getFocusableElements(scopeRoot)
      if (focusable.length === 0) return

      const activeEl = document.activeElement as HTMLElement | null
      const currentIndex = activeEl ? focusable.indexOf(activeEl) : -1
      const increment = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1

      const nextIndex =
        currentIndex < 0
          ? increment > 0
            ? 0
            : focusable.length - 1
          : (currentIndex + increment + focusable.length) % focusable.length

      event.preventDefault()
      focusable[nextIndex]?.focus()
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [enabled, enterActivatesPrimary, onEscape, rootRef])
}
