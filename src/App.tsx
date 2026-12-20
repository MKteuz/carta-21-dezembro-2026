import { useEffect, useState } from 'react'
import { useStore, initialQuality, isMobile, wantsMobileProfile } from './core/store'
import { story, setLayout, buildTrack, evaluate } from './core/story'
import { initInput, startIntro, openNotebook, tickStory, goTo, next, prev } from './core/director'
import { computeLayout, setProfile, PROFILE, FONT_FAMILY } from './letter/layout'
import { loadPageImages, doodleAspects } from './letter/assets'
import { PageRenderer } from './letter/pages'
import { runtime } from './letter/runtime'
import { configureNotebook } from './scene/dims'
import { Experience } from './scene/Experience'
import { Overlay } from './ui/Overlay'
import { Fallback } from './ui/Fallback'
import gsap from 'gsap'
import { orbit } from './core/orbit'

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

/** lay the letter out for this screen and (re)build everything that depends on it */
function prepareLetter() {
  setProfile(wantsMobileProfile() ? 'mobile' : 'desktop')
  const layout = computeLayout(doodleAspects())
  setLayout(layout)
  configureNotebook(story.leaves)
  const q = useStore.getState().quality
  const phoneish = isMobile()
  // a phone shows one page filling the screen: the page texture needs more pixels than its share of a spread
  // printed type needs more texels than handwriting did to stay crisp at the reading distance
  const res = q === 'low' ? 1024 : phoneish ? 1280 : q === 'high' ? 1792 : 1536
  runtime.pages?.dispose()
  // three leaves around the spread (6 faces) plus the 4 faces prepared ahead must all fit
  runtime.pages = new PageRenderer(layout, res, 10)
  return layout
}

export default function App() {
  const [webgl] = useState(hasWebGL)
  const [prepared, setPrepared] = useState(false)
  const ready = useStore((s) => s.ready)
  const phase = useStore((s) => s.phase)

  // 1) fonts, images, the letter's layout and the page renderer
  useEffect(() => {
    if (!webgl) return
    const s = useStore.getState()
    s.setQuality(initialQuality())
    ;(async () => {
      await Promise.all([
        document.fonts.load(`400 40px ${FONT_FAMILY}`, 'Bom dia... ÀÁãçéíóú PB'),
        document.fonts.load(`italic 500 40px ${FONT_FAMILY}`, 'Para finalizar...'),
        document.fonts.load(`italic 400 40px ${FONT_FAMILY}`, 'Ass: MK'),
        document.fonts.load('italic 400 32px "Cormorant Garamond"', 'Feliz'),
        document.fonts.load('500 32px "Cormorant Garamond"', '21'),
      ]).catch(() => {})
      await loadPageImages((p) => useStore.getState().set({ loadProgress: p * 0.6 }))
      const layout = prepareLetter()
      buildTrack(isMobile(), true)
      initInput()
      useStore.getState().set({ loadProgress: 0.75, stops: story.track.length })
      setPrepared(true)
      // handle for automated visual checks
      ;(window as any).__book = { get layout() { return story.layout }, story, store: useStore, runtime, goTo, next, prev, open: openNotebook, gsap, orbit, first: layout }
    })()
  }, [webgl])

  // 2) story evaluation runs on the GSAP ticker, ahead of the render loop
  useEffect(() => {
    if (!prepared) return
    gsap.ticker.add(tickStory)
    const onOpen = () => openNotebook()
    window.addEventListener('book:open', onOpen)
    return () => {
      gsap.ticker.remove(tickStory)
      window.removeEventListener('book:open', onOpen)
    }
  }, [prepared])

  // 3) turning the phone or resizing the window across the phone/large-screen line lays the letter out again
  useEffect(() => {
    if (!prepared) return
    let t = 0
    const onResize = () => {
      clearTimeout(t)
      t = window.setTimeout(() => {
        const want = wantsMobileProfile() ? 'mobile' : 'desktop'
        const phase = useStore.getState().phase
        if (want === PROFILE || phase === 'opening' || phase === 'loading' || phase === 'replaying') return
        // keep the reader at the same point of the letter
        const len = Math.max(1, story.track.length)
        const atEnd = story.pos >= len - 1e-3
        const frac = story.pos / len
        prepareLetter()
        buildTrack(isMobile(), true)
        const n = story.track.length
        story.pos = story.target = atEnd ? n : Math.min(n - 1, Math.round(frac * n))
        evaluate(story.pos)
        const s = useStore.getState()
        s.set({ layoutVersion: s.layoutVersion + 1, stops: n })
      }, 250)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [prepared])

  // 4) once the scene has compiled, begin
  useEffect(() => {
    if (ready && phase === 'loading') {
      useStore.getState().set({ loadProgress: 1 })
      const t = window.setTimeout(() => startIntro(), 600)
      return () => clearTimeout(t)
    }
  }, [ready, phase])

  if (!webgl) return <Fallback />

  return (
    <>
      {prepared && <Experience />}
      <Overlay />
    </>
  )
}
