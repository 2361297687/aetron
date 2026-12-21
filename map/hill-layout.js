// Ridge coordinates run across the camera (u) and downhill towards it (v).
import { extent, projectedDistance } from './extent.js'
export { toWorld } from './extent.js'
const { sin, cos, abs, hypot, min, max, SQRT1_2: k } = Math
export const hillBounds = extent(37.5, -35, 29)
export const hillGate = { x: -0.25, z: 25.75, destination: '射手村' }
const gateU = (hillGate.x - hillGate.z) * k,
  gateV = (hillGate.x + hillGate.z) * k

export const ridges = [
  { v: 0, rise: 2.25, passes: [-2, 10] },
  { v: -9.6, rise: 2.45, passes: [-8, 7] },
  { v: -18.8, rise: 2.1, passes: [-1] },
]
export function edge(u, ridge) {
  return ridge.v + 0.64 * sin(u * 0.52 + ridge.v) + 0.36 * cos(u * 0.93 - ridge.v)
}
function ease(t) {
  t = min(1, max(0, t))
  return t * t * (3 - 2 * t)
}
function span(u, ridge) {
  let d = Infinity
  for (const pass of ridge.passes) d = min(d, abs(u - pass))
  return 0.39 + 3.27 * ease((5.55 - d) / 3.16)
}
export function elevation(u, v) {
  let y =
    0.19 * sin(0.53 * u) * cos(0.41 * v) + 0.16 * cos(0.35 * u - 0.19 * v) + 0.1 * sin(v * 0.63)
  // Level the clearing under the return portal, blending into the rolling meadow.
  if (abs(v - gateV) < 4) y *= ease((hypot(u - gateU, v - gateV) - 2) / 2)
  for (const ridge of ridges) {
    const d = edge(u, ridge) - v
    if (d > 3.66) y += ridge.rise
    else if (d > -3.66) y += ridge.rise * ease(0.5 + (0.5 * d) / span(u, ridge))
  }
  return y
}
export const hillHeight = (x, z) => elevation((x - z) * k, (x + z) * k)

// Sample along the actual path, not the direction the character is still
// turning towards. The fixed footprint smooths the bottom and crest of a ramp.
export function hillPace(x, z, dx, dz) {
  const radius = 0.32
  const ahead = hillHeight(x + dx * radius, z + dz * radius)
  const behind = hillHeight(x - dx * radius, z - dz * radius)
  const grade = (ahead - behind) / (2 * radius)
  const slope = ease((abs(grade) - 0.04) / 0.46)
  const pace = grade > 0 ? 1 - 0.12 * slope : 1 + 0.08 * slope
  // At 30° a step on a ramp can cover twice the screen distance of a
  // flat step. Use the same distance correction in both directions. Never
  // shorten a step's cost below its physical length on foreshortened paths.
  const stretch = projectedDistance(dx, grade, dz) / projectedDistance(dx, 0, dz)
  return pace / max(hypot(1, grade), stretch)
}

// Scenery keeps its original distribution. Leave the newly accessible
// shoulders of the passes free of extra trees and undergrowth.
export function hillsidePlantable(x, z) {
  const u = (x - z) * k,
    v = (x + z) * k
  for (const ridge of ridges) {
    const w = span(u, ridge)
    if (w < 3.12 && abs(edge(u, ridge) - v) < w + 0.44) return false
  }
  return true
}
export function hillsideOpen(x, z) {
  const u = (x - z) * k,
    v = (x + z) * k
  for (const ridge of ridges) {
    const width = span(u, ridge)
    // The wide transition bands are grassy inclines. Only protect the
    // steep central strip alongside the actual rock faces.
    if (width < 1.48 && abs(edge(u, ridge) - v) < 0.83 + (width - 0.39) * 0.4) return false
  }
  return true
}
export function trail(u, v) {
  const west =
    -2 -
    6 * ease((v - 1.6) / 6.7) -
    2.4 * ease((v - 8) / 2.8) -
    6 * ease((-v - 2) / 5.5) +
    7 * ease((-v - 11) / 6.8)
  const east = 10 - 3 * ease((-v - 2) / 5.5) + 0.48 * sin(v * 0.59)
  return min(
    abs(u - west),
    v > -14 ? abs(u - east) : 50,
    abs(v - 5.65 - 0.63 * sin(0.48 * u)) + 0.22,
    abs(v + 4.74 + 0.51 * cos(0.57 * u)) + 0.25,
    abs(v + 14.14 + 0.47 * sin(0.66 * u)) + 0.24,
  )
}
