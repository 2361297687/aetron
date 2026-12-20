// Character proportions are in sculpt units (the whole figure is about 100 high).
// +Y points up, +Z points out of the face. All the body sections have closed backs.
import * as T from 'three'
import { PI, TAU, sin, cos, group, shape, bake, tube } from './art.js'

const skin = 0xffdba2,
  peach = 0xf4ad70,
  white = 0xfffdf7,
  ice = 0xb9daff,
  stripe = 0x7d98c6,
  seam = 0x45577b
const round = new T.SphereGeometry(1, 14, 10)

function oval(p, c, x, y, z, rx, ry, rz, ink = 0) {
  return shape(p, round, c, x, y, z, rx, ry, rz, ink)
}

// Weld normals across the UV seam. Keeping the UV vertices separate lets the
// face wrap around both cheeks without projecting the eyes onto the back.
function surface(sides, rows, at) {
  const pos = [],
    idx = []
  const pitch = sides + 1
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= sides; i++) {
      pos.push(...at((i / sides - 0.5) * TAU, j / rows))
      if (i === sides || j === rows) continue
      const k = j * pitch + i
      idx.push(k, k + 1, k + pitch, k + 1, k + pitch + 1, k + pitch)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const normals = geo.attributes.normal,
    n = new T.Vector3(),
    other = n.clone()
  for (let i = 0; i <= rows * pitch; i += pitch) {
    n.fromBufferAttribute(normals, i)
      .add(other.fromBufferAttribute(normals, i + sides))
      .normalize()
    for (const j of [i, i + sides]) normals.setXYZ(j, n.x, n.y, n.z)
  }
  return geo
}
const saturate = (u) => Math.max(0, Math.min(1, u))
const smooth = (u) => {
  u = saturate(u)
  return u * u * (3 - 2 * u)
}
const signedPower = (x, n) => Math.sign(x) * Math.abs(x) ** n

// Cross sections: height, half width, half depth, optional forward offset.
// A separate depth profile shapes the heel, instep, calves, belly and nape.
function section(p, c, sections, ink = 0.55, exponent = 1, modify = null, sides = 28) {
  const g = surface(sides, sections.length - 1, (a, t) => {
    const [y, w, d, z = 0] = sections[Math.round(t * (sections.length - 1))]
    const point = [w * signedPower(sin(a), exponent), y, z + d * signedPower(cos(a), exponent)]
    return modify ? modify(point, a, t) : point
  })
  return shape(p, g, c, 0, 0, 0, 1, 1, 1, ink)
}

const skull = [
  [-25, 0.01, 0.01, 6],
  [-24, 7, 10, 6],
  [-22, 13.6, 15.6, 5],
  [-19, 19.5, 19.4, 3.15],
  [-15, 23.5, 21.7, 1.6],
  [-11, 25, 23.2, 0.7],
  [-5, 25.25, 24.15, -0.06],
  [2, 25, 24.6, -0.45],
  [9, 24.2, 23.8, -1],
  [15, 21.6, 21.2, -1.35],
  [20, 17.25, 16.8, -1.55],
  [23, 11, 10.9, -1.6],
  [24.6, 5.1, 5.3, -1.6],
  [25, 0.01, 0.01, -1.6],
]
function skullPoint(theta, y) {
  let i = 1
  while (i < skull.length - 1 && skull[i][0] < y) i++
  const a = skull[i - 1],
    b = skull[i],
    t = (y - a[0]) / (b[0] - a[0])
  function interp(k) {
    const prev = skull[Math.max(0, i - 2)],
      next = skull[Math.min(i + 1, skull.length - 1)]
    const m = (b[k] - prev[k]) / (b[0] - prev[0]),
      n = (next[k] - a[k]) / (next[0] - a[0])
    return T.MathUtils.lerp(a[k], b[k], smooth(t)) + t * (1 - t) * (b[0] - a[0]) * (m * (1 - t) - n * t)
  }
  const x = interp(1) * sin(theta)
  const z = interp(3) + interp(2) * signedPower(cos(theta), 0.86)
  return [x, y, z]
}

function headSurface(p) {
  const sides = 86,
    rows = 58
  const g = surface(sides, rows, (a, t) => {
    const [x, y, z] = skullPoint(a, 50 * t - 25)
    // A soft bridge and tip, recessed sockets and a slight lower lip in profile.
    function bulge(cx, cy, w, h) {
      return Math.exp(-(((Math.abs(x) - cx) / w) ** 2 + ((y - cy) / h) ** 2))
    }
    const relief =
      1.78 * bulge(0, -11, 2.15, 1.82) +
      0.85 * bulge(0, -8, 1.8, 3.8) -
      0.54 * bulge(10, -6.6, 5.2, 3.4) +
      0.51 * bulge(0, -17, 4.1, 1.3)
    return [x, y, z + Math.max(0, cos(a)) * relief]
  })
  // Parameterize the artwork by longitude, not a flat screen-space plane.
  const uv = []
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= sides; i++) uv.push(0.5 + ((i / sides - 0.5) * TAU) / 2.5, j / rows)
  shape(p, g, 0xffffff, 0, 0, 0, 1, 1, 1, 1.03)
  return new T.Float32BufferAttribute(uv, 2)
}

// Painted directly on the head, including upper-lid shadows and iris glints.
// The two expressions share a mesh; blinking only swaps the paint.
function portrait(closed) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')
  c.translate(256, 256)
  c.scale(512 / 62.5, 512 / 50)
  function path(color, d) {
    c.fillStyle = color
    c.fill(new Path2D(d))
  }
  function ellipse(color, x, y, w, h) {
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, TAU)
    c.fillStyle = color
    c.fill()
  }
  function gradient(y1, y2, ...colors) {
    const g = c.createLinearGradient(0, y1, 0, y2)
    colors.forEach((col, j) => g.addColorStop(j / (colors.length - 1), col))
    return g
  }
  c.fillStyle = gradient(-16, 25, '#edaa6a', '#ffdfab', '#ffe3b7', '#ffd098', '#f7b982')
  c.fillRect(-32, -26, 64, 52)
  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1.055)
    c.translate(0, -0.31)
    const cheek = c.createRadialGradient(16, 12, 0, 16, 12, 6.2)
    cheek.addColorStop(0, '#ff9779ba')
    cheek.addColorStop(1, '#ff966600')
    ellipse(cheek, 16, 12, 6.3, 3.55)
    // Strong tapered brows, lower at the bridge.
    path(
      '#281f21',
      'M 2.95 1.85 Q 2.75 .15 4 -.56 C 9 -2.35 14 -4.2 20.6 -.26 Q 16.8 -1.3 12.2 .09 L 5.4 2.8 Q 3.1 3.2 2.95 1.85',
    )
    if (closed) {
      path('#352527', 'M 4.7 8.2 Q 11 10.4 18.8 7.2 Q 17.8 9.9 11.8 10.1 Q 6.4 10.5 4.7 8.2')
    } else {
      const eye = new Path2D(
        'M 4.53 5.8 Q 10.42 2.8 18.86 4.3 Q 19.1 9.75 15.84 11.59 Q 10.5 13.74 5.41 11.36 Q 4.12 9.72 4.53 5.8',
      )
      c.save()
      c.clip(eye)
      c.fillStyle = gradient(4.4, 10, '#8e8179', '#f6f6ec', '#ffffff')
      c.fillRect(2, 2, 20, 14)
      ellipse('#261d1b', 10.64, 7.73, 5.08, 5.53)
      ellipse(gradient(4, 12.6, '#111722', '#354233', '#8bb586', '#e1bd5c'), 10.65, 7.47, 4.24, 4.99)
      ellipse('#1b181d', 10.26, 6.91, 2.53, 3.78)
      ellipse('#fff7a1', 11.53, 11, 0.88, 0.45)
      ellipse('white', 10.56 - 1.72 * s, 6.22, 1.45, 1.41)
      ellipse('#fffbdd', 10.54 + 2.18 * s, 9.64, 0.6, 0.55)
      c.restore()
      path(
        '#1e191e',
        'M 3.48 5.85 Q 10.6 1.33 20.97 3.97 L 19.37 5.23 Q 19.07 10.04 16.45 11.27 Q 18.43 8.01 17.87 5.08 Q 10.76 4.41 4.95 6.76 L 4.65 9.41 Z',
      )
      path('#7a4533', 'M 5.2 11.08 Q 11.2 13.44 16.08 11.26 Q 11.51 14.42 5.2 11.08')
    }
    c.restore()
  }
  path('#c07c54', 'M -1.1 11.75 Q .2 12.66 1.36 11.38 Q 1 13.79 -1.1 11.75')
  path('#64372e', 'M -2.33 16 Q -.73 15.33 2.5 15.99 Q .21 17.44 -2.21 16')
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function hairline(a) {
  const u = Math.abs(a)
  const temples = smooth((u - 0.786) / 0.254)
  const edge = 9.25 + 3.1 * sin(u * 3.6) - 1.28 * Math.exp(-35 * u * u)
  const fades = -3.3 - 6.55 * Math.exp(-((u - 1.161) ** 2) / 0.013) - 13.2 * smooth((u - 1.45) / 0.75)
  return (
    T.MathUtils.lerp(edge, fades, temples) + 0.43 * sin(23 * a) + 0.32 * cos(48 * a) + 0.28 * sin(81 * a)
  )
}

function buzzCut(p) {
  const cols = [0x39363d, 0x53515a, 0x65646d, 0x797982, 0x878893, 0x9495a0]
  const sides = 112
  const g = surface(sides, 34, (a, t) => {
    const edge = hairline(a)
    const h = saturate((t - 0.055) / 0.945)
    const y = edge + (25 - edge) * sin((h * PI) / 2)
    const [x, , z] = skullPoint(a, y)
    const fuzzy =
      0.33 * sin(a * 39 + 1.53 * cos(28 * t)) + 0.21 * sin(53 * a + 23 * t) + 0.15 * sin(a * 77)
    const size = smooth(t / 0.055)
    const amount = (1.6 + fuzzy) * size - 0.24
    const w = 1 + amount / 24
    return [
      x * w,
      y +
        size * (1.12 + fuzzy * smooth((25 - y) / 6)) * smooth((y - 6) / 16) -
        smooth((t - 0.014) / 0.03) * 0.22,
      (z + 1) * w - 1,
    ]
  })
  const tone = (v, i) => {
    const a = TAU * ((i % (sides + 1)) / sides - 0.5)
    const level =
      (v.y + 10) / 8.2 +
      0.37 * sin(27 * a + 0.65 * v.y) +
      0.23 * cos(62 * a - 0.94 * v.y) +
      0.15 * cos(42 * a)
    return cols[i < (sides + 1) * 2 ? 0 : Math.min(5, Math.max(1, Math.round(level)))]
  }
  shape(p, g, tone, 0, 0, 0, 1, 1, 1, 0.966)
}

function makeHead(parent) {
  const base = group(),
    face = group()
  const uv = headSurface(face)
  const head = bake(face, parent, false)
  const eyes = [portrait(false), portrait(true)]
  const mesh = head.children[0]
  mesh.geometry.setAttribute('uv', uv)
  // Retain the village brush shader on the face, with a private texture.
  const paint = mesh.material
  mesh.material = paint.clone()
  mesh.material.onBeforeCompile = paint.onBeforeCompile
  mesh.material.map = eyes[0]
  buzzCut(base)
  for (const s of [-1, 1]) {
    const ear = group(base, 25.32 * s, -8.6, 0.48)
    ear.rotation.y = s * 0.61
    oval(ear, skin, 0, 0, 0, 4.38, 5.85, 2.75, 0.72)
    oval(ear, peach, 0.27 * s, -0.33, 2, 2.74, 3.7, 0.89)
    tube(
      ear,
      0xc7754e,
      [
        [1.76 * s, 0.12, 2.64],
        [1.22 * s, 1.73, 2.61],
        [-0.16 * s, 1.74, 2.74],
        [-1.21 * s, 0.16, 2.86],
      ],
      0.43,
    )
    oval(ear, skin, -1.19 * s, -1.55, 2.63, 1.23, 1.58, 0.6)
  }
  bake(base, head, false)
  return {
    head,
    blink(closed) {
      mesh.material.map = eyes[closed ? 1 : 0]
    },
  }
}

// The shirt, neck and yoke turn with the ribcage. Its curved neckline and
// piping continue over the shoulders onto the back.
function torso(p) {
  section(
    p,
    skin,
    [
      [6, 0.1, 0.1],
      [7, 7.77, 6],
      [11, 8.7, 6.45],
      [13.65, 9.3, 6.51],
      [15.8, 7.7, 5.53],
      [16.85, 4.26, 4.66],
      [22, 4.1, 4.6],
      [23, 0.1, 0.1],
    ],
    0.49,
  )
  const fabric = [
    [3, 8.5, 7.88],
    [4.3, 9.42, 8.19, 0.25],
    [6, 9.36, 8.07, 0.36],
    [7.55, 8.98, 7.87, 0.48],
    [10, 9.38, 8.18, 0.4],
    [13, 9.75, 7.73, 0.29],
    [14.8, 9.5, 7.1, 0.09],
    [16.05, 7.74, 5.85],
    [16.93, 5.3, 5.15],
  ]
  function neckline([x, y, z], a) {
    const front = cos(a) > 0
    const dip = (front ? 4.9 : 2.83) * cos(a) ** 4
    const down = dip * saturate((y - 7.55) / 9.38)
    return [x, y - down, z + (front ? 0.47 : -0.35) * down]
  }
  section(p, white, fabric, 0.55, 0.89, neckline, 48)
  for (const s of [-1, 1]) {
    const edging = []
    for (let i = 0; i <= 18; i++) {
      const a = PI * (i / 18 - 0.5) + (s > 0 ? 0 : PI)
      const [x, y, z] = neckline(
        [5.3 * signedPower(sin(a), 0.89), 16.94, 5.15 * signedPower(cos(a), 0.89)],
        a,
      )
      edging.push([x, y, z])
    }
    tube(p, stripe, edging, 0.638)
    tube(
      p,
      seam,
      edging.map(([x, y, z]) => [x, y + 0.28, z]),
      0.23,
    )
    // Narrow blue seams on both sides of the white vest.
    for (const side of [-1, 1]) {
      const pts = fabric.slice(0, 8).map(([, w, d, offset = 0], i) => {
        const a = 0.647 - (0.045 * i) / 7
        return neckline(
          [s * w * sin(a) ** 0.89, fabric[i][0], offset + side * (d * cos(a) ** 0.89 + 0.086)],
          side > 0 ? a : PI - a,
        )
      })
      tube(p, ice, pts, 0.506)
    }
  }
}
function waistband(p) {
  section(
    p,
    0xe9f7ff,
    [
      [-4, 0.1, 0.1],
      [-3.65, 7, 6],
      [-2, 9.61, 8.15],
      [0.5, 10, 8.19],
      [3.4, 9.57, 7.86],
      [3.67, 0.1, 0.1],
    ],
    0.4,
    0.83,
  )
  section(
    p,
    seam,
    [
      [2.35, 0.1, 0.1],
      [2.5, 10, 8.47],
      [3, 10.28, 8.56],
      [4.01, 10.14, 8.55],
      [4.3, 9.78, 8.44],
      [4.36, 0.1, 0.1],
    ],
    0.34,
    0.85,
  )
  section(
    p,
    stripe,
    [
      [3.1, 10.32, 8.64],
      [3.87, 10.31, 8.65],
    ],
    0,
    0.85,
  )
  for (const s of [-1, 1]) {
    tube(
      p,
      white,
      [
        [0, 3.4, 8.7],
        [s * 1.37, 2.08, 8.68],
        [s * 1.63, 1.36, 8.57],
        [s * 1.44, 0.81, 8.44],
      ],
      0.275,
    )
  }
  oval(p, white, 0, 3.36, 8.64, 0.71, 0.7, 0.47)
}
function thigh(p, s) {
  section(
    p,
    skin,
    [
      [-15, 0.2, 0.2],
      [-14.4, 2.92, 2.86],
      [-12.6, 3.27, 3.32],
      [-10.7, 3.58, 3.68],
      [-6.2, 4.21, 4.57],
      [-3.5, 4.36, 4.65],
      [-1, 0.1, 0.1],
    ],
    0.48,
  )
  const shorts = [
    [-7.33, 0.1, 0.12],
    [-7.21, 5.01, 6.75],
    [-6.68, 5.48, 7.03],
    [-5.91, 5.55, 7.15],
    [-4.3, 5.48, 7.67],
    [-1.7, 5.32, 7.91],
    [0.2, 5.26, 7.84],
    [1.35, 4.85, 6.93],
    [1.72, 3.6, 4.7],
    [1.83, 0.1, 0.1],
  ]
  section(
    p,
    (v, i) => {
      const a = TAU * ((i % 41) / 40 - 0.5)
      if (v.y < -6.89) return seam
      if (v.y < -6.42 || Math.abs(a - (s * PI) / 2) < 0.34) return stripe
      return Math.abs(a - (s * PI) / 2) < 0.55 ? ice : 0xe9f7ff
    },
    shorts,
    0.58,
    0.78,
    null,
    40,
  )
}
function calf(p) {
  section(
    p,
    skin,
    [
      [-13.42, 0.3, 0.3],
      [-13, 2.64, 2.65],
      [-11.54, 3.09, 3.08],
      [-9.18, 2.84, 3.1, -0.16],
      [-6.36, 3.19, 3.68, -0.46],
      [-4.78, 3.32, 3.81, -0.52],
      [-2.01, 3.26, 3.51, -0.27],
      [0.55, 3.17, 3.26],
      [2, 2.88, 2.54],
      [2.7, 0.1, 0.1],
    ],
    0.34,
  )
}
function foot(p, s) {
  // Flattened sole, rounded heel and a higher instep tapering towards the toes.
  section(
    p,
    skin,
    [
      [-4.19, 0.07, 0.07, 2.11],
      [-4.13, 3.74, 6.6, 2.32],
      [-3.53, 4.18, 7.41, 2.73],
      [-2.11, 4.04, 7.55, 2.82],
      [-1, 3.7, 6.21, 1.9],
      [0.18, 3.44, 5.08, 1.26],
      [1.33, 3.04, 3.54, 0.34],
      [2.35, 2.62, 2.73],
      [2.67, 0.01, 0.01],
    ],
    0.625,
    0.81,
    ([x, y, z]) => [x - s * 0.34 * smooth((z - 2) / 5), y, z],
  )
  for (let j = 0; j < 4; j++) {
    const rx = j === 0 ? 1.69 : 1.29 - 0.092 * j
    oval(
      p,
      skin,
      s * [-2.41, -0.07, 1.76, 3.02][j],
      -2.87,
      9.61 - 0.2 * j * j,
      rx,
      1.29 - j * 0.045,
      1.74 - 0.12 * j,
      0.18,
    )
  }
}
function upperArm(p) {
  section(
    p,
    skin,
    [
      [-12.5, 0.1, 0.1],
      [-12.12, 2.54, 2.64],
      [-10.3, 3.07, 3.33],
      [-8, 3.3, 3.47, 0.11],
      [-4.97, 3.71, 3.69, 0.23],
      [-2, 3.86, 4.02],
      [0.3, 4, 4.19],
      [2.16, 3.45, 3.73],
      [3.33, 2.16, 2.48],
      [3.78, 0.1, 0.1],
    ],
    0.62,
  )
}
function forearm(p, s) {
  section(
    p,
    skin,
    [
      [-10.56, 0.01, 0.01],
      [-9.57, 2.93, 2.71],
      [-7.9, 2.97, 2.89],
      [-5.68, 3.41, 3.34],
      [-3.46, 3.65, 3.58],
      [-1, 3.32, 3.34],
      [1, 2.87, 2.95],
      [1.95, 1.84, 1.89],
      [2.19, 0.01, 0.01],
    ],
    0.48,
  )
  // Rounded clenched fingers, knuckles and an inward wrapping thumb.
  const hand = group(p, 0, -10.51, 0.32)
  hand.rotation.y = 0.16 * s
  hand.rotation.z = 0.14 * s
  section(
    hand,
    skin,
    [
      [-4.66, 0.1, 0.1, 0.25],
      [-4.21, 2.93, 3.35, 0.29],
      [-2.83, 3.98, 4.13, 0.22],
      [-0.36, 4.21, 4.52],
      [1.76, 3.88, 4.12],
      [3.08, 2.87, 3.18],
      [3.19, 0.1, 0.1],
    ],
    0.651,
    0.8,
  )
  for (let i = 0; i < 3; i++) oval(hand, skin, -0.38 * s, -3, 2.51 - i * 2.27, 3.45, 1.93, 1.75, 0.14)
  oval(hand, skin, -2.73 * s, -0.7, 2.41, 2.1, 2.78, 2.68, 0.24).rotation.z = 0.72 * s
}
export const legSegment = 12.38

export function makeBody(root) {
  function part(parent, name, f, x = 0, y = 0) {
    const p = group()
    f(p)
    const mesh = bake(p, parent, false)
    mesh.name = name
    mesh.position.set(x, y, 0)
    return mesh
  }
  const hips = group(root)
  const belt = part(hips, 'waist', waistband)
  const chest = part(hips, 'chest', torso)
  const { head, blink } = makeHead(chest)
  head.name = 'head'
  const limbs = [-1, 1].map((s) => {
    const shoulder = part(chest, 'shoulder', upperArm, s * 9.49, 13.01)
    const elbow = part(shoulder, 'elbow', (p) => forearm(p, s), 0, -10.43)
    const hip = part(hips, 'hip', (p) => thigh(p, s), s * 5.17)
    const knee = part(hip, 'knee', calf, 0, -legSegment)
    const ankle = part(knee, 'ankle', (p) => foot(p, s), 0, -legSegment)
    return { s, shoulder, elbow, hip, knee, ankle }
  })
  return { hips, belt, chest, head, blink, limbs }
}
