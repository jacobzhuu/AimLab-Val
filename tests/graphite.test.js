import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Group, PerspectiveCamera, Scene, Vector3 } from 'three'
import { weapons } from '../src/gameplay/arsenal.js'
import { createPresentation } from '../src/viewmodel/presentation.js'
import { createPoseReturn } from '../src/viewmodel/poseReturn.js'
import { createViewmodel } from '../src/viewmodel/viewmodel.js'
import { createMarker } from '../src/viewmodel/marker.js'
import { poseAge, projectEquip, stowDuration } from '../src/viewmodel/equipMotion.js'
import { reloadCues } from '../src/viewmodel/gestureCues.js'

function rig() {
  const previous = globalThis.document
  const ctx = { fillRect() {}, clearRect() {}, fillText() {}, createRadialGradient: () => ({ addColorStop() {} }) }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  try {
    return createViewmodel()
  } finally {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  }
}

const prop = rig()
function pose(w, motion = {}, scale = 1) {
  prop.update(1 / 60, 0, { slot: w.slot, weaponId: w.id, equipDuration: w.equip, ...motion }, scale)
  prop.group.updateMatrixWorld(true)
  return prop.equipped()[w.slot - 1]
}

test('every store entry has its own cached shell, with only the selected model visible', () => {
  const signatures = new Set()
  const models = new Map()
  for (const w of weapons) {
    const model = pose(w)
    const shown = new Set()
    prop.group.traverseVisible((o) => shown.add(o))
    assert.deepEqual(prop.equipped().filter((item) => shown.has(item)), [model])
    assert.equal(model.name, 'Graphite / ' + w.id)
    let vertices = 0
    model.traverseVisible(({ geometry }) => {
      if (!geometry) return
      vertices += geometry.attributes.position.count
      for (const attr of Object.values(geometry.attributes)) assert.ok(attr.array.every(Number.isFinite))
    })
    const extent = model.children[0].geometry
    extent.computeBoundingBox()
    signatures.add([vertices, extent.boundingBox.min.z, extent.boundingBox.max.x].join('/'))
    assert.ok(vertices > 5000 && vertices < 60000, w.id + ' ' + vertices)
    models.set(w.id, model)
    for (const motion of [{ equipAge: 0.3 }, { inspect: 0.3 }, { reload: 0.4 }, { shotAge: 0.04, recoil: 0.8 }]) {
      assert.equal(pose(w, motion), model)
      model.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
    }
    pose(w, { storm: 1, blades: 5 })
    assert.equal(model.visible, false)
  }
  assert.equal(signatures.size, weapons.length)
  for (const w of weapons) assert.equal(pose(w), models.get(w.id))
})

test('base finishes share one opaque coating with unit normals and texture coordinates', () => {
  const materials = new Set()
  const normal = new Vector3()
  for (const w of weapons) {
    const model = pose(w)
    let meshes = 0
    model.traverseVisible((mesh) => {
      if (!mesh.isMesh) return
      meshes++
      materials.add(mesh.material)
      const { position, normal: n, uv, color } = mesh.geometry.attributes
      for (const attr of [n, uv, color]) assert.equal(attr.count, position.count, w.id)
      let maxError = 0
      for (let i = 0; i < n.count; i++)
        maxError = Math.max(maxError, Math.abs(normal.fromBufferAttribute(n, i).lengthSq() - 1))
      assert.ok(maxError < 0.001, w.id + ' normal error ' + maxError)
    })
    assert.ok(meshes > 0 && meshes <= 3, w.id)
  }
  assert.equal(materials.size, 1)
  const [coat] = materials
  assert.ok(!coat.transparent && coat.vertexColors)
  assert.ok(coat.map.isDataTexture && coat.map.generateMipmaps)
})

test('idle silhouettes retain their own framing without entering the central target area', () => {
  // Measure the visible prop without its gloves. Top and left need not
  // belong to the same surface. Include the Judge arch, the round Ares
  // side panel and the offset Odin grip when comparing to the footage.
  const framing = {
    classic: [606,325], shorty: [570,324], frenzy: [619,313], ghost: [582,319],
    bandit: [596,315], sheriff: [584,301], stinger: [557,303], spectre: [557,298],
    bucky: [533,282], judge: [570,264], bulldog: [556,312], guardian: [538,285],
    phantom: [550,289], vandal: [561,291], warden: [533,256], marshal: [540,245],
    outlaw: [540,262], operator: [543,226], ares: [444,267], odin: [429,297],
  }
  const camera = new PerspectiveCamera(60, 16 / 9, 0.005, 10)
  const point = new Vector3()
  for (const w of weapons) {
    // Use the same field of view as the hand camera and measure on a 960 × 540 frame.
    let left = Infinity, top = Infinity, nearest = Infinity
    pose(w).traverseVisible((mesh) => {
      if (!mesh.isMesh) return
      const p = mesh.geometry.attributes.position
      for (let i = 0; i < p.count; i++) {
        point.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld).project(camera)
        if (Math.abs(point.z) > 1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1) continue
        left = Math.min(left, 480 * (1 + point.x))
        top = Math.min(top, 270 * (1 - point.y))
        nearest = Math.min(nearest, (480 * point.x) ** 2 + (270 * point.y) ** 2)
      }
    })
    const [x, y] = framing[w.id]
    assert.ok(Math.abs(left - x) < 5 && Math.abs(top - y) < 5, w.id + ' ' + [left, top])
    assert.ok(nearest >= 50 ** 2, w.id + ' near reticle')
  }
})

test('both shoulders of the upper silhouette follow the nine recorded portraits', () => {
  // A bounding box misses changes to the slope of the top contour. Slide
  // two lines down from above until each first touches the silhouette.
  // These are their heights at x=480 in the 960 × 540 reference masks
  // (alpha > 125). Neither line touches the gloves in these nine frames.
  const heights = {
    stinger: [243, 341], spectre: [241, 327], bucky: [218, 305],
    judge: [164, 305], bulldog: [238, 345], guardian: [235, 313],
    phantom: [224, 339], ares: [199, 285], odin: [235, 321],
  }
  const camera = new PerspectiveCamera(60, 16 / 9, 0.005, 10)
  const point = new Vector3()
  for (const [id, [a, b]] of Object.entries(heights)) {
    let rising = Infinity, falling = Infinity
    pose(weapons.find(w => w.id === id)).traverseVisible(mesh => {
      if (!mesh.isMesh) return
      const p = mesh.geometry.attributes.position
      for (let i = 0; i < p.count; i++) {
        point.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld).project(camera)
        if (Math.abs(point.z) > 1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1) continue
        const y = 270 * (1 - point.y), offset = 0.35 * 480 * point.x
        rising = Math.min(rising, y - offset)
        falling = Math.min(falling, y + offset)
      }
    })
    assert.ok(Math.abs(rising - a) < 10 && Math.abs(falling - b) < 10, id + ' ' + [rising, falling])
  }
})

test('resting contacts follow the visible body and reset after handoff and inspection', () => {
  const wrist = prop.group.getObjectByName('support wrist')
  const contacts = new Set()
  for (const w of weapons) {
    pose(w)
    const rest = wrist.matrix.clone()
    contacts.add(rest.elements.join(','))
    if (w.id === 'shorty') assert.ok(wrist.position.z < -150)
    else if (w.slot === 2) assert.ok(wrist.position.z > 0, w.id)
    if (w.id === 'odin') assert.ok(wrist.rotation.y < -1.3 && wrist.position.x < -200)
    for (const motion of [{ reload: 0.48 }, { inspect: 0.31 }, { swap: 1 }]) {
      pose(w, motion)
      assert.ok(!wrist.matrix.equals(rest), w.id)
      pose(w)
      assert.ok(wrist.matrix.equals(rest), w.id)
    }
  }
  assert.equal(contacts.size, weapons.length)
})

test('the three optical centres meet the screen centre as the scope mask takes over', () => {
  for (const [id, y, z] of [['marshal', 168, 18], ['outlaw', 153, 43], ['operator', 193, -112]]) {
    const w = weapons.find(entry => entry.id === id)
    const model = pose(w, { ads: 1, sniper: true, optical: 0.99, shotAge: Infinity })
    const centre = new Vector3(0, y, z).applyMatrix4(model.matrixWorld)
    assert.ok(Math.hypot(centre.x, centre.y) < 1e-6 && centre.z < 0, id)
  }
})

test('shallow undersides and the two curved profiles remain distinct in inspection', () => {
  function bounds(id) {
    const w = weapons.find((entry) => entry.id === id)
    const insert = pose(w, { inspect: 0.31 }).getObjectByName('Power cell')
    insert.geometry.computeBoundingBox()
    return insert.geometry.boundingBox.clone().applyMatrix4(insert.matrix)
  }
  for (const id of ['marshal', 'bucky', 'outlaw']) assert.ok(bounds(id).min.y > -100, id)
  assert.ok(bounds('vandal').min.z < bounds('phantom').min.z - 25)
})

test('centred zoom keeps all projected vertices below the reticle across hand camera aspect ratios', () => {
  const point = new Vector3()
  for (const aspect of [16 / 9, 4 / 3, 9 / 16]) {
    const scale = Math.min(1.7, Math.max(1, 1.52 / aspect))
    const fov = 360 / Math.PI * Math.atan(Math.tan(Math.PI / 6) * scale)
    const camera = new PerspectiveCamera(fov, aspect, 0.005, 10)
    for (const w of weapons.filter((entry) => entry.zoom > 1)) {
      for (const shotAge of [0.01, Infinity]) {
        pose(w, { ads: 1, shotAge, recoil: shotAge < 1 ? 0.93 : 0 }, scale)
        let clearance = Infinity
        prop.group.traverseVisible((mesh) => {
          if (!mesh.isMesh) return
          const p = mesh.geometry.attributes.position
          for (let i = 0; i < p.count; i++) {
            point.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld).project(camera)
            if (Math.abs(point.z) <= 1 && Math.abs(point.x) <= 1)
              clearance = Math.min(clearance, -point.y / 2)
          }
        })
        const lowerEdge = w.id === 'warden' ? 0.207 : 0.074
        assert.ok(clearance > lowerEdge - 0.011 && clearance < lowerEdge + 0.006, w.id + ' ' + clearance)
      }
    }
  }
})

test('drawing and reload beats follow the actual duration up to input readiness', () => {
  for (const w of weapons) {
    const m = { slot: w.slot, equipAge: 0, equipDuration: w.equip }
    const cues = []
    const cue = (name) => cues.push(name)
    for (let t = 0; t < w.equip + 1 / 30; t += 1 / 30) projectEquip(m, Math.max(0, w.equip - t), cue)
    assert.equal(m.equipAge, Infinity)
    m.equipAge = stowDuration
    assert.equal(poseAge(m), stowDuration)
    m.equipAge = w.equip
    assert.ok(Math.abs(poseAge(m) - (w.slot === 1 ? 1 : 0.75)) < 1e-9)
    for (let t = 0; t < w.refill; t += 1 / 30) reloadCues(w.slot, t, t + 1 / 30, cue, w.refill)
    assert.deepEqual(cues, [
      'equipLift', 'equipSnap', 'equipSettle', 'reloadLift', 'reloadTurn', 'reloadSnap', 'reloadReturn',
    ], w.id)
  }
})

test('imports and legacy finishes stay with the original pair, even when a drop precedes a draw', () => {
  const scene = new Scene()
  const marker = createMarker(scene, prop)
  const alias = { vandal: 'Garnet', classic: 'Solstice' }
  for (const [id, name] of Object.entries(alias)) {
    const w = weapons.find((entry) => entry.id === id)
    const role = w.slot === 1 ? 'prop' : 'side'
    assert.equal(pose(w, { legacySkin: true }).name, name)
    const imported = new Group()
    prop.setCustom(imported, role)
    assert.equal(pose(w), imported)
    const alt = weapons.find((entry) => entry.id !== id && entry.slot === w.slot)
    assert.ok(marker.put(w.slot, new Vector3(), 0, 0, alt.id))
    const held = pose(alt, { legacySkin: true })
    assert.equal(prop.gallery()[w.slot - 1], imported)
    const dropped = scene.getObjectByName(held.name)
    assert.equal(dropped.children[0].geometry, held.children[0].geometry)
    assert.notEqual(held, dropped)
    assert.notEqual(held, imported)
    prop.setCustom(null, role)
    assert.equal(pose(w).name, 'Graphite / ' + id)
    marker.collect(w.slot)
  }
})

test('dropping mid-handoff keeps the moving insert attached to the floor copy', () => {
  const scene = new Scene()
  const marker = createMarker(scene, prop)
  for (const w of weapons) {
    const model = pose(w)
    const name = w.slot === 1 ? 'Power cell' : 'Badge'
    const insert = model.getObjectByName(name)
    const rest = insert.position.clone()
    pose(w, { reload: w.slot === 1 ? 0.36 : 0.45 })
    const carrying = insert.position.clone()
    assert.ok(carrying.distanceTo(rest) > 100, w.id)
    marker.put(w.slot, new Vector3(), 0, 0, w.id)
    assert.deepEqual(scene.getObjectByName(name).position, rest)
    assert.deepEqual(insert.position, carrying)
    marker.reset()
    assert.equal(scene.getObjectByName(name), undefined)
  }
})

test('reusing a drop at a new position does not displace the floor model', () => {
  const scene = new Scene()
  const marker = createMarker(scene, prop)
  for (const w of weapons) {
    pose(w)
    marker.put(w.slot, new Vector3(12, 3, -47), 1.34, 1.7, w.id)
    scene.updateMatrixWorld(true)
    marker.collect(w.slot)
    marker.put(w.slot, new Vector3(1, 1.66, 3), 0, 0, w.id)
    scene.updateMatrixWorld(true)
    const model = scene.getObjectByName('Graphite / ' + w.id)
    const bounds = new Box3().setFromObject(model)
    const center = bounds.getCenter(new Vector3())
    assert.ok(Math.abs(center.x - 1) < 1e-6 && Math.abs(center.z - 2.69) < 1e-6, w.id)
    assert.ok(Math.abs(bounds.min.y - 0.035) < 1e-6, w.id)
    marker.reset()
  }
})

function frameAt(w) {
  const project = createPresentation(), settle = createPoseReturn(prop)
  return (time, action, seek = false) => {
    const m = { slot: w.slot, weaponId: w.id, equipDuration: w.equip, ...action }
    const state = project(m, time)
    prop.update(0, time, m)
    settle(state, time, seek)
    prop.group.updateMatrixWorld(true)
    const values = []
    prop.group.traverseVisible(node => {
      if (node.isGroup || node === prop.activeShell().cell) values.push(...node.matrixWorld.elements)
      if (node.morphTargetInfluences) values.push(...node.morphTargetInfluences)
    })
    return values
  }
}

function samePose(a, b, id) {
  assert.equal(a.length, b.length, id)
  for (let i = 0; i < a.length; i++) assert.ok(Math.abs(a[i] - b[i]) < 1e-6, id + ' matrix entry ' + i)
}

test('an interrupted gesture starts at the last displayed hands, sleeves, fingers and shell, then settles', () => {
  const lead = prop.group.getObjectByName('lead wrist')
  const support = prop.group.getObjectByName('support wrist')
  for (const w of weapons) {
    const sample = frameAt(w)
    for (const interrupted of [{ inspect: .32 }, { inspect: .72 }, { reload: .42 }]) {
      const reference = sample(0, interrupted, true)
      const shape = prop.activeShell()
      const art = shape.model.children[0].material.map
      const start = sample(.016, {})
      samePose(reference, start, w.id)
      const between = sample(.08, {})
      const end = sample(.16, {})
      assert.notDeepEqual(start, between)
      assert.notDeepEqual(between, end)
      samePose(end, sample(.16, {}, true), w.id)
      assert.equal(shape, prop.activeShell())
      assert.equal(art, prop.activeShell().model.children[0].material.map)
      assert.equal(lead, prop.group.getObjectByName('lead wrist'))
      assert.equal(support, prop.group.getObjectByName('support wrist'))
    }
  }
})

test('reverse preview seeks and consecutive interruptions never reuse stale animation poses', () => {
  for (const w of weapons) {
    const sample = frameAt(w)
    const exact = sample(.32, { inspect: .32 }, true)
    sample(.72, { inspect: .72 })
    samePose(sample(.32, { inspect: .32 }, true), exact, w.id)
    sample(.34, { reload: .01 })
    const midway = sample(.39, { reload: .06 })
    samePose(sample(.41, { inspect: .001 }), midway, w.id)
    const settled = sample(.56, { inspect: .15 })
    samePose(sample(.56, { inspect: .15 }, true), settled, w.id)
  }
})

test('compact handoffs transfer continuously across both contact points', () => {
  for (const w of weapons.filter(w => w.slot === 2)) {
    for (const t of [.29, .61 / 1.75, .35, .57, 1.01 / 1.75, .64]) {
      pose(w, { reload: t - 1e-6 })
      const cell = prop.activeShell().cell
      const before = cell.position.clone(), angle = cell.quaternion.clone()
      pose(w, { reload: t + 1e-6 })
      assert.ok(before.distanceTo(cell.position) < .1, w.id)
      assert.ok(angle.angleTo(cell.quaternion) < .001, w.id)
    }
  }
})
