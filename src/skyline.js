import * as THREE from 'three'

const { sin, cos, PI } = Math
const clamp = (t) => Math.max(0, Math.min(1, t))
const lerp = (a, b, t) => a + (b - a) * t
const polar = (a, r, h) => [sin(a) * r, h, -cos(a) * r]

function addSky(scene) {
  // Angle-based color keeps the sky stationary when moving through the range.
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vRay;
      void main() {
        vRay = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader: `
      varying vec3 vRay;
      void main() {
        vec3 ray = normalize(vRay);
        float h = max(0., ray.y);
        float glow = max(0., dot(ray, normalize(vec3(-25.,38.,12.))));
        vec3 sky = mix(vec3(.85,.94,.98), vec3(.16,.54,.83), smoothstep(-.08,.48,h));
        sky = mix(sky, vec3(.035,.24,.60), smoothstep(.18,.92,h));
        sky += vec3(1.,.78,.40) * (.16*pow(glow,3.)+.54*pow(glow,32.)+pow(glow,480.));
        gl_FragColor = vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
  })
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), material)
  dome.frustumCulled = false
  dome.renderOrder = -20
  scene.add(dome)
}

// Each ridge is a folded ribbon. The profile points are (azimuth, height / radius).
const summit = [
  [-PI, 0.27],
  [-2.9, 0.19],
  [-2.7, 0.36],
  [-2.52, 0.25],
  [-2.35, 0.41],
  [-2.1, 0.28],
  [-1.98, 0.34],
  [-1.76, 0.17],
  [-1.56, 0.27],
  [-1.4, 0.39],
  [-1.12, 0.22],
  [-0.98, 0.32],
  [-0.79, 0.19],
  [-0.65, 0.21],
  [-0.56, 0.315],
  [-0.52, 0.294],
  [-0.45, 0.344],
  [-0.4, 0.302],
  [-0.33, 0.42],
  [-0.305, 0.407],
  [-0.244, 0.495],
  [-0.192, 0.39],
  [-0.151, 0.365],
  [-0.125, 0.38],
  [-0.086, 0.315],
  [-0.02, 0.265],
  [0.057, 0.177],
  [0.153, 0.246],
  [0.242, 0.29],
  [0.32, 0.382],
  [0.357, 0.359],
  [0.411, 0.405],
  [0.541, 0.265],
  [0.59, 0.283],
  [0.684, 0.194],
  [0.75, 0.25],
  [0.82, 0.2],
  [1, 0.346],
  [1.2, 0.21],
  [1.27, 0.31],
  [1.55, 0.17],
  [1.7, 0.25],
  [1.83, 0.39],
  [2.03, 0.265],
  [2.17, 0.34],
  [2.4, 0.24],
  [2.62, 0.33],
  [2.84, 0.195],
  [PI, 0.27],
]
const valley = [
  [-PI, 0.16],
  [-2.6, 0.21],
  [-2, 0.13],
  [-1.82, 0.22],
  [-1.5, 0.16],
  [-1.31, 0.25],
  [-1, 0.15],
  [-0.8, 0.2],
  [-0.65, 0.27],
  [-0.5, 0.213],
  [-0.4, 0.229],
  [-0.32, 0.17],
  [-0.23, 0.155],
  [-0.09, 0.101],
  [0.06, 0.084],
  [0.18, 0.166],
  [0.29, 0.19],
  [0.4, 0.253],
  [0.47, 0.221],
  [0.57, 0.285],
  [0.76, 0.19],
  [0.94, 0.22],
  [1.1, 0.136],
  [1.5, 0.19],
  [1.78, 0.14],
  [2.02, 0.245],
  [2.5, 0.13],
  [2.95, 0.23],
  [PI, 0.16],
]

function addMountains(scene, random) {
  const points = [],
    colors = []
  function triangle(a, b, c, color) {
    points.push(...a, ...b, ...c)
    for (let j = 0; j < 3; j++) colors.push(color.r, color.g, color.b)
  }
  const paint = (dark, light) => {
    const a = new THREE.Color(dark),
      b = new THREE.Color(light)
    return (t) => a.clone().lerp(b, clamp(t))
  }
  const snow = paint(0x80aed7, 0xfffef4),
    rock = paint(0x4c71a0, 0xabc8de)
  const granite = paint(0x3e6685, 0x90a7bc),
    fir = paint(0x285369, 0x5a8288)
  const mist = new THREE.Color(0xd6eaf3)

  function range(profile, radius, count, band) {
    const forest = band === 2
    const rows = forest ? [0, 0.08, 0.3, 0.48, 0.8, 1.5] : [0, 0.07, 0.17, 0.29, 0.45, 0.58, 0.78, 1.35]
    const strip = []
    let index = 0
    for (let i = 0; i < count; i++) {
      const t = (i + (random() - 0.5) * 0.67) / count
      const a = Math.max(-PI, (2 * t - 1) * PI)
      while (profile[index + 1][0] < a) index++
      const [l, lh] = profile[index],
        [r, rh] = profile[index + 1]
      const gradient = (rh - lh) / (r - l)
      const crest =
        lerp(lh, rh, (a - l) / (r - l)) +
        0.009 * sin(79 * a) +
        0.005 * sin(149 * a) +
        0.015 * (random() - 0.5)
      const fold = sin(41 * a) + 0.6 * sin(108 * a) + 0.35 * sin(212 * a)
      const light = clamp(
        0.45 + 0.39 * gradient + 0.25 * cos(a * 53) + 0.16 * cos(a * 138) + 0.2 * (random() - 0.5),
      )
      const skew = forest ? 0.034 : 0.15
      strip.push({
        crest,
        light,
        verts: rows.map((row, j) => {
          const depth = row * (1 + (random() - 0.5) * 0.55)
          const theta = a + skew * row * (sin(13 * a) + 0.35 * sin(22 * a) + 0.05 * (random() - 0.5))
          const dist = radius * (1 - 0.105 * row - 0.014 * fold * (0.3 + row))
          return polar(theta, dist, radius * (1 - depth) * crest - (j === rows.length - 1 ? 24 : 0))
        }),
      })
    }
    strip.push(strip[0])
    for (let i = 0; i < count; i++) {
      const left = strip[i],
        right = strip[i + 1]
      const shade = 0.72 * left.light + 0.28 * right.light
      const height = (left.crest + right.crest) * 0.5
      for (let j = 0; j < rows.length - 1; j++) {
        const a = left.verts[j],
          b = right.verts[j],
          c = left.verts[j + 1],
          d = right.verts[j + 1]
        const tone = () => {
          const light = shade + 0.28 * (random() - 0.5)
          const h = height * (1 - rows[j])
          if (forest)
            return (j === 0 || (j > 1 && sin(i * 0.033 + j * 0.5) + random() > 0.4) ? fir : granite)(
              light,
            ).lerp(mist, clamp(0.06 + 0.45 * (0.3 - h)))
          const line = band === 0 ? 0.165 : 0.303
          const icy = h + 0.09 * (light - 0.5) + 0.1 * (random() - 0.5) > line
          const color = icy ? snow(light) : rock(light)
          return color.lerp(mist, clamp((band === 0 ? 0.43 : 0.01) + (0.4 - h) * 1.95))
        }
        if (shade > 0.5) {
          triangle(a, b, c, tone())
          triangle(c, b, d, tone())
        } else {
          triangle(a, b, d, tone())
          triangle(d, c, a, tone())
        }
      }
      if (forest) {
        const [x, y, z] = left.verts[0]
        // The conifers are tiny in projection. Two-tier silhouettes are sufficient.
        const h = 0.56 + random() ** 2 * 2.15,
          w = h * 0.18
        const dx = (-z / radius) * w,
          dz = (x / radius) * w
        const color = fir(0.6 * shade).lerp(mist, 0.11)
        for (const k of [0, 0.32]) {
          triangle(
            [x - dx * (1 - k), y + (k - 0.1) * h, z - dz * (1 - k)],
            [x, y + (k + 0.68) * h, z],
            [x + dx * (1 - k), y + (k - 0.1) * h, z + dz * (1 - k)],
            color,
          )
        }
      }
    }
  }
  const distant = Array.from({ length: 65 }, (_, i) => [
    PI * (i / 32 - 1),
    0.238 + 0.05 * sin(i * 1.63) + 0.04 * random(),
  ])
  distant[64][1] = distant[0][1]
  range(distant, 226, 380, 0)
  range(summit, 160, 610, 1)
  range(valley, 92, 820, 2)

  const terrain = new THREE.BufferGeometry()
  terrain.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  terrain.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  const mountains = new THREE.Mesh(
    terrain,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }),
  )
  mountains.renderOrder = -10
  scene.add(mountains)
}

// Paint banks of cumulus once, then move the whole atlas on a cylindrical arc.
function cloudAtlas(random) {
  const image = document.createElement('canvas')
  image.width = 1024
  image.height = 3 * 320
  const ctx = image.getContext('2d')
  function puff(x, y, rx, ry) {
    ctx.beginPath()
    for (let p = 0; p < 20; p++) {
      const a = (p * PI) / 10
      const wobble = 0.95 + 0.1 * random()
      ctx.lineTo(x + cos(a) * rx * wobble, y + sin(a) * ry * wobble)
    }
    ctx.closePath()
    ctx.fill()
  }
  const shapes = [
    [
      [185, 202, 75],
      [265, 185, 86],
      [370, 155, 116],
      [438, 163, 100],
      [533, 196, 78],
      [598, 203, 59],
      [656, 199, 40],
      [720, 218, 31],
    ],
    [
      [223, 216, 33],
      [305, 201, 52],
      [421, 182, 81],
      [532, 194, 48],
      [616, 168, 85],
      [712, 143, 117],
      [764, 168, 85],
      [846, 195, 54],
    ],
    [
      [185, 215, 38],
      [298, 209, 52],
      [352, 176, 66],
      [465, 189, 54],
      [535, 219, 34],
      [663, 206, 58],
      [733, 198, 48],
      [810, 206, 38],
    ],
  ]
  for (const shape of shapes) {
    const bank = ctx.createLinearGradient(0, 48, 0, 275)
    bank.addColorStop(0, '#fffef4')
    bank.addColorStop(0.54, '#fbfdff')
    bank.addColorStop(1, '#e3f2fc')
    for (let layer = 0; layer < 3; layer++) {
      ctx.fillStyle = [bank, '#d8ecfa', '#aecfe95e'][layer]
      for (const [x, y, r] of shape) {
        const h = (1 - 0.35 * layer) * r
        const cy = y + (240 - y) * (0.4 * layer)
        const cx = x + layer * 18
        puff(cx, cy, r * 1.17, h)
        for (let j = 0; j < 7; j++) {
          const a = PI * (1 + (j + random()) / 7)
          const size = (0.06 + 0.24 * random()) * h
          puff(cx + cos(a) * r * 1.08, cy + sin(a) * h * 0.88, size * 1.25, size)
        }
      }
      puff(491, 232, 390, 29 - 0.5 * layer)
      for (let j = 0; j < 13; j++) {
        const rx = 38 + 158 * random()
        puff(rx + 16 + (986 - 2 * rx) * random(), 217 + random() * 46, rx, 1 + random() * 6)
      }
    }
    ctx.fillStyle = '#f9ffffb0'
    for (let j = 0; j < 14; j++) {
      const x = random() > 0.5 ? 100 + 145 * random() : 796 + 123 * random()
      puff(x, 148 + random() * 107, 10 + random() * 80, 1 + random() * 3)
    }
    ctx.translate(0, 320)
  }
  const atlas = new THREE.CanvasTexture(image)
  atlas.colorSpace = THREE.SRGBColorSpace
  return atlas
}

function addClouds(scene, random) {
  const geometry = new THREE.BufferGeometry()
  const positions = [],
    uv = [],
    indices = []
  // azimuth, height of flat cloud base, width, height, atlas index
  const clouds = [
    [-0.82, 0.15, 1, 0.29, 1],
    [-0.487, 0.329, 0.85, 0.243, 0],
    [0.086, 0.289, 0.47, 0.118, 2],
    [0.555, 0.411, 0.75, 0.278, 1],
    [0.83, 0.197, 0.64, 0.165, 2],
    [-0.385, 0.596, 0.61, 0.107, 2],
    [-1.36, 0.33, 0.71, 0.34, 1],
    [-1.98, 0.23, 0.97, 0.29, 0],
    [-2.41, 0.46, 0.83, 0.21, 2],
    [-2.95, 0.215, 0.74, 0.32, 1],
    [2.87, 0.39, 0.88, 0.31, 0],
    [2.25, 0.29, 0.67, 0.17, 2],
    [1.73, 0.21, 0.98, 0.36, 1],
    [1.18, 0.34, 0.61, 0.165, 0],
  ]
  for (const [theta, base, width, height, tile] of clouds) {
    for (let j = 0; j <= 16; j++) {
      const a = theta + width * (j / 16 - 0.5),
        offset = positions.length / 3
      positions.push(
        ...polar(a, 270, (base - 0.21 * height) * 270),
        ...polar(a, 270, (base + 0.79 * height) * 270),
      )
      uv.push(j / 16, 1 - (tile + 1) / 3, j / 16, 1 - tile / 3)
      if (j < 16) indices.push(offset, offset + 2, offset + 1, offset + 1, offset + 2, offset + 3)
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  const banks = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      map: cloudAtlas(random),
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      fog: false,
    }),
  )
  banks.renderOrder = -12
  scene.add(banks)
  return banks
}

// The distant swifts share one tiny dynamic buffer.
function addSwifts(scene) {
  const flock = [
    [12, 39, 0.99],
    [8.7, 37, 0.78],
    [6.2, 37.7, 0.58],
    [13.5, 40.4, 0.66],
  ]
  const wings = new THREE.BufferGeometry()
  const positions = new THREE.BufferAttribute(new Float32Array(flock.length * 36), 3)
  positions.setUsage(THREE.DynamicDrawUsage)
  wings.setAttribute('position', positions)
  const birds = new THREE.Mesh(
    wings,
    new THREE.MeshBasicMaterial({ color: 0x395673, side: THREE.DoubleSide, fog: false }),
  )
  birds.frustumCulled = false
  scene.add(birds)
  return (t) => {
    birds.rotation.y = -0.035 * t
    let vertex = 0
    for (let i = 0; i < flock.length; i++) {
      const [x, h, s] = flock[i]
      const y = h + 1.2 * sin(0.9 * t + i)
      const flap = Math.max(0, sin(t * 1.8 + i)) * sin(9 * t + i)
      const roll = 0.26 * sin(t * 2.3 + i)
      for (let side = -1; side <= 1; side += 2) {
        const bend = y + s * (0.3 + side * roll + 0.37 * flap)
        const mid = x + 0.45 * side * s
        positions.setXYZ(vertex++, x, y, -80)
        positions.setXYZ(vertex++, mid, bend, -80)
        positions.setXYZ(vertex++, x, y - 0.25 * s, -80)
        positions.setXYZ(vertex++, mid, bend, -80)
        positions.setXYZ(vertex++, x + 1.04 * side * s, bend + s * (0.5 * flap + side * roll - 0.11), -80)
        positions.setXYZ(vertex++, x, y - 0.25 * s, -80)
      }
    }
    positions.needsUpdate = true
  }
}

export function createSkyline(scene) {
  let seed = 84319
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  addSky(scene)
  addMountains(scene, random)
  const clouds = addClouds(scene, random)
  const fly = addSwifts(scene)
  return (dt, elapsed) => {
    clouds.rotation.y = -0.0012 * elapsed
    fly(elapsed)
  }
}
