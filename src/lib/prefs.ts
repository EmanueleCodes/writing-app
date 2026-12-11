import { useEffect, useState } from 'react'
import { load, save } from './storage'

export const FONTS = [
  { id: 'sans', label: 'Sans' },
  { id: 'mono', label: 'Mono' },
  { id: 'serif', label: 'Serif' },
] as const
export type FontId = (typeof FONTS)[number]['id']

export type Prefs = { sidebar: boolean; focus: boolean; typewriter: boolean; font: FontId }

const KEY = 'wa.prefs'

export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(() => {
    const p = load<Prefs>(KEY, {
      sidebar: !window.matchMedia('(max-width: 760px)').matches,
      focus: false,
      typewriter: false,
      font: 'mono',
    })
    // Fall back if a stored font no longer exists.
    return FONTS.some((f) => f.id === p.font) ? p : { ...p, font: 'mono' }
  })
  useEffect(() => save(KEY, prefs), [prefs])
  const update = (patch: Partial<Prefs> | ((p: Prefs) => Partial<Prefs>)) =>
    setPrefs((p) => ({ ...p, ...(typeof patch === 'function' ? patch(p) : patch) }))
  return [prefs, update] as const
}
