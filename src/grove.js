import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { sin, cos, PI, abs } = Math
const { clamp, lerp, smoothstep } = T.MathUtils

// Garnet. A carved ash shell interrupted by angular mineral windows.
// A curved cross section makes the cut edges read differently from the bark.
// Coordinates are local to the prop. Each knot gives [z, x, y, breadth, thickness].
// Each section has a broad cut face, a recessed flute, a steep lip and a
// dark undercut. Preserve the two opposing corners at indices 0 and 13.
const profile = [
  [-1, -0.41, 0.34],
  [-0.98, 0.12, 0.50],
  [-0.84, 0.70, 0.69],
  [-0.72, 0.78, 0.96],
  [-0.65, 0.51, 0.44],
  [-0.53, 0.91, 1.13],
  [-0.25, 0.97, 1.06],
  [0.08, 1.02, 1.03],
  [0.43, 0.99, 0.92],
  [0.56, 0.97, 0.86],
  [0.70, 0.51, 0.52],
  [0.74, 0.56, 0.72],
  [0.94, 0.06, 0.49],
  [1, -0.30, 0.32],
  [0.83, -0.65, 0.24],
  [0.32, -0.72, 0.35],
  [-0.31, -0.77, 0.33],
  [-0.79, -0.68, 0.26],
]
function ribbon(knots, sign, tint, seed, etched = false) {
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
    const width = read(3),
      w = width * (1 + 0.19 * smoothstep(width, 9, 21)),
      h = read(4) * 0.83
    // Twist the chisel plane through the split. A fixed plane reads as a
    // bundle of parallel strips when looking down the length of the shell.
    const turn = sin(seed + length * 0.012)
    const up = Math.atan2(p.y - 1, sign * p.x + 0.001) + 0.115 * turn
    n.set(cos(up) * sign, sin(up), 0)
    side.crossVectors(d, n).normalize()
    n.crossVectors(side, d).normalize()
    for (let j = 0; j < profile.length; j++) {
      const [a, b, light] = profile[j]
      const drift = sin(length * 0.018 + seed + a * 3)
      // The groove wanders across the face, narrowing at each end. The
      // raised lip catches a separate highlight from the rounded shoulder.
      const cut = (0.55 + 0.45 * sin(seed * 3 + length * 0.029)) * Math.min(w / 14, 1)
      const ridge = j === 4 ? -0.09 : j === 5 ? 0.05 : j === 9 ? 0.06 : 0
      const warp = (1 - a * a) * (turn * 0.12 + 0.065 * drift)
      v.copy(p)
        .addScaledVector(n, h * (b + 0.044 * drift + ridge * cut))
        .addScaledVector(side, w * (a + warp + 0.067 * turn))
      pos.push(v.x, v.y, v.z)
      const ao = clamp(0.87 + v.y * 0.0027 + 0.0011 * abs(v.x), 0.56, 1.15) * light
      const recess = j === 4 ? cut : 0
      const lip = j === 5 ? cut : 0
      // Etching follows the actual groove vertices so it cannot pass through
      // another branch or hover above the surface as the silhouette turns.
      const engraving = etched && j === 4 ? Math.min(1, w / 18) : 0
      colors.push(
        lerp(base.r * ao * (1 - 0.23 * recess + 0.045 * lip), 0.11 * ao, engraving),
        lerp(base.g * ao * (1 - 0.24 * recess + 0.045 * lip), 0.13 * ao, engraving),
        lerp(base.b * ao * (1 - 0.25 * recess + 0.045 * lip), 0.18 * ao, engraving),
      )
      uv.push(length / 314 + seed * 0.31, (a + 0.09 * drift) * Math.sqrt(w / 24) * 0.38 + 0.17 * seed)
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
  // Keep the broad plane crisp where it meets the bevel. Blend only across
  // a ring, leaving the longitudinal curvature of the grain untouched.
  const normals = geo.attributes.normal
  for (let i = 0; i < normals.count; i += profile.length) {
    n.fromBufferAttribute(normals, i + 7)
    for (let j = 5; j <= 9; j++) {
      const k = i + j
      v.fromBufferAttribute(normals, k).lerp(n, j === 5 || j === 9 ? 0.81 : 0.53).normalize()
      normals.setXYZ(k, v.x, v.y, v.z)
    }
  }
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
      const rings = 3 * bend + 0.5 * cos(u + 2 * bend)
      const rake = 0.5 + 0.5 * cos(rings)
      // Sparse cuts taper away along each branch. Low contrast pores keep
      // the pale planes clean in the foreshortened first-person view.
      const pores = (random() - 0.5) * 0.016 + sin(31 * bend + u) * sin(2 * u - v) * 0.01
      const vein = rake ** 22 * (0.096 + 0.09 * cos(2 * u + v))
      const eye = knot * (0.11 + 0.08 * cos(radius * 17))
      const amount = clamp(0.962 + 0.018 * sin(rings) + pores - vein - eye, 0.62, 1)
      const k = (x + y * n) * 4
      pixels[k] = (amount - vein * 0.18) * 255
      pixels[k + 1] = amount * 255
      pixels[k + 2] = (amount + vein * 0.22) * 255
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
      // Small inclusions suspended at two depths. Project along an
      // oblique plane and fade out subpixel grains as the view recedes.
      vec3 seedAt(vec2 cell){
        vec3 p=fract(cell.xyx*vec3(.1031,.11369,.13787));
        p+=dot(p,p.yzx+19.19);
        return fract((p.xxy+p.yzz)*p.zyx);
      }
      float dust(vec3 p, float scale){
        vec2 st=vec2(p.z-.38*p.x,p.y+.71*p.x)*scale;
        vec3 seed=seedAt(floor(st));
        vec2 dv=fract(st)-(.20+.60*seed.xy);
        float aa=clamp(length(fwidth(st))*.39,.012,.17);
        float size=.02+.067*seed.z*seed.z;
        float disk=1.-smoothstep(size-aa,size+aa,length(dv));
        return disk*smoothstep(.29,.97,seed.z)*(1.-smoothstep(.08,.17,aa));
      }
      void main(){
        vec3 n=normalize(face), viewDir=normalize(eye);
        vec3 r=reflect(-viewDir,n);
        float fresnel=pow(1.-clamp(dot(n,viewDir),0.,1.),4.);
        vec3 uvw=(coord+vec3(96.,64.,960.))/vec3(192.,192.,1440.);
        float cover=texture(contact,uvw).r*smoothstep(-.03,.01,uvw.y);
        // The upper layer catches a soft streak while the deeper stratum
        // drifts behind it. Keep the cut faces visible through the scatter.
        vec3 p=coord+ray*8., q=coord+ray*28.;
        float vein=.059*q.y-.031*q.z+.045*q.x+.44*sin(.068*p.z+.044*p.y);
        float cloud=.5+.26*sin(vein)+.18*cos(.11*p.y+.017*q.z+.21*time)+.06*sin(.18*q.z-.19*q.y);
        float facet=clamp(.53+.32*r.y-.19*r.x+.21*r.z,0.,1.);
        float fire=clamp(.10+.48*facet+.41*cloud+.066*ray.z,0.,1.);
        vec3 body=mix(vec3(.13,.001,.022),vec3(.68,.006,.041),smoothstep(.11,.69,fire));
        body=mix(body,vec3(.94,.021,.084),smoothstep(.63,.94,fire));
        float scatter=dust(p,.081)+.42*dust(q,.125);
        body+=vec3(.94,.38,.44)*(scatter+.076*pow(max(0.,sin(vein)),8.)*facet);
        body+=vec3(.86,.049,.096)*flare;
        body*=1.-.87*cover;
        vec3 dist=edge/max(fwidth(edge),vec3(.00001));
        float polish=1.-smoothstep(.02,.79,min(dist.x,min(dist.y,dist.z)));
        float lobe=pow(max(0.,dot(r,normalize(vec3(-.32,.87,.17)))),24.);
        float strip=crest(dot(r,vec3(.15,.81,-.31))-.45,.092);
        vec3 light=vec3(1.,.59,.73);
        body+=light*(.34*lobe+.06*strip+.11*fresnel+.035*facet*polish)*(1.-.8*cover);
        gl_FragColor=vec4(body,1.);
        #include <colorspace_fragment>
      }`,
  })
}

// The dark interior is deliberately recessed so the silhouette still reads in
// the spaces between the outer forks. Tiny inlays pick up the cool rim light.
function core(root, buildPart, paint) {
  const ink = 0x1e2133,
    indigo = 0x323e53,
    burgundy = 0x8a1630,
    silver = 0x9aa2b5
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
      burgundy,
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
        0xefa4b2,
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
        0x414764,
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
        0x778499,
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
        indigo,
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
      for (let i = 0; i < 3; i++) box(0x99a1af, s * 47, -158 - 22 * i, -152 + 4 * i, 5, 3, 59, 1, -0.36)
    }
    disc(ink, 0, 0, -892, 23, 155, 10)
    disc(silver, 0, 0, -930, 25, 5, 10)
    disc(0x31364e, 0, 0, -943, 26, 16, 8)
    disc(ink, 0, 0, -961, 22, 16, 12)
    piece(new T.TorusGeometry(20, 3, 5, 12), silver, 0, 0, -970)
  })
  body.name = 'heartwood'
}

function carvings(root) {
  const boughs = []
  const ash = 0xd6d9df,
    porcelain = 0xe5e5e8,
    shale = 0x414c67,
    fog = 0x9da7b4,
    slate = 0x78869a
  let seed = 0
  for (const s of [-1, 1]) {
    const branch = (color, ...knots) => boughs.push(ribbon(knots, s, color, ++seed))
    const etched = (color, ...knots) => boughs.push(ribbon(knots, s, color, ++seed, true))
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
    etched(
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
      slate,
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
      slate,
      [-183, 47, -104, 0.3, 0.1],
      [-150, 46, -144, 11, 5],
      [-143, 48, -216, 9, 6],
      [-165, 44, -272, 0.3, 0.3],
    )
    // The paired shoots share one root and split above the first window.
    // Their empty centre keeps the raised stone visible from behind.
    branch(
      ash,
      [-415, 45, 24, 0.3, 0.2],
      [-358, 46, 44, 17, 8],
      [-294, 40, 65, 29, 11],
      [-228, 43, 64, 25, 12],
      [-144, 65, 47, 18, 10],
      [-65, 71, 27, 12, 7],
      [-6, 63, 35, 0.3, 0.2],
    )
    branch(
      porcelain,
      [-330, 35, 52, 0.5, 0.3],
      [-272, 30, 70, 14, 8],
      [-216, 32, 88, 19, 10],
      [-178, 37, 103, 14, 7],
      [-140, 36, 111, 0.2, 0.2],
    )
    branch(
      slate,
      [-325, 29, 56, 0.3, 0.2],
      [-238, 52, 30, 14, 8],
      [-169, 63, 19, 21, 9],
      [-111, 64, -4, 25, 9],
      [-18, 61, -33, 21, 7],
      [71, 52, -44, 0.3, 0.2],
    )
    etched(
      porcelain,
      [-347, 40, -47, 0.3, 0.2],
      [-270, 59, -39, 13, 8],
      [-186, 70, -11, 24, 11],
      [-109, 70, 4, 25, 12],
      [-48, 69, 23, 19, 9],
      [-4, 58, 45, 11, 5],
      [29, 47, 49, 0.2, 0.1],
    )
    // The outer arch dives under the near stone. The pale split is
    // thinner than its base and tapers towards the lower face.
    branch(
      shale,
      [-168, 55, -35, 0.3, 0.2],
      [-64, 62, -31, 19, 9],
      [24, 64, 2, 26, 10],
      [84, 55, 48, 29, 10],
      [179, 48, 53, 0.3, 0.2],
    )
    etched(
      ash,
      [-133, 61, -37, 0.3, 0.2],
      [-50, 68, -32, 20, 9],
      [10, 71, -7, 27, 12],
      [76, 59, 44, 29, 14],
      [133, 47, 65, 25, 11],
      [198, 51, 60, 12, 7],
      [248, 52, 39, 0.2, 0.2],
    )
    branch(
      porcelain,
      [-52, 61, -28, 0.2, 0.2],
      [37, 69, -28, 11, 5],
      [114, 66, -4, 18, 8],
      [170, 68, 5, 24, 10],
      [223, 62, 15, 20, 9],
      [282, 54, 34, 0.2, 0.2],
    )
    branch(
      fog,
      [-35, 45, -47, 0.2, 0.2],
      [53, 52, -48, 22, 12],
      [132, 61, -32, 25, 11],
      [182, 66, -11, 23, 8],
      [255, 58, -14, 0.3, 0.2],
    )
    branch(
      fog,
      [-765, 27, -11, 0.2, 0.2],
      [-704, 41, -19, 10, 7],
      [-609, 48, -26, 13, 8],
      [-545, 53, -18, 19, 8],
      [-488, 50, 15, 0.2, 0.2],
    )
    branch(
      ash,
      [-631, 36, 15, 0.2, 0.1],
      [-572, 49, 36, 11, 7],
      [-517, 39, 53, 15, 9],
      [-448, 30, 57, 14, 7],
      [-399, 15, 66, 0.2, 0.2],
    )
    // Keep a single clean shoulder on each side. The ridges fan apart
    // around the long back window before rejoining close to its tip.
    branch(
      porcelain,
      [85, 23, 62, 0.4, 0.2],
      [154, 47, 71, 19, 9],
      [206, 53, 65, 28, 12],
      [269, 53, 52, 29, 11],
      [314, 55, 26, 16, 8],
      [386, 46, 19, 11, 6],
      [432, 36, 3, 0.3, 0.2],
    )
    branch(
      slate,
      [76, 46, -48, 0.3, 0.2],
      [148, 53, -45, 20, 10],
      [244, 51, -36, 28, 15],
      [304, 52, -19, 25, 11],
      [389, 46, 29, 0.2, 0.1],
    )
    etched(
      ash,
      [165, 43, -41, 0.2, 0.1],
      [234, 56, -20, 17, 9],
      [281, 61, 4, 26, 10],
      [353, 55, 37, 27, 12],
      [415, 42, 39, 12, 7],
      [464, 27, 32, 0.2, 0.1],
    )
    branch(
      fog,
      [206, 42, -25, 0.3, 0.2],
      [287, 58, -34, 17, 10],
      [355, 51, -58, 26, 11],
      [405, 49, -102, 20, 9],
      [449, 44, -143, 0.3, 0.2],
    )
    branch(
      ash,
      [246, 59, 8, 0.2, 0.2],
      [296, 51, 44, 10, 7],
      [353, 31, 58, 18, 9],
      [401, 25, 57, 24, 11],
      [458, 15, 28, 0.2, 0.1],
    )
  }
  boughs.push(
    ribbon(
      [
        [56, 46, 39, 0.2, 0.1],
        [117, 55, 61, 10, 7],
        [165, 50, 75, 15, 9],
        [218, 51, 73, 19, 9],
        [256, 38, 81, 20, 8],
        [316, 4, 80, 0.2, 0.2],
      ],
      -1,
      porcelain,
      4.5,
      true,
    ),
    ribbon(
      [
        [145, 49, 8, 0.2, 0.1],
        [186, 60, 30, 14, 9],
        [228, 52, 54, 20, 8],
        [259, 34, 76, 21, 8],
        [299, 13, 76, 18, 6],
        [335, 2, 74, 0.2, 0.2],
      ],
      1,
      ash,
      7.1,
    ),
    ribbon(
      [
        [-298, 37, 53, 0.2, 0.1],
        [-263, 35, 73, 10, 5],
        [-229, 20, 85, 15, 8],
        [-182, -10, 87, 10, 6],
        [-124, -39, 66, 0.2, 0.1],
      ],
      -1,
      ash,
      5.6,
    ),
  )
  // Asymmetric split at the heart. The thinner leaf emerges from the
  // fork below the crown without closing the opening over the stone.
  boughs.push(
    ribbon(
      [
        [-178, 49, 50, 0.3, 0.2],
        [-116, 39, 72, 10, 6],
        [-44, 27, 86, 16, 8],
        [24, 32, 83, 25, 11],
        [77, 40, 74, 23, 9],
        [149, 27, 82, 0.2, 0.1],
      ],
      1,
      ash,
      4.3,
    ),
    ribbon(
      [
        [-65, 53, 25, 0.3, 0.2],
        [-19, 59, 52, 10, 6],
        [31, 47, 70, 22, 10],
        [68, 22, 85, 23, 10],
        [104, -7, 90, 19, 10],
        [144, -32, 81, 14, 8],
        [205, -46, 65, 0.2, 0.1],
      ],
      -1,
      porcelain,
      6.2,
      true,
    ),
    ribbon(
      [
        [191, 53, 52, 0.2, 0.2],
        [234, 53, 60, 9, 6],
        [282, 40, 71, 18, 9],
        [326, 13, 73, 26, 11],
        [365, -16, 62, 17, 9],
        [443, -42, 28, 0.2, 0.2],
      ],
      -1,
      ash,
      7.1,
    ),
  )
  // The broad raised crown has a pair of smooth shoulders. Join the
  // stems before they reach its tip to preserve one continuous opening.
  for (const side of [-1, 1]) {
    boughs.push(
      ribbon(
        [
          [58, 5, 86, 0.2, 0.2],
          [108, 20, 88, 15, 7],
          [161, 36, 91, 16, 9],
          [205, 42, 88, 16, 10],
          [259, 35, 83, 22, 9],
          [292, 15, 79, 16, 8],
          [356, 2, 70, 0.2, 0.2],
        ],
        side,
        ash,
        ++seed,
      ),
    )
  }
  // A split wraps the reverse side only, leaving the movable ornament free.
  const stem = (tint, ...knots) => boughs.push(ribbon(knots, 1, tint, ++seed))
  stem(
    fog,
    [-271, 34, -47, 0.3, 0.2],
    [-226, 47, -60, 19, 9],
    [-211, 56, -90, 14, 8],
    [-213, 62, -116, 9, 6],
    [-224, 58, -155, 0.3, 0.2],
  )
  stem(
    slate,
    [-197, 48, -134, 0.3, 0.2],
    [-162, 64, -167, 9, 5],
    [-131, 65, -190, 10, 6],
    [-102, 49, -201, 14, 6],
    [-97, 40, -237, 0.3, 0.2],
  )
  stem(
    fog,
    [-181, 43, -233, 0.3, 0.2],
    [-161, 58, -213, 11, 6],
    [-133, 70, -193, 13, 6],
    [-106, 53, -169, 13, 7],
    [-91, 47, -146, 0.3, 0.2],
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

      let cover = 0
      for (const neighbor of bin ?? []) {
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
      // Wash the underside in cool reflected light. Bake in local space
      // so a swipe or mirrored view cannot turn the dark rim brown.
      const light = 1 - Math.min(0.79, cover * 1.12)
      const top = smoothstep(n.getY(j) + y * 0.003, -0.43, 0.48)
      const plane = 0.14 + top * 0.86
      const sky = (1 - top) * light
      c.setXYZ(
        j,
        c.getX(j) * light * plane + sky * 0.014,
        c.getY(j) * light * plane + sky * 0.022,
        c.getZ(j) * light * plane + sky * 0.084,
      )
    }
  }
  const map = grainMap()
  const wood = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: 20,
    specular: 0x2a3042,
    map,
    bumpMap: map,
    bumpScale: 0.18,
    side: T.DoubleSide,
  })
  const shell = new T.Mesh(mergeGeometries(boughs), wood)
  shell.name = 'ash filigree'
  root.add(shell)
  return contactVolume(boughs)
}

const inlays = [
  [78, 4, -118, 17, 10],
  [73, 7, 166, 10, 7],
  [60, 25, -443, 16, 6],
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
  const bright = 0xdadce1,
    dark = 0x252942
  const trim = new T.MeshPhongMaterial({ vertexColors: true, shininess: 71, specular: 0xb1b9cb })
  buildPart(root, trim, ({ piece }) => {
    for (const s of [-1, 1]) {
      // The reverse side has a fixed inset petal. It stays within its
      // setting while the separate animated ornament turns in the glove.
      if (s > 0) piece(bud(1, 9, 112, 62), dark, 48, -161, -161, -0.35)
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
        [-790, 39, 42, -29],
        [-682, 47, 55, -36],
        [-548, 57, 60, -43],
        [-451, 53, 57, -34],
        [-342, 51, 55, -33],
        [-284, 11, 21, -13],
      ]),
      0xffffff,
    )
    piece(
      stone([
        [-388, 28, 39, -23],
        [-301, 53, 63, -36],
        [-187, 65, 85, -42],
        [-124, 67, 85, -43],
        [-43, 69, 86, -38],
        [32, 65, 83, -36],
        [107, 49, 62, -24],
        [168, 33, 39, -4],
      ]),
      0xffffff,
    )
    piece(
      stone([
        [57, 19, 46, 12],
        [105, 55, 77, -37],
        [151, 63, 102, -34],
        [199, 61, 109, -39],
        [245, 59, 100, -26],
        [283, 51, 80, -21],
        [313, 48, 70, -16],
        [356, 42, 54, -19],
        [418, 16, 35, -9],
      ]),
      0xffffff,
    )
    // A rounded, recessed window on the reverse. The bevel follows the
    // irregular perimeter so its edges blend into the dark lower branches.
    piece(bud(1, 18, 107, 56), 0xffffff, 53, -161, -161, -0.35)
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
      color: 0xffbfca,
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
    ruby.uniforms.flare.value = 0.065 + 0.62 * recoil + 0.04 * examine - 0.02 * (1 - charge)
    motes.material.opacity = 0.48 + 0.41 * examine
    for (let i = 0; i < points.count; i++) {
      const t = (time * 0.46 + i * 0.371) % 1,
        a = i * 7.1 + time * 1.51
      points.setXYZ(i, 56 * cos(a), 40 + 114 * t, -681 + i * 121 + 22 * sin(a))
    }
    points.needsUpdate = true
  }
}
