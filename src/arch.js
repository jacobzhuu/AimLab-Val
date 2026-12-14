import * as T from 'three'

const pi = Math.PI
export const pale = 0xe1c3a2

// One continuous spandrel and a stepped stone reveal, with a genuine opening.
// The local arch is centred on x=0 and springs from the top of the jambs.
export function arch({ add, box }, radius, spring, rise, top, width, depth, color) {
  const curve = (r, h, t) => [r * Math.cos(t), spring + h * Math.sin(t)]
  // The wall used to duplicate the curved inner face of the trim. Set
  // the rough opening halfway into the trim, leaving only one reveal.
  const trim = radius > 3 ? 0.38 : 0.19
  const inset = trim * 0.5
  const wall = new T.Shape()
  wall.moveTo(-width / 2, 0)
  wall.lineTo(-radius - inset, 0)
  for (let i = 0; i <= 32; i++) wall.lineTo(...curve(radius + inset, rise + inset, pi - (i * pi) / 32))
  wall.lineTo(radius + inset, 0)
  wall.lineTo(width / 2, 0)
  wall.lineTo(width / 2, top)
  wall.lineTo(-width / 2, top)
  const extrude = (shape, d, paint) =>
    add(new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }), 0, 0, -d / 2, 1, 1, 1, paint)
  extrude(wall, depth, color)
  const molding = new T.Shape()
  for (let i = 0; i <= 32; i++) {
    const p = curve(radius, rise, (i * pi) / 32)
    if (i === 0) molding.moveTo(...p)
    else molding.lineTo(...p)
  }
  for (let i = 32; i >= 0; i--) molding.lineTo(...curve(radius + trim, rise + trim, (i * pi) / 32))
  extrude(molding, depth + 0.29, pale)
  for (const s of [-1, 1]) {
    box(s * (radius + trim / 2), (spring + 0.51) / 2, 0, trim, spring - 0.51, depth + 0.29, pale, null, 0.33)
    box(s * (radius + trim / 2), spring, 0, trim + 0.29, 0.29, depth + 0.45, pale)
    box(s * (radius + trim / 2), 0.26, 0, trim + 0.19, 0.52, depth + 0.4, 0xc2a589)
  }
}
