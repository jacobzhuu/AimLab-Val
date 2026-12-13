import * as T from 'three'

// One surface-bound ribbon batch and one crystal batch for all simultaneous
// contacts, including a full fan. Coordinates in each event are frozen at
// contact, so turning or removing the target cannot pull the effect along.
const capacity = 8,
  samples = 22,
  chips = 15
const { sin, cos, PI, exp, min } = Math
const { smoothstep } = T.MathUtils
const silver = new T.Color(0xf1fcff)
const sea = [new T.Color(0x1742af), new T.Color(0x38a9ff), new T.Color(0xabeaff)]
const mint = [new T.Color(0x13768d), new T.Color(0x33f1d1), new T.Color(0xc2fff4)]

function batch(scene, name, size, triangles, additive) {
  const shape = new T.BufferGeometry()
  const pos = new T.BufferAttribute(new Float32Array(size * 3), 3).setUsage(T.DynamicDrawUsage)
  const tint = new T.BufferAttribute(new Float32Array(size * 4), 4).setUsage(T.DynamicDrawUsage)
  const index = new T.BufferAttribute(new Uint16Array(triangles * 3), 1).setUsage(T.DynamicDrawUsage)
  shape.setAttribute('position', pos)
  shape.setAttribute('color', tint)
  shape.setIndex(index)
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    blending: additive ? T.AdditiveBlending : T.NormalBlending,
  })
  material.forceSinglePass = true
  const mesh = new T.Mesh(shape, material)
  mesh.name = name
  mesh.frustumCulled = mesh.visible = false
  mesh.renderOrder = additive ? 5 : 4
  scene.add(mesh)
  let vertex = 0,
    count = 0
  function add(e, x, y, z, color, alpha) {
    const { center, right, up, normal } = e
    pos.setXYZ(
      vertex,
      center.x + x * right.x + y * up.x + z * normal.x,
      center.y + x * right.y + y * up.y + z * normal.y,
      center.z + x * right.z + y * up.z + z * normal.z,
    )
    tint.setXYZW(vertex, color.r, color.g, color.b, alpha)
    return vertex++
  }
  function triangle(a, b, c) {
    index.setXYZ(count, a, b, c)
    count += 3
  }
  function finish() {
    shape.setDrawRange(0, count)
    mesh.visible = count > 0
    if (count) pos.needsUpdate = tint.needsUpdate = index.needsUpdate = true
    vertex = count = 0
  }
  return { add, triangle, finish }
}

// A swept, tapered ribbon with a narrow white crest and a wider translucent
// skirt. The visible interval trims from the tail as the leading tip travels.
function ribbon(batch, e, branch, arc, fade) {
  const { storm, side, radius, palette } = e
  const sign = branch ? -side : side
  const scale = radius * (storm ? 0.43 + 0.63 * (1 - (1 - arc) ** 3) : branch ? 0.84 : 1)
  const begin = smoothstep(arc, 0.2, 1)
  const end = 0.61 + 0.39 * smoothstep(arc, 0, 0.31)
  const rot = storm ? (branch * PI * 2) / 3 + e.seed + side * arc * 1.25 : sign * (branch ? 0.98 : 0.61)
  const c = cos(rot),
    s = sin(rot)
  for (let j = 0; j <= samples; j++) {
    const t = j / samples,
      u = begin + (end - begin) * t
    let x, y, nx, ny
    if (storm) {
      const a = rot + side * 3.2 * u
      nx = cos(a)
      ny = sin(a)
      x = nx * (0.09 + 0.91 * u)
      y = ny * (0.09 + 0.91 * u)
    } else {
      const k = sign * (1 - 2 * u)
      const bend = 0.17 * k * k
      x = k * c + bend * s
      y = k * s - bend * c
      nx = -s + 0.34 * k * c
      ny = c + 0.34 * k * s
    }
    x *= scale
    y *= scale
    const taper = sin(PI * t) * (0.43 + 0.82 * t)
    const w = scale * (storm ? 0.16 : 0.105) * taper * (1.15 - 0.8 * arc)
    const z = radius * (0.016 + 0.06 * taper + 0.085 * arc)
    const p = batch.add(e, x - nx * w, y - ny * w, z, palette[0], 0)
    batch.add(e, x - nx * w * 0.19, y - ny * w * 0.19, z, palette[1], fade * 0.86)
    batch.add(e, x, y, z, silver, fade)
    batch.add(e, x + nx * w * 0.16, y + ny * w * 0.16, z, palette[2], fade * 0.65)
    batch.add(e, x + nx * w, y + ny * w, z, palette[0], 0)
    if (j)
      for (let k = p; k < p + 4; k++) {
        batch.triangle(k - 5, k, k + 1)
        batch.triangle(k - 5, k + 1, k - 4)
      }
  }
}

// Four side facets around a long axis. A staggered lifetime and tumbling
// edge change the reflected highlight without any per-particle materials.
function scatter(batch, e, i, t) {
  const { storm, radius, palette, side, seed } = e
  const k = sin(i * 13.21 + seed * 3)
  const age = t * (1.18 + 0.18 * k)
  if (age >= 1) return
  const angle = i * 2.39996 + seed + (storm ? side * age * 1.64 : 0)
  const c = cos(angle),
    s = sin(angle)
  const travel = radius * (0.085 + (1 - exp(-3.1 * age)) * (1.03 + 0.38 * k))
  const x = c * travel
  const y = s * travel + radius * age * (storm ? 0.42 : -0.65 * age)
  const z = radius * (0.09 + age * (0.51 + 0.29 * cos(i * 8)))
  const alpha = 1 - smoothstep(age, 0.26, 1)
  const length = radius * (0.095 + 0.05 * cos(i * 7)) * (1 - 0.77 * age)
  const width = radius * (0.025 + 0.008 * k) * alpha
  const a = angle + k * age * 2.2,
    dx = cos(a),
    dy = sin(a)
  const p = batch.add(e, x + length * dx, y + length * dy, z, silver, alpha)
  batch.add(e, x - length * dx, y - length * dy, z, palette[1], alpha)
  for (let j = 0; j < 4; j++) {
    const phase = age * 11 + i + (j * PI) / 2
    const off = width * cos(phase)
    batch.add(e, x - dy * off, y + dx * off, z + width * sin(phase), j === 3 ? silver : palette[j], alpha)
    const q = p + 2 + j,
      next = p + 2 + ((j + 1) % 4)
    batch.triangle(p, q, next)
    batch.triangle(p + 1, next, q)
  }
}

export function createContactFx(scene, camera) {
  const ribbons = batch(
    scene,
    'Wind contact ribbons',
    capacity * 3 * (samples + 1) * 5,
    capacity * 3 * samples * 8,
    true,
  )
  const flakes = batch(scene, 'Sea crystal flecks', capacity * chips * 6, capacity * chips * 8, false)
  const pool = Array.from({ length: capacity }, () => ({
    center: new T.Vector3(),
    right: new T.Vector3(),
    normal: new T.Vector3(),
    up: new T.Vector3(),
    active: false,
  }))
  const mat = new T.Matrix4(),
    normalMatrix = new T.Matrix3(),
    eye = new T.Vector3()
  let cursor = 0
  function update(dt) {
    for (const e of pool) {
      if (!e.active) continue
      e.age += dt
      const t = e.age / e.life
      if (t >= 1) {
        e.active = false
        continue
      }
      const branches = e.storm ? 3 : e.heavy ? 2 : 1
      for (let i = 0; i < branches; i++) {
        const arc = (t - (e.heavy ? i * 0.07 : 0)) / 0.82
        if (arc >= 0 && arc < 1) ribbon(ribbons, e, i, arc, 1 - smoothstep(arc, 0.11, 1))
      }
      const n = e.heavy ? chips : e.storm ? 10 : 8
      for (let i = 0; i < n; i++) scatter(flakes, e, i, t)
    }
    ribbons.finish()
    flakes.finish()
  }
  function play(hit, type, side = 1) {
    if (!hit?.point) return
    const e = pool[cursor++ % capacity]
    e.storm = type === 'storm'
    e.heavy = type === 'heavy'
    e.side = side < 0 ? -1 : 1
    e.seed = cursor * 2.39996
    e.palette = e.storm ? mint : sea
    e.life = e.storm ? 0.29 : e.heavy ? 0.37 : 0.26
    e.age = 0
    e.active = true
    const { point, face, object, instanceId } = hit
    camera.getWorldPosition(eye).sub(point)
    const distance = eye.length()
    // Keep point-blank effects out of the camera and distant ones legible.
    e.radius = e.storm
      ? min(0.52, 0.115 + 0.016 * distance, 0.14 * distance)
      : min(e.heavy ? 0.39 : 0.29, 0.19 * distance)
    const n = e.normal
    if (object && face?.normal) {
      if (instanceId !== undefined && object.isInstancedMesh) {
        object.getMatrixAt(instanceId, mat)
        mat.premultiply(object.matrixWorld)
      } else mat.copy(object.matrixWorld)
      n.copy(face.normal).applyNormalMatrix(normalMatrix.getNormalMatrix(mat))
    } else n.copy(hit.normal || eye).normalize()
    if (n.lengthSq() < 1e-8) n.set(0, 0, 1)
    if (n.dot(eye) < 0) n.negate()
    e.center.copy(point).addScaledVector(n, 0.004)
    e.right.setFromMatrixColumn(camera.matrixWorld, 0).projectOnPlane(n)
    if (e.right.lengthSq() < 1e-6) e.right.setFromMatrixColumn(camera.matrixWorld, 1).cross(n)
    e.right.normalize()
    e.up.crossVectors(n, e.right)
    update(0)
  }
  function clear() {
    for (const e of pool) e.active = false
    cursor = 0
    update(0)
  }
  return { play, update, clear }
}
