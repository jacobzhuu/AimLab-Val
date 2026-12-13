import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { sin, cos, PI, abs } = Math
const { clamp, lerp } = T.MathUtils

// Garnet. A carved ash shell interrupted by angular mineral windows.
// A curved cross section makes the cut edges read differently from the bark.
// Coordinates are local to the prop. Each knot gives [z, x, y, breadth, thickness].
const profile = [
  [-1, -0.35, 0.28],
  [-0.94, 0.22, 0.53],
  [-0.81, 0.51, 0.83],
  [-0.57, 0.74, 0.9],
  [-0.46, 0.68, 0.61],
  [-0.4, 0.81, 0.84],
  [-0.32, 0.85, 0.93],
  [-0.16, 0.98, 1.04],
  [0.03, 1, 1],
  [0.26, 0.78, 0.94],
  [0.45, 0.64, 0.73],
  [0.73, 0.48, 0.83],
  [0.91, 0.27, 0.69],
  [1, -0.08, 0.44],
  [0.91, -0.65, 0.26],
  [0.4, -0.91, 0.39],
  [-0.35, -0.98, 0.36],
  [-0.84, -0.7, 0.29],
]
function ribbon(knots, sign, tint, seed) {
  const path = new T.CatmullRomCurve3(knots.map(([z, x, y]) => new T.Vector3(x * sign, y, z)))
  const steps = 4
  const count = (knots.length - 1) * steps
  const pos = [],
    uv = [],
    colors = [],
    index = []
  const base = new T.Color(tint)
  const side = new T.Vector3(),
    n = new T.Vector3(),
    v = new T.Vector3()
  let length = 0,
    last
  for (let i = 0; i <= count; i++) {
    const t = i / count,
      k = Math.min(Math.floor(i / steps), knots.length - 2),
      f = i / steps - k
    const p = path.getPoint(t),
      d = path.getTangent(t)
    if (last) length += last.distanceTo(p)
    last = p
    // Cubic interpolation keeps the radius continuous through each fork.
    const read = (j) => {
      const a = knots[Math.max(k - 1, 0)][j],
        b = knots[k][j],
        c = knots[k + 1][j],
        e = knots[Math.min(k + 2, knots.length - 1)][j]
      return Math.max(
        0.12,
        lerp(b, c, f) + 0.5 * f * (1 - f) * ((1 - f) * (b - a - c + b) + f * (c - b - e + c)),
      )
    }
    const w = read(3),
      h = read(4)
    // Twist the chisel plane through the split. A fixed plane reads as a
    // bundle of parallel strips when looking down the length of the shell.
    const turn = sin(seed + length * 0.019)
    const up = Math.atan2(p.y - 1, abs(p.x) + 0.001) + 0.21 * turn
    n.set(cos(up) * sign, sin(up), 0)
    side.crossVectors(d, n).normalize()
    n.crossVectors(side, d).normalize()
    for (let j = 0; j < profile.length; j++) {
      const [a, b, light] = profile[j]
      const drift = sin(length * 0.018 + seed + a * 3)
      // The groove wanders across the face, narrowing at each end. The
      // raised lip catches a separate highlight from the rounded shoulder.
      const cut = (0.55 + 0.45 * sin(seed * 3 + length * 0.029)) * Math.min(w / 14, 1)
      const ridge = j === 4 ? -0.23 : j === 5 ? 0.13 : j === 9 ? 0.09 : 0
      const warp = (1 - a * a) * (turn * 0.19 + 0.11 * drift)
      v.copy(p)
        .addScaledVector(n, h * (b + 0.075 * drift + ridge * cut))
        .addScaledVector(side, w * (a + warp + 0.067 * turn))
      pos.push(v.x, v.y, v.z)
      const ao = clamp(0.79 + v.y * 0.003 + 0.0007 * abs(v.x), 0.45, 1.04) * light
      const recess = j === 4 ? cut : 0
      const lip = j === 5 ? cut : 0
      colors.push(
        base.r * ao * (1 - 0.38 * recess + 0.37 * lip),
        base.g * ao * (1 - 0.57 * recess + 0.26 * lip),
        base.b * ao * (1 - 0.62 * recess + 0.14 * lip),
      )
      uv.push(length / 227 + seed * 0.31, (a + 0.09 * drift) * Math.sqrt(w / 24) * 0.34 + 0.17 * seed)
      if (!i) continue
      const r = i * profile.length + j,
        s = i * profile.length + ((j + 1) % profile.length)
      index.push(r - profile.length, s - profile.length, r, r, s - profile.length, s)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}

// A seamless relief map. Grain runs along each branch, including the narrow
// forks. Build it once so minification and oblique views get filtered mipmaps.
function grainMap() {
  const n = 256
  const pixels = new Uint8Array(n * n * 4)
  let seed = 937
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x / n) * 2 * PI,
        v = (y / n) * 2 * PI
      // A knot diverts the fibres around its eye. Distances are periodic
      // on both axes so there is no seam where the tile repeats.
      const dx = sin(0.5 * u) * 5
      const dy = sin(0.5 * v) * 2
      const radius = Math.sqrt(dx * dx + dy * dy)
      const knot = 1 / (1 + radius * radius * 6)
      const bend =
        v + 0.18 * sin(u + v) + 0.068 * cos(2 * u - 2 * v) + 0.027 * sin(3 * u + 4 * v) - 1.95 * sin(v) * knot
      const rings = 6 * bend + 0.6 * cos(u + 4 * bend)
      const rake = 0.5 + 0.5 * cos(rings)
      const pores = (random() - 0.5) * 0.045 + sin(43 * bend + sin(20 * bend)) * sin(2 * u - v) * 0.036
      const vein = rake ** 12 * (0.27 + 0.16 * cos(2 * u + v)) + 0.16 * (0.5 + 0.5 * cos(14 * bend - u)) ** 8
      const eye = knot * (0.35 + 0.31 * cos(radius * 24))
      const amount = clamp(0.9 + 0.081 * sin(rings) + pores - vein - eye, 0.28, 1)
      const k = (x + y * n) * 4
      pixels[k] = (0.16 + amount * 0.84) * 255
      pixels[k + 1] = amount * 255
      pixels[k + 2] = Math.max(0.1, amount - vein * 0.14 + pores * 0.12) * 254
      pixels[k + 3] = 255
    }
  const m = new T.DataTexture(pixels, n, n)
  m.wrapS = m.wrapT = T.RepeatWrapping
  m.magFilter = T.LinearFilter
  m.minFilter = T.LinearMipmapLinearFilter
  m.generateMipmaps = true
  m.anisotropy = 4
  m.needsUpdate = true
  return m
}

// Sliced longitudinal crystal with alternating angles on adjacent facets.
// Facet normals are intentionally flat. Surface and inner highlights have
// different parallax so the mineral has apparent depth during inspection.
function stone(rows, steps = 11) {
  const rings = rows.map(([z, w, top, bottom], i) => {
    const row = []
    for (let j = 0; j < steps; j++) {
      const a = ((j + (i % 2) * 0.24 - 0.12) * 2 * PI) / steps
      row.push([w * sin(a), lerp(bottom, top, (1 + cos(a)) / 2), z + Math.min(w * 0.48, 20) * sin(a * 3 + i)])
    }
    return row
  })
  const positions = []
  for (let i = 1; i < rows.length; i++)
    for (let j = 0; j < steps; j++) {
      const k = (j + 1) % steps
      const a = rings[i - 1][j],
        b = rings[i - 1][k],
        c = rings[i][j],
        d = rings[i][k]
      if ((j + i) % 2) positions.push(...a, ...c, ...b, ...b, ...c, ...d)
      else positions.push(...a, ...c, ...d, ...a, ...d, ...b)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.computeVertexNormals()
  return geo
}
// A small, single-channel volume in local coordinates. Stamp the undersides
// of the carved shell, then filter in hardware. This gives the red stone a
// contact shadow even while the preview model is turning under a fixed light.
function contactVolume(boughs) {
  const width = 48,
    height = 48,
    depth = 240
  const pixels = new Uint8Array(width * height * depth)
  const brush = []
  for (let z = -4; z <= 4; z++)
    for (let y = -4; y <= 4; y++)
      for (let x = -4; x <= 4; x++) {
        const amount = 1 - (x * x + y * y + z * z) / 17
        if (amount > 0) brush.push([x + width * (y + height * z), Math.round(255 * amount * amount)])
      }
  // Sample along the strip between rings too, to keep contact continuous.
  const stride = profile.length
  for (const branch of boughs) {
    const points = branch.attributes.position
    for (let i = 0; i < points.count; i++) {
      if (i % stride < 13 && i % stride !== 0) continue
      const j = i + stride < points.count ? i + stride : i
      const dx = points.getX(j) - points.getX(i),
        dy = points.getY(j) - points.getY(i),
        dz = points.getZ(j) - points.getZ(i)
      const distance = Math.hypot(dx, dy, dz)
      const count = Math.max(1, Math.ceil(distance / 6))
      for (let t = 0; t < count; t++) {
        const x = Math.floor((points.getX(i) + (dx * t) / count + 96) / 4)
        const y = Math.floor((points.getY(i) + (dy * t) / count + 64) / 4)
        const z = Math.floor((points.getZ(i) + (dz * t) / count + 960) / 6)
        if (x < 4 || x >= width - 4 || y < 4 || y >= height - 4 || z < 4 || z >= depth - 4) continue
        const center = x + width * (y + height * z)
        for (let k = 0; k < brush.length; k++) {
          const at = center + brush[k][0]
          if (pixels[at] < brush[k][1]) pixels[at] = brush[k][1]
        }
      }
    }
  }
  const volume = new T.Data3DTexture(pixels, width, height, depth)
  volume.format = T.RedFormat
  volume.magFilter = volume.minFilter = T.LinearFilter
  volume.needsUpdate = true
  return volume
}
function garnet(contact) {
  return new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, flare: { value: 0 }, contact: { value: contact } },
    vertexShader: `
      varying vec3 coord,face,eye,ray,edge;
      void main(){
        coord=position;face=normalMatrix*normal;
        vec4 view=modelViewMatrix*vec4(position,1.);
        eye=-view.xyz;
        // The assembly is non-indexed. Barycentrics mark the polished edges.
        int corner = gl_VertexID%3;
        edge = corner==0 ? vec3(1.,0.,0.) : (corner==1 ? vec3(0.,1.,0.) : vec3(0.,0.,1.));
        vec3 incident = normalize(view.xyz * mat3(modelViewMatrix));
        ray = refract(incident,normal,.59);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      varying vec3 coord,face,eye,ray,edge;
      uniform highp sampler3D contact;
      uniform float time,flare;
      float crest(float x, float thickness){
        return 1.-smoothstep(0., thickness+fwidth(x), abs(x));
      }
      void main(){
        vec3 n=normalize(face), viewDir=normalize(eye);
        vec3 r=reflect(-viewDir,n);
        float fresnel=pow(1.-clamp(dot(n,viewDir),0.,1.),4.);
        float cover=texture(contact,(coord+vec3(96.,64.,960.))/vec3(192.,192.,1440.)).r;
        // Near and deep inclusions move at different rates as the eye turns.
        vec3 p=(coord+ray*13.)*.027, q=(coord+ray*52.)*.017;
        vec2 slices=mat2(.81,.59,-.59,.81)*vec2(q.z+q.y*.37,q.y-q.x*.68);
        vec2 folds=abs(fract(slices)-.5);
        float fault=folds.x-.73*folds.y;
        float facet=clamp(.49+.45*r.y-.32*r.x+.31*r.z,0.,1.);
        float plane=smoothstep(-.018,.018,fault);
        float fissure=crest(fault,.014)*smoothstep(.2,.57,folds.y+facet*.4);
        float seam=abs(fract(.59*p.y+.31*p.z+.15*p.x)-.5);
        float cut=seam-.37*abs(fract(.82*p.x-.37*p.z+.41*p.y)-.5);
        float glint=crest(cut,.011)*smoothstep(.14,.61,facet);
        float shimmer=.5+.5*sin(1.72*q.z+4.*q.y-.55*time);
        float fire=clamp(.03+.39*facet+.19*plane+.19*shimmer+.27*cut,0.,1.);
        vec3 body=mix(vec3(.049,.0007,.013),vec3(1.,.003,.036),smoothstep(.14,.82,fire));
        body+=vec3(.83,.077,.023)*(fissure*.68+glint*.77+smoothstep(.74,.99,fire)+flare);
        body*=1.-.72*cover;
        vec3 dist=edge/max(fwidth(edge),vec3(.00001));
        float polish=1.-smoothstep(.04,.97,min(dist.x,min(dist.y,dist.z)));
        float lobe=pow(max(0.,dot(r,normalize(vec3(-.32,.87,.17)))),28.);
        float strip=crest(dot(r,vec3(.15,.81,-.31))-.45,.054);
        vec3 light=vec3(1.,.79,.67);
        body+=light*(.54*lobe+.17*strip+.28*fresnel+.23*polish*facet*facet)*(1.-.52*cover);
        gl_FragColor=vec4(body,1.);
        #include <colorspace_fragment>
      }`,
  })
}

// The dark interior is deliberately recessed so the silhouette still reads in
// the spaces between the outer forks. Gold is restricted to tiny inlays.
function core(root, buildPart, paint) {
  const ink = 0x282538,
    umber = 0x4a373b,
    purple = 0x571631,
    copper = 0xaf7152
  const body = buildPart(root, paint, ({ piece, panel, disc, box }) => {
    panel(
      ink,
      0,
      63,
      [
        [-877, 13],
        [-620, 31],
        [-370, 39],
        [-268, 45],
        [-108, 48],
        [146, 43],
        [428, 26],
        [441, -44],
        [403, -99],
        [314, -78],
        [132, -49],
        [-30, -61],
        [-141, -98],
        [-275, -62],
        [-543, -47],
        [-870, -14],
      ],
      7,
    )
    panel(
      purple,
      0,
      74,
      [
        [-277, -27],
        [-148, -41],
        [-85, -171],
        [-109, -257],
        [-184, -277],
        [-185, -175],
      ],
      7,
    )
    panel(
      ink,
      0,
      76,
      [
        [148, 20],
        [351, 49],
        [451, 24],
        [451, -145],
        [414, -143],
        [344, -98],
        [263, -56],
      ],
      7,
    )
    for (const s of [-1, 1]) {
      panel(
        0xa61c42,
        44 * s,
        7,
        [
          [-275, -49],
          [-161, -65],
          [-100, -169],
          [-123, -248],
          [-165, -258],
          [-174, -164],
        ],
        2,
      )
      panel(
        0xe49376,
        50 * s,
        4,
        [
          [-256, -68],
          [-177, -100],
          [-137, -166],
          [-141, -246],
          [-153, -204],
          [-165, -146],
        ],
        1,
      )
      panel(
        0x544954,
        44 * s,
        8,
        [
          [235, -18],
          [350, 12],
          [434, -7],
          [440, -106],
          [389, -68],
          [343, -30],
        ],
        3,
      )
      panel(
        0xab8f84,
        48 * s,
        3,
        [
          [270, -5],
          [383, -14],
          [428, -59],
          [394, -43],
          [343, -21],
        ],
        1,
      )
      panel(
        umber,
        40 * s,
        6,
        [
          [-564, -17],
          [-414, -35],
          [-325, -12],
          [-278, -54],
          [-412, -53],
        ],
        2,
      )
      for (let i = 0; i < 3; i++) box(0xd79873, s * 47, -158 - 22 * i, -152 + 4 * i, 5, 3, 59, 1, -0.36)
      if (s > 0) {
        piece(new T.OctahedronGeometry(1).scale(11, 89, 41), 0xed2145, 52, -159, -155, -0.17)
        piece(new T.OctahedronGeometry(1).scale(5, 65, 7), 0xff937c, 62, -149, -152, -0.22)
      }
    }
    disc(ink, 0, 0, -892, 23, 155, 10)
    disc(copper, 0, 0, -930, 25, 5, 10)
    disc(0x4b3941, 0, 0, -943, 26, 16, 8)
    disc(ink, 0, 0, -961, 22, 16, 12)
    piece(new T.TorusGeometry(20, 3, 5, 12), copper, 0, 0, -970)
  })
  body.name = 'heartwood'
}

function carvings(root) {
  const boughs = []
  const ash = 0xefece8,
    porcelain = 0xfff7ee,
    shale = 0x726879,
    fog = 0xb9bbc9,
    taupe = 0x91838c
  let seed = 0
  for (const s of [-1, 1]) {
    const branch = (color, ...knots) => boughs.push(ribbon(knots, s, color, ++seed))
    // Narrow buds, splitting from the same lower stem.
    branch(
      ash,
      [-958, 17, 24, 0.3, 0.3],
      [-900, 25, 15, 11, 5],
      [-841, 33, 7, 13, 7],
      [-759, 39, -14, 14, 6],
      [-662, 31, -29, 0.8, 0.6],
    )
    branch(
      fog,
      [-947, 13, -13, 0.2, 0.2],
      [-867, 23, -21, 10, 6],
      [-790, 31, -17, 11, 7],
      [-717, 46, 12, 0.3, 0.3],
    )
    branch(
      porcelain,
      [-826, 17, 7, 0.4, 0.4],
      [-784, 23, 32, 12, 6],
      [-705, 30, 45, 16, 8],
      [-625, 39, 41, 18, 9],
      [-550, 55, 14, 22, 10],
      [-488, 56, 7, 14, 7],
      [-423, 52, 32, 0.4, 0.3],
    )
    branch(
      taupe,
      [-725, 24, -32, 0.2, 0.3],
      [-589, 52, -28, 13, 9],
      [-480, 56, -8, 19, 10],
      [-388, 59, 16, 23, 13],
      [-310, 48, 47, 17, 13],
      [-277, 20, 71, 0.3, 0.2],
    )
    branch(
      ash,
      [-689, 23, -42, 0.3, 0.3],
      [-605, 43, -34, 15, 8],
      [-534, 55, -32, 11, 6],
      [-472, 62, -11, 11, 8],
      [-399, 57, 29, 17, 8],
      [-317, 30, 58, 20, 9],
      [-259, 6, 69, 0.3, 0.2],
    )
    branch(
      porcelain,
      [-737, 28, 42, 2, 1],
      [-690, 29, 50, 8, 4],
      [-655, 24, 79, 9, 6],
      [-622, 15, 104, 0.2, 0.2],
    )
    // Recessed lower fins and their pale, chamfered edges.
    branch(
      shale,
      [-518, 18, -39, 0.4, 0.1],
      [-369, 47, -43, 19, 11],
      [-232, 55, -49, 23, 11],
      [-138, 57, -60, 25, 12],
      [-55, 46, -46, 19, 8],
      [30, 27, -60, 0.4, 0.2],
    )
    branch(
      fog,
      [-344, 29, -41, 0.2, 0.1],
      [-259, 50, -52, 16, 10],
      [-166, 60, -39, 15, 9],
      [-72, 70, 2, 11, 6],
      [-12, 64, 19, 0.4, 0.1],
    )
    branch(
      ash,
      [-289, 30, -55, 0.4, 0.1],
      [-213, 37, -89, 18, 9],
      [-164, 44, -132, 16, 7],
      [-149, 44, -181, 13, 7],
      [-152, 45, -226, 0.3, 0.2],
    )
    branch(
      taupe,
      [-183, 47, -104, 0.3, 0.1],
      [-150, 46, -144, 11, 5],
      [-143, 48, -216, 9, 6],
      [-165, 44, -272, 0.3, 0.3],
    )
    // The split crown leaves a narrow run of red visible on the top.
    branch(
      ash,
      [-417, 54, 18, 0.4, 0.1],
      [-363, 48, 35, 14, 7],
      [-287, 42, 66, 20, 10],
      [-196, 43, 68, 21, 12],
      [-105, 58, 42, 15, 11],
      [-35, 68, 26, 19, 9],
      [39, 58, 46, 0.4, 0.3],
    )
    branch(
      porcelain,
      [-324, 29, 64, 1, 0.3],
      [-266, 23, 71, 11, 7],
      [-207, 30, 92, 15, 9],
      [-162, 34, 117, 10, 6],
      [-127, 27, 130, 0.2, 0.2],
    )
    branch(
      shale,
      [-324, 44, 34, 0.5, 0.1],
      [-216, 57, 32, 16, 11],
      [-109, 60, 2, 23, 10],
      [-17, 62, -29, 27, 12],
      [90, 54, -49, 0.2, 0.2],
    )
    branch(
      porcelain,
      [-318, 43, -39, 0.2, 0.3],
      [-232, 59, -16, 15, 9],
      [-172, 63, 7, 19, 9],
      [-78, 67, 5, 21, 11],
      [11, 64, -17, 17, 10],
      [79, 46, -49, 0.5, 0.3],
    )
    // Organic transition from the side heart to a silvery spine.
    branch(
      shale,
      [-143, 52, -38, 0.3, 0.2],
      [-53, 63, -32, 17, 8],
      [26, 60, 11, 26, 10],
      [96, 56, 50, 24, 9],
      [191, 43, 59, 0.3, 0.3],
    )
    branch(
      ash,
      [-95, 52, -44, 0.4, 0.2],
      [-25, 69, -28, 18, 9],
      [33, 70, 18, 20, 11],
      [81, 53, 52, 25, 13],
      [130, 36, 72, 23, 11],
      [246, 24, 65, 0.4, 0.1],
    )
    branch(
      porcelain,
      [-137, 30, 58, 0.3, 0.2],
      [-75, 23, 71, 13, 7],
      [-4, 21, 83, 17, 9],
      [63, 23, 82, 23, 11],
      [110, 26, 78, 21, 10],
      [177, 50, 50, 10, 7],
      [219, 64, 29, 0.2, 0.1],
    )
    branch(ash, [-66, 68, 6, 0.2, 0.1], [-7, 71, 36, 11, 7], [31, 54, 62, 15, 7], [87, 35, 73, 0.2, 0.2])
    branch(
      fog,
      [-51, 41, -31, 0.2, 0.1],
      [42, 48, -47, 16, 11],
      [132, 65, -14, 22, 11],
      [220, 59, 33, 21, 10],
      [300, 30, 60, 0.2, 0.1],
    )
    branch(
      ash,
      [-13, 45, -51, 0.2, 0.1],
      [54, 61, -37, 14, 9],
      [111, 66, -5, 16, 10],
      [177, 63, 4, 14, 9],
      [230, 53, 41, 22, 11],
      [274, 39, 56, 19, 10],
      [333, 24, 48, 14, 9],
      [399, 14, 44, 0.2, 0.2],
    )
    branch(
      porcelain,
      [71, 15, 68, 0.4, 0.2],
      [138, 23, 73, 13, 9],
      [204, 40, 68, 20, 10],
      [255, 58, 51, 15, 9],
      [284, 58, 32, 11, 10],
      [317, 59, 26, 11, 7],
      [359, 54, 8, 15, 10],
      [430, 42, -11, 0.2, 0.1],
    )
    branch(
      shale,
      [84, 24, -48, 0.3, 0.2],
      [162, 49, -46, 19, 12],
      [239, 51, -35, 26, 15],
      [321, 54, -11, 26, 13],
      [417, 40, 27, 0.2, 0.1],
    )
    branch(
      ash,
      [162, 47, -38, 0.2, 0.1],
      [234, 55, -23, 18, 10],
      [321, 54, 7, 22, 12],
      [425, 43, 19, 13, 8],
      [464, 29, 35, 0.2, 0.1],
    )
    branch(
      fog,
      [218, 42, -20, 0.2, 0.1],
      [333, 46, -39, 17, 8],
      [412, 48, -93, 18, 9],
      [450, 41, -143, 0.3, 0.2],
    )
    // Finer ivory slivers over the deep side channels.
    branch(
      ash,
      [-391, 35, 31, 0.2, 0.2],
      [-340, 50, 41, 7, 5],
      [-267, 60, 24, 9, 4],
      [-216, 63, 22, 7, 5],
      [-152, 57, 43, 0.1, 0.2],
    )
    branch(
      ash,
      [-205, 53, 17, 0.2, 0.2],
      [-151, 62, 22, 11, 5],
      [-113, 66, 37, 13, 7],
      [-43, 54, 57, 0.1, 0.2],
    )
    branch(
      fog,
      [-210, 45, -24, 0.1, 0.1],
      [-150, 61, -21, 9, 5],
      [-87, 69, -18, 9, 7],
      [-32, 68, -1, 0.1, 0.1],
    )
    branch(
      fog,
      [5, 50, 67, 0.3, 0.2],
      [40, 37, 78, 13, 7],
      [79, 14, 85, 16, 8],
      [125, 8, 82, 8, 5],
      [178, 22, 70, 0.1, 0.1],
    )
    branch(
      ash,
      [125, 40, 63, 0.2, 0.2],
      [187, 36, 74, 14, 8],
      [241, 21, 77, 19, 10],
      [292, 11, 62, 12, 7],
      [341, 17, 55, 16, 10],
      [402, 8, 53, 19, 8],
      [448, 25, 28, 0.2, 0.2],
    )
    branch(fog, [252, 39, 51, 0.1, 0.2], [317, 41, 51, 16, 8], [392, 36, 53, 14, 9], [453, 28, 32, 0.2, 0.1])
    branch(ash, [217, 57, 14, 0.1, 0.1], [273, 61, 6, 10, 6], [305, 58, 17, 9, 5], [351, 47, 40, 0.1, 0.1])
    branch(
      taupe,
      [252, 45, -26, 0.2, 0.2],
      [327, 49, -61, 15, 8],
      [391, 48, -79, 13, 8],
      [425, 48, -126, 0.3, 0.3],
    )
  }
  // Two smaller shoots wrap over the broad shoulder. Both taper back
  // into the shell so they never extend across the reticle.
  boughs.push(
    ribbon(
      [
        [39, 59, 31, 0.2, 0.2],
        [92, 62, 54, 8, 5],
        [124, 62, 47, 12, 7],
        [157, 68, 39, 7, 4],
        [191, 66, 44, 0.25, 0.2],
      ],
      -1,
      porcelain,
      5.8,
    ),
    ribbon(
      [
        [174, 46, 21, 0.2, 0.2],
        [213, 61, 29, 8, 5],
        [231, 64, 17, 11, 6],
        [266, 63, 5, 9, 6],
        [301, 56, 13, 0.2, 0.2],
      ],
      -1,
      ash,
      4.7,
    ),
    ribbon(
      [
        [207, -28, 79, 0.2, 0.2],
        [253, -8, 80, 8, 6],
        [295, 15, 66, 9, 5],
        [344, 21, 55, 5, 4],
        [370, 27, 54, 0.2, 0.2],
      ],
      1,
      porcelain,
      8.2,
    ),
  )
  // One uninterrupted asymmetric seam breaks the mirror line along the crown.
  boughs.push(
    ribbon(
      [
        [-308, 14, 68, 0.2, 0.2],
        [-252, 12, 78, 14, 6],
        [-221, -3, 82, 12, 8],
        [-170, -19, 80, 9, 5],
        [-97, -34, 69, 0.1, 0.1],
      ],
      1,
      ash,
      2.2,
    ),
  )
  // Bake short-range occlusion between the overlapping ribs into the vertex
  // colours. The camera layer has no shadow map. Each cross-section is
  // represented by a small sphere, binned by depth for a bounded lookup.
  const bins = new Map()
  for (const g of boughs) {
    const a = g.attributes.position,
      ring = profile.length
    for (let j = 0; j < a.count; j += ring) {
      const x = (a.getX(j) + a.getX(j + 13)) * 0.5,
        y = (a.getY(j) + a.getY(j + 13)) * 0.5,
        z = (a.getZ(j) + a.getZ(j + 13)) * 0.5
      const radius = Math.hypot(a.getX(j) - x, a.getY(j) - y, a.getZ(j) - z) * 0.79
      if (radius < 2) continue
      const k = Math.floor(z / 64)
      for (let d = -1; d < 2; d++) {
        if (!bins.has(k + d)) bins.set(k + d, [])
        bins.get(k + d).push({ g, x, y, z, radius })
      }
    }
  }
  for (const g of boughs) {
    const { position: a, normal: n, color: c } = g.attributes
    for (let j = 0; j < a.count; j++) {
      const x = a.getX(j),
        y = a.getY(j),
        z = a.getZ(j)
      const bin = bins.get(Math.floor(z / 64))
      if (!bin) continue
      let cover = 0
      for (const neighbor of bin) {
        if (neighbor.g === g) continue
        const dx = neighbor.x - x,
          dy = neighbor.y - y,
          dz = neighbor.z - z
        const dist2 = dx * dx + dy * dy + dz * dz
        if (dist2 > 2704) continue
        const r = neighbor.radius
        const along = dx * n.getX(j) + dy * n.getY(j) + dz * n.getZ(j)
        if (along < -r) continue
        cover = Math.max(cover, ((along + r) * r) / (dist2 + r * r))
      }
      const light = 1 - Math.min(0.81, cover * 1.05)
      c.setXYZ(j, c.getX(j) * light, c.getY(j) * light, c.getZ(j) * (0.08 + 0.92 * light))
    }
  }
  const map = grainMap()
  const wood = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: 48,
    specular: 0x514741,
    map,
    bumpMap: map,
    bumpScale: 0.64,
    side: T.DoubleSide,
  })
  const shell = new T.Mesh(mergeGeometries(boughs), wood)
  shell.name = 'ash filigree'
  root.add(shell)
  return contactVolume(boughs)
}

const inlays = [
  [77, 4, -118, 26, 18],
  [68, 23, 157, 18, 12],
  [60, 25, -443, 20, 8],
]

// The little buds have a cut table, a narrow bevel and a dark undercut.
// Wind the two halves independently so their facet normals face outward.
function bud(side, height, width, length) {
  const outline = [
    [0, 1],
    [0.68, 0.48],
    [1, 0],
    [0.68, -0.48],
    [0, -1],
    [-0.68, -0.48],
    [-1, 0],
    [-0.68, 0.48],
  ]
  const ring = (x, scale) => outline.map(([y, z]) => [x * height, y * scale * width, z * scale * length])
  const base = ring(-0.75, 0.69),
    waist = ring(0, 1),
    bevel = ring(0.49, 0.82),
    table = ring(1, 0.35)
  const positions = []
  for (let j = 0; j < outline.length; j++) {
    const k = (j + 1) % outline.length
    for (const [outer, inner] of [
      [base, waist],
      [waist, bevel],
      [bevel, table],
    ]) {
      positions.push(...outer[j], ...inner[j], ...outer[k], ...outer[k], ...inner[j], ...inner[k])
    }
    positions.push(0, 0, 0, ...base[j], ...base[k], height, 0, 0, ...table[k], ...table[j])
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.computeVertexNormals()
  if (side < 0) geo.rotateY(PI)
  return geo
}

function jewelry(root, buildPart) {
  const gold = 0xbe8052,
    bright = 0xffd296,
    dark = 0x534049
  const trim = new T.MeshPhongMaterial({ vertexColors: true, shininess: 71, specular: 0xf5c696 })
  buildPart(root, trim, ({ piece }) => {
    for (const s of [-1, 1]) {
      const line = (w, color, points) => {
        const path = new T.CatmullRomCurve3(points.map(([z, x, y]) => new T.Vector3(x * s, y, z)))
        piece(new T.TubeGeometry(path, (points.length - 1) * 6, w, 6), color)
      }
      line(1.7, gold, [
        [-737, 36, 38],
        [-634, 52, 29],
        [-552, 63, -3],
        [-493, 55, -35],
      ])
      line(2.2, dark, [
        [-279, 23, 73],
        [-204, 27, 78],
        [-128, 35, 73],
        [-49, 39, 68],
        [25, 35, 74],
        [54, 14, 82],
      ])
      line(1.25, bright, [
        [-279, 24, 74],
        [-205, 27, 80],
        [-127, 36, 74],
        [-49, 40, 69],
        [24, 36, 75],
        [56, 14, 83],
      ])
      line(1.8, gold, [
        [-176, 69, -11],
        [-103, 77, -17],
        [-50, 79, -9],
        [-4, 72, 24],
        [26, 55, 57],
      ])
      line(1.8, dark, [
        [-167, 61, 26],
        [-116, 68, 37],
        [-64, 62, 54],
        [1, 43, 77],
        [38, 24, 85],
      ])
      line(1.3, gold, [
        [-166, 62, 27],
        [-116, 69, 38],
        [-65, 63, 55],
        [1, 44, 78],
        [38, 25, 86],
      ])
      line(1.6, dark, [
        [39, 65, 40],
        [81, 57, 59],
        [117, 49, 71],
        [165, 37, 80],
      ])
      line(1.7, gold, [
        [45, 43, -42],
        [124, 63, 15],
        [186, 62, 36],
        [259, 43, 56],
        [318, 21, 63],
      ])
      line(2.1, dark, [
        [100, 29, 79],
        [155, 42, 71],
        [219, 55, 59],
        [277, 63, 33],
        [352, 55, 4],
      ])
      line(1.05, gold, [
        [101, 29, 81],
        [156, 43, 72],
        [218, 56, 60],
        [278, 64, 33],
        [352, 56, 4],
      ])
      for (const [x, y, z, rx, ry] of inlays) {
        piece(bud(s, 7, ry + 5, rx + 7), dark, s * x, y, z, -0.24)
        piece(bud(s, 6, ry + 2, rx + 3), bright, s * (x + 3), y, z, -0.24)
      }
    }
  })
}
export function createGrove(root, buildPart, paint) {
  core(root, buildPart, paint)
  const contact = carvings(root)
  jewelry(root, buildPart)
  const ruby = garnet(contact)
  const garnets = buildPart(root, ruby, ({ piece }) => {
    piece(
      stone([
        [-871, 5, 9, -8],
        [-790, 32, 38, -26],
        [-682, 39, 56, -36],
        [-548, 53, 63, -43],
        [-451, 53, 57, -34],
        [-349, 41, 50, -29],
        [-284, 11, 21, -13],
      ]),
      0xffffff,
    )
    piece(
      stone([
        [-349, 17, 39, -17],
        [-271, 48, 66, -31],
        [-187, 62, 81, -42],
        [-124, 65, 85, -43],
        [-43, 66, 86, -38],
        [32, 64, 81, -36],
        [107, 49, 62, -24],
        [168, 33, 39, -4],
      ]),
      0xffffff,
    )
    piece(
      stone([
        [57, 19, 46, 12],
        [120, 51, 81, -33],
        [187, 54, 91, -29],
        [273, 47, 69, -23],
        [359, 34, 44, -15],
        [417, 8, 23, -8],
      ]),
      0xffffff,
    )
    for (const s of [-1, 1]) {
      for (const [x, y, z, rx, ry] of inlays) {
        piece(bud(s, 9, ry, rx), 0xffffff, s * (x + 5), y, z, -0.24)
      }
      piece(new T.OctahedronGeometry(1).scale(5, 9, 18), 0xffffff, s * 38, 68, -151, -0.26)
    }
  })
  garnets.name = 'garnet windows'
  // Tiny embers share one buffer, updated only when the prop is equipped.
  const embers = new T.BufferGeometry()
  const points = new T.BufferAttribute(new Float32Array(8 * 3), 3).setUsage(T.DynamicDrawUsage)
  embers.setAttribute('position', points)
  const motes = new T.Points(
    embers,
    new T.PointsMaterial({
      size: 0.0033,
      color: 0xffc09b,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  motes.frustumCulled = false
  root.add(motes)
  return (time, recoil, examine, charge) => {
    ruby.uniforms.time.value = time
    ruby.uniforms.flare.value = 0.02 + 0.8 * recoil + 0.13 * examine - 0.02 * (1 - charge)
    motes.material.opacity = 0.48 + 0.41 * examine
    for (let i = 0; i < points.count; i++) {
      const t = (time * 0.46 + i * 0.371) % 1,
        a = i * 7.1 + time * 1.51
      points.setXYZ(i, 56 * cos(a), 40 + 114 * t, -681 + i * 121 + 22 * sin(a))
    }
    points.needsUpdate = true
  }
}
