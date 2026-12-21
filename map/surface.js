import * as T from 'three'
import { receiveFootsteps } from '../character/shadow.js'

// One high frequency brush layer for both landscapes. Its channels contain
// small grass strokes and dry sand grain, independent of the large map UVs.
function brushTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')
  let seed = 2411
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 8200; i++) {
    const x = 512 * rng(),
      y = 512 * rng()
    const angle = rng() * Math.PI
    const length = rng() ** 2 * 9 + 1.6
    const bright = rng() > 0.49
    ctx.fillStyle = bright ? '#ff808074' : '#00808058'
    for (let j = 0; j < 3; j++) {
      const a = angle + j * 0.43
      ctx.beginPath()
      ctx.ellipse(
        x + Math.sin(a) * length,
        y - Math.cos(a) * length,
        1.36,
        length,
        a,
        0,
        Math.PI * 2,
      )
      ctx.fill()
    }
  }
  const pixels = ctx.getImageData(0, 0, 512, 512)
  for (let i = 1; i < pixels.data.length; i += 4)
    pixels.data[i] = Math.round(128 + (rng() - rng()) * 119)
  ctx.putImageData(pixels, 0, 0)
  const t = new T.CanvasTexture(canvas)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  return t
}

const brush = brushTexture()
export function landscape(map, vertexColors = false) {
  map.anisotropy = 8
  const material = new T.MeshLambertMaterial({ map, vertexColors })
  material.onBeforeCompile = (shader) => {
    receiveFootsteps(shader)
    shader.uniforms.brush = { value: brush }
    shader.fragmentShader =
      'uniform sampler2D brush;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 uvDetail=groundPoint.xz;
      vec2 marks=texture2D(brush,uvDetail*.134).rg-.5;
      vec2 daubs=texture2D(brush,mat2(.046,.053,-.053,.046)*uvDetail).rg-.5;
      float grass=smoothstep(.01,.21,diffuseColor.g-diffuseColor.r);
      diffuseColor.rgb*=1.+mix(.24*marks.g+.09*daubs.g,.38*marks.r+.17*daubs.r,grass);
    `,
      )
  }
  return material
}
