import { useId, useState } from 'react'
import { Button, TextInput } from '../../ui'

export function JoinForm({ onJoin, error, busy, primary }: { onJoin: (code: string) => void; error: string; busy: boolean; primary?: boolean }) {
  const [code, setCode] = useState('')
  const id = useId()
  return <form className="join-form h-join-form" noValidate onSubmit={event => { event.preventDefault(); onJoin(code) }}>
    <TextInput aria-label="Room code" placeholder="Room code" value={code} maxLength={6} autoCapitalize="characters" autoComplete="off" spellCheck={false}
      aria-invalid={error ? true : undefined} aria-describedby={error ? id : undefined} onChange={event => setCode(event.target.value.toUpperCase())} />
    <Button type="submit" variant={primary ? 'primary' : 'secondary'} loading={busy}>Join room</Button>
    {error && <p className="join-error h-join-error" id={id} role="alert">{error}</p>}
  </form>
}
