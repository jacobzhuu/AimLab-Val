import * as T from 'three'
const { PI, sin, cos } = Math
const edge = 0xbcd7eb,
  steel = 0x466481,
  ink = 0x111b31

// A tapered ridge with independent facets. Coordinates are local to the
// ornament so reflections follow both the idle roll and the inspection.
function makeIce() {
  const pos = [],
    tint = [],
    uv = []
  const rows = [
    // longitudinal station, lower/upper edge, ridge, depth
    [-78, -23, 21, 2, 16],
    [-111, -34, 27, 7, 20],
    [-147, -49, 39, 9, 17],
    [-202, -32, 53, 10, 14],
    [-229, -26, 44, 3, 13],
    [-310, -16, 25, 2, 10],
    [-381, -6, 10, 0, 4],
    [-429, 0, 0, 0, 0],
  ]
  const colors = [0xb3eaff, 0x3966aa, 0x28395d, 0x111c34, 0x566ea1, 0xd4eaff]
  function vertex(r, k, s) {
    const [z, lo, hi, mid, d] = rows[r]
    const y = [
      lo,
      lo + 0.13 * (mid - lo),
      lo + 0.63 * (mid - lo),
      mid,
      mid + 0.51 * (hi - mid),
      hi - 0.11 * (hi - mid),
      hi,
    ][k]
    const x = [0, 0.28, 0.71, 1, 0.93, 0.31, 0][k] * s * d
    pos.push(x, y * 0.77, z)
    uv.push((-z - 78) / 351, [0, 0.057, 0.31, 0.54, 0.75, 0.941, 1][k])
  }
  for (const s of [-1, 1])
    for (let i = 0; i < rows.length - 1; i++)
      for (let k = 0; k < 6; k++) {
        const base = new T.Color(colors[k])
        for (const [r, j] of [
          [i, k],
          [i + 1, k],
          [i, k + 1],
          [i, k + 1],
          [i + 1, k],
          [i + 1, k + 1],
        ]) {
          vertex(r, j, s)
          const tone = (0.85 + 0.2 * cos(i * 7 + k * 3)) * (1 + Math.max(0, j - 3) * 0.045)
          tint.push(base.r * tone, base.g * tone, base.b * tone)
        }
      }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.computeVertexNormals()
  const material = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, pulse: { value: 0 } },
    vertexColors: true,
    side: T.DoubleSide,
    vertexShader: `
      varying vec3 n,v,c;
      varying vec2 st;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;v=-p.xyz;c=color;st=uv;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 n,v,c;
      varying vec2 st;
      uniform float clock,pulse;
      void main(){
        vec3 N=normalize(n), E=normalize(v);
        vec3 R=reflect(-E,N);
        float u=st.x, b=st.y;
        float rim=pow(1.-abs(dot(E,N)),2.);
        float strip=pow(abs(sin(4.2*R.y+2.3*R.x+u*.72)),12.);
        float line=0.16+0.068*sin(u*17.+1.3*sin(u*23.+clock*1.8)+clock*2.)+.024*cos(u*48.);
        float wave=exp(-abs(b-line)*27.)*smoothstep(.20,.86,u);
        float hot=pow(max(0.,1.-b),6.)+pow(max(b,0.),14.);
        float slide=pow(max(0.,cos(4.3*u-2.8*clock)),12.);
        vec3 blue=vec3(.055,.37,1.);
        vec3 col=c*(.58+.34*R.y)+vec3(.5,.72,1.)*(strip*.19+rim*.14);
        col+=blue*(wave*(.64+slide*.9)+hot*(.18+u*2.3+pulse)+u*u*.37);
        col+=vec3(.55,1.,1.)*pow(u,4.)*(.61+hot+slide*.4+pulse);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })
  return new T.Mesh(geometry, material)
}
function halo() {
  const surface = new T.PlaneGeometry(1, 1)
  const material = new T.ShaderMaterial({
    uniforms: { power: { value: 1 } },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 st;
      void main(){ st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      varying vec2 st;
      uniform float power;
      void main(){
        vec2 p=st*2.-1.;
        float a=pow(max(0.,1.-dot(p,p)),3.);
        gl_FragColor=vec4(.07,.37,1.,a*power);
      }`,
  })
  const mesh = new T.Mesh(surface, material)
  mesh.rotation.y = PI / 2
  mesh.scale.set(401, 74, 1)
  mesh.position.set(0, 1, -335)
  return mesh
}

export function buildTide(buildPart) {
  const node = new T.Group()
  node.name = 'Tide'
  const metal = new T.MeshPhongMaterial({ vertexColors: true, specular: 0xa9c5fa, shininess: 39 })
  const lit = new T.MeshBasicMaterial({ vertexColors: true })
  const blade = makeIce(),
    glow = halo()
  node.add(blade, glow)
  buildPart(node, metal, ({ piece, panel, disc }) => {
    disc(0x151e30, 0, 0, 1, 23, 187, 8)
    for (let i = 0; i < 9; i++) disc(i % 2 ? 0x283347 : 0x111625, 0, 0, -74 + 19 * i, 24, 16, 8)
    disc(0x101727, 0, 0, -77, 32, 18, 6)
    disc(0x7586a1, 0, 0, -85, 34, 4, 6)
    disc(0x283449, 0, 0, 90, 31, 27, 6)
    disc(0x8291a6, 0, 0, 94, 32, 4, 6)
    piece(new T.TorusGeometry(15, 5, 6, 8), 0x526077, 0, 0, 115, 0, PI / 2)
    for (const s of [-1, 1]) {
      panel(
        0x111723,
        16 * s,
        9,
        [
          [-73, 18],
          [-127, 32],
          [-198, 50],
          [-161, 16],
          [-162, -1],
          [-143, -48],
          [-77, -20],
        ],
        2,
      )
      panel(
        0x344463,
        21 * s,
        4,
        [
          [-77, 18],
          [-116, 12],
          [-172, 34],
          [-200, 53],
          [-101, 28],
        ],
        1,
      )
      panel(
        0x8498b1,
        23 * s,
        3,
        [
          [-81, 15],
          [-143, 32],
          [-199, 52],
          [-100, 29],
        ],
        1,
      )
      panel(
        0x0c1223,
        22 * s,
        4,
        [
          [-80, 12],
          [-154, 14],
          [-140, -34],
          [-77, -13],
        ],
        1,
      )
      panel(
        0x435579,
        22 * s,
        4,
        [
          [-79, -15],
          [-136, -29],
          [-151, -12],
          [-142, -46],
          [-87, -26],
        ],
        1,
      )
      panel(0x6c8dba, 25 * s, 2, [
        [-97, -24],
        [-140, -40],
        [-145, -25],
        [-142, -47],
        [-122, -39],
      ])
      panel(0x293452, 24 * s, 2, [
        [-138, 5],
        [-158, 22],
        [-172, 26],
        [-153, 6],
        [-149, -23],
      ])
      panel(
        0x7c90af,
        22 * s,
        4,
        [
          [79, 9],
          [104, 12],
          [120, 1],
          [103, -16],
          [80, -7],
        ],
        2,
      )
      panel(
        0x242c40,
        24 * s,
        4,
        [
          [79, 6],
          [103, 10],
          [115, 1],
          [100, -12],
          [79, -6],
        ],
        1,
      )
    }
  })
  buildPart(node, lit, ({ panel }) => {
    for (const s of [-1, 1]) {
      // Original crescent inlay on a separate recess.
      panel(0x369efa, s * 26, 2, [
        [-141, 7],
        [-122, 6],
        [-93, -8],
        [-117, -4],
        [-130, -11],
        [-146, -6],
        [-134, -5],
        [-126, 1],
      ])
      panel(0xabfaff, s * 27, 1, [
        [-134, 5],
        [-117, 4],
        [-101, -5],
        [-121, 0],
      ])
      panel(0x73dbff, s * 27, 1, [
        [-130, -12],
        [-118, -8],
        [-124, -14],
      ])
    }
  })
  // A short strand of linked rings. Solve each link at a fixed separation
  // in camera space, then transform back to the moving grip.
  const count = 13,
    linkShape = new T.TorusGeometry(8.4, 2.6, 6, 8).scale(0.83, 1.46, 1)
  const chainMat = new T.MeshPhongMaterial({ color: 0x637088, specular: 0xd6e6fa, shininess: 26 })
  const links = new T.InstancedMesh(linkShape, chainMat, count)
  links.name = 'pendant'
  links.frustumCulled = false
  links.instanceMatrix.setUsage(T.DynamicDrawUsage)
  node.add(links)
  const dummy = new T.Object3D(),
    delta = new T.Vector3(),
    down = new T.Vector3(0, 1, 0)
  const inverse = new T.Quaternion()
  function hang(t, swing, turn, inspect = 0, side = 1) {
    blade.material.uniforms.clock.value = t
    blade.material.uniforms.pulse.value = swing + inspect * 0.3
    glow.material.uniforms.power.value = 0.39 + 0.08 * Math.sin(4 * t) + 0.49 * swing
    inverse.copy(node.quaternion).invert()
    dummy.position.set(0, 0, 124)
    for (let i = 0; i < count; i++) {
      const w = i / count,
        f = 0.22 + w
      delta
        .set(
          side * (0.041 * sin(4 * t - 3 * w) + swing * f * 0.88 + inspect * 0.21 * cos(5 * t - w * 2)) +
            turn * 0.4 * f,
          -1,
          0.14 * cos(3 * t - 2 * w) + 0.32 * (1 - w),
        )
        .normalize()
        .applyQuaternion(inverse)
      dummy.position.addScaledVector(delta, i ? 17.1 : 9)
      dummy.quaternion.setFromUnitVectors(down, delta)
      dummy.rotateY((PI / 2) * (i % 2) + 0.45 + 0.29 * sin(t * 3 - i * 0.36))
      dummy.updateMatrix()
      links.setMatrixAt(i, dummy.matrix)
    }
    links.instanceMatrix.needsUpdate = true
    links.boundingBox = null
    links.boundingSphere = null
  }
  hang(0, 0, 0)
  return { node, hang }
}

export function buildStorm(buildPart) {
  const cloud = new T.Group()
  cloud.name = 'Blade Storm'
  const blade = new T.Group()
  const gloss = new T.MeshPhongMaterial({ vertexColors: true, shininess: 62, specular: 0xc5ffff })
  const lit = new T.MeshBasicMaterial({ vertexColors: true })
  buildPart(blade, gloss, ({ piece, panel, disc }) => {
    piece(new T.TorusGeometry(23, 6, 6, 20), steel, 0, 0, 103, 0, PI / 2)
    disc(ink, 0, 0, 46, 14, 75, 8)
    for (let j = 0; j < 4; j++) disc(edge, 0, 0, 21 + j * 15, 16, 4, 8)
    panel(
      0xe2fcff,
      0,
      13,
      [
        [-238, 0],
        [-31, 33],
        [14, 17],
        [14, -17],
        [-31, -33],
      ],
      2,
    )
    for (const s of [-1, 1]) {
      panel(
        0x407692,
        s * 8,
        4,
        [
          [-205, 0],
          [-33, 6],
          [9, 18],
          [-24, -16],
        ],
        1,
      )
      disc(ink, 12 * s, 0, -17, 18, 6, 8, true)
    }
  })
  buildPart(blade, lit, ({ piece, panel, disc }) => {
    for (const s of [-1, 1]) {
      panel(0x65fff8, 14 * s, 2, [
        [-226, 0],
        [-48, 4],
        [-15, -6],
        [-105, -5],
      ])
      disc(0x51fff9, 17 * s, 0, -17, 10, 4, 6, true)
    }
    piece(new T.TorusGeometry(16, 2.4, 6, 16), 0x93ffff, 0, 0, 103, 0, PI / 2)
  })
  const pieces = Array.from({ length: 5 }, () => {
    const copy = blade.clone()
    cloud.add(copy)
    return copy
  })
  return {
    node: cloud,
    update(t, m) {
      cloud.visible = m.storm > 0.02 && m.blades > 0
      if (!cloud.visible) return
      pieces.forEach((obj, i) => {
        const s = i % 2 ? -1 : 1,
          rank = i >> 1,
          angle = 0.75 + rank * 0.22
        obj.visible = i < m.blades
        const strike = m.volleyAll || i === m.blades - 1 ? m.volley : 0
        obj.position.set(
          s * (444 + rank * 72 + sin(t * 2 + i) * 13 - 240 * strike),
          -152 + rank * 120 + cos(t * 3 + i) * 10 - 305 * (1 - m.storm),
          -782 + rank * 19 - 572 * strike,
        )
        obj.rotation.set(
          0.1 - 0.18 * rank,
          s * angle + 0.15 * cos(t + i),
          -0.22 * s + 0.19 * sin(2 * t + i),
          'YXZ',
        )
        obj.scale.setScalar(0.72 + 0.09 * rank)
      })
    },
  }
}
