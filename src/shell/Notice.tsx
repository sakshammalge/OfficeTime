import { IconButton } from '../ui'

export function Notice({ text, onDismiss }: { text: string; onDismiss: () => void }) {
  return <div className="toast" role="status" aria-label="Site notice"><p>{text}</p><IconButton icon="close" label="Dismiss message" onClick={onDismiss} /></div>
}
