import { useEffect } from 'react'

let activeLocks = 0
let previousRootOverflow = ''
let previousBodyOverflow = ''
let previousBodyPaddingRight = ''

export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked) return

    const root = document.documentElement
    const body = document.body
    if (activeLocks === 0) {
      previousRootOverflow = root.style.overflow
      previousBodyOverflow = body.style.overflow
      previousBodyPaddingRight = body.style.paddingRight
      const scrollbarWidth = window.innerWidth - root.clientWidth
      root.style.overflow = 'hidden'
      body.style.overflow = 'hidden'
      if (scrollbarWidth > 0) {
        const currentPadding = Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0
        body.style.paddingRight = `${currentPadding + scrollbarWidth}px`
      }
    }

    activeLocks += 1
    return () => {
      activeLocks -= 1
      if (activeLocks === 0) {
        root.style.overflow = previousRootOverflow
        body.style.overflow = previousBodyOverflow
        body.style.paddingRight = previousBodyPaddingRight
      }
    }
  }, [locked])
}
