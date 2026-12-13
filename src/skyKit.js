import * as T from 'three'

const { PI, sin, cos } = Math
const { smoothstep: ease, clamp, lerp } = T.MathUtils
const tau = 2 * PI
const ramp = (x, a, b, c, d) => ease(x, a, b) * (1 - ease(x, c, d))
const releaseActive = (m) => m.volleyCount > 0 && m.volleyProgress >= 0 && m.volleyProgress < 1
const armed = (m) => (m.blades > 0 && m.storm > 0.02) || m.castKind === 'storm'

// Clear the old pose before switching to the open hands. The primary,
// secondary and free-standing paired grip all use this same transition.
export function castDrop(m) {
  const p = m.castProgress ?? 0
  if (m.castKind === 'storm') return ease(p, 0, 0.1)
  if (m.castKind === 'cloud') return ramp(p, 0, 0.14, 0.68, 1)
  if (m.castKind === 'lift' || m.castKind === 'dash') return ramp(p, 0, 0.1, 0.78, 1)
  return 0
}
export function skyHands(m) {
  if (m.castKind === 'storm' && (m.castProgress ?? 1) < 0.1) return false
  return armed(m) || releaseActive(m) || castDrop(m) >= 0.999
}

const charcoal = 0x101927,
  lining = 0x233743,
  shield = 0x334f5c,
  piping = 0x55818d
const skin = 0xd38a6a,
  nail = 0xefafa1,
  pale = 0xcae6ea,
  aqua = 0x8ffff4
const axial = new T.Vector3(0, 0, 1)

function part(parent, name) {
  const g = new T.Group()
  g.name = name
  parent.add(g)
  return g
}

// One articulated left glove, mirrored at the wrist for the other side.
// The finger curl pivots on the two knuckles; the elbow stays outside the
// crop when the palm turns over. Coordinates here are in the rig's mm.
function glove(sky, side, build, sweep, fabric) {
  const wrist = part(sky, side < 0 ? 'Wind left' : 'Wind right')
  const palm = part(wrist, 'Open glove')
  palm.scale.x = -side
  const cuff = part(wrist, 'Wind cuff')
  const lit = new T.MeshBasicMaterial({ vertexColors: true })
  const leather = new T.MeshPhongMaterial({ vertexColors: true, specular: 0x324556, shininess: 19 })
  build(palm, fabric, ({ piece, box }) => {
    piece(
      sweep(
        [
          [0, 0, 17, 42, 39],
          [0, -1, 0, 49, 42],
          [2, 1, -36, 62, 44],
          [2, 0, -77, 73, 37],
          [0, 1, -107, 73, 32],
          [3, 0, -125, 64, 27],
          [7, 0, -132, 45, 18],
        ],
        18,
      ),
      lining,
    )
    piece(
      sweep(
        [
          [0, 0, 11, 46, 42],
          [0, 1, -4, 50, 45],
          [0, 2, -14, 54, 44],
        ],
        20,
      ),
      charcoal,
    )
    piece(
      sweep(
        [
          [0, 32, -14, 34, 11],
          [-1, 32, -44, 54, 15],
          [0, 28, -88, 63, 13],
          [0, 25, -105, 53, 8],
        ],
        16,
      ),
      charcoal,
    )
    piece(
      sweep(
        [
          [0, 39, -23, 29, 8],
          [0, 41, -42, 44, 9],
          [-7, 38, -62, 48, 9],
          [-13, 36, -91, 36, 6],
        ],
        18,
      ),
      shield,
    )
    piece(
      sweep(
        [
          [21, -15, -5, 14, 18],
          [31, -18, -34, 26, 26],
          [39, -18, -60, 22, 21],
          [54, -19, -76, 13, 15],
        ],
        16,
      ),
      charcoal,
    )
    // Palm-side padding stays visible when the wrists turn up.
    piece(
      sweep(
        [
          [-38, -20, -19, 10, 13],
          [-36, -21, -49, 21, 18],
          [-38, -21, -78, 20, 12],
          [-42, -19, -101, 11, 10],
        ],
        16,
      ),
      charcoal,
    )
    piece(
      sweep(
        [
          [-6, -36, -19, 21, 5],
          [-7, -39, -38, 24, 8],
          [-2, -35, -68, 35, 5],
          [0, -32, -81, 28, 2],
        ],
        16,
      ),
      shield,
    )
    for (let i = 0; i < 4; i++) {
      const x = 48 - i * 32
      box(charcoal, x, 25, -111 + (i === 3 ? 10 : 0), 30, 15, 30, 6, 0.12, 0.04 * (i - 1.5))
      box(shield, x, 32, -111 + (i === 3 ? 10 : 0), 23, 8, 23, 3, 0.12, 0.04 * (i - 1.5))
      box(piping, x, 35, -115 + (i === 3 ? 10 : 0), 12, 3, 3, 1, 0.12, 0.04 * (i - 1.5))
    }
  })
  build(palm, lit, ({ box }) => {
    box(pale, -15, 50, -50, 10, 3, 38, 1, -0.08, 0.56)
    box(pale, 1, 50, -56, 10, 3, 30, 1, -0.08, -0.34)
    box(aqua, 13, 48, -65, 5, 3, 25, 1, -0.13, -0.34)
    box(aqua, -14, -46, -41, 4, 2, 19, 1, 0.11, 0.47)
    box(pale, -4, -45, -48, 4, 2, 14, 1, 0.11, -0.54)
  })

  const fingers = []
  for (let i = 0; i < 4; i++) {
    const knuckle = part(palm, 'Wind knuckle ' + i)
    knuckle.position.set(48 - i * 32, 0, [-121, -125, -122, -109][i])
    knuckle.scale.setScalar([0.99, 1.02, 0.94, 0.8][i])
    build(knuckle, fabric, ({ piece, box }) => {
      piece(
        sweep(
          [
            [0, 0, 12, 16, 19],
            [0, 0, 0, 18, 20],
            [0, 0, -19, 17, 19],
            [0, -1, -44, 16, 17],
            [0, -1, -58, 14, 15],
          ],
          14,
        ),
        charcoal,
      )
      piece(
        sweep(
          [
            [0, 0, -15, 17, 19],
            [0, 0, -19, 18, 20],
            [0, 0, -32, 17, 19],
            [0, 0, -36, 16, 18],
          ],
          14,
        ),
        lining,
      )
      box(piping, 0, 19, -20, 15, 2, 4, 1)
    })
    const fingertip = part(knuckle, 'Wind fingertip ' + i)
    fingertip.position.set(0, -1, -51)
    build(fingertip, leather, ({ piece, box }) => {
      piece(
        sweep(
          [
            [0, 0, 9, 14, 16],
            [0, 0, 0, 16, 17],
            [0, 0, -16, 15, 16],
            [0, 0, -22, 15, 15],
          ],
          14,
        ),
        lining,
      )
      piece(
        sweep(
          [
            [0, 0, -10, 16, 17],
            [0, 0, -18, 16, 17],
            [0, 0, -23, 15, 16],
          ],
          14,
        ),
        charcoal,
      )
      piece(
        sweep(
          [
            [0, 0, -20, 14, 15],
            [0, -1, -27, 15, 15],
            [0, -3, -42, 14, 14],
            [0, -7, -60, 13, 13],
            [0, -9, -72, 11, 10],
            [0, -10, -77, 7, 6],
            [0, -11, -79, 2, 2],
          ],
          16,
        ),
        skin,
      )
      piece(new T.SphereGeometry(1, 12, 8).scale(8.8, 2.4, 12), nail, 0, 5, -60, -0.21)
      box(0xb26a55, 0, 10, -40, 15, 1.4, 1.6, 0.5, -0.2)
    })
    fingers.push({ knuckle, fingertip })
  }
  const thumb = part(palm, 'Wind thumb')
  thumb.position.set(41, -12, -44)
  build(thumb, leather, ({ piece }) => {
    piece(
      sweep(
        [
          [-8, 2, 12, 21],
          [9, 0, -8, 27],
          [27, -4, -19, 24],
          [48, -6, -34, 22],
          [58, -5, -45, 21],
        ],
        18,
      ),
      lining,
    )
    piece(
      sweep(
        [
          [40, -5, -28, 24],
          [48, -6, -34, 24],
          [56, -6, -43, 23],
        ],
        16,
      ),
      charcoal,
    )
    piece(
      sweep(
        [
          [53, -6, -41, 20],
          [62, -8, -53, 21],
          [72, -13, -69, 19],
          [76, -18, -86, 17],
          [76, -20, -94, 12],
          [76, -21, -99, 6],
          [76, -21, -101, 2],
        ],
        16,
      ),
      skin,
    )
    piece(new T.SphereGeometry(1, 14, 10).scale(4, 11, 15), nail, 92, -15, -79, -0.26, -0.19)
  })

  build(cuff, leather, ({ piece, box }) => {
    const band = (color, rows) =>
      piece(
        sweep(
          rows.map(([z, r, h = r]) => [0, 0, z, r, h]),
          24,
        ),
        color,
      )
    piece(
      sweep(
        [
          [-1, 0, -24, 38],
          [-2, 0, 0, 46],
          [-1, 0, 33, 48, 46],
          [0, 0, 101, 53, 51],
          [2, -2, 161, 55, 57],
          [5, -6, 244, 65, 70],
          [6, -10, 301, 74, 78],
          [2, -2, 355, 72, 73],
        ],
        24,
      ),
      skin,
    )
    band(charcoal, [
      [-14, 46],
      [-7, 51],
      [22, 53],
      [29, 48],
    ])
    band(lining, [
      [-8, 51],
      [-3, 53],
      [12, 54],
      [17, 52],
    ])
    band(charcoal, [
      [46, 52],
      [50, 58],
      [104, 62],
      [112, 55],
    ])
    band(shield, [
      [52, 58],
      [58, 60],
      [94, 63],
      [104, 62],
    ])
    band(lining, [
      [59, 61],
      [63, 62],
      [89, 64],
      [97, 63],
    ])
    for (let i = 0; i < 3; i++) box(piping, 11 * (i - 1), 63, 78, 5, 3, 24, 1, 0, -0.45)
    band(lining, [
      [332, 78],
      [341, 85],
      [356, 88],
      [390, 91],
      [650, 98],
      [824, 106],
    ])
  })
  build(cuff, lit, ({ piece }) => {
    for (const z of [52, 103]) piece(new T.TorusGeometry(z === 52 ? 59 : 63, 3, 6, 30), aqua, 0, 0, z)
  })
  const spiral = windWake(cuff, side)
  const elbow = new T.Vector3()
  const inverse = new T.Quaternion()
  function pose(time, x, y, z, pitch, yaw, roll, curl, spread, flick, glow) {
    wrist.position.set(x, y, z)
    wrist.rotation.set(pitch, side * yaw, -side * roll, 'YXZ')
    for (let i = 0; i < 4; i++) {
      const { knuckle, fingertip } = fingers[i]
      const bend = clamp(
        curl * (0.69 + 0.16 * i) -
          flick * (i === 0 ? 0.8 : i === 1 ? 0.54 : -0.32) +
          0.025 * sin(time * 4 + i),
        -0.09,
        1,
      )
      knuckle.rotation.set(-bend * 0.96 + 0.04, (i - 1.5) * (0.038 + 0.188 * spread), (1.6 - i) * 0.06, 'YXZ')
      fingertip.rotation.x = -0.088 - 1.24 * bend
    }
    thumb.rotation.set(-0.13 - curl * 0.22, -0.46 * spread + 0.52 * curl, -0.27 + 0.27 * spread)
    elbow.set(side * (678 + 0.19 * (Math.abs(x) - 340)) - x, -593 - y, -221 - z).normalize()
    inverse.copy(wrist.quaternion).invert()
    cuff.quaternion.setFromUnitVectors(axial, elbow).premultiply(inverse)
    cuff.rotateZ(-side * roll * 0.46)
    lit.color.setScalar(0.64 + glow * 0.65)
    spiral(time, glow)
  }
  return { wrist, pose }
}

// Tapered open filaments wind around each cuff. They stay in the wrist
// coordinate frame and therefore inherit the palm's direction, not the HUD.
export function windWake(parent, side) {
  const p = [],
    uv = [],
    idx = []
  for (let band = 0; band < 4; band++) {
    const start = p.length / 3
    for (let i = 0; i <= 30; i++) {
      const u = i / 30,
        r = 59 + u * (48 + band * 4),
        a = side * (u * 4.1 + band * 1.56)
      for (const k of [-1, 1]) {
        const w = (11 - 2 * band) * Math.sin(PI * u) * k
        p.push(r * cos(a), r * sin(a), 198 - 326 * u + w + 9 * band)
        uv.push(u, k)
      }
      const j = start + 2 * i
      if (i) idx.push(j - 2, j - 1, j, j, j - 1, j + 1)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  const alpha = { value: 0 }
  const mat = new T.ShaderMaterial({
    uniforms: { alpha },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 st; uniform float alpha;
      void main(){
        float a=pow(max(0.,1.-abs(st.y)),2.);
        gl_FragColor=vec4(mix(vec3(.05,.57,.85),vec3(.79,1.,.99),a),alpha*(.18+a)*sin(st.x*3.14159));
        #include <colorspace_fragment>
      }`,
  })
  mat.forceSinglePass = true
  const mesh = new T.Mesh(g, mat)
  mesh.name = 'Wrist currents'
  parent.add(mesh)
  return (t, power) => {
    mesh.visible = power > 0.01
    mesh.rotation.z = side * t * (6 + side)
    mesh.scale.setScalar(0.88 + power * 0.35)
    alpha.value = power
  }
}

// A silver split feather is suspended around a turquoise eye. The cutouts
// are real gaps between vanes, so they stay open as each feather banks.
function makeFeather(build) {
  const root = new T.Group()
  const alloy = new T.MeshPhongMaterial({ vertexColors: true, specular: 0xb1ecff, shininess: 45 })
  const mint = new T.MeshBasicMaterial({ vertexColors: true })
  build(root, alloy, ({ piece, panel, disc }) => {
    const ring = (z, r, t, c) => piece(new T.TorusGeometry(r, t, 8, 36), c, 0, 0, z, 0, PI / 2)
    ring(80, 23, 6, 0x314f68)
    ring(80, 19, 3, 0xbfe3ed)
    ring(-20, 28, 7, 0x28405b)
    ring(-20, 21, 4, 0x82aaba)
    panel(
      0x1b344d,
      0,
      17,
      [
        [4, 18],
        [41, 10],
        [60, 13],
        [60, -13],
        [27, -12],
        [3, -24],
      ],
      2,
    )
    for (let i = 0; i < 3; i++) disc(i === 1 ? 0x89b5ca : 0x436782, 0, 0, 18 + i * 12, 15 - i, 7, 8)
    panel(
      0x71aec4,
      0,
      12,
      [
        [-252, 0],
        [-115, 22],
        [-50, 19],
        [-32, 0],
        [-64, -21],
        [-142, -17],
      ],
      1.7,
    )
    for (const sign of [-1, 1]) {
      panel(
        0xdaebee,
        sign * 7,
        3,
        [
          [-250, 0],
          [-108, 25],
          [-52, 19],
          [-82, 6],
          [-139, 6],
        ],
        1,
      )
      panel(
        0x284c67,
        sign * 7,
        3,
        [
          [-250, 0],
          [-135, 4],
          [-83, 6],
          [-52, -15],
          [-120, -18],
        ],
        1,
      )
      panel(
        0x54899d,
        sign * 9,
        1,
        [
          [-240, -1],
          [-82, 4],
          [-124, -8],
        ],
        0,
      )
      panel(0xecffff, sign * 9, 1, [
        [-237, -2],
        [-129, -12],
        [-72, -15],
        [-90, -19],
        [-137, -17],
      ])
      panel(
        0x25445f,
        sign * 6,
        4,
        [
          [-140, 41],
          [-94, 32],
          [-55, 21],
          [-42, 9],
          [-20, 27],
          [-46, 40],
          [-64, 32],
        ],
        1,
      )
      panel(
        0xabc9d1,
        sign * 9,
        2,
        [
          [-143, 41],
          [-78, 32],
          [-37, 19],
          [-28, 26],
          [-52, 39],
          [-72, 36],
        ],
        0,
      )
      panel(
        0xbfdee4,
        sign * 5,
        3,
        [
          [-103, -36],
          [-64, -24],
          [-32, -12],
          [-15, -31],
          [-52, -38],
        ],
        1,
      )
      panel(0xe6fffd, sign * 9, 2, [
        [3, 22],
        [43, 11],
        [63, 15],
        [49, 5],
        [29, 7],
        [27, 3],
        [6, 6],
      ])
    }
  })
  build(root, mint, ({ piece, panel }) => {
    piece(new T.OctahedronGeometry(15).scale(0.65, 1, 1.18), 0x46f5e8, 0, 0, -20)
    for (const k of [-1, 1]) {
      piece(new T.TorusGeometry(17, 1.9, 6, 24), aqua, k * 4, 0, 80, 0, PI / 2)
      piece(new T.TorusGeometry(21, 1.8, 6, 24), 0x48fbeb, k * 6, 0, -20, 0, PI / 2)
      panel(aqua, k * 11, 1, [
        [-218, 0],
        [-97, 8],
        [-65, 7],
        [-53, -2],
        [-117, 2],
      ])
      panel(0x98fffb, k * 9, 2, [
        [-99, -35],
        [-49, -32],
        [-29, -22],
        [-51, -27],
      ])
      panel(0x81fded, k * 11, 1, [
        [-116, 35],
        [-61, 30],
        [-40, 22],
        [-66, 26],
      ])
    }
  })
  // The luminous eye casts a soft bloom through the hollow collar.
  const halo = new T.Mesh(
    new T.PlaneGeometry(129, 146),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 st;
      void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 st; void main(){
      float d=length(st);
      float a=.64*pow(max(0.,1.-d),2.)+.12*exp(-abs(d-.29)*24.);
      gl_FragColor=vec4(.04,.92,.91,a);
      #include <colorspace_fragment>
    }`,
    }),
  )
  halo.material.forceSinglePass = true
  halo.rotation.y = PI / 2
  halo.position.z = -20
  root.add(halo)
  return root
}

// A shared flight curve gives both the travelling object and each point on
// its wake the same path, independent of frame frequency.
function flight(out, origin, u, sign, index, all) {
  const spread = all ? (index + 1) * 0.014 : 0
  const t = 1 - (1 - u) ** 2
  out.set(
    lerp(origin.x, sign * spread * 1200, t) + sign * sin(u * PI) * 82,
    lerp(origin.y, spread * (index - 2) * 600, t) + sin(u * PI) * 57,
    origin.z - u * (1000 + u * 2020),
  )
  return out
}
function ribbon(group) {
  const n = 18,
    geometry = new T.BufferGeometry()
  const pos = new T.BufferAttribute(new Float32Array(n * 6), 3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', pos)
  const uv = [],
    index = []
  for (let i = 0; i < n; i++) {
    const j = i * 2
    uv.push(i / (n - 1), -1, i / (n - 1), 1)
    if (i) index.push(j - 2, j - 1, j, j, j - 1, j + 1)
  }
  geometry.setIndex(index)
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const strength = { value: 0 }
  const material = new T.ShaderMaterial({
    uniforms: { strength },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 st;uniform float strength;
      void main(){
        float core=pow(1.-min(1.,abs(st.y)),12.);
        float side=exp(-abs(st.y+.48)*32.);
        vec3 col=mix(vec3(.055,.67,.88),vec3(.87,1.,1.),core+.32*side);
        gl_FragColor=vec4(col,(core+.25*side+.16*(1.-abs(st.y)))*strength*(1.-st.x));
        #include <colorspace_fragment>
      }`,
  })
  material.forceSinglePass = true
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Feather streak'
  mesh.frustumCulled = false
  group.add(mesh)
  const point = new T.Vector3()
  return (origin, u, sign, i, all) => {
    mesh.visible = u > 0 && u < 1
    if (!mesh.visible) return
    for (let j = 0; j < n; j++) {
      const w = j / (n - 1)
      flight(point, origin, Math.max(0, u - w * 0.71), sign, i, all)
      const d = 54 * Math.sin(Math.PI * (w * 0.84 + 0.13))
      pos.setXYZ(j * 2, point.x + d * 0.08, point.y + d, point.z)
      pos.setXYZ(j * 2 + 1, point.x - d * 0.08, point.y - d, point.z)
    }
    pos.needsUpdate = true
    strength.value = 1 - ease(u, 0.44, 1)
  }
}

function feathers(sky, build) {
  const fan = part(sky, 'Blade Storm')
  const launches = part(sky, 'Feather releases')
  const feather = makeFeather(build)
  const pieces = Array.from({ length: 5 }, (_, i) => {
    const still = feather.clone(),
      shot = feather.clone()
    still.name = 'Wind feather ' + i
    shot.name = 'Flying feather ' + i
    fan.add(still)
    launches.add(shot)
    return { still, shot, trail: ribbon(launches) }
  })
  return (time, m, active, summon, toss, burst) => {
    const count = active ? m.blades : 0
    fan.visible = count > 0
    launches.visible = toss
    for (let i = 0; i < 5; i++) {
      const { still, shot, trail } = pieces[i]
      const sign = i % 2 ? -1 : 1,
        rank = i >> 1,
        phase = i * 1.37
      const ready = ease(summon, 0.17 + rank * 0.078 + (i % 2) * 0.025, 0.59 + rank * 0.093 + (i % 2) * 0.025)
      const flare = sin(PI * ready)
      const t = m.volleyProgress ?? 1
      const firing = toss && (m.volleyAll ? i < m.volleyCount : i === m.volleyCount - 1)
      const refill = toss && !m.volleyAll && i >= m.volleyCount - 1 && i < count
      const returned = refill ? ease(t, 0.27 + 0.03 * rank, 0.82 + rank * 0.045) : 1
      const bob = sin(time * 2.62 + phase)
      const x = sign * (470 + rank * 64 + 9 * bob + 170 * burst + 27 * flare)
      const y = -94 + rank * 116 + (sign < 0 ? 30 : 0) + 9 * cos(time * 3 + phase) + 34 * burst
      const z = -850 - rank * 23 + 14 * cos(time * 2.8 + phase)
      const a = sign * (0.92 + rank * 0.07 + 0.046 * cos(time * 2 + phase))
      const b = 0.29 - rank * 0.29 + 0.035 * bob
      still.visible = i < count && ready > 0 && returned > 0
      still.position.set(
        x * ready + sign * 98 * (1 - ready),
        y - (1 - ready) * 214 + 120 * flare,
        z - 48 * flare,
      )
      still.rotation.set(
        b + 0.6 * flare,
        a + sign * 1.42 * flare,
        sign * (0.26 + 0.112 * bob + tau * (1 - ready) + 1.9 * (1 - returned)),
        'YXZ',
      )
      still.scale.setScalar((0.79 + rank * 0.055) * ready * (1 + 0.27 * flare) * returned)
      const u = firing ? ease(t, 0.015 + (m.volleyAll ? rank * 0.021 : 0), 0.75 + rank * 0.04) : 1
      shot.visible = firing && u < 1
      if (shot.visible) {
        const origin = still.position
        flight(shot.position, origin, u, sign, i, m.volleyAll)
        shot.rotation.set(b * (1 - u), a * (1 - u), sign * (0.26 + tau * u), 'YXZ')
        shot.scale.setScalar((0.79 + rank * 0.055) * (1 - ease(u, 0.35, 0.95)))
      }
      trail(still.position, u, sign, i, m.volleyAll)
    }
  }
}

function cloudSeed(sky, build) {
  const node = part(sky, 'Wind seed')
  const white = new T.MeshBasicMaterial({ vertexColors: true })
  build(node, white, ({ piece }) => {
    piece(new T.IcosahedronGeometry(32, 1), 0xaffffc)
    for (let i = 0; i < 4; i++)
      piece(
        new T.TorusGeometry(41 + 6 * i, i === 2 ? 4 : 2, 5, 40, PI * 1.55),
        i % 2 ? aqua : 0xf5fffe,
        0,
        0,
        0,
        0.36 * i,
        0.53 * i,
        1.47 * i,
      )
  })
  return (p, time, cloud) => {
    node.visible = cloud && p < 0.283
    if (!node.visible) return
    const f = ease(p, 0.098, 0.274)
    node.position.set(-302 + 137 * f, -390 + 312 * f, -647 - 81 * f)
    node.scale.setScalar(ramp(p, 0.137, 0.213, 0.243, 0.283))
    node.rotation.set(time * 14, p * 16, p * 18)
  }
}

export function createSkyKit(sky, build, sweep, fabric) {
  const group = part(sky, 'Wind gestures')
  const hands = [glove(group, -1, build, sweep, fabric), glove(group, 1, build, sweep, fabric)]
  const fan = feathers(group, build)
  const charge = cloudSeed(group, build)
  function update(time, m, phase) {
    const {
      castKind: kind,
      castProgress: p = 0,
      glide = 0,
      moving = 0,
      swayX = 0,
      swayY = 0,
      strafe = 0,
      land = 0,
    } = m
    const active = armed(m)
    const sending = releaseActive(m)
    const summon = active ? (m.summon ?? 1) : 1
    const cloud = kind === 'cloud',
      lift = kind === 'lift',
      dash = kind === 'dash'
    const prime = kind === 'prime' ? Math.sin(PI * p) : 0
    const burst = dash ? ramp(p, 0.03, 0.21, 0.59, 0.94) : 0
    const cast = cloud || lift || dash
    const rise = cast ? ramp(p, 0, cloud ? 0.235 : 0.22, cloud ? 0.54 : 0.61, cloud ? 0.76 : 0.89) : 0
    const amount = active || sending ? rise : 1
    const volley = sending ? m.volleyProgress : 1
    const show = skyHands(m)
    group.visible = show
    if (!show) return
    charge(p, time, cloud)
    fan(time, m, active, summon, sending, burst)
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1
      const bob = sin(time * 2.8 + side)
      const launch = sending && (m.volleyAll || m.volleySide === side)
      const open = launch ? ramp(volley, 0.02, 0.28, 0.37, 1) : 0
      const relax = launch ? sin(PI * ease(volley, 0.37, 1)) : 0
      const call = ease(summon, 0.12, 0.58)
      const gather = ramp(summon, 0.08, 0.26, 0.28, 0.58)
      const release = sin(PI * ease(summon, 0.29, 0.8))
      const fold = active ? 0 : ease(volley, 0.53, 1)
      let x =
        side *
        (405 +
          8 * bob +
          moving * 13 * sin(phase) -
          258 * gather +
          84 * release -
          156 * open -
          27 * relax +
          53 * glide)
      let y =
        -279 +
        6 * cos(3.2 * time + side) +
        8 * moving * cos(phase * 2) -
        302 * (1 - call) +
        254 * gather +
        103 * release +
        147 * open -
        21 * relax -
        310 * fold -
        20 * land
      let z = -723 - 118 * open - 74 * gather + 13 * bob
      let pitch = 0.21 + 0.043 * bob + 0.68 * gather + 0.31 * release - 0.08 * open - 0.11 * relax
      let yaw = 0.52 + 0.14 * gather - 0.24 * open + 0.19 * release
      let roll = 1.54 - 1.87 * open + 0.16 * relax + 0.51 * gather - 0.4 * release
      let curl = 0.32 + gather * 0.39 - 0.22 * release - 0.21 * open + 0.18 * relax
      let spread = 0.47 - 0.33 * gather + 0.5 * release + 0.38 * open
      let flick = open * 0.68
      let glow =
        0.27 +
        prime * 0.73 +
        (m.returnPulse || 0) * 0.61 +
        gather * 0.6 +
        release * 0.7 +
        0.8 * open +
        glide * 0.2
      if (cast) {
        const enter = ease(p, 0.075, cloud ? 0.25 : 0.244)
        const retreat = ease(p, cloud ? 0.42 : 0.57, cloud ? 0.7 : 0.81)
        const drop = (1 - enter + retreat) * (active || sending ? 0 : 1)
        let cx,
          cy,
          cz,
          cp,
          ca,
          cr,
          cc,
          cs,
          cf = 0
        if (cloud) {
          const toss = ramp(p, 0.135, 0.32, 0.34, 0.67)
          cx = i ? 485 : -371 + 110 * toss
          cy = i ? -405 : -219 + 70 * toss
          cz = i ? -750 : -685 - 103 * toss
          cp = i ? 0.26 : 0.26 + 0.03 * toss
          ca = i ? 0.45 : 0.67 - 0.32 * toss
          cr = i ? 0.34 : 1.66 - 1.7 * toss
          cc = i ? 0.58 : 0.65 - 0.54 * toss
          cs = i ? 0.22 : 0.23 + 0.68 * toss
          cf = i ? 0 : 0.85 * toss
        } else if (lift) {
          const press = ease(p + side * 0.017, 0.24, 0.565)
          const left = i ? 0.014 : -0.014
          cx = side * (262 + 187 * press + 10 * side)
          cy = -76 - 198 * press + 19 * side + 24 * sin(tau * p + left)
          cz = -711 - 79 * press - 35 * side
          cp = 0.33 - 0.69 * press
          ca = 0.84 - 0.31 * press
          cr = 1.11 - 1.26 * press + 0.165 * side
          cc = 0.34 - 0.26 * press + side * 0.04
          cs = 0.51 + 0.42 * press
        } else {
          const lateral = (m.dashX || 0) * (m.left ? -1 : 1)
          const lead = side * lateral,
            forward = m.dashZ ?? 1
          const reach = burst * (0.48 + 0.46 * lead + 0.13 * forward)
          cx = side * (390 - 142 * reach - 27 * cos(PI * p * 1.85)) + 61 * lateral
          cy = -243 + 100 * reach + 55 * lead + 21 * sin(PI * p * 1.62)
          cz = -705 - 183 * reach - 39 * sin(PI * p)
          cp = 0.35 - 0.2 * reach
          ca = 0.68 - 0.46 * reach + 0.16 * lead
          cr = 0.51 + 0.52 * lead - 0.36 * reach + 0.35 * cos(p * PI)
          cc = 0.4 - 0.32 * reach
          cs = 0.48 + 0.35 * reach
          cf = 0.68 * reach
        }
        x = lerp(x, cx, amount)
        y = lerp(y, cy - 408 * drop, amount)
        z = lerp(z, cz, amount)
        pitch = lerp(pitch, cp, amount)
        yaw = lerp(yaw, ca, amount)
        roll = lerp(roll, cr, amount)
        curl = lerp(curl, cc, amount)
        spread = lerp(spread, cs, amount)
        flick = lerp(flick, cf, amount)
        glow = lerp(glow, rise, amount)
      }
      hands[i].pose(
        time,
        x - 9 * swayX - 12 * strafe,
        y + 8 * swayY,
        z,
        pitch,
        yaw,
        roll,
        curl,
        spread,
        flick,
        glow,
      )
    }
  }
  return update
}
