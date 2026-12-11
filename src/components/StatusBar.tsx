import type { SyncState } from '~/lib/useNotes'
import { wordCount } from '~/lib/text'

const LABEL: Record<SyncState, string> = {
  idle: 'Saved',
  pending: 'Saving…',
  syncing: 'Saving…',
  offline: 'Offline, saved locally',
  error: 'Not synced, saved locally',
}

export function StatusBar({ body, faded, sync }: { body: string; faded: boolean; sync: SyncState }) {
  const words = wordCount(body)
  const minutes = Math.max(1, Math.round(words / 230))
  return (
    <footer className={`status chrome${faded ? ' faded' : ''}`}>
      <span className={`sync sync-${sync}`}>{LABEL[sync]}</span>
      <span>
        {words.toLocaleString()} {words === 1 ? 'word' : 'words'}
      </span>
      <span>{words ? `${minutes} min read` : ''}</span>
    </footer>
  )
}
