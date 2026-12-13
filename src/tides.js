import * as T from 'three'
import { iceFragment, linkGeometry, linkMetal, tideMetal } from './tideFinish.js'
const { PI, sin, cos } = Math
// Cross sections through a breaking wave. The long convex crest and the
// shorter hollow below it meet at the same point sampled by the hand trail.
const profile = [
  // z, trough, central fold, crest, relief
  [-79, -20, 2, 23, 15],
  [-104, -29, 4, 27, 16],
  [-138, -37, 6, 31, 17],
  [-165, -38, 5, 28, 16],
  [-191, -35, -1, 20, 14],
  [-213, -32, -6, 12, 13],
  [-239, -31, -10, 5, 12],
  [-260, -32, -11, 2, 11],
  [-285, -33, -10, 2, 10.5],
  [-306, -32, -7, 4, 10],
  [-326, -30, -4, 8, 9],
  [-350, -25, -1, 12, 8],
  [-378, -17, 0, 14, 6],
  [-404, -9, 1, 10, 4],
  [-420, -3.6, 0, 4.2, 1.6],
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
  const tints = [
    0xd8edff, 0xabbfff, 0x617da7, 0x38466a, 0xb1ddfb,
    0x6379a0, 0x1d2944, 0x293651, 0x89aac9,
  ]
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
      positions.push(0, y - 2 * side, z, 0, y + (side < 0 ? 30 : 19) * side, z - 18 * u * u)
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
        float soft=pow(max(0.,1.-st.y),2.6)*smoothstep(.23,.86,st.x);
        float travel=pow(.5+.5*cos(9.*st.x-2.1*clock),5.);
        gl_FragColor=vec4(.05,.66,1.,soft*(.24+.19*travel+.32*pulse+.14*study));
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
  // One winding with a raised blue selvedge, recessed dark seam and a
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
  const shades = [0x0f111d, 0x7280a0, 0x41516e, 0x29344a, 0x26334a, 0x39475b, 0x0f1324]
  const sides = 16
  shades.forEach((color, lane) => {
    ribbon(piece, color, 9 * sides + 1, (i, k) => {
      const [offset, radius] = profile[lane + k]
      const angle = (i / sides) * 2 * PI
      const z = -90 + (i / sides) * 18 + offset + 6 * sin(angle) + 1.4 * cos(3 * angle)
      return [radius * cos(angle), radius * sin(angle), z]
    })
  })
}

// The top shell rolls in toward the centreline as it sweeps forward.
// The return side of the curl is visible when the prop is seen edge-on.
function crown(piece, s) {
  // local Z, lower and upper contour, distance to the outer ridge
  // A long, asymmetric floating arch meets the ice near the far end.
  // The opening is actual negative space, including when the hand flips.
  const rows = [
    [-82, 8, 21, 18],
    [-110, 12, 32, 23],
    [-147, 14, 41, 24],
    [-164, 18, 47, 24],
    [-182, 23, 57, 22],
    [-204, 30, 65, 19],
    [-236, 38, 70, 16],
    [-268, 42, 68, 15],
    [-302, 40, 60, 14],
    [-334, 31, 49, 12],
    [-360, 20, 37, 10],
    [-386, 8, 24, 7.3],
    [-402, 4, 15, 4.5],
    [-417, 2, 6.2, 1.6],
  ]
  const fold = [
    [0, 0],
    [0, 0.66],
    [0.18, 0.92],
    [0.26, 1],
    [0.42, 0.96],
    [0.53, 0.91],
    [0.68, 1],
    [0.88, 0.86],
    [1, 0.49],
    [1, 0],
  ]
  const shades = [
    0x070f21, 0x23324b, 0x829fc6, 0x222e44, 0x10182e, 0x34425e, 0x262e44, 0xc8e7fa, 0x7d96b3,
  ]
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

function mount(node, buildPart, uniforms) {
  const metal = tideMetal(uniforms)
  const lit = new T.ShaderMaterial({
    uniforms,
    vertexColors: true,
    vertexShader: `
      varying vec3 tint;
      uniform float pulse,study;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 n=normalize(normalMatrix*normal);
        vec3 r=reflect(normalize(p.xyz),n);
        float glint=pow(max(0.,dot(r,vec3(-.39,.78,.48))),12.);
        tint=color*(.78+.18*r.y+.4*pulse+.16*study)+vec3(.52,.78,1.)*glint;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 tint;
      void main(){
        gl_FragColor=vec4(tint,1.);
        #include <colorspace_fragment>
      }`,
  })
  buildPart(node, metal, ({ piece, panel, disc }) => {
    disc(0x101628, 0, 0, 0, 21.8, 180, 16)
    wrap(piece)
    for (const s of [-1, 1]) {
      disc(0x192334, 0, 0, s * 73, 25, 13, 16)
      disc(0x7d93ae, 0, 0, s * 69, 25.3, 2.2, 16)
      disc(0xa0835d, 0, 0, s * 74, 25.5, 1.7, 16)
    }
    disc(0x131c32, 0, 0, -83, 30, 21, 10)
    disc(0x768fb3, 0, 0, -79, 31, 3, 10)
    disc(0x263346, 0, 0, 90, 28, 27, 10)
    disc(0x98aec9, 0, 0, 96, 29, 4.1, 10)
    disc(0x161e30, 0, 0, 105, 25, 10, 10)
    piece(new T.TorusGeometry(14, 4.6, 7, 14), 0x768bab, 0, 0, 115, 0, PI / 2)
    // A silver return runs under the mounting, then opens into a
    // scooped, matte-blue seat for a smaller inset piece of sea glass.
    for (const s of [-1, 1]) {
      const skin = (color, depth, girth, path, bevel = 0) => panel(color, depth * s, girth, path, bevel)
      skin(
        0x151d30, 15, 11,
        [
          [-74, 15], [-106, 26], [-149, 32], [-176, 22],
          [-184, -10], [-205, -32], [-148, -36], [-121, -39],
          [-90, -25], [-77, -16],
        ],
        2,
      )
      crown(piece, s)
      skin(
        0x354563, 21, 4,
        [
          [-78, -14], [-114, -33], [-147, -38], [-210, -33],
          [-157, -26], [-115, -8],
        ],
        1.3,
      )
      skin(0xb1c3d3, 24, 2, [
        [-82, -15], [-115, -30], [-147, -36], [-197, -34],
        [-147, -30], [-120, -26],
      ])
      skin(
        0x202b43, 24, 3,
        [
          [-83, 2], [-103, 20], [-134, 24], [-154, 18], [-177, 19],
          [-160, 5], [-183, -15], [-147, -20], [-121, -23], [-102, -13],
        ],
        1.5,
      )
      skin(0x859aac, 26.75, 2, [
        [-93, 0], [-117, 15], [-134, 19], [-168, 16], [-143, 9],
        [-160, -1], [-171, -16], [-146, -12], [-126, -18], [-109, -10],
      ])
      skin(0x0c1221, 28, 2, [
        [-96, 0], [-119, 13], [-133, 16], [-150, 11], [-157, -1],
        [-144, -12], [-126, -16], [-108, -8],
      ])
      skin(0xc9e0ec, 29, 1.5, [
        [-114, 14], [-132, 19], [-159, 16], [-147, 13], [-129, 15],
      ])
      skin(
        0x647da0,
        19,
        4,
        [
          [78, 10],
          [103, 14],
          [119, 3],
          [103, -12],
          [80, -13],
        ],
        1,
      )
      skin(0x151c2f, 22, 3, [
        [80, 6],
        [102, 9],
        [113, 3],
        [103, -6],
        [78, -9],
      ])
      disc(0x879db4, 26 * s, -2, -94, 2.5, 4, 8, true)
      disc(0x182131, 28.5 * s, -2, -94, 1.2, 1.6, 6, true)
    }
  }).name = 'Breaker'
  buildPart(node, lit, ({ piece, panel, disc }) => {
    disc(0x50b7ff, 0, 0, -87, 30.6, 2, 10)
    disc(0x58beff, 0, 0, 87, 29, 3, 10)
    for (const s of [-1, 1]) {
      // Asymmetric cut-glass eye. Each plane has an independent tint.
      const facet = (color, path, x) => panel(color, s * x, 2, path)
      // The centre and girdle stand proud of the dark socket. Split
      // normals let the caustic sweep from facet to facet on inspection.
      const ring = [
        [-111, 0],
        [-127, 11],
        [-139, 8],
        [-149, 1],
        [-135, -10],
        [-122, -8],
      ]
      const edge = [0x227af3, 0x294099, 0x0c225e, 0x1357c4, 0x1ea0f6, 0x8cecfe]
      const glass = [0xa9fbff, 0x3ebaff, 0x2455cf, 0x102e8a, 0x4ad7ff, 0xe5ffff]
      const peak = [36 * s, 1, -128]
      for (let i = 0; i < ring.length; i++) {
        const sample = (j, k) => {
          const [z, y] = ring[(i + j) % ring.length]
          return k ? [33 * s, y * 0.52, -131 + 0.62 * (z + 131)] : [29 * s, y, z]
        }
        ribbon(piece, edge[i], 2, sample, s > 0)
        const face = new T.BufferGeometry()
        const vertices = [sample(0, 1), sample(1, 1), peak]
        if (s > 0) vertices.reverse()
        face.setAttribute('position', new T.Float32BufferAttribute(vertices.flat(), 3))
        face.computeVertexNormals()
        piece(face, glass[i])
      }
      facet(
        0x4273dc,
        [
          [-123, -24],
          [-147, -25],
          [-176, -31],
          [-147, -28],
        ],
        25.6,
      )
      facet(
        0xb6f0ff,
        [
          [-89, -9],
          [-104, -9],
          [-109, -14],
        ],
        27.6,
      )
      facet(
        0x599cfc,
        [
          [83, 3],
          [98, 4],
          [110, 1],
          [98, -1],
        ],
        25,
      )
    }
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
      strand.setColorAt(
        i,
        tint.setHex(strand === links && i === count - 1 ? 0x64edff : i % 2 ? 0xe0eafc : 0xadc3d9),
      )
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
  return (t, turn, side, palm) => {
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
    const drift = fall * (side < 0 ? 0.087 : -0.121)
    const cuff =
      side < 0 && !palm ? fall * T.MathUtils.smoothstep(-anchor.y, 185, 242) : 0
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
      dummy.position.addScaledVector(segment, pitch(i))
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
  function hang(t, swing = 0, turn = 0, inspect = 0, side = 1, palm) {
    uniforms.clock.value = t + side * 0.26
    uniforms.pulse.value = Math.min(1, Math.abs(swing))
    uniforms.study.value = inspect
    settle(t, turn, side, palm)
  }
  hang(0)
  return { node, hang }
}
