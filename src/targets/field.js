import { setShotRay } from './shotRay.js'
import { isMelee, rearHit } from '../gameplay/damage.js'
import { coverScale } from '../gameplay/cover.js'
import { startView } from '../arena/layout.js'
import * as T from 'three'
import { createContactFx, createBreakFx } from './contactFx.js'
import { batchBots, createBot } from './bots.js'
import { cloneLocalModel, disposeLocalModel } from '../imports.js'
import { lanes, goals } from '../gameplay/training.js'
import { deskCommand } from '../arena/panels.js'

// The visor sits 2.17 model units above the soles. Match the eye plane
// without lifting the feet or moving the camera when changing target count.
const baseScale = 1.66 / 2.17
const botHeight = 2.35 * baseScale
const centerLane = 4
const laneEdge = 7.5
const up = new T.Vector3(0, 1, 0)
const front = new T.Vector3(0, 0, 1)
const { clamp, damp, randFloat } = T.MathUtils

// One batch for tapered flakes and sparks, one for soft, expanding dust.
// Per-instance RGBA lets each particle fade independently without extra draws.
function effects(scene, camera) {
  const breaks = createBreakFx(scene, camera)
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
  const smoke = new T.Color(0x99a7b1)
  const dummy = new T.Object3D()
  const axis = new T.Vector3()
  const particles = []
  const spread = (n) => randFloat(-n, n)

  function burst(point, normal) {
    for (let i = 0; i < 9; i++) {
      const v = new T.Vector3(spread(3), spread(2.4) + 0.9, spread(2.6))
      v.addScaledVector(normal, randFloat(1.5, 3.8) - Math.min(0, v.dot(normal)))
      particles.push({
        p: point.clone(),
        v,
        mesh: shards,
        color: ember[i % ember.length],
        t: 0,
        life: randFloat(0.11, 0.24),
        width: randFloat(0.011, 0.021),
        length: randFloat(0.075, 0.2),
      })
    }
    particles.push({
      p: point.clone().addScaledVector(normal, 0.09),
      v: new T.Vector3(spread(0.54), randFloat(0.5, 1.1), spread(0.45)),
      mesh: dust,
      color: smoke,
      t: 0,
      life: randFloat(0.43, 0.73),
      width: 0.46,
      spin: spread(3),
    })
  }
  function step(dt) {
    breaks.update(dt)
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
        a.v.y -= 10 * dt
        dummy.quaternion.setFromUnitVectors(up, axis.copy(a.v).normalize())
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
    defeat: breaks.play,
    step,
    clear() {
      breaks.clear()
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

// The hall batches thousands of adjacent triangles into a few draw calls.
// Keep those batches intact on the GPU. Lightweight views of the same buffers
// let Three reject distant chunks with a sphere check when testing occlusion.
function hallSurfaces(root) {
  root?.updateWorldMatrix(true, true)
  const chunks = []
  const point = new T.Vector3()
  const chunkSize = 128 * 3
  for (const mesh of surfaces(root)) {
    const { geometry, material } = mesh
    if (material.transparent && !material.depthWrite) continue // light shafts and decals
    const pos = geometry.attributes.position
    if (!pos) continue
    const index = geometry.index
    const count = index?.count ?? pos.count
    if (count < chunkSize * 2 || mesh.isInstancedMesh || Array.isArray(material)) {
      chunks.push(mesh)
      continue
    }
    const { start, count: length } = geometry.drawRange
    const limit = Math.min(count, start + length)
    for (let i = start; i < limit; i += chunkSize) {
      const end = Math.min(i + chunkSize, limit)
      const part = new T.BufferGeometry()
      part.setAttribute('position', pos)
      part.setIndex(index)
      part.userData = geometry.userData
      part.setDrawRange(i, end - i)
      part.boundingBox = new T.Box3()
      for (let k = i; k < end; k++)
        part.boundingBox.expandByPoint(point.fromBufferAttribute(pos, index ? index.getX(k) : k))
      part.boundingSphere = part.boundingBox.getBoundingSphere(new T.Sphere())
      const proxy = new T.Mesh(part, material)
      proxy.matrixWorld = mesh.matrixWorld
      chunks.push(proxy)
    }
  }
  return chunks
}

export function createField(scene, camera, worldMesh) {
  const ray = new T.Raycaster()
  const center = new T.Vector2()
  const hallMeshes = hallSurfaces(worldMesh)
  const fx = effects(scene, camera)
  const seaFx = createContactFx(scene, camera)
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
    seaFx.clear()
  }
  function miss(type, side) {
    if (!contact || contact.distance > 50) return
    if (type) return seaFx.play(contact, type, side)
    const n = surfaceNormal(contact)
    // Keep the readout legible after repeated impacts.
    if (!map && contact.object.userData.rangeConsole) return fx.burst(contact.point, n)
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
  const bots = lanes.map((_, i) => {
    const stock = createBot(i, true)
    const shadow = new T.Mesh(shadowGeo, shadowMat)
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = 0.019
    const group = new T.Group()
    group.scale.setScalar(baseScale)
    group.add(stock.group, shadow)
    scene.add(group)
    const b = { i, group, stock, age: 1, speed: 0, model: null, hitboxes: stock.hitboxes }
    b.hitboxes.forEach((h) => (h.userData.bot = b))
    return b
  })
  batchBots(scene, bots)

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

  let active = [],
    single = false,
    moving = false
  const fiveLanes = [
    [-5.6, -3.5],
    [-2.28, -0.6],
    [0, -3.9],
    [2.28, -0.6],
    [5.6, -3.5],
  ]

  function reset(mode, { count = 5, strafe = false } = {}) {
    single = !!goals[mode] || mode === 'time' || mode === 'reflex' || mode === 'drill'
    moving = mode === 'move' || mode === 'drill' || strafe
    const layout = single || count === 1 ? [fiveLanes[2]] : count === 10 ? lanes : fiveLanes
    active = layout.length === 1 ? [bots[centerLane]] : bots.slice(0, layout.length)
    fx.clear()
    seaFx.clear()
    markIndex = marks.count = 0
    contact = null
    for (const b of bots) b.group.visible = false
    active.forEach((b, i) => {
      const [x, z] = layout[i]
      b.appeared = b.group.visible = true
      b.group.position.set(x, 0, z)
      // Keep a stable front while the player walks around the target.
      b.group.rotation.y = single
        ? Math.atan2(camera.position.x - x, camera.position.z - z)
        : Math.atan2(-x, startView.z - z)
      b.hp = 100
      b.timer = b.speed = b.flinch = 0
      b.pace = 2
      b.age = 1
      // Split the gap between neighbouring starting positions. Include
      // temporarily hidden neighbours so a respawn never crosses another bot.
      b.min = Math.max(-laneEdge, x - 2.15)
      b.max = Math.min(laneEdge, x + 2.15)
      for (const [otherX, otherZ] of layout) {
        if (Math.abs(otherZ - z) >= 0.95 || x === otherX) continue
        const mid = (x + otherX) * 0.5
        if (otherX < x) b.min = Math.max(b.min, mid + 0.43)
        else b.max = Math.min(b.max, mid - 0.43)
      }
      if (active.length === 1) {
        b.min = -laneEdge
        b.max = laneEdge
      }
      b.rest = single ? 0 : randFloat(0, 0.32)
      b.goal = x
    })
    // Starting or restarting from the lanes must not push the player
    // out of a bot that just appeared at the old default spawn.
    for (const b of active) {
      const { x, z } = b.group.position
      if (Math.hypot(camera.position.x - x, camera.position.z - z) >= 0.7) continue
      if (single) spawn()
      else b.group.visible = false
    }
    update(0, 0, 0)
  }

  // Restrict front-on challenges to the visible width of a narrow display.
  // From either flank, keep the full depth of the range in play.
  function laneSpan(z) {
    const eye = camera.position
    if (eye.z < 7.19 || Math.abs(eye.x) >= laneEdge) return [-laneEdge, laneEdge]
    const range = Math.min(laneEdge, (eye.z - z) * Math.min(0.62, camera.aspect * 0.45))
    return [Math.max(eye.x - range, -laneEdge), Math.min(eye.x + range, laneEdge)]
  }
  function spawn() {
    if (!single) return
    const b = bots[centerLane]
    const pos = b.group.position
    const eye = camera.position
    const oldAngle = Math.atan2(pos.x - eye.x, eye.z - pos.z)
    // A fallback on the opposite side also handles a string of samples
    // directly under the player, or a view across the angle wrap at ±π.
    let z = -3.9
    const [left, right] = laneSpan(z)
    let x = eye.x < 0 ? right : left
    for (let i = 0; i < 12; i++) {
      const nextZ = randFloat(-5.1, 1.5)
      const nextX = randFloat(...laneSpan(nextZ))
      if (Math.hypot(eye.x - nextX, eye.z - nextZ) < 1) continue
      x = nextX
      z = nextZ
      const delta = Math.atan2(x - eye.x, eye.z - z) - oldAngle
      if (Math.cos(delta) < Math.cos(0.13)) break
    }
    pos.set(x, 0, z)
    b.group.rotation.y = Math.atan2(eye.x - x, eye.z - z)
    b.appeared = b.group.visible = true
    b.hp = 100
    b.age = b.rest = b.speed = b.flinch = 0
    b.goal = x
    pose(b, 0, 0)
  }

  // Independent, eased changes of direction with short holds at each end.
  function strafe(b, dt) {
    const p = b.group.position
    let low = b.min,
      high = b.max
    if (single) {
      const [left, right] = laneSpan(p.z)
      low = Math.max(low, left)
      high = Math.min(high, right)
    }
    // Keep the bot out of the player's collision cylinder during free roam.
    const dz = p.z - camera.position.z
    if (Math.abs(dz) < 0.7) {
      const space = Math.sqrt(0.49 - dz * dz)
      if (p.x < camera.position.x) high = Math.min(high, camera.position.x - space)
      else low = Math.max(low, camera.position.x + space)
    }
    if (low >= high) {
      b.speed = 0
      return
    }
    const old = p.x
    b.goal = clamp(b.goal, low, high)
    if (b.rest > 0) {
      b.rest -= dt
      b.speed = 0
      return
    }
    if (Math.abs(b.goal - old) < 0.01) {
      const right = high - old,
        left = old - low
      const dir = right < 0.4 ? -1 : left < 0.4 ? 1 : Math.random() < right / (left + right) ? 1 : -1
      const room = dir > 0 ? right : left
      b.goal = clamp(old + dir * Math.min(room * randFloat(0.67, 1), randFloat(1.3, 4.3)), low, high)
      b.pace = randFloat(1.6, 3.05)
    }
    const remaining = b.goal - old
    const desired = Math.sign(remaining) * Math.min(b.pace, Math.sqrt(23 * Math.abs(remaining)))
    b.speed = damp(b.speed, desired, 19, dt)
    if (Math.abs(remaining) <= Math.max(Math.abs(b.speed * dt), 0.01)) {
      p.x = b.goal
      b.speed = 0
      b.rest = randFloat(0.095, 0.52)
    } else p.x = clamp(old + b.speed * dt, Math.min(low, old), Math.max(high, old))
  }
  function pose(b, dt, time) {
    // Timed targets must be full-width on the very first hittable frame.
    // Reserve the materialisation effect for untimed practice.
    const spawn = single ? 1 : Math.min(1, b.age * 8)
    if (b.model) b.model.scale.set(0.1 + 0.9 * (1 - (1 - spawn) ** 3), 1, 1)
    else b.stock.update(dt, time, b.speed, spawn, b.flinch)
  }
  function update(dt, time, playingTime) {
    fx.step(dt)
    seaFx.update(dt)
    for (const b of active) {
      if (!b.group.visible) {
        if (single) continue
        b.timer -= dt
        if (b.timer > 0) continue
        const p = b.group.position
        if (Math.hypot(camera.position.x - p.x, camera.position.z - p.z) < 0.7) continue
        b.appeared = b.group.visible = true
        b.hp = 100
        b.age = b.speed = b.flinch = 0
      }
      b.age += dt
      b.flinch = Math.max(0, b.flinch - dt * 6)
      if (moving && playingTime > 0 && dt > 0) strafe(b, dt)
      pose(b, dt, time)
    }
  }
  // Consume only the arrivals that survive to the displayed frame. Several
  // simulation steps (or an entire formation reset) can precede one render.
  function takeSpawnCue() {
    let count = 0,
      pan = 0,
      level = 0
    for (const b of active) {
      if (!b.appeared) continue
      b.appeared = false
      if (!b.group.visible) continue
      const p = b.group.position
      const dx = p.x - camera.position.x
      const dz = p.z - camera.position.z
      const distance = Math.max(1, Math.hypot(dx, dz))
      const yaw = camera.rotation.y
      pan += (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / distance
      level = Math.max(level, Math.min(1, 14 / distance))
      count++
    }
    if (count) return { pan: pan / count, level }
  }
  function obstacles() {
    const points = []
    for (const { group } of active) {
      if (group.visible) points.push([group.position.x, group.position.z])
    }
    return points
  }
  const smokeRay = new T.Raycaster()
  function trace(origin, direction, distance) {
    smokeRay.set(origin, direction)
    smokeRay.far = distance
    return smokeRay.intersectObjects(map ? mapMeshes : hallMeshes, false)[0]
  }
  function scaleTo(origin, direction, distance, type) {
    ray.set(origin, direction)
    ray.far = distance
    const contacts = ray.intersectObjects(map ? mapMeshes : hallMeshes, false)
    ray.far = Infinity
    return coverScale(ray.ray, contacts, map ? null : type, distance)
  }
  function cast(dx = 0, dy = 0, maxDistance = 50, type, split) {
    ray.far = maxDistance
    camera.updateMatrixWorld()
    setShotRay(ray, center, camera, dx, dy, split)
    const hits = []
    for (const b of active) {
      if (!b.group.visible) continue
      b.group.updateMatrixWorld(true)
      ray.intersectObjects(b.hitboxes, false, hits)
    }
    const hit = hits[0]
    ray.far = hit?.distance ?? maxDistance
    const contacts = ray.intersectObjects(map ? mapMeshes : hallMeshes, false)
    contact = contacts[0]
    ray.far = Infinity
    if (!hit) return
    hit.damageScale = coverScale(ray.ray, contacts, map ? null : type, hit.distance)
    if (!hit.damageScale) return
    const b = hit.object.userData.bot
    if (isMelee(type)) hit.back = rearHit(ray.ray.origin, b.group)
    if (b.model) {
      const ratio = (hit.point.y - b.group.position.y) / botHeight
      hit.object.userData.zone = ratio >= 0.81 ? 'head' : ratio < 0.43 ? 'leg' : 'body'
    }
    return hit
  }
  function impact(hit, down, type, side) {
    const b = hit.object.userData.bot
    if (down) {
      b.timer = 0.92
      b.group.visible = false
    } else b.flinch = 1
    if (hit.damageScale < 1) miss()
    if (type) seaFx.play(hit, type, side)
    if (down) {
      const head = !isMelee(type) && hit.object.userData.zone === 'head'
      fx.defeat(hit.point, b.group.position, head)
    } else if (!type) fx.burst(hit.point, surfaceNormal(hit))
  }
  return {
    reset,
    update,
    obstacles,
    takeSpawnCue,
    trace,
    scaleTo,
    cast,
    blocked: () => !!contact,
    deskCommand: () => (map ? undefined : deskCommand(contact)),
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
