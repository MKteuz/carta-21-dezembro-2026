import * as THREE from 'three'

/**
 * A leaf of paper deformed on the CPU. The page is a strip hinged at the spine
 * (local x = 0). Its shape is the angle φ(s) along its arc length s, integrated to
 * positions, so it bends like paper and never stretches. Because the geometry itself
 * moves, shadows and ambient occlusion follow the real curved page.
 *
 * The turn is lifted from the lower outer corner: the corner leads on the way up,
 * the page then trails behind the spine as air pushes against it, and the free edge
 * floats down last.
 */
export const NX = 56
export const NZ = 18

export interface LeafParams {
  W: number
  H: number
  anchorY: number // spine attachment height
  rightBase: number // height of the page block top
  rightOffset: number // this leaf's height above the block
  hingeY: number // where the cover hinge line passes (for the left rest pose)
  leftTilt: number // δ: the left side slopes down to the desk
  leftOffset: number // height above the opened cover
  lambda: number
  seed: number
}

export function createLeafGeometry(W: number, H: number) {
  const g = new THREE.BufferGeometry()
  const count = (NX + 1) * (NZ + 1)
  const pos = new Float32Array(count * 3)
  const uv = new Float32Array(count * 2)
  for (let j = 0; j <= NZ; j++) {
    for (let i = 0; i <= NX; i++) {
      const k = j * (NX + 1) + i
      // denser near the spine, where the paper bends most
      const u = Math.pow(i / NX, 1.15)
      uv[k * 2] = u
      uv[k * 2 + 1] = 1 - j / NZ
      pos[k * 3] = u * W
      pos[k * 3 + 2] = (j / NZ - 0.5) * H
    }
  }
  const idx: number[] = []
  for (let j = 0; j < NZ; j++) {
    for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i
      const b = (j + 1) * (NX + 1) + i
      const c = j * (NX + 1) + i + 1
      const d = (j + 1) * (NX + 1) + i + 1
      idx.push(a, b, c, c, b, d)
    }
  }
  g.setIndex(idx)
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.computeVertexNormals()
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), Math.max(W, H) * 1.6)
  return g
}

const smooth = (t: number) => t * t * (3 - 2 * t)
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/**
 * t: 0 = resting on the right, 1 = resting on the left.
 * lift: extra lift of the free edge (opening flutter, or a corner peeled by the pointer):
 * positive lifts a right-hand page, negative a left-hand one.
 */
export function deformLeaf(g: THREE.BufferGeometry, p: LeafParams, t: number, lift = 0) {
  const pos = g.attributes.position.array as Float32Array
  const uvs = g.attributes.uv.array as Float32Array
  const riseR = p.rightOffset + (p.rightBase - p.anchorY)
  const riseL = p.leftOffset + (p.hingeY - p.anchorY)
  const vary = 0.06 * Math.sin(p.seed * 12.9898)
  const tt = Math.min(1, Math.max(0, t))
  // the spine angle: slow to leave, quick across the top, slow to land
  const w = easeInOut(Math.min(1, Math.max(0, tt + vary * Math.sin(Math.PI * tt))))
  const bendAmt = Math.sin(Math.PI * tt)
  // lead while rising (corner first), trail while falling (edge last)
  const lead = 0.85 * Math.sin(2 * Math.PI * tt) + 0.3 * bendAmt
  const liftR = Math.max(0, lift) * (1 - w)
  const liftL = Math.max(0, -lift) * w
  for (let j = 0; j <= NZ; j++) {
    const v = j / NZ // 0 far edge … 1 near edge (the corner a hand lifts)
    let x = 0
    let y = p.anchorY
    let prevU = 0
    for (let i = 0; i <= NX; i++) {
      const k = j * (NX + 1) + i
      const u = uvs[k * 2]
      const ds = (u - prevU) * p.W
      if (i > 0) {
        // angle at the middle of this segment
        const s = (prevU + u) * 0.5 * p.W
        const us = s / p.W
        const aR = Math.atan((riseR / p.lambda) * Math.exp(-s / p.lambda))
        const aL = Math.atan((riseL / p.lambda) * Math.exp(-s / p.lambda))
        let phiR = aR
        let phiL = Math.PI + p.leftTilt - aL
        // a peeled corner: mostly the outer, near corner rises
        const peel = Math.pow(us, 2.2) * (0.35 + 0.95 * smooth(v))
        phiR += liftR * peel
        phiL -= liftL * peel
        let phi = phiR + (phiL - phiR) * w
        // diagonal curl: stronger toward the lifted corner
        const diag = 0.5 + 0.9 * smooth(v)
        phi += 0.95 * lead * Math.pow(us, 1.3) * bendAmt * diag
        // a soft secondary wave keeps the sheet from looking like a plate
        phi += 0.07 * bendAmt * Math.sin(us * Math.PI * 2 + tt * 3) * (1 - 0.4 * v)
        x += Math.cos(phi) * ds
        y += Math.sin(phi) * ds
      }
      pos[k * 3] = x
      pos[k * 3 + 1] = y
      pos[k * 3 + 2] = (v - 0.5) * p.H
      prevU = u
    }
  }
  g.attributes.position.needsUpdate = true
  g.computeVertexNormals()
}

/** Paper material: the back of the leaf samples a second texture; fibres catch grazing light. */
export function makePageMaterial(front: THREE.Texture, back: THREE.Texture, normal: THREE.Texture | null) {
  const m = new THREE.MeshStandardMaterial({
    map: front,
    side: THREE.DoubleSide,
    roughness: 0.9,
    metalness: 0,
    alphaTest: 0.5,
    // the upward face of a leaf must not shadow itself (a turned leaf shows its back face to the lamp)
    shadowSide: THREE.FrontSide,
    normalMap: normal ?? undefined,
    normalScale: new THREE.Vector2(0.18, 0.18),
  })
  const uniforms = { mapBack: { value: back } }
  m.userData.uniforms = uniforms
  m.onBeforeCompile = (sh) => {
    sh.uniforms.mapBack = uniforms.mapBack
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\nuniform sampler2D mapBack;')
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          // a slight negative LOD bias keeps the letters crisp when the page is drawn smaller than its texture
          vec4 sampledDiffuseColor = gl_FrontFacing ? texture( map, vMapUv, -0.35 ) : texture( mapBack, vec2( 1.0 - vMapUv.x, vMapUv.y ), -0.35 );
          diffuseColor *= sampledDiffuseColor;
          // ink is matte: where the page is printed, the paper's faint sheen must not wash the letters grey
          float inkMask = 1.0 - smoothstep( 0.03, 0.22, dot( sampledDiffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) );
        #endif`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        #ifdef USE_MAP
          material.specularColor *= 1.0 - 0.85 * inkMask;
        #endif`,
      )
  }
  return m
}
