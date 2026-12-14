import * as T from 'three'
import { castTimes } from '../gameplay/controller.js'
import { createStormGesture, createSummonGesture } from './stormGesture.js'
import { createDashGesture } from './dashGesture.js'
import { fingertip as shapeTip } from './fingers.js'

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
function glove(sky, side, build, sweep, materials) {
  const { fabric, flesh } = materials
  const wrist = part(sky, side < 0 ? 'Wind left' : 'Wind right')
  const palm = part(wrist, 'Open glove')
  palm.scale.set(-side * 0.95, 0.88, 1.03)
  const cuff = part(wrist, 'Wind cuff')
  cuff.scale.x = cuff.scale.y = 0.91
  const lit = new T.MeshBasicMaterial({ vertexColors: true })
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
    build(fingertip, flesh, ({ piece }) => {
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
      shapeTip(
        piece,
        [
          [0, 0, -20, 14.7],
          [0, -1, -26, 15.3],
          [0, -2.5, -39, 14.7],
          [0, -4.1, -51, 13.8],
          [0, -7.4, -65, 12.7],
          [0, -9.5, -75, 10.3],
          [0, -10.2, -80, 5.3],
          [0, -10.4, -81, 0.3],
        ],
        [-1, 0, 0],
        { shade: 0.95 - i * 0.035 },
      )
    })
    fingers.push({ knuckle, fingertip })
  }
  const thumb = part(palm, 'Wind thumb')
  thumb.position.set(41, -12, -44)
  build(thumb, flesh, ({ piece }) => {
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
    shapeTip(
      piece,
      [
        [53, -6, -41, 19],
        [62, -8, -53, 21],
        [72, -13, -69, 19],
        [76, -18, -86, 17],
        [76, -20, -94, 12],
        [76, -21, -99, 6],
        [76, -21, -101, 0.3],
      ],
      [0, 1, 0],
      { thumb: true, shade: 0.91 },
    )
  })

  // A moving light gradient belongs to the actual forearm. It rotates with
  // the elbow, fades before the sleeve and needs no extra transparent shell.
  const forearm = flesh.clone()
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
          [2, -2, 338, 72, 73],
          [1, 0, 359, 64, 65],
          [0, 0, 379, 48, 49],
          [0, 0, 392, 30, 31],
          [0, 0, 398, 9, 11],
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
  })
  // The shoulder follows a separate pivot. A sweeping forearm can now
  // travel horizontally without its sleeve continuing through the frame.
  const upper = part(wrist, 'Wind elbow')
  build(upper, flesh, ({ piece }) => {
    piece(new T.SphereGeometry(72, 20, 14).scale(0.92, 0.95, 1.11), skin)
    piece(
      sweep(
        [
          [0, 0, -16, 65, 66],
          [0, 0, 0, 65, 68],
          [0, 0, 42, 69, 71],
          [0, 0, 119, 82, 78],
          [0, 0, 183, 83, 84],
          [0, 0, 224, 85, 89],
        ],
        20,
      ),
      skin,
    )
  })
  build(upper, fabric, ({ piece }) => {
    piece(
      sweep(
        [
          [0, 0, 198, 84, 88],
          [0, 0, 203, 90, 93],
          [0, 0, 223, 92, 94],
          [0, 0, 296, 98, 99],
          [0, 0, 506, 107, 113],
          [0, 0, 740, 109, 117],
        ],
        20,
      ),
      lining,
    )
    piece(
      sweep(
        [
          [0, 0, 219, 92, 94],
          [0, 0, 223, 93, 96],
          [0, 0, 231, 94, 97],
          [0, 0, 238, 92, 95],
        ],
        20,
      ),
      charcoal,
    )
  })
  build(cuff, lit, ({ piece }) => {
    for (const z of [52, 103]) piece(new T.TorusGeometry(z === 52 ? 59 : 63, 3, 6, 30), aqua, 0, 0, z)
  })
  const spiral = windWake(cuff, side)
  const elbow = new T.Vector3()
  const shoulder = new T.Vector3()
  const inverse = new T.Quaternion()
  function pose(time, x, y, z, pitch, yaw, roll, curl, spread, flick, glow, elbowY, rearPlane) {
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
    elbow
      .set(side * (678 + 0.19 * (Math.abs(x) - 340)) - x, elbowY - y, -221 - z - 684 * rearPlane)
      .normalize()
    inverse.copy(wrist.quaternion).invert()
    cuff.quaternion.setFromUnitVectors(axial, elbow).premultiply(inverse)
    cuff.rotateZ(-side * roll * 0.46)
    // The forearm is foreshortened when reaching across the centre line.
    // Keep the sleeve seam toward the elbow, clear of the opposite wrist.
    cuff.scale.z = 1 + 0.43 * ease(-side * x, -181, 142)
    shoulder.copy(elbow).multiplyScalar(332 * cuff.scale.z)
    upper.position.copy(shoulder).applyQuaternion(inverse)
    shoulder.set(side * 510 - x - shoulder.x, -698 - y - shoulder.y, -98 - z - shoulder.z).normalize()
    upper.quaternion.setFromUnitVectors(axial, shoulder).premultiply(inverse)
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

// Split, faceted silver vanes surround a luminous diamond. The two skins
// have different normals, so rocking the fan changes the main highlight.
function makeFeather(build) {
  const root = new T.Group()
  const alloy = new T.MeshPhongMaterial({
    vertexColors: true,
    emissive: 0x20282e,
    specular: 0x97a9bb,
    shininess: 56,
    side: T.DoubleSide,
  })
  const mint = new T.MeshBasicMaterial({ vertexColors: true })
  build(root, alloy, ({ piece, panel }) => {
    const face = (a, b, c, d, color) => {
      const g = new T.BufferGeometry()
      const xyz =
        a === b ? [...a, ...c, ...d] : c === d ? [...a, ...b, ...c] : [...a, ...b, ...c, ...a, ...c, ...d]
      g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
      g.computeVertexNormals()
      piece(g, color)
    }
    // A two-sided, folded point. Each surface changes brightness along
    // the ridge. Leave an aperture between the two white outer planes.
    for (const k of [-1, 1]) {
      const tip = [0, 0, -198],
        shoulder = [12 * k, 0, -110],
        base = [8 * k, 0, -63]
      const facet = (a, b, c, d, col) => (k > 0 ? face(d, c, b, a, col) : face(a, b, c, d, col))
      const lower = [3 * k, -19, -123],
        upper = [3 * k, 22, -129]
      facet(tip, lower, shoulder, shoulder, 0x8ca9b7)
      facet(tip, shoulder, upper, upper, 0xebf5fa)
      facet(shoulder, lower, [3 * k, -13, -64], base, 0x273446)
      facet(shoulder, base, [4 * k, 15, -70], upper, 0xdbe7ec)
      panel(
        0x182637,
        5 * k,
        6,
        [
          [-112, 8],
          [-62, 29],
          [-14, 35],
          [28, 27],
          [50, 13],
          [50, -11],
          [21, -27],
          [-26, -33],
          [-88, -16],
        ],
        1.3,
      )
      panel(
        0x414f64,
        10 * k,
        3,
        [
          [-93, 11],
          [-36, 24],
          [13, 19],
          [33, 8],
          [30, -10],
          [4, -18],
          [-39, -20],
          [-91, -8],
        ],
        0.7,
      )
      panel(
        0x0e1a25,
        12 * k,
        3,
        [
          [-81, 3],
          [-46, 19],
          [-14, 15],
          [7, -4],
          [-34, -20],
        ],
        1,
      )
      panel(
        0x6b8294,
        13 * k,
        2,
        [
          [-12, 16],
          [12, 18],
          [30, 11],
          [41, 3],
          [38, -6],
          [29, 2],
          [8, 5],
        ],
        0.5,
      )
      panel(
        0xdfe9ee,
        14 * k,
        1.6,
        [
          [0, 12],
          [18, 14],
          [34, 9],
          [43, 3],
          [28, 7],
          [13, 8],
        ],
        0.3,
      )
      panel(
        0x263442,
        13 * k,
        2,
        [
          [-5, -8],
          [13, -17],
          [34, -9],
          [28, -1],
          [11, -4],
        ],
        0.5,
      )
      for (const q of [-1, 1]) {
        const ridge = [11 * k, q * 27, -117],
          front = [0, 0, -225]
        const edge = [0, q * 32, -120],
          back = [0, q * 34, -57]
        const mid = [10 * k, q * 18, -61]
        const point = [0, q * 34, -22],
          heel = [4 * k, q * 10, -27]
        const cap = (a, b, c, d, col) => (q > 0 ? facet(a, b, c, d, col) : facet(d, c, b, a, col))
        cap(front, ridge, edge, edge, 0xf4ffff)
        cap(front, [3 * k, q * 9, -113], ridge, ridge, q > 0 ? 0xf5f6f3 : 0xe7edf3)
        cap(ridge, mid, back, edge, q > 0 ? 0xc2d5de : 0x90a4af)
        cap(mid, heel, point, back, 0x4a667c)
        cap(ridge, [3 * k, q * 9, -113], mid, mid, 0x728294)
        panel(
          0xadbbca,
          8 * k,
          2,
          [
            [-55, 30 * q],
            [-20, 34 * q],
            [25, 25 * q],
            [45, 15 * q],
            [11, 21 * q],
            [-24, 22 * q],
          ],
          0.55,
        )
        panel(
          0x2b3b4c,
          8 * k,
          2,
          [
            [-38, 32 * q],
            [-8, 33 * q],
            [16, 27 * q],
            [-2, 23 * q],
            [-28, 25 * q],
          ],
          0.7,
        )
        for (let j = 0; j < 3; j++)
          panel(0x9dabb5, 13 * k, 1, [
            [6 * j, 16 * q],
            [6 * j + 2, 17 * q],
            [6 * j + 8, 23 * q],
            [6 * j + 6, 23 * q],
          ])
      }
      piece(new T.TorusGeometry(15, 3.6, 7, 18), 0x698da0, k * 14, 0, -37, 0, PI * 0.5)
    }
    // Close the aft edge so end-on views retain the recessed silhouette.
    piece(new T.OctahedronGeometry(16).scale(1.04, 1.31, 1.88), 0x364454, 0, 0, 27)
  })
  build(root, mint, ({ piece, panel }) => {
    for (const k of [-1, 1]) {
      piece(new T.OctahedronGeometry(12).scale(0.68, 0.98, 1.25), 0x5bfff2, k * 14, 0, -37)
      piece(new T.TorusGeometry(12, 1.5, 6, 20), 0x20c1b3, k * 16, 0, -37, 0, PI / 2)
      panel(0xb0fff8, k * 15, 1.2, [
        [-90, -7],
        [-53, -16],
        [-72, -13],
        [-96, -8],
      ])
      panel(0x70f4eb, k * 15, 1.2, [
        [4, -15],
        [24, -12],
        [32, -6],
        [23, -9],
      ])
    }
    piece(new T.OctahedronGeometry(7).scale(1.4, 1, 0.8), aqua, 0, 0, 54)
  })
  const halo = new T.Mesh(
    new T.PlaneGeometry(98, 108),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 st;
      void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 st; void main(){
      float d=length(st);
      float a=.53*pow(max(0.,1.-d),2.)+.14*exp(-abs(d-.29)*24.);
      gl_FragColor=vec4(.04,.92,.91,a);
      #include <colorspace_fragment>
    }`,
    }),
  )
  halo.material.forceSinglePass = true
  halo.rotation.y = PI / 2
  halo.position.z = -37
  root.add(halo)
  for (const mesh of root.children) mesh.scale.multiply(new T.Vector3(1.20, 1.21, 1))
  return root
}

// Release wakes open at the hovering positions. The shock rings compress
// toward the screen edge and fray out before the fingers finish crossing.
function wakeRing(group, slot) {
  const age = { value: 0 }
  const material = new T.ShaderMaterial({
    uniforms: { age },
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 st;
      void main() {
        st = uv * 2. - 1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying vec2 st;
      uniform float age;
      void main(){
        float angle = atan(st.y, st.x + .000001);
        float radial = length(st);
        float wave = sin(7.*angle+age*10.)*.021 + sin(11.*angle-age*4.)*.016
          + .008*cos(23.*angle + age*17.);
        float spin = .61+.34*sin(angle*3.-age*7.);
        float d = abs(radial-.63-wave*(.48+age));
        float rim = exp(-d*56.)*2.1;
        float glint = exp(-abs(d-.048)*108.)*spin;
        float energy = (rim+glint+.79*exp(-d*11.))*spin;
        float edge = smoothstep(.0,.33,radial)*(1.-smoothstep(.78,.99,radial));
        gl_FragColor=vec4(mix(vec3(.025,.95,.79),vec3(.97,1.,1.),min(1.,rim*.71)),
          min(1.,energy)*edge*(1.-smoothstep(.39,1.,age)));
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), material)
  mesh.name = 'Wind break ' + slot
  group.add(mesh)
  return (origin, u, side, all) => {
    mesh.visible = u > 0 && u < 1
    if (!mesh.visible) return
    age.value = u
    mesh.position.copy(origin)
    mesh.position.x += side * u * (slot === 0 ? 5 : 99)
    mesh.position.y += 26 * u
    mesh.rotation.set(0.18, -side * 0.35, side * 2.4 * u + slot * 1.6)
    mesh.scale.setScalar((all ? 240 : 278) * (0.49 + 0.9 * Math.sqrt(u)))
  }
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

// A tapered sweep in the plane of the first spin, attached to the
// leading vane's pivot. Its brighter edge follows the tip, not the HUD.
function spinWake(fan) {
  const ring = new T.RingGeometry(117, 205, 56, 1, PI / 2, PI * 1.14)
  const uv = ring.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (i % 57) / 56, Math.floor(i / 57))
  const alpha = { value: 0 }
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    uniforms: { alpha },
    vertexShader: `varying vec2 st;
      void main() {
        st = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `varying vec2 st; uniform float alpha;
      void main(){
        float tail = 1. - st.x;
        float band = abs(st.y - .56) / (.05 + .43 * tail);
        float edge = .31 * exp(-abs(st.y - .82) * 72.);
        gl_FragColor = vec4(.86, .97, 1., alpha * tail * (exp(-band*band*3.) + edge));
        #include <colorspace_fragment>
      }`,
  })
  material.forceSinglePass = true
  const mesh = new T.Mesh(ring, material)
  mesh.name = 'Summon arc'
  fan.add(mesh)
  return (pivot, angle, power) => {
    mesh.visible = power > 0.001
    if (!mesh.visible) return
    mesh.position.copy(pivot)
    mesh.rotation.z = angle
    mesh.scale.setScalar(0.84)
    alpha.value = 0.64 * power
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
    return { still, shot, trail: ribbon(launches), ring: wakeRing(launches, i), origin: new T.Vector3() }
  })
  // Each pair splits in its own lane. Stagger from screen right to
  // screen left, following the sweep without stacking both rows.
  const drawOrder = [0.428, 0.512, 0.47, 0.548, 0.446]
  const startX = [205, -117, 399, -344, 541]
  const wake = spinWake(sky)
  const pivot = new T.Vector3()
  const spinPose = new T.Quaternion()
  const spinAngles = new T.Euler()
  return (time, m, active, summon, toss, burst, wrist, resume) => {
    const count = active ? m.blades : 0
    fan.visible = count > 0
    launches.visible = toss
    const drawing = active && !resume && summon < 1 && (!m.castKind || m.castKind === 'storm')
    const spin = -0.39 - tau * ease(summon, 0.13, 0.37)
    if (drawing) {
      pivot.set(0, -48, -126).applyQuaternion(wrist.quaternion).add(wrist.position)
      // Move the orbit towards the eye along its projection ray. Even
      // when the vane points down it clears both the fingers and cuff.
      pivot.multiplyScalar(0.74)
      pivot.y += 17
      spinPose.setFromEuler(spinAngles.set(1.56, -1.24, spin, 'ZYX'))
    }
    wake(pivot, spin, drawing ? ramp(summon, 0.158, 0.214, 0.306, 0.401) : 0)
    for (let i = 0; i < 5; i++) {
      const { still, shot, trail, ring, origin } = pieces[i]
      const sign = (i % 2 ? -1 : 1) * (i === 0 ? 1 : m.fanSign || 1),
        phase = i * 1.37
      // The first vane rises out of the palm. The other four emerge
      // along the lateral hand sweep before the formation drops to rest.
      const middle = i === 0
      const row = (i + 1) >> 1
      const start = resume ? 0.16 + row * 0.067 : drawOrder[i]
      const ready = ease(summon, start, resume ? 0.78 + row * 0.07 : 0.965)
      const appear = resume ? ready : ease(summon, middle ? 0.146 : start, middle ? 0.198 : start + 0.082)
      const flare = sin(PI * ready)
      const t = m.volleyProgress ?? 1
      const firing = toss && (m.volleyAll ? i < m.volleyCount : i === m.volleyCount - 1)
      const refill = toss && !m.volleyAll && i >= m.volleyCount - 1 && i < count
      const returned = refill ? ease(t, 0.28 + 0.02 * row, 0.74 + row * 0.045) : 1
      const bob = sin(time * 2.62 + phase)
      const x = middle ? 7 * bob : sign * (655 + row * 7 + 7 * bob + 85 * burst)
      const y = (middle ? -385 : row === 1 ? -199 : -85) + 7 * cos(time * 3 + phase) + 33 * burst
      const z = -856 - 7 * row + 11 * cos(time * 2.8 + phase)
      const a = middle ? 0.016 * bob : sign * (0.53 + row * 0.054 + 0.037 * cos(time * 2 + phase))
      const b = (middle ? 0.30 : row === 1 ? 0.055 : -0.07) + 0.026 * bob
      const bank = middle ? PI * 0.57 : sign * (row === 1 ? 0.36 : -0.42)
      const size = middle ? 0.85 : 0.79 + row * 0.012
      still.visible = i < count && appear > 0 && returned > 0
      const opening = !resume && ready < 1
      const out = ease(ready, 0, 0.68)
      const arc = opening ? sin(PI * out) : 0
      still.position.set(
        lerp(opening ? startX[i] : sign * 198, x, out) + (middle ? 38 : 44 * sign) * arc,
        lerp(opening ? -178 + 74 * (row - 1) : -439, y, ready) + (opening ? 72 : 24) * flare,
        z - (opening ? 129 * arc : 0) - 91 * (1 - returned),
      )
      still.rotation.set(
        b + 0.4 * flare,
        a + sign * (opening ? 1.56 * sin(PI * ready * 2) : 0.33 * flare),
        bank + 0.145 * bob + sign * ((opening ? tau : 0.58) * (1 - ready) + 1.9 * (1 - returned)),
        'YXZ',
      )
      const hold = middle && drawing ? 1 - ease(summon, 0.408, 0.54) : 0
      if (hold) {
        still.position.lerp(pivot, hold)
        still.quaternion.slerp(spinPose, hold)
      }
      still.scale.setScalar(size * appear * (1 + 0.15 * flare - 0.16 * hold) * returned)
      // A refill grows on the original perch while its departing copy
      // continues on a separate curve. Neither ever moves its neighbour.
      origin.set(x, y, z)
      const u = firing ? ease(t, 0, m.volleyAll ? 0.252 : 0.6) : 1
      ring(origin, firing ? clamp(t / (m.volleyAll ? 0.398 : 0.94), 0, 1) : 1, sign, m.volleyAll)
      shot.visible = firing && u < 1
      if (firing) flight(shot.position, origin, u, sign, i, m.volleyAll)
      if (shot.visible) {
        shot.rotation.set(b * (1 - u), a * (1 - u), bank + 0.145 * bob + sign * tau * u, 'YXZ')
        shot.scale.setScalar(size * (1 - ease(u, 0.35, 0.95)))
      }
      trail(origin, u, sign, i, m.volleyAll)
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

export function createSkyKit(sky, build, sweep, materials) {
  const group = part(sky, 'Wind gestures')
  const hands = [glove(group, -1, build, sweep, materials), glove(group, 1, build, sweep, materials)]
  const gesture = createStormGesture()
  const dashGesture = createDashGesture()
  const summonGesture = createSummonGesture()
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
    const burst = dash ? ramp(p, 0.014, 0.15, 0.28, 0.56) : 0
    const cast = cloud || lift || dash
    // An active fan can blend into and back out of a cast. For a normal
    // equipment slot both wrists enter and leave below the camera crop.
    const action = cloud ? ramp(p, 0, 0.21, 0.56, 0.93) : ramp(p, 0, 0.14, 0.32, 0.76)
    const amount = active || sending ? (dash ? ramp(p, 0, 0.095, 0.43, 0.82) : action) : 1
    const volley = sending ? m.volleyProgress : 1
    const show = skyHands(m)
    group.visible = show
    if (!show) return
    charge(p, time, cloud)
    const resume = m.summonDuration === castTimes.resume
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1
      const bob = sin(time * 2.8 + side)
      const hand = summon < 1 ? summonGesture(summon, side, resume) : gesture(m, side, sending)
      const fold = active || m.volleyAll ? 0 : ease(volley, 0.73, 1)
      let x = side * (hand[0] + 7 * bob + moving * 14 * sin(phase) + 38 * glide)
      let y = hand[1] + 5 * cos(3.2 * time + side) + 7 * moving * cos(phase * 2) - 379 * fold - 18 * land
      let z = hand[2] + 11 * bob
      let pitch = hand[3] + 0.022 * bob
      let yaw = hand[4]
      let roll = hand[5]
      let curl = hand[6]
      let spread = hand[7]
      let flick = hand[8]
      let glow = hand[9] + (m.returnPulse || 0) * 0.62 + glide * 0.2
      let elbowY = hand[10]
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
          ;[cx, cy, cz, cp, ca, cr, cc, cs, cf, power, elbow] = dashGesture(m, side)
        }
        if ((active || sending) && lift) {
          // Keep the open hands in view as the lift resolves.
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
        sending && m.volleyAll && side === -1 ? ease(volley, 0.035, 0.13) : 0,
      )
    }
    fan(time, m, active, summon, sending, burst, hands[1].wrist, resume)
  }
  return update
}
