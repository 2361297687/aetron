import * as T from 'three'
import { group, bake, ball, box, cyl, shape, PI } from '../art.js'

// The grip sits in the rig's right fist. The blade runs along local +Z.
export function shortKnife(elbow) {
  const parts = group()
  const gold = 0xf3ae38
  const handle = group(parts)
  handle.rotation.x = PI / 2
  cyl(handle, 0x643522, 0, 0, 0, 1.75, 1.93, 13, 12, 0.42)
  for (let i = -2; i <= 2; i++) cyl(handle, 0xb96331, 0, i * 2.2, 0, 1.93, 1.93, 0.8)
  ball(handle, gold, 0, -6.7, 0, 2.6, 1.9, 2.6, 0.5)
  box(parts, gold, 0, 0, 6, 3.4, 12, 2.65, 0.5)
  for (const sign of [-1, 1]) {
    ball(parts, gold, 0, sign * 5.8, 6.3, 1.94, 2.18, 1.94, 0.4)
    ball(parts, 0x258fbb, sign * 1.74, 0, 6.1, 1.04, 1.93, 1.51, 0.25)
  }
  // Faceted bevels, a thick spine, and a pointed, slightly upswept tip.
  const vertices = [],
    colors = [],
    indices = []
  const rings = [
    [7, 0, 4.2, 1.38],
    [13, 0, 4.4, 1.46],
    [26, 0.6, 3.56, 1.12],
    [33, 1.8, 2.3, 0.73],
    [40, 4, 0.04, 0.04],
  ]
  for (const sign of [-1, 1]) {
    const start = colors.length
    for (const [z, y, r, thick] of rings) {
      vertices.push(
        0,
        y - r,
        z,
        sign * thick,
        y - r * 0.32,
        z,
        sign * thick * 0.8,
        y + r * 0.69,
        z,
        0,
        y + r,
        z,
      )
      colors.push(0xffffff, 0xc5e6fb, 0x6391b3, 0xe4f4ff)
    }
    for (let j = 0; j < rings.length - 1; j++)
      for (let i = 0; i < 3; i++) {
        const k = start + j * 4 + i
        const faces = [k, k + 1, k + 4, k + 1, k + 5, k + 4]
        indices.push(...(sign > 0 ? faces : faces.reverse()))
      }
  }
  const blade = new T.BufferGeometry()
  blade.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  blade.setIndex(indices)
  blade.computeVertexNormals()
  shape(parts, blade, (_, i) => colors[i], 0, 0, 0, 1, 1, 1, 0.43)
  const item = bake(parts, elbow, false)
  item.name = 'knife'
  item.position.set(-0.4, -10.2, 1.95)
  return item
}

// Record the blade's actual edge in player space, so the trail follows the
// hand through turns and different frame rates without tracing player motion.
export function bladeTrail(root, knife) {
  const length = 10
  const points = new T.BufferAttribute(new Float32Array(length * 6), 3)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', points)
  const index = []
  for (let i = 0; i < length - 1; i++) {
    const j = i * 2
    index.push(j, j + 1, j + 2, j + 1, j + 3, j + 2)
  }
  geometry.setIndex(index)
  const material = new T.MeshBasicMaterial({
    color: 0xccf8ff,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 3
  root.add(mesh)
  const local = new T.Matrix4(),
    tip = new T.Vector3(),
    heel = new T.Vector3()
  let samples = []
  return function trace(time, active) {
    mesh.visible = false
    if (!active) {
      samples = []
      return
    }
    if (samples.at(-1)?.time !== time) {
      knife.updateWorldMatrix(true, false)
      local.copy(root.matrixWorld).invert().multiply(knife.matrixWorld)
      samples.push({
        time,
        tip: tip.set(0, 4, 40).applyMatrix4(local).clone(),
        heel: heel.set(0, 0, 23).applyMatrix4(local).clone(),
      })
    }
    while (samples.length > length || samples[0].time < time - 0.13) samples.shift()
    if (samples.length < 2) return
    samples.forEach((p, i) => {
      const q = heel.copy(p.tip).lerp(p.heel, (i + 1) / samples.length)
      points.setXYZ(i * 2, p.tip.x, p.tip.y, p.tip.z)
      points.setXYZ(i * 2 + 1, q.x, q.y, q.z)
    })
    points.needsUpdate = true
    geometry.setDrawRange(0, (samples.length - 1) * 6)
    material.opacity = 0.58
    mesh.visible = true
  }
}
