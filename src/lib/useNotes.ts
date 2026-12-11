import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { load, save } from './storage'
import { titleOf } from './text'

export type Note = {
  id: string
  body: string
  updated: number
  /** Local edits not yet accepted by the server. */
  dirty: boolean
  /** The server has a copy of this note. */
  remote: boolean
}

export type SyncState = 'idle' | 'pending' | 'syncing' | 'offline' | 'error'

const NOTES_KEY = 'wa.notes'
const DELETED_KEY = 'wa.deleted'
const ACTIVE_KEY = 'wa.active'
const TOKEN_KEY = 'wa.token'
const SYNC_DELAY = 1500

class Unauthorized extends Error {}

function newId() {
  return crypto.randomUUID()
}

function isDiscardable(n: Note | undefined) {
  return !!n && !n.remote && n.body.trim() === ''
}

export function useNotes() {
  const [token, setTokenState] = useState<string | null>(() => load<string | null>(TOKEN_KEY, null))
  const [notes, setNotesState] = useState<Record<string, Note>>(() => load(NOTES_KEY, {}))
  const [activeId, setActiveIdState] = useState<string | null>(() => load<string | null>(ACTIVE_KEY, null))
  const [syncState, setSyncState] = useState<SyncState>('idle')

  // Refs mirror state so the async sync loop always sees the latest values.
  const notesRef = useRef(notes)
  const deletedRef = useRef<string[]>(load(DELETED_KEY, []))
  const tokenRef = useRef(token)
  const activeRef = useRef(activeId)
  const syncing = useRef(false)
  const again = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const persistTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const persist = useCallback(() => {
    clearTimeout(persistTimer.current)
    save(NOTES_KEY, notesRef.current)
    save(DELETED_KEY, deletedRef.current)
  }, [])

  const setNotes = useCallback(
    (fn: (prev: Record<string, Note>) => Record<string, Note>) => {
      notesRef.current = fn(notesRef.current)
      setNotesState(notesRef.current)
      clearTimeout(persistTimer.current)
      persistTimer.current = setTimeout(persist, 250)
    },
    [persist],
  )

  const setActiveId = useCallback((id: string | null) => {
    activeRef.current = id
    setActiveIdState(id)
    save(ACTIVE_KEY, id)
  }, [])

  const setToken = useCallback((t: string | null) => {
    tokenRef.current = t
    setTokenState(t)
    if (t) save(TOKEN_KEY, t)
    else localStorage.removeItem(TOKEN_KEY)
  }, [])

  const api = useCallback(async (path: string, init: RequestInit = {}) => {
    const res = await fetch(path, {
      ...init,
      headers: {
        ...(init.body ? { 'content-type': 'application/json' } : {}),
        authorization: `Bearer ${tokenRef.current ?? ''}`,
      },
    })
    if (res.status === 401) throw new Unauthorized()
    return res
  }, [])

  const sync = useCallback(async () => {
    if (!tokenRef.current) return
    if (syncing.current) {
      again.current = true
      return
    }
    clearTimeout(timer.current)
    syncing.current = true
    setSyncState('syncing')
    try {
      // 1. Deletes made while offline.
      for (const id of [...deletedRef.current]) {
        const res = await api(`/api/notes/${id}`, { method: 'DELETE' })
        if (res.ok || res.status === 404) {
          deletedRef.current = deletedRef.current.filter((d) => d !== id)
          persist()
        }
      }

      // 2. Push local edits.
      for (const note of Object.values(notesRef.current)) {
        if (!note.dirty || isDiscardable(note)) continue
        const sent = note.updated
        const res = await api(`/api/notes/${note.id}`, {
          method: 'PUT',
          body: JSON.stringify({ title: titleOf(note.body), body: note.body, updated: note.updated }),
        })
        if (res.ok) {
          setNotes((all) => {
            const cur = all[note.id]
            if (!cur) return all
            // Only mark clean if nothing changed while the request was in flight.
            return { ...all, [note.id]: { ...cur, remote: true, dirty: cur.updated !== sent } }
          })
        } else if (res.status === 409) {
          const { note: server } = (await res.json()) as { note: Note | null }
          if (server)
            setNotes((all) => ({
              ...all,
              [note.id]: { id: note.id, body: server.body, updated: server.updated, dirty: false, remote: true },
            }))
        } else {
          throw new Error(`PUT failed: ${res.status}`)
        }
      }

      // 3. Pull anything newer from the server.
      const listRes = await api('/api/notes')
      if (!listRes.ok) throw new Error(`list failed: ${listRes.status}`)
      const list = (await listRes.json()) as { id: string; updated: number }[]
      const remoteIds = new Set(list.map((n) => n.id))
      for (const r of list) {
        if (deletedRef.current.includes(r.id)) continue
        const local = notesRef.current[r.id]
        if (local && (local.dirty || local.updated >= r.updated)) continue
        const res = await api(`/api/notes/${r.id}`)
        if (!res.ok) continue
        const full = (await res.json()) as { id: string; body: string; updated: number }
        setNotes((all) => {
          const cur = all[r.id]
          if (cur && (cur.dirty || cur.updated >= full.updated)) return all
          return { ...all, [r.id]: { id: r.id, body: full.body, updated: full.updated, dirty: false, remote: true } }
        })
      }
      // Notes deleted on another device.
      const gone = Object.values(notesRef.current).filter((n) => n.remote && !n.dirty && !remoteIds.has(n.id))
      if (gone.length) {
        setNotes((all) => {
          const next = { ...all }
          for (const n of gone) delete next[n.id]
          return next
        })
        if (gone.some((n) => n.id === activeRef.current)) setActiveId(null)
      }
      persist()
      setSyncState(Object.values(notesRef.current).some((n) => n.dirty && !isDiscardable(n)) ? 'pending' : 'idle')
    } catch (err) {
      if (err instanceof Unauthorized) {
        setToken(null)
        setSyncState('error')
      } else {
        setSyncState(navigator.onLine ? 'error' : 'offline')
      }
    } finally {
      syncing.current = false
      if (again.current) {
        again.current = false
        timer.current = setTimeout(sync, 200)
      }
    }
  }, [api, persist, setActiveId, setNotes, setToken])

  const scheduleSync = useCallback(() => {
    setSyncState((s) => (s === 'syncing' ? s : 'pending'))
    clearTimeout(timer.current)
    timer.current = setTimeout(sync, SYNC_DELAY)
  }, [sync])

  // Drop the previous note if it was never written to.
  const leave = useCallback(
    (nextId: string | null) => {
      const prev = activeRef.current
      if (prev && prev !== nextId && isDiscardable(notesRef.current[prev])) {
        setNotes((all) => {
          const next = { ...all }
          delete next[prev]
          return next
        })
      }
    },
    [setNotes],
  )

  const select = useCallback(
    (id: string) => {
      leave(id)
      setActiveId(id)
    },
    [leave, setActiveId],
  )

  const create = useCallback(() => {
    const cur = activeRef.current ? notesRef.current[activeRef.current] : undefined
    if (isDiscardable(cur)) return cur!.id // already on a blank note
    const id = newId()
    leave(id)
    setNotes((all) => ({ ...all, [id]: { id, body: '', updated: Date.now(), dirty: false, remote: false } }))
    setActiveId(id)
    return id
  }, [leave, setActiveId, setNotes])

  const update = useCallback(
    (id: string, body: string) => {
      setNotes((all) => {
        const cur = all[id]
        if (!cur || cur.body === body) return all
        return { ...all, [id]: { ...cur, body, updated: Date.now(), dirty: true } }
      })
      scheduleSync()
    },
    [scheduleSync, setNotes],
  )

  const remove = useCallback(
    (id: string) => {
      const note = notesRef.current[id]
      if (!note) return
      setNotes((all) => {
        const next = { ...all }
        delete next[id]
        return next
      })
      if (note.remote) {
        deletedRef.current = [...deletedRef.current, id]
        persist()
        scheduleSync()
      }
      if (activeRef.current === id) setActiveId(null)
    },
    [persist, scheduleSync, setActiveId, setNotes],
  )

  // Sync on unlock, when the tab comes back, and when the network returns.
  useEffect(() => {
    if (!token) return
    sync()
    const onVisible = () => {
      if (document.visibilityState === 'visible') sync()
      else persist()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', sync)
    window.addEventListener('pagehide', persist)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', sync)
      window.removeEventListener('pagehide', persist)
    }
  }, [token, sync, persist])

  const sorted = useMemo(() => Object.values(notes).sort((a, b) => b.updated - a.updated), [notes])

  // Always have a note open.
  useEffect(() => {
    if (!token) return
    if (activeId && notes[activeId]) return
    if (sorted.length) setActiveId(sorted[0].id)
    else create()
  }, [token, activeId, notes, sorted, setActiveId, create])

  const verify = useCallback(async (candidate: string) => {
    const res = await fetch('/api/notes', { headers: { authorization: `Bearer ${candidate}` } })
    if (res.ok) {
      setToken(candidate)
      return true
    }
    return false
  }, [setToken])

  return {
    token,
    verify,
    notes: sorted,
    active: activeId ? notes[activeId] : undefined,
    syncState,
    select,
    create,
    update,
    remove,
    syncNow: sync,
  }
}
