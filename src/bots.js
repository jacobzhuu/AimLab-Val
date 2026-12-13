import * as THREE from 'three'

// The articulated parts share both the rendered buffers and the exact raycast
// geometry. Coloured facets let a whole moving part use a single material.
function paint(red, yellow, intensity = 1) {
  return [red, yellow].map((hex) => new THREE.Color(hex).multiplyScalar(intensity))
}
const black = paint(0x10151d, 0x090914)
const ink = paint(0x192d38, 0x171b27)
const steel = paint(0x39515a, 0x303241)
const edge = paint(0x667d82, 0x576574)
const silver = paint(0xa0acaa, 0x635877)
const stone = paint(0xe5e4d9, 0x483560)
const crown = paint(0x39515a, 0xffeddc)
const cheek = paint(0xa0acaa, 0xe2d6e8)
const shoulder = paint(0xe5e4d9, 0xceba44)
const red = paint(0x9e182e, 0x372e48)
const hot = paint(0xfa2440, 0xfff923)
const lamp = paint(0xff202e, 0xffd629, 2)
const core = paint(0xff9a7b, 0xffef9e, 3)
for (const plate of [crown, cheek, shoulder]) plate[1].multiplyScalar(1.38)
hot[1].multiplyScalar(1.6)
const mask = paint(0x332631, 0xe9c7e3, 1.36)
const optic = paint(0xff8082, 0xfff8e9, 2.35)
const jointAccent = paint(0x931933, 0x574d65)
const violet = new Map(
  [
    [black, 0x11131c],
    [ink, 0x202338],
    [steel, 0x383653],
    [edge, 0x696485],
    [silver, 0x9893b4],
    [stone, 0x403e54],
    [mask, 0xd6caff],
    [optic, 0xf9d4ff],
    [jointAccent, 0x674681],
    [crown, 0x9998aa],
    [cheek, 0x66637b],
    [shoulder, 0x534389],
    [red, 0x5d4690],
    [hot, 0xbd77fe],
    [lamp, 0xeb99ff],
    [core, 0xffdd94],
  ].map(([part, color]) => [part, new THREE.Color(color).multiplyScalar(part === core ? 2.4 : 1)]),
)
const colorBuffers = []
const rimColor = { value: new THREE.Color(0xffef4b) }

const finish = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.18 })
finish.onBeforeCompile = (shader) => {
  shader.uniforms.rimColor = rimColor
  // Local coordinates keep the brushed finish anchored to each articulated
  // panel during animation, including when the support leg changes.
  shader.vertexShader =
    'varying vec3 platePosition;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nplatePosition = position;',
    )
  shader.fragmentShader =
    'uniform vec3 rimColor; varying vec3 platePosition;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    float grazing = 1.0 - abs(dot(normal, normalize(vViewPosition)));
    float grainCoord = dot(platePosition, vec3(14., 278., 32.));
    float grain = sin(grainCoord) * sin(grainCoord * 0.57 + 0.4);
    outgoingLight *= 1.0 + 0.12 * grain * (1.0 - smoothstep(.3, 2., fwidth(grainCoord)));
    outgoingLight += rimColor * .12 * grazing * grazing * grazing;
    if (diffuseColor.r > 1.5) outgoingLight = diffuseColor.rgb;
    #include <opaque_fragment>
  `,
    )
}

// Offset the back faces in screen space to keep distant targets legible.
// A depth offset hides the internal edges where the articulated parts overlap.
const outline = new THREE.ShaderMaterial({
  uniforms: { rimColor },
  side: THREE.BackSide,
  depthWrite: false,
  vertexShader: `
    attribute vec3 contour;
    void main() {
      vec4 p = modelViewMatrix * vec4(position, 1.0);
      vec3 n = normalize(normalMatrix * contour);
      vec2 dir = n.xy - p.xy * n.z / p.z;
      dir *= inversesqrt(max(0.18, dot(dir, dir)));
      vec2 scale = vec2(projectionMatrix[0].x / projectionMatrix[1].y, 1.0);
      gl_Position = projectionMatrix * p;
      gl_Position.xy += dir * scale * gl_Position.w * 0.00145;
      p.z -= length(modelViewMatrix[0].xyz) * 0.72;
      vec4 back = projectionMatrix * p;
      gl_Position.z = back.z * gl_Position.w / back.w;
    }
  `,
  fragmentShader: `
    uniform vec3 rimColor;
    void main() {
      gl_FragColor = vec4(rimColor, 1.);
      #include <colorspace_fragment>
    }
  `,
})

// The same five geometries are shared by every built-in bot, including bots
// spawned after a colour change. Keep the GPU attributes allocated in place.
export function setBotColor(color) {
  const isRed = color === 'red',
    isViolet = color === 'violet'
  rimColor.value.setHex(isViolet ? 0xc17bff : isRed ? 0xff1232 : 0xffef4b)
  for (const { attribute, red, yellow, purple } of colorBuffers) {
    attribute.array.set(isViolet ? purple : isRed ? red : yellow)
    attribute.needsUpdate = true
  }
}

// Faceted armour needs a smooth, welded expansion direction along the seams.
// Derive it once by averaging adjacent face normals at each shared vertex.
function addContour(geometry) {
  const { position, normal } = geometry.attributes
  const normals = new Map()
  const directions = []
  const v = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    const key = position.getX(i) + ',' + position.getY(i) + ',' + position.getZ(i)
    if (!normals.has(key)) normals.set(key, new THREE.Vector3())
    directions.push(normals.get(key).add(v.fromBufferAttribute(normal, i)))
  }
  const contour = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3)
  directions.forEach((n, i) => {
    if (n.lengthSq() < 1e-6) n.fromBufferAttribute(normal, i)
    n.normalize()
    contour.setXYZ(i, n.x, n.y, n.z)
  })
  geometry.setAttribute('contour', contour)
}

// Horizontal rings: [height, width, depth, x, z, corner chamfer].
// For inclined pieces the first column is distance along the limb from 0 to 1.
function builder() {
  const positions = [],
    red = [],
    yellow = [],
    purple = []
  function tri(a, b, c, color) {
    positions.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) {
      color[0].toArray(red, red.length)
      color[1].toArray(yellow, yellow.length)
      ;(violet.get(color) || color[0]).toArray(purple, purple.length)
    }
  }
  function quad(a, b, c, d, color) {
    tri(a, b, c, color)
    tri(a, c, d, color)
  }
  function loft(color, sections, transform) {
    let last
    for (const [y, w, d, x = 0, z = 0, cut = Math.min(w, d) * 0.24] of sections) {
      const l = x - w / 2,
        r = x + w / 2,
        b = z - d / 2,
        f = z + d / 2
      const ring = [
        [l + cut, y, f],
        [r - cut, y, f],
        [r, y, f - cut],
        [r, y, b + cut],
        [r - cut, y, b],
        [l + cut, y, b],
        [l, y, b + cut],
        [l, y, f - cut],
      ]
      if (transform) ring.forEach(transform)
      if (last) {
        for (let i = 0; i < 8; i++) {
          const j = (i + 1) % 8
          quad(last[i], last[j], ring[j], ring[i], color)
        }
      } else {
        for (let i = 2; i < 8; i++) tri(ring[0], ring[i], ring[i - 1], color)
      }
      last = ring
    }
    for (let i = 2; i < 8; i++) tri(last[0], last[i - 1], last[i], color)
  }
  const shell = (color, ...sections) => loft(color, sections)
  function limb(color, from, to, ...sections) {
    const start = new THREE.Vector3(...from)
    const axis = new THREE.Vector3(...to).sub(start)
    const length = axis.length()
    const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize())
    const point = new THREE.Vector3()
    loft(color, sections, (row) => {
      point.fromArray(row)
      point.y *= length
      point.applyQuaternion(rotation).add(start).toArray(row)
    })
  }
  function panel(color, z, points, mirror = 1) {
    const polygon = points.map(([x, y]) => [x * mirror, y, typeof z === 'function' ? z(y) : z])
    const [a, b, c] = polygon
    if ((b[0] - a[0]) * (c[1] - a[1]) < (b[1] - a[1]) * (c[0] - a[0])) polygon.reverse()
    for (let i = 2; i < polygon.length; i++) tri(polygon[0], polygon[i - 1], polygon[i], color)
  }
  function hub(color, x, y, z, radius, width) {
    const end = x + width / 2,
      start = x - width / 2
    function point(x, i) {
      const a = ((i + 0.5) * Math.PI) / 5
      return [x, y + radius * Math.cos(a), z + radius * Math.sin(a)]
    }
    for (let i = 0; i < 10; i++) {
      quad(point(start, i), point(start, i + 1), point(end, i + 1), point(end, i), color)
      tri([end, y, z], point(end, i), point(end, i + 1), color)
      tri([start, y, z], point(start, i + 1), point(start, i), color)
    }
  }
  function finishGeometry(x, y, z) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    const attribute = new THREE.Float32BufferAttribute(yellow, 3)
    geometry.setAttribute('color', attribute)
    colorBuffers.push({
      attribute,
      red: new Float32Array(red),
      yellow: new Float32Array(yellow),
      purple: new Float32Array(purple),
    })
    geometry.translate(-x, -y, -z)
    geometry.computeVertexNormals()
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    addContour(geometry)
    return geometry
  }
  return { shell, limb, panel, hub, finishGeometry }
}

function helmet() {
  const { shell, panel, hub, finishGeometry } = builder()
  shell(
    ink,
    [1.996, 0.132, 0.194, 0, 0.079],
    [2.058, 0.203, 0.244, 0, 0.063],
    [2.144, 0.268, 0.294, 0, 0.048],
    [2.238, 0.266, 0.298, 0, 0.036],
    [2.307, 0.202, 0.232, 0, 0.031],
  )
  shell(
    crown,
    [2.207, 0.273, 0.32, 0, 0.042],
    [2.279, 0.262, 0.297, 0, 0.035],
    [2.329, 0.192, 0.221, 0, 0.019],
    [2.349, 0.107, 0.135, 0, 0.018],
  )
  shell(
    black,
    [2.125, 0.195, 0.093, 0, 0.154],
    [2.18, 0.271, 0.106, 0, 0.151],
    [2.227, 0.269, 0.099, 0, 0.15],
  )
  shell(
    cheek,
    [2.005, 0.118, 0.068, 0, 0.152],
    [2.039, 0.164, 0.089, 0, 0.147],
    [2.111, 0.203, 0.058, 0, 0.165],
    [2.132, 0.16, 0.035, 0, 0.181],
  )
  panel(ink, 0.2, [
    [-0.068, 2.121],
    [0.068, 2.121],
    [0.041, 2.046],
    [-0.041, 2.046],
  ])
  for (const side of [-1, 1]) {
    hub(black, side * 0.135, 2.16, 0.034, 0.069, 0.026)
    hub(red, side * 0.151, 2.16, 0.034, 0.047, 0.014)
    hub(hot, side * 0.16, 2.16, 0.034, 0.027, 0.01)
    shell(
      cheek,
      [2.109, 0.04, 0.09, side * 0.113, 0.087],
      [2.202, 0.046, 0.142, side * 0.119, 0.103],
      [2.266, 0.045, 0.145, side * 0.118, 0.086],
      [2.3, 0.03, 0.087, side * 0.1, 0.067],
    )
    panel(
      lamp,
      0.209,
      [
        [0, 2.184],
        [0.111, 2.201],
        [0.089, 2.156],
        [0, 2.144],
      ],
      side,
    )
    panel(
      core,
      0.211,
      [
        [0.016, 2.172],
        [0.077, 2.182],
        [0.068, 2.166],
        [0.016, 2.16],
      ],
      side,
    )
    panel(
      black,
      0.202,
      [
        [0.019, 2.097],
        [0.062, 2.109],
        [0.053, 2.095],
        [0.016, 2.085],
      ],
      side,
    )
    panel(
      red,
      (y) => 0.205 - (y - 2.21) * 0.36,
      [
        [0.052, 2.226],
        [0.079, 2.228],
        [0.064, 2.28],
        [0.048, 2.279],
      ],
      side,
    )
  }
  // Split ceramic brow, serial marks and two recessed vent lines.
  for (const s of [-1, 1]) {
    panel(
      hot,
      (y) => 0.207 - (y - 2.21) * 0.36,
      [
        [0.014, 2.228],
        [0.031, 2.228],
        [0.037, 2.268],
        [0.017, 2.268],
      ],
      s,
    )
    for (let i = 0; i < 2; i++) {
      const y = 2.074 - i * 0.014
      panel(
        steel,
        0.204,
        [
          [0.007, y],
          [0.035, y + 0.002],
          [0.034, y - 0.005],
          [0.006, y - 0.008],
        ],
        s,
      )
    }
  }
  // Wide pearl faceplate with an inset lavender lens and slender temples.
  shell(
    mask,
    [2.029, 0.074, 0.04, 0, 0.198],
    [2.091, 0.158, 0.07, 0, 0.198],
    [2.197, 0.248, 0.069, 0, 0.182],
    [2.263, 0.219, 0.059, 0, 0.166],
  )
  for (const k of [-1, 1]) {
    panel(
      cheek,
      0.232,
      [
        [0, 2.088],
        [0.005, 2.145],
        [0.092, 2.175],
        [0.059, 2.089],
        [0.017, 2.053],
      ],
      k,
    )
    panel(
      stone,
      0.236,
      [
        [0.008, 2.19],
        [0.099, 2.215],
        [0.084, 2.164],
        [0.023, 2.139],
      ],
      k,
    )
    panel(
      optic,
      0.238,
      [
        [0.019, 2.174],
        [0.089, 2.198],
        [0.065, 2.166],
        [0.024, 2.158],
      ],
      k,
    )
    shell(
      crown,
      [2.15, 0.024, 0.12, 0.12 * k, 0.08],
      [2.24, 0.042, 0.157, 0.13 * k, 0.07],
      [2.314, 0.016, 0.088, 0.095 * k, 0.034],
    )
  }
  panel(optic, 0.225, [
    [0, 2.262],
    [0.03, 2.221],
    [0, 2.199],
    [-0.03, 2.221],
  ])
  return finishGeometry(0, 1.976, 0)
}

function chassis() {
  const { shell, panel, limb, finishGeometry } = builder()
  // Load-bearing spine and flexion rings at the waist.
  shell(
    black,
    [1.01, 0.205, 0.177],
    [1.128, 0.372, 0.251],
    [1.31, 0.282, 0.23],
    [1.499, 0.367, 0.255],
    [1.719, 0.556, 0.302],
    [1.822, 0.498, 0.27],
    [1.88, 0.264, 0.204],
  )
  shell(ink, [1.061, 0.302, 0.238], [1.142, 0.43, 0.26], [1.207, 0.373, 0.26])
  shell(steel, [1.159, 0.398, 0.274], [1.188, 0.419, 0.281])
  shell(black, [1.124, 0.098, 0.045, 0, 0.131], [1.2, 0.126, 0.048, 0, 0.128])
  shell(ink, [1.195, 0.29, 0.217], [1.415, 0.309, 0.226], [1.516, 0.367, 0.292])
  for (let i = 0; i < 3; i++) {
    const y = 1.218 + i * 0.087
    shell(
      steel,
      [y, 0.184 + i * 0.02, 0.073, 0, 0.097],
      [y + 0.064, 0.239 + i * 0.016, 0.082, 0, 0.1],
      [y + 0.075, 0.222 + i * 0.016, 0.077, 0, 0.1],
    )
  }
  shell(
    ink,
    [1.402, 0.321, 0.287],
    [1.641, 0.533, 0.342],
    [1.767, 0.592, 0.341],
    [1.843, 0.46, 0.289],
    [1.904, 0.218, 0.229],
  )
  shell(steel, [1.876, 0.202, 0.185], [1.936, 0.137, 0.143], [2.039, 0.166, 0.17, 0, 0.022])
  shell(black, [1.886, 0.22, 0.21], [1.931, 0.181, 0.181])
  // Split rib plates, central sensor and the rear power pack.
  shell(
    steel,
    [1.465, 0.172, 0.113, 0, -0.137],
    [1.573, 0.299, 0.136, 0, -0.152],
    [1.777, 0.323, 0.134, 0, -0.146],
    [1.854, 0.216, 0.083, 0, -0.11],
  )
  for (const side of [-1, 1]) {
    const s = side
    shell(
      red,
      [1.064, 0.057, 0.143, 0.17 * s, 0.017],
      [1.155, 0.072, 0.184, 0.186 * s, 0.006],
      [1.183, 0.04, 0.156, 0.175 * s, 0.005],
    )
    limb(
      steel,
      [0.123 * s, 1.209, 0.031],
      [0.194 * s, 1.513, 0.073],
      [0, 0.03, 0.051],
      [0.37, 0.046, 0.059],
      [1, 0.055, 0.078],
    )
    shell(
      silver,
      [1.416, 0.093, 0.156, 0.097 * s, 0.068],
      [1.512, 0.18, 0.22, 0.108 * s, 0.061],
      [1.659, 0.206, 0.25, 0.129 * s, 0.048],
      [1.736, 0.187, 0.238, 0.141 * s, 0.039],
    )
    shell(
      stone,
      [1.543, 0.136, 0.077, 0.091 * s, 0.144],
      [1.634, 0.211, 0.127, 0.119 * s, 0.134],
      [1.763, 0.232, 0.145, 0.131 * s, 0.114],
      [1.813, 0.212, 0.123, 0.13 * s, 0.097],
      [1.846, 0.145, 0.104, 0.139 * s, 0.073],
    )
    panel(
      steel,
      0.201,
      [
        [0.023, 1.728],
        [0.174, 1.765],
        [0.204, 1.747],
        [0.025, 1.697],
      ],
      s,
    )
    panel(
      hot,
      0.204,
      [
        [0.025, 1.721],
        [0.148, 1.752],
        [0.171, 1.742],
        [0.024, 1.708],
      ],
      s,
    )
    panel(
      ink,
      0.2,
      [
        [0.035, 1.623],
        [0.159, 1.656],
        [0.125, 1.62],
        [0.05, 1.598],
      ],
      s,
    )
  }
  shell(black, [1.533, 0.03, 0.053, 0, 0.151], [1.717, 0.08, 0.066, 0, 0.173], [1.795, 0.064, 0.061, 0, 0.14])
  panel(lamp, 0.211, [
    [-0.017, 1.737],
    [0.017, 1.737],
    [0.011, 1.657],
    [-0.011, 1.657],
  ])
  for (const k of [-1, 1]) {
    panel(
      ink,
      0.205,
      [
        [0.02, 1.673],
        [0.211, 1.71],
        [0.119, 1.546],
        [0.03, 1.544],
      ],
      k,
    )
    panel(
      stone,
      0.208,
      [
        [0.024, 1.662],
        [0.166, 1.688],
        [0.101, 1.578],
        [0.017, 1.538],
      ],
      k,
    )
    panel(
      silver,
      0.21,
      [
        [0.025, 1.624],
        [0.125, 1.658],
        [0.087, 1.627],
        [0.031, 1.592],
      ],
      k,
    )
  }
  shell(stone, [1.027, 0.121, 0.046, 0, 0.13], [1.144, 0.2, 0.058, 0, 0.139], [1.189, 0.18, 0.036, 0, 0.14])
  panel(jointAccent, 0.168, [
    [-0.062, 1.145],
    [0, 1.175],
    [0.064, 1.145],
    [0, 1.06],
  ])
  return finishGeometry(0, 1.115, 0)
}

function arm() {
  const { shell, panel, hub, limb, finishGeometry } = builder()
  const elbow = [0.395, 1.37, 0.119],
    wrist = [0.191, 1.558, 0.378]
  hub(black, 0.299, 1.766, 0.004, 0.096, 0.154)
  limb(
    ink,
    elbow,
    [0.321, 1.776, 0.001],
    [0, 0.102, 0.12],
    [0.2, 0.136, 0.157],
    [0.59, 0.157, 0.174],
    [0.84, 0.151, 0.142],
    [1, 0.132, 0.137],
  )
  limb(
    steel,
    elbow,
    [0.321, 1.776, 0.001],
    [0.23, 0.13, 0.13, 0, 0.031],
    [0.54, 0.149, 0.129, 0, 0.033],
    [0.7, 0.13, 0.124, 0, 0.02],
  )
  shell(
    red,
    [1.624, 0.166, 0.212, 0.365, 0.019],
    [1.769, 0.201, 0.24, 0.339, 0.009],
    [1.824, 0.172, 0.201, 0.329, 0.01],
  )
  shell(
    shoulder,
    [1.687, 0.191, 0.244, 0.363, 0.013],
    [1.816, 0.212, 0.271, 0.333, 0.005],
    [1.872, 0.154, 0.229, 0.32, -0.004],
    [1.891, 0.097, 0.15, 0.316, -0.004],
  )
  shell(hot, [1.702, 0.209, 0.235, 0.364, 0.012], [1.735, 0.216, 0.252, 0.36, 0.013])
  // A narrow enamel plate and two luminous bands on the shoulder.
  panel(ink, 0.144, [
    [0.292, 1.746],
    [0.391, 1.746],
    [0.405, 1.797],
    [0.306, 1.797],
  ])
  for (let i = 0; i < 2; i++) {
    const x = 0.31 + i * 0.041
    panel(hot, 0.146, [
      [x, 1.753],
      [x + 0.019, 1.753],
      [x + 0.035, 1.79],
      [x + 0.016, 1.79],
    ])
  }
  hub(black, ...elbow, 0.072, 0.159)
  hub(steel, 0.48, 1.37, 0.119, 0.054, 0.023)
  hub(hot, 0.493, 1.37, 0.119, 0.023, 0.006)
  limb(
    ink,
    elbow,
    wrist,
    [0.018, 0.136, 0.13],
    [0.26, 0.157, 0.16],
    [0.92, 0.108, 0.112],
    [1.1, 0.088, 0.093],
  )
  limb(
    steel,
    elbow,
    wrist,
    [0.06, 0.128, 0.116, 0, 0.017],
    [0.28, 0.168, 0.17, 0, 0.012],
    [0.76, 0.122, 0.141, 0, 0.012],
    [0.808, 0.116, 0.112, 0, 0.009],
  )
  limb(
    silver,
    elbow,
    wrist,
    [0.13, 0.086, 0.032, 0, 0.078],
    [0.32, 0.132, 0.047, 0, 0.083],
    [0.693, 0.076, 0.049, 0, 0.068],
  )
  limb(hot, elbow, wrist, [0.68, 0.137, 0.132], [0.764, 0.125, 0.131])
  // Four curved knuckles and the opposing thumb of a padded hand.
  shell(
    black,
    [1.506, 0.095, 0.093, 0.191, 0.365],
    [1.585, 0.135, 0.145, 0.159, 0.411],
    [1.664, 0.13, 0.127, 0.127, 0.439],
    [1.685, 0.089, 0.089, 0.117, 0.442],
  )
  for (let i = 0; i < 4; i++) {
    const x = 0.098 + i * 0.028,
      y = 1.667 - i * 0.015
    shell(
      steel,
      [y - 0.075, 0.027, 0.036, x, 0.475],
      [y - 0.042, 0.031, 0.072, x, 0.475],
      [y, 0.028, 0.051, x, 0.467],
    )
  }
  limb(
    ink,
    [0.102, 1.563, 0.372],
    [0.061, 1.638, 0.435],
    [0, 0.055, 0.057],
    [0.6, 0.062, 0.062],
    [1, 0.043, 0.043],
  )
  // Raised triangular shoulder plates, dark recess and double yellow rim.
  shell(
    ink,
    [1.643, 0.172, 0.237, 0.391, 0.038],
    [1.8, 0.178, 0.272, 0.38, 0.031],
    [1.872, 0.115, 0.203, 0.365, 0.028],
    [1.924, 0.053, 0.119, 0.35, 0.017],
  )
  shell(
    shoulder,
    [1.779, 0.211, 0.298, 0.376, 0.024],
    [1.89, 0.16, 0.226, 0.36, 0.022],
    [1.955, 0.046, 0.099, 0.349, 0.011],
  )
  panel(black, 0.18, [
    [0.299, 1.765],
    [0.397, 1.869],
    [0.467, 1.775],
    [0.407, 1.705],
  ])
  panel(hot, 0.182, [
    [0.314, 1.759],
    [0.391, 1.866],
    [0.468, 1.778],
    [0.39, 1.826],
  ])
  panel(hot, 0.183, [
    [0.345, 1.759],
    [0.391, 1.803],
    [0.437, 1.762],
    [0.39, 1.777],
  ])
  hub(black, 0.406, 1.721, 0.034, 0.099, 0.128)
  hub(jointAccent, 0.477, 1.721, 0.034, 0.072, 0.02)
  hub(hot, 0.492, 1.721, 0.034, 0.036, 0.017)
  return finishGeometry(0.318, 1.762, 0)
}

function thigh() {
  const { shell, limb, finishGeometry } = builder()
  const hip = [0.119, 1.115, -0.016],
    joint = [0.203, 0.586, 0.058]
  limb(
    black,
    joint,
    hip,
    [0, 0.142, 0.147],
    [0.16, 0.166, 0.177],
    [0.523, 0.188, 0.21],
    [0.805, 0.207, 0.219],
    [1, 0.162, 0.182],
  )
  limb(
    ink,
    joint,
    hip,
    [0.19, 0.153, 0.154, 0, 0.019],
    [0.304, 0.173, 0.181, 0, 0.028],
    [0.71, 0.19, 0.202, 0, 0.02],
    [0.884, 0.163, 0.181, 0, 0.009],
  )
  shell(
    steel,
    [0.687, 0.037, 0.068, 0.198, 0.129],
    [0.873, 0.123, 0.095, 0.163, 0.106],
    [0.967, 0.123, 0.088, 0.157, 0.091],
    [1.011, 0.071, 0.079, 0.149, 0.077],
  )
  limb(
    edge,
    joint,
    hip,
    [0.315, 0.041, 0.061, 0.074, 0.042],
    [0.739, 0.069, 0.118, 0.082, 0.02],
    [0.826, 0.046, 0.083, 0.081, 0.015],
  )
  limb(red, joint, hip, [0.208, 0.172, 0.192, 0, 0.008], [0.285, 0.173, 0.197, 0, 0.008])
  limb(jointAccent, joint, hip, [0.373, 0.027, 0.066, 0.097, 0.031], [0.69, 0.036, 0.088, 0.102, 0.03])
  return finishGeometry(...hip)
}

function shin() {
  const { shell, limb, hub, finishGeometry } = builder()
  hub(black, 0.203, 0.586, 0.058, 0.082, 0.158)
  hub(edge, 0.286, 0.586, 0.058, 0.061, 0.026)
  hub(red, 0.299, 0.586, 0.058, 0.036, 0.013)
  const foot = [0.278, 0.127, -0.036],
    joint = [0.203, 0.586, 0.058]
  limb(
    ink,
    foot,
    joint,
    [0, 0.12, 0.128],
    [0.31, 0.132, 0.136],
    [0.693, 0.17, 0.185],
    [0.85, 0.163, 0.157],
    [1, 0.117, 0.139],
  )
  limb(
    steel,
    foot,
    joint,
    [0.17, 0.095, 0.066, 0, 0.048],
    [0.576, 0.122, 0.135, 0, 0.039],
    [0.833, 0.136, 0.112, 0, 0.043],
  )
  limb(
    silver,
    foot,
    joint,
    [0.234, 0.039, 0.046, 0, 0.077],
    [0.659, 0.074, 0.062, 0, 0.083],
    [0.785, 0.035, 0.037, 0, 0.082],
  )
  shell(
    black,
    [0.466, 0.084, 0.086, 0.228, 0.117],
    [0.581, 0.168, 0.124, 0.205, 0.121],
    [0.683, 0.124, 0.074, 0.193, 0.114],
  )
  shell(
    edge,
    [0.502, 0.065, 0.071, 0.221, 0.147],
    [0.607, 0.144, 0.073, 0.204, 0.156],
    [0.663, 0.1, 0.041, 0.192, 0.138],
  )
  shell(red, [0.145, 0.14, 0.154, 0.272, -0.031], [0.186, 0.133, 0.15, 0.267, -0.025])
  shell(
    black,
    [0, 0.182, 0.341, 0.296, 0.021],
    [0.047, 0.194, 0.351, 0.296, 0.021],
    [0.109, 0.168, 0.287, 0.29, 0.005],
    [0.195, 0.139, 0.168, 0.272, -0.037],
  )
  shell(
    ink,
    [0.057, 0.183, 0.208, 0.301, 0.087],
    [0.101, 0.168, 0.193, 0.298, 0.076],
    [0.14, 0.124, 0.122, 0.286, 0.044],
  )
  shell(
    steel,
    [0.009, 0.137, 0.06, 0.306, 0.166],
    [0.051, 0.169, 0.062, 0.304, 0.164],
    [0.082, 0.138, 0.056, 0.3, 0.149],
  )
  for (const k of [-1, 1]) {
    shell(
      ink,
      [0.478, 0.038, 0.129, 0.228 + 0.078 * k, 0.083],
      [0.577, 0.049, 0.177, 0.203 + 0.087 * k, 0.078],
      [0.67, 0.024, 0.144, 0.195 + 0.077 * k, 0.072],
    )
  }
  shell(
    ink,
    [0.178, 0.065, 0.055, 0.271, 0.047],
    [0.421, 0.157, 0.099, 0.237, 0.08],
    [0.479, 0.109, 0.071, 0.226, 0.081],
  )
  shell(
    jointAccent,
    [0.205, 0.03, 0.026, 0.27, 0.083],
    [0.413, 0.052, 0.037, 0.238, 0.131],
    [0.441, 0.032, 0.031, 0.235, 0.125],
  )
  return finishGeometry(...joint)
}

const parts = { head: helmet(), body: chassis(), arm: arm(), thigh: thigh(), shin: shin() }
// Use the eight bottom vertices of the boot for floor contact, avoiding
// a second mesh per boot or a per-frame traversal of all of its triangles.
const sole = []
const vertices = parts.shin.attributes.position
for (let i = 0; i < vertices.count; i++) {
  if (vertices.getY(i) > parts.shin.boundingBox.min.y) continue
  const p = new THREE.Vector3().fromBufferAttribute(vertices, i)
  if (!sole.some((v) => v.equals(p))) sole.push(p)
}
const up = new THREE.Vector3()
const inverse = new THREE.Quaternion()
function plantFoot(thigh, shin, side, height) {
  up.set(0, 1, 0).applyQuaternion(inverse.copy(thigh.quaternion).invert())
  const knee = up.dot(shin.position)
  up.applyQuaternion(inverse.copy(shin.quaternion).invert())
  up.x *= side
  let bottom = Infinity
  for (const v of sole) bottom = Math.min(bottom, up.dot(v))
  thigh.position.y = height - bottom - knee
}

export function createBot(index = 0) {
  const group = new THREE.Group()
  const hitboxes = []
  function attach(parent, geometry, zone, x, y, z, side = 1) {
    const joint = new THREE.Group()
    joint.position.set(x, y, z)
    const mesh = new THREE.Mesh(geometry, finish)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.scale.x = side
    const rim = new THREE.Mesh(geometry, outline)
    rim.scale.x = side
    rim.renderOrder = 1
    const hit = new THREE.Mesh(geometry, finish)
    hit.scale.x = side
    hit.visible = false
    hit.userData.zone = zone
    hitboxes.push(hit)
    joint.add(mesh, hit, rim)
    parent.add(joint)
    return joint
  }

  const pose = new THREE.Group()
  group.add(pose)
  const body = attach(pose, parts.body, 'body', 0, 1.115, 0)
  const head = attach(body, parts.head, 'head', 0, 0.861, 0)
  body.scale.x = 0.95
  head.scale.set(1.02, 0.96, 1)

  const limbs = [-1, 1].map((side) => {
    const arm = attach(body, parts.arm, 'body', side * 0.318, 0.647, 0, side)
    const thigh = attach(pose, parts.thigh, 'leg', side * 0.119, 1.115, -0.016, side)
    const shin = attach(thigh, parts.shin, 'leg', side * 0.084, -0.529, 0.074, side)
    return { arm, thigh, shin, side }
  })

  const offset = index * 2.39996
  const lead = index % 2 ? -1 : 1
  let gait = offset,
    motion = 0
  const stanceBias = 0.92 + Math.sin(offset) * 0.15
  function update(dt, elapsed, speed = 0, spawn = 1, flinch = 0) {
    motion += (THREE.MathUtils.clamp(speed / 2.5, -1, 1) - motion) * (1 - Math.exp(-14 * dt))
    gait += dt * (7 + Math.abs(speed) * 1.9)
    const running = Math.abs(motion)
    const breath = Math.sin(elapsed * (2.1 + stanceBias * 0.27) + offset)
    const reaction = Math.sin(Math.PI * flinch) * flinch
    const settle = Math.sin(Math.PI * spawn) * (1 - spawn)
    const transfer = Math.sin(elapsed * 0.84 + offset) * 0.015 * (1 - running)
    const sway = Math.sin(gait)
    // Stay at full eye height while materialising. Only the width expands.
    pose.scale.set(0.1 + 0.9 * (1 - (1 - spawn) ** 3), 1, 1)
    body.position.y = 1.115 + 0.006 * breath - running * (0.029 + 0.014 * Math.cos(2 * gait))
    body.rotation.x = 0.045 + 0.011 * breath - 0.13 * reaction + 0.085 * settle
    body.rotation.z = -0.063 * motion + transfer + lead * 0.038 * reaction
    body.rotation.y = 0.235 * lead * stanceBias + Math.sin(elapsed * 1.35 + offset) * 0.028 - 0.16 * motion
    head.rotation.x = -0.013 * breath - 0.048 * reaction
    head.rotation.y = -0.74 * body.rotation.y + Math.sin(elapsed * 0.97 + offset) * 0.076
    head.rotation.z = -0.8 * body.rotation.z
    for (const { arm, thigh, shin, side } of limbs) {
      const lift = running * Math.max(0, Math.cos(gait) * side)
      const stance = side * lead
      arm.rotation.x = -0.59 + 0.075 * stance * stanceBias + 0.024 * breath - 0.146 * lift - 0.16 * reaction
      arm.rotation.z = side * (-0.04 + 0.014 * breath + 0.165 * settle) + 0.075 * motion * sway
      arm.rotation.y = -side * 0.174 - 0.078 * lead + 0.046 * motion * sway
      thigh.rotation.z = side * (0.225 * motion * sway - 0.018 * running + 0.026 - 0.052 * stance)
      thigh.rotation.x = -0.092 + 0.22 * stance * stanceBias - 0.13 * running - 0.32 * lift
      shin.rotation.x = 0.161 - 0.124 * stance + 0.26 * running + 0.58 * lift
      shin.rotation.z = -0.62 * thigh.rotation.z
      plantFoot(thigh, shin, side, 0.078 * lift)
    }
  }
  update(0, 0)
  return { group, hitboxes, update }
}
