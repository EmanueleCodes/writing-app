import { useEffect, useState } from 'react'
import { load, save } from './storage'

export const FONTS = [
  { id: 'sans', label: 'Sans' },
  { id: 'mono', label: 'Mono' },
  { id: 'serif', label: 'Serif' },
] as const
export type FontId = (typeof FONTS)[number]['id']

export type FocusMode = 'off' | 'sentence' | 'paragraph' | 'line'
export const nextFocus: Record<FocusMode, FocusMode> = {
  off: 'sentence',
  sentence: 'paragraph',
  paragraph: 'line',
  line: 'off',
}

export type Prefs = { sidebar: boolean; focus: FocusMode; typewriter: boolean; font: FontId }

const KEY = 'wa.prefs'

export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(() => {
    const p = load<Prefs>(KEY, {
      sidebar: !window.matchMedia('(max-width: 760px)').matches,
      focus: 'off',
      typewriter: false,
      font: 'mono',
    })
    // Repair values stored by older versions.
    const font = FONTS.some((f) => f.id === p.font) ? p.font : 'mono'
    const raw = p.focus as unknown
    const focus: FocusMode = raw === true ? 'paragraph' : raw === 'sentence' || raw === 'paragraph' || raw === 'line' ? raw : 'off'
    return { ...p, font, focus }
  })
  useEffect(() => save(KEY, prefs), [prefs])
  const update = (patch: Partial<Prefs> | ((p: Prefs) => Partial<Prefs>)) =>
    setPrefs((p) => ({ ...p, ...(typeof patch === 'function' ? patch(p) : patch) }))
  return [prefs, update] as const
}
