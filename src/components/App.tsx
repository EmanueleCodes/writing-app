import { useCallback, useEffect, useRef, useState } from 'react'
import { nextFocus, usePrefs } from '~/lib/prefs'
import { titleOf } from '~/lib/text'
import { useNotes } from '~/lib/useNotes'
import { Editor } from './Editor'
import { Sidebar } from './Sidebar'
import { StatusBar } from './StatusBar'
import { Toolbar } from './Toolbar'
import { Unlock } from './Unlock'

const isMobile = () => window.matchMedia('(max-width: 760px)').matches

export function App() {
  const store = useNotes()
  const [prefs, setPrefs] = usePrefs()
  const [typing, setTyping] = useState(false)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const { active } = store

  const toggle = useCallback(
    (key: 'sidebar' | 'focus' | 'typewriter') =>
      setPrefs((p) => (key === 'focus' ? { focus: nextFocus[p.focus] } : { [key]: !p[key] })),
    [setPrefs],
  )

  const exportNote = useCallback(() => {
    if (!active) return
    const name = (titleOf(active.body) || 'untitled').replace(/[\\/:*?"<>|]+/g, '').slice(0, 80)
    const url = URL.createObjectURL(new Blob([active.body], { type: 'text/markdown;charset=utf-8' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `${name}.md` })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, [active])

  // Installable PWA + offline shell (production only, so dev HMR isn't cached).
  useEffect(() => {
    if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
  }, [])

  // Keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return
      const k = e.key.toLowerCase()
      const actions: Record<string, () => void> = {
        k: () => {
          store.create()
          if (isMobile()) setPrefs({ sidebar: false })
        },
        d: () => toggle('focus'),
        j: () => toggle('typewriter'),
        '\\': () => toggle('sidebar'),
        s: () => store.syncNow(),
      }
      if (actions[k]) {
        e.preventDefault()
        actions[k]()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [store, toggle, setPrefs])

  // Chrome fades while typing and comes back on mouse move.
  useEffect(() => {
    if (!typing) return
    const wake = () => setTyping(false)
    window.addEventListener('mousemove', wake, { once: true })
    return () => window.removeEventListener('mousemove', wake)
  }, [typing])

  if (!store.token) return <Unlock onUnlock={store.verify} />

  return (
    <div className={`app font-${prefs.font}${prefs.sidebar ? ' with-sidebar' : ''}${prefs.focus !== 'off' ? ' focus' : ''}`}>
      <Sidebar
        open={prefs.sidebar}
        notes={store.notes}
        activeId={active?.id}
        onSelect={(id) => {
          store.select(id)
          if (isMobile()) setPrefs({ sidebar: false })
        }}
        onCreate={() => {
          store.create()
          if (isMobile()) setPrefs({ sidebar: false })
        }}
        onDelete={store.remove}
        onClose={() => setPrefs({ sidebar: false })}
      />
      <main className="main">
        <Toolbar
          faded={typing}
          sidebar={prefs.sidebar}
          focus={prefs.focus}
          typewriter={prefs.typewriter}
          font={prefs.font}
          onToggleSidebar={() => toggle('sidebar')}
          onToggleFocus={() => toggle('focus')}
          onToggleTypewriter={() => toggle('typewriter')}
          onFont={(font) => setPrefs({ font })}
          onExport={exportNote}
        />
        <div ref={scrollerRef} className={`scroller${prefs.typewriter ? ' typewriter' : ''}`}>
          <div className="page">
            {active && (
              <Editor
                noteId={active.id}
                value={active.body}
                onChange={(body) => store.update(active.id, body)}
                focusMode={prefs.focus}
                typewriter={prefs.typewriter}
                scrollerRef={scrollerRef}
                onTyping={() => !typing && setTyping(true)}
              />
            )}
          </div>
        </div>
        <StatusBar body={active?.body ?? ''} faded={typing} sync={store.syncState} />
      </main>
    </div>
  )
}
