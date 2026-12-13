import * as T from 'three'
const { PI, sin, cos } = Math
// Cross sections through a breaking wave. The long convex crest and the
// shorter hollow below it meet at the same point sampled by the hand trail.
const sections = [
  // z, trough, central fold, crest, relief
  [-79, -21, 2, 24, 16],
  [-104, -29, 5, 30, 17],
  [-138, -38, 8, 34, 19],
  [-165, -41, 6, 39, 18],
  [-184, -37, 4, 41, 17],
  [-207, -28, 3, 38, 16],
  [-232, -21, 4, 39, 15],
  [-254, -18, 8, 43, 14],
  [-278, -19, 12, 49, 12.5],
  [-305, -20, 16, 51, 11],
  [-327, -17, 18, 49, 10],
  [-352, -11, 17, 40, 8.5],
  [-380, -5, 12, 27, 6.5],
  [-404, -2, 6, 14, 4],
  [-420, -0.6, 2, 5.2, 1.6],
  [-429, 0, 0, 0, 0],
]

// Separate strips preserve a sharp crease from side to side while the
// normals remain smooth along the bend. No generated textures are needed.
function waveSurface(uniforms) {
  const positions = [],
    colors = [],
    uv = [],
    indices = []
  const levels = [0, 0.065, 0.17, 0.29, 0.51, 0.55, 0.73, 0.875, 0.93, 1]
  const relief = [0, 0.34, 0.61, 0.72, 1, 0.975, 0.68, 0.59, 0.47, 0]
  const tints = [0xcce7fb, 0x527ebc, 0x223862, 0x162038, 0x82a1c2, 0x283862, 0x0b152b, 0x16243d, 0x8ca5cb]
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
          const shade = (j === lane ? 0.73 : 1.06) * (0.6 + 0.45 * T.MathUtils.smoothstep(u, 0.12, 0.39))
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
        float shade=.49+.43*max(R.y,0.)+.4*silk;
        vec3 col=c*shade+vec3(.33,.46,.86)*(.16*pane+.041*rim*rim);
        // Two counter-rotating ripples. The illuminated seam narrows at
        // each crest. Its subpixel fringe is filtered in screen space.
        float drift=clock*2.1;
        float bend=sin(10.*u-drift*.34+.65*cos(19.*u+drift*.62));
        float crest=.218+.078*bend+.024*cos(26.*u+drift);
        float d=b-crest;
        float aa=clamp(fwidth(d),.005,.09);
        float inner=1.-smoothstep(.003,.015+aa,abs(d));
        float outer=exp(-abs(d)*17.);
        float fringe=exp(-abs(d-.077-.045*sin(29.*u-1.4*drift))*65.);
        float band=pow(.5+.5*cos(9.*u-drift),5.);
        float foam=pow(.5+.5*sin(49.*u-3.*drift+6.*b),8.)*fringe;
        float trace=smoothstep(.13,.37,u);
        float glow=(.76+.48*band+.61*pulse+.26*study)*trace;
        col+=vec3(.004,.095,1.0)*glow*(outer+.72*fringe+.4*band*foam);
        col+=vec3(.12,.74,1.)*(inner*.84+foam*.78)*glow;
        float lip=exp(-39.*b)+.46*exp(-58.*(1.-b));
        float spine=exp(-abs(b-.875)*63.)*(.38+.6*band);
        col+=vec3(.024,.47,1.)*(lip*(.36+u+pulse)+.83*spine)*trace;
        float fleck=pow(.5+.5*cos(11.4*u-1.75*drift),26.);
        float flash=pow(.5+.5*cos(8.3*u-4.7*clock),9.)*study;
        col+=vec3(.53,.89,1.)*((.33+fleck)*lip+flash*(.24+.76*pane))*trace;
        col+=vec3(.06,.39,1.)*smoothstep(.79,1.,u)*(.46+.48*band+pulse);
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
      positions.push(0, y - 2 * side, z, 0, y + (side < 0 ? 32 : 19) * side, z - 15 * u * u)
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
        gl_FragColor=vec4(.065,.54,1.,soft*(.21+.19*travel+.53*pulse+.22*study));
      }`,
  })
  const mesh = new T.Mesh(geometry, mat)
  mesh.name = 'Sea mist'
  return mesh
}

function mount(node, buildPart) {
  const metal = new T.MeshPhongMaterial({ vertexColors: true, specular: 0x829ac0, shininess: 59 })
  const lit = new T.MeshBasicMaterial({ vertexColors: true })
  buildPart(node, metal, ({ piece, panel, disc }) => {
    disc(0x111628, 0, 0, 0, 22, 180, 10)
    for (let i = 0; i < 9; i++) {
      const z = -72 + i * 18
      disc(i % 2 ? 0x242d41 : 0x182031, 0, 0, z, 24, 16, 10)
      disc(0x475477, 0, 0, z - 7, 24.6, 1.6, 10)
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
      skin(
        0x34425d,
        21,
        5,
        [
          [-78, 14],
          [-100, 31],
          [-143, 29],
          [-186, 47],
          [-211, 53],
          [-178, 31],
          [-157, 12],
          [-113, 8],
        ],
        1,
      )
      skin(
        0x738fb6,
        24,
        3,
        [
          [-76, 18],
          [-100, 35],
          [-146, 37],
          [-192, 55],
          [-215, 57],
          [-235, 66],
          [-212, 44],
          [-175, 38],
          [-146, 29],
          [-108, 24],
        ],
        1,
      )
      skin(0x172239, 26, 2, [
        [-84, 21],
        [-107, 30],
        [-145, 32],
        [-195, 50],
        [-223, 58],
        [-205, 45],
        [-180, 42],
        [-145, 25],
        [-124, 20],
      ])
      skin(0x99b7dc, 28, 1, [
        [-89, 23],
        [-116, 27],
        [-152, 31],
        [-194, 47],
        [-165, 34],
        [-120, 23],
      ])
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
      skin(0x556b95, 28, 3, [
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
      skin(0x9cb6ce, 31, 2, [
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
  buildPart(node, lit, ({ panel, disc }) => {
    disc(0x50b7ff, 0, 0, -87, 30.6, 2, 10)
    disc(0x58beff, 0, 0, 87, 29, 3, 10)
    for (const s of [-1, 1]) {
      // Asymmetric cut-glass eye. Each plane has an independent tint.
      const facet = (color, path, x = 34) => panel(color, s * x, 2, path)
      const a = [-107, 0],
        b = [-127, 14],
        c = [-147, 11],
        d = [-154, 1],
        e = [-133, -14],
        f = [-123, -10],
        g = [-128, 2]
      facet(0x58dfff, [a, b, g])
      facet(0x458bde, [b, c, g])
      facet(0x294cb8, [c, d, g])
      facet(0x3351a2, [d, e, g])
      facet(0x1b9fe9, [e, f, g])
      facet(0x91eeff, [f, a, g])
      facet(
        0xe4ffff,
        [
          [-115, 1],
          [-127, 8],
          [-142, 2],
          [-127, -3],
        ],
        36,
      )
      facet(
        0x518bfa,
        [
          [-89, 14],
          [-109, 26],
          [-143, 29],
          [-114, 24],
        ],
        28,
      )
      facet(
        0x51bfff,
        [
          [-149, 30],
          [-193, 49],
          [-207, 50],
          [-184, 42],
        ],
        28,
      )
      facet(
        0xc3fcff,
        [
          [-156, 34],
          [-193, 49],
          [-184, 44],
        ],
        30,
      )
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
  mount(node, buildPart)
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
