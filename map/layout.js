import { extent } from './extent.js'
export const bounds = extent(64, -61, 56)
export const leftBank = 8.9,
  rightBank = 13.5
export const crossings = [-16, 0, 16]
export const lanes = [-17, 0, 18, 31]
export const bridgeAt = (x, z) =>
  x > leftBank - 0.47 && x < rightBank + 0.46 && crossings.some((v) => Math.abs(z - v) < 1.3)
// The planks rise from the bank to a gently cambered deck.
export function deckHeight(x) {
  const t = Math.max(0, Math.min(1, (x - 8.55) / 5.24))
  return 0.014 + 0.175 * Math.sin(Math.PI * t)
}
export function villageHeight(x, z) {
  return bridgeAt(x, z) ? deckHeight(x) : 0
}
export function clearOfRiver(x, z) {
  if (x <= leftBank - 0.72 || x >= rightBank + 0.66) return true
  const gap = Math.min(...crossings.map((v) => Math.abs(z - v)))
  if (gap <= 1.08) return true
  return gap >= 1.89 && (x <= leftBank - 0.4 || x >= rightBank + 0.5)
}
export const laneX = (x, z) => x + (x === 0 ? 0.19 * Math.sin(z) : 0.51 * Math.sin(z * 0.36 + x))
export const laneZ = (x, z) =>
  z + (z === 0 ? 0.2 * Math.sin(x * 0.87) : 0.47 * Math.sin((x - 11.2) * 0.31))
export function road(x, z) {
  let distance = Math.abs(x) < 3 && Math.abs(z) < 3 ? Math.hypot(x, z) - 1.05 : Infinity
  for (const u of lanes) distance = Math.min(distance, Math.abs(x - laneX(u, z)))
  for (const v of crossings) distance = Math.min(distance, Math.abs(z - laneZ(x, v)))
  return distance
}
