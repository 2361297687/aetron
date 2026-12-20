import * as T from 'three'
import {
  PI,
  TAU,
  V,
  sin,
  cos,
  sqrt,
  r,
  rand,
  pick,
  group,
  bake,
  ball,
  box,
  cyl,
  rod,
  tube,
  shape,
} from '../art.js'
import { ao, bridge, ground } from './terrain.js'
import { bounds, leftBank, rightBank, road } from './layout.js'
import { tuft, shroom, blade } from './garden.js'
import { house, cottage, tower, lodge } from './buildings.js'
const oak = 0x9b5227,
  dark = 0x592c20,
  gold = 0xffc335,
  cream = 0xffe6b9
function blades(scene, x, y, z, angle) {
  const b = group()
  for (let j = 0; j < 4; j++) {
    const o = group(b)
    o.rotation.z = (j * PI) / 2
    box(o, dark, 0, 1.35, 0, 0.11, 2.74, 0.12, 0.017)
    box(o, 0xffedbb, 0.33, 1.66, 0, 0.61, 1.84, 0.069, 0.018)
    for (let i = 0; i <= 5; i++) box(o, oak, 0.33, 0.74 + i * 0.37, 0.049, 0.65, 0.045, 0.06)
    box(o, oak, 0.65, 1.67, 0, 0.063, 1.92, 0.11)
  }
  cyl(b, oak, 0, 0, 0, 0.33, 0.34, 0.49, 16, 0.012).rotation.x = PI / 2
  ball(b, gold, 0, 0, 0.27, 0.18)
  const base = group(scene, x, y, z)
  base.rotation.y = angle
  return bake(b, base, false)
}
function mailbox(p) {
  box(p, oak, 0, 0.6, 0, 0.16, 1.24, 0.16, 0.013)
  box(p, dark, 0, 1.16, 0, 0.76, 0.11, 0.93)
  box(p, 0xd72519, 0, 1.38, 0, 0.66, 0.37, 0.84, 0.015)
  cyl(p, 0xf33c1f, 0, 1.55, 0, 0.333, 0.333, 0.87, 20, 0.016).rotation.x = PI / 2
  box(p, 0x582423, 0, 1.57, 0.446, 0.455, 0.086, 0.029)
  box(p, 0xffedc2, 0, 1.36, 0.451, 0.32, 0.16, 0.024)
  for (let s of [-1, 1]) rod(p, oak, [s * 0.15, 1.44, 0.47], [0, 1.35, 0.47], 0.014)
  box(p, 0xb31713, 0.37, 1.68, 0, 0.062, 0.66, 0.062)
  box(p, 0xf43522, 0.37, 1.96, 0.13, 0.085, 0.18, 0.28)
  ball(p, gold, 0.4, 1.39, 0, 0.066)
}
function signpost(p) {
  cyl(p, oak, 0, 1, 0, 0.114, 0.154, 2.25, 9, 0.015)
  for (let j of [1, -1]) {
    const h = 1.53 + 0.3 * j
    const o = group(p, 0, h, 0.12)
    o.rotation.z = j * 0.067
    box(o, dark, 0, 0, 0, 1.57, 0.44, 0.124, 0.025)
    box(o, j == 1 ? 0xda8534 : 0xb26a2a, 0, 0, 0.065, 1.55, 0.38, 0.076)
    for (let k of [-1, 1])
      box(o, 0xffecae, 0.49 * j, 0.065 * k, 0.121, 0.255, 0.067, 0.04).rotation.z = -j * k * 0.59
    box(o, 0xffecae, 0.29 * j, 0, 0.12, 0.53, 0.061, 0.036)
    if (j === 1) {
      ball(o, cream, -0.38, -0.038, 0.118, 0.098, 0.104, 0.035)
      ball(o, 0xf8390e, -0.38, 0.053, 0.135, 0.177, 0.096, 0.04, 0.009)
      ball(o, cream, -0.417, 0.081, 0.171, 0.043)
    } else {
      for (let k = 0; k < 3; k++)
        box(o, 0xffe4b7, 0.36, 0.025, 0.14, 0.06, 0.31, 0.032).rotation.z = (k * PI) / 3
    }
  }
  ball(p, 0xe5440d, 0, 2.17, 0, 0.29, 0.18, 0.29, 0.013)
  ball(p, 0xffd439, -0.07, 2.284, 0.12, 0.077)
}
function fence(p, len) {
  for (let j = 0; j <= len; j++) {
    box(p, 0xb3723d, j, 0.47, 0, 0.157, 1, 0.175, 0.015)
    cyl(p, 0xe9ad67, j, 1.024, 0, 0.059, 0.13, 0.152, 4).rotation.y = 0.785
    if (j === len) break
    for (let h of [0.32, 0.73]) box(p, 0xdb9048, j + 0.5, h, 0, 0.94, 0.138, 0.108, 0.013)
    for (let h of [0.32, 0.73]) ball(p, dark, j, h, 0.095, 0.028)
  }
}
function hay(p) {
  for (let j = 0; j < 3; j++) {
    const o = group(p, j === 2 ? 0 : j - 0.5, 0.39 + (j === 2 ? 0.74 : 0), 0)
    box(o, 0xefad27, 0, 0, 0, 0.992, 0.742, 0.92, 0.022)
    for (let i = 0; i < 36; i++) {
      const x = rand(-0.46, 0.46)
      box(
        o,
        pick([0xffe48a, 0xe7a427, 0xffd044]),
        x,
        rand(-0.34, 0.34),
        0.47,
        rand(0.07, 0.17),
        0.032,
        0.024,
      ).rotation.z = rand(-0.6, 0.6)
      box(o, 0xffd654, x, 0.377, 0, 0.04, 0.05, 0.93)
    }
    for (let s of [-1, 1]) box(o, 0x87532b, s * 0.32, 0, 0, 0.073, 0.79, 0.99, 0.009)
  }
}
function cow(p) {
  for (let s of [-1, 1])
    for (let k of [-1, 1]) {
      cyl(p, cream, s * 0.36, 0.42, k * 0.57, 0.133, 0.11, 0.77)
      cyl(p, dark, s * 0.36, 0.143, k * 0.57, 0.116, 0.115, 0.19)
    }
  ball(p, 0xfff8e9, 0, 0.95, 0, 0.67, 0.65, 1, 0.02)
  for (let s of [-1, 1]) {
    ball(p, 0x644c42, s * 0.504, 1.09, -0.24, 0.199, 0.338, 0.384)
    ball(p, 0x553d34, s * 0.57, 1.45, 0.713, 0.224, 0.103, 0.146, 0.013).rotation.z = 0.21 * s
    rod(p, cream, [s * 0.33, 1.56, 0.72], [s * 0.48, 1.86, 0.72], 0.1, 0.015, 8, 0.013)
  }
  ball(p, 0x574035, 0, 1.453, -0.33, 0.46, 0.14, 0.41)
  ball(p, 0xfff8ee, 0, 1.197, 0.827, 0.56, 0.545, 0.47, 0.016)
  ball(p, 0x5e4740, -0.228, 1.416, 1.142, 0.217, 0.238, 0.125)
  ball(p, 0xffb7a5, 0, 1.01, 1.182, 0.552, 0.295, 0.308, 0.014)
  for (let s of [-1, 1]) {
    ball(p, dark, s * 0.205, 0.99, 1.467, 0.062, 0.046, 0.03)
    ball(p, 0x251720, s * 0.239, 1.344, 1.257, 0.051, 0.083, 0.044)
  }
  tube(
    p,
    0x634228,
    [
      [0, 1.2, -0.93],
      [0.07, 0.59, -1.13],
      [0.213, 0.48, -1.18],
    ],
    0.042,
  )
  ball(p, dark, 0.209, 0.47, -1.18, 0.09, 0.15, 0.09)
}
function tree(p) {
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
function crown(p, x, y, z, h) {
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
export function village(scene) {
  const blocks = [],
    props = [],
    houses = [],
    motors = [],
    smoke = []
  function obstacle(x, z, rad) {
    blocks.push({ x, z, rad })
  }
  function place(f, x, z, angle, rad, size = 1, height = 0) {
    const p = group()
    f(p)
    const obj = bake(p, scene)
    obj.position.set(x, 0, z)
    obj.rotation.y = angle
    obj.scale.setScalar(size)
    if (rad) {
      obstacle(x, z, rad)
      ao(x, z, rad * 1.57)
    }
    if (height) props.push({ obj, x, z, rad, height })
    return obj
  }
  // Reuse baked cottages and trees across the outlying farmland.
  const models = new Map()
  function home(x, z, angle, type, size = 1, kind = 'house', label = '') {
    const key = kind + type
    const mill = kind === 'mill'
    const custom = { cottage, tower, lodge }[kind]
    if (!models.has(key)) {
      const p = group()
      if (custom) custom(p)
      else house(p, type, mill, kind === 'broadcast')
      models.set(key, bake(p, null))
    }
    const o = models.get(key).clone()
    scene.add(o)
    o.position.set(x, 0, z)
    o.scale.setScalar(size)
    o.rotation.y = angle
    const local = (a, b) => [
      x + (a * cos(angle) + b * sin(angle)) * size,
      z + (-a * sin(angle) + b * cos(angle)) * size,
    ]
    const width = kind === 'cottage' ? 3.15 : kind === 'lodge' ? 2.9 : 2.24
    props.push({
      obj: o,
      x,
      z,
      rad: width * size,
      height: (kind === 'tower' ? 8 : kind === 'house' ? 5.7 : 7.4) * size,
    })
    ao(x, z, width * 1.61 * size, 3.52 * size)
    const footprint = {
      cottage: [
        [0, 0, 2.1],
        [-1.55, 0, 1.59],
        [1.55, 0, 1.59],
      ],
      tower: [
        [0, 0, 1.9],
        [1.54, -0.78, 1.35],
      ],
      lodge: [
        [0, 0, 2.15],
        [2.12, 0.28, 1.4],
        [-1.54, 1.47, 0.6],
        [-1.54, -1.47, 0.6],
        [2.62, 1.47, 0.6],
      ],
    }
    for (const [a, b, radius] of footprint[kind] || [[0, 0, 2.24]])
      obstacle(...local(a, b), radius * size)
    houses.push({ x, z, type, size, label, door: local(kind === 'cottage' ? -1.22 : 0, 3.55) })
    if (mill) motors.push(blades(o, 0, 3.23, 3.45, 0))
    if (kind === 'house') smoke.push(o.localToWorld(new V(type ? -1.94 : 1.8, 6.21, -0.62)))
    for (let j of [-1, 1]) {
      const [u, v] = kind === 'cottage' && j === -1 ? local(-2.87, 1.54) : local(1.85 * j, 1.9)
      const g = group()
      for (let k = 0; k < 11; k++)
        tuft(g, rand(-0.82, 0.82), 0, rand(-0.26, 0.26), rand(0.38, 0.77), true)
      for (let k = 0; k < 3; k++) shroom(g, -0.42 + k * 0.38, 0.4, rand(0.32, 0.64), k % 2 ? 1 : 2)
      const b = bake(g, scene)
      b.rotation.y = angle + 0.7 * j
      b.position.set(u, 0, v)
      ao(u, v, 1.05)
    }
  }
  home(-6.65, 2.72, 1.04, 3, 0.94, 'cottage', '藤花小屋')
  home(2.75, -6.5, 0.55, 0, 1, 'broadcast', '广播站')
  home(-22.32, -5.63, 1.06, 0, 1, 'tower', '橙顶花塔')
  home(23.21, -5.17, 0.28, 0, 1, 'lodge', '木梁花舍')
  home(-9.15, -9.15, 0.785, 2, 1.02, 'mill', '风车牧场')
  home(-10.7, 10.9, 1.78, 0, 0.99)
  home(20.16, -21.72, 0.31, 1, 1.02, 'mill', '河畔风车')
  home(21.98, 9.24, -0.53, 2, 0.94)
  for (const lot of [
    [-25, 8.8, 0.74, 1, 0.93],
    [-11.4, -21.53, 0.83, 1, 0.88],
    [-21.82, 21.6, 1.12, 2, 0.85],
    [4.62, 21.62, -0.56, 1, 1.01],
    [26.1, 21.54, 0.74, 0, 0.92],
    [35.86, -10.32, -0.43, 1, 0.95],
    [-23.4, -22.11, 0.59, 0, 0.96],
    [36.1, 5.41, 0.36, 2, 0.84],
    [-39, -6.1, 1.38, 0, 0.96],
    [-8.5, 34.3, 0.55, 2, 0.92],
    [23.2, -34.1, 0.4, 2, 0.92],
    [48, 10.4, 0.35, 1, 1],
    [-25, 33, 0.51, 1, 0.89],
    [3.9, -33.6, 0.8, 0, 0.94],
    [47, -21.93, 1.2, 2, 0.87],
  ])
    home(...lot)
  place(mailbox, -3.49, 3.36, 0.96, 0.42, 0.91)
  place(mailbox, 5.43, -4.15, 0.65, 0.4, 0.93)
  place(signpost, 3.45, 3.41, 0.785, 0.32, 1, 2.2)
  place(cow, -3.53, -4.76, 1.37, 0.9, 1, 1.8)
  place(hay, -5.45, -3.19, 0.79, 1, 1.13, 1.75)
  place(hay, 15.66, 4.5, 0.11, 1)
  function rail(x, z, angle, len) {
    place((p) => fence(p, len), x, z, angle, 0)
    for (let j = 0; j <= len * 2; j++)
      obstacle(x + j * 0.5 * cos(angle), z - j * 0.5 * sin(angle), 0.215)
  }
  rail(-6.58, -2.22, 0, 4)
  rail(-2.54, -7.3, -PI / 2, 5)
  rail(-2.58, 5.3, -PI / 2, 3)
  rail(4.05, -2.66, 0, 3)
  rail(4.31, 3.1, 0, 3)
  rail(3.07, 4.46, -PI / 2, 4)
  rail(15.5, 2.27, -PI / 2, 5)
  for (const [x, z] of [
    [-12.4, 6.01],
    [-24.7, -10.8],
    [25.26, 4.21],
    [-5, 21.41],
    [35.1, -20.84],
    [18.71, 22.78],
  ]) {
    place(cow, x, z, rand(0.21, 1.9), 0.9, 0.91, 1.79)
    place(hay, x + 2.08, z - 0.36, 0.31, 1, 0.94, 1.73)
    rail(x - 1.8, z - 1.98, 0, 5)
  }
  for (const [x, z, a] of [
    [-28.1, 11, 0.3],
    [-21, -2.71, 0.7],
    [21.21, -2.86, 0.6],
    [22.36, 12.22, 0.21],
    [-12.04, -18.94, 0.31],
    [33.53, -7.36, 0.1],
  ]) {
    place(mailbox, x, z, a, 0.43, 0.95)
  }
  // Cropland continues across the invisible limits of the walking grid.
  const field = group()
  for (let row = 0; row < 5; row++) {
    const z = row * 0.86 - 1.72
    box(field, 0xab7239, 0, 0.016, z, 6.38, 0.063, 0.73)
    for (let j = 0; j < 34; j++) {
      const x = j * 0.18 - 3 + rand(-0.06, 0.06)
      const h = rand(0.51, 0.85)
      leafWheat(field, x, z, h)
    }
  }
  const wheat = bake(field, null)
  function leafWheat(p, x, z, h) {
    const stem = group(p, x, 0, z + rand(-0.19, 0.19))
    stem.rotation.z = rand(-0.3, 0.3)
    cyl(stem, 0xc78b19, 0, h * 0.5, 0, 0.018, 0.04, h, 5)
    ball(stem, pick([0xf4ac13, 0xffce2a, 0xffe464]), 0, h, 0, 0.096, 0.24, 0.096)
    for (const side of [-1, 1])
      shape(
        stem,
        blade,
        pick([0xb8be18, 0xc4b81d, 0xeeb518]),
        side * 0.12,
        0.28,
        0.06,
        0.16,
        0.31,
        0.16,
      ).rotation.z = -side * 0.64
  }
  for (const [x, z] of [
    [-30, -11],
    [-28.2, 4.19],
    [-9.7, 24.96],
    [3.79, -21.65],
    [25.7, -11],
    [36.85, 11.55],
    [46, -6.7],
    [-37, 21],
    [-11, -31],
    [24.4, 31.6],
    [-27, -29.8],
    [37, -31.25],
    [-37.9, 7],
  ]) {
    const f = wheat.clone()
    f.position.set(x, 0, z)
    scene.add(f)
    rail(x - 3, z + 2.4, 0, 6)
    for (let j = -2; j <= 2; j++) obstacle(x + 1.24 * j, z, 1.6)
  }
  const trees = []
  for (let j = 0; j < 4; j++) {
    const birch = group()
    tree(birch)
    trees.push(bake(birch, null))
  }
  function birch(x, z, k) {
    const obj = pick(trees).clone()
    obj.position.set(x, 0, z)
    obj.rotation.y = r() * TAU
    obj.scale.setScalar(k)
    scene.add(obj)
    obstacle(x, z, 0.41 * k)
    ao(x, z, k * 1.31)
    props.push({ obj, x, z, rad: 0.42 * k, height: 5.77 * k })
  }
  for (let [x, z, k] of [
    [-10.63, 2.94, 1.07],
    [-7.87, 8.84, 0.76],
    [-4.4, 11.8, 1.14],
    [3.47, -10.58, 1.23],
    [7.87, -7.2, 0.85],
    [-3.8, -8.07, 0.9],
    [-9.52, -3.88, 1.02],
    [7, 9.84, 0.7],
    [3.58, 13.84, 1.06],
    [6.66, -12, 1.22],
    [14.94, -5.17, 1.16],
    [15.4, 9.68, 1.15],
    [24.72, 6.1, 1.07],
    [-12, -6, 1],
    [-14.02, 7.57, 1.04],
    [-12.08, -12, 1.3],
  ])
    birch(x, z, k)
  // Scattered groves and clearings, never a ring of trees at the boundary.
  for (let j = 0; j < 394; j++) {
    const x = rand(-52, 60),
      z = rand(-47, 47)
    if (
      (x > -15 && x < 22 && Math.abs(z) < 14) ||
      ((Math.abs(x - bounds.west) < 1.6 || Math.abs(x - bounds.east) < 1.6) &&
        (Math.abs(z - bounds.north) < 1.6 || Math.abs(z - bounds.south) < 1.6)) ||
      road(x, z) < 3.32 ||
      (x > leftBank - 1.34 && x < rightBank + 1.34) ||
      houses.some(({ door }) => Math.hypot(door[0] - x, door[1] - z) < 2.6) ||
      blocks.some((b) => (x - b.x) ** 2 + (z - b.z) ** 2 < (b.rad + 2.66) ** 2)
    )
      continue
    birch(x, z, rand(0.61, 1.16))
  }
  bridge(scene)
  const entrances = houses.map(({ door: [x, z] }) => ({ x, z, rad: 1.02 }))
  // Garden beds and wildflowers are distributed in local batches for culling.
  for (let i = -50; i < 58; i += 6)
    for (let j = -44; j < 44; j += 6) {
      const p = group()
      const density =
        Math.abs(i) < 14 && Math.abs(j) < 14
          ? 70
          : Math.abs(i - 1) < 38 && Math.abs(j) < 32
            ? 41
            : 19
      const nearby = blocks
        .concat(entrances)
        .filter((b) => Math.abs(b.x - i - 3) < b.rad + 3 && Math.abs(b.z - j - 3) < b.rad + 3)
      for (let k = 0; k < density; k++) {
        const x = i + r() * 6,
          z = j + r() * 6
        if (
          road(x, z) < rand(1.86, 2.33) ||
          (x > 8.54 && x < 13.8) ||
          nearby.some((o) => Math.hypot(o.x - x, o.z - z) < o.rad)
        )
          continue
        const a = r()
        if (a < 0.043) {
          const h = rand(0.39, 0.85)
          crown(p, x, h * 0.31, z, h)
          ao(x, z, h * 1.36)
        } else if (a < 0.077) {
          shroom(p, x, z, rand(0.3, 0.77), pick([0, 1, 2]))
          shroom(p, x + 0.24, z + 0.18, 0.26, 0)
          ao(x, z, 0.45)
        } else if (a < 0.12) {
          ball(p, pick([0xbdb497, 0xd4cfad, 0x969986]), x, 0.069, z, 0.315, 0.23, 0.256, 0.011)
          ao(x, z, 0.47)
        } else if (a < 0.49) {
          tuft(p, x, 0, z, rand(0.16, 0.47), true)
          ao(x, z, 0.28, 0.28, 0.29)
        } else {
          for (let n = 0; n < 4; n++)
            rod(
              p,
              pick([0xc4df28, 0x78b219, 0x6ca216, 0xa7da24]),
              [x, -0.03, z],
              [x + rand(-0.17, 0.17), rand(0.096, 0.27), z + rand(-0.14, 0.14)],
              0.045,
              0.002,
              3,
            )
        }
      }
      bake(p, scene, false)
    }
  const bed = group()
  for (let j = 0; j < 115; j++) {
    const a = rand(0, TAU),
      t = rand(0.34, 1.64)
    tuft(bed, 4.41 + t * cos(a), 0, 4.37 + t * sin(a), rand(0.3, 0.64), true)
  }
  for (let [x, z, h] of [
    [3.39, 4, 0.94],
    [4.46, 3.56, 0.75],
    [4.98, 3.57, 0.43],
    [3.6, 4.81, 0.45],
    [5.65, 4, 1.26],
    [3.3, 5.9, 0.74],
  ])
    shroom(bed, x, z, h, h > 0.9 ? 0 : 1)
  bake(bed, scene)
  const time = ground(scene)
  return { blocks, props, houses, motors, smoke, time }
}
