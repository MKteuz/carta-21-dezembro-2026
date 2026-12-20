import * as THREE from 'three'
import { PW, PH } from '../letter/layout'

/**
 * Notebook dimensions (1 unit = 10 cm): an A5 hardcover, 15.2 × 21.4 cm.
 * Spine at local x = 0, opening toward +x.
 * The number of loose (animated) leaves depends on the letter, so the values that
 * depend on it are live bindings set by configureNotebook().
 */
export const COVER_W = 1.52
export const COVER_H = 2.14
export const COVER_T = 0.026
export const BLOCK_H = 0.13
export const PAGE_W = 1.47
export const PAGE_H = 2.08
export const EPS = 0.0032
export const BLOCK_TOP = COVER_T + BLOCK_H
export const ANCHOR_Y = BLOCK_TOP - 0.014
/** when open, the flexible spine lets the cover's hinge drop to the page anchor */
export const HINGE_OPEN_Y = ANCHOR_Y - 0.002
export const LEFT_TILT = Math.asin((HINGE_OPEN_Y - COVER_T + 0.004) / COVER_W)

export let LEAVES = 10
export let HINGE_Y = BLOCK_TOP + (LEAVES + 1) * EPS
export let CLOSED_TOP = HINGE_Y + COVER_T

export function configureNotebook(leaves: number) {
  LEAVES = leaves
  HINGE_Y = BLOCK_TOP + (LEAVES + 1) * EPS
  CLOSED_TOP = HINGE_Y + COVER_T
}

/** world placement of the notebook root */
export const NB_CLOSED = { pos: new THREE.Vector3(-0.55, 0, 0.72), rotY: -0.12 }
export const NB_OPEN = { pos: new THREE.Vector3(0, 0, 0.74), rotY: 0 }

/** page pixel → notebook-local point (page lying flat on its side) */
export function pageToLocal(face: number, x: number, y: number, out: THREE.Vector3) {
  const leaf = Math.floor(face / 2)
  const z = (y / PH - 0.5) * PAGE_H
  if (face % 2 === 0) {
    out.set((x / PW) * PAGE_W, BLOCK_TOP + (LEAVES - leaf) * EPS, z)
  } else {
    const d = (1 - x / PW) * PAGE_W
    out.set(-d * Math.cos(LEFT_TILT), HINGE_OPEN_Y + (leaf + 1) * EPS - d * Math.sin(LEFT_TILT), z)
  }
  return out
}
