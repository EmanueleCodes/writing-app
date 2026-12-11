# Writing

![Writing app, focus mode on](docs/screenshot.png)

A minimal, distraction-free writing app in the spirit of iA Writer.
TanStack Start (React + TypeScript + Vite), running on Cloudflare Workers, notes stored in Cloudflare D1.

- **Focus mode** (⌘D cycles it): Sentence, Paragraph or Line. Everything except the sentence, paragraph or line you're on is dimmed.
- **Typewriter mode** keeps the caret in the middle of the screen; the text moves around it like a carriage.
- **Three fonts**: Sans (PP Mori), Mono (IBM Plex Mono), Serif (Georgia). Switch from the toolbar.
  PP Mori is a licensed font, so it's used when installed on the device; elsewhere the system sans-serif stands in.
- Local-first: everything is saved in your browser right away and synced to D1 in the background, so it works offline.

## Shortcuts

| Keys (Cmd on Mac, Ctrl elsewhere) | Action |
| --- | --- |
| ⌘K | New note |
| ⌘D | Focus: off → sentence → paragraph → line |
| ⌘J | Typewriter mode |
| ⌘\ | Show / hide notes |
| ⌘S | Sync now |

Tab inserts a tab. Lines starting with `#` render bold. "Export" downloads the current note as `.md`.

## Run it locally

```bash
npm install
cp .dev.vars.example .dev.vars        # sets TOKEN for local dev; edit it if you like
npm run db:migrate:local              # creates the notes table in the local D1
npm run dev                           # http://localhost:3000
```

Unlock with the `TOKEN` value from `.dev.vars`.

## Deploy to your Cloudflare account

Run these once, from this folder:

```bash
# 1. Log in to Cloudflare (opens a browser)
npx wrangler login

# 2. Create the database. Copy the "database_id" it prints into wrangler.jsonc
#    (replace the 00000000-0000-... placeholder).
npx wrangler d1 create writing-app

# 3. Create the notes table in the remote database
npm run db:migrate:remote

# 4. Set your access token (you'll type it into the unlock screen).
#    Generate a long random one, e.g.:  openssl rand -base64 32
npx wrangler secret put TOKEN

# 5. Build and deploy
npm run deploy
```

Wrangler prints the URL (`https://writing-app.<your-subdomain>.workers.dev`). Open it and paste your token.

After that, shipping changes is just `npm run deploy`.

> If `wrangler secret put` complains the Worker doesn't exist yet, run `npm run deploy` first, then put the secret.

## How it fits together

```
src/
  routes/
    index.tsx          the app (client-only)
    api/notes.ts       GET  /api/notes           list (id, title, updated)
    api/notes.$id.ts   GET/PUT/DELETE /api/notes/:id
  server/api.ts        D1 queries + constant-time bearer token check
  components/          App, Editor, Sidebar, Toolbar, StatusBar, Unlock
  lib/useNotes.ts      state, localStorage cache, sync queue
migrations/            D1 schema
```

- **Editor**: a transparent `<textarea>` sits on top of a mirror `<div>` that renders the same text in spans. Native typing, undo and spellcheck come from the textarea; dimming and bold headings come from the mirror.
- **Sync**: edits go to localStorage immediately and to the server ~1.5s after you stop typing. Unsynced edits and offline deletes are queued and retried when the tab becomes visible again or the network comes back. `PUT` is last-write-wins but never overwrites a newer `updated` on the server (it returns 409 with the newer copy, which the client adopts). Empty notes that were never written to are dropped.
- **Auth**: single user. The `TOKEN` secret is compared in constant time against the `Authorization: Bearer` header.
