import type { CSSProperties, ReactNode } from 'react'
import { useKit } from '../../themes/kit'
import { CompanionSlot } from '../../shell/CompanionSlot'
import type { GameId } from '../ids'
import './frame.css'

// The one in-game layout: board in the middle as large as the window allows, cards at its sides; stacked on a phone.
export function Stage({ game, left, board, right, status, footer, ratio = 1, className, ...rest }: {
  game: GameId
  left?: ReactNode
  board: ReactNode
  right?: ReactNode
  status?: ReactNode    // the game's single live status line belongs here
  footer?: ReactNode    // controls: under the left card on a wide screen, under the board on a phone
  ratio?: number        // board width divided by height
  className?: string
}) {
  const { Backdrop } = useKit()
  return <div className={className ? `stage ${className}` : 'stage'} style={{ '--ratio': ratio } as CSSProperties} {...rest}>
    <Backdrop game={game} scene="play" />
    <div className="stage-status">{status}</div>
    <div className="stage-left">{left}</div>
    <div className="stage-board">{board}</div>
    <div className="stage-right">{right}</div>
    <div className="stage-footer">{footer}</div>
    <CompanionSlot size="m" />
  </div>
}
