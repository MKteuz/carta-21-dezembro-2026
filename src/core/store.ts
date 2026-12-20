import { create } from 'zustand'

export type Phase = 'loading' | 'intro' | 'opening' | 'reading' | 'replaying'
export type Quality = 'high' | 'medium' | 'low'

interface State {
  phase: Phase
  quality: Quality
  ready: boolean
  loadProgress: number
  introStep: number // 0 none, 1 line1, 2 line2, 3 hint
  audioOn: boolean
  volume: number
  hoverNotebook: boolean
  hintPos: { x: number; y: number; visible: boolean }
  stop: number
  stops: number
  interacted: boolean
  /** bumps when the letter is laid out again (another screen profile) */
  layoutVersion: number
  /** reading paused to look at the room (the X) */
  overview: boolean
  /** the visitor has already looked around the room once (the drag cue is no longer needed) */
  looked: boolean
  dedication: number // 0..1
  finished: boolean
  setPhase: (p: Phase) => void
  setQuality: (q: Quality) => void
  set: (p: Partial<State>) => void
}

export const useStore = create<State>((set) => ({
  phase: 'loading',
  quality: 'high',
  ready: false,
  loadProgress: 0,
  introStep: 0,
  audioOn: true,
  volume: 0.7,
  hoverNotebook: false,
  hintPos: { x: 0, y: 0, visible: false },
  stop: 0,
  stops: 1,
  interacted: false,
  layoutVersion: 0,
  overview: false,
  looked: false,
  dedication: 0,
  finished: false,
  setPhase: (phase) => set({ phase }),
  setQuality: (quality) => set({ quality }),
  set: (p) => set(p),
}))

/** the phone typography: larger hand, fewer words per line (any phone, in either orientation) */
export const wantsMobileProfile = () => typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 600

export const isMobile = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 760)

export function initialQuality(): Quality {
  const mobile = isMobile()
  const mem = (navigator as any).deviceMemory as number | undefined
  const cores = navigator.hardwareConcurrency || 4
  if (mobile) return mem !== undefined && mem <= 3 ? 'low' : 'medium'
  if (cores <= 4 && mem !== undefined && mem <= 4) return 'medium'
  return 'high'
}
