import { useEffect, useRef } from 'react'
import { useKit } from '../../themes/kit'
import type { ResultProps } from '../../themes/kit'
import './frame.css'

export function ResultScreen({ status, ...props }: Omit<ResultProps, 'titleRef'> & {
  status?: string // the game's single live status line, read out but not shown
}) {
  const { Backdrop, Result } = useKit()
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [])
  return <div className="screen result-screen">
    <Backdrop game={props.game} scene="result" />
    {status && <p className="sr-only" role="status">{status}</p>}
    <Result {...props} titleRef={title} />
  </div>
}
