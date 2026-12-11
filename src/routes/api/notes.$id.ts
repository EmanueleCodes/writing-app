import { createFileRoute } from '@tanstack/react-router'
import { deleteNote, getNote, json, putNote, requireAuth, validId } from '~/server/api'

async function guard(request: Request, id: string) {
  const denied = await requireAuth(request)
  if (denied) return denied
  if (!validId(id)) return json({ error: 'bad id' }, 400)
  return null
}

export const Route = createFileRoute('/api/notes/$id')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const stop = await guard(request, params.id)
        if (stop) return stop
        const note = await getNote(params.id)
        return note ? json(note) : json({ error: 'not found' }, 404)
      },
      PUT: async ({ request, params }) => {
        const stop = await guard(request, params.id)
        if (stop) return stop
        const body = await request.json().catch(() => null)
        return putNote(params.id, body)
      },
      DELETE: async ({ request, params }) => {
        const stop = await guard(request, params.id)
        if (stop) return stop
        return deleteNote(params.id)
      },
    },
  },
})
