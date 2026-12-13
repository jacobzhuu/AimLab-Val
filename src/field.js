import * as T from 'three'
import { createBot } from './bots.js'
import { lanes } from './training.js'

function effects(scene) {
  const mesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), 256)
  mesh.frustumCulled = false
  mesh.count = 0
  scene.add(mesh)
  const dummy = new T.Object3D()
  const particles = []
  const rnd = () => Math.random() - 0.5
  function burst(point, down) {
    for (let j = 0; j < (down ? 39 : 9); j++) {
      const color = new T.Color([0xffcf40, 0xff7336, 0x67fafa, 0xfffae0, 0xff5145][j % 5])
      const p = point.clone()
      if (down) {
        p.x += rnd() * 0.8
        p.y += rnd() * 1.6
        p.z += rnd() * 0.36
      }
      particles.push({
        p,
        v: new T.Vector3(rnd() * 5, 1 + Math.random() * 3, rnd() * 5 + 1),
        t: 0,
        size: Math.random() * (down ? 0.12 : 0.05) + 0.025,
        life: Math.random() * 0.19 + (down ? 0.31 : 0.09),
        color,
      })
    }
  }
  function step(dt) {
    let count = 0
    for (let i = particles.length - 1; i >= 0; i--) {
      const a = particles[i]
      a.t += dt
      if (a.t > a.life || a.p.y < 0) {
        particles.splice(i, 1)
        continue
      }
      if (count >= mesh.instanceMatrix.count) continue
      a.v.y -= 11 * dt
      a.p.addScaledVector(a.v, dt)
      dummy.position.copy(a.p)
      dummy.rotation.set(a.t * 13, i + a.t * 8, a.t * 10)
      const r = a.size * (1 - a.t / a.life)
      dummy.scale.set(r, 1.5 * r, r)
      dummy.updateMatrix()
      mesh.setMatrixAt(count, dummy.matrix)
      mesh.setColorAt(count++, a.color)
    }
    mesh.count = count
    if (count) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor.needsUpdate = true
    }
  }
  return {
    burst,
    step,
    clear() {
      particles.length = mesh.count = 0
    },
  }
}

export function createField(scene, camera, worldMesh) {
  // Keep the most recent surface contacts in a small ring buffer.
  const marks = new T.InstancedMesh(
    new T.CircleGeometry(0.058, 9),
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
  function miss() {
    const contact = ray.intersectObject(worldMesh, false)[0]
    if (!contact || contact.distance > 49) return
    const normal = contact.face.normal
    stamp.position.copy(contact.point).addScaledVector(normal, 0.008)
    stamp.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), normal)
    stamp.updateMatrix()
    marks.setMatrixAt(markIndex, stamp.matrix)
    marks.instanceMatrix.needsUpdate = true
    markIndex = (markIndex + 1) % marks.instanceMatrix.count
    marks.count = Math.min(marks.instanceMatrix.count, marks.count + 1)
    fx.burst(stamp.position, false)
  }
  const ray = new T.Raycaster()
  const center = new T.Vector2()
  const fx = effects(scene)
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
    const b = createBot(i)
    const shadow = new T.Mesh(shadowGeo, shadowMat)
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = 0.015
    b.group.add(shadow)
    scene.add(b.group)
    Object.assign(b, { x, z, i })
    b.hitboxes.forEach((h) => (h.userData.bot = b))
    return b
  })
  let mode = 'free',
    single = false
  function reset(next) {
    mode = next
    single = mode === 'time' || mode === 'reflex'
    fx.clear()
    markIndex = marks.count = 0
    bots.forEach((b) => {
      const visible = !single || b.i === 4
      b.group.visible = visible
      b.group.position.set(b.x, 0, b.z)
      b.hp = 100
      b.timer = 0
      b.age = 1
      b.speed = 0
    })
    update(0, 0, 0)
  }
  function spawn() {
    const b = bots[4]
    const pos = b.group.position
    let z, x
    for (let i = 0; i < 12; i++) {
      z = -15 + Math.random() * 16
      const range = Math.min(9, (camera.position.z - z) * Math.min(0.62, camera.aspect * 0.45))
      x = T.MathUtils.clamp(camera.position.x + range * (2 * Math.random() - 1), -9, 9)
      const oldAngle = Math.atan2(pos.x - camera.position.x, camera.position.z - pos.z)
      if (Math.abs(Math.atan2(x - camera.position.x, camera.position.z - z) - oldAngle) > 0.13) break
    }
    pos.set(x, 0, z)
    b.group.visible = true
    b.age = 0
    b.hp = 100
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
        const x = b.x + 1.42 * (Math.sin(t + b.i * 1.4) - 0.23 * Math.cos(t * 1.7))
        b.speed = dt ? T.MathUtils.clamp((x - p.x) / dt, -4.3, 4.3) : 0
        p.x = x
      }
      b.group.rotation.y = Math.atan2(camera.position.x - p.x, camera.position.z - p.z)
      b.update(dt, time, b.speed, Math.min(1, b.age * 6.5))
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
    return hits[0]
  }
  function impact(hit, down) {
    const b = hit.object.userData.bot
    if (down) {
      b.timer = 0.92
      b.group.visible = false
      fx.burst(b.group.position.clone().setY(1.1), true)
    } else fx.burst(hit.point, false)
  }
  return {
    reset,
    update,
    cast,
    spawn,
    impact,
    miss,
    expire() {
      bots[4].group.visible = false
    },
  }
}
