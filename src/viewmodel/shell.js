import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'

// The stations are in the hand rig's coordinates from far to near. Give the
// four bevels a short transition into the planar sides. An averaged normal
// across each corner keeps reflected bands narrow without smoothing the caps.
function section([z, w, bottom, top, cut]) {
  const r = Math.min(cut, (top - bottom) * 0.48, w * 0.96)
  const ring = []
  for (const [x, y, angle] of [
    [-w + r, top - r, 0], [-w + r, bottom + r, 1],
    [w - r, bottom + r, 2], [w - r, top - r, 3],
  ]) {
    for (const u of [0, 0.28, 0.72, 1]) {
      const a = (angle + u) * Math.PI / 2
      ring.push(new Vector3(x - r * Math.sin(a), y + r * Math.cos(a), z))
    }
  }
  return ring
}

export function shell(piece, color, stations, x = 0) {
  const xyz = [], normals = []
  const vertex = (point, n) => {
    xyz.push(point.x, point.y, point.z)
    normals.push(n.x, n.y, n.z)
  }
  const face = new Vector3(), soft = new Vector3()
  const last = stations.length - 1
  let prev
  for (let depth = 0; depth <= last; depth++) {
    const ring = section(stations[depth])
    const count = ring.length
    if (depth === 0 || depth === last) {
      face.set(0, 0, depth ? 1 : -1)
      for (let i = 1; i < count - 1; i++) {
        vertex(ring[0], face)
        vertex(ring[depth ? i : i + 1], face)
        vertex(ring[depth ? i + 1 : i], face)
      }
    }
    if (prev) {
      const sides = ring.map((p, i) => {
        const across = new Vector3().subVectors(ring[(i + 1) % count], p)
        return across.cross(face.subVectors(p, prev[i])).normalize()
      })
      for (let i = 0; i < count; i++) {
        const j = (i + 1) % count
        const a = face.copy(sides[i]).lerp(sides[(i + count - 1) % count], 0.41).normalize()
        const b = soft.copy(sides[i]).lerp(sides[j], 0.41).normalize()
        vertex(prev[i], a)
        vertex(prev[j], b)
        vertex(ring[i], a)
        vertex(ring[i], a)
        vertex(prev[j], b)
        vertex(ring[j], b)
      }
    }
    prev = ring
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  piece(geo, color, x)
}

// Open bead with a chamfer on both faces. Keep a real opening when the
// prop rolls across the light, including on the broadside inspection pass.
export function loop(piece, color, y, z, outer, inner, depth, segments = 20) {
  const points = [], normals = []
  const rim = Math.min((outer - inner) * 0.28, depth * 0.25)
  const d = depth / 2
  const profile = [
    [inner, -d + rim], [inner + rim, -d], [outer - rim, -d], [outer, -d + rim],
    [outer, d - rim], [outer - rim, d], [inner + rim, d], [inner, d - rim],
  ]
  for (let j = 0; j < profile.length; j++) {
    const [r, a] = profile[j], [s, b] = profile[(j + 1) % profile.length]
    const length = Math.hypot(s - r, b - a)
    function vertex(i, radius, height) {
      const x = Math.cos(i * Math.PI * 2 / segments), v = Math.sin(i * Math.PI * 2 / segments)
      points.push(radius * x, radius * v, height)
      normals.push(x * (b - a) / length, v * (b - a) / length, (r - s) / length)
    }
    for (let i = 0; i < segments; i++) {
      vertex(i, r, a)
      vertex(i + 1, r, a)
      vertex(i + 1, s, b)
      vertex(i, r, a)
      vertex(i + 1, s, b)
      vertex(i, s, b)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  piece(geometry, color, 0, y, z)
}

// Blend the longitudinal reflections between stations, keeping the flat
// end caps hard. Run once at mesh construction, never during playback.
export function curved(piece, color, stations, offset) {
  shell((geo, tint, x) => {
    const { position, normal } = geo.attributes
    const sums = new Map()
    const refs = []
    for (let i = 0; i < normal.count; i++) {
      if (Math.abs(normal.getZ(i)) === 1) continue
      const key = position.getX(i) + '/' + position.getY(i) + '/' + position.getZ(i)
      if (!sums.has(key)) sums.set(key, new Vector3())
      refs[i] = sums.get(key)
      refs[i].x += normal.getX(i)
      refs[i].y += normal.getY(i)
      refs[i].z += normal.getZ(i)
    }
    for (const n of sums.values()) n.normalize()
    refs.forEach((n, i) => normal.setXYZ(i, n.x, n.y, n.z))
    piece(geo, tint, x)
  }, color, stations, offset)
}
