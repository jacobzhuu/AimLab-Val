import * as T from 'three'

const speed = 22
const flightLimit = 2
const duration = 2.5
const radius = 3.35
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
      vec4 p=modelViewMatrix*vec4(position*(1.+w*(.008+.044*fade)*(1.-flight)),1.);
      eye=-p.xyz;
      gl_Position=projectionMatrix*p;
    }`,
  fragmentShader: `
    varying vec3 local,eye,n;
    uniform float clock,flight,fade,bloom;
    uniform sampler3D field;
    float density(vec3 p){ return texture(field,p/32.).r-.5; }
    void main(){
      vec3 p=normalize(local);
      float t=clock*(1.+flight*3.);
      float a=t*1.97+p.y*2.4;
      p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
      float billow=density(2.3*p+vec3(.53,t*.34,1.1));
      float curl=density(5.5*p+vec3(t*.27,billow*1.8,2.1));
      float grain=density(14.*p+vec3(curl,t*.2,0.));
      float m=billow*.67+curl*.29+grain*.095;
      float h=p.y+.125*p.x+.28*m+.07*p.z;
      float edge=smoothstep(.08,.94,1.-abs(dot(normalize(n),normalize(eye))));
      // At the end, shear the surface into curling shreds rather than
      // shrinking the entire sphere down to the impact point.
      if(fade>0. && fade>.54+.68*m-.16*p.y-.08*edge) discard;
      vec3 col;
      if(!gl_FrontFacing){
        // Low contrast on the inside, with an opaque boundary behind the
        // visible interior. No screen-space overlay or camera tint.
        col=mix(vec3(.103,.213,.30),vec3(.46,.64,.69),smoothstep(-1.4,1.6,h+.45*m));
        col+=vec3(.035,.049,.05)*(m+sin(7.*h+clock)*.22);
      }else{
        float wave=h*8.7-.75*t+.74*m;
        float band=smoothstep(-.6,.72,sin(wave)+.55*m);
        float crease=smoothstep(.81,.98,cos(wave+.24))*(.5+.46*p.z);
        float light=smoothstep(-.96,1.14,h+.53*m+.25*band);
        col=mix(vec3(.034,.078,.154),vec3(.275,.51,.657),light);
        col=mix(col,vec3(.815,.933,.986),smoothstep(.19,1.07,h+.36*band+.43*m));
        col+=vec3(.155,.249,.238)*(edge*.71+crease*.65+.29*band+.58*m+bloom*.48);
        // The small airborne seed has a deep blue centre and a fast pearl
        // spiral. Keep the seed distinct against either plaster or sky.
        vec3 orb=mix(vec3(.014,.145,.31),vec3(.32,.92,.95),band*.71+edge*.29);
        orb+=vec3(.53,.86,.84)*(crease+.34*edge);
        col=mix(col,orb,flight);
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
      float t=clock*(1.+flight*3.7);
      float taper=sin(u*3.14159);
      float a=i*2.4+(1.36+.77*k)*t+u*(1.05+2.78*fract(.327*i));
      float wide=step(.51,k);
      float lat=-1.02+.129*i+.23*(u-.5)+.057*sin(a*2.+i)+.095*sin(a);
      lat+=side*taper*(.013+.032*wide+.023*flight+.024*bloom);
      vec3 p=vec3(cos(a)*cos(lat),sin(lat),sin(a)*cos(lat));
      float r=1.026+.064*k+.087*bloom+.098*flight+.25*fade;
      p*=r+.014*sin(a*2.+t);
      hot=1.-wide;
      opacity=taper*(.58+.18*hot+.32*flight+.18*bloom)*(.72+.28*sin(t*2.1+i))*(1.-fade);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
  fragmentShader: `
    varying float opacity,side,hot;
    void main(){
      float thickness=1.-smoothstep(.32,1.,abs(side));
      vec3 color=mix(vec3(.30,.86,1.),vec3(.95,1.,1.),hot+.21*side);
      gl_FragColor=vec4(color,thickness*opacity);
      #include <colorspace_fragment>
    }`,
}

// Fixed-time samples capture bends in the flight path. Each braid winds
// around the path with a different phase. World-space history allows the
// tail to continue unspooling for a moment when the seed meets a wall.
const interval = 0.01
const knots = 18
const strands = 3
function createWake() {
  const geo = new T.BufferGeometry()
  const pos = new T.BufferAttribute(new Float32Array(knots * strands * 2 * 3), 3)
  const color = new T.BufferAttribute(new Float32Array(knots * strands * 2 * 4), 4)
  const ids = []
  for (let i = 0; i < strands; i++) {
    for (let j = 1; j < knots; j++) {
      const k = 2 * (i * knots + j)
      ids.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
  }
  geo.setAttribute('position', pos.setUsage(T.DynamicDrawUsage))
  geo.setAttribute('color', color.setUsage(T.DynamicDrawUsage))
  geo.setIndex(ids)
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    depthWrite: false,
    transparent: true,
    forceSinglePass: true,
    fog: false,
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
  function start(p) {
    wake.visible = false
    index = time = 0
    next = interval
    for (const point of path) point.copy(p)
    last.copy(p)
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
    wake.visible = time > 0 && age < interval * (knots - 1)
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
      const a = (time - lag) * 42 + age * 16
      for (let i = 0; i < strands; i++) {
        const phase = a + i * 2.0944
        const reach = (0.044 + 0.085 * strength) * (1 + 2 * lag) * smoothstep(time - lag, 0, 0.044)
        const width = (i ? 0.021 : 0.038) * strength
        side.copy(right).multiplyScalar(Math.cos(phase)).addScaledVector(up, Math.sin(phase))
        tip.copy(center).addScaledVector(side, reach)
        const k = 2 * (i * knots + j)
        pos.setXYZ(k, tip.x - side.x * width, tip.y - side.y * width, tip.z - side.z * width)
        pos.setXYZ(k + 1, tip.x + side.x * width, tip.y + side.y * width, tip.z + side.z * width)
        const opacity = strength * smoothstep(time - lag, 0, 0.036)
        color.setXYZW(k, 0.11, 0.88, 1, opacity * 0.42)
        color.setXYZW(k + 1, 0.74, 1, 0.96, opacity * 0.98)
      }
    }
    pos.needsUpdate = color.needsUpdate = true
  }
  return { wake, start, move, draw }
}

export function createClouds(scene, camera, trace, onBloom = () => {}) {
  const geometry = new T.SphereGeometry(1, 48, 32)
  const strokes = gustGeometry()
  const field = densityTexture()
  const pool = Array.from({ length: 4 }, () => {
    const uniforms = {
      clock: { value: 0 },
      flight: { value: 0 },
      bloom: { value: 0 },
      fade: { value: 0 },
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
  })
  const direction = new T.Vector3(),
    delta = new T.Vector3(),
    step = new T.Vector3(),
    shown = new T.Vector3()
  let index = 0
  function release() {
    for (const b of pool) b.steer = false
  }
  function seedPose(b) {
    const size = 0.078 + 0.095 * smoothstep(b.age, 0, 0.085)
    b.root.scale.setScalar(size)
    // Keep collision on the camera ray. A separate presentation offset
    // brings the seed up from the casting hand without covering the eye.
    b.skin.position.copy(b.offset).multiplyScalar((1 - smoothstep(b.age, 0, 0.138)) / size)
    b.wisps.position.copy(b.skin.position)
    shown.copy(b.root.position).addScaledVector(b.skin.position, size)
  }
  function launch(left = false) {
    release()
    const b = pool[index++ % pool.length]
    camera.getWorldDirection(b.v).multiplyScalar(speed)
    b.offset.set(left ? 0.22 : -0.22, -0.1, -0.8).applyQuaternion(camera.quaternion)
    b.root.position.copy(camera.position)
    b.root.visible = true
    b.age = 0
    b.flying = b.steer = true
    b.uniforms.clock.value = b.uniforms.fade.value = b.uniforms.bloom.value = 0
    b.uniforms.flight.value = 1
    seedPose(b)
    b.trail.start(shown)
  }
  function fly(b, dt, held) {
    const h = Math.min(dt, flightLimit - b.age)
    b.steer = b.steer && held
    if (b.steer) {
      // Exact integral of a damped turn toward the current view direction.
      camera.getWorldDirection(direction).multiplyScalar(speed)
      const ratio = 1 - Math.exp(-13 * h)
      delta
        .subVectors(b.v, direction)
        .multiplyScalar(ratio / 13)
        .addScaledVector(direction, h)
      b.v.lerp(direction, ratio)
    } else {
      delta.copy(b.v).multiplyScalar(h)
      delta.y -= 6 * h * h
      b.v.y -= 12 * h
    }
    const p = b.root.position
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
      b.uniforms.clock.value += dt
      const elapsed = b.flying ? fly(b, dt, held) : dt
      if (b.flying) continue
      b.age += elapsed
      const fade = smoothstep(b.age, duration - 0.235, duration)
      const rise = 1 - (1 - Math.min(1, b.age / 0.295)) ** 3
      const overshoot = smoothstep(b.age, 0.085, 0.215) * (1 - smoothstep(b.age, 0.215, 0.42))
      b.uniforms.fade.value = fade
      b.uniforms.bloom.value = 1 - smoothstep(b.age, 0, 0.37)
      b.root.scale.setScalar((0.17 + (radius - 0.17) * rise + 0.08 * overshoot) * (1 + 0.067 * fade))
      b.trail.draw(b.age)
      b.root.visible = b.age < duration - 1e-9
    }
  }
  return {
    launch,
    update,
    release,
    clear() {
      for (const b of pool) b.root.visible = b.trail.wake.visible = b.flying = b.steer = false
    },
  }
}
