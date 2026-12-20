import { bounds } from './layout.js'
export { hillGate } from './hill-layout.js'

export const villageGate = { x: 0, z: bounds.south - 0.75, destination: '射手村北部小山' }
export const gateRadius = 1.32

// A short segment may graze the rim even when both frame positions are outside.
export function touchesGate(gate, x, z, endX, endZ) {
  const dx = endX - x,
    dz = endZ - z
  const t = Math.max(
    0,
    Math.min(1, ((gate.x - x) * dx + (gate.z - z) * dz) / (dx * dx + dz * dz || 1)),
  )
  return Math.hypot(x + dx * t - gate.x, z + dz * t - gate.z) <= gateRadius
}
