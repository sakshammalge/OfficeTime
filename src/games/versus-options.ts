import { useLayoutEffect } from 'react'
import type { SetupSection } from '../themes/kit'

export type Opponent = 'solo' | 'duo' | 'online'

export const opponentSection = (value: Opponent, onChange: (value: Opponent) => void, sharing = 'Two players'): SetupSection => ({
  id: 'opponent', kind: 'opponent', label: 'Who you play', value, onChange: next => onChange(next as Opponent), options: [
    { value: 'solo', label: 'Against the computer', note: 'On your own. Your companion may cheer along.' },
    { value: 'duo', label: 'Pass and play', note: `${sharing} share this screen and take turns.` },
    { value: 'online', label: 'Online with friends', note: 'Each on your own device, with a room code.' },
  ],
})

// A short screen that replaces a tall one must not open half way down, under the bar.
export function useFromTop(on = true) {
  useLayoutEffect(() => { if (on) document.documentElement.scrollTop = 0 }, [on])
}
