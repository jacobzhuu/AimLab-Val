import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { castTimes } from '../src/gameplay/controller.js'
import { createViewmodel } from '../src/viewmodel/viewmodel.js'
import { skyHands, castDrop } from '../src/viewmodel/skyKit.js'

function createRig() {
  const previous = globalThis.document
  const context = {
    fillRect() {},
    clearRect() {},
    fillText() {},
    createRadialGradient: () => ({ addColorStop() {} }),
  }
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  try {
    const prop = createViewmodel()
    const find = (name) => prop.group.getObjectByName(name)
    return {
      find,
      pose(m, time = 0.4) {
        prop.update(1 / 120, time, m)
        prop.group.updateMatrixWorld(true)
        const visible = new Set()
        prop.group.traverseVisible((node) => {
          visible.add(node)
          assert.ok(node.matrixWorld.elements.every(Number.isFinite))
        })
        return { visible, equipped: prop.equipped().map((item) => visible.has(item)) }
      },
    }
  } finally {
    if (previous) globalThis.document = previous
    else delete globalThis.document
  }
}

test('short casts lower every equipped pose, free both hands, then recover the selected slot', () => {
  const rig = createRig()
  for (const slot of [1, 2, 3]) {
    const expected = [1, 2, 3].map((i) => i === slot)
    for (const castKind of ['cloud', 'lift', 'dash']) {
      for (const p of [0, 0.03, 0.2, 0.31, 0.5, 0.68, 0.85, 1]) {
        const m = { slot, castKind, castProgress: p }
        const { visible, equipped } = rig.pose(m)
        assert.equal(visible.has(rig.find('Wind gestures')), skyHands(m))
        if (p === 0 || p === 1) {
          assert.equal(castDrop(m), 0)
          assert.deepEqual(equipped, expected)
        } else if (p === 0.31 || p === 0.5) {
          assert.equal(castDrop(m), 1)
          assert.ok(visible.has(rig.find('Wind left')) && visible.has(rig.find('Wind right')))
          assert.deepEqual(equipped, [false, false, false])
        }
      }
    }
  }
})

test('the cloud seed clears at release and directional dash gestures follow the leading hand', () => {
  const rig = createRig()
  const seed = rig.find('Wind seed')
  const cast = (p) => rig.pose({ castKind: 'cloud', castProgress: p })
  assert.ok(cast(0.23).visible.has(seed))
  const release = castTimes.cloudCommit / (castTimes.cloudCommit + castTimes.cloudReturn)
  assert.ok(cast(release - 0.01).visible.has(seed))
  assert.ok(!cast(release).visible.has(seed))
  const right = rig.find('Wind right'),
    left = rig.find('Wind left')
  for (const flipped of [true, false]) {
    rig.pose({ castKind: 'dash', castProgress: 0.43, dashX: 1, dashZ: 0, left: flipped })
    assert.equal(right.position.z < left.position.z, !flipped)
    assert.equal(right.position.y > left.position.y, !flipped)
  }
})

test('fan stays outside the sightline and each release persists after charge consumption', () => {
  const rig = createRig()
  const resting = { slot: 1, storm: 1, summon: 1, blades: 5 }
  const fan = rig.find('Blade Storm'),
    flights = rig.find('Feather releases')
  const v = new Vector3()
  for (const t of [0, 0.55, 0.93, 1.53]) {
    const { visible } = rig.pose(resting, t)
    assert.equal(fan.children.filter((x) => visible.has(x)).length, 5)
    for (const feather of fan.children) {
      feather.traverseVisible((obj) => {
        if (!obj.isMesh || obj.material.transparent) return
        const pos = obj.geometry.attributes.position
        for (let i = 0; i < pos.count; i += 9) {
          v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld)
          assert.ok(v.z < -0.4 && Math.abs(v.x / v.z) < 0.86)
          if (feather === fan.children[0]) {
            assert.ok(Math.abs(v.x / v.z) < 0.06 && v.y / v.z > 0.25 && v.y / v.z < 0.53)
          } else {
            assert.ok(Math.abs(v.x / v.z) > 0.44 && v.y / v.z > 0 && v.y / v.z < 0.3)
          }
        }
      })
    }
  }
  for (const n of [1, 2, 3, 4, 5]) {
    for (const volleyAll of [false, true]) {
      const blades = volleyAll ? 0 : n - 1
      const release = {
        ...resting,
        volleyCount: n,
        volleyAll,
        volleySide: n % 2 ? 1 : -1,
        blades,
        storm: blades ? 1 : 0,
        summon: blades ? 1 : 0,
      }
      const before = rig.pose({ ...release, volleyProgress: 0 })
      const launched = flights.children.filter((o) => o.name.startsWith('Flying') && before.visible.has(o))
      assert.equal(launched.length, volleyAll ? n : 1)
      const start = launched.map((o) => o.position.z)
      rig.pose({ ...release, volleyProgress: 0.38 })
      assert.ok(launched.every((o, i) => o.position.z < start[i] - 250))
      const finished = rig.pose({ ...release, volleyProgress: 1 })
      assert.ok(!finished.visible.has(flights))
      assert.equal(finished.equipped[0], blades === 0)
    }
  }
})

test('summon forms the fan in stages, and another skill never stows the active fan', () => {
  const rig = createRig()
  const fan = rig.find('Blade Storm')
  const active = { storm: 1, slot: 3, blades: 5 }
  const count = (motion) => {
    const { visible } = rig.pose({ ...active, ...motion })
    return fan.children.filter((x) => visible.has(x)).length
  }
  const summon = (p) => count({ castKind: 'storm', castProgress: p, summon: p })
  assert.equal(summon(0.14), 0)
  assert.ok(summon(0.22) > 0 && summon(0.22) < 5)
  assert.equal(summon(0.85), 5)
  for (const kind of ['cloud', 'lift', 'dash', ''])
    assert.equal(count({ castKind: kind, castProgress: 0.48, summon: 1 }), 5)
})

test('guidance keeps one empty palm in view without reviving the released cloud', () => {
  const rig = createRig()
  const release = castTimes.cloudCommit / (castTimes.cloudCommit + castTimes.cloudReturn)
  const left = rig.find('Wind left')
  const right = rig.find('Wind right')
  const cast = { castKind: 'cloud', castProgress: release, cloudSteering: true }
  const finger = left.getObjectByName('Wind fingertip 0')
  const v = new Vector3()
  for (const t of [0.15, 0.35, 0.68, 1.45]) {
    const { visible, equipped } = rig.pose(cast, t)
    assert.ok(!visible.has(rig.find('Wind seed')))
    assert.ok(!equipped.some(Boolean))
    v.set(0, -10, -75).applyMatrix4(finger.matrixWorld)
    const x = 0.5 - v.x / v.z / (2 * (16 / 9) * Math.tan(Math.PI / 6))
    const y = 0.5 + v.y / v.z / (2 * Math.tan(Math.PI / 6))
    assert.ok(x > 0.35 && x < 0.48 && y > 0.41 && y < 0.6)
    assert.ok(right.position.y < -550)
  }
  rig.pose({ ...cast, castProgress: 0.73, cloudSteering: false })
  assert.ok(left.position.y < -520)
})

test('crossovers leave clearance for the opposing wrist, and clear the view before cast recovery', () => {
  const rig = createRig()
  const left = rig.find('Wind left'),
    right = rig.find('Wind right')
  const lower = new Vector3(),
    upper = new Vector3()
  for (const castKind of ['lift', 'dash', 'storm']) {
    for (const dashX of castKind === 'dash' ? [-1, -0.7, 0, 0.7, 1] : [0]) {
      const cast = { castKind, dashX, dashZ: Math.sqrt(1 - dashX ** 2) }
      for (let frame = 0; frame < 50; frame++) {
        const p = frame / 60
        const { visible } = rig.pose({ ...cast, castProgress: p, summon: p }, p)
        if (!visible.has(left)) continue
        lower.setFromMatrixPosition(left.matrixWorld)
        upper.setFromMatrixPosition(right.matrixWorld)
        assert.ok(lower.distanceTo(upper) > 0.135)
        if (castKind !== 'storm' && p >= 0.6) assert.ok(lower.y < -0.49 && upper.y < -0.49)
      }
    }
  }
  rig.pose({ castKind: 'lift', castProgress: 0.27 })
  assert.ok(right.position.x < 0 && left.position.x > 0)
  assert.ok(right.position.z - left.position.z > 170)
})

test('release begins exactly at each hovering pose and a refill restores the complete formation', () => {
  const rig = createRig()
  const pose = { storm: 1, blades: 5, summon: 1 }
  rig.pose(pose)
  const fan = rig.find('Blade Storm')
  const idle = fan.children.map((item) => item.matrixWorld.clone())
  const start = { ...pose, blades: 0, volleyCount: 5, volleyAll: true, volleyProgress: 0 }
  rig.pose(start)
  for (let i = 0; i < 5; i++) {
    const launch = rig.find('Flying feather ' + i).matrixWorld
    assert.ok(launch.elements.every((n, index) => Math.abs(n - idle[i].elements[index]) < 1e-8))
  }
  const refill = { ...pose, volleyCount: 2, volleySide: -1, volleyAll: false }
  const count = (volleyProgress) => {
    const { visible } = rig.pose({ ...refill, volleyProgress })
    return fan.children.filter((item) => visible.has(item)).length
  }
  assert.equal(count(0), 1)
  assert.equal(count(0.9), 5)
  assert.equal(count(1), 5)
})

test('a single release sweeps through the centre and recovers independently of the next input', () => {
  const rig = createRig()
  const hands = [rig.find('Wind left'), rig.find('Wind right')]
  for (const side of [-1, 1]) {
    const n = side === 1 ? 5 : 4
    const rest = { storm: 1, summon: 1, blades: n - 1, volleySide: side }
    const gesture = { ...rest, volleyCount: n, volleyAll: false }
    rig.pose(rest)
    const home = hands.map((w) => w.matrixWorld.clone())
    const [lead, off] = side === 1 ? [hands[1], hands[0]] : hands
    rig.pose({ ...gesture, volleyProgress: 0.72 })
    assert.ok(lead.position.x * side < -190)
    assert.ok(off.position.y < -410)
    assert.ok(
      lead.getObjectByName('Wind elbow').quaternion.angleTo(lead.getObjectByName('Wind cuff').quaternion) >
        0.3,
    )
    rig.pose({ ...rest, stormRecover: 0.07 })
    assert.ok(lead.position.x * side < -160)
    rig.pose({ ...rest, stormRecover: 0.38 })
    assert.ok(hands.every((w, i) => w.matrixWorld.equals(home[i])))
  }
})

test('alternating releases and single to burst transitions preserve each moving wrist', () => {
  const rig = createRig()
  const hands = [rig.find('Wind left'), rig.find('Wind right')]
  for (const side of [-1, 1])
    for (const time of [0, 0.06, 0.15, 0.26, 0.33]) {
      const count = side === 1 ? 3 : 4
      rig.pose({ storm: 1, summon: 1, blades: count, volleySide: -side, stormRecover: time })
      const old = hands.map((hand) => hand.matrixWorld.clone())
      for (const volleyAll of [false, true]) {
        rig.pose({
          storm: 1,
          summon: 1,
          blades: volleyAll ? 0 : count - 1,
          volleyCount: count,
          volleySide: side,
          volleyAll,
          volleyProgress: 0,
          stormChain: time < 0.23,
          stormCarry: time,
        })
        for (let i = 0; i < 2; i++) {
          assert.ok(hands[i].matrixWorld.elements.every((v, j) => Math.abs(v - old[i].elements[j]) < 1e-8))
        }
      }
    }
})

test('all rings flare at the same time, the wrists cross early and hold clear of one another', () => {
  const rig = createRig()
  const release = { storm: 1, volleyCount: 5, volleyAll: true, blades: 0 }
  const [left, right] = [rig.find('Wind left'), rig.find('Wind right')]
  const a = new Vector3(),
    b = new Vector3()
  for (let frame = 0; frame < 60; frame++) {
    const time = frame / 60
    const { visible } = rig.pose({ ...release, volleyProgress: time })
    const rings = [...visible].filter((node) => node.name.startsWith('Wind break'))
    assert.equal(rings.length, time > 0 && time < 0.398 ? 5 : 0)
    if (time > 0.26 && time < 0.82) {
      assert.ok(left.position.x > 126 && right.position.x < -126)
      assert.equal([...visible].filter((node) => node.name.startsWith('Flying feather')).length, 0)
    }
    for (const hand of [left, right]) {
      const arm = hand.getObjectByName('Wind cuff')
      const elbow = hand.getObjectByName('Wind elbow')
      a.set(0, 0, 332).applyMatrix4(arm.matrixWorld)
      b.setFromMatrixPosition(elbow.matrixWorld)
      assert.ok(a.distanceTo(b) < 1e-7)
    }
    a.setFromMatrixPosition(left.matrixWorld)
    b.setFromMatrixPosition(right.matrixWorld)
    assert.ok(a.distanceTo(b) > 0.2)
  }
})

test('dash sweeps use the full stick circle and keep the wrists separated through each diagonal', () => {
  const rig = createRig()
  const hands = [rig.find('Wind left'), rig.find('Wind right')]
  const castKind = 'dash'
  const sample = (angle, castProgress, left = false) => {
    rig.pose({ castKind, castProgress, dashX: Math.sin(angle), dashZ: Math.cos(angle), left })
    return hands.map((w) => w.position.clone())
  }
  const octants = []
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4
    const points = sample(angle, 0.23)
    for (const other of octants) {
      assert.ok(points.some((wrist, j) => wrist.distanceTo(other[j]) > 80))
    }
    // The outer scene reflects this rig for left-handed play.
    const mirrored = sample(-angle, 0.23, true)
    for (let j = 0; j < 2; j++) assert.ok(points[j].distanceTo(mirrored[j]) < 1e-8)
    octants.push(points)
  }
  assert.ok(octants[0].every((p) => Math.abs(p.x) < 140 && p.y > -245))
  assert.ok(octants[4].every((p) => Math.abs(p.x) > 200 && p.z < -700))
  for (const [octant, lead] of [[2, 1], [6, 0]]) {
    assert.ok(octants[octant][1 - lead].y < -460)
    assert.ok(octants[octant][lead].x * (lead ? 1 : -1) < -100)
  }
  for (const progress of [0.091, 0.17, 0.26, 0.37, 0.46, 0.56, 0.62]) {
    let last = sample(0, progress)
    for (let degree = 3; degree <= 360; degree += 3) {
      const next = sample(degree * Math.PI / 180, progress)
      assert.ok(next[0].distanceTo(next[1]) > 150)
      assert.ok(next.every((point, j) => point.distanceTo(last[j]) < 70))
      last = next
    }
  }
})

test('first X spins a single vane above the open palm, sweeps across and separates at the end', () => {
  const rig = createRig()
  const hands = [rig.find('Wind left'), rig.find('Wind right')]
  const fan = rig.find('Blade Storm')
  const arc = rig.find('Summon arc')
  const pose = (p) => rig.pose({
    castKind: 'storm', castProgress: p, storm: 1, summon: p, summonDuration: castTimes.storm, blades: 5,
  }, p)
  const shot = pose(0.22)
  assert.ok(shot.visible.has(arc))
  assert.equal(fan.children.filter((piece) => shot.visible.has(piece)).length, 1)
  assert.ok(hands[1].position.y > -255 && hands[0].position.y < -530)
  const tip = fan.children[0].quaternion.clone()
  // The spinning vane must clear the palm when it turns downwards.
  for (let i = 18; i <= 39; i++) {
    pose(i / 100)
    assert.ok(fan.children[0].position.z > hands[1].position.z + 62)
  }
  pose(0.33)
  assert.ok(tip.angleTo(fan.children[0].quaternion) > 1.8)
  assert.ok(!pose(0.48).visible.has(arc))
  assert.ok(hands[0].position.x > 100)
  pose(0.64)
  assert.ok(hands[0].position.x < -390)
  assert.ok(fan.children.every((item) => item.visible))
  pose(0.88)
  assert.ok(hands[0].position.x > 90 && hands[1].position.x < -90)
  assert.ok(hands[0].position.z - hands[1].position.z > 185)
  pose(1)
  assert.ok(hands[0].position.x < -270 && hands[1].position.x > 338)
})

test('X recall keeps the existing count and skips the long spin, with no snap at the final pose', () => {
  const rig = createRig()
  const arc = rig.find('Summon arc')
  const pieces = rig.find('Blade Storm').children
  const hands = [rig.find('Wind left'), rig.find('Wind right')]
  for (const duration of [castTimes.storm, castTimes.resume]) {
    const recall = duration === castTimes.resume
    const pose = (p) => rig.pose({
      castKind: 'storm', castProgress: p, storm: 1, summon: p, summonDuration: duration, blades: recall ? 3 : 5,
    }, p * duration)
    let previous
    for (let i = 100; i <= 1000; i += 5) {
      const { visible } = pose(i / 1000)
      if (recall) {
        assert.ok(!visible.has(arc))
        assert.ok(!visible.has(pieces[3]) && !visible.has(pieces[4]))
        assert.ok(hands[0].position.x < 0 && hands[1].position.x > 0)
      }
      for (let j = 0; j < pieces.length; j++) {
        if (previous?.[j] && visible.has(pieces[j]))
          assert.ok(pieces[j].quaternion.angleTo(previous[j]) < 0.26)
      }
      previous = pieces.map((piece) => visible.has(piece) && piece.quaternion.clone())
    }
    assert.equal(pieces.filter((piece) => piece.visible).length, recall ? 3 : 5)
    const last = [...hands, ...pieces].map((node) => node.matrixWorld.clone())
    rig.pose({ summon: 1, storm: 1, blades: recall ? 3 : 5 }, duration)
    for (const [i, node] of [...hands, ...pieces].entries())
      assert.ok(node.matrixWorld.elements.every((v, j) => Math.abs(v - last[i].elements[j]) < 1e-8))
  }
})
