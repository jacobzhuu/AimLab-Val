import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { sin, cos, PI, abs } = Math
const { clamp, lerp, smoothstep } = T.MathUtils

// Garnet. A carved ash shell interrupted by angular mineral windows.
// A curved cross section makes the cut edges read differently from the bark.
// The optional final angle on each knot twists the chisel about the stem.
// Each section has a broad cut face, a recessed flute, a steep lip and a
// dark undercut. Preserve the two opposing corners at indices 0 and 13.
const profile = [
  [-1, -0.41, 0.34],
  [-0.98, 0.12, 0.5],
  [-0.84, 0.7, 0.69],
  [-0.72, 0.78, 0.96],
  [-0.65, 0.51, 0.44],
  [-0.53, 0.91, 1.13],
  [-0.25, 0.97, 1.06],
  [0.08, 1.02, 1.03],
  [0.43, 0.99, 0.92],
  [0.56, 0.97, 0.86],
  [0.7, 0.51, 0.52],
  [0.74, 0.56, 0.72],
  [0.94, 0.06, 0.49],
  [1, -0.3, 0.32],
  [0.83, -0.65, 0.24],
  [0.32, -0.72, 0.35],
  [-0.31, -0.77, 0.33],
  [-0.79, -0.68, 0.26],
]
function ribbon(knots, sign, tint, seed, etched = false) {
  const path = new T.CatmullRomCurve3(knots.map(([z, x, y]) => new T.Vector3(x * sign, y, z)))
  const steps = 3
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
      w = width * (1 + 0.06 * smoothstep(width, 9, 21)),
      h = read(4)
    // Twist the chisel plane through the split. A fixed plane reads as a
    // bundle of parallel strips when looking down the length of the shell.
    const turn = sin(seed + length * 0.012)
    const up = lerp(knots[k][5] ?? 0, knots[k + 1][5] ?? 0, f) + 0.07 * turn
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
      const ao = clamp(0.94 + v.y * 0.0011 + 0.001 * abs(v.x), 0.81, 1.15) * light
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
      v.fromBufferAttribute(normals, k)
        .lerp(n, j === 5 || j === 9 ? 0.81 : 0.53)
        .normalize()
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
function stone(rows, steps = 11, waviness = 1) {
  const rings = rows.map(([z, w, top, bottom], i) => {
    const row = []
    for (let j = 0; j < steps; j++) {
      const a = ((j + (i % 2) * 0.24 - 0.12) * 2 * PI) / steps
      row.push([
        w * sin(a),
        lerp(bottom, top, (1 + cos(a)) / 2),
        z + waviness * Math.min(w * 0.48, 20) * sin(a * 3 + i),
      ])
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
        vec3 body=mix(vec3(.135,.001,.013),vec3(.81,.006,.035),smoothstep(.11,.69,fire));
        body=mix(body,vec3(.98,.028,.075),smoothstep(.63,.94,fire));
        float scatter=dust(p,.081)+.42*dust(q,.125);
        body+=vec3(.94,.38,.44)*(scatter+.076*pow(max(0.,sin(vein)),8.)*facet);
        body+=vec3(.86,.049,.096)*flare;
        body*=1.-.87*cover;
        vec3 dist=edge/max(fwidth(edge),vec3(.00001));
        float polish=1.-smoothstep(.02,.79,min(dist.x,min(dist.y,dist.z)));
        float lobe=pow(max(0.,dot(r,normalize(vec3(-.32,.87,.17)))),17.);
        float strip=crest(dot(r,vec3(.15,.81,-.31))-.45,.092);
        vec3 light=vec3(1.,.59,.73);
        body+=light*(.34*lobe+.06*strip+.11*fresnel+.035*facet*polish)*(1.-.8*cover);
        gl_FragColor=vec4(body,1.);
        #include <colorspace_fragment>
      }`,
  })
}

// Low, softly cut planes form the unbroken silvery surface behind the filigree.
// The diameters drop to zero at the base of the rear fork. Only its branches
// extend beyond this point, with no solid extrusion behind them.
function core(root, buildPart, paint) {
  const body = buildPart(root, paint, ({ piece }) => {
    const shape = (color, rows) => piece(stone(rows, 18, 0.15), color)
    // prettier-ignore
    shape(0x59647c, [
      [-698,6,23,0],[-610,38,29,-26],[-460,49,42,-37],[-302,51,37,-48],
      [-201,62,40,-58],[-125,58,44,-64],[-30,49,40,-49],[74,51,39,-32],
      [141,48,42,-41],[234,42,52,-31],[309,34,53,-30],[367,26,49,-24],[410,6,32,5],
    ])
    // prettier-ignore
    shape(0xbec6d2,[
      [-559,8,34,14],[-445,40,61,14],[-307,52,71,24],[-198,52,77,36],
      [-104,53,80,35],[16,54,81,27],[103,55,80,18],[153,54,84,21],
      [202,59,80,15],[257,57,68,14],[319,55,67,11],[369,43,61,3],[419,9,48,19],
    ])
    // prettier-ignore
    shape(0x333c57,[
      [10,8,-17,-41],[52,27,-17,-74],[69,31,-21,-126],[81,30,-38,-154],
      [99,29,-59,-132],[121,14,-104,-121],[129,6,-109,-114],
    ])
  })
  body.name = 'heartwood'
}

// Open roots and fluted branches are traced in the side view. Each point is
// [depth, lateral offset, elevation, half width, relief, optional roll].
// The camera sees the same curves from above, so the top windows have real
// depth. No background, hand or lighting from the reference is projected here.
function carvings(root) {
  const boughs = [],
    roots = []
  const ash = 0xd6d6dd,
    white = 0xe3e2e7,
    pearl = 0xc2c8d4,
    fog = 0xa8b3c6
  const slate = 0x738198,
    shale = 0x46546b
  let seed = 0
  function draw(sign, dest) {
    return (color, knots, carve = false) => dest.push(ribbon(knots, sign, color, ++seed, carve))
  }
  // prettier-ignore
  for (const s of [-1, 1]) {
    const branch = draw(s, boughs)
    // A red tip with long upward-curving ivory thorns, followed by an
    // open arch. The paired fine points terminate at the same height.
    branch(pearl, [
      [-970, 9,-17,1,1],[-929,18,-15,6,4],[-897,24,-7,6,5],
      [-865,24,10,4,4],[-846,18,23,0.2,0.2],
    ])
    branch(ash, [
      [-931,8,-1,.3,.4],[-869,26,-5,6,5],[-775,24,6,6,5],
      [-699,27,29,12,9],[-633,36,37,10,7],[-562,52,18,10,8],[-489,44,11,.2,.3],
    ])
    branch(fog, [
      [-744,20,6,.2,.3],[-694,30,-1,7,6],[-621,44,-22,10,7],
      [-533,44,-37,10,9],[-461,51,-25,7,6],[-396,40,-33,.2,.3],
    ])
    branch(ash, [
      [-716,5,-63,.2,.2],[-704,20,-29,8,7],[-684,32,-12,10,9],
      [-640,49,1,10,8],[-602,47,22,.3,.2],
    ])
    branch(pearl, [
      [-661,9,-41,.2,.2],[-623,24,-19,8,7],[-575,51,18,10,8],
      [-529,42,51,10,8],[-468,29,65,12,9],[-364,30,59,.2,.2],
    ])
    branch(ash, [
      [-710,18,84,.2,.2],[-688,20,76,7,5],[-655,24,63,11,9],[-603,35,61,9,6],
      [-532,53,28,13,10],[-456,50,14,16,10],[-363,52,20,15,8],[-298,42,9,.3,.2],
    ])
    branch(white, [
      [-677,14,53,.4,.4],[-650,18,68,8,6],[-634,14,89,6,5],[-622,10,104,.2,.2],
    ])
    branch(fog, [
      [-709,10,12,.2,.2],[-682,18,33,9,8],[-657,16,65,10,6],
      [-593,22,71,8,7],[-511,32,62,7,5],[-438,36,36,.2,.3],
    ])
    // Recessed blue-grey underside behind the continuous projecting rim.
    branch(slate, [
      [-593,37,-20,.2,.2],[-474,46,-26,14,8],[-340,50,-34,17,11],
      [-235,53,-49,20,14],[-121,55,-41,20,11],[1,59,-27,17,12],
      [104,47,-10,.2,.2],
    ])
    branch(fog, [
      [-552,41,-27,.2,.2],[-441,56,-16,13,11],[-351,56,-10,20,10],
      [-272,53,-24,20,12],[-182,60,-23,16,12],[-76,56,-7,.2,.2],
    ],true)
    branch(shale, [
      [-380,38,-47,.2,.2],[-335,41,-40,9,7],[-257,46,-38,15,11],
      [-220,49,-55,11,10],[-216,43,-91,8,7],[-228,37,-123,.3,.2],
    ])
    // The two long arches cross just ahead of the red side slit. One
    // reaches the raised bud, the second rolls over and wraps the shoulder.
    branch(white, [
      [-553,30,21,.2,.2],[-507,41,51,12,10],[-448,45,62,15,11,0.35],
      [-342,43,62,17,12,0.5],[-262,51,57,20,14,0.54],[-215,63,35,15,11],
      [-193,64,18,.2,.2],
    ],true)
    branch(ash, [
      [-567,39,-26,.3,.2],[-517,54,-33,8,6],[-486,59,-22,10,8],[-436,69,10,20,11],
      [-300,68,10,21,13],[-223,73,-11,18,12],[-153,73,-25,21,14],
      [-57,71,-12,22,15],[40,65,2,23,15],[124,66,40,25,14],
      [165,66,46,18,12],[203,46,24,.6,.4],
    ],true)
    branch(shale,[
      [-303,38,-29,.3,.2],[-248,54,-41,13,12],[-112,56,-54,14,13],
      [-24,60,-43,17,11],[91,54,-46,13,8],[191,31,-49,.2,.2],
    ])
    branch(white, [
      [-304,27,57,.2,.3],[-235,32,75,14,9,0.61],[-164,48,72,19,13,0.52],
      [-117,51,72,12,12,0.52],[-33,55,71,12,11,0.51],[51,47,67,14,11,0.53],
      [117,51,62,13,10,0.5],[161,43,47,.2,.2],
    ])
    branch(ash,[
      [-277,31,52,.2,.2],[-219,43,64,14,8],[-169,51,56,16,12],
      [-111,56,55,12,8],[-9,58,64,9,10],[78,60,59,10,10],[144,58,38,.2,.2],
    ])
    // White sepals encircle the rounded pair of scarlet petals.
    branch(pearl,[
      [-215,3,65,.2,.2,1.57],[-148,18,84,12,9,0.89],[-111,34,89,10,10,0.48],
      [-41,37,96,10,8,0.25],[-5,25,96,9,8,0.56],[49,4,80,.2,.2,1.57],
    ])
    branch(white,[
      [-139,32,80,.2,.2],[-85,32,96,10,9,0.34],[-63,27,102,7,6,0.52],
      [-50,24,120,5,4,1.1],[-47,2,128,.2,.2,1.57],
    ])
    // A single continuous main shoulder with a dark return lip. Leave
    // open air below this shoulder so the curls are visible in profile.
    branch(shale,[
      [-314,47,-13,.3,.2],[-207,53,-33,25,13],[-124,65,-55,33,14],
      [-26,65,-78,32,16],[58,65,-46,30,12],[124,56,-21,25,9],[165,44,4,.4,.3],
    ])
    branch(slate, [
      [-261,27,-35,.2,.2],[-189,43,-52,13,12],[-125,53,-83,25,13],
      [-31,56,-124,26,13],[42,51,-112,17,14],[86,43,-70,.4,.3],
    ])
    branch(ash,[
      [-82,44,-127,.2,.2],[-38,52,-112,13,8],[6,61,-81,19,12],
      [49,63,-60,18,11],[109,57,-29,20,10],[150,40,-17,.2,.3],
    ])
    branch(shale,[
      [-4,44,-211,.2,.2],[23,68,-184,22,14],[61,70,-142,26,16],
      [106,68,-96,29,16],[153,65,-59,27,15],[198,60,-27,25,14],
      [276,51,-7,25,11],[326,48,-18,15,10],[362,32,-44,.2,.3],
    ])
    branch(pearl,[
      [-19,45,-198,.2,.2],[31,63,-146,16,12],[81,68,-92,25,15],
      [147,64,-37,29,16],[209,63,0,26,15],[286,54,14,22,14],
      [334,42,-7,11,8],[358,24,-33,.2,.2],
    ],true)
    branch(ash,[
      [-19,45,-187,.3,.2],[14,65,-131,13,9],[73,68,-84,18,14],
      [122,69,-52,21,16],[178,64,-15,18,12],[238,54,7,.2,.3],
    ])
    branch(ash, [
      [1,48,-91,.3,.2],[61,59,-54,18,14],[115,62,-24,19,15],
      [156,67,1,24,15],[205,65,26,26,14],[249,59,29,27,14],
      [295,43,22,23,13],[321,24,15,.2,.2],
    ])
    branch(white, [
      [48,38,22,.3,.2,0.64],[97,49,58,17,14,0.52],[152,54,64,22,18,0.48],
      [210,54,50,26,16,0.45],[267,49,38,31,18,0.6],[343,42,40,30,16,0.82],
      [420,33,34,19,17,0.86],[457,18,4,.2,.2],
    ])
    branch(ash,[
      [87,4,74,.2,.2,1.57],[134,15,86,15,10,1.39],[167,34,90,15,10,1.06],
      [204,40,83,14,9,0.91],[251,33,72,19,9,1.03],[286,17,62,17,9,1.13],
      [312,9,59,21,11,1.37],[362,8,58,24,11,1.57],[429,2,47,.2,.2,1.57],
    ])
    branch(fog, [
      [68,51,-26,.2,.2],[161,45,-13,24,10],[215,43,-14,26,12],
      [304,34,-9,25,10],[369,36,-15,13,9],[401,17,-3,.2,.2],
    ])
    branch(ash,[
      [285,39,10,.2,.3],[346,45,17,10,8],[376,44,30,12,9],
      [408,30,50,11,8],[427,21,68,.2,.3],
    ])
    // Spiral around the lower crimson plume. This sits behind the glove
    // at rest and gives the far side of the ornament a sweeping contour.
    branch(ash,[
      [-253,33,-132,.2,.3],[-221,46,-121,8,6],[-202,50,-103,10,6],
      [-216,53,-70,9,6],[-236,42,-53,.2,.3],
    ])
    branch(ash,[
      [-225,38,-66,.2,.2],[-192,48,-74,7,6],[-182,52,-96,8,7],
      [-187,52,-136,7,7],[-194,48,-151,.2,.3],
    ])
    branch(pearl,[
      [-250,24,-160,.4,.3],[-226,43,-157,9,8],[-170,47,-151,9,8],
      [-118,48,-143,7,6],[-103,24,-134,.3,.3],
    ])
    branch(ash,[
      [-319,27,-236,.2,.2],[-291,39,-230,6,6],[-243,45,-217,8,6],
      [-198,47,-188,9,7],[-154,44,-165,8,6],[-117,31,-163,.3,.3],
    ])
    branch(pearl,[
      [-314,20,-238,.2,.2],[-287,31,-234,7,6],[-278,34,-265,5,4],
      [-268,24,-278,4,4],[-246,9,-281,.3,.2],
    ])
    branch(ash,[
      [-169,42,-162,.3,.3],[-172,51,-198,6,5],[-182,51,-214,6,4],[-210,39,-222,.2,.2],
    ])
  }
  // Cream bands passing across the raised twin stones.
  const top = draw(1, boughs)
  // prettier-ignore
  top(white,[
    [-137,40,78,.2,.2],[-106,34,100,7,6,.5],[-88,9,109,8,5,1.4],
    [-72,-14,126,7,5,1.87],[-79,-30,116,7,6,2.53],[-93,-36,85,.2,.3,2.87],
  ])
  // prettier-ignore
  top(ash,[
    [-177,-15,76,.2,.2],[-152,-3,86,13,6,1.56],[-117,8,91,8,7,1.56],
    [-98,38,86,.3,.3],
  ])
  // The trim behind the palm carries through the opening below.
  const inside = draw(1, roots)
  // prettier-ignore
  inside(ash,[
    [-120,0,-89,.2,.2],[-73,0,-53,9,17],[-36,0,-40,12,17],
    [9,0,-42,10,17],[37,0,-54,10,19],[37,0,-101,8,18],
    [3,0,-118,7,17],[-37,0,-111,7,17],[-67,0,-91,7,16],
    [-64,0,-58,10,15],[-34,0,-42,.4,.4],
  ])
  // prettier-ignore
  inside(fog,[
    [-39,0,-44,.3,.3],[-15,0,-58,9,9],[-10,0,-72,7,8],
    [-14,0,-89,5,6],[-25,0,-96,.4,.4],
  ])
  // prettier-ignore
  inside(pearl,[
    [34,7,-58,.2,.2],[36,0,-109,9,13],[67,0,-121,8,13],[99,0,-128,7,12],
    [131,0,-184,9,13],[144,0,-214,9,13],[171,0,-208,8,12],[154,0,-168,10,11],
    [114,0,-153,10,12],[78,0,-110,7,13],[39,0,-89,.2,.3],
  ])
  // prettier-ignore
  inside(fog,[
    [71,0,-124,.2,.2],[96,0,-145,7,11],[113,0,-166,9,10],[103,0,-195,7,12],
    [114,0,-221,7,13],[132,0,-232,6,10],[106,0,-236,.3,.3],
  ])
  // prettier-ignore
  for (const side of [-1, 1]) {
    const branch = draw(side, roots)
    branch(fog, [
      [-62,16,-61,.2,.3],[-8,22,-40,10,8],[38,26,-45,8,7],[63,27,-62,9,7],
      [84,29,-103,8,9],[110,30,-122,10,8],[88,27,-152,9,8],
      [80,18,-181,7,6],[92,0,-207,.2,.2],
    ])
    branch(ash, [
      [20,28,-26,.4,.3],[82,31,-34,14,10],[106,23,-67,11,8],
      [127,17,-110,12,10],[120,19,-141,9,8],[90,29,-169,9,6],
      [87,22,-196,.3,.3],
    ])
    branch(pearl, [
      [46,20,-87,.2,.2],[77,26,-77,7,7],[103,12,-78,.2,.3],
    ])
    branch(fog, [
      [34,15,-104,.2,.2],[101,35,-123,7,6],[145,26,-137,8,6],
      [163,13,-181,.2,.3],
    ])
    // The rear branches are porous to the background in all orientations.
    // Separate heights/depths keep the holes open even during a wrist turn.
    branch(pearl, [
      [230,21,24,.3,.2],[319,35,38,18,13,.62],[399,29,43,15,13,.88],
      [463,22,42,13,11,.87],[530,18,41,11,11,.87],[575,13,45,10,9,.91],
      [589,8,28,9,9,.74],[577,8,19,6,7],[561,10,23,.2,.2],
    ])
    branch(ash, [
      [281,15,-6,.3,.2],[326,35,2,11,9],[365,38,13,11,9],
      [415,34,36,11,8],[450,24,34,9,8],[485,22,32,7,6],[500,9,45,.3,.2],
    ])
    branch(fog, [
      [296,20,-14,.3,.2],[338,33,-15,12,10],[391,30,-63,13,11],
      [452,22,-99,11,10],[499,26,-103,9,8],[530,24,-96,7,6],[539,15,-77,.3,.2],
    ])
    branch(pearl,[
      [350,17,-27,.2,.2],[394,32,16,12,10],[443,30,20,11,9],
      [492,26,-27,9,8],[534,18,-40,9,9],[579,12,-17,7,6],[597,11,6,.2,.3],
    ])
  }
  // The old solid tail is replaced by asymmetric, interlacing roots.
  // prettier-ignore
  inside(slate,[
    [379,0,33,.2,.2],[426,1,21,17,18],[476,6,-40,15,14],
    [500,10,-113,16,14],[522,8,-149,12,16],[559,3,-160,10,16],
    [582,4,-155,9,14],[575,6,-125,10,12],[560,8,-106,8,11],
    [541,10,-132,7,11],[560,12,-139,5,9],[554,4,-117,.3,.3],
  ])
  // prettier-ignore
  inside(pearl,[
    [302,0,-3,.2,.2],[365,0,-26,18,17],[416,0,-77,15,16],
    [482,0,-103,12,17],[530,-2,-96,9,14],[569,-4,-63,9,14],[588,0,-65,.3,.3],
  ])
  // prettier-ignore
  inside(fog,[
    [439,0,16,.2,.2],[472,0,-4,8,12],[531,0,-35,7,11],[582,0,-42,.2,.2],
  ])
  // prettier-ignore
  inside(ash,[
    [486,1,-120,.2,.2],[524,-4,-102,8,11],[571,-4,-69,11,13],
    [585,-6,-72,7,10],[593,-7,-97,.2,.2],
  ])
  // prettier-ignore
  inside(pearl,[
    [503,0,-112,.3,.2],[510,0,-129,7,11],[502,0,-165,.2,.2],
  ])
  // prettier-ignore
  inside(ash,[
    [492,2,-35,.2,.2],[516,2,-21,5,8],[546,0,-4,.3,.3],
  ])
  // prettier-ignore
  inside(ash,[
    [532,4,-41,.3,.3],[551,4,-28,5,7],[556,3,-6,.2,.2],
  ])
  // Bake short-range occlusion between the overlapping ribs into the vertex
  // colours. The camera layer has no shadow map. Each cross-section is
  // represented by a small sphere, binned by depth for a bounded lookup.
  const bins = new Map()
  const combined = boughs.concat(roots)
  for (const g of combined) {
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
  for (const g of combined) {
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
      const light = 1 - Math.min(0.7, cover * 0.96)
      const reflected = smoothstep(-y, 0, 72) * smoothstep(abs(z - 158), 118, 267)
      const top = smoothstep(n.getY(j) + y * 0.001 + reflected * 0.3, -0.43, 0.48)
      const plane = 0.13 + top * 0.83 + reflected * 0.29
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
  const openwork = new T.Mesh(mergeGeometries(roots), wood)
  openwork.name = 'woven roots'
  root.add(shell, openwork)
  return contactVolume(boughs)
}

const inlays = [
  [52, 62, 264, 10, 6],
  [50, -20, 72, 7, 6],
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

// A folded scarlet leaf catches a thin rim of light at the serrated edge.
// The centre crease is a separate ridge so that both faces survive a turn.
function foliage(root) {
  const points = []
  const colors = []
  const light = new T.Color(0xe55042)
  const red = new T.Color(0xbe302b)
  const shade = new T.Color(0x682039)
  function facet(a, b, c, tint) {
    points.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) colors.push(tint.r, tint.g, tint.b)
  }
  function leaf(x, y, z, reach, rise, width, tilt) {
    const n = Math.hypot(reach, rise)
    function at(f, w, d) {
      const a = width * (w - 1.23 * f * (1 - f))
      return [x + f * tilt + d, y + f * rise + (a * reach) / n, z + f * reach - (a * rise) / n]
    }
    const origin = at(0, 0, 0)
    const vein = at(0.49, 0, -width * 0.52)
    for (const side of [1, -1]) {
      let edge = origin
      for (const [f, w] of [
        [0.27, 0.78],
        [0.5, 1],
        [0.42, 0.53],
        [0.76, 0.65],
        [0.66, 0.31],
        [1, 0],
      ]) {
        const point = at(f, w * side, 0)
        facet(vein, edge, point, side === 1 ? (w > 0.68 ? light : red) : w > 0.61 ? red : shade)
        edge = point
      }
    }
  }
  leaf(-31, 74, -207, -54, 19, 5.7, 3)
  leaf(-30, 75, -206, -33, 20, 4.4, 8)
  leaf(-21, -248, -316, -17, -24, 6, -4)
  leaf(-24, -112, 97, -19, -37, 7, -10)
  leaf(-24, -113, 97, -3, -25, 5.5, -13)
  leaf(5, -152, 133, -8, -27, 6, -9)
  leaf(-5, 17, 468, 38, -25, 7, -12)
  leaf(-14, -58, 471, 53, 13, 8, -14)
  leaf(-15, -55, 472, 20, 11, 6, -15)
  leaf(-14, -102, 518, 5, -34, 5, 2)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const leaves = new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  leaves.name = 'scarlet leaves'
  root.add(leaves)
}

function jewelry(root, buildPart) {
  const bright = 0xdadce1,
    dark = 0x252942
  const trim = new T.MeshPhongMaterial({ vertexColors: true, shininess: 71, specular: 0x555d6c })
  buildPart(root, trim, ({ piece }) => {
    for (const s of [-1, 1]) {
      // Two thin return strokes in the pale wood, visible mostly at rest.
      const line = (path, r) => {
        const curve = new T.CatmullRomCurve3(path.map(([x, y, z]) => new T.Vector3(x * s, y, z)))
        piece(new T.TubeGeometry(curve, 24, r, 5, false), 0x61637a)
      }
      line(
        [
          [74, 36, 197],
          [77, 44, 203],
          [73, 48, 228],
          [76, 30, 224],
          [80, 16, 214],
          [81, 29, 207],
          [79, 33, 214],
          [78, 32, 220],
          [76, 27, 218],
        ],
        1.7,
      )
      line(
        [
          [81, 54, 129],
          [78, 63, 142],
          [76, 64, 158],
          [75, 57, 176],
          [75, 50, 181],
          [76, 52, 173],
          [78, 58, 160],
          [77, 50, 145],
        ],
        1.3,
      )
      for (const [x, y, z, rx, ry] of inlays) {
        piece(bud(s, 7, ry + 2, rx + 4), dark, s * x, y, z, -0.15)
        piece(bud(s, 6, ry + 1, rx + 2), bright, s * (x + 2), y, z, -0.15)
      }
    }
  })
}
export function createGrove(root, buildPart, paint) {
  core(root, buildPart, paint)
  const contact = carvings(root)
  jewelry(root, buildPart)
  foliage(root)
  const ruby = garnet(contact)
  const garnets = buildPart(root, ruby, ({ piece }) => {
    // The far tip, small inset, horizontal side slit, raised fruit and
    // upper oval are distinct volumes with dark margins between them.
    // prettier-ignore
    piece(stone([
      [-967,8,7,-13],[-948,19,13,-19],[-889,25,14,-17],[-821,24,23,-20],
      [-745,21,12,-16],[-697,20,7,-12],[-664,3,-3,-12],
    ], 13, .32),0xffffff)
    // prettier-ignore
    piece(stone([
      [-677,4,16,9],[-634,40,21,-2],[-598,45,16,-3],[-569,40,11,-5],[-546,3,5,-1],
    ], 11, .13),0xffffff)
    // prettier-ignore
    piece(stone([
      [-264,37,32,15],[-203,56,44,16],[-155,65,42,10],[-67,72,64,19],
      [27,74,67,22],[77,69,61,25],[115,42,41,30],
    ], 16, .18),0xffffff)
    // prettier-ignore
    piece(stone([
      [-164,6,79,65],[-139,24,111,79],[-106,33,128,94],[-80,31,131,95],
      [-48,29,127,94],[-25,23,108,93],[-10,4,97,94],
    ],14, .23),0xffffff)
    // prettier-ignore
    piece(stone([
      [139,7,84,64],[159,25,93,65],[185,34,99,61],[219,36,97,61],
      [255,27,86,52],[277,15,71,54],[290,2,61,56],
    ],16, .13),0xffffff)
    // A curved red drop with a fine dusting of suspended light.
    // prettier-ignore
    piece(stone([
      [-326,12,-236,-260],[-302,30,-226,-266],[-269,38,-199,-270],[-236,41,-158,-267],
      [-207,44,-91,-247],[-196,48,-35,-236],[-153,47,-37,-197],[-126,43,-37,-150],
      [-101,31,-31,-106],[-92,6,-40,-54],
    ],13,.11),0xffffff)
    for (const s of [-1, 1]) {
      for (const [x, y, z, rx, ry] of inlays) {
        piece(bud(s, 9, ry, rx), 0xffffff, s * (x + 5), y, z, -0.24)
      }
      // A long asymmetrical scarlet spur, tapered at the front only.
      const point = stone(
        [
          [-190, 0.7, 24, 23],
          [-169, 5, 36, 23],
          [-148, 8, 52, 25],
          [-139, 13, 53, 23],
          [-102, 5, 44, 31],
          [-94, 2, 42, 33],
        ],
        8,
        0.13,
      )
      const a = point.attributes.position
      for (let j = 0; j < a.count; j++) {
        const side = 82 + 43 * (1 - smoothstep(a.getZ(j), -203, -132)) - smoothstep(a.getZ(j), -142, -94) * 21
        a.setX(j, a.getX(j) + side * s)
      }
      point.computeVertexNormals()
      piece(point, 0xffffff)
      piece(new T.OctahedronGeometry(1).scale(4, 8, 12), 0xffffff, s * 11, 75, -653, -0.26)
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
