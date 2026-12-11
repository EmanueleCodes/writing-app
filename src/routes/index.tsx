import { createFileRoute } from '@tanstack/react-router'
import { App } from '~/components/App'

// The editor lives entirely in the browser (localStorage, selection APIs), so skip SSR for it.
export const Route = createFileRoute('/')({
  ssr: false,
  component: App,
})
