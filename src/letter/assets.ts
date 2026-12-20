import { PLUSH_IMAGE } from '../data/letter'

/** Cutouts extracted from the reference collages (public/assets/cut). */
/** pieces cut from the reference images (used on the pages, the prints and the props) */
export const CUT_NAMES = ['alice', 'button', 'club', 'doll', 'doll_photo', 'heart', 'house', 'key', 'queen', 'teapot', 'watch'] as const
export type CutName = (typeof CUT_NAMES)[number]

export const cutUrl = (n: CutName) => `./assets/cut/${n}.webp`

export const images: Record<string, HTMLImageElement> = {}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res) => {
    const im = new Image()
    im.decoding = 'async'
    im.onload = () => res(im)
    im.onerror = () => res(im)
    im.src = src
  })
}

/** Loads the 2D images used on the pages, reporting progress. */
export async function loadPageImages(onProgress: (p: number) => void) {
  const list: [string, string][] = []
  for (const n of ['alice', 'teapot', 'doll', 'watch', 'button', 'key', 'heart'] as const) list.push([n, cutUrl(n)])
  if (PLUSH_IMAGE) list.push(['plush_custom', PLUSH_IMAGE])
  let done = 0
  await Promise.all(
    list.map(async ([key, url]) => {
      images[key] = await loadImage(url)
      done++
      onProgress(done / list.length)
    }),
  )
}

/** aspect ratios (w/h) of each piece as it is placed in the notebook */
export function doodleAspects(): Record<string, number> {
  const a = (k: string) => {
    const im = images[k]
    return im && im.naturalHeight ? im.naturalWidth / im.naturalHeight : 1
  }
  return {
    button: 1,
    key: 1 / a('key'), // drawn lying on its side
    card: 0.72,
    tea: 2.35,
    plush: images.plush_custom?.naturalWidth ? a('plush_custom') : 1.1,
    watch: a('watch'),
  }
}
