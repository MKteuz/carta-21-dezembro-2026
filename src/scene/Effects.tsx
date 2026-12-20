import * as THREE from 'three'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { EffectComposer, Bloom, DepthOfField, N8AO, ToneMapping, SMAA, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useStore } from '../core/store'
import { focus } from './CameraRig'
import { story, readingFocus } from '../core/story'

/**
 * Post stack, each pass with a job:
 *  - N8AO: contact occlusion where objects meet the desk (grounding, nothing floats)
 *  - DepthOfField: a lens with a real focus plane on whatever the camera looks at; very
 *    shallow on the room, almost none on the page while reading (legibility first)
 *  - Bloom: only the bulb and the brightest highlights (high threshold)
 *  - ToneMapping AgX: filmic roll-off without ACES' oversaturated orange
 *  - Vignette: a lens falloff, very light
 *  - SMAA: edges, since MSAA is off with the composer
 */
export function Effects() {
  const quality = useStore((s) => s.quality)
  const dof = useRef<any>(null)

  useFrame(() => {
    const d = dof.current
    if (!d) return
    d.target = focus.point
    const reading = readingFocus()
    // across the room the lens keeps nearly everything sharp; close to the desk it softens the background
    const wide = THREE.MathUtils.smoothstep(focus.distance, 7, 18)
    // while reading there is no lens blur at all: nothing may soften the type
    d.bokehScale = (2.2 * (1 - wide) + 0.8 * wide) * (1 - reading) ** 2
  })

  if (quality === 'low') return null
  const high = quality === 'high'
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO halfRes={!high} quality={high ? 'medium' : 'low'} aoRadius={0.35} distanceFalloff={0.5} intensity={2.1} color="#0b0806" />
      {high ? <DepthOfField ref={dof} focalLength={0.05} bokehScale={2} height={720} /> : <></>}
      <Bloom mipmapBlur intensity={0.45} luminanceThreshold={0.92} luminanceSmoothing={0.12} radius={0.6} />
      <ToneMapping mode={ToneMappingMode.AGX} />
      <Vignette offset={0.32} darkness={0.42} />
      <SMAA />
    </EffectComposer>
  )
}
