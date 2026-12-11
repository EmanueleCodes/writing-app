export function titleOf(body: string) {
  for (const line of body.split('\n')) {
    const t = line.replace(/^#+\s*/, '').trim()
    if (t) return t.slice(0, 120)
  }
  return ''
}

export function previewOf(body: string) {
  const lines = body.split('\n').map((l) => l.trim()).filter(Boolean)
  return (lines[1] ?? '').replace(/^#+\s*/, '').slice(0, 140)
}

export function wordCount(body: string) {
  const m = body.match(/[^\s#*_>`-]+/g)
  return m ? m.length : 0
}

export function formatDate(ts: number) {
  const d = new Date(ts)
  const now = new Date()
  if (d.toDateString() === now.toDateString())
    return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  const sameYear = d.getFullYear() === now.getFullYear()
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: sameYear ? undefined : 'numeric' })
}
