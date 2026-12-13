import * as T from 'three'
import { createBot } from './bots.js'
import { cloneLocalModel, disposeLocalModel } from './imports.js'
import { lanes, goals } from './training.js'

const baseScale = 0.84
const botHeight = 2.35 * baseScale
const centerLane = 4
const laneEdge = 7.5
const up = new T.Vector3(0, 1, 0)
const front = new T.Vector3(0, 0, 1)
const { clamp, damp, randFloat } = T.MathUtils

// One batch for tapered flakes and sparks, one for soft, expanding dust.
// Per-instance RGBA lets each particle fade independently without extra draws.
function effects(scene, camera) {
  function batch(geometry, count, map = null) {
    const color = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4)
    geometry.setAttribute('color', color.setUsage(T.DynamicDrawUsage))
    const material = new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      map,
    })
    const mesh = new T.InstancedMesh(geometry, material, count)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.count = 0
    scene.add(mesh)
    return mesh
  }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d')
  for (let i = 0; i < 14; i++) {
    const x = 48 + Math.sin(i * 7.3) * 15
    const y = 48 + Math.cos(i * 3.2) * 15
    const grad = ctx.createRadialGradient(x, y, 0, x, y, 20 + (i % 5) * 3)
    grad.addColorStop(0, 'rgba(255,255,255,.48)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 96, 96)
  }
  const dust = batch(new T.PlaneGeometry(), 64, new T.CanvasTexture(canvas))
  const shards = batch(new T.OctahedronGeometry(1), 384)
  dust.renderOrder = 1
  shards.renderOrder = 2
  const ember = [0xff9c34, 0xffed8e, 0xfff4ca, 0xff722e].map((c) => new T.Color(c))
  const flake = [0xf74434, 0xff5842, 0x89effa, 0xff9c40, 0xe73430].map((c) => new T.Color(c))
  const smoke = new T.Color(0x99a7b1)
  const dummy = new T.Object3D()
  const axis = new T.Vector3()
  const particles = []
  const spread = (n) => randFloat(-n, n)

  function burst(point, normal, defeated) {
    // Contact sparks shoot out from the surface. On a defeat, thinner flakes
    // disperse throughout the former silhouette, with more mass at the torso.
    for (let i = 0; i < (defeated ? 39 : 9); i++) {
      const chip = i >= 11
      const p = point.clone()
      const v = new T.Vector3(spread(3), spread(2.4) + 0.9, spread(2.6))
      if (chip) {
        p.copy(defeated)
        p.y += randFloat(0.13, botHeight)
        p.x += spread(p.y < 1.6 ? 0.35 : 0.15)
        p.z += spread(0.15)
        v.multiplyScalar(0.63)
        v.y += randFloat(0.3, 1.8)
      } else {
        v.addScaledVector(normal, randFloat(1.5, 3.8) - Math.min(0, v.dot(normal)))
      }
      const palette = chip ? flake : ember
      particles.push({
        p,
        v,
        chip,
        mesh: shards,
        color: palette[i % palette.length],
        t: 0,
        life: chip ? randFloat(0.25, 0.51) : randFloat(0.11, 0.24),
        width: chip ? randFloat(0.024, 0.052) : randFloat(0.011, 0.021),
        length: randFloat(0.075, 0.2),
        spin: spread(6),
      })
    }
    for (let i = 0; i < (defeated ? 5 : 1); i++) {
      const p = defeated
        ? defeated.clone().setY(randFloat(0.4, 1.7))
        : point.clone().addScaledVector(normal, 0.09)
      particles.push({
        p,
        v: new T.Vector3(spread(0.54), randFloat(0.5, 1.1), spread(0.45)),
        mesh: dust,
        color: smoke,
        t: 0,
        life: randFloat(0.43, 0.73),
        width: defeated ? randFloat(0.72, 1.36) : 0.46,
        spin: spread(3),
      })
    }
  }
  function step(dt) {
    shards.count = dust.count = 0
    for (let i = particles.length - 1; i >= 0; i--) {
      const a = particles[i]
      const { mesh, color } = a
      a.t += dt
      if (a.t >= a.life || a.p.y < -0.02) {
        particles.splice(i, 1)
        continue
      }
      if (mesh.count >= mesh.instanceMatrix.count) continue
      const age = a.t / a.life
      const fade = 1 - age
      let alpha = Math.min(1, fade * 1.8)
      if (mesh === dust) {
        dummy.quaternion.copy(camera.quaternion)
        dummy.rotateZ(a.spin * (1 + a.t * 0.36))
        dummy.scale.setScalar(a.width * (0.36 + age))
        alpha = 0.34 * fade * Math.min(1, age * 6)
      } else {
        a.v.multiplyScalar(Math.exp(-dt * 2.2))
        a.v.y -= (a.chip ? 6 : 10) * dt
        dummy.quaternion.setFromUnitVectors(up, axis.copy(a.v).normalize())
        if (a.chip) dummy.rotateZ(a.spin * (1 + a.t * 3))
        dummy.scale.set(a.width * fade, a.length * (0.28 + 0.72 * fade), a.width * fade * 0.75)
      }
      dummy.position.copy(a.p.addScaledVector(a.v, dt))
      dummy.updateMatrix()
      mesh.setMatrixAt(mesh.count, dummy.matrix)
      mesh.geometry.attributes.color.setXYZW(mesh.count++, color.r, color.g, color.b, alpha)
    }
    for (const mesh of [shards, dust]) {
      if (!mesh.count) continue
      mesh.instanceMatrix.needsUpdate = true
      mesh.geometry.attributes.color.needsUpdate = true
    }
  }
  return {
    burst,
    step,
    clear() {
      particles.length = shards.count = dust.count = 0
    },
  }
}

function surfaces(root) {
  const meshes = []
  root?.traverseVisible((node) => {
    if (node.isMesh && node.material?.visible !== false && node.material?.opacity !== 0) meshes.push(node)
  })
  return meshes
}

export function createField(scene, camera, worldMesh) {
  const ray = new T.Raycaster()
  const center = new T.Vector2()
  const fx = effects(scene, camera)
  const transform = new T.Matrix4()
  const normalMatrix = new T.Matrix3()
  const normal = new T.Vector3()
  function surfaceNormal(hit) {
    const obj = hit.object
    if (hit.instanceId !== undefined && obj.isInstancedMesh) {
      obj.getMatrixAt(hit.instanceId, transform)
      transform.premultiply(obj.matrixWorld)
    } else transform.copy(obj.matrixWorld)
    if (!hit.face) return normal.copy(ray.ray.direction).negate()
    normal.copy(hit.face.normal).applyNormalMatrix(normalMatrix.getNormalMatrix(transform))
    if (normal.dot(ray.ray.direction) > 0) normal.negate()
    return normal
  }

  // Keep the most recent surface contacts in a small ring buffer.
  const marks = new T.InstancedMesh(
    new T.CircleGeometry(0.046, 10),
    new T.MeshBasicMaterial({
      color: 0x0d2031,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    48,
  )
  marks.frustumCulled = false
  marks.count = 0
  scene.add(marks)
  const stamp = new T.Object3D()
  let markIndex = 0
  let map = null,
    mapMeshes = [],
    contact = null

  /** Switch collision surfaces only. The scene owns the map and its resources.
   * Pass null to return to the built-in floor and walls. */
  function setMap(root) {
    map = root ?? null
    mapMeshes = surfaces(map)
    map?.updateMatrixWorld(true)
    markIndex = marks.count = 0
    contact = null
    fx.clear()
  }
  function miss() {
    if (!contact || contact.distance > 49) return
    const n = surfaceNormal(contact)
    stamp.position.copy(contact.point).addScaledVector(n, 0.006)
    stamp.quaternion.setFromUnitVectors(front, n)
    stamp.updateMatrix()
    marks.setMatrixAt(markIndex, stamp.matrix)
    marks.instanceMatrix.needsUpdate = true
    markIndex = (markIndex + 1) % marks.instanceMatrix.count
    marks.count = Math.min(marks.instanceMatrix.count, marks.count + 1)
    fx.burst(stamp.position, n)
  }

  const shadowCanvas = document.createElement('canvas')
  shadowCanvas.width = shadowCanvas.height = 96
  const draw = shadowCanvas.getContext('2d')
  const grad = draw.createRadialGradient(48, 48, 0, 48, 48, 48)
  grad.addColorStop(0, 'rgba(5,16,27,.6)')
  grad.addColorStop(0.35, 'rgba(13,23,28,.36)')
  grad.addColorStop(1, 'rgba(5,16,27,0)')
  draw.fillStyle = grad
  draw.fillRect(0, 0, 96, 96)
  const shadowMat = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shadowCanvas),
    transparent: true,
    depthWrite: false,
  })
  const shadowGeo = new T.PlaneGeometry(2.02, 1.25)
  const bots = lanes.map(([x, z], i) => {
    const stock = createBot(i)
    const shadow = new T.Mesh(shadowGeo, shadowMat)
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = 0.019
    const group = new T.Group()
    group.scale.setScalar(baseScale)
    group.add(stock.group, shadow)
    scene.add(group)
    // Reserve half the available clearance for each neighbour. This bounds
    // even the worst-case sum of both oscillators, regardless of phase.
    let travel = 1.55
    lanes.forEach(([otherX, otherZ], j) => {
      if (i === j || Math.abs(otherZ - z) >= 0.95) return
      travel = Math.min(travel, Math.max(0, (Math.abs(otherX - x) - 0.92) * 0.5))
    })
    const b = { x, z, i, group, stock, travel, age: 1, speed: 0, model: null, hitboxes: stock.hitboxes }
    b.hitboxes.forEach((h) => (h.userData.bot = b))
    return b
  })

  /** Takes ownership of a normalized bot returned by loadLocalModel(file, 'bot').
   * Each lane receives a separately posed clone. Null restores the stock bots.
   * This keeps the active session, locations, contact shadows and health. */
  function setBot(master) {
    const copies = []
    try {
      if (master) for (let i = 0; i < bots.length; i++) copies.push(cloneLocalModel(master))
    } catch (error) {
      copies.forEach(disposeLocalModel)
      throw error
    } finally {
      if (master) disposeLocalModel(master)
    }
    for (const b of bots) {
      if (b.model) disposeLocalModel(b.model)
      b.model = copies[b.i] ?? null
      b.stock.group.visible = !b.model
      if (b.model) {
        b.group.add(b.model)
        b.hitboxes = surfaces(b.model)
        for (const obj of b.hitboxes) obj.userData.bot = b
      } else b.hitboxes = b.stock.hitboxes
      pose(b, 0, 0)
    }
  }

  let mode = 'free',
    single = false
  function turn(b, dir) {
    b.targetSpeed = dir * randFloat(1.85, 3.05)
    b.turnIn = randFloat(0.65, 1.46)
  }
  function reset(next) {
    mode = next
    single = !!goals[mode] || mode === 'time' || mode === 'reflex' || mode === 'drill'
    fx.clear()
    markIndex = marks.count = 0
    contact = null
    bots.forEach((b) => {
      b.group.visible = !single || b.i === centerLane
      b.group.position.set(single && b.i === centerLane ? 0 : b.x, 0, b.z)
      b.hp = 100
      b.timer = 0
      b.age = 1
      b.speed = 0
      if (mode === 'drill') turn(b, Math.random() < 0.5 ? -1 : 1)
    })
    update(0, 0, 0)
  }

  // Keep random targets inside the forward training lane even on narrow screens.
  function halfWidth(z) {
    return (camera.position.z - z) * Math.min(0.62, camera.aspect * 0.45)
  }
  function spawn() {
    const b = bots[centerLane]
    const pos = b.group.position
    let z, x
    const eye = camera.position
    const oldAngle = Math.atan2(pos.x - eye.x, eye.z - pos.z)
    for (let i = 0; i < 12; i++) {
      z = randFloat(-5.1, 1.5)
      const range = Math.min(laneEdge, halfWidth(z))
      const low = clamp(eye.x - range, -laneEdge, laneEdge)
      const high = clamp(eye.x + range, -laneEdge, laneEdge)
      x = randFloat(low, high)
      if (Math.abs(Math.atan2(x - eye.x, eye.z - z) - oldAngle) > 0.13) break
    }
    pos.set(x, 0, z)
    b.group.visible = true
    b.age = 0
    b.hp = 100
    b.speed = 0
    if (mode === 'drill') turn(b, Math.random() < 0.5 ? -1 : 1)
    pose(b, 0, 0)
  }
  function strafe(b, dt) {
    const p = b.group.position
    const range = halfWidth(p.z)
    const low = clamp(camera.position.x - range, -laneEdge, laneEdge)
    const high = clamp(camera.position.x + range, -laneEdge, laneEdge)
    if (high - low < 0.1) {
      b.speed = 0
      p.x = damp(p.x, (high + low) * 0.5, 3, dt)
      return
    }
    const margin = clamp((high - low) / 4, 0, 0.2)
    b.turnIn -= dt
    if (b.turnIn <= 0) turn(b, -Math.sign(b.targetSpeed))
    if (p.x <= low + margin && b.targetSpeed < 0) turn(b, 1)
    else if (p.x >= high - margin && b.targetSpeed > 0) turn(b, -1)
    b.speed = damp(b.speed, b.targetSpeed, 17, dt)
    p.x = clamp(p.x + b.speed * dt, -laneEdge, laneEdge)
  }
  function pose(b, dt, time) {
    const p = b.group.position
    b.group.rotation.y = Math.atan2(camera.position.x - p.x, camera.position.z - p.z)
    const spawn = Math.min(1, b.age * 6.5)
    if (b.model) b.model.scale.setScalar(0.01 + 0.99 * (1 - (1 - spawn) ** 3))
    else b.stock.update(dt, time, b.speed, spawn)
  }
  function update(dt, time, playingTime) {
    fx.step(dt)
    for (const b of bots) {
      if (!b.group.visible) {
        if (single) continue
        b.timer -= dt
        if (b.timer > 0) continue
        b.group.visible = true
        b.hp = 100
        b.age = 0
      }
      b.age += dt
      const p = b.group.position
      if (mode === 'move') {
        const t = playingTime * (1.55 + (b.i % 4) * 0.2)
        const x = b.x + (b.travel / 1.23) * (Math.sin(t + b.i * 1.4) - 0.23 * Math.cos(t * 1.7))
        b.speed = dt ? clamp((x - p.x) / dt, -4.3, 4.3) : 0
        p.x = x
      } else if (mode === 'drill' && playingTime > 0 && dt > 0) strafe(b, dt)
      pose(b, dt, time)
    }
  }
  function cast() {
    camera.updateMatrixWorld()
    ray.setFromCamera(center, camera)
    const hits = []
    for (const b of bots) {
      if (!b.group.visible) continue
      b.group.updateMatrixWorld(true)
      ray.intersectObjects(b.hitboxes, false, hits)
    }
    const hit = hits[0]
    // The stock range has a clear line of sight. Avoid testing its large mesh
    // for each hit. Imported scenery can contain walls in front of the targets.
    contact = null
    if (map) {
      ray.far = hit?.distance ?? 49
      contact = ray.intersectObjects(mapMeshes, false)[0]
      ray.far = Infinity
      if (contact) return
    } else if (!hit && worldMesh) contact = ray.intersectObject(worldMesh, true)[0]
    if (!hit) return
    const b = hit.object.userData.bot
    if (b.model) {
      const ratio = (hit.point.y - b.group.position.y) / (botHeight * b.model.scale.y)
      hit.object.userData.zone = ratio >= 0.81 ? 'head' : ratio < 0.43 ? 'leg' : 'body'
    }
    return hit
  }
  function impact(hit, down) {
    const b = hit.object.userData.bot
    if (down) {
      b.timer = 0.92
      b.group.visible = false
    }
    fx.burst(hit.point, surfaceNormal(hit), down ? b.group.position : null)
  }
  return {
    reset,
    update,
    cast,
    spawn,
    impact,
    miss,
    setBot,
    setMap,
    expire() {
      bots[centerLane].group.visible = false
    },
  }
}
