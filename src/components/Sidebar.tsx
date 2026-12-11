import { useState } from 'react'
import type { Note } from '~/lib/useNotes'
import { formatDate, previewOf, titleOf } from '~/lib/text'

type Props = {
  open: boolean
  notes: Note[]
  activeId?: string
  onSelect: (id: string) => void
  onCreate: () => void
  onDelete: (id: string) => void
  onClose: () => void
}

export function Sidebar({ open, notes, activeId, onSelect, onCreate, onDelete, onClose }: Props) {
  const [query, setQuery] = useState('')
  const [confirming, setConfirming] = useState<string | null>(null)
  const q = query.trim().toLowerCase()
  const shown = q ? notes.filter((n) => n.body.toLowerCase().includes(q)) : notes

  return (
    <>
      <div className={`scrim${open ? ' show' : ''}`} onClick={onClose} />
      <aside className={`sidebar${open ? ' open' : ''}`} aria-hidden={!open}>
        <div className="sidebar-head">
          <input
            className="search"
            type="search"
            placeholder="Search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
          />
          <button className="new" onClick={onCreate} title="New note (⌘K)" aria-label="New note">
            +
          </button>
        </div>
        <ul className="list">
          {shown.map((n) => {
            const title = titleOf(n.body) || 'Untitled'
            return (
              <li
                key={n.id}
                className={n.id === activeId ? 'active' : ''}
                onClick={() => onSelect(n.id)}
                onMouseLeave={() => confirming === n.id && setConfirming(null)}
              >
                <div className="row">
                  <span className="title">{title}</span>
                  <span className="date">{formatDate(n.updated)}</span>
                </div>
                <div className="preview">{previewOf(n.body) || ' '}</div>
                <button
                  className={`del${confirming === n.id ? ' confirm' : ''}`}
                  aria-label="Delete note"
                  onClick={(e) => {
                    e.stopPropagation()
                    if (confirming === n.id) {
                      onDelete(n.id)
                      setConfirming(null)
                    } else setConfirming(n.id)
                  }}
                >
                  {confirming === n.id ? 'Delete?' : '×'}
                </button>
              </li>
            )
          })}
          {!shown.length && <li className="empty">{q ? 'No matches' : 'No notes yet'}</li>}
        </ul>
      </aside>
    </>
  )
}
