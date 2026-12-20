import { windupTime, recoveryTime } from './punch.js'

export const weapons = {
  fist: {
    name: '空手',
    reach: 1.48,
    windup: windupTime,
    recovery: recoveryTime,
    damage: 25,
    stun: 0.26,
  },
  knife: { name: '小刀', reach: 1.82, windup: 0.2, recovery: 0.46, damage: 35, stun: 0.31 },
}

function smooth(t) {
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)
}

// Raise the blade to the outside, cut across the body, then lower to guard.
// The blade crosses the line to the target at the instant damage is applied.
export function slashPose(fight) {
  const spec = weapons.knife
  const t = fight?.windup ? -fight.windup : spec.recovery - (fight?.cooldown || 0)
  const lift = smooth((t + spec.windup) / 0.13)
  const sweep = smooth((t + 0.075) / 0.15)
  const lower = smooth((t - 0.115) / 0.25)
  const weight = lift * (1 - lower)
  return { weight, sweep, trail: t > -0.09 && t < 0.205 }
}
