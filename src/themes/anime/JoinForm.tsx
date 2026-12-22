import { useId, useState } from 'react'
import { Button, TextInput } from '../../ui'

export function JoinForm({ onJoin, error, busy, primary }: { onJoin: (code: string) => void; error: string; busy: boolean; primary?: boolean }) {
  const [code, setCode] = useState('')
  const id = useId()
  return <form className="an-join" noValidate onSubmit={event => { event.preventDefault(); onJoin(code) }}>
    <span className="an-ticket-field">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.500h18v4a2 2 0 0 0 0 3v4H3v-4a2 2 0 0 0 0-3zM14 7v2m0 2.500v2m0 2.500v2" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinejoin="round" /></svg>
      <TextInput aria-label="Room code" placeholder="Room code" value={code} maxLength={6} autoCapitalize="characters" autoComplete="off" spellCheck={false}
        aria-invalid={error ? true : undefined} aria-describedby={error ? id : undefined} onChange={event => setCode(event.target.value.toUpperCase())} />
    </span>
    <Button type="submit" variant={primary ? 'primary' : 'secondary'} loading={busy} aria-label="Join room">Join</Button>
    {error && <p className="an-join-error" id={id} role="alert">{error}</p>}
  </form>
}
