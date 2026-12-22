// A signed ramp weight. Ignore minor bumps, with a smooth transition up to
// a 1:2 grade. Both travel and stride use the same height convention.
export function signedSlope(rise, distance) {
  if (distance < 1e-7) return 0
  const t = Math.min(1, Math.max(0, (Math.abs(rise) / distance - 0.04) / 0.46))
  return Math.sign(rise) * t * t * (3 - 2 * t)
}
