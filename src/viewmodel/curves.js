function slope(before, after) {
  return before * after > 0 ? (2 * before * after) / (before + after) : 0
}
// Piecewise cubic, no overshoot at extrema, nonzero velocity through center.
export function interpolate(curve, time, size, out) {
  let i = 1
  while (i < curve.length - 1 && time > curve[i][0]) i++
  const a = curve[i - 1],
    b = curve[i],
    before = curve[i - 2],
    after = curve[i + 1]
  const dt = b[0] - a[0],
    u = Math.min(1, Math.max(0, (time - a[0]) / dt)),
    r = 1 - u
  for (let k = 1; k <= size; k++) {
    const v = (b[k] - a[k]) / dt
    const start = before ? slope((a[k] - before[k]) / (a[0] - before[0]), v) : 0
    const end = after ? slope(v, (after[k] - b[k]) / (after[0] - b[0])) : 0
    out[k - 1] = a[k] + (b[k] - a[k]) * u * u * (3 - 2 * u) + dt * u * r * (start * r - end * u)
  }
  return out
}
