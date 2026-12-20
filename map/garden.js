import * as T from 'three'
import {
  TAU,
  PI,
  cos,
  sin,
  group,
  ball,
  box,
  rod,
  sqrt,
  cyl,
  shape,
  rand,
  r,
  pick,
} from '../art.js'
const cream = 0xffe6b9
export const caps = [
  [0x882413, 0xdc390d, 0xf85a0a, 0xff7811, 0xff9620, 0xffcc37],
  [0xae590a, 0xf49a05, 0xffbf04, 0xffd817, 0xffe944, 0xfff590],
  [0x932021, 0xd82415, 0xf43a14, 0xff5018, 0xff6733, 0xffda87],
  [0x6b500d, 0x858212, 0x9da70d, 0xb3c316, 0xd0e51d, 0xffec64],
]
export const greens = [0x489429, 0x71ae1b, 0x97cb21, 0x39842a, 0x5ca023]
export const petals = [0xff64a2, 0xfffbe7, 0xffbb11, 0xb477ff, 0xff747e]
export function bloom(p, x, y, z, size, color) {
  const o = group(p, x, y, z)
  o.rotation.set(-rand(0.4, 1.4), rand(-0.6, 0.6), r() * PI)
  for (let j = 0; j < 5; j++) {
    const a = (j * TAU) / 5
    ball(
      o,
      color,
      cos(a) * size * 0.57,
      sin(a) * size * 0.57,
      0,
      size * 0.52,
      size * 0.47,
      size * 0.3,
    )
  }
  ball(o, 0xffbc16, 0, 0, size * 0.24, size * 0.42, size * 0.42, size * 0.34)
}
export function leaf(p, x, y, z, a, h, color) {
  const o = group(p, x, y, z)
  o.rotation.y = a
  shape(o, blade, color, 0, h * 0.35, h * 0.34, h * 0.42, h * 0.58, h * 0.41).rotation.x = 0.83
}
export function tuft(p, x, y, z, h, flowers = false) {
  for (let n = 0; n < 5; n++) leaf(p, x, y, z, n * 1.05, h * rand(0.56, 1.1), pick(greens))
  if (flowers) bloom(p, x, y + h * 0.82, z, h * 0.36, pick(petals))
}
export function shroom(p, x, z, h, type = 0) {
  const colors = caps[type],
    y = h * 0.66
  cyl(p, cream, x, y * 0.5, z, h * 0.15, h * 0.21, y, 9, 0.01)
  ball(p, 0xffc598, x, y * 0.94, z, h * 0.45, h * 0.14, h * 0.45)
  ball(p, colors[2], x, y, z, h * 0.49, h * 0.39, h * 0.49, 0.013)
  for (let j = 0; j < 4; j++)
    ball(
      p,
      colors[5],
      x + cos(j * 1.58) * h * 0.35,
      y + h * 0.247,
      z + sin(j * 1.58) * h * 0.35,
      h * 0.077,
    )
}
export const blade = new T.BufferGeometry()
blade.setAttribute(
  'position',
  new T.Float32BufferAttribute([0, -1, 0, 0.54, 0.18, 0, 0, 1, 0, -0.52, 0.29, 0, 0, 0, 0.33], 3),
)
blade.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4])
blade.computeVertexNormals()

export function tree(p) {
  cyl(p, 0xffffdb, 0, 1.63, 0, 0.147, 0.35, 3.27, 11, 0.021)
  for (let j = 0; j < 8; j++)
    box(p, 0x86673f, 0, rand(0.2, 2.6), 0.253, rand(0.16, 0.32), 0.035, 0.056)
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1
    rod(
      p,
      0xfff9e4,
      [0, 1.14 + i * 0.4, 0],
      [sin(a) * 0.99, 3, cos(a) * 0.99],
      0.18,
      0.075,
      8,
      0.014,
    )
  }
  crown(p, 0, 3.73, 0, 1.94)
}
const puff = new T.DodecahedronGeometry(1, 0)
puff.setIndex(Array.from({ length: puff.attributes.position.count }, (_, i) => i))
export function crown(p, x, y, z, h) {
  const levels = [0x165927, 0x287c22, 0x4da322, 0x7cbd20, 0x9dd22e]
  const count = h > 1 ? 16 : 7
  for (let i = 0; i < count; i++) {
    const a = i * 2.41,
      k = i / count,
      R = sqrt(1 - k * k) * 0.648,
      t = h * rand(0.38, 0.59)
    const o = shape(
      p,
      puff,
      (v) => levels[Math.max(0, Math.min(4, Math.floor((v.y * 0.52 + k) * 3.5 + 0.58)))],
      x + h * R * cos(a),
      y + h * (k - 0.4),
      z + h * R * sin(a),
      t,
      t,
      t,
      0.009,
    )
    o.rotation.y = a
  }
  for (let j = 0; j < (h > 1 ? 94 : 0); j++) {
    const a = r() * TAU,
      k = r(),
      R = sqrt(1 - k * k) * (0.865 + 0.25 * r())
    const xx = x + h * R * cos(a),
      zz = z + h * R * sin(a),
      yy = y + h * (k - 0.34)
    if (h > 1) {
      const tone = levels[Math.floor(k * 3.94) + 1]
      const cl = shape(p, puff, tone, xx, yy, zz, 0.166 * h, 0.147 * h, 0.194 * h)
      cl.rotation.y = a
      for (let f = 0; f < 3; f++) {
        const x1 = xx + rand(-0.26, 0.26),
          z1 = zz + rand(-0.19, 0.19)
        const l = shape(
          p,
          blade,
          levels[Math.min(4, Math.floor(k * 4) + pick([1, 2]))],
          x1,
          yy + 0.18,
          z1,
          0.17,
          0.14,
          0.15,
        )
        l.rotation.set(-0.78, rand(-1.3, 1.3), rand(-3, 3))
      }
    }
  }
}
