import { landscape } from './surface.js'
import * as T from 'three'
import {
  PI,
  TAU,
  cos,
  sin,
  rand,
  r,
  pick,
  bake,
  group,
  shape,
  ball,
  cyl,
  rod,
  box,
  lathe,
} from '../art.js'
import { tree, crown, tuft, blade, leaf, bloom } from './garden.js'
import {
  hillHeight,
  hillPace,
  hillsideOpen,
  hillsidePlantable,
  hillBounds,
  ridges,
  toWorld,
  edge,
  elevation,
  trail,
} from './hill-layout.js'
import { hillGate } from './gates.js'

const stone = new T.DodecahedronGeometry(1)
stone.setIndex(Array.from({ length: stone.attributes.position.count }, (_, i) => i))
const rocks = [0x8a5625, 0xa66e2d, 0xb7833d, 0x98642e, 0x74502c, 0xc4944a]
const lime = [0x95cc24, 0xbbe12c, 0xaedf31, 0x82c029]
const flowers = [0xffffed, 0xff95b3, 0xfff8ed, 0xffd23b, 0xd8a0ff]

function pine(p) {
  cyl(p, 0x804222, 0, 1.85, 0, 0.13, 0.39, 3.7, 10, 0.022)
  for (let j = 0; j < 6; j++) {
    const a = (j * TAU) / 6
    rod(p, 0x99512a, [0, 0.63, 0], [0.65 * cos(a), 0.03, 0.65 * sin(a)], 0.24, 0.081, 6, 0.012)
  }
  const colors = [0x115832, 0x13763b, 0x27983a, 0x6eb51d, 0xbacb20]
  for (let j = 0; j < 5; j++) {
    const layer = group(p, 0, 1.69 + j * 0.81, 0)
    layer.rotation.y = j * 0.77
    const w = 1.86 - j * 0.24
    // Irregular sprays and bright new growth around the edge of each bough.
    for (let f = 0; f < 29; f++) {
      const a = (f * TAU) / 29
      const bough = group(layer)
      bough.rotation.y = a
      const len = w * (0.97 + 0.065 * cos(7 * a))
      const y = 0.11 + 0.127 * sin(8 * a) + 0.11 * cos(3 * a)
      for (const s of [-1, 1]) {
        const needle = shape(
          bough,
          blade,
          colors[Math.min(4, j + (f % 4 === 0 ? 1 : 0))],
          s * 0.086,
          y,
          len,
          0.28,
          0.35,
          0.16,
        )
        needle.rotation.set(-1.06, 0.39 * s, 0.22 * s)
      }
    }
    lathe(
      layer,
      (v, i) => (i % 6 === 0 ? 0x18451d : colors[j]),
      [
        [0.01, 0.18],
        [w * 0.81, 0.04],
        [w, 0],
        [w * 0.68, 0.52],
        [w * 0.34, 1.17],
        [0.012, 2.04],
      ],
      0.015,
      (v, a, i) => {
        const fringe =
          (0.21 * cos(a * 9) + 0.12 * sin(a * 17) + 0.082 * cos(a * 6)) * (i < 4 ? 1 : 0.15)
        v.y += fringe
        const swell = 1 - fringe * 0.39
        v.x = v.x * swell + 0.11 * v.y
        v.z *= swell
      },
      90,
    )
  }
}

// Clusters of slender, bell-shaped yellow and blue wild plants.
function bells(p, blue = false) {
  for (const [x, h, lean] of [
    [-0.32, 0.86, -0.24],
    [0.03, 1.32, 0.14],
    [0.41, 0.73, 0.31],
  ]) {
    const o = group(p, x, 0, rand(-0.12, 0.12))
    o.rotation.z = -lean
    cyl(o, 0x99ae35, 0, h / 2, 0, 0.051, 0.076, h, 8, 0.008)
    const top = group(o, 0, h, 0)
    top.rotation.z = lean * 0.55
    const w = h * 0.215 + 0.048
    lathe(
      top,
      (v) => (v.y < 0 ? 0x9c702a : blue ? 0x348fe5 : v.y > 0.18 ? 0xffd31a : 0xff9b0e),
      [
        [0.01, -0.06],
        [w * 0.96, -0.035],
        [w, 0.05],
        [w * 0.84, 0.22],
        [w * 0.49, 0.36],
        [0.01, 0.39],
      ],
      0.012,
      undefined,
      13,
    )
    for (let j = 0; j < 4; j++) {
      const a = 1.57 * j + 0.3
      ball(top, blue ? 0xace9ff : 0xfff78b, w * 0.82 * sin(a), 0.18, w * 0.82 * cos(a), 0.079)
    }
    tuft(p, x, 0, 0, 0.52)
  }
}
function waypost(p) {
  cyl(p, 0x71421c, 0, 1.22, 0, 0.104, 0.15, 2.57, 10, 0.016)
  for (let j = 0; j < 2; j++) {
    const o = group(p, 0, 1.2 + j * 0.69, 0.14)
    o.rotation.z = j ? -0.16 : 0.04
    o.rotation.y = j ? PI : 0
    box(o, 0x8c5125, -0.08, 0, 0, 1.37, 0.39, 0.13, 0.018)
    box(o, 0xffda88, -0.08, 0.016, 0, 1.31, 0.32, 0.16)
    cyl(o, 0xe9aa45, 0.64, 0, 0, 0.39, 0.39, 0.181, 3, 0.02).rotation.set(PI / 2, PI / 2, 0)
    for (const s of [-1, 1]) ball(o, 0x684125, 0, 0, s * 0.094, 0.05)
  }
  ball(p, 0xe57913, 0, 2.54, 0, 0.51, 0.36, 0.5, 0.016)
  ball(p, 0xffbf1c, 0, 2.63, 0, 0.48, 0.34, 0.48, 0.012)
  for (let a = 0; a < 6; a++)
    ball(p, 0xffeb70, 0.396 * sin(a * 1.05), 2.78, 0.396 * cos(a * 1.05), 0.082)
  tuft(p, 0.32, 0, 0, 0.55, true)
  bells(group(p, -0.53, 0, 0.09))
}
async function meadow(parent, progress) {
  const size = 100
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 4096
  const c = canvas.getContext('2d', { willReadFrequently: true })
  c.scale(canvas.width / size, canvas.height / size)
  c.translate(size / 2, size / 2)
  c.fillStyle = '#92c832'
  c.fillRect(-50, -50, 100, 100)
  function dab(x, z, w, h, color, angle = 0) {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, z, w, h, angle, 0, TAU)
    c.fill()
  }
  const glazes = ['#ffe54439', '#cfef4955', '#389b283f', '#22953630', '#ffff7c4f']
  for (let i = 0; i < 86000; i++) {
    if (i && i % 21500 === 0) await progress(12 + (i / 21500) * 3)
    const w = 0.045 + r() ** 4 * 1.67
    dab(rand(-50, 50), rand(-50, 50), w, w * 0.61, pick(glazes), rand(-0.75, 0.75))
  }
  await progress(24)
  for (let i = 0; i < 232000; i++) {
    const u = rand(-50, 50),
      v = rand(-50, 50),
      d = trail(u, v)
    if (d < 1.27) {
      const w = rand(0.14, 0.44)
      dab(
        u,
        v,
        w,
        w * 0.79,
        d < 1.05 ? pick(['#edc269', '#fbd789', '#eec370', '#f3ca77']) : '#b3a52d9e',
      )
    }
  }
  for (let i = 0; i < 148000; i++) {
    if (i % 37000 === 0) await progress(29 + (i / 37000) * 3)
    const u = rand(-50, 50),
      v = rand(-50, 50),
      d = trail(u, v)
    if (d < 1.12 && r() < 0.084) {
      const w = rand(0.09, 0.28)
      dab(u, v + 0.027, w, w * 0.5, '#b98944')
      dab(u, v - 0.021, w, w * 0.5, '#ffebac')
      dab(u, v, w * 0.94, w * 0.45, '#f4d399')
    } else
      dab(
        u,
        v,
        rand(0.022, 0.1),
        rand(0.012, 0.042),
        pick(['#ffffff55', '#683e102b', '#fff88355']),
        rand(-1, 1),
      )
  }
  await progress(41)
  const geometry = new T.PlaneGeometry(size, size, 400, 400)
  geometry.rotateX(-PI / 2)
  const pos = geometry.attributes.position
  const colors = []
  const shade = new T.Color()
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i),
      v = pos.getZ(i)
    pos.setY(i, elevation(u, v))
    // Keep the vertical faces dark between the individual sandstone blocks.
    const steep = elevation(u, v - 0.125) - elevation(u, v + 0.125)
    shade.set(steep > 0.32 ? 0xa56e41 : 0xffffff)
    colors.push(shade.r, shade.g, shade.b)
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  const ground = new T.Mesh(geometry, landscape(texture, true))
  ground.receiveShadow = true
  parent.add(ground)
  function shadow(u, v, w) {
    const g = c.createRadialGradient(u, v, 0, u, v, w)
    g.addColorStop(0, '#3020099e')
    g.addColorStop(1, '#20290000')
    dab(u, v, w, w, g)
  }
  return { ground, shadow }
}

function cliff(parent, ridge) {
  for (let start = -40; start < 40; start += 8) {
    const p = group()
    for (let u = start; u < start + 8; u += 0.41) {
      const v = edge(u, ridge)
      if (ridge.passes.some((x) => Math.abs(u - x) < 4.84)) continue
      const y = elevation(u, v - 0.51)
      for (let j = 0; j < 5; j++) {
        const x = u + rand(-0.13, 0.13),
          z = edge(x, ridge)
        const rock = shape(
          p,
          stone,
          pick(rocks),
          x,
          y - 0.48 - j * 0.44,
          z + 0.18 + j * 0.078,
          rand(0.31, 0.53),
          rand(0.34, 0.58),
          rand(0.29, 0.52),
          0.012,
        )
        rock.rotation.z = rand(-0.66, 0.66)
      }
      // A bright, overhanging turf lip with roots, blades and scattered petals.
      ball(p, 0x588215, u, y - 0.23, v - 0.01, 0.51, 0.23, 0.49)
      ball(p, pick(lime), u, y - 0.101, v - 0.045, 0.51, 0.17, 0.48, 0.009)
      for (let j = 0; j < 4; j++) {
        const x = u + rand(-0.2, 0.2)
        shape(p, blade, pick(lime), x, y - 0.1, v + 0.36, 0.15, rand(0.16, 0.36), 0.14).rotation.x =
          -0.41
        if (j % 2) tuft(p, x, y - 0.026, v + 0.1, rand(0.13, 0.31))
      }
      if (r() < 0.47) bloom(p, u, y + 0.11, v + 0.16, 0.106, pick(flowers))
      if (r() < 0.14) tuft(p, u, y - 1.2, v + 0.71, 0.41)
    }
    if (p.children.length) bake(p, parent)
  }
}

export async function hills(root, progress) {
  const valley = group(root)
  valley.rotation.y = PI / 4
  const { ground, shadow } = await meadow(valley, progress)
  const blocks = [],
    props = []
  const models = new Map()
  function place(make, u, v, scale, height, radius, angle = r() * TAU) {
    if (!models.has(make)) {
      const p = group()
      make(p)
      models.set(make, bake(p, null))
    }
    const [x, z] = toWorld(u, v)
    if (make === pine || make === tree) {
      // Keep foreground treetops below the ring at the fixed 30° pitch.
      const dx = x - hillGate.x,
        dz = z - hillGate.z
      const depth = (dx + dz) * Math.SQRT1_2
      if (Math.hypot(dx, dz) < 2.65) return
      if (depth > 0 && Math.abs(dx - dz) * Math.SQRT1_2 < 3.5) {
        const limit = ((depth - 1.6) * Math.tan(PI / 6)) / height
        if (limit < 0.42) return
        scale = Math.min(scale, limit)
      }
    }
    const obj = models.get(make).clone()
    const y = elevation(u, v)
    obj.position.set(u, y - 0.055, v)
    obj.rotation.y = angle
    obj.scale.setScalar(scale)
    valley.add(obj)
    if (radius) blocks.push({ x, z, rad: radius * scale })
    if (height) props.push({ x, z, obj, rad: radius * scale, height: height * scale, base: y })
    shadow(u, v, scale * (height ? 1.59 : 0.71))
  }
  for (const [i, ridge] of ridges.entries()) {
    await progress(48 + i * 4)
    cliff(valley, ridge)
  }
  await progress(60)
  // Compose the entry clearing around the branching path.
  place(waypost, -8.72, 4.25, 1.04, 3, 0.46, -0.16)
  place(waypost, 4.65, -3.08, 0.96, 3, 0.46, 0.19)
  place(waypost, -5.61, -13.42, 1, 3, 0.46, 0.09)
  for (const [u, v, s, evergreen] of [
    [-14.5, 2.81, 0.89, 1],
    [-11.55, -2.64, 0.72, 0],
    [-6.96, -2.65, 0.74, 1],
    [0.2, 2.98, 0.93, 1],
    [2.34, 3.16, 0.64, 0],
    [5.74, -1.64, 0.77, 1],
    [-13.8, 9.83, 0.78, 0],
    [-1.32, 10.15, 0.77, 0],
    [2.4, 8.42, 0.91, 1],
    [-3.48, -7.66, 0.89, 0],
    [2.41, -8.42, 0.84, 1],
    [-16, -11.96, 1.17, 1],
  ])
    place(evergreen ? pine : tree, u, v, s, evergreen ? 6.78 : 5.78, 0.22)
  for (let i = 0; i < 760; i++) {
    const u = rand(-39, 39),
      v = rand(-41, 38)
    const [x, z] = toWorld(u, v)
    if (
      (u > -16 && u < 6 && v > -9 && v < 12) ||
      trail(u, v) < 2.66 ||
      !hillsidePlantable(x, z) ||
      ridges.some((q) => Math.abs(edge(u, q) - v) < 1.6) ||
      blocks.some((pt) => Math.hypot(x - pt.x, z - pt.z) < 3.52)
    )
      continue
    const evergreen = r() < 0.62
    place(evergreen ? pine : tree, u, v, rand(0.57, 1.18), evergreen ? 6.78 : 5.78, 0.22)
  }
  const blue = (p) => bells(p, true)
  for (const [u, v] of [
    [-11.6, 2.25],
    [-6.4, 1.63],
    [-2.23, 8.3],
    [-13.64, 7.6],
    [-0.32, 3.7],
    [-5.07, -2.72],
    [2.88, 2.25],
  ]) {
    place(bells, u, v, 1.08, 0, 0)
  }
  for (let i = -36; i < 36; i += 6) {
    if ((i + 36) % 12 === 0) await progress(66 + ((i + 36) / 12) * 3)
    for (let j = -36; j < 36; j += 6) {
      const p = group()
      const density = Math.abs(i) < 24 && Math.abs(j) < 24 ? 64 : 23
      for (let n = 0; n < density; n++) {
        const u = i + r() * 6,
          v = j + r() * 6
        const y = elevation(u, v),
          [x, z] = toWorld(u, v)
        if (
          trail(u, v) < rand(1.29, 1.83) ||
          !hillsidePlantable(x, z) ||
          Math.hypot(x - hillGate.x, z - hillGate.z) < 2.11
        )
          continue
        const a = r()
        if (a < 0.029) {
          place(r() < 0.13 ? blue : bells, u, v, rand(0.59, 1.1), 0, 0)
        } else if (a < 0.128) {
          const h = rand(0.44, 0.96)
          crown(p, u, y + h * 0.26, v, h)
          shadow(u, v, h * 1.28)
        } else if (a < 0.18) {
          shape(
            p,
            stone,
            pick([0xccb990, 0xa79e7d, 0xe0c582]),
            u,
            y + 0.083,
            v,
            0.27,
            0.22,
            0.26,
            0.014,
          )
        } else if (a < 0.52) {
          const h = rand(0.21, 0.48)
          tuft(p, u, y, v, h)
          bloom(p, u, y + h * 0.79, v, h * 0.33, pick(flowers))
          shadow(u, v, h * 0.69)
        } else {
          for (let m = 0; m < 4; m++)
            leaf(p, u, y - 0.02, v, m * 1.55, rand(0.12, 0.37), pick(lime))
        }
      }
      if (p.children.length) bake(p, valley, false)
    }
  }
  return {
    root,
    ground,
    blocks,
    props,
    houses: [],
    bounds: hillBounds,
    walkable: hillsideOpen,
    height: hillHeight,
    paceScale: hillPace,
    gate: hillGate,
    name: '射手村北部小山',
    subtitle: 'NORTHERN HILLS',
    spawn: [0.5, 15.25],
  }
}
