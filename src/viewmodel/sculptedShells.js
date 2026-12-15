import { BufferGeometry, Float32BufferAttribute } from 'three'
import { curved, loop, shell } from './shell.js'

// Silhouettes in hand space, fitted to the end frames of the three takes.
// The broadside outlines remain continuous as the player turns the same mesh.
const ink = 0x11141c, seam = 0x1b202b, umber = 0x282b34, steel = 0x343945
const flint = 0x414650, face = 0x4b505b, edge = 0x697481, silver = 0x8b98a9
const amber = 0xbf702c, blue = 0x31436b
const sides = [-1, 1]

function stud({ disc, box }, x, y, z, r) {
  const s = Math.sign(x)
  disc(ink, x, y, z, r + 1, 3.6, 14, true)
  disc(edge, x + 1.7 * s, y, z, r, 2.6, 12, true)
  disc(umber, x + 3 * s, y, z, r * .78, 1, 8, true)
  box(ink, x + 3.65 * s, y, z, .8, 1.5, r, 0, -.6)
}

// A small inlaid arc. Turn the strip around the shoulder so that both
// ends stay on the surface, including in the reverse inspection hold.
function badge({ piece }, y, z, slope, width, orange) {
  function arc(colour, inset, start, end, offset) {
    const pts = []
    function point(i, dz) {
      const t = (i - 4) / 4
      pts.push((width - inset) * t, y + offset - dz * slope - 3 * t * t, z + dz)
    }
    for (let i = 0; i < 8; i++) {
      point(i, end); point(i + 1, end); point(i, start)
      point(i, start); point(i + 1, end); point(i + 1, start)
    }
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(pts, 3))
    geo.computeVertexNormals()
    piece(geo, colour)
  }
  arc(ink, 0, -5, 4, 1.6)
  arc(blue, 1.3, -4, 2.8, 2.1)
  arc(silver, 1.5, -.4, 2.6, 2.4)
  if (orange) arc(amber, 2, 6, 9, 1.7)
}

// The amber outline sits on the short sloping face, above two dark
// horizontal reveals. Use the same outline for all three variations.
function enamel({ piece, box }, z, y, w, span) {
  const a = z - span
  shell(piece, ink, [[a, w-13,y-30,y-25,2],[a+16,w-7,y-29,y-14,5],
    [z-16,w-8,y-30,y-14,4],[z,w-12,y-30,y-22,3]])
  shell(piece, umber, [[a,w-11,y-20,y-15,2],[a+15,w-5,y-23,y-3,5],
    [z-35,w-2,y-23,y,4],[z-22,w,y-23,y,4],[z,w,y-23,y-14,3]])
  shell(piece, ink, [[z-1,w-2,y-23,y-15,3],[z+2,w-4,y-21,y-17,1]])
  box(steel, 0, y-1, a + span*.44, w*1.5, 2.2, span*.34)
  for (const s of sides) {
    box(seam, s*(w-2), y-17, a+span*.49, 7, 13, span*.7, 2)
    box(edge, s*(w+2), y-12, a+span*.49, 2, 2, span*.68)
    box(flint, s*(w+2.7), y-19, a+span*.67, 5, 14, 13, 1.5)
    for (let j=0; j<4; j++) box(umber, s*(w+5.4), y-19, a+span*.67-4.5+j*3, .8, 11, 1.3)
  }
  const pts = []
  const outer = [[-10,3],[10,3],[0,20]], inner = [[-5,6.5],[5,6.5],[0,15]]
  for (let i = 0; i < 3; i++) {
    const j = (i+1)%3
    for (const [x,h] of [outer[i],outer[j],inner[j],outer[i],inner[j],inner[i]])
      pts.push(x, y - 13.4 + 14*h/22, z-h)
  }
  const mark = new BufferGeometry()
  mark.setAttribute('position', new Float32BufferAttribute(pts, 3))
  mark.computeVertexNormals()
  piece(mark, 0xe29239)
}

export function guardianBody(g) {
  const { piece, box, panel, disc } = g
  // Slender tip, rounded high spine and a low, diagonally woven inset.
  disc(steel, 0, -24, -958, 14, 362, 20)
  disc(seam, 0, -24, -1105, 18, 76, 20)
  disc(flint, 0, -24, -1092, 19, 28, 20)
  disc(ink, 0, -24, -1143, 13, 2, 20)
  disc(umber, 0, -20, -891, 25, 81, 24)
  curved(piece, steel, [[-877,28,-53,6,26],[-822,35,-55,34,32],[-767,42,-78,39,33],
    [-529,48,-88,47,35],[-415,49,-102,50,30],[-350,46,-80,45,25],[-302,49,-85,45,28]])
  shell(piece, seam, [[-801,35,-33,14,8],[-753,42,-43,20,8],[-359,48,-42,29,10]])
  for (const s of sides) {
    panel(flint, 40*s, 7, [[-765,-1],[-374,9],[-321,-8],[-357,-91],[-512,-93],[-728,-74],[-769,-39]], 2)
    panel(umber, 46*s, 2, [[-643,-19],[-391,-14],[-380,-52],[-619,-57]], 1)
    for (let i=0; i<26; i++) box(steel, 47.5*s, -36, -620+i*8.8, 1, 37, 4, 0, -.57)
    box(ink, 47*s, 2, -548, 2, 3, 384, 0, -.021)
    box(edge, 46*s, 7, -552, 2, 1, 363, 0, -.021)
    stud(g, 46*s, -35, -360, 7)
  }
  // Short arch near the nose, open against the sky.
  panel(ink, 0, 14, [[-892,-66],[-894,-18],[-884,-8],[-856,-7],[-841,-23],
    [-842,-64],[-852,-66],[-853,-29],[-858,-21],[-879,-21],[-882,-66]], 1)
  panel(umber, 0, 27, [[-873,-6],[-854,39],[-838,38],[-805,-29],[-834,-43],[-871,-34]], 3)
  for (const s of sides) {
    panel(steel, 12*s, 6, [[-863,21],[-868,63],[-861,66],[-851,52],[-841,25]], 1)
    disc(ink, 18*s, -23, -850, 7, 6, 14, true)
  }
  box(amber, 0, 44, -857, 6, 19, 6)
  // Roll the blue-gray top panel across the high spot of the shoulder.
  shell(piece, steel, [[-406,43,-80,23,9],[-347,56,-113,32,12],
    [-273,59,-163,26,13],[-124,60,-147,24,13],[-57,57,-101,41,12],[51,53,-78,22,18]])
  curved(piece, umber, [[-385,43,3,41,24],[-335,51,-6,67,36],[-285,52,-7,70,39],
    [-170,51,-9,72,41],[-97,52,-14,69,40],[-52,53,-12,66,36],[-23,51,-18,58,32]])
  shell(piece, steel, [[-405,45,3,48,23],[-371,53,5,68,31],
    [-320,55,3,72,32],[-294,54,3,72,34]])
  shell(piece, seam, [[-295,54,4,71,32],[-290,54,3,71,32]])
  for (const s of sides) {
    panel(seam, 55*s, 5, [[-356,13],[-289,12],[-287,-5],[-134,-6],[-87,17],[-41,24],
      [-22,-31],[-105,-64],[-312,-62],[-350,-46]], 1)
    panel(flint, 58*s, 4, [[-354,8],[-295,8],[-292,-12],[-142,-12],[-88,11],[-43,18],
      [-30,-30],[-106,-58],[-300,-57],[-346,-43]], 2)
    panel(steel, 59*s, 6, [[-341,-39],[-284,-53],[-106,-54],[-177,-139],
      [-284,-171],[-334,-121],[-352,-79]], 4)
    panel(umber, 62*s, 3, [[-298,-158],[-259,-165],[-161,-92],[-169,-77],[-198,-91]], 1.6)
    box(ink, 52*s, 25, -226, 5, 22, 146, 2)
    box(face, 54*s, 24, -220, 5, 16, 119, 2.7)
    box(edge, 56.5*s, 30, -223, 2, 2, 112)
    box(ink, 48*s, 40, -211, 4, 3, 146, 1)
  }
  curved(piece, flint, [[-142,55,-86,31,19],[-95,58,-119,41,25],[-43,70,-85,69,43],
    [-18,77,-97,68,54],[5,82,-122,60,55],[35,83,-121,51,61],[62,77,-108,34,61],
    [78,71,-106,16,56]])
  shell(piece, ink, [[77,71,-106,15,56],[81,70,-105,14,55]])
  curved(piece, steel, [[80,70,-105,14,55],[101,70,-106,18,55],
    [126,65,-102,31,54],[182,49,-78,33,42],[261,42,-74,27,36],[347,37,-71,14,30]])
  badge(g, 61.6, 2, .33, 25, true)
  for (const s of sides) {
    panel(umber, 49*s, 6, [[167,-75],[168,-34],[289,-36],[311,-48],[314,-69],[231,-81]], 3)
    for (let i=0; i<7; i++) box(steel, 53*s, -56, 185+i*14, 2, 30, 6, 0, .32)
  }
  panel(steel, 0, 71, [[288,-64],[392,-17],[414,-41],[405,-174],[368,-172],[309,-83]], 5)
  box(seam, 0, -107, 413, 85, 155, 23, 5, -.06)
}

export function guardianCrest(g) {
  const { piece, box, panel, disc } = g
  shell(piece, steel, [[-615,18,39,53,3],[-557,36,38,65,5],[-460,39,41,66,6],[-397,34,44,52,4]])
  enamel(g,-449,90,41,134)
  // Open round centre between the two slim flanks.
  shell(piece, steel, [[-194,32,55,67,5],[-162,47,53,76,8],[-92,48,58,77,5],[-73,42,57,70,5]])
  for (const s of sides) {
    panel(flint, s*37, 12, [[-182,69],[-143,112],[-129,113],[-112,111],[-78,69],[-95,62]], 2)
    panel(umber, s*30, 2, [[-165,71],[-140,104],[-118,104],[-88,72]], 1)
    disc(ink, s*44, 88, -128, 5, 3, 14, true)
    disc(edge, s*45.5, 88, -128, 2, 1, 10, true)
  }
  box(ink, 0, 78, -132, 65, 13, 54, 4)
  box(steel, 0, 84, -134, 46, 11, 38, 3)
  box(seam, 0, 93, -136, 29, 10, 21, 3)
  loop(piece, ink, 108, -134, 11.9, 6.3, 11, 20)
}

export function phantomBody(g) {
  const { piece, box, panel, disc } = g
  // The elongated front face sits low relative to this model's flat top.
  disc(steel, 0, -62, -866, 30, 373, 36)
  disc(umber, 0, -62, -1051, 30, 14, 36)
  disc(ink, 0, -62, -1057, 21, 4, 28)
  disc(umber, 0, -61, -704, 35, 21, 28)
  disc(flint, 0, -61, -692, 36, 4, 24)
  shell(piece, steel, [[-735,29,-84,-25,17],[-691,38,-91,11,19],[-666,42,-82,29,21],
    [-411,47,-96,53,18],[-334,50,-104,57,15],[-290,51,-97,43,14]])
  shell(piece, flint, [[-681,33,-14,23,10],[-655,39,-6,44,15],[-599,44,6,50,15],
    [-363,48,12,62,16],[-315,51,14,61,14]])
  for (const s of sides) {
    panel(steel, 39*s, 5, [[-694,-81],[-669,-21],[-439,-2],[-359,-7],[-388,-92],
      [-587,-86],[-681,-91]], 3)
    box(seam, 44*s, 22, -530, 5, 14, 182, 2, -.057)
    box(steel, 47*s, 22, -534, 3, 9, 170, 1, -.057)
    box(edge, 48*s, 27, -532, 1.5, 2, 159, 0, -.057)
    box(ink, 45*s, 9, -534, 2, 3, 232, 0, -.057)
    stud(g, 47*s, 26, -536, 7)
    panel(umber, 14*s, 11, [[-667,34],[-651,87],[-633,90],[-617,84],[-615,39]], 2)
  }
  box(amber, 0, 76, -629, 6, 28, 12)
  disc(ink,-42,-71,-767,11,13,16,true)
  disc(flint,-49,-71,-767,6,3,16,true)
  panel(umber,-32,15,[[-779,-70],[-758,-87],[-722,-69],[-712,-49]],2)
  panel(seam, 0, 35, [[-661,33],[-635,54],[-617,51],[-600,39]], 2)
  // A softly bevelled upper face, separated from the broad side by one
  // long reveal. The lower facet turns back beneath the supporting fingers.
  shell(piece, steel, [[-399,46,-63,24,12],[-366,53,-126,35,12],
    [-204,56,-131,43,13],[-128,60,-125,42,16],[0,55,-85,34,14],[19,48,-77,24,17]])
  shell(piece, seam, [[-513,43,2,37,13],[-342,52,6,56,14],
    [-180,59,21,58,15],[-63,61,32,58,12],[-28,59,24,58,14]])
  shell(piece, flint, [[-401,46,15,59,14],[-363,52,18,68,15],
    [-171,57,33,74,20],[-62,60,39,75,19],[-29,60,37,75,19]])
  for (const s of sides) {
    panel(flint, 53*s, 5, [[-379,5],[-160,25],[-44,32],[35,-14],[-50,-83],
      [-157,-134],[-308,-128],[-370,-71]], 2.5)
    panel(steel, 56*s, 3, [[-318,-99],[-179,-85],[-143,-99],[-179,-130],[-309,-123]], 1)
    panel(ink, 55*s, 3, [[-381,11],[-59,39],[-53,36],[-376,8]], .5)
    panel(edge, 56*s, 2, [[-371,7],[-126,28],[-120,26],[-368,5]], .4)
    box(ink, 57*s, -92, -169, 10, 38, 34, 4)
    box(umber, 61*s, -94, -167, 7, 30, 22, 3)
    for (let i=0; i<6; i++) box(flint, 65*s, -105+i*4.5, -167, 3, 1.8, 19)
    box(amber, 65*s, -91, -182, 2, 29, 3, 1)
    stud(g,59*s,-65,-126,6)
  }
  // Three distinct highlights travel from the upper chamfer onto the
  // rounded neck, with a fine shadow separating the two ends.
  curved(piece, flint, [[-93,58,-52,58,16],[-65,65,-75,76,20],
    [-39,67,-89,77,23],[-11,70,-102,74,29],[13,70,-103,64,38],
    [34,68,-101,52,47],[47,67,-101,41,56]])
  shell(piece, ink, [[46,67,-101,41,56],[50,67,-101,39,56]])
  curved(piece, steel, [[49,67,-101,40,56],[60,67,-100,37,58],
    [91,68,-93,24,59],[116,62,-82,14,45],[149,51,-72,12,39],[194,45,-63,11,35]])
  badge(g, 44.4, 43, .85, 14, false)
  for (const s of sides) {
    disc(ink, 70*s, -23, 76, 10, 3, 16, true)
    disc(umber, 71*s, -23, 76, 6, 3, 16, true)
  }
  shell(piece, umber, [[176,43,-63,9,22],[221,47,-95,18,20],[389,45,-127,15,15],[439,41,-148,11,14]])
  for (const s of sides) {
    panel(steel, 44*s, 4, [[196,-15],[219,3],[410,-3],[433,-15],[429,-127],
      [257,-112],[224,-74]], 2)
    panel(umber, 45*s, 4, [[237,-72],[309,-59],[397,-66],[410,-117],[272,-108]], 1.8)
    box(flint, 47*s, -14, 328, 3, 3, 162)
  }
  box(seam, 0, -80, 446, 86, 181, 21, 5, .015)
}

export function phantomCrest(g) {
  const { piece, box, panel, disc } = g
  shell(piece, umber, [[-431,28,42,65,11],[-347,45,42,75,8],[-213,47,53,85,9],[-184,40,53,73,6]])
  enamel(g,-248,107,49,152)
  shell(piece, steel, [[-173,32,63,86,5],[-142,43,61,97,9],[-90,45,68,91,6],[-70,46,70,84,4]])
  box(ink, 0, 95, -114, 68, 15, 65, 3, .10)
  for (const s of sides) {
    panel(flint, s*39, 11, [[-138,80],[-131,115],[-122,119],[-95,117],
      [-77,94],[-72,80],[-79,76]], 2.5)
    panel(steel, s*42, 6, [[-131,108],[-124,113],[-102,112],[-86,94],[-93,92],[-137,97]], 1.4)
    panel(ink, s*30, 3, [[-143,93],[-105,110],[-82,97],[-91,91]], 1)
    box(seam, s*22, 111, -110, 21, 17, 24, 4)
    disc(0xcc7b2c, s*17, 113, -98, 2.5, 4, 14)
  }
  loop(piece, ink, 112, -111, 12, 6.5, 11)
  box(steel, 0, 93, -85, 64, 9, 13, 2, .20)
}

export function bulldogBody(g) {
  const { piece, box, panel, disc } = g
  disc(umber,0,-42,-621,15,298,20)
  disc(ink,0,-42,-759,19,37,20)
  disc(steel,0,-42,-749,20,21,20)
  disc(seam,0,-42,-688,16,14,20)
  // The top and the main hull part company at the row of three recesses.
  shell(piece, steel, [[-623,34,-74,-21,8],[-586,40,-99,44,12],[-555,47,-114,57,10],
    [-422,50,-94,56,13],[-388,47,-89,-6,7],[-371,48,-88,-18,5],[-197,54,-87,-15,9]])
  shell(piece, umber, [[-410,47,-22,4,5],[-382,49,-28,-8,7],
    [-221,51,-26,-4,5],[-184,49,-28,12,5]])
  for (const s of sides) {
    panel(flint, 49*s, 5, [[-550,51],[-417,54],[-404,-24],[-384,-42],[-546,-60],
      [-572,-32]], 2)
    for (let i=0; i<3; i++) {
      const z = -532 + 42*i
      box(edge, 51*s, 22, z, 2, 19, 27, 0, -.34)
      box(seam, 53*s, 23, z, 3, 18, 26, 0, -.34)
      box(ink, 55*s, 27, z, 1.5, 9, 26, 0, -.34)
    }
    box(ink, 52*s, -47, -402, 4, 10, 231, 2)
    box(flint, 55*s, -44, -395, 2, 3, 219)
  }
  // Projecting black accent, including its recessed bed and a satin edge.
  disc(ink, -58, -49, -465, 15, 25, 16, true)
  box(seam, -84, -50, -465, 58, 33, 48, 6)
  box(umber, -86, -37, -465, 54, 8, 43, 4)
  shell(piece, steel, [[-364,45,-81,-24,7],[-248,54,-139,-9,12],[-201,54,-145,21,11],
    [-148,56,-111,48,13],[-12,60,-107,53,14],[196,58,-98,53,12],[342,48,-99,46,13]])
  for (const s of sides) {
    panel(flint, 52*s, 5, [[-395,-52],[-317,-52],[-311,-34],[-166,-26],[-153,2],[-44,17],
      [268,11],[290,-52],[147,-76],[-128,-95],[-244,-139],[-335,-90]], 2)
    panel(ink, 56*s, 2, [[-382,-59],[-319,-58],[-312,-34],[-61,-34],[-51,-38],
      [-309,-38],[-316,-61],[-380,-62]], .6)
    panel(umber, 57*s, 5, [[-217,18],[-171,44],[-129,45],[-81,13],[-101,8],[-200,-11]], 2)
    panel(flint, 60*s, 4, [[-204,17],[-168,41],[-132,42],[-91,15],[-105,11],[-194,-6]], 1.5)
    panel(steel,62*s,2,[[-190,15],[-160,36],[-136,36],[-108,16],[-178,3]], .8)
    panel(0x91522e,64*s,1,[[-173,0],[-111,7],[-113,5],[-173,-2]], .2)
    panel(umber,56*s,5,[[43,-83],[157,-90],[240,-98],[286,-61],[287,-30],[96,-31]], 2)
    panel(ink,60*s,3,[[98,-64],[126,-53],[260,-48],[252,-67],[226,-75],[107,-73]], 1)
    stud(g, 57*s,-65,-146,6)
    stud(g, 60*s,-65,54,5)
  }
  // A real centre valley runs into the notch behind the sloping bridge.
  for (const s of sides) {
    shell(piece, steel, [[-77,17,35,55,7],[-35,23,28,59,8],[141,24,25,55,7],
      [316,17,20,48,9]], s*27)
    box(steel, 5*s, 54, 84, 3, 2, 240, 0, .024)
  }
  panel(steel, 0, 85, [[283,41],[394,21],[391,-154],[360,-157],[335,-78],
    [302,-83]], 5)
  panel(umber, 0, 86, [[295,-39],[361,-43],[385,-144],[361,-139],[342,-66]], 2)
  box(seam, 0, -74, 399, 86, 175, 23, 5)
  panel(umber, 0, 34, [[-232,-89],[-209,-91],[-160,-210],[14,-219],[15,-241],[-184,-243]], 3)
}

export function bulldogCrest(g) {
  const { piece, box, panel } = g
  // A continuous open gallery with a much broader near end.
  shell(piece, flint, [[-585,33,43,51,4],[-556,38,49,65,6],[-396,38,53,80,6],
    [-262,40,61,94,6],[-185,41,63,86,7],[-154,38,60,79,6]])
  for (const s of sides) {
    box(umber, 35*s, 62,-444, 5, 6, 213, 0, -.08)
    panel(steel, 28*s, 13, [[-464,35],[-427,66],[-369,69],[-405,46],[-418,16]], 2)
  }
  enamel(g,-238,109,44,112)
  shell(piece, steel, [[-225,36,0,89,5],[-203,46,4,96,5],[-166,48,9,97,6],
    [-117,46,17,95,6],[-47,41,27,51,8],[-32,40,29,48,7]])
  box(ink, 0, 64,-65, 32, 4, 29, 1, .567)
  box(seam, 0, 61,-60, 24, 3, 19, 0, .567)
  for (const z of [-196,-180]) box(ink, 0, 96.5, z, 91, 3, 6, 1)
  for (const s of sides) {
    panel(steel, 43*s, 11, [[-225,26],[-210,78],[-126,77],[-60,44],[-68,32]], 2)
    panel(edge, 48*s, 2, [[-218,44],[-146,56],[-88,50],[-109,47],[-207,42]], .4)
    box(umber, 47*s, 81,-158, 6, 7, 76, 1)
  }
}
