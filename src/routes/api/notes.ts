import { createFileRoute } from '@tanstack/react-router'
import { json, listNotes, requireAuth } from '~/server/api'

export const Route = createFileRoute('/api/notes')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const denied = await requireAuth(request)
        if (denied) return denied
        return json(await listNotes())
      },
    },
  },
})
