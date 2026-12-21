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
// A cupped petal with a narrow base and a round, lifted lip.
const petal = new T.BufferGeometry()
petal.setAttribute(
  'position',
  new T.Float32BufferAttribute(
    [
      0, 0, 0.32, -0.62, 0, 0, -0.18, -0.46, 0, 0.31, -0.44, 0.06, 0.53, -0.23, 0.16, 0.58, 0.13,
      0.17, 0.36, 0.4, 0.09, -0.08, 0.49, 0.04, -0.36, 0.33, 0,
    ],
    3,
  ),
)
const petalsIndex = []
for (let k = 1; k <= 8; k++) petalsIndex.push(0, k, (k % 8) + 1)
petal.setIndex(petalsIndex)
petal.computeVertexNormals()
export function bloom(p, x, y, z, size, color) {
  const o = group(p, x, y, z)
  o.rotation.set(-rand(0.41, 1.16), rand(-0.1, 0.85), r() * TAU, 'YXZ')
  for (let j = 0; j < 5; j++) {
    const a = (j * TAU) / 5
    shape(
      o,
      petal,
      color,
      cos(a) * size * 0.55,
      sin(a) * size * 0.55,
      0,
      size,
      size,
      size,
    ).rotation.z = a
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
  if (flowers) {
    cyl(p, 0x5a8b25, x, y + h * 0.37, z, 0.014, 0.019, h * 0.81, 4)
    bloom(p, x, y + h * 0.82, z, h * 0.36, pick(petals))
  }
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
  cyl(p, (v) => (v.y < 0 ? 0xc3af82 : 0xfffce4), 0, 1.63, 0, 0.147, 0.35, 3.27, 16, 0.016)
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6
    rod(p, 0xd4c298, [0, 0.6, 0], [0.62 * sin(a), -0.034, 0.62 * cos(a)], 0.218, 0.064, 8, 0.008)
    leaf(p, 0.31 * sin(a), 0.035, 0.31 * cos(a), a, 0.33, greens[i % 5])
  }
  for (let j = 0; j < 17; j++) {
    const a = 2.4 * j,
      h = 0.34 + 0.143 * j + 0.055 * cos(a)
    const node = group(p, 0, h, 0)
    node.rotation.y = a
    const d = 0.341 - 0.0618 * h
    const w = rand(0.078, 0.154)
    ball(node, j % 2 ? 0x866244 : 0xa98258, 0, 0, d, w, 0.031, 0.036).rotation.z = 0.16 * sin(j)
    box(node, 0xfff2ce, 0, -0.036, d + 0.009, w * 1.23, 0.022, 0.025)
  }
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
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.2,
      side = group(p, 0, 0, 0)
    side.rotation.y = a
    rod(side, 0xffeed0, [0, 1.63, 0], [0.18, 2.74, 1.42], 0.139, 0.058, 9, 0.016)
    crown(p, 1.47 * sin(a), 2.88 + 0.24 * i, 1.47 * cos(a), 0.77)
  }
}
// The small, offset masses read as bunches of leaves, not a single sphere.
// Slightly noisy positions and smooth normals preserve the painted bands.
function foliage(detail) {
  const g = new T.IcosahedronGeometry(1, detail)
  const { position, normal } = g.attributes
  const v = new T.Vector3()
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i)
    const b = 0.057 * sin(7 * v.x - 3 * v.z) * cos(6 * v.y + v.x)
    position.setXYZ(i, v.x * (1 + b), v.y * (1 - b), v.z * (1 + b))
    normal.setXYZ(i, v.x, v.y, v.z)
  }
  g.setIndex(Array.from({ length: position.count }, (_, i) => i))
  return g
}
const cloud = foliage(1),
  cluster = foliage(0)
const greensDeep = [0x11572d, 0x20712a, 0x348729, 0x4b9e21, 0x74b922, 0x94cb25, 0xb5db39, 0xd3e94c]
const tone = (t) => greensDeep[Math.max(0, Math.min(7, Math.floor(t * 6.3 + 1.4)))]
function spray(p, x, y, z, h, a, k) {
  for (let j = -1; j <= 1; j++) {
    const turn = a + j * 0.98
    const l = shape(
      p,
      blade,
      tone(k + 0.08 * j + 0.12),
      x + h * 0.091 * sin(turn),
      y + 0.025 * h,
      z + h * 0.091 * cos(turn),
      0.156 * h,
      h * (j ? 0.121 : 0.166),
      0.12 * h,
    )
    l.rotation.set(-0.8, turn, 0.25 * j, 'YXZ')
  }
}
export function crown(p, x, y, z, h) {
  const big = h > 1
  const count = big ? 18 : 9
  for (let i = 0; i < count; i++) {
    const k = i / (count - 1),
      a = i * 2.4,
      radius = h * sqrt(1 - k * k) * 0.645,
      t = h * rand(0.41, 0.575)
    const lobe = shape(
      p,
      big ? cloud : cluster,
      (v) => tone(k * 0.9 - 0.2 + v.y * 0.36 + 0.1 * cos(a + v.x * 5)),
      x + radius * cos(a),
      y + h * (k - 0.41),
      z + radius * sin(a),
      t * 1.11,
      t * 0.93,
      t,
      0.009,
    )
    lobe.rotation.y = a
  }
  if (!big) return
  for (let j = 0; j < 144; j++) {
    const a = j * 2.39996,
      k = j / 144,
      t = k * 1.38 - 0.39
    const radius = h * sqrt(1 - (k * 0.97) ** 2) * rand(0.94, 1.13)
    const u = x + radius * sin(a),
      v = y + h * t,
      w = z + radius * cos(a)
    const size = h * rand(0.09, 0.19)
    const shade = k * 0.89 - 0.116 + 0.09 * cos(5 * a)
    const o = shape(
      p,
      cluster,
      (v) => tone(shade + v.y * 0.174),
      u,
      v,
      w,
      size * 1.23,
      size * 0.91,
      size,
      0,
    )
    o.rotation.y = a
    spray(p, u + 0.65 * size * sin(a), v + size * 0.72, w + 0.65 * size * cos(a), h, a, shade)
    if (j % 2 === 0) spray(p, u, v + size, w, h * 0.86, a + 2, shade)
  }
}
