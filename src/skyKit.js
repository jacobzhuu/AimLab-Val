import * as T from 'three'
import { castTimes } from './controller.js'

const { PI, sin, cos } = Math
const { smoothstep: ease, clamp, lerp } = T.MathUtils
const tau = 2 * PI
const cloudRelease = castTimes.cloudCommit / (castTimes.cloudCommit + castTimes.cloudReturn)
const ramp = (x, a, b, c, d) => ease(x, a, b) * (1 - ease(x, c, d))
const releaseActive = (m) => m.volleyCount > 0 && m.volleyProgress >= 0 && m.volleyProgress < 1
const armed = (m) => (m.blades > 0 && m.storm > 0.02) || m.castKind === 'storm'

// Clear the old pose before switching to the open hands. The primary,
// secondary and free-standing paired grip all use this same transition.
export function castDrop(m) {
  const p = m.castProgress ?? 0
  if (m.castKind === 'storm') return ease(p, 0, 0.1)
  if (m.castKind === 'cloud') return ramp(p, 0, 0.08, 0.75, 1)
  if (m.castKind === 'lift' || m.castKind === 'dash') return ramp(p, 0, 0.052, 0.76, 1)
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
  palm.scale.set(-side * 0.95, 0.88, 1.03)
  const cuff = part(wrist, 'Wind cuff')
  cuff.scale.x = cuff.scale.y = 0.91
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
    knuckle.scale.set(0.94, 1, [1.065, 1.12, 1.04, 0.87][i])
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

  // A moving light gradient belongs to the actual forearm. It rotates with
  // the elbow, fades before the sleeve and needs no extra transparent shell.
  const forearm = leather.clone()
  const power = { value: 0 }
  const current = { value: 0 }
  forearm.onBeforeCompile = (shader) => {
    shader.uniforms.power = power
    shader.uniforms.current = current
    shader.vertexShader =
      'varying vec3 armPoint;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\narmPoint = position;')
    shader.fragmentShader =
      'varying vec3 armPoint; uniform float power, current;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `float lengthwise = (armPoint.z-108.)/228.;
       float falloff = smoothstep(-.03,.03,lengthwise)*(1.-smoothstep(.19,1.,lengthwise));
       float wave = sin(lengthwise*6.+current);
       float band = (armPoint.x+.40*armPoint.y)/55. + .42*wave;
       float streak = exp(-band*band*3.8);
       float strength = falloff*power;
       outgoingLight = mix(outgoingLight, vec3(.056,.37,.62), .68*strength);
       outgoingLight += vec3(.19,.82,.85)*strength*(.18 + 1.28*streak);
       #include <opaque_fragment>`,
      )
  }
  build(cuff, forearm, ({ piece, box }) => {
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
  function pose(time, x, y, z, pitch, yaw, roll, curl, spread, flick, glow, elbowY) {
    wrist.position.set(x, y, z)
    wrist.rotation.set(pitch, side * yaw, -side * roll, 'YXZ')
    for (let i = 0; i < 4; i++) {
      const { knuckle, fingertip } = fingers[i]
      const bend = clamp(
        curl * (0.69 + 0.16 * i) -
          flick * (i === 0 ? 0.8 : i === 1 ? 0.54 : -0.32) +
          0.015 * sin(time * 4 + i) +
          0.045 * sin(PI * curl + i * 0.57),
        -0.09,
        1,
      )
      knuckle.rotation.set(-bend * 0.96 + 0.04, (i - 1.5) * (0.044 + 0.229 * spread), (1.6 - i) * 0.06, 'YXZ')
      fingertip.rotation.x = -0.041 - 1.17 * bend
    }
    thumb.rotation.set(-0.13 - curl * 0.22, -0.46 * spread + 0.52 * curl, -0.27 + 0.27 * spread)
    elbow.set(side * (678 + 0.19 * (Math.abs(x) - 340)) - x, elbowY - y, -221 - z).normalize()
    inverse.copy(wrist.quaternion).invert()
    cuff.quaternion.setFromUnitVectors(axial, elbow).premultiply(inverse)
    cuff.rotateZ(-side * roll * 0.46)
    // The forearm is foreshortened when reaching across the centre line.
    // Keep the sleeve seam toward the elbow, clear of the opposite wrist.
    cuff.scale.z = 1 + 0.54 * ease(-side * x, -181, 142)
    lit.color.setScalar(0.64 + glow * 0.65)
    power.value = clamp(glow, 0, 1)
    current.value = 4.2 * time + side
    spiral(time, glow * 0.52)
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
    // Folded plates catch the key and rim lights independently as they bank.
    // Keep the core gap open and use the same material for all five copies.
    const facet = (a, b, c, shade) => {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c], 3))
      geo.computeVertexNormals()
      piece(geo, shade)
    }
    for (const side of [-1, 1]) {
      const tip = [0, 0, -252],
        peak = [side * 19, 5, -114],
        top = [side * 3, 24, -108]
      const bottom = [side * 3, -14, -111],
        base = [side * 4, 14, -48]
      const face = (a, b, c, shade) => (side < 0 ? facet(a, b, c, shade) : facet(b, a, c, shade))
      face(tip, peak, top, 0xe8fbff)
      face(tip, bottom, peak, 0x3e7993)
      face(top, peak, base, 0x90c5d7)
      face(peak, bottom, base, 0x315774)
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
  for (const mesh of root.children) mesh.scale.multiply(new T.Vector3(1.18, 1.29, 1))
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
      const sign = (i % 2 ? -1 : 1) * (i === 0 ? 1 : m.fanSign || 1),
        rank = i >> 1,
        phase = i * 1.37
      // Keep the inner reticle clear. A low central feather comes up first,
      // then two pairs unfold to the sides. Refill follows the same order.
      const middle = i === 0
      const row = (i + 1) >> 1
      const start = [0.172, 0.326, 0.463][row] + (i % 2) * 0.021
      const ready = ease(summon, start, start + (middle ? 0.61 : 0.366))
      const flare = sin(PI * ready)
      const t = m.volleyProgress ?? 1
      const firing = toss && (m.volleyAll ? i < m.volleyCount : i === m.volleyCount - 1)
      const refill = toss && !m.volleyAll && i >= m.volleyCount - 1 && i < count
      const returned = refill ? ease(t, 0.28 + 0.02 * row, 0.74 + row * 0.045) : 1
      const bob = sin(time * 2.62 + phase)
      const x = middle ? 7 * bob : sign * (604 + row * 12 + 7 * bob + 85 * burst)
      const y = (middle ? -355 : row === 1 ? -198 : -63) + 7 * cos(time * 3 + phase) + 33 * burst
      const z = -856 - 7 * row + 11 * cos(time * 2.8 + phase)
      const a = middle ? 0.016 * bob : sign * (0.74 + row * 0.054 + 0.037 * cos(time * 2 + phase))
      const b = (middle ? 0.25 : row === 1 ? 0.045 : -0.09) + 0.026 * bob
      const bank = middle ? PI * 0.5 : sign * 0.42
      const size = middle ? 0.85 : 0.68 + row * 0.016
      still.visible = i < count && ready > 0 && returned > 0
      still.position.set(
        lerp(middle ? 221 : sign * 181, x, ready) + sign * (middle ? 83 : 112) * flare,
        lerp(middle ? -219 : -324, y, ready) + (middle ? 151 : 202) * flare,
        z + 83 * flare - 91 * (1 - returned),
      )
      still.rotation.set(
        b + 0.51 * flare,
        a + sign * 1.52 * flare,
        bank + 0.145 * bob + sign * (tau * (1 - ready) + 1.9 * (1 - returned)),
        'YXZ',
      )
      still.scale.setScalar(size * ease(ready, 0, 0.35) * (1 + 0.15 * flare) * returned)
      const u = firing ? ease(t, 0.015 + (m.volleyAll ? rank * 0.021 : 0), 0.75 + rank * 0.04) : 1
      shot.visible = firing && u < 1
      if (shot.visible) {
        const origin = still.position
        flight(shot.position, origin, u, sign, i, m.volleyAll)
        shot.rotation.set(b * (1 - u), a * (1 - u), bank + 0.145 * bob + sign * tau * u, 'YXZ')
        shot.scale.setScalar(size * (1 - ease(u, 0.35, 0.95)))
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
    node.visible = cloud && p > 0.18 && p < cloudRelease
    if (!node.visible) return
    const f = ease(p, 0.18, cloudRelease)
    node.position.set(-249 + 192 * f, -114 + 136 * f, -685 - 204 * f)
    node.scale.setScalar(ramp(p, 0.18, 0.29, 0.337, cloudRelease))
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
    const burst = dash ? ramp(p, 0.014, 0.15, 0.28, 0.56) : 0
    const cast = cloud || lift || dash
    // An active fan can blend into and back out of a cast. For a normal
    // equipment slot both wrists enter and leave below the camera crop.
    const action = cloud ? ramp(p, 0, 0.21, 0.56, 0.93) : ramp(p, 0, 0.14, 0.32, 0.76)
    const amount = active || sending ? action : 1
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
      const open = launch ? ramp(volley, 0, 0.23, 0.29, 0.81) : 0
      const pass = launch && !m.volleyAll ? ramp(volley, 0.16, 0.44, 0.45, 0.93) : 0
      const relax = launch ? sin(PI * ease(volley, 0.43, 1)) : 0
      const call = ease(summon, i ? 0.096 : 0.255, i ? 0.254 : 0.407)
      const turn = ramp(summon, 0.11, 0.25, 0.29, 0.53)
      const crossingDepth = ramp(summon, 0.33, 0.5, 0.76, 0.93)
      const cross = ramp(summon, 0.399, 0.612, 0.664, 0.852)
      const release = sin(PI * ease(summon, 0.65, 0.968))
      const fold = active ? 0 : ease(volley, 0.51, 1)
      // A relaxed pronated pose makes the hand silhouette legible at
      // speed. Opposite wrists sweep at different depths on the crossover.
      let x =
        side *
        (320 +
          7 * bob +
          moving * 14 * sin(phase) -
          62 * turn -
          362 * cross +
          81 * release -
          145 * open -
          248 * pass +
          32 * relax +
          38 * glide)
      let y =
        -215 +
        5 * cos(3.2 * time + side) +
        7 * moving * cos(phase * 2) -
        366 * (1 - call) +
        (i ? 76 : 33) * turn -
        (32 + 43 * side) * cross -
        17 * side * crossingDepth +
        56 * release +
        89 * open +
        79 * pass -
        27 * relax -
        379 * fold -
        18 * land
      let z = -644 - 83 * open - 141 * pass - 33 * turn - 111 * side * crossingDepth + 11 * bob
      let pitch =
        0.313 + 0.022 * bob + 0.48 * turn - 0.17 * cross + 0.19 * release + 0.05 * open - 0.18 * relax
      let yaw = 0.711 - 0.39 * turn + 0.62 * cross + 0.09 * release - 0.34 * open + 0.51 * pass
      let roll = -0.6 + 2.19 * turn - 0.2 * cross + 0.24 * release + 0.59 * open - 0.78 * pass
      let curl = -0.018 + 0.27 * turn + 0.21 * cross - 0.09 * release - 0.1 * open + 0.12 * relax
      let spread = 0.36 + 0.42 * turn - 0.19 * cross + 0.31 * release + 0.37 * open
      let flick = open * 0.21
      let glow =
        0.24 +
        prime * 0.66 +
        (m.returnPulse || 0) * 0.62 +
        turn * 0.7 +
        cross * 0.64 +
        release * 0.54 +
        open * 0.77 +
        glide * 0.2
      let elbowY = -488 + 106 * cross + 83 * pass
      if (cast) {
        let cx,
          cy,
          cz,
          cp,
          ca,
          cr,
          cc,
          cs,
          cf = 0,
          power,
          elbow
        if (cloud) {
          // Hold the left wrist forward during guidance. The opposite
          // palm stays below the crop until the equipment is recovered.
          const enter = ease(p, 0.082, 0.256)
          const send = ease(p, 0.164, 0.343)
          const pull = ease(p, 0.49, 0.745)
          const steer = m.cloudSteering ? 1 : 0
          cx = i ? 528 : -419 + 111 * send - 202 * pull + steer * 6 * bob
          cy = i ? -780 : -107 - 426 * (1 - enter) - 523 * pull + 19 * send + 4 * bob * steer
          cz = i ? -643 : -483 - 172 * send + 142 * pull
          cp = 0.67 - 0.4 * send - 0.19 * pull
          ca = 0.22 + 0.66 * send + 0.24 * pull
          cr = -0.16 - 0.63 * send + 0.26 * pull
          cc = 0.13 - 0.15 * send + 0.17 * pull
          cs = 0.98 - 0.36 * send + 0.2 * pull
          cf = 0.29 * send * (1 - pull)
          power = i ? 0 : ramp(p, 0.06, 0.26, 0.41, 0.69) * (steer ? 0.49 : 1)
          elbow = -472 + 154 * send - 147 * pull
        } else if (lift) {
          // Scoop in with the nearer wrist first, separate vertically,
          // then cut down. Both palms leave while the camera still rises.
          const enter = ease(p, i ? 0.048 : 0.098, i ? 0.164 : 0.235)
          const cross = ramp(p, 0.068, 0.231, 0.322, 0.523)
          const sweep = ease(p, 0.286, 0.538)
          cx = side * (342 - 516 * cross + 187 * sweep)
          cy = -146 + 56 * side - 448 * (1 - enter) - 467 * sweep
          cz = -652 + 109 * side - 66 * sweep
          cp = 0.25 - 0.15 * side * cross + 0.15 * sweep
          ca = 0.51 + 0.79 * cross + 0.31 * sweep
          cr = -0.74 + 0.36 * cross - 0.17 * side
          cc = 0.19 - 0.15 * cross
          cs = 0.69 - 0.48 * sweep
          power = ramp(p, 0.045, 0.14, 0.32, 0.54)
          elbow = -456 + 121 * cross + 22 * side
        } else {
          const lateral = (m.dashX || 0) * (m.left ? -1 : 1)
          const lead = lateral * side
          const back = Math.max(0, -(m.dashZ ?? 1))
          const enter = ease(p, 0.046, 0.129)
          const sweep = ease(p, 0.21 + lead * 0.045, 0.437 + lead * 0.044)
          const fold = ramp(p, 0.028, 0.113, 0.16, 0.327)
          cx = side * (231 - 172 * fold + 344 * sweep + back * 81) + 81 * lateral
          cy =
            -188 -
            (45 + 24 * fold) * side +
            71 * lead * (1 - fold) -
            360 * (1 - enter) -
            375 * sweep -
            178 * ease(p, 0.36, 0.57)
          cz = -634 - side * 86 * (1 - Math.abs(lead)) - lead * 132 - 65 * sweep + back * 33
          cp = 0.19 - 0.05 * fold - 0.13 * sweep
          ca = 0.91 + 0.22 * fold - 0.24 * sweep - 0.12 * lead
          cr = -0.74 + 0.19 * fold - 0.14 * lead
          cc = 0.11 - 0.11 * sweep + 0.025 * fold
          cs = 0.11 + 0.19 * fold
          power = burst
          elbow = -347 + 77 * fold
        }
        if ((active || sending) && !cloud) {
          // Return to the prepared palms without dipping the entire fan.
          cy = Math.max(-330, cy)
        }
        elbowY = lerp(elbowY, elbow, amount)
        x = lerp(x, cx, amount)
        y = lerp(y, cy, amount)
        z = lerp(z, cz, amount)
        pitch = lerp(pitch, cp, amount)
        yaw = lerp(yaw, ca, amount)
        roll = lerp(roll, cr, amount)
        curl = lerp(curl, cc, amount)
        spread = lerp(spread, cs, amount)
        flick = lerp(flick, cf, amount)
        glow = lerp(glow, power, amount)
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
        elbowY,
      )
    }
  }
  return update
}
