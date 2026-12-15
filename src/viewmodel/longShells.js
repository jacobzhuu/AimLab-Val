import { shell } from './shell.js'

const ink = 0x10131a, black = 0x1c2028, shadow = 0x242931, carbon = 0x303642
const grey = 0x404754, trim = 0x59606b, amber = 0xdf9849
const sides = [-1, 1]

// The short diagonal planes matter most at the near end. Vary their position,
// taper and length as well as the side silhouette. The flat middle section
// seats the separate, animated top without changing the glove anchors.
// Rows: break point, shoulder length, drop, chamfer, nose height, side design.
const profiles = {
  stinger:  [22,  53, 32, 10, 23, 'inset'],
  spectre:  [40,  83, 22, 16, 29, 'sweep'],
  bucky:    [16, 118, 46, 21, 16, 'slide'],
  judge:    [12, 112, 34, 14, 42, 'collar'],
  bulldog:  [67,  65, 14, 13, 36, 'inset'],
  guardian: [31,  67, 26, 16, 25, 'flute'],
  phantom:  [41, 127, 21, 21, 31, 'sweep'],
  vandal:   [46,  78, 41, 16, 30, 'step'],
  warden:   [57,  81, 28, 11, 37, 'ridge'],
  marshal:  [24,  80, 39, 17, 18, 'slide'],
  outlaw:   [39,  69, 19, 13, 35, 'collar'],
  operator: [49,  64, 26, 17, 32, 'flute'],
  ares:     [21,  98, 39, 20, 28, 'ridge'],
  odin:     [51,  82, 19, 12, 49, 'collar'],
}

function fastener({ disc, box }, side, x, y, z, r = 6) {
  disc(ink, x * side, y, z, r + 1, 3, 12, true)
  disc(trim, (x + 1.7) * side, y, z, r * 0.79, 2, 10, true)
  disc(shadow, (x + 3.1) * side, y, z, r * 0.56, 1, 6, true)
  box(ink, (x + 3.8) * side, y, z, 0.7, 1.2, r * 0.94, 0, -0.66)
}

// Construct each inset as a dark floor inside a lip. The offset between
// the two avoids flicker even when these narrow planes are foreshortened.
function recess(g, s, x, y, z, width, height, tilt = 0) {
  g.box(trim, s * x, y, z, 3, height + 3, width + 3, 1.2, tilt)
  g.box(ink, s * (x + 1.5), y + 0.6, z, 2, height, width, 0.8, tilt)
  g.box(shadow, s * (x + 2.6), y - 0.21 * height, z, 0.65, 1.6, width - 3, 0, tilt)
}

function cheek(g, id, w, h, start, style) {
  const { panel, box, disc } = g
  for (const s of sides) {
    const layer = (c, d, points, bevel = 1.5) => panel(c, (w + d) * s, 3, points, bevel)
    const shoulder = h - 23
    const end = start + 24
    if (style === 'step' || style === 'ridge') {
      const split = id === 'ares' ? -124 : id === 'warden' ? -81 : -41
      layer(black, 1, [[-318, 15], [-302, shoulder], [start, shoulder],
        [end, 5], [end - 23, -36], [-289, -36], [-317, -8]])
      layer(grey, 4, [[-313, 11], [-300, shoulder - 5], [split, shoulder - 5],
        [split + 26, -9], [split + 15, -23], [-282, -23]])
      layer(carbon, 7, [[-310, 12], [split - 3, shoulder - 8], [split + 11, 0], [-295, -3]])
      layer(carbon, 4, [[split + 13, shoulder - 5], [start, shoulder - 5], [end - 4, 2],
        [end - 26, -30], [split + 42, -30], [split + 29, -7]])
      if (style === 'step') {
        recess(g, s, w + 9, 8, -222, 105, 7)
        box(trim, s * (w + 8), -23, -118, 3, 2, 117)
      } else {
        for (let i = 0; i < 4; i++) recess(g, s, w + 9, 4, -283 + 29 * i, 12, 17, 0.43)
        box(ink, s * (w + 9), -10, -129, 13, 17, 39, 4)
      }
      fastener(g, s, w + 6, -13, start - 6, 7)
    } else if (style === 'sweep' || style === 'slide') {
      const smooth = style === 'sweep'
      const bend = smooth ? -132 : -70
      layer(black, 0, [[-327, shoulder - 6], [-87, shoulder - 6], [end, 7],
        [end - 10, -25], [-92, -49], [-285, -49], [-328, -29]])
      layer(carbon, 3, [[-330, 7], [-301, shoulder - 11], [bend, shoulder - 11],
        [start + 9, -1], [start - 33, -22], [bend - 16, -38], [-290, -38], [-330, -26]], 2.4)
      layer(grey, 6, [[-321, -7], [bend, -1], [start - 38, -13], [bend - 9, -22], [-294, -23]])
      recess(g, s, w + 8, -11, -211, smooth ? 133 : 93, 9)
      if (!smooth) {
        disc(black, s * (w + 8), 1, -85, 12, 16, 20, true)
        disc(trim, s * (w + 16), 1, -85, 8, 4, 16, true)
        box(black, s * (w + 24), 2, -68, 22, 21, 46, 9, -0.11)
      } else {
        for (let j = 0; j < 3; j++) box(shadow, s * (w + 6), -7, start - 20 + 11 * j, 5, 21, 5, 1, -0.4)
      }
    } else if (style === 'flute') {
      layer(ink, 0, [[-314, 19], [end - 18, 19], [end, -8], [end - 33, -44], [-271, -44], [-317, -12]])
      disc(shadow, s * (w + 2), 0, -146, 19, 261, 20)
      for (const [color, z, r, d] of [[carbon,-102,20,123], [trim,-126,20.6,6], [black,-59,21,21]]) {
        disc(color, s * (w + 2), 0, z, r, d, 20)
      }
      disc(black, s * (w + 16), 0, -58, 11, 34, 12, true)
      disc(grey, s * (w + 35), 0, -58, 14, 18, 12, true)
      disc(ink, s * (w + 44), 0, -58, 9, 3, 12, true)
      layer(carbon, 3, [[-19, 13], [end - 20, 13], [end - 4, -9], [end - 35, -39], [-24, -39]])
    } else if (style === 'inset') {
      layer(grey, 1, [[-318, -20], [-291, 21], [-83, 21], [-45, -40], [-67, -53], [-284, -53]])
      layer(black, 4, [[-293, -7], [-278, 12], [-113, 12], [-79, -32], [-260, -32]])
      layer(carbon, 7, [[-275, -8], [-257, 4], [-122, 4], [-104, -22], [-252, -22]])
      for (let j = 0; j < (id === 'stinger' ? 4 : 6); j++) {
        recess(g, s, w + 2, -5, -51 + 18 * j, 8, 30, -0.51)
      }
      fastener(g, s, w + 9, -8, -149)
    } else {
      layer(grey, 0, [[-312, 12], [-293, shoulder], [start, shoulder], [end, -4], [end - 34, -44], [-285, -44]])
      layer(shadow, 3, [[-304, 10], [-288, shoulder - 7], [-64, shoulder - 7], [-35, -32], [-277, -32]])
      const count = id === 'judge' ? 5 : id === 'outlaw' ? 3 : 7
      for (let i = 0; i < count; i++) {
        const z = -266 + i * (181 / (count - 1))
        box(carbon, s * (w + 7), -1, z, 8, 45, 17, 3, -0.25)
        box(grey, s * (w + 10), -1, z, 4, 31, 8, 1, -0.25)
      }
      const r = id === 'judge' ? 34 : id === 'odin' ? 24 : 17
      disc(black, s * (w + 5), -5, -9, r, 11, 14, true)
      disc(trim, s * (w + 11), -5, -9, r * 0.76, 4, 14, true)
      disc(carbon, s * (w + 14), -5, -9, r * 0.63, 5, 14, true)
      fastener(g, s, w + 17, -5, -9, 7)
    }
    fastener(g, s, w, -49, -261)
    // Narrow boundary in the shadow below the upper jacket.
    box(ink, s * w, -57, -164, 3, 3, 216)
  }
}

// The near surface fills much of the lower-right corner. Loft it as a
// continuous slope so marks sit on the same plane through a wrist turn.
function shoulder(g, w, h, start, span, drop, cut, style) {
  const { piece, box, panel } = g
  const end = start + span
  const slim = style === 'sweep' || style === 'slide'
  const low = h - drop, half = w - (slim ? 3 : 6)
  const tilt = Math.atan2(drop, span)
  const mid = (start + end) / 2
  const along = (color, x, t, offset, width, depth, length, bevel = 0) =>
    box(color, x, h - t * drop + offset, start + t * span, width, depth, length, bevel, tilt)
  shell(piece, shadow, [[-336,w - 7,-74,32,13], [-293,w,-81,h,cut], [-50,w,-81,h,cut],
    [start,w,-73,h,cut], [end,half,-62,low,13], [end+13,half-4,-56,low-6,11]])
  shell(piece, carbon, [[-295,w-3,2,h+1,cut-3], [start,w+0.5,-1,h+1,cut],
    [end,half+1,low-34,low+1,12], [end+5,half-1,low-31,low-2,11]])
  if (style === 'step' || style === 'collar') {
    const wide = style === 'collar'
    along(black, 0, 0.54, 1.7, wide ? 47 : 29, 4, span * 0.57, 2)
    along(ink, 0, 0.54, 4, wide ? 40 : 22, 2.3, span * 0.48, 1)
    for (let i = 0; i < 3; i++) {
      along(grey, 0, 0.41 + 0.13 * i, 5.8, wide ? 37 : 18, 2.5, 5, 1)
    }
  } else if (style === 'inset' || style === 'ridge') {
    for (const s of sides) {
      along(ink, 14 * s, 0.5, 1.7, 9, 3, span * 0.73, 1)
      along(trim, 14 * s, 0.44, 3.6, 4.5, 1.6, span * 0.43, 0.7)
    }
    along(grey, 0, 0.51, 2, 11, 4, span * 0.73, 1)
  } else if (style === 'flute') {
    along(black, 0, 0.55, 2, 32, 4, span * 0.69, 2)
    along(trim, 0, 0.51, 4.5, 23, 2, span * 0.43, 1)
    along(black, 0, 0.51, 5.5, 15, 2, span * 0.32)
  } else {
    along(black, 0, 0.78, 1.4, (half - 14) * 2, 2, 3)
    along(grey, 0, 0.78, 2, (half - 18) * 2, 1.5, 1.2)
  }
  for (const s of sides) {
    if (style === 'step' || style === 'ridge') {
      panel(black, s * (w - 2), 4, [[start + 2, h-29], [end, low-19], [end+6, low-34],
        [mid, low-44], [start+13,h-56]], 1.1)
      box(grey, s * w, low-13, mid-3, 3, 3, span * 0.58, 0, tilt * 0.67)
    }
    // Sculpt the long narrow border where the plate turns toward the light.
    if (!slim) box(grey, s * (w-cut-2), h+1, (start-284)/2, 2.5, 2, start+284)
  }
}

function tail(g, id, kind, w, z, level) {
  const { piece, box, disc, panel } = g
  const open = kind === 'fork' || kind === 'rail'
  const slim = id === 'guardian' || id === 'marshal' || id === 'stinger'
  const flat = id === 'bulldog' || id === 'outlaw'
  const y = level - (open ? 8 : 3)
  const r = Math.min(w, slim ? 32 : 42)
  const dip = kind === 'slope' ? 44 : open ? 12 : 0
  const pad = slim ? 408 : 443
  if (open) {
    const twin = kind === 'fork'
    for (const offset of twin ? [0, -46] : [0]) {
      const size = twin ? 15 : r - 5, centre = y - size + offset
      disc(shadow, 0, centre, (z + pad - 96) / 2, size, pad - z - 64, 20)
      disc(ink, 0, centre, z + 10, size + 3, 16, 20)
      disc(grey, 0, centre, z + 20, size + 2, 4, 20)
    }
    if (id === 'stinger') {
      for (const s of sides) box(carbon, s * 17, y-36, 243, 7, 65, 30, 3, -0.48)
    } else {
      const t = id === 'vandal' ? z + 30 : z + 65
      shell(piece, carbon, [[t,r-6,y-59,y-7,11], [t+18,r+4,y-68,y+2,17],
        [pad-58,r+3,y-79,y-5,15], [pad-16,r-2,y-75,y-21,11]])
      for (const s of sides) {
        panel(black, s*(r+4), 3, [[t+19,y-27], [pad-72,y-33], [pad-84,y-54], [t+25,y-50]], 1.2)
        for (let i = 0; i < 4; i++) box(grey, s*(r+6), y-40, t+39+i*17, 4, 22, 5, 0, -0.25)
      }
    }
  } else {
    const height = flat ? 114 : slim ? 78 : 88
    shell(piece, black, [[z-18,r-4,y-72,y-3,11], [z+16,r+1,y-height,y,15],
      [pad-75,r,y-height-dip,y-dip,13], [pad,r-7,y-height-23-dip,y-dip-22,10]])
    const t = z + (flat ? 49 : 19)
    const drop = dip / (pad - z - 91)
    const end = pad-80
    shell(piece, carbon, [[t,r-3,y-30,y-5,8], [t+15,r+4,y-41,y+6,12],
      [end,r+4,y-42-dip,y+6-dip,13], [end+23,r-2,y-34-dip,y-3-dip,8]])
    const tilt = Math.atan(drop)
    if (id === 'warden' || id === 'judge' || id === 'odin' || id === 'bulldog') {
      for (let i = 0; i < 4; i++) {
        const dz = 36 + i*18
        box(shadow, 0, y+6-(dz-15)*dip/(end-t-15), t+dz, r+27, 4, 7, 1, tilt)
      }
    }
    for (const s of sides) {
      panel(shadow, r*s, 5, [[z+17,y-42], [end,y-44-dip], [pad-21,y-104-dip],
        [end-7,y-87-dip], [z+49,y-74]], 1.5)
      fastener(g, s, r+2, y-58, z+56)
    }
  }
  panel(shadow, 0, 2*r, [[pad-143,y-dip-17], [pad-78,y-dip-10], [pad,y-dip-43],
    [pad+17,-182], [pad-27,-174], [pad-78,y-dip-89], [pad-126,y-dip-76]], 5)
  box(ink, 0, (y-dip-221)/2, pad+10, r*2+15, 154+y-dip, 24, 6, -0.12)
  for (let i=0; i<6; i++) box(shadow, 0, -160+16*i, pad+27-2*i, r*2+9, 7, 6, 1, -0.12)
}

function jacket(g, id, w, front, height, style) {
  const { piece, disc, box, panel } = g
  const slim = style === 'slide'
  const heavy = w >= 54
  const width = Math.min(w, 49)
  const y = slim ? -43 : -55
  const z = -front
  const cap = z + 44
  shell(piece, carbon, [[z,width-13,y+9,height-14,9], [cap,width-2,y,height,12],
    [-359,width,y,height,13], [-308,w-2,-65,35,11]])
  // The supporting fingers all wrap the same contact region. Narrow the
  // decorative facets before it and blend toward the centre after it.
  shell(piece, black, [[-550,28,-64,-22,9], [-507,39,-83,-20,11],
    [-360,39,-83,-20,10], [-316,34,-63,-14,11]])
  const cutouts = {stinger:4, spectre:3, judge:5, bulldog:3, guardian:5, phantom:4,
    vandal:4, warden:5, outlaw:4, operator:5, ares:4, odin:6}
  const count = cutouts[id] ?? 0
  const pitch = (-355 - cap) / Math.max(count, 1)
  for (const s of sides) {
    const x = s * (width-1)
    if (slim) {
      panel(shadow, x, 5, [[z+39, -9], [-310,-6], [-335,-40], [cap,-40]], 2)
      for (let i = 0; i < (id === 'bucky' ? 9 : 4); i++) {
        box(black, x, -29, cap+14+i*29, 10, 30, 12, 3, 0.29)
      }
    } else {
      panel(shadow, x, 4, [[cap-8,height-19], [-352,height-16], [-320,-5],
        [-359,-33], [cap+11,-26], [cap-13,-11]], 1.5)
      const diagonal = style === 'ridge' || style === 'inset'
      for (let j = 0; j < count; j++) {
        const size = Math.min(36, pitch * (diagonal ? 0.36 : 0.58))
        recess(g,s,width+2, height-29,cap+(j+0.5)*pitch,size,diagonal?24:13,diagonal?-0.5:0)
      }
      box(black, s*width, -37, (cap-353)/2, 5, 6, -353-cap, 2)
    }
    if (heavy || style === 'ridge') fastener(g, s, width+2, -18, -365)
  }
  if (id === 'stinger' || id === 'operator' || heavy) {
    const steps = Math.floor((-316-cap)/28)
    for (let i = 0; i < steps; i++) box(grey,0,height+3,cap+28*i,45,9,17,1)
  } else if (!slim) {
    const width = id === 'phantom' ? 23 : 17
    shell(piece, shadow, [[cap-23,width-6,height-8,height,3], [cap+8,width,height-5,height+7,5],
      [-349,width,height-4,height+7,4], [-318,width-4,height-3,height+4,3]])
    for (const s of sides) box(grey, s*(width-5), height+7, (cap-340)/2, 2, 1.5, -370-cap)
  }
  if (id === 'vandal' || id === 'ares' || id === 'guardian') {
    panel(shadow, 0, 27, [[z-34,1], [z-17,61], [z+6,62], [z+43,8], [z+29,-24], [z-24,-23]], 3)
    for (const s of sides) {
      box(black, s*15, 62, z-6, 7, 31, 23, 2)
      disc(grey, s*17, 0, z-8, 7, 4, 10, true)
    }
    box(trim, 0, 65, z-7, 6, 17, 8)
  } else if (id !== 'marshal') {
    box(black,0,height+4,cap,30,21,44,5)
    box(grey,0,height+16,cap,8,10,22,2)
    box(amber,0,height+16,cap+11,4,5,2)
  }
}

function nose(g, id, length, front, tip) {
  const { box, disc, piece } = g
  const span = length - front
  const split = id === 'outlaw'
  const smooth = tip === 'cowl'
  const thick = id === 'operator' || id === 'odin'
  const radius = smooth ? 32 : thick ? 34 : split ? 23 : tip === 'vent' ? 27 : 21
  const cap = span * (smooth ? 0.9 : split ? 0.62 : id === 'warden' ? 0.58 : 0.36)
  for (const s of split ? [-1, 1] : [0]) {
    const x = 22 * s, z = -length
    disc(black, x, 0, -front, radius+3, 47, 16)
    disc(carbon, x, 0, -front-span/2+4, split ? 18 : 17, span-10, 20)
    if (thick || id === 'warden') {
      shell(piece, shadow, [[z,radius-5,6-radius,radius-6,9], [z+11,radius,-radius,radius,11],
        [z+cap-29,radius,-radius,radius,11], [z+cap,22,-20,20,8]])
      for (const side of sides) {
        for (let i = 0; i < 3; i++) recess(g,side,radius,0,z+20+(cap-60)*i/2,10,18,-0.26)
      }
    } else {
      disc(shadow, x, 0, z+cap/2, radius, cap, 24)
      for (const a of [9,cap-11]) disc(black, x, 0, z+a, radius+1, 8, 24)
      disc(grey, x, 0, z+14, radius+1.2, 2, 24)
      if (tip === 'vent') {
        for (let i=0; i<3; i++) disc(black, x, 0, z+(0.25+0.23*i)*cap, radius+3, 10, 16)
      }
    }
    disc(ink, x, 0, -length, radius*0.68, 2, 20)
  }
  if (tip === 'parallel') {
    disc(carbon, 0, -46, 18-length+span/2, 20, span-12, 20)
    box(black, 0, -23, -length+66, 52, 101, 28, 8)
    if (id === 'bucky') {
      shell(piece, black, [[-837,24,-60,-21,10], [-797,41,-70,-12,14], [-566,40,-73,-18,11]])
      for (let i=0; i<10; i++) box(shadow, 0, -44, -784+i*21, 85, 62, 12, 6)
    }
  }
}

export function longShell(id, [length, w, front, tailKind, tip], g) {
  const [start, span, drop, cut, height, style] = profiles[id]
  const h = w >= 54 ? 57 : 46
  shoulder(g, w, h, start, span, drop, cut, style)
  cheek(g, id, w, h, start, style)
  jacket(g, id, w, front, height, style)
  nose(g, id, length, front, tip)
  tail(g, id, tailKind, w, start + span, h - drop)
  g.panel(black, 0, 58, [[-54,-37],[46,-39],[91,-224],[66,-239],[-6,-229]], 6)
  g.box(ink, 0, -229, 42, 80, 19, 98, 4, 0.08)
  g.panel(shadow, 0, 27, [[-161,-51], [-145,-120], [-111,-139], [-18,-139],
    [-20,-123], [-109,-122], [-129,-109], [-135,-51]], 3)
}
