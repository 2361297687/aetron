import * as T from 'three'
import { gateRadius } from './gates.js'

const { PI, sin, cos } = Math,
  TAU = 2 * PI

// Integrate light through a cylinder in local 3D space. Nearby strands and
// distant strands pass in front of one another as the column turns.
function lightVolume(time) {
  return new T.ShaderMaterial({
    uniforms: { time, radius: { value: gateRadius } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 entry, direction;
      void main(){
        entry=position;
        direction=-vec3(modelViewMatrix[0].z,modelViewMatrix[1].z,modelViewMatrix[2].z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 entry, direction;
      uniform float time, radius;
      void main(){
        // Stop at the floor or the far wall, whichever comes first. Fitting
        // every sample to that interval keeps the bright base free of bands.
        vec3 dir=normalize(direction);
        float a=dot(dir.xz,dir.xz);
        float b=dot(entry.xz,dir.xz);
        float c=dot(entry.xz,entry.xz)-radius*radius;
        float side=(-b+sqrt(max(0.,b*b-a*c)))/max(.0001,a);
        float floorDist=(entry.y+1.5)/max(.0001,-dir.y);
        float stride=min(floorDist,side)/20.;
        vec3 stepRay=dir*stride;
        vec3 p=entry+.5*stepRay;
        float fog=0., glow=0.;
        for(int i=0;i<20;i++){
          float h=p.y+1.5;
          float r=length(p.xz);
          float falloff=1.-smoothstep(0.,2.95,h);
          float shell=1.-smoothstep(.74,1.28,r);
          float axis=1.-smoothstep(.0,.78,r);
          float angle=atan(p.z,p.x)+time*.42-h*.32;
          float ray=pow(.5+.5*sin(12.*angle+sin(5.*angle)),5.);
          float stream=exp(-16.*abs(r-.73+.12*sin(3.*angle+h*.8)));
          fog+=falloff*shell*(.12+.36*exp(-3.*h));
          glow+=falloff*(axis*.25+ray*stream*1.5+shell*exp(-6.*h)*.65);
          p+=stepRay;
        }
        fog*=stride/.16;
        glow*=stride/.16;
        vec3 color=mix(vec3(.035,.61,1.),vec3(.96,1.,1.),1.-exp(-glow*1.28));
        gl_FragColor=vec4(color,1.-exp(-fog*.74-glow*.95));
      }`,
  })
}

export function portal(parent, gate, y) {
  const root = new T.Group()
  root.position.set(gate.x, y + 0.04, gate.z)
  parent.add(root)
  const time = { value: 0 }
  function mesh(geometry, color, opacity = 1, holder = root) {
    const m = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
      }),
    )
    holder.add(m)
    return m
  }
  const body = new T.Mesh(new T.CylinderGeometry(gateRadius, gateRadius, 3, 64), lightVolume(time))
  body.position.y = 1.5
  body.renderOrder = 1
  root.add(body)
  // A low glowing pool, two raised rims and an expanding ripple.
  const core = mesh(new T.SphereGeometry(1, 48, 16), 0xabfaff, 0.87)
  core.scale.set(1.23, 0.17, 1.23)
  function ring(radius, tube, height, color, opacity) {
    const m = mesh(new T.TorusGeometry(radius, tube, 10, 80), color, opacity)
    m.position.y = height
    m.rotation.x = PI / 2
    m.renderOrder = 2
    return m
  }
  ring(gateRadius, 0.14, 0.12, 0x0099f9, 0.58)
  ring(gateRadius, 0.05, 0.19, 0xe1ffff, 0.98)
  ring(1.06, 0.04, 0.23, 0xffffff, 0.96)
  const ripple = ring(1, 0.022, 0.07, 0x9affff, 0.7)

  // Two tapered, intertwined streamers wind up from the rim.
  const spiral = new T.Group()
  root.add(spiral)
  const points = Array.from({ length: 65 }, (_, i) => {
    const u = i / 64,
      a = u * TAU * 1.06
    const radius = 1.29 - 0.47 * u + 0.12 * sin(u * TAU)
    return new T.Vector3(radius * sin(a), 0.23 + 2.2 * u, radius * cos(a))
  })
  const strand = new T.TubeGeometry(new T.CatmullRomCurve3(points), 64, 1, 8)
  const { position: pos, normal } = strand.attributes
  for (let i = 0; i < pos.count; i++) {
    const k = Math.floor(i / (strand.parameters.radialSegments + 1))
    const p = new T.Vector3().fromBufferAttribute(pos, i)
    const thickness = (0.003 + 0.035 * sin((PI * k) / 64)) * (1.4 - k / 64)
    p.addScaledVector(new T.Vector3().fromBufferAttribute(normal, i), thickness - 1)
    pos.setXYZ(i, p.x, p.y, p.z)
  }
  for (const a of [0, PI]) {
    const ribbon = mesh(strand, 0xe2ffff, 0.89, spiral)
    ribbon.rotation.y = a
    ribbon.renderOrder = 3
  }

  // Instanced solid diamonds and slender shafts of light share one draw call.
  const particles = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.95 }),
    56,
  )
  const dummy = new T.Object3D()
  particles.renderOrder = 4
  for (let i = 0; i < particles.count; i++)
    particles.setColorAt(i, new T.Color(i < 16 ? 0xb4ffff : i % 3 ? 0xffee85 : 0xffffff))
  particles.boundingSphere = new T.Sphere(new T.Vector3(0, 1.5, 0), 2.6)
  root.add(particles)

  const label = new T.Vector3(gate.x, y + 3.37, gate.z)
  return {
    label,
    hit(raycaster) {
      return raycaster.intersectObject(body, false).length > 0
    },
    update(t) {
      time.value = t
      const pulse = (t * 0.63) % 1
      ripple.scale.setScalar(1.32 + 0.53 * pulse)
      ripple.material.opacity = 0.88 * sin(PI * pulse)
      spiral.rotation.y = t * 1.65
      label.y = y + 3.37 + 0.07 * sin(t * 2)
      for (let i = 0; i < particles.count; i++) {
        const beam = i < 16
        const f = (t * (0.28 + 0.045 * (i % 4)) + i * 0.618) % 1
        const a = i * 2.4 + t * (beam ? 0.51 : -0.72)
        const radius = beam ? 0.63 + 0.48 * sin(i * 7.1) : 0.76 + 0.53 * sin(i * 5.2) + f * 0.23
        const size = beam ? 0.026 : (0.04 + (0.055 * (i % 5)) / 4) * sin(f * PI)
        const h = beam ? 0.8 + 0.54 * sin(a * 3 + t * 2) : size * 1.9
        dummy.position.set(radius * sin(a), beam ? h : 0.14 + f * 2.74, radius * cos(a))
        dummy.scale.set(size, h, size)
        dummy.rotation.y = a
        dummy.updateMatrix()
        particles.setMatrixAt(i, dummy.matrix)
      }
      particles.instanceMatrix.needsUpdate = true
    },
  }
}
