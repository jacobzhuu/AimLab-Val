import { stingerBody, spectreBody } from './smgPortraits.js'
import { aresBody, odinBody } from './heavyPortraits.js'
import { judgeBody } from './scatterPortraits.js'
import { buckyBody, marshalBody } from './cyclingShells.js'
import { curved, shell } from './shell.js'
import { bulldogBody, guardianBody, phantomBody } from './sculptedShells.js'

const ink = 0x10131a, black = 0x1c2028, shadow = 0x242931, carbon = 0x303642
const grey = 0x404754, trim = 0x59606b, amber = 0xdf9849
const slateGrey = 0x393f48, coalGrey = 0x282d35
const sides = [-1, 1]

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

function tail(g, id, kind, w, z, level) {
  const { piece, box, disc, panel } = g
  const open = kind === 'fork' || kind === 'rail'
  const slim = id === 'marshal'
  const flat = id === 'outlaw'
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
    const t = id === 'vandal' ? z + 30 : z + 65
    shell(piece, carbon, [[t,r-6,y-59,y-7,11], [t+18,r+4,y-68,y+2,17],
      [pad-58,r+3,y-79,y-5,15], [pad-16,r-2,y-75,y-21,11]])
    for (const s of sides) {
      panel(black, s*(r+4), 3, [[t+19,y-27], [pad-72,y-33], [pad-84,y-54], [t+25,y-50]], 1.2)
      for (let i = 0; i < 4; i++) box(grey, s*(r+6), y-40, t+39+i*17, 4, 22, 5, 0, -0.25)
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

// The near-facing shoulders dominate the first-person silhouette. Each
// portrait continues through the broadside turn, including the hidden side.
function vandalBody(g) {
  const { box, piece, disc, panel } = g
  disc(carbon, 0, 0, -765, 19, 357, 24)
  for (const [z, size, depth, paint] of [[-911,27,100,black],[-905,28,61,carbon],
    [-876,29,12,shadow],[-864,25,10,grey],[-955,28,8,ink],[-961,18,1,ink]])
    disc(paint, 0, 0, z, size, depth, 24)
  // Layer the tapered fore-end above the glove. Keep the narrow vents
  // parallel to the sloping top, including in the opposite inspection pose.
  shell(piece, shadow, [[-808,21,-33,32,10],[-788,28,-44,39,13],
    [-683,32,-49,44,12],[-585,44,-65,44,12],[-342,49,-78,47,12],[-277,47,-69,41,11]])
  shell(piece, grey, [[-789,23,-12,34,9],[-726,34,-17,49,14],
    [-625,41,-21,47,11],[-344,49,-21,49,13],[-302,44,-34,45,12]])
  shell(piece, carbon, [[-640,29,-66,-16,12],[-587,46,-81,-16,13],
    [-365,52,-91,-15,14],[-285,44,-80,-11,15]])
  for (const s of sides) {
    panel(carbon,s*19,9,[[-812,15],[-797,62],[-786,68],[-768,67],[-754,35],[-730,12]],2)
    box(black,s*16,69,-790,9,27,21,2,0,0,-s*.11)
    disc(trim, s*26, 22,-775,5,3,12,true)
    for (let i=0;i<4;i++) recess(g,s,36+i*1.9,19,-688+i*51,30,17,-.12)
    panel(shadow,s*47,4,[[-628,-19],[-308,-22],[-296,-51],[-352,-67],[-539,-65]],2)
    box(ink,s*50,-25,-459,3,6,291,1)
    box(grey,s*52,-21,-459,2,2,282)
  }
  box(black,0,68,-792,5,24,8)
  // Soft crown flowing down to the darker, inset back.
  curved(piece, grey, [[-359,46,-74,38,12],[-316,55,-102,50,16],
    [-242,60,-146,61,17],[-88,64,-114,68,19],[-26,65,-104,66,18],
    [17,66,-95,58,19],[64,64,-92,22,17],[92,62,-80,9,13]])
  shell(piece,shadow,[[-303,53,-136,-17,12],[-219,67,-155,-11,13],
    [-91,66,-103,-13,13],[14,63,-88,-12,15],[87,54,-83,-18,10]])
  for (const s of sides) {
    panel(carbon,s*62,5,[[-312,3],[-229,16],[-37,18],[29,-23],[2,-82],[-280,-127]],2)
    panel(grey,s*65,4,[[-303,0],[-219,10],[-39,10],[15,-24],[-251,-34],[-310,-21]],1.4)
    box(ink,s*68,-6,-223,3,8,158,1)
    box(trim,s*69,-1,-224,1,1.5,155)
    fastener(g,s,65,-61,-120,7)
    fastener(g,s,65,-53,-21,5)
    box(ink,s*37,58,-122,7,5,23,1.2,0,0,-s*.45)
  }
  disc(ink,-70,10,-387,9,99,14,true)
  box(black,-106,10,-387,43,18,40,3,-.11)
  // Foreshortened inset, above a second ribbed inset on the return curve.
  curved(piece,shadow,[[-119,12,58,67,5],[-98,25,58,70,7],[-47,26,59,70,7],[-28,18,55,67,4]])
  box(ink,0,42,36,31,7,44,4,.64)
  for (let i=0;i<5;i++) box(trim,0,58-4.55*i,23+6*i,27,2.4,2.5,.7,.64)
  curved(piece, shadow, [[67,60,-76,16,16],[86,63,-85,14,18],[107,64,-93,11,19],
    [174,58,-106,1,19],[274,48,-105,-14,14],[345,41,-101,-23,12]])
  shell(piece,black,[[91,63,-80,12,17],[96,66,-82,15,18],[102,66,-82,14,18],[106,63,-81,12,17]])
  shell(piece,trim,[[96,60,-12,14,12],[98,63,-12,15.5,13]])
  for (const s of sides) panel(black,s*49,4,[[167,-38],[304,-45],[283,-84],[159,-74]],2)
}

function operatorBody(g) {
  const { piece,box,disc,panel } = g
  // Continuous bottom plane under the dark seam of the upper cover.
  curved(piece,carbon,[[-758,35,-56,26,14],[-716,53,-85,28,19],
    [-561,59,-93,30,21],[-410,64,-114,30,16],[-263,72,-135,33,13],
    [-114,75,-136,37,15],[46,74,-123,42,16],[144,63,-103,24,13],[277,48,-99,13,14]])
  shell(piece,ink,[[-718,29,19,42,6],[-614,56,25,43,8],[-328,63,29,47,8],[-71,72,34,54,10],[72,65,35,52,6]])
  shell(piece,grey,[[-669,31,33,58,10],[-627,52,38,86,15],[-409,59,42,90,12],
    [-146,67,45,94,13],[1,66,52,98,12],[39,59,55,94,13],[51,57,49,84,11]])
  for (const s of sides) {
    panel(grey,s*66,6,[[-451,16],[-122,25],[19,22],[57,-1],[19,-83],[-274,-119],[-369,-92]],3)
    panel(shadow,s*70,4,[[-385,-81],[-258,-108],[-41,-88],[-68,-73],[-293,-68]],1)
    box(ink,s*61,45,-319,5,6,446,1)
    box(trim,s*60,50,-310,3,3,411,1)
    panel(0xa96538,s*77,2,[[-93,13],[-72,6],[-91,-2]],.8)
    for (let i=0;i<3;i++) recess(g,s,52,63,-600+i*24,9,23,-.31)
    for (let i=0;i<4;i++) recess(g,s,72,20,-51+11*i,7,8,.23)
    fastener(g,s,70,-74,-157)
  }
  disc(grey,0,8,-985,21,528,26)
  disc(coalGrey,0,8,-786,26,93,24)
  shell(piece,shadow,[[-1302,31,-19,34,12],[-1292,36,-20,38,13],
    [-1279,36,-20,38,13],[-1276,33,-19,37,12],[-1182,34,-22,38,9],[-1158,26,-16,31,9]])
  for (const s of sides) for (let j=0;j<3;j++) recess(g,s,34,7,-1261+29*j,16,24,-.32)
  disc(ink,0,7,-1302,20,2,24)
  // Inset near face with small warm marks; the slab and bevels all rotate
  // with the model. No camera-facing plane is involved.
  curved(piece,coalGrey,[[8,49,-32,86,14],[38,47,-17,91,12],
    [66,42,-31,88,11],[101,39,-54,40,9],[124,39,-66,22,10]])
  box(shadow,0,69,83,58,62,9,3,-.59)
  disc(ink,0,71,87,10,7,24)
  disc(0x12141c,0,71,92,7.7,4,18)
  box(trim,0,89,74,32,3,4,1,.55)
  box(0xc28540,0,89,77,25,1,2)
  for(const s of sides) {
    box(amber,s*3,52,102,8,4,3,.5,0,0,s*.72)
    panel(slateGrey,s*46,8,[[28,74],[58,76],[91,40],[76,23],[58,39],[43,43]],2)
    panel(trim,s*50,2,[[31,78],[54,77],[63,71],[52,73],[32,73]],1)
  }
  shell(piece,shadow,[[75,68,-94,40,17],[135,72,-100,36,16],[209,64,-111,15,14],[343,46,-115,-15,12]])
  shell(piece,ink,[[113,23,22,41,7],[132,27,21,42,8],[194,30,13,26,7]])
  disc(0x9f372c,0,37,152,3,6,14)
}

// These two models have shop art only. Keep the distinctive angular
// Warden and the parallel Outlaw silhouettes through the reverse hold.
function catalogBody(id, length, w, front, g) {
  const { box, disc, piece, panel } = g
  const fork = id === 'outlaw'
  const z = -length, tip = -front
  const slots = fork ? 4 : 5
  for (const s of fork ? sides : [0]) {
    const x = s * 22
    disc(black, x, 0, tip, fork ? 23 : 32, 53, 20)
    disc(carbon, x, 0, (tip+z)/2, fork ? 18 : 21, tip-z-8, 24)
    if (fork) {
      disc(shadow, x, 0, z+130, 22, 260, 26)
      for (const t of [8, 224, 252]) disc(ink,x,0,z+t,23,8,24)
      disc(grey,x,0,z+14,23,3,24)
    } else {
      shell(piece,shadow,[[z,28,-26,25,9],[z+12,34,-32,32,11],
        [z+174,34,-32,32,9],[z+202,25,-24,24,7]])
      for (const p of sides) for(let j=0;j<3;j++) recess(g,p,34,2,z+39+j*49,13,25,-.31)
    }
    disc(ink, x, 0, z, 15, 2, 20)
  }
  shell(piece,carbon,[[tip,w-9,-38,26,11],[tip+35,w-2,-65,36,14],[-380,w,-69,37,12],[-292,w,-74,40,12]])
  shell(piece,shadow,[[-542,32,-73,-20,12],[-514,43,-88,-24,12],[-363,44,-89,-24,11],[-306,39,-65,-14,13]])
  box(black,0,42,tip+43,36,26,48,4)
  box(slateGrey,0,60,tip+43,8,13,23,2)
  box(amber,0,59,tip+55,4,6,2)
  shell(piece,grey,[[tip+49,17,28,42,5],[-379,17,32,44,6],[-318,13,31,38,4]])
  curved(piece,carbon,[[-367,w-4,-74,34,12],[-321,w+3,-88,51,16],
    [-120,w+6,-92,54,19],[20,w+6,-82,51,16],[95,w+5,-65,39,15],[153,w,-68,23,14],[239,37,-71,-1,16]])
  for(const s of sides) {
    panel(shadow, s*(w+6), 4, [[-312,13],[-284,32],[35,30],[75,-8],[34,-44],[-274,-52],[-330,-16]],2)
    panel(grey, s*(w+9), 3, [[-301,15],[-282,25],[14,21],[52,-11],[23,-32],[-264,-35]],1.4)
    box(ink,s*(w+2),-44,-155,5,3,261)
    for(let i=0;i<slots;i++)recess(g,s,w,8,tip+56+i*57,fork?34:18,fork?14:22,fork?0:-.42)
    fastener(g,s,w+12,-13,25)
    if(fork){
      for(let j=0;j<3;j++){
        const offset=-250+j*68
        box(shadow,s*60,-2,offset,7,52,24,3,-.31)
        box(slateGrey,s*64,1,offset,4,41,13,2,-.31)
      }
      disc(ink,s*60,1,-31,19,9,18,true)
      disc(trim,s*65,1,-31,14,6,18,true)
      disc(black,s*69,1,-31,9,5,14,true)
    }else{
      for(let j=0;j<4;j++) recess(g,s,w+13,5,-269+j*31,14,19,.43)
      box(black,s*64,-5,-110,16,21,47,4)
      box(ink,s*36,22,106,8,15,67,2,.29)
      box(trim,s*35,32,110,3,4,53,1,.29)
    }
  }
  if(fork) {
    curved(piece,grey,[[-86,39,14,51,10],[-20,50,3,58,12],[74,49,-2,47,15],[158,44,-19,26,17]])
    shell(piece,black,[[10,14,39,57,6],[44,23,37,58,8],[103,22,14,44,10],[133,17,11,34,8]])
    box(slateGrey,0,51,77,32,9,49,3,.21)
    box(trim,0,55,81,23,3,6,1,.22)
    box(amber,0,42,116,10,3,6,.8,.25)
  }
}

const portraits = {
  stinger: stingerBody, spectre: spectreBody, judge: judgeBody, bucky: buckyBody,
  bulldog: bulldogBody, guardian: guardianBody, phantom: phantomBody, vandal: vandalBody,
  marshal: marshalBody, operator: operatorBody, ares: aresBody, odin: odinBody,
}

// Origins of the six shared rear contours. Other profiles include the
// entire return curve in their own mesh, with no overlapping generic cap.
const tails = {
  bucky: [134, 0], marshal: [104, 7], vandal: [124, 5],
  warden: [138, 18], outlaw: [108, 27], operator: [113, 31],
}

export function longShell(id, [length, width, front, tailKind], g) {
  if (portraits[id]) portraits[id](g)
  else catalogBody(id, length, width, front, g)
  if (tails[id]) tail(g, id, tailKind, width, ...tails[id])
  const gripTop = id === 'bucky' ? -60 : -37
  g.panel(black, 0, 58, [[-54,gripTop],[46,gripTop-2],[91,-224],[66,-239],[-6,-229]], 6)
  g.box(ink, 0, -229, 42, 80, 19, 98, 4, 0.08)
  if (id !== 'marshal') g.panel(shadow, 0, 27, [[-161,-51], [-145,-120], [-111,-139], [-18,-139],
    [-20,-123], [-109,-122], [-129,-109], [-135,-51]], 3)
}

export { movingTrim } from './cyclingShells.js'
