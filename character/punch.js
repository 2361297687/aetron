// Shared by the hit timer and the rig. Durations are in seconds.
export const windupTime = 0.15
export const recoveryTime = 0.41

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))

export function punchPose(fight) {
  if (!fight) return { load: 0, drive: 0 }
  if (fight.windup > 0) {
    const t = windupTime - fight.windup
    // Draw back, then accelerate through the final 55 ms.
    const drive = smooth((t - 0.095) / 0.055)
    return { load: smooth(t / 0.095) * (1 - drive), drive }
  }
  // Hold full extension briefly so the hit reads even at low frame rates.
  const age = recoveryTime - fight.cooldown
  return { load: 0, drive: 1 - smooth((age - 0.062) / 0.146) }
}
