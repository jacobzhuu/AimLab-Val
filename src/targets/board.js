import { setShotRay } from './shotRay.js'
import { hitDamage, isMelee, meleeReach, rearHit } from '../gameplay/damage.js'
import * as T from 'three'
import { bench, crates, dial, selector, yard } from '../arena/layout.js'
import { aerialModels, carrierModel, updateAircraft } from './outdoorTargets.js'

export const distances = [5, 10, 20, 30, 50]
const tau = Math.PI * 2
const cream = '#fff1e4',
  cyan = '#c0fff5'
function circle(g, x, y, r, fill, stroke, width = 2) {
  g.beginPath()
  g.arc(x, y, r, 0, tau)
  if (fill) {
    g.fillStyle = fill
    g.fill()
  }
  if (stroke) {
    g.strokeStyle = stroke
    g.lineWidth = width
    g.stroke()
  }
}
function screen(parent, x, y, z, w, h, pixels, transparent = false) {
  const canvas = document.createElement('canvas')
  canvas.width = pixels
  canvas.height = Math.round((pixels * h) / w)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const material = new T.MeshBasicMaterial({ map, transparent, depthWrite: !transparent })
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), material)
  mesh.position.set(x, y, z)
  mesh.rotation.y = -Math.PI / 2
  parent.add(mesh)
  const g = canvas.getContext('2d')
  function paint(draw) {
    draw(g, canvas.width, canvas.height)
    map.needsUpdate = true
  }
  return { mesh, paint }
}

function controls(g, w, h, distance, enabled) {
  const grad = g.createLinearGradient(0, 0, w, h)
  grad.addColorStop(0, '#b39286')
  grad.addColorStop(0.52, '#ccab9a')
  grad.addColorStop(1, '#b7978a')
  g.fillStyle = grad
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 260; i++) {
    g.fillStyle = i % 2 ? '#7e5e5311' : '#fff5dc12'
    g.fillRect((i * 73) % w, (i * 157) % h, 3 + (i % 9), 1 + (i % 4))
  }
  const items = [...distances.map((n) => n + '米'), '清除', '机器人']
  g.textBaseline = 'middle'
  g.font = '36px "Microsoft YaHei",sans-serif'
  for (const [j, label] of items.entries()) {
    const y = h * (0.5 + (j - 3) * 0.136),
      x = 93
    g.fillStyle = cream
    g.fillText(label, 167, y)
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        g.fillRect(x + 49 * s, y + 49 * t, -30 * s, 3 * t)
        g.fillRect(x + 49 * s, y + 49 * t, 3 * s, -30 * t)
      }
    if (j === 6 ? enabled : distances[j] === distance) {
      circle(g, x, y, 34, '#9deee733', cyan, 5)
      circle(g, x, y, 8, cream)
      g.fillStyle = cyan
      g.fillRect(x - 2, y - 47, 4, 94)
      g.fillRect(x - 47, y - 2, 94, 4)
    }
  }
}
function groupStats(marks, count, total) {
  let mx = 0,
    my = 0
  for (const p of marks) {
    mx += p.u / marks.length
    my += p.v / marks.length
  }
  let variance = 0
  for (const p of marks) variance += ((p.u - mx) ** 2 + (p.v - my) ** 2) / marks.length
  return {
    points: marks.at(-1)?.points || 0,
    count,
    total,
    mean: count ? total / count : 0,
    spread: Math.round(100 * Math.sqrt(variance)),
  }
}
function spots(g, marks, scale, r) {
  for (const { u, v } of marks) {
    circle(g, 256 + scale * u, 256 - scale * v, r, '#6b4838', '#ffba4d', r * 0.55)
    circle(g, 256 + scale * u, 256 - scale * v, r * 0.45, '#ffe697')
  }
}

function fragments(hall) {
  const batch = new T.InstancedMesh(new T.OctahedronGeometry(), new T.MeshBasicMaterial({ fog: false }), 25)
  batch.frustumCulled = false
  batch.visible = false
  hall.add(batch)
  const scratch = new T.Object3D(),
    center = new T.Vector3()
  let time = 0,
    size = 0
  for (let i = 0; i < batch.count; i++)
    batch.setColorAt(i, new T.Color([0xff855e, 0xff4040, 0xffe17f, 0xffeee8, 0x512d30][i % 5]))
  function start(target) {
    center.copy(target.group.position)
    size = target.width
    time = 0
    batch.visible = true
    update(0)
  }
  function update(dt) {
    if (!batch.visible) return
    time += dt
    if (time > 0.42) {
      batch.visible = false
      return
    }
    for (let j = 0; j < batch.count; j++) {
      const a = j * 2.4,
        s = ((j % 6) + 2) * time * size * 0.56
      scratch.position.copy(center)
      scratch.position.x += s * Math.cos(a)
      scratch.position.y += s * Math.sin(a) + time * 1.9 - 5 * time * time
      scratch.position.z += s * Math.cos(j * 4)
      scratch.rotation.set(a, time * 23 + a, 2 * a)
      const w = size * (1 - time / 0.43) * 0.032
      scratch.scale.set(w, w * (1 + (j % 5)), w)
      scratch.updateMatrix()
      batch.setMatrixAt(j, scratch.matrix)
    }
    batch.instanceMatrix.needsUpdate = true
  }
  return {
    start,
    update,
    clear: () => {
      batch.visible = false
    },
  }
}

export function createBoard(hall, trace, scaleTo) {
  const root = new T.Group()
  hall.add(root)
  const art = hall.userData.jetty || new T.MeshBasicMaterial()
  const { group, bot, face } = carrierModel(root, art)
  const aircraft = aerialModels(root, art)
  const fx = fragments(root)
  const panel = screen(root, selector.x, selector.y, selector.z, selector.w, selector.h, 352)
  const history = screen(root, 15.88, 1.88, 36.38, 1.04, 1.04, 512)
  const impacts = screen(group, 0, 0, 0.009, 2 * dial.radius, 2 * dial.radius, 512, true)
  impacts.mesh.rotation.y = 0
  const label = screen(group, 2.66, 1.84, 0.24, 2.4, 1.8, 384, true)
  label.mesh.rotation.y = 0
  const marks = []
  let distance = 5,
    count = 0,
    total = 0,
    damage = 0,
    combo = 0,
    timeout = 0
  const refresh = () => panel.paint((g, w, h) => controls(g, w, h, distance, bot.group.visible))
  function repaint() {
    history.paint((g) => {
      g.fillStyle = '#574644'
      g.fillRect(0, 0, 512, 512)
      g.fillStyle = '#41302f'
      g.fillRect(14, 14, 484, 484)
      for (const [r, t] of [
        [228, 10],
        [174, 23],
        [109, 30],
      ])
        circle(g, 256, 256, r, null, '#725f59', t)
      circle(g, 256, 256, 55, '#776158')
      g.fillStyle = '#735e55'
      g.fillRect(252, 16, 8, 480)
      g.fillRect(16, 252, 480, 8)
      spots(g, marks, 231, 9)
    })
    impacts.mesh.visible = marks.length > 0
    if (marks.length)
      impacts.paint((g) => {
        g.clearRect(0, 0, 512, 512)
        spots(g, marks, 256, 4)
      })
  }
  function reset() {
    total = count = marks.length = combo = damage = timeout = 0
    label.mesh.visible = false
    repaint()
  }
  function select(row) {
    if (row === 5) reset()
    else if (row === 6) {
      bot.group.visible = !bot.group.visible
      timeout = damage = combo = 0
      label.mesh.visible = false
    } else if (distances[row]) distance = distances[row]
    refresh()
    return { kind: 'control', distance, robot: bot.group.visible }
  }
  let flightTime = 0
  function restart() {
    flightTime = 0
    distance = 5
    bot.group.visible = false
    group.position.x = dial.x
    for (const a of aircraft) {
      a.delay = 0
      a.group.visible = true
    }
    updateAircraft(aircraft, 0, 0)
    fx.clear()
    reset()
    refresh()
  }
  restart()

  const ray = new T.Raycaster(),
    ndc = new T.Vector2()
  const local = new T.Matrix4(),
    origin = new T.Vector3(),
    block = new T.Vector3()
  const blockers = [
    bench,
    ...crates.filter(([, z]) => z > yard.quay).map(([x, z, w, h]) => [x, z, w, w * 0.84 + 0.2, h]),
  ].map(
    ([x, z, w, d, h]) =>
      new T.Box3(new T.Vector3(x - w / 2, 0, z - d / 2), new T.Vector3(x + w / 2, h, z + d / 2)),
  )
  function inYard(camera) {
    if (!hall.visible) return false
    hall.updateWorldMatrix(true, false)
    camera.updateWorldMatrix(true, false)
    local.copy(hall.matrixWorld).invert()
    origin.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(local)
    return origin.x < dial.x && origin.z > yard.wall && origin.z < yard.back + 0.5
  }
  function near(camera) {
    return (
      inYard(camera) && Math.hypot(origin.x - selector.x, origin.y - selector.y, origin.z - selector.z) < 6.85
    )
  }
  function hit(camera, dx = 0, dy = 0, type = 'pulse', split, limit = Infinity) {
    const atDock = inYard(camera)
    if (!atDock && (!hall.visible || origin.y < 7.5 || !trace)) return null
    root.updateWorldMatrix(false, true)
    setShotRay(ray, ndc, camera, dx, dy, split)
    const hits = []
    ray.intersectObjects([panel.mesh, face, history.mesh], false, hits)
    if (bot.group.visible) ray.intersectObjects(bot.hitboxes, false, hits)
    for (const a of aircraft) if (!a.delay) ray.intersectObject(a.group, true, hits)
    const first = hits[0]
    if (!first || first.distance > limit || first.object === history.mesh) return null
    const zone = first.object.userData.zone
    const melee = isMelee(type)
    if (melee && (!zone || first.distance > meleeReach)) return null
    if (melee) first.back = rearHit(ray.ray.origin, bot.group)
    const a = aircraft.find((p) => first.object.parent === p.group)
    if ((!atDock || origin.z < yard.quay - 0.3) && !a) return null
    if (scaleTo && (a || zone)) {
      first.damageScale = scaleTo(ray.ray.origin, ray.ray.direction, first.distance - 0.001, type)
      if (!first.damageScale) return null
    } else {
      if (a && trace?.(ray.ray.origin, ray.ray.direction, first.distance - 0.001)) return null
      const line = ray.ray.applyMatrix4(local)
      for (const b of blockers) {
        if (line.intersectBox(b, block) && block.distanceTo(line.origin) < first.distance) return null
      }
    }
    if (first.object === panel.mesh) {
      const row = Math.round(3 + (0.5 - first.uv.y) / 0.136)
      return select(row)
    }
    if (first.object === face) {
      // Score in metres, independent of the texture atlas sub-rectangle.
      const point = face.worldToLocal(first.point)
      const u = point.x / dial.radius,
        v = point.y / dial.radius
      const points = Math.max(1, 10 - Math.floor(10 * Math.hypot(u, v)))
      marks.push({ u, v, points })
      if (marks.length > 20) marks.shift()
      total += points
      count++
      repaint()
      return groupStats(marks, count, total)
    }
    if (a) {
      a.group.visible = false
      a.delay = 2.5
      fx.start(a)
      return { kind: a.group.name }
    }
    const points = hitDamage(type, zone, first)
    damage += points
    combo++
    timeout = 2
    label.mesh.visible = true
    label.paint((g, w, h) => {
      g.clearRect(0, 0, w, h)
      g.textAlign = 'center'
      g.fillStyle = '#ffffff'
      g.shadowColor = '#43333338'
      g.shadowBlur = 5
      g.font = '122px sans-serif'
      g.fillText(String(damage), w / 2, 109)
      g.font = '102px sans-serif'
      g.fillText('(' + combo + ')', w / 2, 252)
    })
    return {
      kind: 'robot', zone, damage, combo,
      feedback: { hit: true, damage: points, back: first.back, penetrated: first.damageScale < 1 },
    }
  }
  function update(dt, clock) {
    const gap = dial.x + distance - 5 - group.position.x
    group.position.x += T.MathUtils.clamp(gap, -dt * 24, dt * 24)
    if (timeout > 0) {
      timeout = Math.max(0, timeout - dt)
      if (!timeout) {
        label.mesh.visible = false
        damage = combo = 0
      }
    }
    if (bot.group.visible) bot.update(dt, clock, 0, 1, Math.max(0, (timeout - 1.76) / 0.24))
    flightTime += dt
    updateAircraft(aircraft, dt, flightTime)
    fx.update(dt)
  }
  return { hit, near, reset, restart, update }
}
