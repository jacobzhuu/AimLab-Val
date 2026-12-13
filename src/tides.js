import * as T from 'three'
const { PI, sin, cos } = Math
// Cross sections through a breaking wave. The long convex crest and the
// shorter hollow below it meet at the same point sampled by the hand trail.
const profile = [
  // z, trough, central fold, crest, relief
  [-79, -21, 2, 24, 16],
  [-104, -29, 5, 30, 17],
  [-138, -38, 8, 34, 19],
  [-165, -41, 6, 39, 18],
  [-184, -37, 4, 41, 17],
  [-207, -28, 3, 38, 16],
  [-232, -21, 4, 39, 15],
  [-254, -19, 8, 45, 14],
  [-278, -23, 12, 53, 12.5],
  [-305, -25, 16, 56, 11],
  [-327, -21, 18, 53, 10],
  [-352, -12, 17, 43, 8.5],
  [-380, -4, 12, 27, 6.5],
  [-404, -1, 6, 13, 4],
  [-420, -0.6, 2, 5.2, 1.6],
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
  const levels = [0, 0.04, 0.11, 0.16, 0.21, 0.34, 0.4, 0.475, 0.51, 0.55, 0.68, 0.79, 0.825, 0.89, 0.96, 1]
  const relief = [0, 0.29, 0.54, 0.67, 0.61, 0.68, 0.87, 0.96, 1, 0.91, 0.66, 0.64, 0.72, 0.62, 0.41, 0]
  const tints = [
    0xcbe6fc, 0x648fcb, 0x233d74, 0x101d3a, 0x0b2970, 0x284481, 0x192442, 0x91b6d9, 0x36435f, 0x0b1020,
    0x1d2e47, 0x557699, 0x152343, 0x4a6494, 0xc6deed,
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
    fragmentShader: `
      varying vec3 n,v,c;
      varying vec2 st;
      uniform float clock,pulse,study;
      void main(){
        vec3 N=normalize(n), E=normalize(v), R=reflect(-E,N);
        float u=st.x, b=st.y;
        float rim=1.-clamp(dot(E,N),0.,1.);
        float roof=dot(R,vec3(.28,.87,.39));
        float silk=.5+.5*cos(roof*8.+R.x*1.5+u*2.);
        float pane=pow(silk,17.)+.44*pow(.5+.5*sin(roof*13.+1.2*u),38.);
        float shade=.55+.49*max(R.y,0.)+.44*silk;
        // Dark grooves catch a smaller reflection than the pale ridges.
        float polish=.09+.65*c.g;
        vec3 col=c*shade+vec3(.6,.78,1.)*polish*(pane+.22*rim*rim);
        // A dark undercurrent with a second, refracted crest. The upper
        // reflection travels with the view as the wrist rolls.
        float drift=clock*2.1;
        float bend=sin(16.*u-drift*.34+.74*cos(19.*u+drift*.62));
        float crest=.255+.063*bend+.029*cos(26.*u+drift);
        float d=b-crest;
        float aa=clamp(fwidth(d),.004,.16);
        float inner=(1.-smoothstep(.002,.014+aa,abs(d)))*min(1.,.036/aa);
        float outer=exp(-abs(d)*14.);
        float fringe=exp(-abs(d-.049-.068*sin(29.*u-1.4*drift)-.034*R.y)*56.);
        float band=pow(.5+.5*cos(9.*u-drift),5.);
        float foam=pow(.5+.5*sin(49.*u-3.*drift+6.*b),8.)*fringe;
        float trace=smoothstep(.13,.37,u);
        float glow=(.81+.34*band+.53*pulse+.23*study)*trace;
        col+=vec3(.003,.11,.93)*glow*(outer+.84*fringe+.4*band*foam);
        col+=vec3(.23,.89,1.)*(inner*.9+foam*.81)*glow;
        float lip=exp(-39.*b)+.37*exp(-58.*(1.-b));
        float spine=exp(-abs(b-.867-.026*bend)*55.)*(.52+.64*band);
        col+=vec3(.024,.48,1.)*(lip*(.36+u+pulse)+.9*spine)*trace;
        // Swept silver scroll in the shadowed facet, fading before the tip.
        float curl=.575+.17*pow(.5+.5*cos(18.*u+.46),2.);
        float wire=exp(-abs(b-curl)*79.)*(1.-smoothstep(.73,.91,u));
        col+=vec3(.36,.55,.72)*wire*trace*(.48+pane);
        float fleck=pow(.5+.5*cos(11.4*u-1.75*drift),26.);
        float flash=pow(.5+.5*cos(8.3*u-4.7*clock),9.)*study;
        col+=vec3(.53,.89,1.)*((.33+fleck)*lip+flash*(.24+.76*pane))*trace;
        col+=vec3(.06,.35,1.)*smoothstep(.85,1.,u)*(.34+.48*band+pulse);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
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
      positions.push(0, y - 2 * side, z, 0, y + (side < 0 ? 20 : 12) * side, z - 10 * u * u)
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
        float soft=pow(1.-st.y,3.)*smoothstep(.19,.51,st.x)*(1.-smoothstep(.97,1.,st.x));
        float travel=pow(.5+.5*cos(9.*st.x-2.1*clock),5.);
        gl_FragColor=vec4(.065,.54,1.,soft*(.11+.14*travel+.48*pulse+.16*study));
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
    [2, 24],
    [3.6, 24.3],
    [6, 24],
    [16, 23.9],
    [18, 21],
  ]
  const shades = [0x0e1526, 0x506589, 0x222f47, 0x192237, 0x0c111b]
  const sides = 16
  shades.forEach((color, lane) => {
    ribbon(piece, color, 9 * sides + 1, (i, k) => {
      const [offset, radius] = profile[lane + k]
      const angle = (i / sides) * 2 * PI
      const z = -90 + (i / sides) * 18 + offset + 4 * sin(2 * angle)
      return [radius * cos(angle), radius * sin(angle), z]
    })
  })
}

// The top shell rolls in toward the centreline as it sweeps forward.
// The return side of the curl is visible when the prop is seen edge-on.
function crown(piece, s) {
  // local Z, lower and upper contour, distance to the outer ridge
  const rows = [
    [-80, 8, 23, 18],
    [-98, 12, 33, 25],
    [-114, 18, 36, 27],
    [-134, 19, 37, 28],
    [-150, 18, 40, 27],
    [-168, 20, 47, 25],
    [-184, 24, 54, 22],
    [-200, 30, 57, 18],
    [-216, 36, 58, 14],
    [-230, 46, 59, 9],
    [-244, 59, 62, 4],
    [-248, 63, 64, 1],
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
  const shades = [0x0b1224, 0x23324b, 0x8ab8e9, 0x121d35, 0x2a5399, 0x526c97, 0x1b293e, 0xafc7df, 0x455774]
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
  const metal = new T.MeshPhongMaterial({ vertexColors: true, specular: 0x42526e, shininess: 49 })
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
    // Corseted base, swept crest, dark recessed pool and two silver lips.
    for (const s of [-1, 1]) {
      const skin = (color, depth, girth, path, bevel = 0) => panel(color, depth * s, girth, path, bevel)
      skin(
        0x111726,
        15,
        12,
        [
          [-74, 17],
          [-103, 33],
          [-138, 34],
          [-170, 45],
          [-218, 53],
          [-178, 19],
          [-174, -12],
          [-184, -42],
          [-153, -36],
          [-123, -43],
          [-92, -25],
          [-77, -16],
        ],
        2,
      )
      crown(piece, s)
      skin(
        0x36486d,
        22,
        4,
        [
          [-76, -17],
          [-117, -34],
          [-132, -49],
          [-131, -37],
          [-187, -48],
          [-164, -14],
          [-117, -11],
        ],
        1.4,
      )
      skin(0x819ac1, 25, 2, [
        [-94, -25],
        [-137, -32],
        [-177, -44],
        [-151, -25],
        [-130, -25],
      ])
      skin(0x18273f, 27, 2, [
        [-99, -25],
        [-146, -30],
        [-167, -40],
        [-152, -26],
        [-135, -24],
      ])
      // A tapered current folds back around the central stone.
      skin(
        0x101828,
        25,
        4,
        [
          [-81, 5],
          [-109, 20],
          [-132, 27],
          [-148, 20],
          [-179, 25],
          [-159, 6],
          [-192, -20],
          [-144, -14],
          [-129, -25],
          [-112, -18],
          [-91, -15],
        ],
        1.2,
      )
      skin(0x9f8968, 28, 3, [
        [-87, -2],
        [-113, 15],
        [-126, 27],
        [-145, 20],
        [-178, 26],
        [-151, 14],
        [-167, 0],
        [-143, -16],
        [-188, -24],
        [-149, -27],
        [-127, -22],
        [-102, -7],
      ])
      skin(0x101728, 30, 3, [
        [-94, 0],
        [-115, 13],
        [-127, 22],
        [-142, 17],
        [-159, 19],
        [-149, 12],
        [-160, 0],
        [-141, -17],
        [-126, -20],
        [-107, -7],
      ])
      skin(0xe5cb97, 31, 2, [
        [-119, 15],
        [-129, 22],
        [-163, 20],
        [-146, 16],
        [-126, 18],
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
      for (const [y, z] of [
        [15, -102],
        [-14, -110],
        [14, -154],
      ]) {
        disc(0x90aacc, 30 * s, y, z, 3, 4, 8, true)
        disc(0x1c283a, 32.5 * s, y, z, 1.6, 1.6, 6, true)
      }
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
        [-106, 0],
        [-126, 16],
        [-145, 11],
        [-156, 1],
        [-136, -15],
        [-120, -11],
      ]
      const edge = [0x227af3, 0x294099, 0x0c225e, 0x1357c4, 0x1ea0f6, 0x8cecfe]
      const glass = [0xa9fbff, 0x3ebaff, 0x2455cf, 0x102e8a, 0x4ad7ff, 0xe5ffff]
      const peak = [41 * s, 2, -126]
      for (let i = 0; i < ring.length; i++) {
        const sample = (j, k) => {
          const [z, y] = ring[(i + j) % ring.length]
          return k ? [38 * s, y * 0.53, -131 + 0.62 * (z + 131)] : [31 * s, y, z]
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
          [-135, -21],
          [-151, -18],
          [-174, -24],
          [-148, -24],
        ],
        32,
      )
      facet(
        0xb6f0ff,
        [
          [-89, -9],
          [-104, -9],
          [-109, -14],
        ],
        31,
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
  const linkShape = new T.TorusGeometry(8.4, 3.4, 6, 12).scale(0.86, 1.46, 1)
  const chainMat = new T.MeshPhongMaterial({
    color: 0xdce9ff,
    emissive: 0x132034,
    specular: 0xc1e8ff,
    shininess: 37,
  })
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
        tint.setHex(strand === links && i === count - 1 ? 0x5ceaff : i % 2 ? 0x98acd4 : 0x66789a),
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
    desired.set(-0.24 * turn + 0.016 * side * sin(t * 3), -1, 0.19).normalize()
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
      segment.normalize().applyQuaternion(inverse)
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
