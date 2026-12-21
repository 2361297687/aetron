import { Vector3 } from 'three'

// The village shadow map is baked once per scene. Project the animated joints
// separately, in the receiver's shader, so shadows also bend over inclines.
const joints = Array.from({ length: 10 }, () => new Vector3())
const sunSlope = new Vector3()
export function trackShadow(root, sun) {
  const bones = ['head', 'hips', 'elbowL', 'elbowR', 'kneeL', 'kneeR', 'ankleL', 'ankleR'].map(
    (name) => root.getObjectByName(name),
  )
  sunSlope.copy(sun.position).divideScalar(sun.position.y)
  return () => {
    root.updateMatrixWorld()
    for (let i = 0; i < bones.length; i++) joints[i].setFromMatrixPosition(bones[i].matrixWorld)
    joints[0].set(0, 21, -0.8).applyMatrix4(bones[0].matrixWorld)
    for (let i = 0; i < 2; i++) {
      joints[8 + i].set(0, -4, 9).applyMatrix4(bones[6 + i].matrixWorld)
      joints[6 + i].set(0, -3.8, -2).applyMatrix4(bones[6 + i].matrixWorld)
    }
  }
}

export function receiveFootsteps(shader) {
  shader.uniforms.jointsWorld = { value: joints }
  shader.uniforms.lightSlope = { value: sunSlope }
  shader.vertexShader =
    'varying vec3 groundPoint;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\ngroundPoint=(modelMatrix*vec4(transformed,1.)).xyz;',
    )
  shader.fragmentShader =
    `
    varying vec3 groundPoint;
    uniform vec3 jointsWorld[10];
    uniform vec3 lightSlope;
    vec2 projected(vec3 joint){
      return joint.xz - groundPoint.xz - lightSlope.xz*(joint.y-groundPoint.y);
    }
    float capsule(vec2 a,vec2 b){
      vec2 ab=b-a;
      return length(a+ab*clamp(-dot(a,ab)/max(dot(ab,ab),.0001),0.,1.));
    }
    float shade(){
      vec3 hip=jointsWorld[1];
      if(distance(groundPoint,hip)>2.3) return 0.;
      vec2 h=projected(hip);
      vec2 head=projected(jointsWorld[0]);
      float castShade=1.-smoothstep(.29,.57,length(head));
      castShade=max(castShade,1.-smoothstep(.1,.34,capsule(h,head)));
      float occlusion=.22*exp(-5.5*dot(hip.xz-groundPoint.xz,hip.xz-groundPoint.xz));
      for(int i=0;i<2;i++){
        vec3 heel=jointsWorld[6+i],toe=jointsWorld[8+i];
        vec2 knee=projected(jointsWorld[4+i]);
        castShade=max(castShade,1.-smoothstep(.01,.2,capsule(mix(h,head,.4),projected(jointsWorld[2+i]))));
        castShade=max(castShade,1.-smoothstep(.035,.14,min(capsule(h,knee),capsule(knee,projected(heel)))));
        float d=capsule(heel.xz-groundPoint.xz,toe.xz-groundPoint.xz);
        float air=max(min(toe.y,heel.y)-groundPoint.y,0.);
        occlusion+=.56*exp(-air*10.-d*d*74.);
      }
      return min(.8, .38*castShade+occlusion);
    }
    ` +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'outgoingLight *= 1. - shade()*vec3(1.,.97,.86);\n#include <opaque_fragment>',
    )
}
