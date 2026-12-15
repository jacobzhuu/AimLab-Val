import { shell } from './shell.js'

const ink = 0x10131a, black = 0x1c2028, shadow = 0x242931, carbon = 0x303642
const grey = 0x404754, trim = 0x59606b, amber = 0xdf9849
const slateGrey = 0x393f48, coalGrey = 0x282d35
const sides = [-1, 1]

// The short diagonal planes matter most at the near end. Vary their position,
// taper and length as well as the side silhouette. The flat middle section
// seats the separate, animated top without changing the glove anchors.
// Rows: break point, shoulder length, drop, chamfer, nose height, side design.
const profiles = {
  stinger:  [-9,  51, 34, 19, 23, 'inset'],
  spectre:  [10,  60, 25, 16, 29, 'sweep'],
  bucky:    [16, 118, 46, 21, 16, 'slide'],
  judge:    [12, 112, 34, 14, 42, 'collar'],
  bulldog:  [67,  65, 14, 13, 36, 'inset'],
  guardian: [-5,  65, 36, 20, 25, 'flute'],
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
      if (id === 'warden') fastener(g, s, w + 6, -13, start - 6, 7)
      else fastener(g, s, w + 10, -17, split - 58, 6)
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
      if (id === 'operator')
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

// This is the core beneath the shaped mantle. Set it back from the
// visible surface to keep the inside planes out of shallow highlights.
function shoulder({ piece }, w, h, start, span, drop, cut) {
  const end = start + span
  shell(piece, shadow, [[-336,w - 7,-74,32,13], [-293,w,-81,h,cut], [-70,w,-81,h,cut],
    [start,w-3,-73,h-7,cut], [end,w-11,-62,h-drop-6,14], [end+8,w-12,-56,h-drop-12,11]])
  shell(piece, carbon, [[-302,w-5,-3,h-4,cut-4], [-267,w+1,-3,h+1,cut],
    [-97,w,-1,h+1,cut], [start,w-4,-7,h-4,cut]])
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
  if (id === 'spectre') {
    // The separated upper bars are part of the visible mantle.
    shell(piece, black, [[280,35,-58,5,12], [318,44,-63,13,16], [406,36,-92,4,11]])
  } else if (open) {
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
    if (id === 'warden') {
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
  if (!slim) {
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

// The near end is strongly foreshortened. Give it a continuous silhouette
// across the shoulder seam, with a separate inset following the local slope.
function mantle(g, id) {
  const { piece, box, panel, disc } = g
  const cover = (c, rows) => shell(piece, c, rows)
  const stripe = (z, y, slope, width, tint = trim) => {
    box(ink, 0, y, z, width + 5, 4, 11, 2, slope)
    box(tint, 0, y + 2, z, width, 2, 5, 1, slope)
  }
  switch (id) {
    case 'stinger':
    case 'guardian': {
      const slim = id === 'guardian'
      const r = slim ? 51 : 55
      cover(grey, [[-112,r-11,-20,43,18], [-68,r,-59,58,r-4], [-16,r,-70,58,r-4],
        [15,r-1,-68,52,r-4], [52,r-4,-57,34,r-7], [72,r-9,-52,22,r-12]])
      stripe(7, 55, 0.24, 31, 0xbeb4a1)
      const radius = slim ? 36 : 39
      disc(carbon, 0, -17, 182, radius, 275, 36)
      disc(black, 0, -17, 85, radius + 1, 4, 32)
      disc(grey, 0, -17, 90, radius + 1.2, 4, 32)
      break
    }
    case 'spectre':
      cover(slateGrey, [[-100,37,1,44,8], [-58,44,-35,48,10], [22,49,-46,52,8],
        [61,51,-39,34,9], [76,48,-36,31,6]])
      cover(black, [[73,47,-33,31,6], [82,46,-29,29,7]])
      for (const s of sides) {
        disc(ink, s * 24, 1, 84, 18, 12, 18)
        disc(trim, s * 24, 1, 193, 14, 218, 18)
        disc(black, s * 24, 1, 92, 16, 5, 18)
      }
      break
    case 'bucky':
      cover(grey, [[-268,38,0,44,12], [-194,48,-49,53,20], [-46,51,-68,57,26],
        [-8,50,-63,54,24], [57,48,-64,35,24], [113,45,-77,15,25], [133,40,-61,9,22]])
      cover(black, [[-50,17,41,57,6], [-29,20,39,59,8], [23,17,29,48,7], [49,13,21,39,5]])
      panel(trim, 0, 18, [[-26, 55], [-18, 66], [5, 62], [19, 46], [-6, 47]], 2)
      cover(carbon, [[101,38,-46,11,18], [132,47,-73,12,24], [202,46,-90,-2,24],
        [312,38,-129,-31,21]])
      box(ink, 0, 42, 32, 19, 7, 16, 3, 0.31)
      box(trim, 0, 46, 32, 12, 3, 11, 1, 0.31)
      stripe(124, 13, 0.10, 29, amber)
      break
    case 'judge':
      cover(slateGrey, [[-196,44,4,50,13], [-124,60,-23,63,17], [-59,62,-41,64,18],
        [4,59,-54,61,18], [51,55,-46,47,21], [102,51,-56,35,23], [162,46,-54,32,23]])
      cover(carbon, [[90,48,-45,36,23], [123,51,-62,39,27], [312,50,-61,38,27]])
      stripe(-16, 63, 0.07, 39, 0xb4b1ab)
      cover(shadow, [[93,41,-25,30,20], [102,50,-24,37,21], [112,48,-25,36,21]])
      box(trim, 0, 37, 105, 39, 2, 3)
      for (const s of sides) {
        panel(black, s * 59, 7, [[-128, 2], [-66, 9], [-55, -28], [-74, -66], [-133, -38]], 3)
        box(shadow, s * 77, -30, -112, 37, 29, 65, 5, -0.44)
      }
      break
    case 'bulldog':
      cover(grey, [[-329,30,20,46,6], [-283,50,-18,62,12], [-229,54,-51,65,13],
        [43,54,-69,65,12], [106,53,-85,59,15], [263,56,-90,52,14], [352,48,-87,39,12]])
      for (const s of sides) {
        panel(carbon, 53 * s, 5, [[-268, 47], [40, 47], [113, 29], [103, 13], [-230, 17]], 2)
        box(black, s * 46, 58, -140, 5, 4, 171, 1)
        panel(slateGrey, 57 * s, 4, [[-245, 25], [50, 24], [73, 11], [49, 2], [-223, 5]], 1)
      }
      break
    case 'phantom':
      cover(grey, [[-258,38,2,43,12], [-203,50,-24,50,17], [-48,55,-51,50,20],
        [1,56,-53,55,24], [53,57,-62,53,29], [104,53,-64,38,28], [150,48,-72,32,28]])
      cover(carbon, [[99,47,-51,37,30], [119,49,-59,39,35], [313,47,-68,31,32]])
      stripe(109, 39, 0.16, 24, 0x998e7e)
      for (const s of sides) {
        panel(black, 53 * s, 4, [[-142, 11], [-68, 9], [-7, -15], [-22, -23], [-113, -4]], 1)
        box(trim, s * 56, 3, -84, 2, 2, 46, 0, 0.21)
      }
      break
    case 'vandal':
      cover(grey, [[-219,33,5,44,15], [-127,49,-5,53,16], [-55,53,-24,59,23],
        [19,57,-28,57,23], [56,56,-35,53,23], [109,54,-47,27,20], [148,49,-56,12,17]])
      cover(shadow, [[-47,15,52,60,3], [-23,21,48,63,6], [15,21,43,60,6], [24,12,44,55,4]])
      cover(trim, [[-39,10,57,61,2], [-14,16,57,64,3], [6,14,55,62,3], [18,8,53,58,2]])
      for (const s of sides) {
        box(black, 38 * s, 55, -63, 8, 3, 23, 1, 0, 0, -0.39 * s)
        box(slateGrey, 38 * s, 56, -67, 8, 3, 12, 1, 0, 0, -0.39 * s)
      }
      cover(black, [[64,12,31,51,5], [76,16,22,46,5], [104,14,16,33,5]])
      for (let i = 0; i < 4; i++) box(trim, 0, 47 - i * 3, 74 + i * 6, 22, 2, 3, 0, 0.47)
      cover(carbon, [[126,42,-48,13,14], [161,48,-55,16,17], [188,47,-67,12,17],
        [213,45,-71,4,16], [290,45,-73,2,13]])
      stripe(164, 17, 0.08, 52, grey)
      break
    case 'warden':
      cover(carbon, [[-120,32,7,48,8], [-54,48,-9,55,11], [16,55,-21,46,10],
        [73,56,-23,42,10], [123,47,-28,32,14], [237,37,-51,1,18]])
      for (const s of sides) box(ink, s * 35, 20, 109, 8, 14, 67, 1, 0.30)
      break
    case 'marshal':
      cover(slateGrey, [[-205,29,1,46,14], [-99,42,-42,55,17], [-49,46,-49,56,19],
        [21,46,-57,52,20], [66,42,-64,32,21], [134,39,-66,3,18], [164,38,-72,-6,16]])
      for (const s of sides)
        shell(piece, grey, [[-87,9,12,55,6], [-31,13,5,65,8], [17,13,7,61,9],
          [66,11,-14,38,8], [112,8,-21,14,7]], s * 28)
      cover(black, [[-36,17,35,59,9], [10,21,32,56,9], [54,20,14,43,7], [94,16,-3,24,8]])
      cover(trim, [[13,11,39,57,5], [30,13,37,59,6], [68,13,21,41,5]])
      for (let i = 0; i < 5; i++) box(shadow, 0, 44 - i * 2.6, 62 + i * 5, 24, 4, 3, 0, 0.49)
      break
    case 'outlaw':
      cover(grey, [[-154,34,24,42,8], [-73,46,-26,51,12], [31,49,-46,50,15],
        [85,48,-52,36,15], [149,45,-61,23,15], [239,37,-71,-2,15]])
      cover(black, [[10,14,36,49,5], [44,23,33,51,8], [103,23,12,38,11], [132,16,11,30,10]])
      box(slateGrey, 0, 44, 82, 30, 10, 47, 4, 0.22)
      stripe(87, 49, 0.23, 24)
      stripe(115, 35, 0.25, 9, 0xb66441)
      break
    case 'operator':
      cover(grey, [[-215,42,8,52,9], [-149,56,-45,65,17], [39,58,-43,67,13],
        [100,51,-32,39,13], [191,49,-43,33,13]])
      cover(coalGrey, [[-136,22,45,68,7], [-63,32,28,83,13], [9,34,22,82,14],
        [39,29,24,76,12], [78,27,24,56,9]])
      cover(shadow, [[4,21,48,77,6], [31,26,38,95,8], [58,23,39,93,5], [74,21,32,59,6]])
      panel(coalGrey, 0, 37, [[54, 91], [59, 91], [78, 56], [74, 49], [53, 60]], 2)
      disc(black, 0, 77, 67, 9, 8)
      disc(carbon, 0, 77, 72, 6, 4)
      for (const s of sides) box(amber, s * 4, 59, 77, 9, 2, 3, 0, 0, 0, s * 0.67)
      for (const s of sides) {
        box(black, s * 32, 58, 7, 12, 31, 67, 4)
        box(trim, s * 32, 73, 9, 7, 6, 53, 2)
        box(carbon, s * 41, 29, 114, 22, 37, 57, 4, 0.31)
      }
      stripe(117, 39, 0.07, 14, amber)
      break
    case 'ares':
      cover(slateGrey, [[-189,48,18,57,12], [-124,66,-45,66,21], [21,70,-58,66,23],
        [75,63,-63,51,26], [115,59,-70,35,28], [138,57,-71,32,27]])
      cover(carbon, [[117,55,-57,31,25], [141,57,-72,30,24], [241,49,-74,18,25]])
      break
    case 'odin':
      // A side grip under the palm, with a lighter collar at the root.
      disc(black, -135, -15, -438, 29, 208, 20, true)
      disc(trim, -72, -15, -438, 34, 26, 20, true)
      disc(ink, -225, -15, -438, 33, 18, 20, true)
      box(shadow, -53, -17, -438, 46, 69, 92, 11)
      cover(slateGrey, [[-277,54,-11,57,12], [-161,70,-41,65,15], [-118,81,-64,74,19],
        [-25,80,-68,76,22], [10,68,-67,54,15], [129,63,-77,49,16], [247,54,-76,34,13]])
      cover(carbon, [[-5,47,24,47,9], [21,61,21,55,13], [137,59,19,50,12], [198,44,14,43,7]])
      for (const s of sides) box(ink, s * 41, 54, 51, 4, 4, 65, 1, 0.043)
      box(shadow, 0, 70, -13, 79, 16, 26, 4, 0.46)
      box(ink, 0, 73, -5, 69, 8, 19, 2, 0.46)
      box(amber, 0, 77, -4, 48, 2, 3, 0, 0.46)
      // A segmented accent strip around the exterior of the large case.
      for (let i = 0; i < 4; i++) {
        const z = -245 + i * 40
        box(black, -94, -26, z, 61, 43, 39, 5)
        disc(0x956b32, -121, -23, z, 19, 21, 16, true)
        disc(0xc2a268, -133, -23, z, 16, 4, 16, true)
        disc(grey, -136, -23, z, 9, 3, 12, true)
      }
      break
  }
  if (id === 'vandal' || id === 'stinger' || id === 'ares' || id === 'bulldog') {
    const z = id === 'bulldog' ? -369 : id === 'ares' ? -301 : -256
    const x = id === 'ares' ? 104 : 71
    disc(black, -x, 3, z, 11, x, 12, true)
    box(carbon, -x * 1.38, 3, z, 0.47 * x, 25, 36, 5)
  }
}

export function longShell(id, [length, w, front, tailKind, tip], g) {
  const [start, span, drop, cut, height, style] = profiles[id]
  const h = w >= 54 ? 57 : 46
  shoulder(g, w, h, start, span, drop, cut)
  cheek(g, id, w, h, start, style)
  jacket(g, id, w, front, height, style)
  nose(g, id, length, front, tip)
  tail(g, id, tailKind, w, start + span, h - drop)
  mantle(g, id)
  g.panel(black, 0, 58, [[-54,-37],[46,-39],[91,-224],[66,-239],[-6,-229]], 6)
  g.box(ink, 0, -229, 42, 80, 19, 98, 4, 0.08)
  g.panel(shadow, 0, 27, [[-161,-51], [-145,-120], [-111,-139], [-18,-139],
    [-20,-123], [-109,-122], [-129,-109], [-135,-51]], 3)
}
