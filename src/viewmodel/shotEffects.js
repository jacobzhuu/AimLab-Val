import * as T from 'three'

// Screen accents only. One unit in this pass is the height of the viewport.
// Keep the centre mark clear even when an animated anchor sweeps across it.
const fadeCentre = `
  varying vec2 fromCentre;
  uniform float aspect;
  float visibility() { return smoothstep(.028, .065, length(fromCentre)); }
`

function shader(aspect, vertex, fragment, uniforms) {
  return new T.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, toneMapped: false,
    uniforms: { aspect, ...uniforms },
    vertexShader: `
      ${fadeCentre}
      varying vec2 st;
      ${vertex}
      void main() {
        st = uv;
        gl_Position = projectionMatrix * modelViewMatrix * transformPoint();
        fromCentre = gl_Position.xy * vec2(.5 * aspect, .5);
      }`,
    fragmentShader: `
      ${fadeCentre}
      varying vec2 st;
      ${fragment}
      void main() {
        gl_FragColor = shade();
        gl_FragColor.a *= visibility();
        #include <colorspace_fragment>
      }`,
  })
}

const flare = `
  uniform float age, turn, shape;
  vec4 shade() {
    vec2 p = 2. * st - 1.;
    float radius = length(p);
    float angle = atan(p.y, p.x + .00001);
    float progress = age / .064;
    float burst = 1. - smoothstep(.30, 1., progress);
    // Give the short, bright accent a soft warm reflection on the artwork.
    float grain = sin(9.*angle + turn) * sin(angle*4. + age*38.);
    float ray = max(0., cos(angle*5. + turn));
    float span = .22 + .48*pow(ray, 7.) + .095*grain;
    if (shape == 1.) span = .12 + .77*pow(abs(sin(angle)), 42.) + .33*pow(abs(cos(angle)), 13.);
    float edge = radius / (max(.04, span) * (.45+.55*burst));
    float flame = 1. - smoothstep(.73, 1., edge);
    float glow = exp(-6.8 * radius * radius);
    vec3 amber = mix(vec3(.98,.07,.015), vec3(1.,.66,.09), smoothstep(.2,.95,flame));
    vec3 light = mix(amber, vec3(1.,.985,.86), 1.-smoothstep(.15,.77,edge));
    // Brief haze after the light. The Ghost clip has only this soft puff.
    float plume = length((p - vec2(0., age*1.65)) * vec2(1.,1.17));
    float mist = 1.-smoothstep(.07,.46+age*1.15,plume+.065*grain);
    mist *= (1.-smoothstep(.034,.18,age)) * (shape == 2. ? .52 : .25);
    float heat = shape == 2. ? 0. : burst * min(1., flame + glow*.52);
    return vec4(mix(vec3(.14,.125,.12),light,min(1.,heat*4.)),max(heat,mist));
  }
`

// Metallic highlights roll across each tumbling particle. The narrow trail
// shares its lifetime but fades quickly, leaving a clean background.
const brass = `
  uniform float redBand;
  varying vec3 face;
  varying float fade;
  vec4 shade() {
    vec3 n = normalize(face);
    float lit = .5 + dot(n, vec3(-.19,.38,.25));
    float glint = pow(max(0., dot(n, vec3(-.29,.56,.775))), 13.);
    vec3 col = mix(vec3(.19,.064,.017),vec3(.91,.52,.14),lit);
    if (redBand > .5 && st.y < .78) col = mix(vec3(.13,.007,.014), vec3(.73,.046,.037),lit);
    col += glint*vec3(.74,.82,.64);
    if (st.y < .093) col *= .54;
    if (st.y > .93) col += vec3(.19,.17,.08);
    return vec4(col,fade);
  }
`
const trail = `
  varying float fade;
  vec4 shade() {
    float edge = 1.-smoothstep(.03,.49,abs(st.y-.5));
    return vec4(1.,.51,.12,edge*st.x*st.x*fade*.33);
  }
`
const limit = 6
const lifetime = .24
const { sin, cos, atan2, hypot } = Math
const { smoothstep } = T.MathUtils

function valid(point) {
  return point && Number.isFinite(point[0]) && Number.isFinite(point[1])
}

// Read the matrices immediately after drawing the hands. The model's world
// matrix already contains its 0.001 rig scale, the pose and the handedness.
// The result and both coordinate pairs are reused until the next call.
export function createRigAnchors() {
  const point = new T.Vector3()
  const flash = [0, 0], spark = [0, 0]
  const anchors = { flash, spark }
  function project(node, camera, x, y, z, out) {
    point.set(x, y, z).applyMatrix4(node.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
    if (-point.z < camera.near || -point.z > camera.far) return null
    point.applyMatrix4(camera.projectionMatrix)
    out[0] = .5 + .5 * point.x
    out[1] = .5 - .5 * point.y
    return valid(out) ? out : null
  }
  return (prop, motion, camera) => {
    if (!motion.weaponId || (motion.slot !== 1 && motion.slot !== 2) ||
        motion.castKind || motion.volleyCount || motion.reload || motion.inspect ||
        (motion.sniper && (motion.optical ?? motion.ads) >= .74)) return null
    const shell = prop.activeShell()
    const model = shell?.model ?? prop.group
    for (let node = model; node; node = node.parent) if (!node.visible) return null
    // The compact shell's first mesh can move independently of the wrist.
    // Use the shared hand space for imported art with arbitrary model units.
    const compact = motion.slot === 2
    const body = compact && shell && model.children[0]?.isMesh ? model.children[0] : model
    anchors.flash = shell && !motion.ads && !motion.optical
      ? project(body, camera, 0, 0, -shell.length, flash) : null
    anchors.spark = compact
      ? project(body, camera, 40, 42, -104, spark)
      : project(body, camera, 55, 32, -184, spark)
    return anchors.flash || anchors.spark ? anchors : null
  }
}

export function createShotEffects(preloadRenderer) {
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(0, 1, 1, 0, .01, 4)
  camera.position.z = 1
  const aspect = { value: 1 }
  const redBand = { value: 0 }
  const age = { value: 0 }, turn = { value: 0 }, shape = { value: 0 }
  const flash = new T.Mesh(new T.PlaneGeometry(2, 2),
    shader(aspect, 'vec4 transformPoint(){return vec4(position,1.);}', flare, { age, turn, shape }))
  flash.name = 'Shot light'
  scene.add(flash)
  function batch(name, geometry, fragment, order) {
    const weight = new T.InstancedBufferAttribute(new Float32Array(limit), 1)
    geometry.setAttribute('weight', weight.setUsage(T.DynamicDrawUsage))
    const mesh = new T.InstancedMesh(geometry, shader(aspect, `
      attribute float weight;
      varying float fade;
      varying vec3 face;
      vec4 transformPoint() {
        face = mat3(instanceMatrix) * normal;
        fade = weight;
        return instanceMatrix * vec4(position,1.);
      }`, fragment, { redBand }), limit)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.name = name
    mesh.renderOrder = order
    mesh.frustumCulled = false
    scene.add(mesh)
    return mesh
  }
  const streaks = batch('Shot streaks', new T.PlaneGeometry(), trail, 1)
  const flecks = batch('Shot brass', new T.CylinderGeometry(.21, .21, 1, 12), brass, 2)
  // Queue all three shaders at scene setup so the first click isn't the
  // first time the driver sees these materials. No polling after disposal.
  preloadRenderer?.compile?.(scene, camera)
  const pose = new T.Object3D()
  const pool = Array.from({ length: limit }, () => ({ start: -Infinity }))
  let cursor = 0, currentId, previousTime = -Infinity, previousAge = Infinity
  let previousCount, previousSide, disposed = false, pulse = -Infinity

  let waiting = false
  function reset() {
    waiting = false
    pulse = -Infinity
    flash.visible = streaks.visible = flecks.visible = false
    streaks.count = flecks.count = 0
    for (let i = 0; i < limit; i++) pool[i].start = -Infinity
  }

  function particles(time, width, side) {
    let n = 0
    for (let i = 0; i < limit; i++) {
      const item = pool[i]
      const t = time - item.start
      if (t < 0 || t >= lifetime) continue
      const speed = 2.82 + .47 * item.variation
      const rise = 1.47 + .41 * item.variation
      const x = item.x * width + side * speed * t
      const y = 1 - item.y + t * (rise - 3.7 * t)
      if (x < -.07 || x > width + .07 || y > 1.07) continue
      const opacity = 1 - smoothstep(t, .125, lifetime)
      const size = .045 + .009 * smoothstep(t, 0, .09)
      pose.position.set(x, y, 0)
      pose.scale.setScalar(size)
      pose.rotation.set(.93 * sin(30 * t), t * 24, side * (item.turn + t * 13), 'ZXY')
      pose.updateMatrix()
      flecks.setMatrixAt(n, pose.matrix)
      flecks.geometry.attributes.weight.setX(n, opacity)
      const vx = side * speed, vy = rise - 7.4 * t
      const lag = .012 * smoothstep(t, 0, .028)
      pose.position.set(x - vx * lag, y - vy * lag, 0)
      pose.rotation.set(0, 0, atan2(vy, vx))
      pose.scale.set(2 * lag * hypot(vx, vy), .018, 1)
      pose.updateMatrix()
      streaks.setMatrixAt(n, pose.matrix)
      streaks.geometry.attributes.weight.setX(n++, 1 - smoothstep(t, .032, .13))
    }
    flecks.visible = streaks.visible = n > 0
    flecks.count = streaks.count = n
    if (n) {
      flecks.instanceMatrix.needsUpdate = streaks.instanceMatrix.needsUpdate = true
      flecks.geometry.attributes.weight.needsUpdate = streaks.geometry.attributes.weight.needsUpdate = true
    }
  }

  function draw(renderer, motion, time, width, anchors, visible) {
    if (disposed) return false
    const { shotAge, shotCount, weaponId: id, left } = motion
    const side = left ? -1 : 1
    // These two gestures release their particle on the returning hand beat.
    // An interruption drops the pending accent along with the visible ones.
    const delay = id === 'bucky' || id === 'marshal' ? .32 : 0
    const changed = currentId !== id || side !== previousSide || time < previousTime
    if (changed || motion.seekPose) reset()
    // The count may reset to one after a pause between clicks. Compare the
    // simulation timestamps as well, with tolerance for floating-point drift.
    const event = motion.seekPose || shotCount !== previousCount || shotAge < previousAge - 1e-6 ||
      time - shotAge > previousTime - previousAge + 1e-6
    previousTime = time
    previousAge = shotAge
    previousCount = shotCount
    currentId = id
    previousSide = side
    if (!visible || !id || !anchors || motion.slot === 3 || motion.castKind || motion.volleyCount ||
        motion.reload || motion.inspect || !(shotCount > 0) || !(shotAge >= 0 && shotAge < lifetime + delay) ||
        !Number.isFinite(time) || !Number.isFinite(width) || width <= 0) {
      reset()
      return false
    }
    if (aspect.value !== width) {
      camera.right = aspect.value = width
      camera.updateProjectionMatrix()
    }
    if (event) {
      const start = time - shotAge
      const phase = (shotCount * 2.4 + start * 17) % (Math.PI * 2)
      turn.value = phase
      shape.value = id === 'sheriff' ? 1 : id === 'ghost' ? 2 : 0
      pulse = valid(anchors.flash) ? start : -Infinity
      waiting = id !== 'sheriff' && id !== 'shorty'
      redBand.value = id === 'bucky' ? 1 : 0
    }
    if (waiting && shotAge + 1e-9 >= delay) {
      waiting = false
      if (valid(anchors.spark)) {
        const item = pool[cursor]
        cursor = (cursor + 1) % limit
        item.start = Math.min(time, time - shotAge + delay)
        item.x = anchors.spark[0]
        item.y = anchors.spark[1]
        item.variation = sin(turn.value)
        item.turn = .69 + .86 * cos(turn.value)
      }
    }
    age.value = time - pulse
    flash.visible = age.value < .18 && !!valid(anchors.flash)
    if (flash.visible) {
      const size = id === 'sheriff' ? .21 : id === 'shorty' ? .159 : id === 'stinger' ? .082 :
        id === 'ghost' ? .078 : motion.slot === 2 ? .111 : .128
      flash.scale.setScalar(size)
      flash.position.set(anchors.flash[0] * width, 1 - anchors.flash[1], 0)
    }
    if (valid(anchors.spark)) particles(time, width, side)
    else streaks.visible = flecks.visible = false
    if (!flash.visible && !flecks.visible) return false
    renderer.render(scene, camera)
    return true
  }

  function dispose() {
    if (disposed) return
    disposed = true
    for (const mesh of scene.children) {
      mesh.dispose?.()
      mesh.material.dispose()
      mesh.geometry.dispose()
    }
    scene.clear()
  }
  return { draw, dispose }
}
