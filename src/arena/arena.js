import { tagCover } from '../gameplay/cover.js'
import * as T from 'three'
import { createBarricade } from './barricade.js'
import { createPanels } from './panels.js'

import { score, hall, divider } from './layout.js'
import { createHall, createRoof } from './architecture.js'
import { createArcade, createTerrace } from './terrace.js'
import haze from '../art/haze.webp?inline'
import jetty from '../art/jetty.webp?inline'
import { jettyPatch } from './jettyArt.js'
import paving from '../art/paving.webp?inline'

const PI = Math.PI
const graphite = 0x25333b,
  trim = 0x45535b,
  ink = 0x292632,
  timber = 0x745039,
  lightWood = 0xab805c,
  umber = 0x574039
export function createArena(scene, manager) {
  let seed = 59328
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const V = (...a) => new T.Vector3(...a)
  const batch = () => ({ positions: [], normals: [], colors: [], uvs: [], indices: [], cover: [] })
  const solid = batch(),
    boards = batch()
  const ceilingTones = [0x664939, 0x62402e, 0x684131, 0x695139, 0x5d4032]
  const woodTones = new Set([
    timber,
    umber,
    lightWood,
    0xac7952,
    0x9a613b,
    0xb87954,
    0xa46646,
    0xbd8563,
    0xb47450,
    0xb67456,
    0x834c3a,
    0x847066,
    0x957556,
    0xb09a81,
    0x8d735d,
    0x82634b,
    0x694e3b,
    ...ceilingTones,
  ])
  const basis = new T.Matrix4()
  const cube = new T.BoxGeometry()
  const prism = new T.CylinderGeometry(1, 1, 1, 8)
  const up = V(0, 1, 0),
    p = V(),
    n = V(),
    col = new T.Color()
  const geoMat = new T.Matrix4(),
    nm = new T.Matrix3(),
    q = new T.Quaternion()
  function local(x = 0, z = 0, yaw = 0) {
    basis.makeRotationY(yaw)
    basis.setPosition(x, 0, z)
  }
  function add(geo, x, y, z, sx, sy, sz, color, rot, occlude = 0, kind) {
    const grain = geo === cube && woodTones.has(color)
    const { positions, normals, colors, uvs, indices, cover } = grain ? boards : solid
    if (rot?.isQuaternion) q.copy(rot)
    else q.setFromEuler(new T.Euler(...(rot || [0, 0, 0])))
    geoMat.compose(V(x, y, z), q, V(sx, sy, sz)).premultiply(basis)
    nm.getNormalMatrix(geoMat)
    const attr = geo.attributes
    col.set(color)
    const { r: red, g: green, b: blue } = col
    // Preserve each primitive's index buffer, including its normal/UV seams.
    // Each shared corner is transformed once in both colour and depth passes.
    const base = positions.length / 3
    const count = geo.index?.count ?? attr.position.count
    if (kind) tagCover(cover, indices.length, count, kind, geoMat)
    for (let i = 0; i < count; i++) indices.push(base + (geo.index ? geo.index.getX(i) : i))
    for (let id = 0; id < attr.position.count; id++) {
      p.fromBufferAttribute(attr.position, id)
      let shade = 1 - occlude * Math.pow(Math.max(0, 0.5 - p.y), 2)
      if (grain) {
        // The grain follows the long axis, even on sloped braces.
        const along = sy >= sx && sy >= sz ? p.y * sy : sx >= sz ? p.x * sx : p.z * sz
        uvs.push((along + x) / 5, (p.x * sx + p.y * sy + p.z * sz - along + y * 0.4 + z) / 1.6)
      }
      p.applyMatrix4(geoMat)
      n.fromBufferAttribute(attr.normal, id).applyMatrix3(nm).normalize()
      // The outdoor plaster and jetty receive an unobstructed sky fill.
      const sunlit = Math.min(1, Math.max(0, (p.z - 17.2) / 3.7))
      shade *= 1 + sunlit * (n.y > 0.45 ? 0.47 : 0.81)
      col.setRGB(red, green, blue)
      if (p.z > 23.4) {
        // Cooler shade along the boat shed and beneath the bridge.
        const cover = Math.max(0, Math.min(1, (-p.x - 5.45) / 4.8))
        const wet = Math.max(0, Math.min(1, -p.y * 1.4))
        col.r *= 1 - 0.31 * cover - 0.14 * wet
        col.g *= 1 - 0.15 * cover
        col.b *= 1.08 + 0.21 * cover
        shade *= 1 - 0.31 * wet
      }
      // Recesses between the paired rafters and the wall ends are shaded.
      if (p.y > 7.6 && p.z < 14) {
        const ceiling = Math.min(1, (p.y - 7.6) / 2)
        shade *= 1 - ceiling * (n.y < -0.1 ? 0.39 : 0.14)
      }
      if (p.z > -0.5 && p.z < 7.9 && p.x > 15.9 && p.y < 3.6) shade *= 1.4
      if (p.z > 42) {
        const haze = Math.min(0.8, (p.z - 42) / 42)
        colors.push(
          col.r * shade * (1 - haze) + 0.42 * haze,
          col.g * shade * (1 - haze) + 0.59 * haze,
          col.b * shade * (1 - haze) + 0.98 * haze,
        )
      } else colors.push(col.r * shade, col.g * shade, col.b * shade)
      positions.push(p.x, p.y, p.z)
      normals.push(n.x, n.y, n.z)
      if (grain) continue
      if (Math.abs(n.y) > 0.55) uvs.push(p.x / 6, p.z / 6)
      else uvs.push((Math.abs(n.x) > 0.55 ? p.z : p.x) / 6, p.y / 6)
    }
  }
  const box = (x, y, z, w, h, d, c, rot, ao) => add(cube, x, y, z, w, h, d, c, rot, ao)
  const dot = (x, y, z, r, h, c) => add(prism, x, y, z, r, h, r, c)
  function beam(a, b, r, c, square = false, kind) {
    const A = V(...a),
      B = V(...b),
      mid = A.clone().lerp(B, 0.5)
    const spin = new T.Quaternion().setFromUnitVectors(up, B.clone().sub(A).normalize())
    add(square ? cube : prism, mid.x, mid.y, mid.z, r, A.distanceTo(B), r, c, spin, 0, kind)
  }
  function wire(a, b, sag, r = 0.026) {
    let prev = a
    for (let i = 1; i <= 20; i++) {
      let t = i / 20,
        curr = a.map((v, j) => v + (b[j] - v) * t)
      curr[1] -= sag * 4 * t * (1 - t)
      beam(prev, curr, r, ink)
      prev = curr
    }
  }
  function texture(w, h, draw) {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    draw(ctx, w, h)
    const tex = new T.CanvasTexture(canvas)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 8
    return tex
  }
  // Project the horizon on a distant shell. It shares no depth or collision
  // geometry with the architecture, and is hidden together with the hall.
  const horizon = texture(2048, 1024, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h)
    for (const [t, c] of [
      [0, '#759bd7'],
      [0.25, '#92b4eb'],
      [0.39, '#cfdef1'],
      [0.46, '#e8e5ed'],
      [0.505, '#b6cafa'],
      [0.63, '#afc5f4'],
      [1, '#9ebbef'],
    ])
      sky.addColorStop(t, c)
    g.fillStyle = sky
    g.fillRect(0, 0, w, h)
    let noise = 333
    const rand = () => (noise = Math.imul(noise, 16807) >>> 0) / 4294967296
    for (let i = 0; i < 85; i++) {
      const x = rand() * w,
        y = 180 + rand() * 295
      for (let j = 0; j < 9; j++) {
        const u = x + (rand() - 0.5) * 191,
          v = y + (rand() - 0.5) * 33
        const radius = 25 + rand() * 91
        g.save()
        g.translate(u, v)
        g.scale(1, 0.13 + rand() * 0.34)
        const cloud = g.createRadialGradient(0, 0, 0, 0, 0, radius)
        cloud.addColorStop(0, '#fff9ef36')
        cloud.addColorStop(1, '#fffaf100')
        g.fillStyle = cloud
        g.fillRect(-radius, -radius, radius * 2, radius * 2)
        g.restore()
      }
    }
    // Fading tessellation at the horizon, most visible above the quay.
    for (const centre of [325, 671, 1250, 1810]) {
      for (let i = -14; i < 15; i++)
        for (let j = -9; j <= 9; j++) {
          const x = centre + 9 * i + 4.5 * (j % 2),
            y = 462 + j * 7.79
          const a = Math.exp(-0.022 * i * i - 0.04 * j * j)
          g.fillStyle = 'rgba(84,141,221,' + a * (0.07 + rand() * 0.25) + ')'
          g.beginPath()
          g.moveTo(x, y)
          g.lineTo(x + 8.76, y)
          g.lineTo(x + 4.38, y + 7.66)
          g.fill()
          g.fillStyle = 'rgba(79,136,214,' + a * (0.09 + rand() * 0.24) + ')'
          g.beginPath()
          g.moveTo(x, y)
          g.lineTo(x + 8.76, y)
          g.lineTo(x + 4.38, y - 7.66)
          g.fill()
        }
    }
  })
  const sky = new T.Mesh(
    new T.SphereGeometry(240, 48, 32),
    new T.MeshBasicMaterial({
      map: horizon,
      color: 0xf8f9ff,
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      fog: false,
    }),
  )
  sky.position.z = 26
  sky.renderOrder = -2
  sky.raycast = () => {}
  scene.add(sky)
  // Transparent horizon details on the same sky shell. Their apparent
  // directions come from the 10 m view, landing and left hand console.
  const skyMap = new T.TextureLoader(manager).load(haze)
  skyMap.colorSpace = T.SRGBColorSpace
  const skyArt = new T.MeshBasicMaterial({ map: skyMap, transparent: true, depthWrite: false, fog: false })
  for (const [tile, yaw, elev, w, h] of [
    [0, 224, 6.7, 30, 17],
    [1, 289, 1.9, 21, 11],
    [2, 301, 21, 46, 30],
    [3, 307, 14, 25, 22],
  ]) {
    const d = 173
    const geo = new T.PlaneGeometry((d * w * PI) / 180, (d * h * PI) / 180)
    const uv = geo.attributes.uv
    for (let j = 0; j < 4; j++)
      uv.setXY(j, ((tile % 2) + uv.getX(j)) * 0.5, (1 - Math.floor(tile / 2) + uv.getY(j)) * 0.5)
    const plane = new T.Mesh(geo, skyArt)
    plane.rotation.set((elev * PI) / 180, (yaw * PI) / 180, 0, 'YXZ')
    plane.position
      .set(0, 0, -d)
      .applyQuaternion(plane.quaternion)
      .add(V(9, 1.66, 37))
    plane.renderOrder = -1
    plane.raycast = () => {}
    scene.add(plane)
  }
  const concreteMap = texture(512, 512, (g, w, h) => {
    g.fillStyle = '#fcfcfc'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 550; i++) {
      let x = random() * w,
        y = random() * h,
        r = 8 + random() * 40
      const grad = g.createRadialGradient(x, y, 0, x, y, r)
      grad.addColorStop(0, random() > 0.5 ? '#48403105' : '#ffffff55')
      grad.addColorStop(1, '#aaaaaa00')
      g.fillStyle = grad
      g.fillRect(x - r, y - r, r * 2, r * 2)
    }
    for (let i = 0; i < 33000; i++) {
      g.fillStyle = random() > 0.05 ? '#362e270c' : '#423b351c'
      g.fillRect(random() * w, random() * h, 0.6 + random() * 1.5, 0.7 + random() * 1.2)
    }
  })
  concreteMap.wrapS = concreteMap.wrapT = T.RepeatWrapping
  const woodMap = texture(512, 256, (g, w, h) => {
    g.fillStyle = '#f6f4f1'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 540; i++) {
      const y = random() * h
      const phase = random() * 6
      const x = random() * w - 90
      g.beginPath()
      for (let j = 0; j <= 14; j++) {
        const t = x + j * 18
        const knot = Math.exp(-(((t - 240) / 34) ** 2 + ((y - 130) / 15) ** 2))
        g.lineTo(t, y + Math.sin(phase + j * 0.4) * 0.7 + Math.sign(y - 130) * knot * 10)
      }
      g.lineWidth = 0.45 + random() * 1.94
      g.strokeStyle = ['#58362331', '#7649341c', '#ffffff9e', '#7c543321'][i % 4]
      g.stroke()
    }
    for (let i = 0; i < 5; i++) {
      g.beginPath()
      g.ellipse(240, 130, 10 + i * 6, 2 + i * 1.8, 0, 0, PI * 2)
      g.strokeStyle = '#5c402b45'
      g.stroke()
    }
  })
  woodMap.wrapS = woodMap.wrapT = T.RepeatWrapping
  const plane = new T.PlaneGeometry(1, 1)
  function panel(map, x, y, z, w, h, flat = false, unlit = false, opacity = 1) {
    const material = new (unlit ? T.MeshBasicMaterial : T.MeshLambertMaterial)({
      map,
      transparent: true,
      depthWrite: false,
      opacity,
    })
    const m = new T.Mesh(plane, material)
    m.position.set(x, y, z)
    m.scale.set(w, h, 1)
    if (flat) m.rotation.x = -PI / 2
    m.applyMatrix4(basis)
    m.receiveShadow = true
    m.raycast = () => {} // A projected decal never blocks a physical surface.
    scene.add(m)
    return m
  }
  const aoMap = texture(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 63)
    grad.addColorStop(0, '#11192788')
    grad.addColorStop(0.5, '#1119274d')
    grad.addColorStop(1, '#11192700')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
  })
  const shadow = (x, y, z, w, d) => panel(aoMap, x, y + 0.012, z, w, d, true, true)
  const metal = 0x2c4d52

  const pick = (a) => a[Math.floor(random() * a.length)]
  function iron(a, b, r, c = metal) {
    beam(a, b, r, c, true)
  }
  const shellMaterials = [concreteMap, woodMap].map(
    (map) => new T.MeshLambertMaterial({ vertexColors: true, map }),
  )
  function flush(casts) {
    // Each batch has a single material so field.js can share the buffers
    // for broad-phase visibility tests without copying any of the triangles.
    const chunks = [solid, boards].map((data, i) => {
      const geo = new T.BufferGeometry()
      geo.setIndex(data.indices)
      if (data.cover.length) {
        geo.userData.cover = data.cover
        data.cover = []
      }
      data.indices.length = 0
      for (const [name, attr, size] of [
        ['position', 'positions', 3],
        ['normal', 'normals', 3],
        ['color', 'colors', 3],
        ['uv', 'uvs', 2],
      ]) {
        geo.setAttribute(name, new T.Float32BufferAttribute(data[attr], size))
        data[attr].length = 0
      }
      const mesh = new T.Mesh(geo, shellMaterials[i])
      mesh.castShadow = casts
      mesh.receiveShadow = true
      return mesh
    })
    chunks[0].add(chunks[1])
    scene.add(chunks[0])
    return chunks[0]
  }

  // Sample the surveyed wall and floor surfaces in metres. Sub-rectangles
  // share the original UV frame, e.g. on both sides of a real window opening.
  const loader = new T.TextureLoader(manager)
  function facade(url, w, h, base = 0) {
    const map = loader.load(url)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 8
    const material = new T.MeshBasicMaterial({ map })
    return (x = 0, y = 0, width = w, height = h, z = 0, flat = false) => {
      const geometry = new T.PlaneGeometry(width, height)
      const uv = geometry.attributes.uv
      for (let j = 0; j < uv.count; j++)
        uv.setXY(j, (x + uv.getX(j) * width) / w, (y + uv.getY(j) * height) / h)
      const mesh = new T.Mesh(geometry, material)
      if (flat) mesh.rotation.x = -PI / 2
      mesh.position.set(
        x + width / 2 - w / 2,
        flat ? z : base + y + height / 2,
        flat ? h / 2 - y - height / 2 : z,
      )
      mesh.applyMatrix4(basis)
      scene.add(mesh)
      return mesh
    }
  }
  // Reuse the exact dimensions and transforms used to draw each prop.
  // The tag is local to these constructors, never inferred from paint.
  function cover(kind) {
    return {
      box: (x, y, z, w, h, d, c, rot, ao) => add(cube, x, y, z, w, h, d, c, rot, ao, kind),
      iron: (a, b, r, c = metal) => beam(a, b, r, c, true, kind),
    }
  }
  const wood = cover('wood')
  const kit = {
    wood, crate: cover('crate'), partition: cover('partition'),
    box, beam, iron, wire, local, add, dot, shadow, panel, texture, facade, random, pick,
  }
  createHall(kit)
  const wallMesh = flush(true)
  const atlas = loader.load(jetty)
  atlas.colorSpace = T.SRGBColorSpace
  atlas.anisotropy = 8
  // A small constant depth bias keeps the printed faces above their backing
  // at long distances without moving the actual geometry or hit points.
  const surface = new T.MeshBasicMaterial({ map: atlas, polygonOffset: true, polygonOffsetUnits: -2 })
  function patch(tile, x, y, z, w, h, geometry) {
    const mesh = jettyPatch(surface, tile, geometry)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, 1)
    mesh.applyMatrix4(basis)
    mesh.raycast = () => {}
    scene.add(mesh)
    return mesh
  }
  createArcade(kit)
  const arcade = flush(false)
  createTerrace({ ...kit, patch })
  const exterior = flush(false)
  // The island silhouettes make the sphere used for default frustum culling
  // overlap the whole hall. A tight box avoids drawing the quay behind us.
  const quayBounds = new T.Box3().setFromObject(exterior)
  // Keep the original roof fracture pattern independent of dock detailing.
  seed = 2754528357
  createRoof(kit)
  const roof = flush(false)
  local(0, -1.65)
  facade(paving, 40, 18)(0, 0, 40, 18, 0, true)
  local()
  const back = hall.back,
    pier = hall.pier
  box(0, -0.18, -1.65, 42, 0.35, 18, 0x755845)
  // Copper guide channels. Keep a dark recess even in direct light. The
  // diffuser is unlit so it reads at both ends of the lane and in shadow.
  const amber = texture(256, 8, (g, w, h) => {
    const band = g.createLinearGradient(0, 0, w, 0)
    for (const [t, color] of [
      [0, '#f07c2900'],
      [0.23, '#f07c2914'],
      [0.38, '#f07c2969'],
      [0.44, '#ff9529db'],
      [0.464, '#ffd98c'],
      [0.5, '#fff3ba'],
      [0.536, '#ffd98c'],
      [0.56, '#ff9529db'],
      [0.62, '#f07c2969'],
      [0.77, '#f07c2914'],
      [1, '#f07c2900'],
    ])
      band.addColorStop(t, color)
    g.fillStyle = band
    g.fillRect(0, 0, w, h)
  })
  // In the supplied range footage all three grooves converge at the desk.
  // Rotate each complete channel, including the light card, as one unit.
  const farZ = back + 0.87,
    nearZ = 7.2
  for (const side of [-1, 0, 1]) {
    const farX = side * (pier - 0.24)
    const nearX = side * 0.29
    const span = Math.hypot(farX - nearX, nearZ - farZ)
    local((farX + nearX) / 2, (nearZ + farZ) / 2, Math.atan2(nearX - farX, nearZ - farZ))
    box(0, 0.005, 0, 0.21, 0.014, span, 0x442d25)
    for (const edge of [-1, 1]) {
      box(edge * 0.103, 0.012, 0, 0.017, 0.009, span, 0x80583e)
      box(edge * 0.117, 0.006, 0, 0.011, 0.006, span, 0xcdac86)
    }
    panel(amber, 0, 0.022, 0, 0.486, span, true, true, 0.87).renderOrder = 2
  }
  local()

  // Apron, centre tile inlay, and the four warm diffusers facing the floor.
  box(0, -0.16, 10.52, 42, 0.31, 6.39, 0x544644)
  for (let i = -7; i < 7; i++)
    for (let j = 0; j < 20; j++) {
      const c = Math.abs(i + 0.5) < 4 ? 0x838080 : 0x6a6060
      box((i + 0.5) * 0.47, -0.033, 7.59 + j * 0.47, 0.466, 0.075, 0.466, c)
    }
  const spill = texture(128, 128, (g) => {
    const light = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    light.addColorStop(0, '#a5efff96')
    light.addColorStop(1, '#7dffff00')
    g.fillStyle = light
    g.fillRect(0, 0, 128, 128)
  })
  panel(spill, 0, 0.014, 8.38, 7.1, 7.1, true, true)
  const lamp = texture(32, 32, (g) => {
    g.fillStyle = '#fffef8'
    g.fillRect(0, 0, 32, 32)
  })
  for (const s of [-1, 1]) {
    box(s * 1.97, 0.008, 12, 0.16, 0.013, 9.24, 0x433936)
    for (const [start, end] of [
      [2.12, 6.9],
      [8.45, divider.half],
    ]) {
      const mid = (s * (start + end)) / 2,
        width = end - start
      local(mid, 7.8, PI)
      wood.box(0, 0.346, 0, width, 0.64, 0.48, 0x231e20, null, 0.55)
      for (const z of [-0.13, 0.1]) wood.box(0, 0.685, z, width, 0.053, 0.21, 0x5b4033)
      for (const k of [-1, 1]) box(k * (width / 2 - 0.07), 0.39, 0, 0.16, 0.78, 0.55, 0x241f26)
      panel(lamp, 0, 0.377, 0.26, width - 0.38, 0.39, false, true)
      local()
    }
    panel(amber, s * 7.1, 0.11, 8.057, 0.22, 10.1, false, true).rotateZ(PI / 2)
    shadow(s * 5.91, 0, 8.36, 10.37, 3.42)
    shadow(s * 6.14, 0, 9.37, 6.48, 2.36)
  }
  // The display hangs from a triangulated bracket, forward of the wall.
  const { y: Y, z: face, scale } = score
  const Z = face - 0.243
  basis.makeScale(scale, scale, 1)
  basis.setPosition(0, Y * (1 - scale), 0)
  box(0, Y, Z, 5.42, 1.49, 0.32, 0x363139)
  box(0, Y, Z + 0.18, 5.29, 1.39, 0.09, 0x647078)
  for (const s of [-1, 1]) {
    box(2.6 * s, Y, Z + 0.17, 0.18, 1.12, 0.21, 0x3b4049)
    box(2.604 * s, Y, Z + 0.291, 0.054, 0.78, 0.055, 0xb5fff6)
    for (const d of [-1, 1]) {
      box(s * 2.512, Y + 0.63 * d, Z + 0.214, 0.301, 0.155, 0.197, 0x4b4a4b)
      box(s * 2.329, Y + 0.704 * d, Z + 0.18, 0.23, 0.074, 0.157, 0x897770)
    }
  }
  const strip = texture(96, 128, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, 0)
    for (const [pos, c] of [
      [0, '#84d9ff00'],
      [0.36, '#b6f0ff38'],
      [0.46, '#dbffffec'],
      [0.54, '#eaffffec'],
      [0.64, '#bcf4ff2a'],
      [1, '#97e1ff00'],
    ])
      grad.addColorStop(pos, c)
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
    g.globalCompositeOperation = 'destination-in'
    const v = g.createLinearGradient(0, 0, 0, h)
    v.addColorStop(0, '#fff0')
    v.addColorStop(0.14, '#fff')
    v.addColorStop(0.86, '#fff')
    v.addColorStop(1, '#fff0')
    g.fillStyle = v
    g.fillRect(0, 0, w, h)
  })
  for (const s of [-1, 1])
    panel(strip, s * 2.593, Y, Z + 0.34, 0.57, 1.14, false, true).material.blending = T.AdditiveBlending
  local()
  // Small service boxes. Each hinge, clasp, lid and handgrip is batched
  // with the apron. The covers leave the interactive glass unobstructed.
  function serviceBox(x, z, base, w, h, d, yaw, paint, open = false) {
    local(x, z, yaw)
    const edge = 0x728174
    const dark = 0x263033
    const y = base + 0.021
    const rim = y + h
    const lid = open ? -0.76 : 0
    box(0, y + h * 0.5, 0, w, h, d, paint, null, 0.32)
    box(0, rim - 0.003, 0, w - 0.02, 0.014, d - 0.021, dark)
    for (const s of [-1, 1]) {
      box(s * (w / 2 - 0.03), y + h * 0.49, 0, 0.024, h, d + 0.01, edge)
      box(s * w * 0.29, y + h * 0.75, d / 2 + 0.013, 0.034, 0.079, 0.017, dark)
      box(s * w * 0.29, y + h * 0.84, d / 2 + 0.024, 0.029, 0.035, 0.009, 0xa9a291)
    }
    const coverY = rim + 0.024 - (Math.sin(lid) * d) / 2
    const coverZ = ((Math.cos(lid) - 1) * d) / 2
    box(0, coverY, coverZ, w + 0.014, 0.031, d + 0.015, edge, [lid, 0, 0])
    if (!open) {
      box(0, coverY + 0.016, 0, w * 0.86, 0.009, d * 0.81, paint)
      for (const s of [-1, 1]) box(s * w * 0.204, coverY + 0.034, 0, 0.017, 0.032, 0.019, dark)
      box(0, coverY + 0.053, 0, w * 0.44, 0.016, 0.024, dark)
    }
    if (!base) shadow(0, 0.012, 0, 1.75 * w, 1.8 * d)
  }
  serviceBox(-1.39, 8.24, 0, 0.31, 0.31, 0.27, -0.03, 0x54635d, true)
  serviceBox(-1.81, 8.5, 0, 0.34, 0.197, 0.25, 0.4, 0x586954)
  serviceBox(-1.61, 8.6, 0, 0.32, 0.201, 0.24, -0.31, 0x617355, true)
  serviceBox(-1.39, 8.94, 0, 0.29, 0.171, 0.26, -0.13, 0x61735b)
  serviceBox(-1.91, 8.48, 0, 0.28, 0.22, 0.37, 0.24, 0x3b5143)
  serviceBox(1.576, 8.3, 0, 0.438, 0.406, 0.395, -0.055, 0x8a998f)
  local(1.576, 8.3, -0.055)
  for (let i = 0; i < 5; i++) box(0, 0.11 + i * 0.031, 0.203, 0.196, 0.012, 0.017, 0x434d50)
  box(0, 0.334, 0.205, 0.145, 0.038, 0.021, 0xd6d4bb)
  basis.makeScale(1.285, 1, 1)
  basis.setPosition(0, 0, -0.52)
  // Sloped control table. The display is also raycast in play.
  box(0, 0.39, 8.071, 2.97, 0.785, 0.48, 0x22272e)
  box(0, 0.855, 8.09, 2.99, 0.14, 0.48, 0x323037)
  box(0, 0.954, 8.09, 3.05, 0.06, 0.52, 0x5c544d)
  box(0, 0.977, 8.306, 2.96, 0.016, 0.051, 0x7d7770)
  for (const x of [-1.24, -0.68, 0.31, 1.11]) {
    box(x, 0.984, 8.068, 0.012, 0.004, 0.39, 0x353337)
    dot(x + 0.035, 0.987, 8.203, 0.018, 0.003, 0x232429)
  }
  box(0, 0.472, 8.435, 1.83, 0.978, 0.157, 0x182734, [-0.218, 0, 0])
  box(0, 0.474, 8.495, 1.774, 0.94, 0.048, 0x526b78, [-0.218, 0, 0])
  for (const s of [-1, 1]) {
    panel(strip, s * 1.51, 0.61, 8.635, 0.38, 0.897, false, true, 0.19).material.blending = T.AdditiveBlending
    // Sloping cheeks and inset louvers only occupy the blank sides of the
    // housing, clear of both the interactive glass and the front worktop.
    box(s * 1.571, 0.408, 8.27, 0.124, 0.78, 0.644, 0x1d2531)
    box(s * 1.571, 0.81, 8.211, 0.124, 0.411, 0.601, 0x202a3a, [0.174, 0, 0])
    box(s * 1.576, 1.039, 8.244, 0.113, 0.04, 0.61, 0x354153, [0.174, 0, 0])
    box(s * 1.27, 0.462, 8.321, 0.44, 0.89, 0.31, 0x242933)
    for (const y of [0.764, 0.836]) box(s * 1.212, y, 8.481, 0.38, 0.047, 0.02, 0x43494f)
    box(s * 1.25, 0.34, 8.51, 0.39, 0.55, 0.11, trim)
    box(s * 1.29, 0.662, 8.52, 0.36, 0.069, 0.17, 0x829292)
    box(s * 1.5, 0.537, 8.31, 0.167, 1.07, 0.4, 0x1c2229)
    box(s * 1.51, 0.61, 8.552, 0.089, 0.787, 0.076, 0x243340)
    box(s * 1.51, 1.059, 8.337, 0.239, 0.121, 0.51, graphite)
    box(s * 1.4, 0.128, 8.513, 0.45, 0.25, 0.34, 0x181e24)
    for (let i = 0; i < 3; i++)
      box(s * (1.15 + i * 0.09), 0.51, 8.586, 0.049, 0.018, 0.021, i < 2 ? 0x96eae3 : 0xff916d)
  }
  local()
  const stage = flush(true)
  const bags = createBarricade(scene)
  bags.position.set(0, 0, -0.234)
  bags.scale.y = 0.79
  // Contact fall-off at the bases of the desk and cases.
  shadow(0, 0.01, 7.99, 5.08, 1.68)
  for (const side of [-1, 1]) {
    shadow(4.81 * side - 0.24, 0.018, 8.77, 8.11, 1.93)
    shadow(3.1 * side - 0.28, 0.019, 8.91, 2.4, 1.16)
  }

  const decals = scene.children.filter((node) => node.geometry === plane && node.material.map === aoMap)
  const shadows = new T.InstancedMesh(plane, decals[0].material, decals.length)
  shadows.raycast = decals[0].raycast
  decals.forEach((m, i) => {
    m.updateMatrix()
    shadows.setMatrixAt(i, m.matrix)
    scene.remove(m)
  })
  scene.add(shadows)
  scene.userData.jetty = surface
  const screens = createPanels(scene, Y, face, scale)
  return {
    worldMesh: stage,
    quayBounds,
    exterior,
    walls: [wallMesh, arcade, exterior, roof, stage, bags],
    ...screens,
  }
}
