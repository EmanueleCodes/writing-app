import { useState } from 'react'

export function Unlock({ onUnlock }: { onUnlock: (token: string) => Promise<boolean> }) {
  const [token, setToken] = useState('')
  const [state, setState] = useState<'idle' | 'checking' | 'wrong' | 'offline'>('idle')

  return (
    <form
      className="unlock"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!token.trim()) return
        setState('checking')
        try {
          setState((await onUnlock(token.trim())) ? 'idle' : 'wrong')
        } catch {
          setState('offline')
        }
      }}
    >
      <p className="unlock-title">Writing</p>
      <input
        type="password"
        autoFocus
        placeholder="Access token"
        value={token}
        onChange={(e) => setToken(e.target.value)}
        autoComplete="current-password"
      />
      <button type="submit" disabled={state === 'checking'}>
        {state === 'checking' ? 'Checking…' : 'Unlock'}
      </button>
      <p className="unlock-msg">
        {state === 'wrong' && 'That token did not work.'}
        {state === 'offline' && 'Could not reach the server.'}
      </p>
    </form>
  )
}
