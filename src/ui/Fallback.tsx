import { useEffect, useRef } from 'react'
import { LETTER, DEDICATION } from '../data/letter'

/** Shown when WebGL is unavailable: the same letter, fully written, on paper. */
export function Fallback() {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const els = root.current!.querySelectorAll('.fb-para')
    const io = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add('is-in')), { threshold: 0.15 })
    els.forEach((e) => io.observe(e))
    return () => io.disconnect()
  }, [])
  return (
    <div className="fallback" ref={root}>
      <p className="fb-date">21 dezembro 2026</p>
      <div className="fb-paper">
        {LETTER.map((b, i) =>
          b.kind === 'heading' ? (
            <h2 key={i} className="fb-para fb-heading">
              {b.text}
            </h2>
          ) : (
            <p key={i} className={`fb-para ${b.kind === 'signature' ? 'fb-signature' : ''}`}>
              {b.text}
            </p>
          ),
        )}
      </div>
      <p className="fb-dedication">{DEDICATION}</p>
    </div>
  )
}
