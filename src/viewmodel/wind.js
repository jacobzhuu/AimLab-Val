import * as T from 'three'

// Times include deployment. World distances here are metres.
// https://wiki.playvalorant.com/en-us/Cloudburst
// https://valorant.gs/agents/jett/
const speed = 29
const gravity = 20 * 0.45
const flightLimit = 2
const duration = 2.5
const deployment = 0.6
const warning = 0.75
const radius = 3.35
const turnRate = 16
const { clamp, smoothstep } = T.MathUtils

// Trilinear filtering turns this small repeating density field into smooth
// volumes. All four clouds share the same texture, including their interiors.
function densityTexture() {
  const size = 32
  const data = new Uint8Array(size ** 3)
  let seed = 1377
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    data[i] = seed >>> 24
  }
  const map = new T.Data3DTexture(data, size, size, size)
  map.format = T.RedFormat
  map.minFilter = map.magFilter = T.LinearFilter
  map.wrapS = map.wrapT = map.wrapR = T.RepeatWrapping
  map.needsUpdate = true
  return map
}

const shell = {
  side: T.DoubleSide,
  vertexShader: `
    varying vec3 local,eye,n;
    uniform float clock,flight,fade;
    void main(){
      local=position;
      n=normalMatrix*normal;
      float w=sin(dot(position,vec3(7.,4.,2.))+clock*3.6);
      w+=cos(dot(position,vec3(1.,7.,-5.))-clock*2.8);
      vec4 p=modelViewMatrix*vec4(position*(1.+w*(.004+.036*fade)*(1.-flight)),1.);
      eye=-p.xyz;
      gl_Position=projectionMatrix*p;
    }`,
  fragmentShader: `
    varying vec3 local,eye,n;
    uniform float clock,flight,fade,bloom,warning;
    uniform sampler3D field;
    float density(vec3 p){ return texture(field,p/32.).r-.5; }
    void main(){
      vec3 p=normalize(local);
      // Tilt the vortex and advect the density in long, almost horizontal
      // bands. The core remains darker than either pole.
      float t=clock*(1.+flight*2.2);
      float a=t*(1.91+.87*bloom)+p.y*1.6;
      p.xy=mat2(.989,-.148,.148,.989)*p.xy;
      p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
      float billow=density(p*vec3(2.,5.,2.)+vec3(.53,t*.27,1.1));
      float curl=density(p*vec3(3.,19.,3.)+vec3(t*.17,billow*.8,2.1));
      float grain=density(p*vec3(7.,53.,7.)+vec3(curl,t*.35,0.));
      float m=.61*billow+.32*curl+.12*grain;
      float h=p.y+.075*m+.026*p.z;
      float edge=1.-abs(dot(normalize(n),normalize(eye)));
      float wave=sin(19.*h+.69*t+1.2*p.x+1.7*m);
      // Telegraph expiry with flecks and a pearl flash, keeping the wall
      // opaque until the final tear. The interior can't fill the tears.
      float tear=.55+.26*wave+.64*curl+.34*grain+.36*billow;
      if(fade>.24 && (!gl_FrontFacing || fade>tear)) discard;
      vec3 col;
      if(!gl_FrontFacing){
        // Low contrast on the inside, with an opaque boundary behind the
        // visible interior. No screen-space overlay or camera tint.
        col=mix(vec3(.125,.168,.227),vec3(.274,.37,.49),smoothstep(-1.4,1.6,h+.45*m));
        col+=.036*(m+sin(7.*h+clock)*.22)+.24*fade;
      }else{
        float rim=smoothstep(.26,.85,edge+.19*curl+.074*grain);
        float polar=smoothstep(.15,1.13,abs(h)+.07*wave+.17*m);
        float band=smoothstep(.79,.99,wave+curl*.3)*smoothstep(-.15,.65,p.z+billow);
        float streak=smoothstep(.15,.44,curl+.19*grain+.1*wave);
        vec3 silver=vec3(.50,.69,.89);
        col=mix(vec3(.072,.116,.171),vec3(.169,.227,.301),.45+.28*h+.81*m);
        col=mix(col,silver,clamp(.86*rim+.41*polar+.075*band+.14*streak+.4*bloom,0.,1.));
        col=mix(col,silver+.13,fade*.88);
        if(warning>0.){
          float dots=density(p*57.+vec3(0.,clock*2.,0.));
          col*=1.-.81*warning*smoothstep(.326,.45,dots);
        }
        if(flight>0.){
          float frost=smoothstep(.03,.45,edge+.16*curl+.09*wave);
          col=mix(vec3(.19,.26,.32)+.19*m+.24*streak,vec3(.64,.82,.97),frost);
        }
      }
      gl_FragColor=vec4(max(col,vec3(0.)),1.);
      #include <colorspace_fragment>
    }`,
}

// Vary the latitude, pitch, thickness and duration of each stroke. The
// ribbon tips travel in 3D around the shell and are hidden on its far side.
function gustGeometry() {
  const positions = [],
    ids = []
  const segments = 42
  for (let i = 0; i < 16; i++) {
    const first = positions.length / 3
    for (let j = 0; j <= segments; j++) {
      positions.push(j / segments, -1, i, j / segments, 1, i)
      const k = first + 2 * j
      if (j) ids.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setIndex(ids)
  geo.boundingSphere = new T.Sphere(new T.Vector3(), 1.5)
  return geo
}
const gusts = {
  side: T.DoubleSide,
  transparent: true,
  depthWrite: false,
  forceSinglePass: true,
  vertexShader: `
    uniform float clock,flight,fade,bloom;
    varying float opacity,side,hot;
    void main(){
      float u=position.x;
      side=position.y;
      float i=position.z;
      float k=fract(.618034*i+.15);
      float t=clock*(1.+flight*2.7)+.48*(1.-bloom);
      float taper=sin(u*3.14159);
      float a=i*2.4+(1.46+.77*k)*t+u*(1.05+3.1*fract(.327*i));
      float wide=step(.65,k);
      float lat=-1.18+.157*i+.33*(u-.5)+.058*sin(a+i)+.14*cos(a);
      lat+=side*taper*(.009+.013*wide+.022*flight+.18*bloom*wide+.076*fade);
      // Two broad overlapping sweeps carry the fast deployment and
      // unspool last when the density field breaks apart.
      float wrap=0.;
      if(i==6. || i==9.){
        wrap=1.;
        wide=1.;
        a=(u-.5)*5.84+8.9*clock+i*2.63;
        lat=(i-7.5)*.21+.48*(u-.5)+.19*cos(a)+.12*sin(a+clock*8.);
        lat+=side*taper*(.009+.31*bloom+.145*fade);
      }
      vec3 p=vec3(cos(a)*cos(lat),sin(lat),sin(a)*cos(lat));
      float r=1.007+.012*k+bloom*(.42-.33*wide)+.02*flight+.095*fade;
      p*=r+.008*sin(a*2.+t);
      hot=1.-wide;
      opacity=taper*(.22+.13*wide+.23*flight+.94*bloom+.7*fade)*(.7+.3*sin(t*2.1+i))*(1.-fade*fade);
      opacity=min(1.,opacity+taper*wrap*(1.5*bloom+fade)*(1.-fade*fade));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
  fragmentShader: `
    varying float opacity,side,hot;
    void main(){
      float thickness=1.-smoothstep(.32,1.,abs(side));
      vec3 color=mix(vec3(.47,.69,.88),vec3(.89,.95,1.),hot+.10*side);
      gl_FragColor=vec4(color,thickness*opacity);
      #include <colorspace_fragment>
    }`,
}

// Two broad vapour spirals twist around a fixed-time history of the
// actual path. They keep unspooling briefly as the sphere expands.
const interval = 0.008
const knots = 24
const strands = 2
const coilTime = 0.12
function createWake() {
  const geo = new T.BufferGeometry()
  const pos = new T.BufferAttribute(new Float32Array(knots * strands * 2 * 3), 3)
  const style = new T.BufferAttribute(new Float32Array(knots * strands * 2 * 3), 3)
  const ids = []
  for (let i = 0; i < strands; i++) {
    for (let j = 1; j < knots; j++) {
      const k = 2 * (i * knots + j)
      ids.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
  }
  geo.setAttribute('position', pos.setUsage(T.DynamicDrawUsage))
  geo.setAttribute('vapor', style.setUsage(T.DynamicDrawUsage))
  geo.setIndex(ids)
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    depthWrite: false,
    transparent: true,
    forceSinglePass: true,
    vertexShader: `
      attribute vec3 vapor;
      varying vec3 st;
      void main(){
        st=vapor;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 st;
      void main(){
        float w=st.x+.093*sin(5.*st.y+st.x*2.);
        float streak=.74+.16*sin(w*13.+.7*st.y)+.10*cos(w*24.-.6*st.y);
        float mask=(1.-smoothstep(.12,1.,abs(w)))*streak;
        gl_FragColor=vec4(.675,.833,.97,st.z*mask);
        #include <colorspace_fragment>
      }`,
  })
  const wake = new T.Mesh(geo, material)
  wake.name = 'Cloud wake'
  wake.frustumCulled = wake.visible = false
  const path = Array.from({ length: knots }, () => new T.Vector3())
  const last = new T.Vector3(),
    dir = new T.Vector3(),
    up = new T.Vector3(),
    right = new T.Vector3()
  const v = new T.Vector3(),
    side = new T.Vector3(),
    tip = new T.Vector3()
  let index, time, next
  function start(p, velocity) {
    index = time = 0
    next = interval
    // Wind already coils around the casting point on the release frame.
    // Initialise a short history along the outgoing axis, in front of the
    // camera even for a near-vertical throw.
    for (let j = 0; j < knots; j++)
      path[(knots - j) % knots].copy(p).addScaledVector(velocity, -j * interval * 0.19)
    last.copy(p)
    draw(0)
  }
  function move(p, dt) {
    if (dt <= 0) return
    const end = time + dt
    while (next <= end) {
      index = (index + 1) % knots
      path[index].lerpVectors(last, p, (next - time) / dt)
      next += interval
    }
    last.copy(p)
    time = end
  }
  function draw(age) {
    wake.visible = age < interval * (knots - 1)
    if (!wake.visible) return
    const point = (j) => (j === 0 ? last : path[(index + knots + 1 - j) % knots])
    dir.set(0, 0, -1)
    for (let j = 0; j < knots; j++) {
      const center = point(j)
      if (j + 1 < knots) {
        v.subVectors(center, point(j + 1))
        if (v.lengthSq() > 1e-10) dir.copy(v).normalize()
      }
      if (j === 0) right.set(Math.abs(dir.y) > 0.98 ? 1 : 0, Math.abs(dir.y) > 0.98 ? 0 : 1, 0)
      up.crossVectors(dir, right).normalize()
      right.crossVectors(up, dir).normalize()
      const lag = j ? time - next + interval * j : 0
      const strength = clamp(1 - (lag + age) / ((knots - 1) * interval), 0, 1)
      const a = 1.93 - lag * 36 + time * 12 - age * 12
      const tail = smoothstep(time - lag, -coilTime, -0.012)
      const reach = 0.15 + 0.69 * smoothstep(lag, 0, 0.116)
      const width = (0.14 + 0.157 * Math.sin(strength * Math.PI)) * tail
      const opacity = 0.92 * strength * tail
      for (let i = 0; i < strands; i++) {
        const phase = a + i * Math.PI
        side.copy(right).multiplyScalar(Math.cos(phase)).addScaledVector(up, Math.sin(phase))
        tip.copy(center).addScaledVector(side, reach)
        const k = 2 * (i * knots + j)
        pos.setXYZ(k, tip.x - side.x * width, tip.y - side.y * width, tip.z - side.z * width)
        pos.setXYZ(k + 1, tip.x + side.x * width, tip.y + side.y * width, tip.z + side.z * width)
        style.setXYZ(k, -1, phase, opacity)
        style.setXYZ(k + 1, 1, phase, opacity)
      }
    }
    pos.needsUpdate = style.needsUpdate = true
  }
  return { wake, start, move, draw }
}

export function createClouds(scene, camera, trace, onBloom = () => {}) {
  const geometry = new T.SphereGeometry(1, 48, 32)
  const strokes = gustGeometry()
  const field = densityTexture()
  function createCloud() {
    const uniforms = {
      clock: { value: 0 },
      flight: { value: 0 },
      bloom: { value: 0 },
      fade: { value: 0 },
      warning: { value: 0 },
      field: { value: field },
    }
    const root = new T.Group()
    root.name = 'Cloud'
    const skin = new T.Mesh(geometry, new T.ShaderMaterial({ ...shell, uniforms }))
    const wisps = new T.Mesh(strokes, new T.ShaderMaterial({ ...gusts, uniforms }))
    skin.name = 'Cloud volume'
    wisps.name = 'Wind ribbons'
    root.add(skin, wisps)
    root.visible = false
    const trail = createWake()
    scene.add(root, trail.wake)
    return {
      root,
      skin,
      wisps,
      trail,
      uniforms,
      v: new T.Vector3(),
      offset: new T.Vector3(),
      age: 0,
      flying: false,
      steer: false,
    }
  }
  const pool = Array.from({ length: 4 }, createCloud)
  const direction = new T.Vector3(),
    delta = new T.Vector3(),
    step = new T.Vector3(),
    axis = new T.Vector3(),
    mid = new T.Vector3(),
    shown = new T.Vector3()
  function release() {
    for (const b of pool) b.steer = false
  }
  function steering() {
    return pool.some((b) => b.flying && b.steer)
  }
  function seedPose(b) {
    const size = 0.292
    b.root.scale.setScalar(size)
    // The first two cloud frames cover roughly 80 and 50 pixels of radius
    // at 720p. Keep the visual lead separate from the collision origin.
    b.skin.position.copy(b.offset).multiplyScalar((1 - smoothstep(b.age, 0, 0.25)) / size)
    b.wisps.position.copy(b.skin.position)
    shown.copy(b.root.position).addScaledVector(b.skin.position, size)
  }
  function launch(left = false) {
    release()
    // Reuse expired clouds only. The cast interval and lifetimes bound the live set.
    let b = pool.find((cloud) => !cloud.root.visible)
    if (!b) {
      b = createCloud()
      pool.push(b)
    }
    camera.getWorldDirection(b.v).multiplyScalar(speed)
    b.offset.set(left ? 0.071 : -0.071, 0.09, -1.83).applyQuaternion(camera.quaternion)
    b.root.position.copy(camera.position)
    b.root.visible = true
    b.age = 0
    b.flying = b.steer = true
    b.uniforms.clock.value = b.uniforms.fade.value = b.uniforms.bloom.value = b.uniforms.warning.value = 0
    b.uniforms.flight.value = 1
    seedPose(b)
    b.trail.start(shown, b.v)
  }
  function steer(v, h) {
    // Damp the remaining angle instead of interpolating the velocity:
    // a sharp turn should never stall the cloud or reduce its release speed.
    camera.getWorldDirection(direction)
    const angle = Math.acos(clamp(v.dot(direction) / speed, -1, 1))
    if (angle < 1e-6) {
      v.copy(direction).multiplyScalar(speed)
      delta.copy(v).multiplyScalar(h)
      return
    }
    axis.crossVectors(v, direction)
    if (axis.lengthSq() < 1e-12) {
      // A 180-degree turn has no unique axis. Prefer the camera's up.
      axis.set(0, 1, 0).applyQuaternion(camera.quaternion)
    }
    axis.normalize()
    const half = Math.exp((-turnRate * h) / 2)
    mid.copy(v).applyAxisAngle(axis, angle * (1 - half))
    delta.copy(v)
    v.applyAxisAngle(axis, angle * (1 - half * half))
    // Simpson integration follows the arc rather than cutting the corner.
    delta
      .addScaledVector(mid, 4)
      .add(v)
      .multiplyScalar(h / 6)
  }
  function fly(b, dt, held) {
    let h = Math.min(dt, flightLimit - b.age)
    const p = b.root.position
    b.steer = b.steer && held
    if (b.steer) {
      steer(b.v, h)
    } else {
      // Split exactly at the fallback floor, even on a long frame.
      const y = p.y - 0.04
      if (y > 0 && y + (b.v.y - 0.5 * gravity * h) * h <= 0) {
        h = (2 * y) / (Math.sqrt(b.v.y ** 2 + 2 * gravity * y) - b.v.y)
      }
      delta.copy(b.v).multiplyScalar(h)
      delta.y -= 0.5 * gravity * h * h
      b.v.y -= gravity * h
    }
    const distance = delta.length()
    const hit = distance > 0 && trace(p, step.copy(delta).normalize(), distance)
    let elapsed = h
    if (hit) {
      elapsed *= Math.min(1, p.distanceTo(hit.point) / distance)
      p.copy(hit.point)
    } else if (p.y + delta.y <= 0.04 && delta.y < 0) {
      const fraction = clamp((0.04 - p.y) / delta.y, 0, 1)
      elapsed *= fraction
      p.addScaledVector(delta, fraction)
    } else p.add(delta)
    b.age += elapsed
    if (!hit && b.age < flightLimit - 1e-9 && p.y > 0.040001) {
      seedPose(b)
      b.trail.move(shown, elapsed)
      b.trail.draw(0)
      return 0
    }
    b.trail.move(p, elapsed)
    b.flying = b.steer = false
    b.uniforms.flight.value = 0
    b.skin.position.set(0, 0, 0)
    b.wisps.position.set(0, 0, 0)
    b.age = 0
    onBloom()
    return dt - elapsed
  }
  function update(dt, held) {
    if (!(dt > 0)) return
    for (const b of pool) {
      if (!b.root.visible) continue
      const elapsed = b.flying ? fly(b, dt, held) : dt
      b.age += elapsed
      b.uniforms.clock.value = b.age
      if (b.flying) continue
      // The sphere initially coils in place. It opens rapidly in the
      // middle of deployment, then the outer strokes settle against it.
      const fade = smoothstep(b.age, duration - 0.235, duration)
      const rise = smoothstep(b.age, 0.11, deployment)
      const overshoot = smoothstep(b.age, 0.28, 0.47) * (1 - rise)
      b.uniforms.fade.value = fade
      b.uniforms.warning.value = smoothstep(b.age, duration - warning, duration - 0.3)
      b.uniforms.bloom.value = 1 - smoothstep(b.age, 0.19, deployment)
      b.root.scale.setScalar((0.292 + (radius - 0.292) * rise + 0.55 * overshoot) * (1 + 0.034 * fade))
      b.trail.draw(b.age)
      b.root.visible = b.age < duration - 1e-9
    }
  }
  return {
    launch,
    update,
    release,
    steering,
    clear() {
      for (const b of pool) b.root.visible = b.trail.wake.visible = b.flying = b.steer = false
    },
  }
}
