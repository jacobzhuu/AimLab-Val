import * as T from 'three'

// Wind is drawn in the hands pass but stays in screen space. Each stroke
// is a quadratic ribbon. Pack the visible strokes into a single dynamic mesh
// so the effect costs nothing when idle and has no full-screen filter pass.
const steps = 10
const capacity = 160
const stride = 9
const pointsPerStroke = 2 * (steps + 1)
const { sin, cos, abs, max, min, PI } = Math
const { smoothstep: ease } = T.MathUtils
const fract = (x) => x - Math.floor(x)
const pulse = (t, attack, hold, end) => ease(t, 0, attack) * (1 - ease(t, hold, end))

// Constant seeds keep the curve positions identical at any refresh rate.
const seeds = Array.from({ length: 64 }, (_, i) => {
  const a = fract(0.61803399 * i + 0.031) * PI * 2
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
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      attribute vec2 heading;
      attribute vec4 style;
      varying vec2 st;
      varying vec2 screen;
      varying vec3 params;
      void main(){
        float aspect = projectionMatrix[1][1]/projectionMatrix[0][0];
        vec2 axis = vec2(heading.x * aspect, heading.y);
        vec2 across = vec2(-axis.y/aspect, axis.x) / max(.0001, length(axis));
        float t = style.x;
        float taper = .05 + .95 * (4.*t*(1.-t)) * (.55+t);
        screen = position.xy + across * position.z * taper;
        st = vec2(t, sign(position.z));
        params = style.yzw;
        gl_Position = vec4(screen,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      varying vec2 screen;
      varying vec3 params;
      void main(){
        float t = st.x;
        float softness = params.y;
        float threshold = params.z;
        float peripheral = smoothstep(threshold, threshold+.30, length(screen));
        float ends = smoothstep(0.,.22,t)*smoothstep(0.,.32,1.-t);
        float d = abs(st.y);
        float veil = max(0.,1.-d*d);
        float crest = 1.-smoothstep(.05, .17+fwidth(st.y)*.36, abs(st.y-.07));
        float thread = 1.-smoothstep(.01,.068+fwidth(st.y)*.18, abs(st.y+.59-.37*t*t));
        float filament = crest + thread * .35 * smoothstep(.28,.85,t);
        float shine = mix(filament,.32*veil,softness);
        vec3 tint = mix(vec3(.026,.61,.93),vec3(.25,1.,.81),t);
        tint = mix(tint,vec3(.91,1.,1.),clamp(shine,0.,1.));
        float opacity = params.x * peripheral * ends * veil * (.27*veil + .77*shine);
        gl_FragColor = vec4(tint, min(.76, opacity));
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
  function stroke(x0, y0, cx, cy, x1, y1, width, power, soft = 0, clear = 0.41) {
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

  // Fast optical flow follows the inverse of camera translation. Moving
  // backwards contracts the streaks and a side dash sweeps them laterally.
  function dash(t, strength, x, z) {
    const side = abs(x)
    const radial = 1 - side
    for (let i = 0; i < 56; i++) {
      const { x: ax, y: ay, k, p, w } = seeds[i]
      const u = fract(p + t * (2.3 + k * 1.4))
      const f = z < 0 ? 1 - u : u
      const r = 0.29 + 1.08 * f
      const px = ax * r * radial + (1.72 - 3.44 * u) * x
      const py = ay * r * radial + side * (w * 1.99 - 1)
      const q = (0.21 + 0.62 * w) * (z < 0 ? -1 : 1)
      const dx = ax * q * radial - (0.38 + 0.91 * k) * x
      const dy = ay * q * radial + side * (p - 0.5) * 0.18
      const curl = (p - 0.5) * (0.06 + 0.12 * side)
      const opacity = strength * pulse(u, 0.24, 0.78, 1) * (0.38 + 0.57 * k)
      const width = i % 6 === 0 ? 0.042 : 0.006 + 0.015 * w
      stroke(
        px - dx * 0.5,
        py - dy * 0.5,
        px - dy * curl,
        py + dx * curl,
        px + dx * 0.5,
        py + dy * 0.5,
        width,
        opacity,
      )
    }
    for (const s of [-1, 1]) {
      stroke(s * 1.13, -1.45, s * 0.87, 0, s * 1.13, 1.45, 0.32, strength * 0.56, 1)
      stroke(-1.5, s * 1.18, 0, s * 0.84, 1.5, s * 1.18, 0.15, strength * 0.4, 1)
    }
  }

  // A short opening spiral gives way to a much quieter ready indicator.
  function charge(t, progress, opening, ready) {
    for (const s of [-1, 1]) {
      const phase = t * 2.7 + s
      const x = 0.935 + 0.022 * sin(phase)
      const strength = ready * (0.28 + 0.085 * cos(phase)) + opening * 0.66
      stroke(s * 1.11, -1.05, s * (x - 0.2), -0.42, s * 1.08, 0.81, 0.065, strength, 0.18)
      stroke(s * 1.03, -0.83, s * (x - 0.075), -0.24, s * 1.035, 0.65, 0.011, strength, 0.05)
      stroke(s * 1.18, -1.13, s * 0.81, -0.33, s * 1.16, 0.74, 0.27, strength * 0.65, 1)
      if (opening) {
        const y = -1 + 2.47 * progress
        stroke(1.09 * s, y - 1.2, 0.58 * s, y - 0.2, 1.12 * s, y + 0.27, 0.044, opening * 0.67)
      }
    }
  }

  function lift(t, elapsed, force, glide) {
    const rise = force + glide * 0.29
    if (force > 0.005)
      for (let i = 0; i < 30; i++) {
        const { k, p, w } = seeds[i]
        const u = fract(p + elapsed * (1.82 + 0.85 * k))
        const s = i % 2 ? -1 : 1
        const x = s * (0.42 + 0.63 * w)
        const y = 1.57 - u * 3.15
        const height = 0.19 + 0.72 * k
        stroke(
          x - 0.11 * s,
          y + height,
          x + s * 0.13,
          y,
          x - 0.07 * s,
          y - height,
          0.008 + 0.022 * p,
          force * (0.32 + 0.55 * k) * pulse(u, 0.21, 0.79, 1),
          0.03,
          0.48,
        )
      }
    for (const s of [-1, 1]) {
      const bow = sin(t * 6 + s) * 0.105
      stroke(0.37 * s, -1.21, s * (1.25 + bow), -0.53, s * 0.88, 1.26, 0.14, rise * 0.75, 0.28)
      stroke(0.43 * s, -1.12, s * (1.23 + bow), -0.54, s * 0.79, 1.4, 0.024, rise * 0.72)
      stroke(0.67 * s, -1.26, s * (1.21 + bow), 0.21, s * 0.87, 1.05, 0.25, rise * 0.68, 1)
    }
  }

  function motes(t, strength) {
    for (let i = 0; i < 26; i++) {
      const { p, k, w } = seeds[i]
      const u = fract(p + t * (0.45 + 0.29 * w))
      const x = (i % 2 ? 1 : -1) * (0.56 + 0.41 * k) + 0.055 * sin(t * 4 + p * 16 + 4 * u)
      const y = -1.08 + u * 2.19
      const height = 0.009 + 0.064 * k * k
      stroke(
        x,
        y - height,
        x + 0.023 * w,
        y,
        x + 0.031 * w,
        y + height,
        0.004 + 0.009 * w,
        strength * (0.57 + 0.42 * k) * sin(PI * u),
        0.12,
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

  function volley(m, hand) {
    const count = m.volleyAll ? min(5, m.volleyCount || 5) : 1
    const phase = m.volleyProgress || 0
    for (let i = 0; i < count; i++) {
      const side = hand * (m.volleyAll ? (i % 2 ? -1 : 1) : m.volleySide || 1)
      const y = (m.volleyAll ? 0.24 * (i - 2) : -0.29) + 0.15 * phase
      const width = m.volleyAll ? 0.031 : 0.046
      stroke(
        side * (1.1 - 0.44 * phase),
        y - 0.31,
        side * 0.52,
        y + 0.15,
        side * 0.06,
        y * 0.19,
        width,
        m.volley * (m.volleyAll ? 0.71 : 0.92),
        0.08,
        0.32,
      )
      stroke(
        side * 0.91,
        y - 0.31,
        side * 0.56,
        y + 0.12,
        side * 0.12,
        y * 0.19,
        width * 2.14,
        m.volley * 0.37,
        1,
        0.32,
      )
    }
  }

  function update(time, m = {}) {
    const p = m.castProgress || 0
    const t = m.castTime || 0
    const hand = m.left ? -1 : 1
    const strength = max(m.surge || 0, m.castKind === 'dash' ? pulse(p, 0.085, 0.48, 1) : 0)
    if (strength > 0.005) dash(m.castKind === 'dash' ? t : time, strength, m.dashX || 0, m.dashZ ?? 1)
    const opening = m.castKind === 'prime' ? pulse(p, 0.21, 0.64, 1) : 0
    if (opening || m.primed) charge(time, p, opening, m.primed || 0)
    const ascent = m.castKind === 'lift' ? pulse(p, 0.115, 0.58, 1) : 0
    if (ascent || m.glide) lift(time, t, ascent, m.glide || 0)
    const aura = m.castKind === 'storm' ? pulse(p, 0.15, 0.62, 1) : 0
    if (aura) unfold(p, aura)
    const drift = max(m.glide || 0, 0.77 * ascent, aura, opening)
    if (drift > 0.005) motes(time, drift)
    if (m.volley) volley(m, hand)
    upload()
  }
  return { update, dispose }
}
