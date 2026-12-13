import * as THREE from 'three'

// Each articulated part is a single flat-shaded, vertex-coloured mesh. All
// targets share these buffers, including the meshes used for hit detection.
const [scarlet, red, wine, ink, steel, slate, white, light] = [
  0xff323e, 0xde1937, 0x811a35, 0x172239, 0x354459, 0x60738b, 0xf6faf6, 0x7efbff,
].map((hex) => new THREE.Color(hex))
light.multiplyScalar(3)

const finish = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.61, metalness: 0.14 })
finish.onBeforeCompile = (shader) => {
  // The painted rims keep the silhouette visible in shadow. Overbright
  // blue vertex colours are the ceramic's embedded light strips.
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
    float edge = 1.0 - abs(dot(normal, normalize(vViewPosition)));
    float paint = smoothstep(0.05, 0.48, diffuseColor.r - diffuseColor.g);
    outgoingLight += paint * (diffuseColor.rgb * 0.19 + vec3(0.58,0.05,0.035) * edge * edge);
    if (diffuseColor.b > 1.4) outgoingLight = vec3(0.26,1.35,1.7);
    #include <opaque_fragment>
  `,
  )
}

// Build armour by connecting horizontal octagonal sections. Each row is
// [height, width, depth, x offset, z offset, corner chamfer].
function builder() {
  const positions = [],
    colors = []
  function tri(a, b, c, color) {
    positions.push(...a, ...b, ...c)
    for (let i = 0; i < 3; ++i) colors.push(color.r, color.g, color.b)
  }
  function quad(a, b, c, d, color) {
    tri(a, b, c, color)
    tri(a, c, d, color)
  }
  function shell(color, ...sections) {
    let last
    for (const [y, w, d, x = 0, z = 0, cut = Math.min(w, d) * 0.22] of sections) {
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
      if (last) {
        for (let i = 0; i < 8; ++i) {
          const j = (i + 1) % 8
          quad(last[i], last[j], ring[j], ring[i], color)
        }
      } else {
        for (let i = 2; i < 8; ++i) tri(ring[0], ring[i], ring[i - 1], color)
      }
      last = ring
    }
    for (let i = 2; i < 8; ++i) tri(last[0], last[i - 1], last[i], color)
  }
  // Convex front panel or paint stencil. Its z coordinate may slope with y.
  function panel(color, z, points, mirror = 1) {
    const polygon = points.map(([x, y]) => [x * mirror, y, typeof z === 'function' ? z(y) : z])
    const [a, b, c] = polygon
    if ((b[0] - a[0]) * (c[1] - a[1]) < (b[1] - a[1]) * (c[0] - a[0])) polygon.reverse()
    for (let i = 2; i < polygon.length; ++i) tri(polygon[0], polygon[i - 1], polygon[i], color)
  }
  function hub(color, x, y, z, radius, width) {
    const end = x + width / 2,
      start = x - width / 2
    function point(x, i) {
      const a = ((i + 0.5) * Math.PI) / 5
      return [x, y + radius * Math.cos(a), z + radius * Math.sin(a)]
    }
    for (let i = 0; i < 10; ++i) {
      quad(point(start, i), point(start, i + 1), point(end, i + 1), point(end, i), color)
      tri([end, y, z], point(end, i), point(end, i + 1), color)
      tri([start, y, z], point(start, i + 1), point(start, i), color)
    }
  }
  function finishGeometry(x, y, z) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geometry.translate(-x, -y, -z)
    geometry.computeVertexNormals()
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    return geometry
  }
  return { shell, panel, hub, finishGeometry }
}

function helmet() {
  const { shell, panel, hub, finishGeometry } = builder()
  shell(
    ink,
    [1.946, 0.22, 0.23, 0, 0.056],
    [2.07, 0.342, 0.326, 0, 0.046],
    [2.19, 0.369, 0.34, 0, 0.04],
    [2.29, 0.29, 0.28, 0, 0.025],
  )
  shell(
    scarlet,
    [2.189, 0.383, 0.382, 0, 0.036],
    [2.278, 0.358, 0.356, 0, 0.023],
    [2.349, 0.254, 0.256, 0, 0.011],
  )
  shell(red, [1.938, 0.17, 0.182, 0, 0.081], [1.992, 0.245, 0.23, 0, 0.081], [2.05, 0.316, 0.214, 0, 0.04])
  panel(steel, 0.212, [
    [-0.111, 2.086],
    [-0.069, 2.033],
    [0.069, 2.033],
    [0.111, 2.086],
  ])
  panel(ink, 0.214, [
    [-0.065, 2.077],
    [-0.05, 2.048],
    [0.05, 2.048],
    [0.065, 2.077],
  ])
  panel(light, 0.214, [
    [-0.121, 2.162],
    [-0.085, 2.111],
    [0.085, 2.111],
    [0.121, 2.162],
  ])
  for (const side of [-1, 1]) {
    hub(ink, side * 0.18, 2.136, 0.025, 0.089, 0.04)
    hub(red, side * 0.205, 2.136, 0.025, 0.067, 0.016)
    hub(steel, side * 0.215, 2.136, 0.025, 0.037, 0.012)
    panel(
      red,
      0.211,
      [
        [0.091, 2.03],
        [0.153, 2.105],
        [0.159, 2.057],
        [0.106, 2.003],
      ],
      side,
    )
  }
  panel(white, (y) => 0.231 - (y - 2.189) * 0.292, [
    [-0.024, 2.19],
    [0.024, 2.19],
    [0.024, 2.277],
    [-0.024, 2.277],
  ])
  panel(white, (y) => 0.205 - (y - 2.278) * 0.87, [
    [-0.024, 2.277],
    [0.024, 2.277],
    [0.024, 2.348],
    [-0.024, 2.348],
  ])
  return finishGeometry(0, 1.93, 0)
}

function chassis() {
  const { shell, panel, finishGeometry } = builder()
  shell(
    ink,
    [0.937, 0.308, 0.238],
    [1.055, 0.48, 0.32],
    [1.27, 0.344, 0.272],
    [1.622, 0.61, 0.344],
    [1.766, 0.713, 0.31],
    [1.84, 0.48, 0.246],
  )
  shell(wine, [1.39, 0.317, 0.147, 0, -0.155], [1.776, 0.4, 0.19, 0, -0.161], [1.866, 0.28, 0.14, 0, -0.148])
  shell(steel, [1.115, 0.428, 0.299], [1.146, 0.414, 0.31])
  shell(steel, [1.224, 0.36, 0.285], [1.254, 0.36, 0.288])
  shell(steel, [1.292, 0.383, 0.303], [1.325, 0.409, 0.31])
  shell(red, [1.004, 0.181, 0.084, 0, 0.117], [1.105, 0.353, 0.119, 0, 0.128], [1.134, 0.282, 0.11, 0, 0.123])
  shell(wine, [1.305, 0.409, 0.32], [1.517, 0.54, 0.39], [1.749, 0.604, 0.38])
  shell(
    red,
    [1.36, 0.368, 0.311, 0, 0.012],
    [1.508, 0.51, 0.428, 0, 0.004],
    [1.699, 0.659, 0.434],
    [1.819, 0.544, 0.393],
    [1.855, 0.354, 0.313],
  )
  shell(ink, [1.819, 0.276, 0.25], [1.888, 0.196, 0.197], [1.99, 0.172, 0.168])
  for (const side of [-1, 1]) {
    shell(
      red,
      [1.013, 0.093, 0.198, 0.191 * side],
      [1.111, 0.11, 0.26, 0.2 * side],
      [1.148, 0.07, 0.207, 0.192 * side],
    )
    panel(
      scarlet,
      0.222,
      [
        [0, 1.624],
        [0.254, 1.726],
        [0.238, 1.622],
        [0, 1.482],
      ],
      side,
    )
    panel(
      white,
      0.226,
      [
        [0, 1.547],
        [0.247, 1.679],
        [0.235, 1.63],
        [0, 1.486],
      ],
      side,
    )
    panel(
      wine,
      0.221,
      [
        [0, 1.701],
        [0.163, 1.76],
        [0.197, 1.736],
        [0, 1.662],
      ],
      side,
    )
  }
  panel(ink, 0.229, [
    [-0.097, 1.651],
    [0.097, 1.651],
    [0, 1.509],
  ])
  panel(light, 0.231, [
    [-0.052, 1.624],
    [0.052, 1.624],
    [0, 1.552],
  ])
  return finishGeometry(0, 1.053, 0)
}

function arm() {
  const { shell, panel, hub, finishGeometry } = builder()
  hub(ink, 0.366, 1.701, -0.016, 0.124, 0.22)
  shell(
    ink,
    [1.248, 0.13, 0.142, 0.493, -0.024],
    [1.607, 0.189, 0.19, 0.443, -0.035],
    [1.73, 0.16, 0.174, 0.404, -0.01],
  )
  shell(wine, [1.444, 0.174, 0.19, 0.474, -0.031], [1.633, 0.191, 0.219, 0.445, -0.025])
  shell(
    scarlet,
    [1.552, 0.237, 0.26, 0.46, -0.024],
    [1.714, 0.275, 0.308, 0.429, -0.012],
    [1.814, 0.216, 0.255, 0.409, -0.014],
    [1.854, 0.128, 0.189, 0.389, -0.02],
  )
  shell(white, [1.586, 0.252, 0.279, 0.454, -0.024], [1.624, 0.26, 0.292, 0.448, -0.022])
  hub(steel, 0.492, 1.309, -0.026, 0.089, 0.174)
  hub(ink, 0.584, 1.309, -0.026, 0.055, 0.014)
  shell(ink, [0.982, 0.132, 0.152, 0.443, 0.148], [1.294, 0.148, 0.175, 0.494, -0.012])
  shell(
    red,
    [1.046, 0.149, 0.17, 0.462, 0.117],
    [1.206, 0.214, 0.227, 0.491, 0.04],
    [1.291, 0.184, 0.198, 0.494, 0.004],
  )
  panel(scarlet, (y) => 0.208 - (y - 1.046) * 0.298, [
    [0.429, 1.068],
    [0.515, 1.133],
    [0.542, 1.205],
    [0.445, 1.203],
  ])
  shell(
    ink,
    [0.841, 0.137, 0.148, 0.411, 0.19],
    [0.891, 0.164, 0.189, 0.42, 0.18],
    [0.985, 0.157, 0.168, 0.443, 0.143],
    [1.01, 0.126, 0.142, 0.448, 0.141],
  )
  shell(steel, [0.899, 0.103, 0.098, 0.427, 0.232], [0.955, 0.098, 0.119, 0.436, 0.209])
  return finishGeometry(0.383, 1.714, 0)
}

function thigh() {
  const { shell, panel, finishGeometry } = builder()
  shell(
    ink,
    [0.52, 0.167, 0.19, 0.221, 0.019],
    [0.676, 0.207, 0.221, 0.205, -0.008],
    [0.921, 0.237, 0.244, 0.152, -0.021],
    [1.074, 0.165, 0.193, 0.137, 0],
  )
  shell(
    red,
    [0.664, 0.17, 0.226, 0.214, 0.009],
    [0.874, 0.237, 0.276, 0.178, -0.002],
    [0.986, 0.192, 0.216, 0.167, -0.011],
  )
  panel(wine, (y) => 0.126 + (y - 0.664) * 0.07, [
    [0.148, 0.706],
    [0.203, 0.782],
    [0.234, 0.872],
    [0.142, 0.838],
  ])
  return finishGeometry(0.137, 1.053, 0)
}

function shin() {
  const { shell, panel, hub, finishGeometry } = builder()
  hub(steel, 0.221, 0.561, 0.021, 0.101, 0.196)
  shell(
    ink,
    [0.11, 0.139, 0.191, 0.273, -0.048],
    [0.454, 0.181, 0.209, 0.238, -0.013],
    [0.58, 0.166, 0.149, 0.221, 0.048],
  )
  shell(
    red,
    [0.18, 0.138, 0.159, 0.28, -0.01],
    [0.43, 0.211, 0.229, 0.245, 0.005],
    [0.509, 0.174, 0.206, 0.23, 0.021],
  )
  shell(
    wine,
    [0.46, 0.109, 0.087, 0.236, 0.088],
    [0.56, 0.2, 0.116, 0.218, 0.102],
    [0.63, 0.146, 0.079, 0.217, 0.101],
  )
  panel(white, (y) => 0.074 + (y - 0.18) * 0.2, [
    [0.224, 0.277],
    [0.236, 0.309],
    [0.318, 0.309],
    [0.313, 0.277],
  ])
  shell(
    ink,
    [0, 0.23, 0.393, 0.293, 0.023],
    [0.054, 0.232, 0.401, 0.293, 0.023],
    [0.122, 0.213, 0.369, 0.292, 0.009],
    [0.197, 0.176, 0.219, 0.28, -0.032],
  )
  shell(
    steel,
    [0.046, 0.201, 0.153, 0.293, 0.153],
    [0.094, 0.181, 0.13, 0.293, 0.154],
    [0.128, 0.141, 0.089, 0.293, 0.151],
  )
  return finishGeometry(0.221, 0.561, 0.021)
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
    const hit = new THREE.Mesh(geometry, finish)
    hit.scale.x = side
    hit.visible = false
    hit.userData.zone = zone
    hitboxes.push(hit)
    joint.add(mesh, hit)
    parent.add(joint)
    return joint
  }

  const pose = new THREE.Group()
  group.add(pose)
  const body = attach(pose, parts.body, 'body', 0, 1.053, 0)
  const head = attach(body, parts.head, 'head', 0, 0.877, 0)
  const limbs = [-1, 1].map((side) => {
    const arm = attach(body, parts.arm, 'body', side * 0.383, 0.661, 0, side)
    const thigh = attach(pose, parts.thigh, 'leg', side * 0.137, 1.053, 0, side)
    const shin = attach(thigh, parts.shin, 'leg', side * 0.084, -0.492, 0.021, side)
    return { arm, thigh, shin, side }
  })

  const offset = index * 2.39996
  let gait = offset,
    motion = 0
  function update(dt, elapsed, speed = 0, spawn = 1) {
    motion += (THREE.MathUtils.clamp(speed / 2.5, -1, 1) - motion) * (1 - Math.exp(-14 * dt))
    gait += dt * (7 + Math.abs(speed) * 1.9)
    const running = Math.abs(motion)
    const breath = Math.sin(elapsed * 2.45 + offset)
    const sway = Math.sin(gait)
    pose.scale.setScalar(0.01 + 0.99 * (1 - (1 - spawn) ** 3))
    body.position.y = 1.053 + 0.006 * breath - running * (0.037 + 0.017 * Math.cos(2 * gait))
    body.rotation.z = -0.093 * motion
    body.rotation.y = Math.sin(elapsed * 1.35 + offset) * 0.029 - 0.19 * motion
    head.rotation.y = -0.74 * body.rotation.y + Math.sin(elapsed * 0.97 + offset) * 0.076
    head.rotation.z = -0.8 * body.rotation.z
    for (const { arm, thigh, shin, side } of limbs) {
      const lift = running * Math.max(0, Math.cos(gait) * side)
      arm.rotation.x = -0.085 + 0.029 * breath - 0.34 * lift
      arm.rotation.z = side * (0.029 + 0.018 * breath) + 0.23 * motion * sway
      thigh.rotation.z = side * (0.282 * motion * sway - 0.032 * running)
      thigh.rotation.x = -0.18 * running - 0.38 * lift
      shin.rotation.x = 0.38 * running + 0.68 * lift
      shin.rotation.z = -0.62 * thigh.rotation.z
      plantFoot(thigh, shin, side, 0.078 * lift)
    }
  }
  update(0, 0)
  return { group, hitboxes, update }
}
