import { useCallback, useEffect, useRef } from 'react'

const MODAL_STATE_KEY = 'geonomicsModal'

function currentModalKey(): string | null {
  const state = window.history.state as Record<string, unknown> | null
  const value = state?.[MODAL_STATE_KEY]
  return typeof value === 'string' ? value : null
}

/**
 * Give a modal a history entry so the browser Back button closes the
 * modal instead of leaving the site.
 *
 * - Opening pushes a same-URL entry tagged with `key`.
 * - Back (popstate away from the tagged entry) calls `onClose`.
 * - The returned `requestClose` is for X / Esc / backdrop closes: it
 *   goes Back so the tagged entry is consumed rather than left behind
 *   for the next Back press to trip over. If the tagged entry is no
 *   longer on top (e.g. another modal replaced it), it closes directly.
 * - `discardHistoryEntry` untags the entry in place for transitions
 *   that replace the modal with other UI (no Back traversal, so no
 *   race with a modal opened immediately afterwards).
 */
export function useModalHistory(
  isOpen: boolean,
  onClose: () => void,
  key: string,
): { requestClose: () => void; discardHistoryEntry: () => void } {
  const pushedRef = useRef(false)
  const closingRef = useRef(false)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!isOpen) {
      closingRef.current = false
      return
    }
    if (pushedRef.current) return
    closingRef.current = false
    if (currentModalKey() !== key) {
      const state = (window.history.state ?? {}) as Record<string, unknown>
      window.history.pushState({ ...state, [MODAL_STATE_KEY]: key }, '', window.location.href)
    }
    // Either we just pushed the entry, or Forward returned to the entry
    // from a previous open of this modal; both are ours to consume.
    pushedRef.current = true
  }, [isOpen, key])

  useEffect(() => {
    const handlePopState = () => {
      if (pushedRef.current && currentModalKey() !== key) {
        pushedRef.current = false
        closingRef.current = false
        onCloseRef.current()
      }
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [key])

  const requestClose = useCallback(() => {
    // Guard against rapid repeat closes (double-click / Esc mashing):
    // history.back() is async, so without this a second call before
    // popstate arrives would traverse Back again and leave the site.
    if (closingRef.current) return
    closingRef.current = true
    if (pushedRef.current && currentModalKey() === key) {
      // popstate handler above performs the actual close.
      window.history.back()
    } else {
      pushedRef.current = false
      onCloseRef.current()
    }
  }, [key])

  const discardHistoryEntry = useCallback(() => {
    if (pushedRef.current && currentModalKey() === key) {
      const state = { ...((window.history.state ?? {}) as Record<string, unknown>) }
      delete state[MODAL_STATE_KEY]
      window.history.replaceState(state, '', window.location.href)
    }
    pushedRef.current = false
    closingRef.current = false
  }, [key])

  return { requestClose, discardHistoryEntry }
}
