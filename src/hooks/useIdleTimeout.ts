import { useEffect, useRef } from 'react'

const EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click', 'wheel']

export function useIdleTimeout(onIdle: () => void, timeoutMs: number = 3600000) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const onIdleRef = useRef(onIdle)

  onIdleRef.current = onIdle

  useEffect(() => {
    const reset = () => {
      clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => onIdleRef.current(), timeoutMs)
    }

    reset()

    EVENTS.forEach(event => window.addEventListener(event, reset))

    return () => {
      clearTimeout(timerRef.current)
      EVENTS.forEach(event => window.removeEventListener(event, reset))
    }
  }, [timeoutMs])
}
