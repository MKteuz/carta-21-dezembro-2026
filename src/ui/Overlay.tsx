import { useEffect, useRef, useState } from 'react'
import { useStore } from '../core/store'
import { story } from '../core/story'
import { openNotebook, replay, next, prev, goTo, closeReading, resumeReading } from '../core/director'
import { INTRO_LINES, INTRO_HINT, DEDICATION, LETTER } from '../data/letter'
import { audio } from '../audio/audio'

/** the only identification of the piece */
const DATE = '21 dezembro 2026'

function Loader() {
  const progress = useStore((s) => s.loadProgress)
  const ready = useStore((s) => s.ready)
  const phase = useStore((s) => s.phase)
  const gone = ready && phase !== 'loading'
  return (
    <div className={`loader ${gone ? 'is-gone' : ''}`} aria-hidden={gone}>
      <div className="loader__bar">
        <i style={{ transform: `scaleX(${Math.max(0.04, progress)})` }} />
      </div>
    </div>
  )
}

/** the single, discreet sign of continuity */
function Arrow({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 24" width={size * 0.67} height={size} aria-hidden>
      <path d="M8 3v17M3 15l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** a wordless cue that the room can be turned: a short arc with arrows at both ends */
function LookCue() {
  const phase = useStore((s) => s.phase)
  const step = useStore((s) => s.introStep)
  const overview = useStore((s) => s.overview)
  const looked = useStore((s) => s.looked)
  const on = !looked && ((phase === 'intro' && step >= 3) || (phase === 'reading' && overview))
  return (
    <div className={`look ${on ? 'is-on' : ''}`} aria-hidden>
      <svg viewBox="0 0 48 20" width="44" height="18">
        <path d="M6 12c10-7 26-7 36 0" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
        <path d="M9.5 7.4L5.6 12.3l6 .9M38.5 7.4l3.9 4.9-6 .9" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  )
}

function Intro() {
  const step = useStore((s) => s.introStep)
  const phase = useStore((s) => s.phase)
  const hint = useStore((s) => s.hintPos)
  const hover = useStore((s) => s.hoverNotebook)
  const show = phase === 'intro'
  const on = show && step >= 3
  return (
    <>
      <div className={`intro ${show ? '' : 'is-hidden'}`}>
        <p className={`intro__line ${step === 1 ? 'is-on' : ''}`}>{INTRO_LINES[0]}</p>
        <p className={`intro__line ${step === 2 || step === 3 ? 'is-on' : ''}`}>{INTRO_LINES[1]}</p>
      </div>
      <button
        className={`down down--scene ${on ? 'is-on' : ''} ${hover ? 'is-hover' : ''}`}
        style={{ left: hint.x, top: hint.y }}
        onClick={() => openNotebook()}
        tabIndex={on ? 0 : -1}
        aria-label={INTRO_HINT}
      >
        <Arrow size={22} />
      </button>
    </>
  )
}

/** the closing line, set on two lines after its first comma (the words themselves are untouched) */
const DED_SPLIT = DEDICATION.indexOf(', ')
const DED_A = DED_SPLIT > 0 ? DEDICATION.slice(0, DED_SPLIT + 1) : DEDICATION
const DED_B = DED_SPLIT > 0 ? DEDICATION.slice(DED_SPLIT + 2) : ''

const Icon = {
  prev: <path d="M10 3L5 8l5 5" />,
  next: <path d="M6 3l5 5-5 5" />,
  close: <path d="M4 4l8 8M12 4l-8 8" />,
  home: <path d="M2.8 7.6L8 3.2l5.2 4.4M4.4 6.4V13h7.2V6.4" />,
}
function Glyph({ d, size = 16 }: { d: keyof typeof Icon; size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
      {Icon[d]}
    </svg>
  )
}

function ReadingUI() {
  const phase = useStore((s) => s.phase)
  const interacted = useStore((s) => s.interacted)
  const overview = useStore((s) => s.overview)
  const stop = useStore((s) => s.stop)
  const stops = useStore((s) => s.stops)
  const ded = useStore((s) => s.dedication)
  const finished = useStore((s) => s.finished)
  const bar = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let raf = 0
    const loop = () => {
      const n = Math.max(1, story.track.length - 1)
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, story.pos / n)})`
      raf = requestAnimationFrame(loop)
    }
    loop()
    return () => cancelAnimationFrame(raf)
  }, [])
  const reading = phase === 'reading'
  const inLetter = reading && ded === 0 && stop < stops
  const atEnd = reading && finished
  const navOn = reading && !overview && (inLetter || atEnd)
  const downOn = reading && ((!interacted && stop === 0) || overview)
  const dedOpacity = Math.min(1, Math.max(0, (ded - 0.25) / 0.5))
  return (
    <>
      <button
        className={`down down--dock ${downOn ? 'is-on' : ''}`}
        onClick={() => (overview ? resumeReading() : next())}
        tabIndex={downOn ? 0 : -1}
        aria-label={overview ? 'Voltar à página' : 'Próxima página'}
      >
        <Arrow />
      </button>
      <nav className={`nav ${navOn ? 'is-on' : ''} ${downOn ? 'has-down' : ''}`} aria-label="Folhear">
        <button className="nav__btn nav__btn--prev" aria-label="Página anterior" onClick={() => prev()} disabled={stop <= 0} tabIndex={navOn ? 0 : -1}>
          <Glyph d="prev" />
        </button>
        <div className="nav__track" aria-hidden>
          <div ref={bar} />
        </div>
        <button className="nav__btn nav__btn--next" aria-label="Próxima página" onClick={() => next()} disabled={atEnd} tabIndex={navOn ? 0 : -1}>
          <Glyph d="next" />
        </button>
      </nav>
      <div className="dedication" style={{ opacity: reading ? dedOpacity : 0 }} aria-hidden={dedOpacity === 0}>
        <p className="dedication__text" aria-label={DEDICATION} style={{ transform: `translateY(${(1 - dedOpacity) * 14}px)`, letterSpacing: `${0.04 - dedOpacity * 0.03}em` }}>
          <span className="dedication__line">{DED_A}</span>{' '}
          <span className="dedication__line">{DED_B}</span>
        </p>
        <i className="dedication__rule" style={{ transform: `scaleX(${dedOpacity})` }} aria-hidden />
      </div>
    </>
  )
}

/** top-right: sound, back to the start, and the X that closes the current layer */
function Corner() {
  const phase = useStore((s) => s.phase)
  const overview = useStore((s) => s.overview)
  const finished = useStore((s) => s.finished)
  const ded = useStore((s) => s.dedication)
  const stop = useStore((s) => s.stop)
  const stops = useStore((s) => s.stops)
  const reading = phase === 'reading'
  // X: while reading it steps back to the room (the page is kept); at the end it
  // closes the dedication and returns to the last page. Nothing to close otherwise.
  const inLetter = reading && !overview && ded === 0 && stop < stops
  const closeOn = inLetter || (reading && finished)
  const homeOn = reading
  const onClose = () => {
    if (finished || ded > 0) goTo(stops - 1)
    else closeReading()
  }
  return (
    <div className={`corner ${phase === 'loading' ? '' : 'is-on'}`}>
      <SoundControl />
      <button className={`corner__btn ${homeOn ? 'is-on' : ''} ${finished ? 'is-strong' : ''}`} aria-label="Voltar ao início" title="Início" onClick={() => replay()} tabIndex={homeOn ? 0 : -1}>
        <Glyph d="home" size={17} />
      </button>
      <button className={`corner__btn ${closeOn ? 'is-on' : ''}`} aria-label={finished ? 'Fechar e voltar à última página' : 'Fechar a leitura'} title="Fechar" onClick={onClose} tabIndex={closeOn ? 0 : -1}>
        <Glyph d="close" size={15} />
      </button>
    </div>
  )
}

function SoundControl() {
  const on = useStore((s) => s.audioOn)
  const vol = useStore((s) => s.volume)
  const set = useStore((s) => s.set)
  const phase = useStore((s) => s.phase)
  const [open, setOpen] = useState(false)
  if (phase === 'loading') return null
  return (
    <div className={`sound ${open ? 'is-open' : ''}`} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        className="sound__btn"
        aria-label={on ? 'Silenciar' : 'Ativar som'}
        onClick={() => {
          const n = !on
          set({ audioOn: n })
          if (n) audio.start()
          audio.setMuted(!n)
        }}
      >
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden>
          <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
          {on ? (
            <path d="M16 8.5c1.2 1 1.8 2.2 1.8 3.5s-.6 2.5-1.8 3.5" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" />
          ) : (
            <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          )}
        </svg>
      </button>
      <input
        className="sound__range"
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={vol}
        aria-label="Volume"
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          const v = parseFloat(e.target.value)
          set({ volume: v })
          audio.setVolume(v)
        }}
      />
    </div>
  )
}

export function Overlay() {
  const phase = useStore((s) => s.phase)
  return (
    <div className="overlay">
      <div className={`inscription ${phase === 'loading' ? '' : 'is-on'} ${phase === 'reading' ? 'is-dim' : ''}`}>{DATE}</div>
      <Intro />
      <LookCue />
      <ReadingUI />
      <Corner />
      <div className="veil" aria-hidden />
      <Loader />
      {/* the full letter for screen readers */}
      <article className="sr-only" aria-label="Carta">
        {LETTER.map((b, i) => (b.kind === 'heading' ? <h2 key={i}>{b.text}</h2> : <p key={i}>{b.text}</p>))}
        <p>{DEDICATION}</p>
      </article>
    </div>
  )
}
