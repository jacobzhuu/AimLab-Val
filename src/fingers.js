import * as T from 'three'

const { sin, cos, PI, abs, exp } = Math
const { smoothstep, clamp } = T.MathUtils
const zAxis = [0, 0, 1],
  back = [0, 0, -1]

// Each fingertip uses the local joint tangent. The narrow end follows
// changes of direction, including on the thumb. The nail bed, half moon,
// folds and tinted cuticle are baked into the mesh instead of floating discs.
export function fingertip(piece, rows, axis = zAxis, { thumb = false, shade = 1, grip = 0 } = {}) {
  const path = new T.CatmullRomCurve3(
    rows.map((r) => new T.Vector3(...r)),
    false,
    'catmullrom',
    0.44,
  )
  const xyz = [],
    index = [],
    colors = []
  const lateral = new T.Vector3(...axis)
  const skin = new T.Color(0xe8a085)
  const tip = new T.Color(0xe08d76)
  const nail = new T.Color(0xf2b6a8)
  const rim = new T.Color(0xf6cabb)
  const tint = new T.Color()
  const sides = thumb ? 32 : 24
  const steps = thumb ? 27 : 21
  const bands = rows.length - 1
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      a = t * bands,
      k = Math.min(bands - 1, Math.floor(a)),
      u = a - k
    const r = rows[k][3],
      s = rows[k + 1][3]
    const slope0 = 0.5 * (s - rows[Math.max(k - 1, 0)][3]),
      slope1 = 0.5 * (rows[Math.min(k + 2, bands)][3] - r)
    const radius = Math.max(
      0.2,
      T.MathUtils.lerp(r, s, u * u * (3 - 2 * u)) + u * (1 - u) * ((1 - u) * slope0 - u * slope1),
    )
    const center = path.getPoint(t),
      tangent = path.getTangent(t)
    const outward = new T.Vector3().crossVectors(tangent, lateral).normalize()
    const across = new T.Vector3().crossVectors(tangent, outward).normalize()
    const fold = exp(-(((t - 0.476) * 58) ** 2)) + 0.5 * exp(-(((t - 0.42) * 78) ** 2))
    for (let j = 0; j < sides; j++) {
      const angle = (2 * PI * j) / sides,
        q = cos(angle),
        v = sin(angle)
      const dist = (abs(v) / 0.67) ** 3 + abs((t - 0.754) / 0.184) ** 3
      const bed = q > 0 ? 1 - smoothstep(dist, 0.75, 1.28) : 0
      const cuticle = q > 0 ? exp(-(((dist - 1.45) * 2.7) ** 2)) : 0
      const d = radius * (1 - 0.041 * fold * (1 - 0.65 * q))
      const p = center
        .clone()
        .addScaledVector(across, v * d * 0.984)
        .addScaledVector(outward, q * d * (0.96 - 0.08 * q) + bed * 1.05 - cuticle * 0.33)
      xyz.push(...p.toArray())
      const dark = 0.56 + 0.44 * smoothstep(t, 0, 0.235)
      // Soft contact occlusion along each side of a curled digit.
      const contact = smoothstep(abs(v), 0.64, 0.99) * (0.11 + 0.21 * grip)
      const side = (1 - 0.23 * v * v - contact) * (1 - 0.36 * grip * smoothstep(-q, -0.25, 0.83))
      tint.copy(skin).lerp(tip, 0.18 + 0.47 * smoothstep(t, 0.32, 0.87) + 0.24 * fold)
      tint
        .lerp(nail, bed)
        .lerp(rim, bed * (smoothstep(t, 0.83, 0.906) * 0.92 + 0.45 * exp(-(((t - 0.632) * 24) ** 2))))
      tint.multiplyScalar(shade * dark * side * (1 - 0.28 * cuticle - 0.26 * fold))
      colors.push(...tint.toArray())
      if (i) {
        const b = i * sides + j,
          c = i * sides + ((j + 1) % sides)
        index.push(b - sides, c - sides, c, b - sides, c, b)
      }
    }
  }
  for (let i = 1; i < sides - 1; i++) {
    const k = steps * sides
    index.push(0, i + 1, i, k, k + i, k + i + 1)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  piece(geo, 0xffffff)
}

export function spreadFingers(piece, right, open) {
  if (right) {
    for (let i = 0; i < 4; i++) {
      const z = 53 - 33 * i,
        f = [0.98, 1, 0.944, 0.837][i]
      const tip = [0.978, 1.086, 0.978, 0.73][i]
      const offset = [0, 1, -2, -8][i]
      const down = -68 - 68 * tip
      fingertip(
        piece,
        open
          ? [
              [-17, -60, z * 1.12, 15 * f],
              [-11, -70, z * 1.18, 16 * f],
              [-5, -72 - 18 * tip, z * 1.28, 15 * f],
              [3, -71 - 36 * tip, z * 1.39, 14.1 * f],
              [12, -71 - 48 * tip, z * 1.51, 13.7 * f],
              [25 + i * 2, down + 6, z * 1.59, 12.4 * f],
              [34 + 3 * i, down + 2, z * 1.64, 9.3 * f],
              [39 + 3 * i, down, z * 1.66, 5 * f],
              [41 + 3 * i, down + 1, z * 1.67, 0.95],
            ]
          : [
              [13, -42, z - 1, 17 * f],
              [22, -39, z - 1, 18 * f],
              [35, -24, z - 2, 17.2 * f],
              [41, -8, z - 3, 16.9 * f],
              [40, 9 + offset, z - 5, 15.8 * f],
              [35, 21 + offset, z - 6, 15 * f],
              [29, 28 + offset, z - 6, 12.5 * f],
              [22, 33 + offset, z - 7, 7 * f],
              [19, 35 + offset, z - 7, 0.85],
            ],
        zAxis,
        { shade: 1 - 0.067 * i, grip: open ? 0 : 0.94 },
      )
    }
    fingertip(
      piece,
      open
        ? [
            [28, 42, 19, 19],
            [41, 37, 18, 23],
            [59, 30, 16, 22],
            [74, 25, 11, 19],
            [86, 20, 5, 17.5],
            [96, 13, -3, 17],
            [100, 7, -11, 14],
            [103, 3, -15, 8],
            [104, 1, -17, 1],
          ]
        : [
            [27, 43, 20, 19],
            [41, 37, 14, 23],
            [53, 25, 5, 22],
            [60, 10, -6, 20.8],
            [60, -4, -16, 19.2],
            [59, -16, -26, 18.9],
            [55, -23, -31, 15],
            [52, -28, -34, 9],
            [49, -29, -35, 1],
          ],
      back,
      { thumb: true, grip: open ? 0 : 0.9 },
    )
  } else {
    for (let i = 0; i < 4; i++) {
      const z = -56 + i * 34,
        f = [0.98, 1.03, 0.96, 0.84][i]
      fingertip(
        piece,
        open
          ? [
              [8, 73, z * 1.11, 15 * f],
              [1, 84, z * 1.16, 15.5 * f],
              [-11, 87 + 13 * f, z * 1.27, 14.7 * f],
              [-24, 83 + 32 * f, z * 1.4, 13.4 * f],
              [-40, 77 + 48 * f, z * 1.54, 12.8 * f],
              [-53, 71 + 61 * f, z * 1.65, 11 * f],
              [-58, 66 + 69 * f, z * 1.69, 7 * f],
              [-61, 62 + 75 * f, z * 1.73, 1.3],
            ]
          : [
              [-34, 34, z, 15 * f],
              [-42, 19, z, 16 * f],
              [-41, 2, z, 16 * f],
              [-38, -10, z, 15 * f],
              [-31, -23 * f, z, 14.7 * f],
              [-18, -30 * f, z, 12 * f],
              [-11, -32 * f, z, 8 * f],
              [-7, -33 * f, z, 0.9],
            ],
        zAxis,
        { shade: 0.86 - 0.036 * i, grip: open ? 0 : 1 },
      )
    }
    fingertip(
      piece,
      [
        [25, -45, -55, 19],
        [23, -43, -67, 20],
        [21, -40, -80, 18.4],
        [19, -37, -91, 17.8],
        [17, -34, -101, 16.9],
        [15, -31, -110, 16],
        [11, -28, -118, 12],
        [10, -25, -122, 6],
        [9, -24, -124, 1],
      ],
      [0, 1, 0],
      { thumb: true },
    )
  }
}

// Fit an intermediate flexion target to both endpoints. Different timing
// across the knuckles lets the index lead and the little finger follow.
// The distal arc keeps the fingertips away from the palm during release.
export function fitBend(hand, spread, right) {
  for (let i = 0; i < hand.children.length; i++) {
    const mesh = hand.children[i],
      geo = mesh.geometry,
      lifted = spread.children[i].geometry
    const start = geo.attributes.position,
      end = lifted.attributes.position
    for (const key of ['position', 'normal', 'color']) {
      const base = geo.attributes[key],
        open = lifted.attributes[key],
        mid = base.clone()
      if (base.count !== open.count) throw Error('Glove topology mismatch')
      for (let j = 0; j < base.count; j++) {
        const dx = end.getX(j) - start.getX(j),
          dy = end.getY(j) - start.getY(j)
        const distal = smoothstep(Math.hypot(dx, dy), 41, 157)
        const z = start.getZ(j) * (right ? 1 : -1)
        const thumb = right ? smoothstep(end.getX(j), 52, 78) : smoothstep(-start.getY(j), 24, 45)
        const delay = T.MathUtils.lerp(clamp(z / 290, -0.172, 0.172), -0.11, thumb)
        const u = 0.5 + delay,
          arc = key === 'position' ? distal * (right ? 1 : -1) : 0
        mid.setXYZ(
          j,
          T.MathUtils.lerp(base.getX(j), open.getX(j), u) + arc * 32,
          T.MathUtils.lerp(base.getY(j), open.getY(j), u) - arc * 26,
          T.MathUtils.lerp(base.getZ(j), open.getZ(j), u),
        )
      }
      geo.morphAttributes[key] = [open, mid]
    }
    mesh.updateMorphTargets()
  }
}
