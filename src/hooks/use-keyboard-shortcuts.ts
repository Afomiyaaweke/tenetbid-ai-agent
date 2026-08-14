'use client'

import { useEffect } from 'react'

interface ShortcutHandlers {
  onNewSession?: () => void
  onFocusInput?: () => void
  onCancelStream?: () => void
  onToggleSidebar?: () => void
  onToggleRightPanel?: () => void
  onShowShortcuts?: () => void
}

/**
 * Global keyboard shortcuts:
 * - Cmd/Ctrl+K: New session
 * - Cmd/Ctrl+/: Focus input
 * - Esc: Cancel streaming
 * - Cmd/Ctrl+B: Toggle sidebar
 * - Cmd/Ctrl+J: Toggle right panel
 */
export function useKeyboardShortcuts(handlers: ShortcutHandlers) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const isMod = e.metaKey || e.ctrlKey

      // Cmd/Ctrl+K — New session
      if (isMod && e.key === 'k') {
        e.preventDefault()
        handlers.onNewSession?.()
        return
      }

      // Cmd/Ctrl+/ — Focus input
      if (isMod && e.key === '/') {
        e.preventDefault()
        handlers.onFocusInput?.()
        return
      }

      // Cmd/Ctrl+B — Toggle sidebar
      if (isMod && e.key === 'b') {
        e.preventDefault()
        handlers.onToggleSidebar?.()
        return
      }

      // Cmd/Ctrl+J — Toggle right panel
      if (isMod && e.key === 'j') {
        e.preventDefault()
        handlers.onToggleRightPanel?.()
        return
      }

      // Esc — Cancel streaming
      if (e.key === 'Escape' && !isMod) {
        // Only trigger if not in an input/textarea
        const target = e.target as HTMLElement
        if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') {
          handlers.onCancelStream?.()
        }
      }

      // ? — Show shortcuts (when not in input)
      if (e.key === '?' && !isMod) {
        const target = e.target as HTMLElement
        if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') {
          e.preventDefault()
          handlers.onShowShortcuts?.()
        }
      }
    }

    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [handlers])
}
