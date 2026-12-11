import { env } from 'cloudflare:workers'

export type NoteRow = { id: string; title: string; body: string; updated: number }

const MAX_BODY = 1_000_000
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/

export function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })
}

async function sha256(s: string) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
}

/** Constant-time bearer token check. Returns a 401 response on failure, null when authorized. */
export async function requireAuth(request: Request): Promise<Response | null> {
  const expected = env.TOKEN
  if (!expected) return json({ error: 'TOKEN secret is not set' }, 500)
  const header = request.headers.get('authorization') ?? ''
  const given = header.startsWith('Bearer ') ? header.slice(7) : ''
  // Hash both sides so lengths match, then compare every byte.
  const [a, b] = await Promise.all([sha256(given), sha256(expected)])
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0 && given.length > 0 ? null : json({ error: 'unauthorized' }, 401)
}

export function validId(id: string) {
  return ID_RE.test(id)
}

export async function listNotes() {
  const { results } = await env.DB.prepare(
    'SELECT id, title, updated FROM notes ORDER BY updated DESC',
  ).all<Omit<NoteRow, 'body'>>()
  return results
}

export async function getNote(id: string) {
  return env.DB.prepare('SELECT id, title, body, updated FROM notes WHERE id = ?1')
    .bind(id)
    .first<NoteRow>()
}

/** Last-write-wins, but never overwrites a row with a newer `updated`. */
export async function putNote(id: string, input: unknown) {
  const { title, body, updated } = (input ?? {}) as Partial<NoteRow>
  if (typeof body !== 'string' || body.length > MAX_BODY) return json({ error: 'bad body' }, 400)
  if (typeof updated !== 'number' || !Number.isFinite(updated)) return json({ error: 'bad updated' }, 400)
  const t = typeof title === 'string' ? title.slice(0, 200) : ''

  const res = await env.DB.prepare(
    `INSERT INTO notes (id, title, body, updated) VALUES (?1, ?2, ?3, ?4)
     ON CONFLICT(id) DO UPDATE SET title = excluded.title, body = excluded.body, updated = excluded.updated
     WHERE excluded.updated >= notes.updated`,
  )
    .bind(id, t, body, Math.floor(updated))
    .run()

  if (res.meta.changes === 0) {
    // The server copy is newer: hand it back so the client can adopt it.
    return json({ conflict: true, note: await getNote(id) }, 409)
  }
  return json({ ok: true, id, updated: Math.floor(updated) })
}

export async function deleteNote(id: string) {
  await env.DB.prepare('DELETE FROM notes WHERE id = ?1').bind(id).run()
  return json({ ok: true })
}
