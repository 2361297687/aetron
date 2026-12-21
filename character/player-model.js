import * as T from 'three'
import { legSegment } from './footing.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import inkFull from './ink-full.glb?url'
import { PI, TAU, sin, cos, group, shape, bake, box, tube } from '../art.js'

// Keep a pristine bind pose. The world and the wardrobe share GPU resources,
// but each needs independent joints, equipment visibility and eyelids.
export async function loadCharacter() {
  const { scene } = await new GLTFLoader().loadAsync(inkFull)
  return scene
}

const round = new T.SphereGeometry(1, 14, 10)

function oval(p, c, x, y, z, rx, ry, rz, ink = 0) {
  return shape(p, round, c, x, y, z, rx, ry, rz, ink)
}

// Weld normals across the seam of each garment.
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

// Garment cross sections: height, half width, half depth, forward offset.
function section(p, c, sections, ink = 0.55, exponent = 1, modify = null, sides = 28) {
  const g = surface(sides, sections.length - 1, (a, t) => {
    const [y, w, d, z = 0] = sections[Math.round(t * (sections.length - 1))]
    const point = [w * signedPower(sin(a), exponent), y, z + d * signedPower(cos(a), exponent)]
    return modify ? modify(point, a, t) : point
  })
  return shape(p, g, c, 0, 0, 0, 1, 1, 1, ink)
}

const red = 0xe44124,
  gold = 0xffb930,
  cream = 0xffebaa,
  navy = 0x34487c,
  leather = 0x713521,
  indigo = 0x202d56

function tunic(p) {
  section(
    p,
    (v) => (v.y < 5.5 ? 0xb42c16 : v.y < 6.35 ? gold : red),
    [
      [3.96, 0.1, 0.1],
      [4.11, 9.33, 9.5],
      [5.44, 9.38, 9.55],
      [5.62, 9.35, 9.5],
      [6.25, 9.28, 9.49],
      [6.45, 9.25, 9.47],
      [8, 9.18, 9.52, 0.42],
      [12, 8.82, 8.4, 0.35],
      [16.5, 9.53, 7.57],
      [18, 9.48, 6.53],
      [19.7, 7.87, 5.4],
      [20.65, 4.49, 4],
      [20.7, 0.1, 0.1],
    ],
    0.38,
    0.93,
  )
  // Fold the gold collar into a point at the chest.
  section(
    p,
    (v) => (v.y < 16 ? 0xf4901b : gold),
    [
      [16.7, 4.9, 4.5],
      [17.2, 8.6, 7.6],
      [18.5, 8.22, 7.38],
      [19.3, 7.9, 7.1],
      [20.37, 6.74, 5.8],
      [21.16, 6.26, 5.46],
      [21.35, 3.5, 3.5],
    ],
    0.29,
    1,
    ([x, y, z], a, t) => {
      const fold = Math.max(0, cos(a)) ** 6 * (1 - t)
      return [x, y - fold * 4.8, z + fold * 2.32]
    },
  )
  for (const s of [-1, 1]) {
    tube(
      p,
      cream,
      [
        [s * 5.9, 18.85, 4.94],
        [s * 3.7, 17.48, 7.22],
        [0, 14.2, 8.98],
      ],
      0.33,
    )
  }
  const clasp = group(p, 0, 12.95, 9.16)
  clasp.rotation.set(0.22, 0, PI / 4)
  box(clasp, leather, 0, 0, 0, 3.76, 3.76, 0.8, 0.22)
  box(clasp, gold, 0, 0, 0.5, 3.18, 3.18, 0.54)
  box(clasp, 0x30afaa, 0, 0, 0.87, 1.88, 1.88, 0.4)
}

function sleeve(p) {
  section(
    p,
    (v) => (v.y < -7.8 ? 0xa73018 : v.y < -6.6 ? cream : red),
    [
      [-8.48, 3.5, 3.55],
      [-8.38, 4.68, 4.77],
      [-7.92, 4.79, 4.86],
      [-7.76, 4.79, 4.85],
      [-6.73, 4.63, 4.78],
      [-6.55, 4.55, 4.68],
      [-4.1, 4.51, 4.64],
      [-0.5, 4.88, 4.99],
      [2.21, 4.12, 4.41],
      [3.82, 2.63, 2.91],
      [4.42, 0.1, 0.1],
    ],
    0.35,
  )
}

function trailBelt(p) {
  section(
    p,
    (v) => (v.y > 2 ? leather : navy),
    [
      [-5.2, 0.1, 0.1],
      [-4.85, 5.72, 5.94],
      [-3, 8.78, 7.58],
      [0, 9.41, 7.89],
      [1.94, 9.37, 7.72],
      [2.15, 9.54, 7.89],
      [5.42, 9.05, 7.71],
      [5.84, 8.76, 7.52],
      [6, 0.1, 0.1],
    ],
    0.34,
    0.84,
  )
  for (const s of [-1, 1]) {
    box(p, 0xa55125, s * 5.2, 3.41, 6.82, 1.38, 3.81, 1.44, 0.16).rotation.y = s * 0.42
    oval(p, gold, s * 5.35, 3.56, 7.46, 0.39, 0.4, 0.34)
  }
  box(p, gold, 0, 3.28, 8.01, 5.54, 3.61, 1.04, 0.27)
  box(p, leather, 0, 3.28, 8.61, 3.52, 1.91, 0.32)
  box(p, gold, 1.52, 3.28, 8.89, 2.79, 0.59, 0.39)
}

function trailLeg(p, s) {
  section(
    p,
    (v) => (v.y < -16 ? indigo : v.y < -15 ? gold : v.y < -13.5 ? indigo : navy),
    [
      [-16.74, 0.1, 0.1],
      [-16.65, 6.32, 7.69],
      [-16.17, 6.5, 7.82],
      [-15.91, 6.51, 7.82],
      [-15.19, 6.47, 7.81],
      [-14.92, 6.47, 7.81],
      [-13.6, 6.32, 7.78],
      [-13.35, 6.02, 7.51],
      [-10.21, 6.1, 7.72],
      [-6.8, 5.71, 7.94],
      [-3, 5.39, 8.29],
      [0.31, 5.08, 8.43],
      [2, 0.1, 0.1],
    ],
    0.39,
    0.85,
  )
  const pocket = group(p, s * 5.37, -8.18, 2.68)
  pocket.rotation.y = s * 1.24
  box(pocket, indigo, 0, 0, 0, 6.82, 6.62, 1.68, 0.2)
  box(pocket, 0x52669b, 0, 2, 0.68, 7.18, 2.45, 1.14, 0.2)
  oval(pocket, gold, 0, 1.88, 1.42, 0.58, 0.58, 0.32)
}

// Pin the equipped shorts to the waist and bend the hem with the knee.
// Both outline and shaded mesh share these vertex attributes.
function bendSection(part, pivotY, weight) {
  const { position, normal } = part.children[0].geometry.attributes
  const source = position.clone(),
    direction = normal.clone(),
    v = new T.Vector3(),
    q = new T.Quaternion()
  const weights = Array.from({ length: position.count }, (_, i) => weight(position.getY(i)))
  return (rotation) => {
    for (let i = 0; i < position.count; i++) {
      if (!weights[i]) continue
      q.identity().slerp(rotation, weights[i])
      v.fromBufferAttribute(source, i)
      v.y -= pivotY
      v.applyQuaternion(q)
      position.setXYZ(i, v.x, v.y + pivotY, v.z)
      v.fromBufferAttribute(direction, i).applyQuaternion(q)
      normal.setXYZ(i, v.x, v.y, v.z)
    }
    position.needsUpdate = normal.needsUpdate = true
  }
}

// Expand the back faces in bind space so the outline follows every joint.
const ink = new T.MeshBasicMaterial({ color: 0x38242d, side: T.BackSide })
ink.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace(
    '#include <begin_vertex>',
    'vec3 transformed = position + normal * 0.29;',
  )
}

export function makeBody(root, template) {
  const rig = clone(template)
  root.add(rig)
  const node = (name) => rig.getObjectByName(name)
  const hips = node('hips'),
    belt = node('waist'),
    chest = node('chest'),
    head = node('head')
  const face = node('face')
  face.material = face.material.clone()
  face.material.map = face.material.map.clone()
  face.material.map.anisotropy = 4
  face.material.map.needsUpdate = true
  // A little fill keeps the eyes readable beneath the fringe at 30 degrees.
  face.material.color.multiplyScalar(1.14)
  function setExpression(frame) {
    face.material.map.offset.set((frame % 3) / 3, Math.floor(frame / 3) / 4)
  }
  for (const mesh of rig.children) {
    if (!mesh.isSkinnedMesh) continue
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    if (mesh.name === 'drawstring') continue
    const edge = new T.SkinnedMesh(mesh.geometry, ink)
    edge.bind(mesh.skeleton, mesh.bindMatrix)
    edge.frustumCulled = false
    mesh.add(edge)
  }

  function part(parent, name, build) {
    const p = group()
    build(p)
    const mesh = bake(p, parent, false)
    mesh.name = name
    return mesh
  }
  const shirt = part(chest, 'tunic', tunic)
  shirt.scale.set(1.02, 0.844, 0.886)
  const band = part(belt, 'belt', trailBelt)
  band.scale.set(1.05, 1, 1.06)
  const limbs = [-1, 1].map((s) => {
    const side = s < 0 ? 'R' : 'L'
    const shoulder = node('shoulder' + side),
      elbow = node('elbow' + side)
    const hip = node('hip' + side),
      knee = node('knee' + side),
      ankle = node('ankle' + side)
    const cuff = part(shoulder, 'sleeve', sleeve)
    cuff.scale.set(0.96, 0.89, 0.92)
    const shorts = part(hip, 'shorts', (p) => trailLeg(p, s))
    const counter = new T.Quaternion()
    const cloth = bendSection(shorts, 0, (y) => smooth((y + 8) / 8))
    const hem = bendSection(shorts, -legSegment, (y) => 0.32 * smooth((-y - 8) / 4.8))
    return {
      s,
      shoulder,
      elbow,
      hip,
      knee,
      ankle,
      cuff,
      shorts,
      deform() {
        if (!shorts.visible) return
        cloth(counter.copy(hip.quaternion).invert())
        hem(knee.quaternion)
      },
    }
  })
  function dress(top, bottom) {
    shirt.visible = top
    band.visible = bottom
    node('baseShorts').visible = node('drawstring').visible = !bottom
    for (const limb of limbs) {
      limb.cuff.visible = top
      limb.shorts.visible = bottom
    }
  }
  dress(false, false)
  return { hips, belt, chest, head, setExpression, limbs, dress }
}
