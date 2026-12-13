import * as T from 'three'

// One pooled sphere per smoke, rendered on both sides so passing through
// the surface does not reveal the far side of the room.
const shader = {
  vertexShader: `
  varying vec3 local;
  varying vec3 eye;
  varying vec3 n;
  void main(){
    local=position;
    n=normalMatrix*normal;
    vec4 p=modelViewMatrix*vec4(position,1.);
    eye=-p.xyz;
    gl_Position=projectionMatrix*p;
  }`,
  fragmentShader: `
  varying vec3 local;
  varying vec3 eye;
  varying vec3 n;
  uniform float clock;
  uniform float flying;
  float hash(vec3 p){
    p=fract(p*.1031); p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }
  float noise(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    vec2 b=vec2(0,1);
    return mix(mix(mix(hash(i),hash(i+b.yxx),f.x),mix(hash(i+b.xyx),hash(i+b.yyx),f.x),f.y),
      mix(mix(hash(i+b.xxy),hash(i+b.yxy),f.x),mix(hash(i+b.xyy),hash(i+1.),f.x),f.y),f.z);
  }
  void main(){
    vec3 p=local;
    float a=clock*1.7+p.y*3.;
    p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
    float m=noise(p*2.2+clock*.33)*.8+.17*noise(6.*p)+.06*noise(12.*p);
    float v=p.y+.31*m+.09*p.x;
    float rim=pow(1.-abs(dot(normalize(n),normalize(eye))),2.);
    float threads=pow(max(0.,sin(v*30.-clock*2.)),8.);
    vec3 c=mix(vec3(.085,.17,.32),vec3(.78,.94,1.),smoothstep(-.27,1.32,v+.64*m));
    c+=vec3(.23,.58,.59)*(rim*.74+.23*threads+flying);
    if(!gl_FrontFacing) c=vec3(.29,.43,.52)+m*.085;
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`,
  side: T.DoubleSide,
}
export function createClouds(scene, camera, trace) {
  const geometry = new T.SphereGeometry(1, 48, 32)
  const pool = Array.from({ length: 4 }, () => {
    const uniforms = { clock: { value: 0 }, flying: { value: 0 } }
    const mesh = new T.Mesh(geometry, new T.ShaderMaterial({ ...shader, uniforms }))
    mesh.visible = false
    scene.add(mesh)
    return { mesh, uniforms, v: new T.Vector3(), age: 0, flying: false, steer: false }
  })
  const direction = new T.Vector3(),
    step = new T.Vector3()
  let index = 0
  function release() {
    for (const b of pool) b.steer = false
  }
  function launch() {
    release()
    const b = pool[index++ % pool.length]
    camera.getWorldDirection(b.v).multiplyScalar(22)
    b.mesh.position.copy(camera.position)
    b.mesh.visible = true
    b.mesh.scale.setScalar(0.17)
    b.age = 0
    b.flying = b.steer = true
    b.uniforms.flying.value = 1
  }
  function update(dt, held) {
    if (!dt) return
    for (const b of pool) {
      if (!b.mesh.visible) continue
      b.age += dt
      b.uniforms.clock.value += dt
      if (b.flying) {
        b.steer = b.steer && held
        if (b.steer) b.v.lerp(camera.getWorldDirection(direction).multiplyScalar(22), 1 - Math.exp(-13 * dt))
        else b.v.y -= 12 * dt
        const p = b.mesh.position
        step.copy(b.v).normalize()
        const hit = trace(p, step, dt * b.v.length() + 0.06)
        if (hit) p.copy(hit.point)
        else p.addScaledVector(b.v, dt)
        if (!hit && b.age < 2 && p.y > 0.04) continue
        b.flying = false
        b.uniforms.flying.value = 0
        b.age = 0
      }
      const size = 0.17 + 3.18 * (1 - (1 - Math.min(1, b.age / 0.6)) ** 3)
      b.mesh.scale.setScalar(size * Math.max(0, Math.min(1, (2.5 - b.age) / 0.12)))
      b.mesh.visible = b.age < 2.5
    }
  }
  return {
    launch,
    update,
    release,
    clear() {
      for (const b of pool) b.mesh.visible = false
    },
  }
}
