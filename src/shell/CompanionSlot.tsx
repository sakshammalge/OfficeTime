import { useCallback, useState } from 'react'
import type { ReactNode } from 'react'
import { RegisterSlot, CurrentSlot, useRegisterSlot } from './slot'

export function CompanionSlotProvider({ children }: { children: ReactNode }) {
  const [slots, setSlots] = useState<HTMLElement[]>([])
  const register = useCallback((node: HTMLElement) => {
    setSlots(current => [...current, node])
    return () => setSlots(current => current.filter(item => item !== node))
  }, [])
  return <RegisterSlot value={register}><CurrentSlot value={slots[slots.length - 1] ?? null}>{children}</CurrentSlot></RegisterSlot>
}

// Put one where the companion should stand. The app decides whether anything appears there.
export function CompanionSlot({ size = 'm', className }: { size?: 's' | 'm' | 'l'; className?: string }) {
  const register = useRegisterSlot()
  const ref = useCallback((node: HTMLDivElement | null) => node ? register?.(node) : undefined, [register])
  return <div ref={ref} className={`companion-slot companion-slot-${size}${className ? ` ${className}` : ''}`} />
}
