import { useEffect } from 'react'

// Shared counter so nested/stacked modals keep the lock until the last
// one closes, and the original body styles are restored exactly once.
let lockCount = 0
let savedBodyOverflow = ''
let savedBodyOverscroll = ''
let savedBodyPaddingRight = ''
let savedRootOverscroll = ''

/**
 * Lock background page scrolling while a modal is open.
 * Also sets overscroll-behavior: contain so scrolling inside the modal
 * does not chain to the page behind it.
 */
export function useLockBodyScroll(active = true): void {
  useEffect(() => {
    if (!active) return

    if (lockCount === 0) {
      const { body, documentElement } = document
      savedBodyOverflow = body.style.overflow
      savedBodyOverscroll = body.style.overscrollBehavior
      savedBodyPaddingRight = body.style.paddingRight
      savedRootOverscroll = documentElement.style.overscrollBehavior

      // Compensate for the disappearing scrollbar so the page behind
      // the modal does not shift sideways when the lock engages.
      const scrollbarWidth = window.innerWidth - documentElement.clientWidth
      if (scrollbarWidth > 0) {
        const currentPadding = Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0
        body.style.paddingRight = `${currentPadding + scrollbarWidth}px`
      }
      body.style.overflow = 'hidden'
      body.style.overscrollBehavior = 'contain'
      documentElement.style.overscrollBehavior = 'contain'
    }
    lockCount += 1

    return () => {
      lockCount -= 1
      if (lockCount === 0) {
        document.body.style.overflow = savedBodyOverflow
        document.body.style.overscrollBehavior = savedBodyOverscroll
        document.body.style.paddingRight = savedBodyPaddingRight
        document.documentElement.style.overscrollBehavior = savedRootOverscroll
      }
    }
  }, [active])
}
