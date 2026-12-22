import { useEffect, useRef } from 'react'
import { useKit } from '../../themes/kit'
import type { SetupProps } from '../../themes/kit'
import './frame.css'

export function SetupScreen(props: SetupProps) {
  const { Backdrop, Setup } = useKit()
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const title = root.current?.querySelector<HTMLElement>('h2')
    if (!title) return
    title.tabIndex = -1
    title.focus({ preventScroll: true })
  }, [])
  return <div className="screen setup-screen" ref={root}><Backdrop game={props.game} scene="setup" /><Setup {...props} /></div>
}
