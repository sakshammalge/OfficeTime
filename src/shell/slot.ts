import { createContext, useContext } from 'react'

export const RegisterSlot = createContext<((node: HTMLElement) => () => void) | null>(null)
export const CurrentSlot = createContext<HTMLElement | null>(null)
export const useRegisterSlot = () => useContext(RegisterSlot)
export const useCompanionSlot = () => useContext(CurrentSlot)
