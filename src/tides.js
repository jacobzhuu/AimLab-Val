import * as T from 'three'
import { iceFragment, linkGeometry, linkMetal, tideMetal } from './tideFinish.js'
const { PI, sin, cos } = Math
// Silhouette sampled in the art's side plane. The two needle points at
// the heel are separate solids, leaving daylight through the open chevron.
const profile = [
  // z, luminous edge, black ridge, inner edge, depth
  [-79, -33, -10, 19, 14],
  [-100, -43, -17, 23, 17],
  [-115, -54, -21, 21, 19],
  [-125, -60, -24, 16, 19],
  [-142, -54, -23, 8, 18],
  [-162, -47, -22, -3, 17],
  [-185, -42, -22, -6, 15.8],
  [-216, -36, -20, -6, 14],
  [-251, -30, -17, -5, 12],
  [-290, -24, -13, -4, 10.4],
  [-330, -17, -9, -3, 8.6],
  [-360, -12, -6, -1, 6.5],
  [-397, -6, -2, 1, 3.5],
  [-417, -2.3, -0.7, 0.7, 1.45],
  [-429, 0, 0, 0, 0],
]

// Interpolate the five coordinates together. The mist and both metal faces
// use exactly the same silhouette, even at the tight turn by the tip.
const sections = profile.flatMap((a, i) => {
  const b = profile[i + 1]
  if (!b) return [a]
  const prev = profile[i - 1] || a
  const next = profile[i + 2] || b
  return [a, a.map((v, j) => (9 * (v + b[j]) - prev[j] - next[j]) / 16)]
})

// Separate strips preserve a sharp crease from side to side while the
// normals remain smooth along the bend. No generated textures are needed.
function waveSurface(uniforms) {
  const positions = [],
    colors = [],
    uv = [],
    indices = []
  // Paired narrow bevels surround the recessed blue channel. The top
  // shoulder is rolled over so the inlay remains visible at grazing angles.
  const levels = [0, 0.065, 0.21, 0.41, 0.48, 0.51, 0.56, 0.84, 0.93, 1]
  const relief = [0, 0.23, 0.53, 0.83, 0.89, 1, 0.87, 0.8, 0.68, 0]
  const tints = [0xe8f6ff, 0xc7cade, 0x8792b9, 0x434c69, 0x46506b, 0x23324a, 0x0e1628, 0x172037, 0x6a7791]
  const color = new T.Color()
  for (const s of [-1, 1]) {
    for (let lane = 0; lane < tints.length; lane++) {
      color.setHex(tints[lane])
      for (let row = 0; row < sections.length; row++) {
        const [z, bottom, fold, top, width] = sections[row]
        const u = (-z - 79) / 350
        const i = positions.length / 3
        const tip = row === sections.length - 1
        for (let j = lane; j <= lane + (tip ? 0 : 1); j++) {
          const h = tip ? (levels[lane] + levels[lane + 1]) * 0.5 : levels[j]
          const y =
            h <= 0.51 ? bottom + ((fold - bottom) * h) / 0.51 : fold + ((top - fold) * (h - 0.51)) / 0.49
          positions.push(s * width * relief[j], y, z)
          const shade = (j === lane ? 0.5 : 1.18) * (0.48 + 0.55 * T.MathUtils.smoothstep(u, 0.19, 0.4))
          colors.push(color.r * shade, color.g * shade, color.b * shade)
          uv.push(u, h)
        }
        if (row === 0) continue
        if (s > 0) {
          indices.push(i - 2, i, i - 1)
          if (!tip) indices.push(i, i + 1, i - 1)
        } else {
          indices.push(i - 2, i - 1, i)
          if (!tip) indices.push(i, i - 1, i + 1)
        }
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const material = new T.ShaderMaterial({
    uniforms,
    vertexColors: true,
    vertexShader: `
      varying vec3 n,v,c;
      varying vec2 st;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;
        v=-p.xyz;
        c=color;
        st=uv;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: iceFragment,
  })
  const mesh = new T.Mesh(geo, material)
  mesh.name = 'Crest'
  return mesh
}

// A pair of narrow curved strips follows the silhouette, so the glow tracks
// the ornamental curl when the wrist turns. The dark centre stays legible.
function edgeLight(uniforms) {
  const positions = [],
    coords = [],
    indices = []
  for (const side of [-1, 1]) {
    for (let j = 0; j < sections.length; j++) {
      const [z, lower, , upper] = sections[j]
      const u = (-z - 79) / 350
      const y = side < 0 ? lower : upper
      const id = positions.length / 3
      positions.push(0, y - 2 * side, z, 0, y + (side < 0 ? 45 : 25) * side, z - 18 * u * u)
      coords.push(u, 0, u, 1)
      if (j) indices.push(id - 2, id - 1, id, id, id - 1, id + 1)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
  const mat = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    transparent: true,
    forceSinglePass: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform float clock,pulse,study;
      void main(){
        float soft=pow(max(0.,1.-st.y),2.35)*smoothstep(.31,.87,st.x);
        float travel=pow(.5+.5*cos(9.*st.x-2.1*clock),5.);
        gl_FragColor=vec4(.07,.63,1.,soft*(.55+.24*travel+.44*pulse+.14*study));
      }`,
  })
  const mesh = new T.Mesh(geometry, mat)
  mesh.name = 'Sea mist'
  return mesh
}

// The trim and wrap share the static mount's two batches. Each ribbon has
// its own smooth longitudinal normals, with a hard fold at each seam.
function ribbon(piece, color, count, sample, reverse = false) {
  const positions = [],
    indices = []
  for (let i = 0; i < count; ++i) {
    positions.push(...sample(i, 0), ...sample(i, 1))
    if (i) {
      const j = i * 2
      indices.push(j - 2, j, j - 1, j, j + 1, j - 1)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setIndex(reverse ? indices.reverse() : indices)
  geometry.computeVertexNormals()
  piece(geometry, color)
}

function wrap(piece) {
  // Warm leather winding with a raised welt, recessed dark seam and a
  // shallow alternating bias across the two faces of the cloth.
  const profile = [
    [0, 21],
    [1, 23.6],
    [2.6, 24.5],
    [4, 24.2],
    [7, 23.8],
    [14, 23.1],
    [16, 23.4],
    [18, 21],
  ]
  const shades = [0x130c12, 0x956459, 0x6d443e, 0x59332f, 0x472524, 0x6d433e, 0x211415]
  const sides = 16
  shades.forEach((color, lane) => {
    ribbon(piece, color, 8 * sides + 1, (i, k) => {
      const [offset, radius] = profile[lane + k]
      const angle = (i / sides) * 2 * PI
      const z = -90 + (i / sides) * 20 + offset + 7 * sin(angle) + 1.4 * cos(3 * angle)
      return [radius * cos(angle), radius * sin(angle), z]
    })
  })
}

// The high facet joins the luminous edge only at its very end.
// Blend a broad satin face down to two narrow silver ridges.
function crown(piece, s) {
  const rows = [
    // z, inner and outer edge, depth
    [-119, 65, 65.7, 0.32],
    [-127, 58, 64, 1.35],
    [-157, 33, 58, 6.8],
    [-194, 24, 50, 11.5],
    [-237, 20, 41, 12.6],
    [-291, 14, 30, 10.9],
    [-338, 9, 20, 8.9],
    [-365, 5, 14, 7.6],
    [-392, 0, 8.3, 4.45],
    [-414, -1.3, 3.5, 1.82],
    [-428, -0.12, 0.25, 0.18],
  ]
  const fold = [
    [0, 0],
    [0, 0.56],
    [0.12, 0.71],
    [0.23, 0.76],
    [0.58, 1],
    [0.66, 0.95],
    [0.94, 0.38],
    [1, 0],
  ]
  const shades = [0x13192b, 0x65728f, 0x172236, 0x283145, 0xb9c3d5, 0x626d89, 0xcbd6e5]
  shades.forEach((color, lane) => {
    ribbon(
      piece,
      color,
      rows.length,
      (i, k) => {
        const [z, y0, y1, width] = rows[i]
        const [h, r] = fold[lane + k]
        return [s * width * r, y0 + (y1 - y0) * h, z]
      },
      s < 0,
    )
  })
}

// Broken cyan brush strokes, relieved from the dark inset on both sides.
// Four corners per stroke keep the sign readable even edge-on.
function crestMark(piece, side) {
  const ink = [
    [-12, 11, -9, 7, 2.8],
    [-15, 4, -11, 1, 2.7],
    [-14, -10, -8, -4, 3.3],
    [-5, 10, 10, 10, 2.8],
    [1, 14, 1, 2, 2.6],
    [-5, 11, -5, 2, 2.5],
    [-5, 4, 9, 4, 2.6],
    [9, 4, -1, -9, 2.9],
    [-1, 4, 13, -11, 2.8],
    [-6, 3, -9, -11, 2.3],
    [-1, -9, -8, -13, 2.4],
  ]
  for (const [z0, y0, z1, y1, width] of ink) {
    const dz = z1 - z0,
      dy = y1 - y0
    const half = (width * 0.5) / Math.hypot(dz, dy)
    ribbon(
      piece,
      0x7cdeff,
      2,
      (i, j) => {
        const w = (j ? 1 : -1) * (i ? 0.78 : 1.2) * half
        return [side * 23.9, -20 + y0 + dy * i + dz * w, -127 + z0 + dz * i - dy * w]
      },
      side > 0,
    )
  }
}

function mount(node, buildPart, uniforms) {
  const metal = tideMetal(uniforms)
  const lit = new T.ShaderMaterial({
    uniforms,
    vertexColors: true,
    vertexShader: `
      varying vec3 tint;
      uniform float pulse,study;
      void main(){
        tint=color*(1.15+.24*pulse+.15*study);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 tint;
      void main(){
        gl_FragColor=vec4(tint,1.);
        #include <colorspace_fragment>
      }`,
  })
  buildPart(node, metal, ({ piece, panel, disc }) => {
    disc(0x20161e, 0, 0, 0, 21.8, 180, 16)
    wrap(piece)
    // The chain starts in the cut-out at the back of a squared metal cap.
    disc(0x151a24, 0, 0, 85, 25.4, 8, 8)
    disc(0x747483, 0, 0, 89, 25.4, 2, 8)
    panel(
      0x151929,
      0,
      32,
      [
        [81, 24],
        [117, 24],
        [119, -20],
        [85, -25],
      ],
      1.6,
    )
    for (const s of [-1, 1]) {
      const skin = (c, x, w, path, bevel = 0) => panel(c, x * s, w, path, bevel)
      skin(
        0x373849,
        17.5,
        3,
        [
          [80, 24],
          [118, 24],
          [118, 15],
          [99, 9],
          [87, -20],
          [82, -22],
        ],
        1,
      )
      skin(0x717686, 19.5, 1.4, [
        [80, 24],
        [118, 24],
        [118, 21],
        [80, 21],
      ])
      skin(0x343949, 17.5, 3, [
        [96, -23],
        [118, 8],
        [119, -20],
      ])
      skin(0x0b0f19, 18, 3, [
        [104, 5],
        [119, 13],
        [119, -14],
        [96, -17],
      ])
      crown(piece, s)
      // A second peak returns toward the handle. It terminates short of
      // the free upper point so the fork can be read against the scene.
      skin(
        0x1d2537,
        6.5,
        13,
        [
          [-78, 25],
          [-86, 39],
          [-91, 69],
          [-167, -3],
          [-166, -25],
          [-125, -59],
          [-116, -42],
          [-78, -28],
        ],
        0.7,
      )
      skin(0x56617c, 13.6, 2.8, [
        [-92, 66],
        [-115, 17],
        [-150, -12],
        [-171, -8],
      ])
      skin(0xbac4d4, 15.4, 1.2, [
        [-92, 65],
        [-145, 7],
        [-171, -8],
        [-146, 13],
      ])
      skin(0x0b1120, 14.9, 1.8, [
        [-91, 63],
        [-87, 30],
        [-80, 23],
        [-105, 18],
      ])
      skin(0x464e62, 17, 4, [
        [-86, 21],
        [-105, 30],
        [-108, 13],
        [-89, 9],
      ])
      skin(
        0x151a27,
        17,
        6,
        [
          [-78, 10],
          [-104, 16],
          [-162, -4],
          [-149, -40],
          [-126, -56],
          [-109, -36],
          [-78, -26],
        ],
        1,
      )
      skin(0x3b435a, 20.6, 2, [
        [-78, 10],
        [-104, 16],
        [-164, -4],
        [-154, -6],
        [-111, 9],
        [-83, 4],
      ])
      skin(
        0x111a2b,
        21,
        3,
        [
          [-92, 1],
          [-153, 2],
          [-144, -33],
          [-125, -49],
          [-90, -35],
        ],
        1,
      )
      skin(0x53617a, 22.7, 1.7, [
        [-148, 1],
        [-157, -4],
        [-144, -36],
        [-125, -52],
        [-136, -29],
      ])
      skin(0x8993a9, 22, 1.5, [
        [-95, -31],
        [-118, -40],
        [-126, -53],
        [-109, -40],
        [-90, -34],
      ])
      skin(0x3e465d, 19.7, 2.5, [
        [-91, 6],
        [-82, 10],
        [-80, -29],
        [-92, -34],
      ])
    }
  }).name = 'Breaker'
  buildPart(node, lit, ({ piece }) => {
    for (const s of [-1, 1]) crestMark(piece, s)
  }).name = 'Undertow'
}

// Keep all points in the camera-space coordinate system of the two wrists.
// Each has its own previous pose so an abrupt roll can pull one strand while
// the opposite strand is still settling. Use the same buffers every frame.
function suspendedLinks(node) {
  const count = 13
  // Keep the swinging end independent of the short span paid out at the
  // palm. Only draw that second span when the two anchors separate.
  const spacing = 17.1,
    reserve = Math.ceil(430 / spacing)
  const linkShape = linkGeometry()
  const chainMat = linkMetal()
  const links = new T.InstancedMesh(linkShape, chainMat, count)
  const tether = new T.InstancedMesh(linkShape, chainMat, reserve)
  links.name = 'pendant'
  tether.name = 'tether'
  const tint = new T.Color()
  for (const strand of [links, tether]) {
    strand.frustumCulled = false
    strand.instanceMatrix.setUsage(T.DynamicDrawUsage)
    node.add(strand)
    for (let i = 0; i < strand.count; i++) {
      strand.setColorAt(i, tint.setHex(i % 2 ? 0xe3e5ee : 0xb9bccb))
    }
  }
  const points = Array.from({ length: count + 1 }, () => new T.Vector3())
  const velocities = points.map(() => new T.Vector3())
  const before = points.map(() => new T.Vector3())
  const up = new T.Vector3(0, 1, 0),
    segment = new T.Vector3(),
    axis = new T.Vector3()
  const anchor = new T.Vector3(),
    last = new T.Vector3(),
    desired = new T.Vector3()
  const inverse = new T.Quaternion(),
    dummy = new T.Object3D()
  const pitch = (i) => (i === 1 ? 9 : spacing)
  const span = new T.Vector3(),
    sag = new T.Vector3(),
    end = new T.Vector3(),
    start = new T.Vector3()
  function feedThroughPalm(t) {
    const length = span.length()
    if (length < 1e-5) return
    // A shallow parabola, progressively pulled taut on extension. Project
    // gravity off the span so vertical passes cannot fold back on themselves.
    sag.copy(desired).applyQuaternion(inverse)
    sag.addScaledVector(span, -sag.dot(span) / (length * length))
    sag.multiplyScalar(0.14 * length * (1 - 0.82 * T.MathUtils.smoothstep(length, 80, 430)))
    const stride = Math.max(spacing, length / reserve)
    start.set(0, 0, 124)
    for (let i = 0; i < reserve && i * stride < length; i++) {
      const u = Math.min(1, ((i + 1) * stride) / length)
      end
        .set(0, 0, 124)
        .addScaledVector(span, u)
        .addScaledVector(sag, 4 * u * (1 - u))
      segment.subVectors(end, start)
      const extent = segment.length()
      if (extent < 1e-5) break
      // Feed only the last partial link out of the grasp. The preceding
      // links retain their spacing and orientation as the count changes.
      const width = T.MathUtils.smoothstep(extent, 0, 0.7 * spacing)
      dummy.scale.set(width, extent / spacing, width)
      dummy.position.lerpVectors(start, end, 0.5)
      dummy.quaternion.setFromUnitVectors(up, segment.multiplyScalar(1 / extent))
      dummy.rotateY((PI / 2) * (i % 2) + 0.45 + 0.23 * sin(t * 3 - i * 0.36))
      dummy.updateMatrix()
      tether.setMatrixAt(tether.count++, dummy.matrix)
      start.copy(end)
    }
    tether.instanceMatrix.needsUpdate = true
    tether.boundingBox = null
    tether.boundingSphere = null
  }
  let previous = -Infinity
  return (t, turn, side, palm, turnFade) => {
    // The rapidly turning links tuck into the palm during the airborne
    // exchange. Retain the simulated positions to prevent a snap at catch.
    const tuck = T.MathUtils.smoothstep(turnFade, 0.21, 0.82)
    links.visible = tuck < 1
    const dt = t - previous
    previous = t
    inverse.copy(node.quaternion).invert()
    anchor.set(0, 0, 124).applyQuaternion(node.quaternion).add(node.position)
    if (palm) {
      span.subVectors(palm, anchor).applyQuaternion(inverse)
      anchor.copy(palm)
    }
    // The forward wrist hides the start of its strand. Bias the hanging
    // line away from the inner cuff until it is clear, then let it swing
    // freely when the hand crosses the centre or releases the loop.
    const fall = T.MathUtils.smoothstep(side * anchor.x, 244, 348)
    const drift = fall * (side < 0 ? 0.099 : -0.108)
    const cuff = side < 0 && !palm ? fall * T.MathUtils.smoothstep(-anchor.y, 160, 215) * 0.69 : 0
    desired.set(drift - 0.24 * turn + 0.016 * side * sin(t * 3), -1, side < 0 ? 0.12 : 0.19).normalize()
    if (dt < 0 || dt > 0.115 || anchor.distanceToSquared(last) > 420 * 420) {
      // Re-entering the slot must not inherit a stale offscreen impulse.
      points[0].copy(anchor)
      for (let i = 1; i <= count; i++) {
        points[i].copy(points[i - 1]).addScaledVector(desired, pitch(i))
        velocities[i].set(0, 0, 0)
      }
    } else if (dt > 1e-7) {
      const steps = Math.ceil(dt * 180 - 1e-8),
        h = dt / steps
      const drag = Math.exp(-7 * h)
      for (let step = 1; step <= steps; step++) {
        points[0].lerpVectors(last, anchor, step / steps)
        for (let i = 1; i <= count; i++) {
          before[i].copy(points[i])
          velocities[i].multiplyScalar(drag).addScaledVector(desired, 9900 * h)
          points[i].addScaledVector(velocities[i], h)
        }
        // Redistribute tension in both directions before projecting the
        // final link centres to their exact pitch from the fixed anchor.
        for (let pass = 0; pass < 4; pass++) {
          for (let j = 1; j <= count; j++) {
            const i = pass % 2 ? j : count - j + 1
            segment.subVectors(points[i], points[i - 1])
            const len = segment.length()
            if (len < 1e-6) continue
            segment.multiplyScalar((len - pitch(i)) / len)
            points[i].addScaledVector(segment, i === 1 ? -1 : -0.5)
            if (i > 1) points[i - 1].addScaledVector(segment, 0.5)
          }
        }
        for (let i = 1; i <= count; i++) {
          velocities[i]
            .subVectors(points[i], before[i])
            .multiplyScalar(1 / h)
            .clampLength(0, 2650)
        }
      }
    } else {
      // Repainting a paused frame may update the pose but never the clock.
      segment.subVectors(anchor, last)
      for (const p of points) p.add(segment)
    }
    last.copy(anchor)
    // Project only the displayed chain to an exact pitch. Feeding the final
    // positional correction back into velocity would add energy on turns.
    tether.count = 0
    dummy.scale.setScalar(1)
    dummy.position.set(0, 0, 124)
    if (palm) dummy.position.add(span)
    for (let i = 1; i <= count; i++) {
      segment.subVectors(points[i], points[i - 1])
      if (segment.lengthSq() < 1e-8) segment.copy(desired)
      segment.normalize()
      if (cuff && i <= 5) {
        const bias = cuff * (1 - T.MathUtils.smoothstep(i, 3, 6))
        segment.x += (0.81 - segment.x) * bias
        segment.y += (-0.54 - segment.y) * bias
        segment.z += (0.08 - segment.z) * bias
        segment.normalize()
      }
      segment.applyQuaternion(inverse)
      // Limit the kink at each connection when the wrist reverses.
      if (i > 1 && segment.dot(axis) < 0.68) segment.lerp(axis, 0.54).normalize()
      axis.copy(segment)
      dummy.position.addScaledVector(segment, pitch(i) * (1 - tuck))
      dummy.scale.setScalar(1 - tuck)
      dummy.quaternion.setFromUnitVectors(up, segment)
      dummy.rotateY((PI / 2) * (i % 2) + 0.45 + 0.23 * sin(t * 3 - i * 0.36))
      dummy.updateMatrix()
      links.setMatrixAt(i - 1, dummy.matrix)
    }
    if (palm) feedThroughPalm(t)
    tether.visible = tether.count > 0
    links.instanceMatrix.needsUpdate = true
    links.boundingBox = null
    links.boundingSphere = null
  }
}

export function buildTide(buildPart) {
  const node = new T.Group()
  node.name = 'Tide'
  const uniforms = { clock: { value: 0 }, pulse: { value: 0 }, study: { value: 0 } }
  node.add(waveSurface(uniforms), edgeLight(uniforms))
  mount(node, buildPart, uniforms)
  const settle = suspendedLinks(node)
  function hang(t, swing = 0, turn = 0, inspect = 0, side = 1, palm, turnFade = 0) {
    uniforms.clock.value = t + side * 0.26
    uniforms.pulse.value = Math.min(1, Math.abs(swing))
    uniforms.study.value = inspect
    settle(t, turn, side, palm, turnFade)
  }
  hang(0)
  return { node, hang }
}
