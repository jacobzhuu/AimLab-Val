import { BufferGeometry, Float32BufferAttribute } from 'three'

// The silhouettes share the same glove and animation space. The front edge
// is also the origin of the short-lived flare in the first-person rig.
export const compactLengths = { classic: 315, shorty: 480, frenzy: 337, ghost: 510, bandit: 375, sheriff: 431 }

const seam = 0x131922, black = 0x222937, carbon = 0x353d4a, slate = 0x525d6c
const edge = 0x818e9c, silver = 0xb0bcc4, mint = 0x97e2d6, amber = 0xf4ba76
const sides = [-1, 1]

// Stations run from the far tip to the near end. Joining the octagons with
// flat-shaded faces puts a continuous highlight along each changing ridge.
function shell(piece, color, stations) {
  const xyz = []
  let previous
  for (const [z, w, bottom, top, cut] of stations) {
    const ring = [
      [-w + cut, top, z], [-w, top - cut, z], [-w, bottom + cut, z], [-w + cut, bottom, z],
      [w - cut, bottom, z], [w, bottom + cut, z], [w, top - cut, z], [w - cut, top, z],
    ]
    if (previous) {
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8
        xyz.push(...previous[i], ...previous[j], ...ring[i], ...ring[i], ...previous[j], ...ring[j])
      }
    } else {
      for (let i = 1; i < 7; i++) xyz.push(...ring[0], ...ring[i + 1], ...ring[i])
    }
    previous = ring
  }
  for (let i = 1; i < 7; i++) xyz.push(...previous[0], ...previous[i], ...previous[i + 1])
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  geo.computeVertexNormals()
  piece(geo, color)
}

// Keep the hinge point fixed through both passes of the inspection animation.
function handle({ panel, disc, box }, long) {
  const end = long ? -285 : -226
  panel(black, 0, 66, [
    [-89, -26], [-41, -76], [end * -0.32 - 42, end], [end * -0.32 + 39, end],
    [67, -114], [53, -62], [79, -33], [70, -9],
  ], 6)
  box(seam, 0, end + 3, -end * 0.32, 83, 26, 100, 6, -0.11)
  box(slate, 0, end + 5, -end * 0.32, 85, 6, 101, 2, -0.11)
  panel(carbon, 0, 30, [
    [-165, -23], [-145, -88], [-118, -106], [-5, -108],
    [-8, -95], [-115, -92], [-132, -81], [-139, -19],
  ], 3)
  for (const s of sides) {
    panel(carbon, 38 * s, 4, [[-22, -66], [42, -65], [90, -207], [37, -212], [-16, -95]], 2)
    for (let i = 0; i < 8; i++)
      box(black, 41 * s, -89 - 14 * i, 19 + i * 5, 4, 6, 48, 1, 0.15)
    disc(seam, 42 * s, -56, 24, 9, 4, 12, true)
    disc(edge, 45 * s, -56, 24, 6, 4, 6, true)
  }
}

// A small recessed back plate catches the light even when very little of
// the side is visible. The two raised tabs frame the centre stripe.
function crest({ box, disc, panel }, y, z, w, tint) {
  box(black, 0, y - 27, z, w * 1.44, 56, 16, 6)
  box(seam, 0, y - 26, z + 8, w, 38, 6, 3)
  disc(slate, 0, y - 23, z + 11, 12, 4, 12)
  disc(black, 0, y - 23, z + 14, 8.5, 4, 12)
  disc(edge, 0, y - 23, z + 16, 5, 2, 6)
  box(tint, 0, y - 40, z + 12, 12, 2.5, 2)
  for (const s of sides) {
    const x = s * (w - 14)
    panel(black, x, 14, [[z - 44, y - 4], [z - 15, y + 18], [z, y + 18], [z + 3, y - 8]], 2)
    box(slate, x, y + 8, z + 2, 15, 17, 5, 2)
    box(tint, x, y + 10, z + 5, 9, 5, 2, 0.8)
  }
}

function classic(g) {
  const { piece, box, panel } = g
  shell(piece, black, [[-299, 34, -21, 9, 8], [-206, 39, -46, 14, 9], [50, 43, -51, 11, 8], [72, 34, -36, 2, 8]])
  shell(piece, slate, [[-315, 32, -5, 33, 9], [-289, 43, -9, 54, 13], [52, 43, -9, 54, 13], [68, 37, -7, 48, 10]])
  box(black, 0, 54, -119, 32, 4, 231, 2)
  box(mint, 0, 61, -278, 8, 16, 14, 2)
  for (const s of sides) {
    panel(carbon, s * 43, 2, [[-285, -1], [-274, 28], [-129, 28], [-104, 2]], 1)
    box(edge, 43 * s, 0, -167, 5, 3, 228)
    for (let i = 0; i < 6; i++) box(black, s * 43, 19, 47 - i * 13, 5, 33, 6, 1, -0.35)
  }
  crest(g, 51, 64, 37, mint)
}

function shorty(g) {
  const { piece, disc, box, panel } = g
  shell(piece, carbon, [[-202, 62, -46, 50, 19], [-163, 68, -58, 58, 24], [-81, 66, -53, 60, 21], [51, 46, -46, 45, 15], [73, 32, -37, 32, 14]])
  for (const s of sides) {
    const x = s * 34
    disc(black, x, 3, -331, 33, 298, 20)
    for (const z of [-460, -257, -216]) disc(slate, x, 3, z, 35, 14, 20)
    disc(edge, x, 3, -264, 36, 3, 20)
    panel(black, s * 68, 4, [[-183, -24], [-181, 21], [-114, 26], [-98, -12], [-135, -27]], 2)
    disc(slate, 71 * s, -3, -136, 20, 6, 16, true)
    disc(seam, 74 * s, -3, -136, 12, 4, 8, true)
    box(amber, x, 54, -151, 12, 13, 52, 2, 0.04)
  }
  box(carbon, 0, 29, -338, 32, 22, 254, 5)
  box(edge, 0, 40, -338, 10, 3, 240)
  box(black, 0, -40, -317, 104, 46, 198, 13)
  for (let i = 0; i < 6; i++) box(carbon, 0, -40, -365 + i * 21, 110, 54, 11, 4)
  box(seam, 0, 46, -75, 44, 26, 112, 8)
  box(slate, 0, 53, -51, 24, 22, 62, 4)
  crest(g, 32, 71, 31, amber)
}

function frenzy(g) {
  const { piece, box, panel } = g
  shell(piece, black, [[-337, 31, -32, 38, 9], [-315, 47, -49, 52, 10], [45, 45, -47, 48, 14], [65, 40, -37, 43, 8]])
  shell(piece, carbon, [[-319, 48, -15, 42, 12], [-301, 51, -16, 54, 10], [-144, 51, -15, 54, 10], [-105, 46, -12, 34, 8]])
  panel(black, 0, 64, [[-303, -38], [-292, -113], [-238, -121], [-188, -43]], 5)
  for (const s of sides) {
    panel(slate, 45 * s, 3, [[-112, 4], [-70, 42], [38, 30], [56, -8], [-60, -17]], 1)
    for (let i = 0; i < 5; i++) box(seam, 51 * s, 14, -286 + i * 25, 4, 32, 16, 2, -0.43)
    box(amber, 48 * s, 12, -34, 4, 6, 48)
    panel(carbon, s * 21, 14, [[-266, 52], [-241, 78], [-142, 78], [-116, 49]], 3)
  }
  box(slate, 0, 80, -189, 57, 6, 108, 2)
  for (let i = 0; i < 6; i++) box(black, 0, 84, -230 + i * 16, 57, 4, 6)
  crest(g, 45, 64, 40, amber)
}

function ghost(g) {
  const { piece, box, disc, panel } = g
  disc(black, 0, 4, -400, 26, 220, 20)
  for (const z of [-502, -360, -327]) disc(carbon, 0, 4, z, 28, 13, 20)
  disc(edge, 0, 4, -347, 27, 4, 20)
  shell(piece, black, [[-302, 28, -24, 24, 12], [-268, 37, -32, 41, 13], [-143, 39, -42, 44, 13], [37, 39, -49, 44, 13], [75, 31, -28, 36, 10]])
  shell(piece, slate, [[-259, 18, 37, 47, 4], [-177, 25, 39, 50, 5], [43, 25, 35, 50, 5]])
  for (const s of sides) {
    panel(carbon, s * 38, 3, [[-251, 20], [-44, 23], [16, -1], [-158, -5], [-239, 9]], 1)
    box(edge, 40 * s, 13, -146, 2, 2.4, 128)
    for (let i = 0; i < 6; i++) box(slate, s * 39, 8, 24 - 9 * i, 4, 32, 3, 0, -0.55)
  }
  box(mint, 0, 56, -245, 6, 18, 10, 1)
  crest(g, 43, 69, 30, mint)
}

function bandit(g) {
  const { piece, box, panel, disc } = g
  shell(piece, black, [[-375, 30, -16, 29, 13], [-345, 40, -33, 37, 14], [-212, 43, -51, 38, 12], [61, 41, -44, 33, 12]])
  shell(piece, slate, [[-326, 28, 18, 38, 6], [-272, 40, 3, 68, 19], [-56, 40, -3, 65, 14], [8, 40, 16, 67, 11], [62, 34, 21, 52, 10]])
  box(seam, 0, 65, -120, 22, 6, 252, 2)
  box(amber, 0, 74, -266, 9, 15, 12, 2)
  for (const s of sides) {
    panel(carbon, 43 * s, 5, [[-214, 13], [-124, 12], [-85, -19], [-141, -41], [-211, -34]], 2)
    disc(seam, s * 47, -13, -156, 18, 4, 8, true)
    disc(edge, s * 50, -13, -156, 9, 5, 8, true)
    for (let i = 0; i < 3; i++)
      panel(black, s * 40, 3, [[-26, 11], [-47, 39], [-37, 39], [-15, 11]].map(([z, y]) => [z - 27 * i, y]), 1)
    box(amber, s * 42, 27, -179, 2, 4, 60)
  }
  crest(g, 55, 62, 32, amber)
}

function sheriff(g) {
  const { piece, box, panel, disc } = g
  shell(piece, carbon, [[-431, 30, -20, 47, 10], [-397, 37, -34, 62, 11], [-215, 37, -39, 61, 11], [-143, 43, -20, 60, 10]])
  shell(piece, black, [[-185, 44, -36, 52, 9], [-72, 49, -53, 59, 15], [44, 46, -51, 51, 12], [74, 35, -34, 40, 9]])
  disc(slate, 0, -4, -121, 62, 119, 20)
  for (const z of [-178, -66]) disc(black, 0, -4, z, 64, 13, 20)
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * i / 4
    box(carbon, 61 * Math.cos(a), -4 + 61 * Math.sin(a), -112, 6, 26, 66, 2, 0, 0, a)
  }
  panel(black, 0, 54, [[-423, 42], [-391, 67], [-211, 68], [-48, 69], [3, 46], [-387, 34]], 3)
  box(edge, 0, 71, -225, 9, 3, 310)
  for (const s of sides) {
    panel(slate, s * 37, 4, [[-403, 15], [-358, 41], [-229, 39], [-193, 18], [-278, 9]], 1)
    for (let i = 0; i < 3; i++) box(black, s * 40, 26, -342 + i * 38, 4, 10, 26, 1)
    disc(silver, s * 46, -6, -7, 11, 8, 12, true)
    disc(seam, s * 51, -6, -7, 6, 4, 6, true)
  }
  box(carbon, 0, 60, 23, 30, 29, 66, 5, 0.22)
  for (let i = 0; i < 4; i++) box(slate, 0, 76 - i * 2, 16 + i * 9, 31, 5, 5)
  crest(g, 42, 72, 36, silver)
}

const designs = { classic, shorty, frenzy, ghost, bandit, sheriff }
export function compactShell(id, g) {
  handle(g, id === 'frenzy')
  designs[id](g)
}
