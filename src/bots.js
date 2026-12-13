import * as THREE from 'three'

// The articulated parts share both the rendered buffers and the exact raycast
// geometry. Coloured facets let a whole moving part use a single material.

// Shades are chosen in sRGB. Keep paint on the frame when the player switches
// highlight colours. A pale cyan eye is readable against all three accents.
const violet = new Map()
function paint(gray, red = gray, purple = gray, intensity = 1) {
  const convert = (hex) => new THREE.Color(hex).multiplyScalar(intensity)
  const colors = [convert(red), convert(gray)]
  violet.set(colors, convert(purple))
  return colors
}
const black = paint(0x10111c)
const ink = paint(0x212433)
const steel = paint(0x454b5a)
const edge = paint(0x636b7a)
const titanium = paint(0x9297a7)
const stone = paint(0x594b70, 0x534550, 0x534873)
const crown = paint(0xf2ebdc)
const cheek = paint(0xc5c4d0)
const shoulder = paint(0x929044, 0xaa3b4d, 0x9057b2)
const hot = paint(0xfff54b, 0xff1932, 0xde60ff, 1.32)
const lamp = paint(0xffef42, 0xff1435, 0xda47ff, 2)
const lens = paint(0x47cdfc, 0x47cdfc, 0x47cdfc, 1.35)
const white = paint(0xd5ffff, 0xd5ffff, 0xd5ffff, 2.75)
const colorBuffers = []
const rimColor = { value: new THREE.Color(0xffef4b) }

const finish = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.12 })
finish.onBeforeCompile = (shader) => {
  shader.uniforms.rimColor = rimColor
  // Local coordinates keep the brushed finish anchored to each articulated
  // panel during animation, including when the support leg changes.
  shader.vertexShader =
    'varying vec3 platePosition;\n' +
    shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nplatePosition = position;')
      .replace(
        '#include <defaultnormal_vertex>',
        // The spawn animation squeezes the entire pose before its joints
        // rotate. Use the full normal transform for the resulting shear.
        `#ifdef USE_INSTANCING
        vec3 transformedNormal = normalMatrix * transpose(inverse(mat3(instanceMatrix))) * objectNormal;
      #else
        #include <defaultnormal_vertex>
      #endif`,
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

    // A tight grazing highlight helps separate the dark mechanisms at 60px.
    float compressed = smoothstep(0.008, 0.04, length(fwidth(platePosition)));
    float edge = smoothstep(.50, 1., grazing);
    outgoingLight += rimColor * edge * mix(.38,.16,compressed);
    if (max(max(diffuseColor.g,diffuseColor.r),diffuseColor.b) > 1.5) outgoingLight = diffuseColor.rgb;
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
      #ifdef USE_INSTANCING
        mat4 mv = modelViewMatrix * instanceMatrix;
        vec3 n = normalize(normalMatrix * transpose(inverse(mat3(instanceMatrix))) * contour);
      #else
        mat4 mv = modelViewMatrix;
        vec3 n = normalize(normalMatrix * contour);
      #endif
      vec4 p = mv * vec4(position, 1.0);
      vec2 dir = n.xy - p.xy * n.z / p.z;
      dir *= inversesqrt(max(0.18, dot(dir, dir)));
      vec2 scale = vec2(projectionMatrix[0].x / projectionMatrix[1].y, 1.0);
      gl_Position = projectionMatrix * p;
      gl_Position.xy += dir * scale * gl_Position.w * 0.00197;
      p.z -= length(mv[0].xyz) * 0.72;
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

// The same six geometries are shared by every built-in bot, including bots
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
const silhouettes = new WeakMap()
function addContour(geometry) {
  const { position, normal } = geometry.attributes
  const normals = new Map()
  const points = [],
    directions = [],
    indices = []
  const v = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    const key = position.getX(i) + ',' + position.getY(i) + ',' + position.getZ(i)
    if (!normals.has(key)) {
      normals.set(key, points.length)
      points.push(i)
      directions.push(new THREE.Vector3())
    }
    const id = normals.get(key)
    indices.push(id)
    directions[id].add(v.fromBufferAttribute(normal, i))
  }
  // The edge shader needs only these two attributes. Reuse welded vertices
  // across every triangle while preserving the faceted surfaces for hits.
  const rim = new THREE.BufferGeometry()
  const verts = new THREE.BufferAttribute(new Float32Array(points.length * 3), 3)
  const offsets = new THREE.BufferAttribute(new Float32Array(points.length * 3), 3)
  const contour = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3)
  directions.forEach((n, i) => {
    if (n.lengthSq() < 1e-6) n.fromBufferAttribute(normal, points[i])
    n.normalize()
    verts.copyAt(i, position, points[i])
    offsets.setXYZ(i, n.x, n.y, n.z)
  })
  indices.forEach((id, i) => contour.copyAt(i, offsets, id))
  geometry.setAttribute('contour', contour)
  rim.setAttribute('position', verts)
  rim.setAttribute('contour', offsets)
  rim.setIndex(indices)
  silhouettes.set(geometry, rim)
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

  // Turn a series of radii around an arbitrary joint axis. Each ring can
  // change colour, keeping the wheel bevels, covers, and seams in one draw.
  function axle(center, axis, rings, steps = 10) {
    const p = new THREE.Vector3(...center)
    const normal = new THREE.Vector3(...axis).normalize()
    const u = new THREE.Vector3(...(Math.abs(normal.y) > 0.97 ? [0, 0, 1] : [0, 1, 0]))
    const v = new THREE.Vector3().crossVectors(normal, u).normalize()
    u.crossVectors(v, normal)
    let prev
    for (const [d, r, mat] of rings) {
      const pts = Array.from({ length: steps }, (_, i) => {
        const a = ((i + 0.5) * 2 * Math.PI) / steps
        return p
          .clone()
          .addScaledVector(normal, d)
          .addScaledVector(u, Math.cos(a) * r)
          .addScaledVector(v, Math.sin(a) * r)
          .toArray()
      })
      for (let i = 0; i < steps; i++) {
        const j = (i + 1) % steps
        if (prev) quad(prev[i], prev[j], pts[j], pts[i], mat)
        else if (i > 0 && j > 0) tri(pts[0], pts[j], pts[i], mat)
      }
      prev = pts
    }
    for (let i = 1; i < steps - 1; i++) tri(prev[0], prev[i], prev[i + 1], rings.at(-1)[2])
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
  return { shell, limb, panel, axle, finishGeometry }
}

const pelvis = 1.313,
  neck = 2.004
const pivot = [0.277, 1.948, 0]
const hip = [0.149, pelvis, -0.021]
const knee = [0.226, 0.747, 0.071]
const ankle = [0.313, 0.132, -0.039]
function helmet() {
  const { shell, axle, panel, finishGeometry } = builder()
  shell(ink, [2.019, 0.139, 0.141, 0, 0.022], [2.133, 0.163, 0.18, 0, 0.028], [2.227, 0.194, 0.208, 0, 0.022])
  // The upper shell is deliberately wider than the chin. Leave a broad
  // planar cheek around the single optic, even at an oblique viewing angle.
  shell(
    cheek,
    [2.032, 0.129, 0.16, 0, 0.048],
    [2.049, 0.153, 0.173, 0, 0.046],
    [2.149, 0.182, 0.201, 0, 0.036],
    [2.187, 0.186, 0.194, 0, 0.034],
  )
  shell(
    crown,
    [2.12, 0.166, 0.187, 0, 0.041],
    [2.149, 0.208, 0.217, 0, 0.031],
    [2.275, 0.209, 0.226, 0, 0.024],
    [2.318, 0.182, 0.213, 0, 0.017],
    [2.348, 0.126, 0.162, 0, 0.011],
  )
  const front = (y) => 0.15 - (y - 2.13) * 0.056
  panel(steel, front, [
    [-0.071, 2.228],
    [0.071, 2.228],
    [0.069, 2.2],
    [0.033, 2.117],
    [0.015, 2.103],
    [-0.015, 2.103],
    [-0.033, 2.117],
    [-0.069, 2.2],
  ])
  panel(black, (y) => front(y) + 0.002, [
    [-0.062, 2.222],
    [0.062, 2.222],
    [0.057, 2.193],
    [0.022, 2.121],
    [-0.022, 2.121],
    [-0.057, 2.193],
  ])
  axle(
    [0, 2.172, 0.154],
    [0, 0.05, 1],
    [
      [-0.01, 0.044, ink],
      [0, 0.044, steel],
      [0.005, 0.037, lens],
      [0.006, 0.032, lens],
      [0.008, 0.029, white],
    ],
    12,
  )
  for (const s of [-1, 1]) {
    axle(
      [s * 0.097, 2.172, 0.02],
      [s, 0, 0],
      [
        [-0.008, 0.049, ink],
        [0.007, 0.049, steel],
        [0.012, 0.04, black],
        [0.014, 0.023, edge],
        [0.017, 0.017, titanium],
      ],
    )
    shell(
      cheek,
      [2.064, 0.014, 0.076, 0.078 * s, 0.035],
      [2.109, 0.016, 0.084, 0.087 * s, 0.031],
      [2.142, 0.015, 0.105, 0.086 * s, 0.018],
    )
    panel(
      cheek,
      (y) => 0.138 - (y - 2.276) * 0.275,
      [
        [0.041, 2.284],
        [0.055, 2.284],
        [0.049, 2.311],
        [0.044, 2.315],
      ],
      s,
    )
  }
  return finishGeometry(0, neck, 0)
}

function chassis() {
  const { shell, limb, panel, axle, finishGeometry } = builder()
  // Thin, exposed hip axle, interlocking pelvic guard and two waist plates.
  shell(
    black,
    [1.204, 0.137, 0.152],
    [1.307, 0.273, 0.21],
    [1.402, 0.234, 0.189],
    [1.506, 0.169, 0.15],
    [1.668, 0.249, 0.21],
    [1.869, 0.431, 0.266],
    [1.968, 0.376, 0.244],
    [2.004, 0.176, 0.16],
  )
  axle(
    [0, 1.324, 0],
    [1, 0, 0],
    [
      [-0.194, 0.064, ink],
      [0.194, 0.064, ink],
    ],
  )
  shell(
    steel,
    [1.195, 0.064, 0.065, 0, 0.067],
    [1.225, 0.096, 0.083, 0, 0.085],
    [1.338, 0.118, 0.091, 0, 0.081],
    [1.385, 0.091, 0.071, 0, 0.077],
  )
  shell(
    edge,
    [1.265, 0.052, 0.033, 0, 0.114],
    [1.326, 0.077, 0.038, 0, 0.114],
    [1.358, 0.076, 0.032, 0, 0.112],
  )
  shell(ink, [1.324, 0.242, 0.204], [1.397, 0.328, 0.236], [1.437, 0.279, 0.207])
  shell(steel, [1.414, 0.156, 0.164], [1.498, 0.185, 0.188])
  shell(ink, [1.474, 0.18, 0.188], [1.538, 0.258, 0.214], [1.568, 0.26, 0.234])
  shell(stone, [1.487, 0.117, 0.069, 0, 0.078], [1.545, 0.175, 0.095, 0, 0.091], [1.559, 0.17, 0.08, 0, 0.09])
  shell(steel, [1.554, 0.244, 0.211], [1.639, 0.34, 0.266], [1.666, 0.305, 0.259])
  shell(
    stone,
    [1.577, 0.145, 0.05, 0, 0.112],
    [1.641, 0.199, 0.079, 0, 0.116],
    [1.663, 0.188, 0.054, 0, 0.111],
  )
  // Raised shoulder blades and a sloping chest over an undercut waist.
  for (const s of [-1, 1]) {
    shell(
      steel,
      [1.637, 0.074, 0.115, 0.085 * s, -0.097],
      [1.731, 0.155, 0.156, 0.128 * s, -0.105],
      [1.91, 0.179, 0.106, 0.129 * s, -0.094],
      [1.967, 0.137, 0.108, 0.124 * s, -0.083],
    )
    shell(
      stone,
      [1.632, 0.086, 0.133, 0.094 * s, 0.074],
      [1.751, 0.154, 0.219, 0.121 * s, 0.066],
      [1.893, 0.164, 0.251, 0.148 * s, 0.052],
      [1.974, 0.089, 0.185, 0.134 * s, 0.025],
      [2.002, 0.065, 0.118, 0.126 * s, 0.011],
    )
    shell(
      edge,
      [1.693, 0.053, 0.088, 0.134 * s, 0.123],
      [1.905, 0.112, 0.108, 0.164 * s, 0.113],
      [1.979, 0.069, 0.095, 0.14 * s, 0.068],
    )
    limb(
      hot,
      [s * 0.104, 1.987, 0.013],
      [s * 0.261, 1.945, 0.016],
      [0, 0.026, 0.159],
      [0.5, 0.037, 0.198],
      [1, 0.019, 0.067],
    )
    limb(black, [s * 0.181, 1.934, 0], [s * 0.303, 1.965, 0], [0, 0.089, 0.138], [1, 0.114, 0.137])
    limb(steel, [s * 0.07, 1.421, 0.008], [s * 0.15, 1.636, 0.057], [0, 0.034, 0.049], [1, 0.057, 0.045])
  }
  for (const side of [-1, 1]) {
    limb(ink, [0.079 * side, 1.62, 0.072], [0.127 * side, 1.683, 0.113], [0, 0.017, 0.079], [1, 0.026, 0.106])
    limb(
      titanium,
      [0.133 * side, 1.829, 0.162],
      [0.161 * side, 1.968, 0.107],
      [0, 0.01, 0.026],
      [1, 0.021, 0.049],
    )
  }
  shell(
    steel,
    [1.648, 0.072, 0.072, 0, 0.126],
    [1.733, 0.206, 0.1, 0, 0.123],
    [1.872, 0.295, 0.117, 0, 0.126],
    [1.915, 0.261, 0.108, 0, 0.11],
  )
  const z = (y) => 0.189 - 0.39 * (y - 1.872)
  panel(ink, z, [
    [-0.092, 1.912],
    [0.092, 1.912],
    [0, 1.824],
  ])
  panel(lens, (y) => z(y) + 0.002, [
    [-0.066, 1.9],
    [0.066, 1.9],
    [0.009, 1.85],
    [-0.009, 1.85],
  ])
  panel(white, (y) => z(y) + 0.004, [
    [-0.05, 1.893],
    [0.05, 1.893],
    [0, 1.857],
  ])
  axle(
    [0, 1.952, 0],
    [0, 1, 0],
    [
      [-0.03, 0.091, black],
      [0.015, 0.088, steel],
      [0.04, 0.069, ink],
      [0.057, 0.07, black],
      [0.07, 0.061, edge],
      [0.097, 0.061, ink],
    ],
  )
  return finishGeometry(0, pelvis, 0)
}
function arm(side) {
  const { shell, limb, axle, finishGeometry } = builder()
  const left = side < 0
  const shoulderAxis = [0.8 * side, 0.55, 0.036]
  const shoulderPivot = [0.285 * side, 1.914, 0.011]
  const elbow = [side * (left ? 0.32 : 0.299), left ? 1.681 : 1.628, left ? 0.085 : 0.097]
  const wrist = left ? [-0.093, 1.801, 0.387] : [0.173, 1.765, 0.392]
  // An angled rotary cap leaves the round joint visible from the front.
  axle(
    shoulderPivot,
    shoulderAxis,
    [
      [-0.062, 0.079, ink],
      [0.069, 0.093, steel],
      [0.09, 0.109, ink],
      [0.095, 0.123, shoulder],
      [0.119, 0.124, lamp],
      [0.129, 0.113, steel],
      [0.132, 0.101, ink],
      [0.133, 0.092, edge],
      [0.146, 0.079, steel],
    ],
    12,
  )
  limb(
    steel,
    elbow,
    shoulderPivot,
    [0, 0.095, 0.09],
    [0.33, 0.123, 0.132],
    [0.612, 0.126, 0.159],
    [0.666, 0.151, 0.164],
    [1, 0.147, 0.133],
  )
  limb(
    ink,
    elbow,
    shoulderPivot,
    [0.187, 0.118, 0.115, 0, 0.031],
    [0.699, 0.15, 0.141, 0, 0.033],
    [0.742, 0.119, 0.13, 0, 0.018],
  )
  limb(
    hot,
    elbow,
    shoulderPivot,
    [0.298, 0.018, 0.034, side * 0.057, 0.074],
    [0.712, 0.024, 0.048, side * 0.069, 0.068],
  )
  limb(edge, elbow, shoulderPivot, [0.323, 0.048, 0.043, 0, 0.073], [0.69, 0.072, 0.059, 0, 0.076])
  axle(
    elbow,
    [side, 0.058, 0],
    [
      [-0.066, 0.071, black],
      [0.071, 0.078, ink],
      [0.079, 0.075, hot],
      [0.087, 0.066, steel],
      [0.093, 0.055, ink],
    ],
  )
  limb(
    ink,
    elbow,
    wrist,
    [0, 0.112, 0.136],
    [0.233, 0.127, 0.153],
    [0.85, 0.152, 0.177],
    [1.07, 0.128, 0.135],
  )
  limb(
    hot,
    elbow,
    wrist,
    [0.14, 0.021, 0.029, side * 0.028, 0.074],
    [0.676, 0.012, 0.026, side * 0.032, 0.089],
  )
  limb(
    steel,
    elbow,
    wrist,
    [0.112, 0.096, 0.103, 0, 0.019],
    [0.326, 0.143, 0.139, 0, 0.022],
    [0.83, 0.169, 0.153, 0, 0.019],
    [0.873, 0.16, 0.145, 0, 0.026],
  )
  limb(
    edge,
    elbow,
    wrist,
    [0.24, 0.028, 0.038, -side * 0.008, 0.072],
    [0.788, 0.064, 0.04, -side * 0.009, 0.09],
  )
  limb(ink, elbow, wrist, [0.886, 0.172, 0.203], [0.98, 0.177, 0.19], [1, 0.156, 0.179])
  limb(shoulder, elbow, wrist, [0.87, 0.17, 0.188], [0.891, 0.169, 0.193])
  // Offset palms and overlapping finger segments brace the training prop.
  const wx = left ? -0.013 : 0.105
  const wy = left ? 1.735 : 1.699
  shell(
    black,
    [wy, 0.09, 0.088, wx, 0.404],
    [wy + 0.041, 0.128, 0.132, wx, 0.414],
    [wy + 0.123, 0.126, 0.128, wx, 0.428],
    [wy + 0.144, 0.095, 0.101, wx, 0.423],
  )
  for (let i = 0; i < 4; i++) {
    const y = wy + 0.006 + i * 0.033
    const x = wx - side * (0.033 + 0.008 * i)
    const z = 0.489 + (left ? 0.035 : 0) - i * 0.003
    const a = [wx + side * 0.042, y + 0.02, 0.419]
    const b = [x + side * 0.032, y + 0.021, z]
    const c = [x - side * 0.022, y + 0.014, z - 0.008]
    limb(ink, a, b, [0, 0.029, 0.032], [1, 0.032, 0.036])
    limb(steel, c, b, [0, 0.021, 0.026], [0.32, 0.025, 0.032], [0.919, 0.026, 0.031], [1, 0.022, 0.028])
  }
  shell(
    edge,
    [wy + 0.003, 0.061, 0.032, wx + side * 0.041, 0.441],
    [wy + 0.047, 0.066, 0.036, wx + side * 0.055, 0.459],
    [wy + 0.101, 0.059, 0.036, wx + side * 0.046, 0.447],
  )
  limb(
    steel,
    [wx + side * 0.057, wy + 0.074, 0.36],
    [wx - side * 0.021, wy + 0.139, 0.404],
    [0, 0.04, 0.047],
    [0.63, 0.054, 0.052],
    [1, 0.04, 0.042],
  )
  if (!left) {
    // Sculpted, dark practice prop, attached to the palm so the gesture
    // stays legible as the shoulders move. No separate hit zone.
    shell(
      black,
      [1.616, 0.068, 0.091, 0.047, 0.461],
      [1.736, 0.079, 0.11, 0.047, 0.437],
      [1.869, 0.072, 0.116, 0.045, 0.438],
    )
    shell(
      ink,
      [1.825, 0.093, 0.205, 0.042, 0.426],
      [1.861, 0.086, 0.271, 0.041, 0.456],
      [1.924, 0.083, 0.248, 0.04, 0.455],
      [1.941, 0.056, 0.213, 0.04, 0.455],
    )
    axle(
      [0.041, 1.897, 0.575],
      [0, 0, 1],
      [
        [-0.012, 0.04, black],
        [0.016, 0.04, steel],
        [0.019, 0.033, ink],
        [0.02, 0.018, black],
      ],
    )
  }
  return finishGeometry(side * pivot[0], pivot[1], 0)
}
function thigh() {
  const { limb, axle, finishGeometry } = builder()
  axle(
    hip,
    [1, 0.062, 0.03],
    [
      [-0.082, 0.091, black],
      [0.056, 0.105, steel],
      [0.083, 0.103, ink],
      [0.089, 0.09, edge],
      [0.091, 0.077, steel],
    ],
  )
  limb(ink, knee, hip, [0, 0.108, 0.147], [0.15, 0.132, 0.174], [0.861, 0.166, 0.183], [1, 0.126, 0.132])
  // Raised outer plates leave a notch behind each knee.
  limb(
    steel,
    knee,
    hip,
    [0.094, 0.112, 0.083, 0, 0.055],
    [0.296, 0.124, 0.113, 0, 0.053],
    [0.794, 0.147, 0.131, 0, 0.037],
    [0.842, 0.116, 0.13, 0, 0.032],
  )
  limb(
    edge,
    knee,
    hip,
    [0.334, 0.029, 0.109, 0.059, 0.016],
    [0.368, 0.049, 0.142, 0.063, 0.014],
    [0.736, 0.044, 0.165, 0.066, 0.012],
    [0.773, 0.032, 0.154, 0.066, 0.015],
  )
  limb(
    ink,
    knee,
    hip,
    [0.13, 0.109, 0.098, 0, 0.018],
    [0.223, 0.117, 0.138, 0, 0.051],
    [0.317, 0.119, 0.119, 0, 0.049],
  )
  limb(
    edge,
    knee,
    hip,
    [0.341, 0.019, 0.011, 0.033, 0.106],
    [0.717, 0.026, 0.026, 0.034, 0.098],
    [0.783, 0.014, 0.017, 0.034, 0.098],
  )
  limb(
    steel,
    knee,
    hip,
    [0.894, 0.134, 0.095, 0, 0.043],
    [1.033, 0.121, 0.101, 0, 0.038],
    [1.109, 0.123, 0.083, 0, 0.027],
  )
  limb(black, knee, hip, [0.228, 0.034, 0.086, -0.055, -0.044], [0.662, 0.026, 0.098, -0.066, -0.053])
  return finishGeometry(...hip)
}
function shin() {
  const { limb, shell, axle, finishGeometry } = builder()
  axle(
    knee,
    [1, 0.1, 0],
    [
      [-0.103, 0.073, ink],
      [-0.097, 0.084, steel],
      [-0.055, 0.084, steel],
      [-0.054, 0.072, black],
      [0.054, 0.071, ink],
      [0.055, 0.086, steel],
      [0.094, 0.086, steel],
      [0.101, 0.069, ink],
      [0.105, 0.053, edge],
      [0.107, 0.048, steel],
    ],
  )
  shell(
    ink,
    [0.657, 0.07, 0.092, 0.239, 0.118],
    [0.702, 0.09, 0.122, 0.231, 0.118],
    [0.794, 0.092, 0.116, 0.222, 0.114],
    [0.821, 0.093, 0.061, 0.218, 0.117],
  )
  limb(
    black,
    ankle,
    knee,
    [0, 0.082, 0.092],
    [0.198, 0.089, 0.116],
    [0.715, 0.123, 0.157],
    [0.844, 0.139, 0.154],
    [1, 0.089, 0.092],
  )
  limb(
    ink,
    ankle,
    knee,
    [0.108, 0.082, 0.097, 0, 0.015],
    [0.676, 0.101, 0.144, 0, 0.018],
    [0.813, 0.112, 0.153, 0, 0.021],
    [0.836, 0.11, 0.116, 0, 0.017],
  )
  limb(
    steel,
    ankle,
    knee,
    [0.17, 0.049, 0.049, 0, 0.064],
    [0.632, 0.071, 0.059, 0, 0.074],
    [0.788, 0.062, 0.046, 0, 0.084],
  )
  limb(
    steel,
    ankle,
    knee,
    [0.382, 0.063, 0.092, 0.037, -0.053],
    [0.493, 0.084, 0.121, 0.041, -0.062],
    [0.695, 0.109, 0.164, 0.046, -0.062],
    [0.766, 0.093, 0.107, 0.031, -0.057],
  )
  limb(ink, ankle, knee, [0.406, 0.037, 0.111, 0.066, -0.067], [0.702, 0.05, 0.133, 0.077, -0.057])
  axle(
    ankle,
    [1, 0.058, -0.026],
    [
      [-0.068, 0.047, ink],
      [0.052, 0.054, steel],
      [0.072, 0.048, ink],
      [0.077, 0.025, edge],
    ],
  )
  // The front of the foot turns out; a slim ankle sits behind the toe cap.
  shell(
    black,
    [0, 0.138, 0.292, 0.345, 0.024, 0.012],
    [0.033, 0.148, 0.294, 0.345, 0.024, 0.015],
    [0.06, 0.141, 0.247, 0.338, 0.011, 0.018],
  )
  shell(
    ink,
    [0.034, 0.135, 0.145, 0.323, -0.038],
    [0.075, 0.121, 0.134, 0.323, -0.038],
    [0.144, 0.099, 0.106, 0.315, -0.042],
  )
  shell(
    steel,
    [0.036, 0.139, 0.131, 0.35, 0.095, 0.012],
    [0.073, 0.138, 0.119, 0.35, 0.095, 0.016],
    [0.095, 0.121, 0.071, 0.344, 0.06],
  )
  limb(ink, [0.363, 0.083, 0.139], [0.341, 0.089, 0.061], [0, 0.119, 0.016], [1, 0.118, 0.013])
  limb(steel, [0.356, 0.063, 0.128], ankle, [0.26, 0.088, 0.059], [0.492, 0.099, 0.074], [0.891, 0.089, 0.08])
  return finishGeometry(...knee)
}

const parts = { head: helmet(), body: chassis(), left: arm(-1), right: arm(1), thigh: thigh(), shin: shin() }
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
  const kneeHeight = up.dot(shin.position)
  up.applyQuaternion(inverse.copy(shin.quaternion).invert())
  up.x *= side
  let bottom = Infinity
  for (const v of sole) bottom = Math.min(bottom, up.dot(v))
  thigh.position.y = height - bottom - kneeHeight
}

export function createBot(index = 0, batched = false) {
  const group = new THREE.Group()
  const hitboxes = []
  function attach(parent, geometry, zone, x, y, z, side = 1) {
    const joint = new THREE.Group()
    joint.position.set(x, y, z)
    if (!batched) {
      const mesh = new THREE.Mesh(geometry, finish)
      mesh.castShadow = mesh.receiveShadow = true
      const rim = new THREE.Mesh(silhouettes.get(geometry), outline)
      rim.scale.x = mesh.scale.x = side
      rim.renderOrder = 1
      joint.add(mesh, rim)
    }
    const hit = new THREE.Mesh(geometry, finish)
    hit.scale.x = side
    hit.visible = false
    hit.userData.zone = zone
    hitboxes.push(hit)
    joint.add(hit)
    parent.add(joint)
    return joint
  }

  const pose = new THREE.Group()
  group.add(pose)

  const body = attach(pose, parts.body, 'body', 0, pelvis, 0)
  const head = attach(body, parts.head, 'head', 0, neck - pelvis, 0)
  const limbs = [-1, 1].map((side) => {
    const arm = attach(
      body,
      side < 0 ? parts.left : parts.right,
      'body',
      side * pivot[0],
      pivot[1] - pelvis,
      0,
    )
    const thigh = attach(pose, parts.thigh, 'leg', side * hip[0], hip[1], hip[2], side)
    const shin = attach(
      thigh,
      parts.shin,
      'leg',
      side * (knee[0] - hip[0]),
      knee[1] - hip[1],
      knee[2] - hip[2],
      side,
    )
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

    body.position.y = pelvis + 0.004 * breath - running * (0.023 + 0.012 * Math.cos(2 * gait))
    body.rotation.x = 0.035 + 0.009 * breath - 0.13 * reaction + 0.06 * settle
    body.rotation.z = -0.051 * motion + transfer + lead * 0.045 * reaction
    // Keep the prop clear of the eye and the hands together through turns.
    body.rotation.y = -0.093 * stanceBias + Math.sin(elapsed * 1.35 + offset) * 0.018 - 0.037 * motion
    head.rotation.x = -0.023 - 0.012 * breath - 0.06 * reaction
    head.rotation.y = -0.8 * body.rotation.y + Math.sin(elapsed * 0.97 + offset) * 0.048
    head.rotation.z = -0.78 * body.rotation.z
    for (const { arm, thigh, shin, side } of limbs) {
      const lift = running * Math.max(0, Math.cos(gait) * side)
      const stance = side * lead
      arm.rotation.x = 0.02 * breath - 0.026 * running * sway - 0.086 * reaction + 0.046 * settle
      arm.rotation.z = side * (0.008 * breath + 0.033 * settle)
      arm.rotation.y = 0.022 * motion * sway
      thigh.rotation.z = side * (0.183 * motion * sway - 0.018 * running + 0.027 - 0.033 * stance)
      thigh.rotation.x = -0.084 + 0.184 * stance * stanceBias - 0.115 * running - 0.265 * lift
      shin.rotation.x = 0.133 - 0.104 * stance + 0.231 * running + 0.507 * lift
      shin.rotation.z = -0.62 * thigh.rotation.z
      plantFoot(thigh, shin, side, 0.078 * lift)
    }
  }
  update(0, 0)
  return { group, hitboxes, update }
}

// One mesh per joint, shared by every lane. The poses remain independent
// CPU objects so a hit test can use the very same transforms between frames.
export function batchBots(scene, bots) {
  const mirror = new THREE.Matrix4().makeScale(-1, 1, 1)
  const reflected = new THREE.Matrix4()
  const batches = bots[0].stock.hitboxes.map((part) => {
    const mesh = new THREE.InstancedMesh(part.geometry, finish, bots.length)
    const rim = new THREE.InstancedMesh(silhouettes.get(part.geometry), outline, bots.length)
    mesh.castShadow = mesh.receiveShadow = true
    // Three handles winding per draw. Keep the reflection on the mesh,
    // and only send positive-determinant transforms as instance data.
    mesh.scale.x = rim.scale.x = part.scale.x
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    rim.instanceMatrix = mesh.instanceMatrix
    rim.renderOrder = 1
    mesh.visible = rim.visible = false
    scene.add(mesh, rim)
    return { mesh, rim, cached: new Float32Array(mesh.instanceMatrix.array.length) }
  })

  // Three updates matrixWorld before this callback and collects visible
  // objects afterwards. This also catches removals after the last update().
  const before = scene.onBeforeRender
  let hadModel = false
  scene.onBeforeRender = function (renderer, ...args) {
    before.call(this, renderer, ...args)
    const shadow = renderer.shadowMap
    let count = 0,
      changed = shadow.needsUpdate || hadModel
    hadModel = false
    for (const b of bots) {
      if (!b.group.visible) continue
      if (b.model) {
        // User-imported hierarchies may have their own moving parts.
        hadModel = changed = true
        continue
      }
      for (let i = 0; i < batches.length; i++) {
        const { mesh } = batches[i]
        const m = b.stock.hitboxes[i].matrixWorld
        mesh.setMatrixAt(count, mesh.scale.x < 0 ? reflected.multiplyMatrices(mirror, m) : m)
      }
      count++
    }
    for (const { mesh, rim, cached } of batches) {
      if (count !== mesh.count) changed = true
      mesh.count = rim.count = count
      mesh.visible = rim.visible = count > 0
      if (!count) continue
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
      rim.boundingSphere = mesh.boundingSphere
      // Ignore sub-texel idle breathing in the shadow pass only. Compare
      // against the last rendered shadow, so even slow motion accumulates.
      if (changed || !shadow.enabled) continue
      const { array } = mesh.instanceMatrix
      for (let j = 0; j < count * 16; j++) {
        if (Math.abs(array[j] - cached[j]) > 0.006) {
          changed = true
          break
        }
      }
    }
    if (changed && shadow.enabled) {
      shadow.needsUpdate = true
      for (const { mesh, cached } of batches) cached.set(mesh.instanceMatrix.array)
    }
  }
}
