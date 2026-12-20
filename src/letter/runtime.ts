import type { PageRenderer } from './pages'

/** Singleton holder for the page renderer (created after fonts/images load). */
export const runtime = {
  pages: null as PageRenderer | null,
}
