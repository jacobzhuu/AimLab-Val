import * as T from 'three'
import { castTimes, dashDuration, dashWindow } from './controller.js'

// Wind is drawn in the hands pass but stays in screen space. Each stroke
// is a quadratic ribbon. Pack the visible strokes into a single dynamic mesh
// so the effect costs nothing when idle. Only the dash can blur the world.
const steps = 16
const capacity = 88
const stride = 10
const pointsPerStroke = 2 * (steps + 1)
const { sin, cos, abs, max, min, PI } = Math
const { smoothstep: ease } = T.MathUtils
const fract = (x) => x - Math.floor(x)
const pulse = (t, attack, hold, end) => ease(t, 0, attack) * (1 - ease(t, hold, end))
const silk = 0,
  streak = 1,
  flash = 2

// A single triangle samples only the scene rendered before the hands pass.
// The framebuffer already contains display-space colours, so the shader
// writes the average directly without applying another output transform.
function createDashBlur() {
  const size = new T.Vector2()
  const camera = new T.Camera()
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const sourceMap = { value: null }
  const flow = { value: new T.Vector2() }
  const material = new T.ShaderMaterial({
    uniforms: { sourceMap, flow },
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    vertexShader: `
      varying vec2 screen;
      void main(){
        screen = position.xy;
        gl_Position = vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 screen;
      uniform sampler2D sourceMap;
      uniform vec2 flow;
      void main(){
        vec2 coord = .5+.5*screen;
        vec2 axis = vec2(flow.x,0.) + flow.y*screen;
        vec2 offset = axis*smoothstep(.15,.69,length(screen));
        vec3 color = texture2D(sourceMap,coord).rgb;
        // Stagger adjacent sample positions to avoid stripes on high-contrast edges.
        float jitter = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
        for (int i=1; i<=3; ++i) {
          vec2 d = offset*(float(i)+jitter);
          color += texture2D(sourceMap,coord+d).rgb + texture2D(sourceMap,coord-d).rgb;
        }
        gl_FragColor = vec4(color*(1./7.),1.);
      }`,
  })
  const screen = new T.Mesh(geometry, material)
  screen.frustumCulled = false
  function draw(renderer, motion, weight) {
    renderer.getDrawingBufferSize(size)
    if (!size.x || !size.y || max(size.x, size.y) > renderer.capabilities.maxTextureSize) return
    const prev = sourceMap.value
    if (!prev || prev.image.width !== size.x || prev.image.height !== size.y) {
      prev?.dispose()
      const frame = new T.FramebufferTexture(size.x, size.y)
      frame.magFilter = frame.minFilter = T.LinearFilter
      sourceMap.value = frame
    }
    flow.value.set(-(motion.dashX || 0), motion.dashZ ?? 1).multiplyScalar(weight)
    renderer.copyFramebufferToTexture(sourceMap.value)
    const autoClear = renderer.autoClear
    try {
      renderer.autoClear = false
      renderer.render(screen, camera)
    } finally {
      renderer.autoClear = autoClear
    }
  }
  function dispose() {
    geometry.dispose()
    material.dispose()
    sourceMap.value?.dispose()
  }
  return { draw, dispose }
}

// Constant seeds keep the curve positions identical at any refresh rate.
const seeds = Array.from({ length: 34 }, (_, i) => {
  const a = fract(0.61803399 * i + 0.031) * PI * 2 + 0.088 * sin(3.71 * i)
  const length = max(abs(cos(a)), abs(sin(a)))
  return {
    x: cos(a) / length,
    y: sin(a) / length,
    p: fract((i + 2) * 0.75487767),
    k: fract((i + 3) * 0.41421356),
    w: fract((i + 1) * 0.32471796),
  }
})

function ribbons(scene) {
  const vertices = new T.InterleavedBuffer(new Float32Array(capacity * pointsPerStroke * stride), stride)
  vertices.setUsage(T.DynamicDrawUsage)
  const triangles = []
  for (let i = 0; i < capacity; i++) {
    for (let j = 0; j < steps; j++) {
      const a = i * pointsPerStroke + 2 * j
      triangles.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setIndex(triangles)
  geometry.setAttribute('position', new T.InterleavedBufferAttribute(vertices, 3, 0))
  geometry.setAttribute('heading', new T.InterleavedBufferAttribute(vertices, 2, 3))
  geometry.setAttribute('style', new T.InterleavedBufferAttribute(vertices, 4, 5))
  geometry.setAttribute('profile', new T.InterleavedBufferAttribute(vertices, 1, 9))
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      attribute vec2 heading;
      attribute vec4 style;
      attribute float profile;
      varying vec2 st;
      varying vec2 screen;
      varying vec4 params;
      void main(){
        float aspect = projectionMatrix[1][1]/projectionMatrix[0][0];
        vec2 axis = vec2(heading.x * aspect, heading.y);
        vec2 across = vec2(-axis.y/aspect, axis.x) / max(.0001, length(axis));
        float t = style.x;
        float taper = .04 + .96 * (4.*t*(1.-t)) * (.56+t);
        vec2 p = position.xy;
        if(profile > 1.5){
          // Keep the release arcs in the same projection as the hand rig.
          p *= vec2(projectionMatrix[0][0]*1.0264, projectionMatrix[1][1]*.57735);
        }else if(profile > .5){
          taper = smoothstep(0.,.09,t)*(1.-.96*t);
        }
        screen = p + across * position.z * taper;
        st = vec2(t, sign(position.z));
        params = vec4(style.yzw,profile);
        // Opaque hands occlude the wind. A short flash can pass in front.
        gl_Position = vec4(screen,profile > 1.5 ? 0. : .9999,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      varying vec2 screen;
      varying vec4 params;
      void main(){
        float t = st.x;
        float softness = params.y;
        float threshold = params.z;
        float peripheral = smoothstep(threshold, threshold+.21, length(screen));
        float ends = smoothstep(0.,.21,t)*smoothstep(0.,.29,1.-t);
        float d = abs(st.y);
        float veil = max(0.,1.-d*d);
        float aa = min(.42,fwidth(st.y)*.31);
        float core = 1.-smoothstep(.06,.29+aa,d);
        float thread = 1.-smoothstep(.01,.056+aa,abs(st.y+.58-.38*t*t));
        float shape = mix(.27*veil+.71*core+.28*thread,.79*veil*veil,softness);
        vec3 tint = mix(vec3(.74,.85,.91),vec3(1.),.38+.62*core);
        if(params.w > 1.5){
          tint = mix(vec3(.025,.94,.72),vec3(.93,1.,1.),core);
          shape = .52*veil + .81*core + .33*thread;
        }else if(params.w > .5){
          tint = mix(vec3(.59,.84,1.),vec3(1.),core);
          shape = .55*veil+.49*core;
          ends = smoothstep(0.,.11,t)*(1.-smoothstep(.2,.95,t));
        }
        float opacity = params.x * peripheral * ends * veil * shape;
        gl_FragColor = vec4(tint,min(.96,opacity));
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Wind ribbons'
  mesh.visible = mesh.frustumCulled = false
  mesh.renderOrder = 300
  scene.add(mesh)
  const buffer = vertices.array
  let count = 0
  function stroke(x0, y0, cx, cy, x1, y1, width, power, soft = 0, clear = 0.41, profile = silk) {
    if (power < 0.005 || count >= capacity) return
    let k = count++ * pointsPerStroke * stride
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        u = 1 - t
      const ax = u * x0 + t * cx,
        ay = u * y0 + t * cy
      const bx = u * cx + t * x1,
        by = u * cy + t * y1
      for (let side = -1; side <= 1; side += 2) {
        buffer[k++] = ax * u + bx * t
        buffer[k++] = ay * u + by * t
        buffer[k++] = width * side
        buffer[k++] = bx - ax
        buffer[k++] = by - ay
        buffer[k++] = t
        buffer[k++] = power
        buffer[k++] = soft
        buffer[k++] = clear
        buffer[k++] = profile
      }
    }
  }
  function upload() {
    geometry.setDrawRange(0, 6 * steps * count)
    mesh.visible = count > 0
    if (!count) return
    vertices.clearUpdateRanges()
    vertices.addUpdateRange(0, count * pointsPerStroke * stride)
    vertices.needsUpdate = true
    count = 0
  }
  function dispose() {
    mesh.removeFromParent()
    geometry.dispose()
    material.dispose()
  }
  return { stroke, upload, dispose }
}

export function createGust(scene) {
  const { stroke, upload, dispose } = ribbons(scene)

  let blurPass
  function blur(renderer, motion, quality) {
    if (!quality) {
      if (blurPass) {
        blurPass.dispose()
        blurPass = undefined
      }
      return
    }
    if (motion.castKind !== 'dash' || motion.dashStopped) return
    const strength = pulse(motion.castTime / dashDuration, 0.12, 0.72, 1)
    if (!(strength > 0.005)) return
    blurPass ??= createDashBlur()
    blurPass.draw(renderer, motion, strength * (quality === 2 ? 0.0063 : 0.0044))
  }

  // Translate sideways, expand on approach or contract on retreat. One
  // continuous fan travels with the displacement, then clears for recovery.
  function dash(progress, strength, x, z) {
    const side = abs(x)
    const radial = 1 - side * side
    const travel = ease(progress, 0, 1)
    const rays = seeds.length - Math.floor(18 * side)
    for (let i = 0; i < rays; i++) {
      const { x: ax, y: ay, k, p, w } = seeds[i]
      const u = min(1, progress * (0.69 + k * 0.29) + w * 0.17)
      const r = (z < 0 ? 1.1 - u * 0.4 : 0.23 + u * 0.36) * (0.7 + 0.73 * k)
      const length = 0.23 + 0.94 * travel + 0.24 * p
      const reach = z < 0 ? -min(r, length) : length
      const hx = ax * r * radial + x * (1.62 - 2.38 * u - 0.56 * p)
      const hy = ay * r * radial + side * (fract(w + k * 0.61) * 1.96 - 0.98)
      const dx = ax * reach * radial - x * (0.46 + 0.92 * k)
      const dy = ay * reach * radial + side * (p - 0.5) * 0.029
      const width = (0.005 + 0.025 * p * p) * (1 - 0.27 * side)
      const opacity = strength * (0.37 + 0.83 * k) * (1 - 0.39 * side)
      stroke(hx, hy, hx + dx * 0.5, hy + dy * 0.5, hx + dx, hy + dy, width, opacity, 0, 0.31, streak)
    }
  }

  // A soft roll rises from each lower corner. The narrower edge streams
  // continue through the wind-up, even if another cast takes over the hands.
  function charge(t, opening, sustain, ready) {
    for (const s of [-1, 1]) {
      const a = t * 2.83 + 0.74 * s
      if (opening > 0.005) {
        const u = ease(t, 0, 0.43)
        const y = -0.96 + 1.43 * u
        const bow = 0.56 + 0.13 * sin(4.3 * u + s)
        stroke(1.09 * s, y - 1.28, bow * s, y - 0.29, 1.14 * s, y + 1.19, 0.115, opening, 0.94)
        stroke(1.13 * s, y - 1.31, (bow - 0.13) * s, y - 0.18, 1.17 * s, y + 0.88, 0.021, opening, 0.22)
        stroke(1.12 * s, y - 0.31, 0.59 * s, y + 0.47, 0.92 * s, y + 0.54, 0.025, opening * 0.93, 0.39)
      }
      const strength = sustain * (0.41 + 0.08 * sin(a)) + ready * 0.23
      const x = 0.967 + 0.017 * sin(a)
      stroke(s * 1.06, -1.35, s * (x - 0.08), -0.3, s * 1.04, 1.32, 0.22, strength * 0.55, 1)
      for (let j = 0; j < 3; j++) {
        const v = fract(t * (0.62 + j * 0.072) + j / 3 + s * 0.06)
        const y = -1.46 + 2.94 * v
        const bend = 0.059 * sin(a + j * 2.5)
        const weight = strength * pulse(v, 0.19, 0.78, 1)
        stroke(
          s * (x + bend),
          y - 1.01,
          s * (x - bend),
          y,
          s * (x + 0.04),
          y + 0.93,
          j === 1 ? 0.012 : 0.055,
          weight,
          j === 1 ? 0.09 : 0.66,
        )
      }
    }
  }

  // The two curling fronts follow the wrist crossing. They open and
  // flatten toward the lower corners while the camera gains height.
  function lift(elapsed, hand) {
    const force = pulse(elapsed, 0.136, 0.225, 0.49)
    if (force < 0.005) return
    for (const side of [-1, 1]) {
      const s = side * hand
      const offset = side === 1 ? 0 : 0.058
      const t = elapsed - offset
      const sweep = ease(t, 0.07, 0.32)
      const strength = force * ease(t, 0.018, 0.094)
      const x = s * (-0.13 - 0.27 * sweep)
      const y = -0.045 - 0.22 * sweep - offset * 3.2
      const bottom = y - 0.36 - 0.11 * sweep
      const bow = s * (-0.94 + 1.38 * sweep)
      const cy = y - 0.65 + 0.75 * sweep
      const end = s * (0.34 + 0.86 * sweep)
      stroke(x, y, bow, cy, end, bottom, 0.115, strength * 0.96, 0.99, 0.3)
      stroke(x, y + 0.07, bow + 0.07 * s, cy - 0.05, end, bottom - 0.14, 0.033, strength * 0.89, 0.61, 0.3)
      stroke(
        x - 0.07 * s,
        y + 0.04,
        bow - 0.07 * s,
        cy - 0.07,
        end,
        bottom - 0.22,
        0.012,
        strength * 0.53,
        0.35,
        0.3,
      )
    }
  }

  // Drifting has the opposite optical flow to the launch. Keep it confined
  // to the edges, so holding jump never obscures a long view of the range.
  function drift(t, weight) {
    for (let i = 0; i < 12; i++) {
      const { p, k, w } = seeds[i]
      const u = fract(p + t * (0.47 + 0.34 * w))
      const s = i % 2 ? 1 : -1
      const x = s * (0.737 + 0.24 * k)
      const y = -1.25 + u * 2.5
      const height = 0.067 + 0.32 * k
      stroke(
        x,
        y - height,
        x + 0.08 * s,
        y,
        x + 0.02 * s,
        y + height,
        0.007 + 0.026 * w,
        weight * 0.34 * sin(PI * u),
        0.56,
      )
    }
  }

  function unfold(progress, strength) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const a = progress * 3.36 - 1.46 - 0.26 * i
        const x = 0.94 * s * cos(a)
        const y = 0.94 * sin(a)
        stroke(
          0.93 * s * cos(a - 1.16),
          0.94 * sin(a - 1.16),
          1.07 * s * cos(a - 0.58),
          1.03 * sin(a - 0.58),
          x,
          y,
          i === 1 ? 0.092 : 0.019,
          strength * (0.87 - 0.13 * i),
          i === 1 ? 0.38 : 0,
        )
      }
    }
  }

  // Independent arcs leave a hollow flash at the releasing side. Origins
  // are expressed in the hand camera's reference projection (16:9, 60°).
  function volley(m, hand) {
    const count = min(5, m.volleyCount || 5)
    const phase = m.volleyProgress || 0
    const move = ease(phase, 0.02, 0.68)
    const strength = m.volley * (1 - ease(phase, 0.48, 0.92))
    if (strength < 0.005) return
    for (let i = m.volleyAll ? 1 : count; i <= count; i++) {
      const side = hand * ((!m.volleyAll && m.volleySide) || (i % 2 ? 1 : -1) * (m.fanSign || 1))
      const px = i > 3 ? 0.72 : i > 1 ? 0.7 : 0
      const py = i > 3 ? -0.12 : i > 1 ? -0.4 : -0.72
      const x = px * (1 - 0.22 * move)
      const y = py * (1 - 0.34 * move)
      const radius = (0.046 + move * 0.18) * (m.volleyAll ? 0.68 : 1)
      const rx = radius * 0.5625
      for (let j = 0; j < 5; j++) {
        const a = phase * 2.15 + j * PI * 0.4
        const arc = j % 2 ? 0.83 : 0.99
        const stretch = 2 - cos(arc)
        stroke(
          side * (x + rx * cos(a - arc)),
          y + radius * sin(a - arc),
          side * (x + rx * stretch * cos(a)),
          y + radius * stretch * sin(a),
          side * (x + rx * cos(a + arc)),
          y + radius * sin(a + arc),
          0.052 + 0.036 * sin(a + 1.5) ** 2,
          strength * 1.22,
          0,
          0.3,
          flash,
        )
      }
    }
  }

  function update(time, m = {}) {
    const p = m.castProgress || 0
    const t = m.castTime || 0
    const hand = m.left ? -1 : 1
    const rushing = m.castKind === 'dash'
    if (rushing) {
      const progress = t / dashDuration
      const strength = pulse(progress, 0.11, 0.72, 1.1) * (m.dashStopped ? (m.surge || 0) * 0.18 : 1)
      if (strength > 0.005) dash(progress, strength, m.dashX || 0, m.dashZ ?? 1)
    }
    const age = m.primeTime ?? (m.castKind === 'prime' ? p * 0.42 : -1)
    const opening = pulse(age, 0.145, 0.225, 0.418)
    const sustain = max(pulse(age, 0.31, castTimes.prime, castTimes.prime + 0.19), m.primed || 0)
    if (!rushing && (opening || sustain)) {
      // At expiry only the decaying intensity remains. Freeze the contours
      // at the end of the window so they don't jump to the global clock.
      const phase = age >= 0 ? age : m.primeTime === -1 ? castTimes.prime + dashWindow : time
      charge(phase, opening, sustain, pulse(age - castTimes.prime + 0.05, 0.075, 0.12, 0.29))
    }
    if (m.castKind === 'lift') lift(t, hand)
    if (m.glide > 0.005) drift(time, m.glide)
    const aura = m.castKind === 'storm' ? pulse(p, 0.15, 0.62, 1) : 0
    if (aura) unfold(p, aura)
    if (m.volley) volley(m, hand)
    upload()
  }
  return {
    update,
    blur,
    dispose() {
      blurPass?.dispose()
      dispose()
    },
  }
}
