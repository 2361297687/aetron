// Horizontal cross-sections of vertical bodies, in world units.
export const heroRadius = 0.49
export const mushroomRadius = 0.76
export const contact = heroRadius + mushroomRadius

// Clip a step at the first contact, even if both endpoints lie outside.
// Starting at contact still allows tangent motion and backing away.
export function availableStep(from, to, step, bodies, height, radius = contact) {
  const dx = to.x - from.x,
    dz = to.z - from.z
  const length = Math.hypot(dx, dz)
  if (!length) return 0
  const ux = dx / length,
    uz = dz / length
  let allowed = Math.min(step, length)
  for (const body of bodies) {
    const x = body.x - from.x,
      z = body.z - from.z
    const along = x * ux + z * uz
    if (along <= 0 || along > allowed + radius) continue
    const side = x * uz - z * ux
    if (Math.abs(side) >= radius) continue
    const entry = Math.max(0, along - Math.sqrt(radius ** 2 - side ** 2))
    if (entry >= allowed) continue
    const ground = height(from.x + ux * entry, from.z + uz * entry)
    if (Math.abs(ground - height(body.x, body.z)) < 1.72) allowed = entry
  }
  return allowed
}
