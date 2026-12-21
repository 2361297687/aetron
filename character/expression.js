// Row-major indices in the portrait atlas embedded in ink-full.glb.
export const face = {
  calm: 0,
  half: 1,
  blink: 2,
  left: 3,
  right: 4,
  smile: 5,
  run: 6,
  guard: 7,
  effort: 8,
  hurt: 9,
  wince: 10,
  brace: 11,
}

export function expression(time, amount, sprint, guard, wind, strike, hit) {
  // Don't close the eyes for an idle blink in the middle of a punch.
  if (hit > 0.17) return face.hurt
  if (hit > 0.06) return face.wince
  if (strike > 0.33) return face.effort
  if (wind > 0.28) return face.brace
  if (guard > 0.35) return face.guard
  const t = time % 12.4
  const blink = Math.min(Math.abs(t - 2.9), Math.abs(t - 6.16), Math.abs(t - 10.7))
  if (blink < 0.045) return face.blink
  if (blink < 0.096) return face.half
  if (sprint > 0.45) return face.run
  if (amount < 0.05) {
    if (t > 2.9 && t < 3.75) return face.left
    if (t > 6.16 && t < 7.22) return face.smile
    if (t > 10.7 && t < 11.48) return face.right
  }
  return face.calm
}
