import * as T from 'three'

const { sin, cos, PI } = Math
// A garnet heart in a cage of carved, fluted petals. The winding strips
// use parallel cross sections so their ridges follow each bend in the wood.
function petal(points, width, depth, angle) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  const positions = [],
    uvs = [],
    indices = []
  const tangent = new T.Vector3(),
    out = new T.Vector3(),
    side = new T.Vector3()
  const ridge = new T.Vector3(Math.cos(angle), Math.sin(angle), 0.03)
  const route = 26,
    sides = 18
  const guide = path.getSpacedPoints(route)
  for (let i = 0; i <= route; i++) {
    const t = i / route
    path.getTangentAt(t, tangent)
    side.crossVectors(tangent, ridge).normalize()
    out.crossVectors(side, tangent).normalize()
    const scale = 0.012 + 0.98 * Math.pow(sin(t * PI), 0.64) * (0.74 + t * 0.53)
    for (let j = 0; j < sides; j++) {
      const a = (j * 2 * PI) / sides
      const ripple = 1 + 0.083 * cos(a * 6 + t * 2) + 0.038 * sin(a * 9 + t * 4)
      const p = guide[i]
        .clone()
        .addScaledVector(side, width * scale * ripple * sin(a))
        .addScaledVector(out, depth * scale * ripple * cos(a))
      positions.push(p.x, p.y, p.z)
      uvs.push(t, (1 + cos(a)) * 0.5)
      if (!i) continue
      const k = i * sides + j,
        l = i * sides + ((j + 1) % sides)
      indices.push(k - sides, l - sides, l, k - sides, l, k)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}
function gemMaterial() {
  return new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, flare: { value: 0 } },
    vertexShader: `
      varying vec3 coord,face,eye;
      void main(){
        coord=position;face=normalize(normalMatrix*normal);
        vec4 view=modelViewMatrix*vec4(position,1.);
        eye=-view.xyz;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      varying vec3 coord,face,eye;
      uniform float time,flare;
      void main(){
        vec3 n=normalize(face);
        vec3 r=reflect(-normalize(eye),n);
        vec3 p=coord*.014+r*.85;
        float f=abs(dot(n,normalize(eye)));
        float phase=sin(p.z*2.-time*.65+sin(p.x*4.))+cos(4.*p.y+p.z*2.);
        float lava=pow(max(0.,1.-abs(phase)*.85),5.);
        float glint=pow(max(0.,dot(r,normalize(vec3(-.5,.8,.05)))),8.);
        float gleam=smoothstep(.87,1.,sin(p.y*4.+p.z*1.7+time*1.2));
        float planes=.34+.51*r.y+.32*r.x;
        float vein=pow(max(0.,1.-abs(sin(5.*p.y+1.6*p.z+sin(3.*p.x+p.z)))*.98),28.);
        vec3 color=mix(vec3(.018,.0001,.002),vec3(.89,.003,.008),clamp(planes+.09*phase,0.,1.));
        color+=vec3(.8,.040,.012)*(lava*.94+gleam*.34+flare)+vec3(.74,.15,.055)*vein;
        color+=vec3(.95,.66,.45)*(glint*.76+pow(1.-f,6.)*.58);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  })
}
export function createGrove(root, buildPart, paint) {
  const ruby = gemMaterial()
  const wood = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: 28,
    specular: 0x665747,
    side: T.DoubleSide,
  })
  wood.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 bark;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbark=position;')
    shader.fragmentShader =
      'varying vec3 bark;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float h = bark.y*.23+abs(bark.x)*.15+sin(bark.z*.04)*2.5;
      float grain = sin(h*2.+.35*sin(h*3.))+sin(h+sin(.05*bark.z))*.84;
      float striation=pow(max(0.,.5+.5*sin(h*2.2+grain*.5)),10.);
      outgoingLight *= 1.+.075*grain-.28*striation;
      #include <opaque_fragment>`,
      )
  }
  const metal = new T.MeshPhongMaterial({ vertexColors: true, shininess: 52, specular: 0xac8054 })
  const dark = 0x291c28,
    wine = 0x551c26,
    gold = 0xd4914c,
    bone = 0xcebfad,
    pearl = 0xf6e9d5
  const sparkle = new T.MeshBasicMaterial({ vertexColors: true })
  const body = buildPart(root, paint, ({ panel, disc, box }) => {
    panel(
      dark,
      0,
      84,
      [
        [-880, 19],
        [-603, 43],
        [-346, 48],
        [-215, 75],
        [87, 63],
        [255, 41],
        [356, 8],
        [389, -99],
        [278, -122],
        [106, -68],
        [-64, -68],
        [-152, -114],
        [-246, -51],
        [-611, -51],
        [-873, -18],
      ],
      6,
    )
    panel(
      wine,
      0,
      87,
      [
        [-285, -42],
        [-143, -41],
        [-85, -181],
        [-121, -266],
        [-205, -287],
        [-214, -164],
      ],
      6,
    )
    panel(
      dark,
      0,
      90,
      [
        [143, 31],
        [315, 66],
        [457, 48],
        [457, -147],
        [392, -149],
        [320, -94],
        [222, -52],
      ],
      9,
    )
    for (const s of [-1, 1]) {
      panel(
        0x593542,
        45 * s,
        8,
        [
          [-279, -36],
          [-152, -79],
          [-111, -184],
          [-128, -255],
          [-169, -271],
          [-185, -161],
        ],
        2,
      )
      for (let j = 0; j < 3; j++) box(0xa16449, s * 50, -147 - 36 * j, -167 + 4 * j, 5, 5, 67, 2, -0.32)
    }
    disc(dark, 0, 1, -865, 31, 170, 12)
    disc(0x86513b, 0, 1, -936, 37, 32, 10)
    disc(dark, 0, 1, -961, 27, 22, 12)
  })
  body.name = 'heartwood'
  buildPart(root, ruby, ({ piece }) => {
    const shard = (x, y, z, w, h, d, angle = 0) =>
      piece(
        new T.IcosahedronGeometry(1, 0).rotateY(0.49).rotateZ(0.22).scale(w, h, d),
        0xffffff,
        x,
        y,
        z,
        angle,
      )
    shard(0, 9, -486, 79, 85, 327, 0.06)
    shard(0, 23, -41, 86, 86, 335, -0.05)
    shard(0, 7, 237, 88, 79, 268, -0.15)
    shard(0, 1, -783, 39, 40, 129)
    shard(0, 20, -258, 69, 69, 128)
    shard(0, 22, 131, 72, 73, 161)
    for (const s of [-1, 1]) shard(99 * s, 14, -112, 14, 24, 38, 0.12)

    for (const s of [-1, 1]) shard(s * 76, 7, -107, 21, 39, 58, 0.48)
  })
  const carved = buildPart(root, wood, ({ piece }) => {
    for (const s of [-1, 1]) {
      const carve = (path, w, h, c = bone) =>
        piece(
          petal(
            path.map(([x, y, z]) => [s * x, y, z]),
            w,
            h,
            s > 0 ? 0.5 : PI - 0.5,
          ),
          c,
        )
      carve(
        [
          [21, 4, -968],
          [33, 17, -861],
          [46, 13, -786],
          [38, -18, -708],
          [16, -32, -598],
        ],
        15,
        8,
      )
      carve(
        [
          [14, 18, -880],
          [25, 38, -738],
          [50, 56, -645],
          [74, 25, -506],
          [63, -37, -378],
          [20, -51, -270],
        ],
        29,
        16,
        pearl,
      )
      carve(
        [
          [26, -34, -684],
          [63, -33, -548],
          [71, -13, -419],
          [52, 58, -312],
          [23, 103, -283],
        ],
        24,
        13,
      )
      carve(
        [
          [10, -54, -421],
          [48, -59, -306],
          [77, -43, -234],
          [76, -2, -171],
          [60, 49, -138],
          [37, 81, -31],
        ],
        28,
        17,
        0xd9c4aa,
      )
      carve(
        [
          [15, 98, -278],
          [42, 73, -211],
          [63, 46, -158],
          [85, -20, -87],
          [73, -54, 6],
          [39, -60, 93],
        ],
        23,
        11,
        pearl,
      )
      carve(
        [
          [36, -53, -102],
          [83, -31, 6],
          [85, 37, 77],
          [56, 79, 124],
          [25, 107, 233],
        ],
        31,
        15,
      )
      carve(
        [
          [0, 86, 15],
          [32, 86, 64],
          [72, 49, 133],
          [85, -16, 205],
          [62, -53, 297],
          [33, -61, 389],
        ],
        22,
        14,
        pearl,
      )
      carve(
        [
          [28, -68, 103],
          [62, -66, 189],
          [75, -37, 277],
          [69, 34, 353],
          [38, 62, 458],
        ],
        36,
        17,
        0xddcbae,
      )
      carve(
        [
          [18, 72, 157],
          [44, 70, 211],
          [64, 43, 267],
          [79, 5, 344],
          [61, -28, 447],
        ],
        20,
        12,
      )
      carve(
        [
          [39, 71, -207],
          [53, 106, -183],
          [51, 132, -148],
          [37, 151, -136],
        ],
        12,
        6,
        pearl,
      )
      carve(
        [
          [27, 51, -616],
          [26, 86, -598],
          [12, 102, -558],
        ],
        10,
        6,
      )
    }
  })
  const pos = carved.geometry.attributes.position,
    col = carved.geometry.attributes.color
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const f = Math.sin(y * 0.53 + x * 0.2 + Math.sin(z * 0.05)) * 0.07 + 0.88
    col.setXYZ(i, col.getX(i) * f, col.getY(i) * f, col.getZ(i) * f)
  }
  buildPart(root, metal, ({ piece, disc }) => {
    for (const s of [-1, 1]) {
      const filament = (path, w = 3.2, color = gold) => {
        const pts = path.map(([x, y, z]) => new T.Vector3(s * x, y, z))
        piece(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 27, w, 6), color)
      }
      filament(
        [
          [23, 34, -780],
          [48, 63, -650],
          [68, 55, -592],
          [84, 1, -468],
          [69, -39, -371],
          [43, -60, -288],
        ],
        3,
      )
      filament(
        [
          [51, 74, -307],
          [66, 11, -243],
          [75, -4, -162],
          [96, 23, -83],
          [71, 55, -21],
          [42, 73, 39],
        ],
        4.1,
      )
      filament(
        [
          [25, 70, -196],
          [68, 54, -152],
          [97, 17, -88],
          [76, -40, -29],
          [32, -47, 20],
        ],
        2.2,
        0xfac97b,
      )
      filament(
        [
          [15, -54, -88],
          [81, -51, 49],
          [96, -4, 104],
          [70, 70, 148],
          [36, 86, 201],
        ],
        4,
      )
      filament(
        [
          [9, 54, 110],
          [47, 78, 169],
          [68, 61, 251],
          [88, 17, 314],
          [87, -20, 374],
          [46, -53, 444],
        ],
        3.5,
      )
      filament(
        [
          [63, 32, -116],
          [75, 68, -118],
          [63, 81, -108],
          [35, 61, -90],
        ],
        2.8,
      )
      for (const [z, y, x] of [
        [-90, 61, 35],
        [201, 86, 36],
        [110, 54, 9],
        [-196, 70, 25],
      ]) {
        piece(new T.OctahedronGeometry(1).scale(7, 11, 14), 0xffcc88, x * s, y, z, 0.3)
      }
      for (const [z, y, x, r] of [
        [-111, 15, 100, 29],
        [-624, 55, 54, 13],
        [112, 33, 99, 15],
        [300, 18, 89, 18],
      ]) {
        piece(new T.TorusGeometry(r, 3, 6, 12).scale(1.5, 1, 1), gold, s * x, y, z, -0.32, PI / 2)
        for (const a of [-1, 1]) piece(new T.OctahedronGeometry(5), 0xffdfa9, s * x, y + a * r, z)
      }
    }
    for (const z of [-919, -877, -729, 352]) disc(gold, 0, 0, z, z > 0 ? 70 : 38, 6, 12)
  })
  buildPart(root, sparkle, ({ piece, box }) => {
    for (const s of [-1, 1]) {
      for (let j = 0; j < 4; j++)
        piece(new T.OctahedronGeometry(1).scale(3, 6, 10), 0xffd283, 88 * s, -15 + j * 8, -253 + j * 16, -0.3)
      for (const [x, y, z] of [
        [52, 113, -176],
        [30, 75, -617],
        [77, 51, 104],
      ])
        piece(new T.OctahedronGeometry(5), 0xff754a, s * x, y, z)
      box(0xff6851, 31 * s, 63, -609, 6, 12, 6, 1)
    }
  })
  const petals = []
  for (let i = 0; i < 8; i++) {
    const g = new T.OctahedronGeometry(1).scale(4, 10, 2)
    const m = new T.Mesh(
      g,
      new T.MeshBasicMaterial({ color: i % 3 ? 0xff8867 : 0xffec9f, transparent: true, depthWrite: false }),
    )
    root.add(m)
    petals.push(m)
  }
  return (time, recoil, examine, charge) => {
    ruby.uniforms.time.value = time
    ruby.uniforms.flare.value = 0.04 + 0.75 * recoil + 0.11 * examine - 0.03 * (1 - charge)
    petals.forEach((m, i) => {
      const t = (time * 0.51 + i * 0.371) % 1,
        a = i * 7.1 + time * 1.5
      m.position.set(85 * cos(a), 64 + t * (95 + 45 * examine), -621 + i * 103 + 30 * sin(a))
      m.material.opacity = Math.sin(t * PI) * (0.46 + examine * 0.47)
      m.rotation.set(a, t * PI * 2, a * 0.63)
    })
  }
}
