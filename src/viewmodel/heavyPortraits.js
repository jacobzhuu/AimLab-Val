import { CylinderGeometry, ExtrudeGeometry, Shape, Vector2 } from 'three'
import { curved, loop, shell } from './shell.js'

const ink = 0x10141b, black = 0x191d24, shadow = 0x212730, carbon = 0x303642
const slate = 0x39404b, grey = 0x434b57, steel = 0x59616e, edge = 0x747e89
const amber = 0xc5782d, brass = 0x91632b, gold = 0xeab469
const sides = [-1, 1]

// Extrude a front-facing silhouette in the same space as the side panels.
// A bevel around the enamel and metal catches light on both display angles.
function face({ piece }, color, z, depth, points, bevel = 0) {
  const shape = new Shape(points.map(([x, y]) => new Vector2(x, y)))
  piece(new ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelSegments: 1,
    bevelSize: bevel, bevelThickness: bevel,
  }), color, 0, 0, z - depth)
}

// Both portraits share a triangular enamel inlay on a low ridge. Its actual
// outline, edging and dark undercut stay visible when the wrist rolls.
function emblem(g, y, z, half, h) {
  const { piece, box, panel } = g
  shell(piece, shadow, [[z-125,24,y-24,y-14,3], [z-104,half-1,y-30,y-8,5],
    [z-25,half,y-29,y-9,4], [z-3,half-3,y-27,y-7,3]])
  for (const s of sides) {
    panel(grey, s * (half-5), 9, [[z-112,y-23], [z-105,y-13], [z-62,y-13],
      [z-52,y-18], [z-53,y-26], [z-99,y-26]], 1.2)
    box(edge, s * (half-3), y-14, z-79, 9, 1.5, 42)
    for (let i = 0; i < 4; i++) box(carbon, s*(half+1), y-19, z-94+6*i, 1, 8, 2)
  }
  face(g, carbon, z, 103, [
    [-half, y], [-9, y+h-1], [0, y+h], [9, y+h-1], [half, y],
    [half, y-7], [half-4, y-10], [-half+4, y-10], [-half, y-7],
  ], 1.8)
  for (const s of sides) {
    box(grey, s * (half-2), y, z-55, 4, 2.2, 95, .7)
    box(black, s * half, y-7, z-64, 2.2, 1.2, 76)
  }
  const w = h * .72
  face(g, 0xe19437, z+2.4, 1, [[-w,y+.5], [w,y+.5], [0,y+h-1]])
  face(g, shadow, z+2.9, 1, [[-w*.62,y+2.8], [w*.62,y+2.8], [0,y+h-5.8]])
}

function recess(g, x, z, y, span, height) {
  const s = Math.sign(x)
  g.panel(ink, x, 2, [[z,y], [z+span,y], [z+span-4,y-height], [z-4,y-height]], 1.1)
  g.box(steel, x+1.8*s, y-height-1, z+span/2-4, 1.4, 2.3, span-1)
  g.box(slate, x+2*s, y-height/2-1, z-.5, 2, height, 4, 0, .14)
}

function pin({ disc }, x, y, z, r) {
  const s = Math.sign(x)
  disc(ink, x, y, z, r, 5, 14, true)
  disc(steel, x+2*s, y, z, r*.68, 3, 12, true)
  disc(black, x+3*s, y, z, r*.35, 3, 6, true)
}

// The sculpted arc sits below the glove in the reference. Keep the rounded
// end, seams and inset panels on the animated layer through the whole lift.
export function aresPack(g) {
  const { piece, box, disc, panel } = g
  const x = -209, y = -111
  shell(piece, shadow, [[-104,67,-123,57,25],[-80,79,-136,78,22],[73,82,-134,80,23],
    [92,64,-105,60,19]],-19)
  curved(piece, carbon, [[-89,78,-146,-8,24],[-65,93,-191,-5,29],[60,92,-179,-9,28],[83,72,-170,-21,32]],-103)
  panel(slate,-125,63,[[-81,-106],[-80,-33],[-62,-22],[70,-25],[78,-128],[51,-172],[-56,-176]],6)
  box(black,-87,-19,1,31,26,162,6)
  curved(piece, carbon, [[-64,44,-131,5,24],[-29,47,-148,16,29],[44,41,-144,7,25],
    [71,36,-107,-19,22]],-110)
  panel(carbon,-96,8,[[-78,46],[-65,61],[49,54],[57,7],[39,-76],[-36,-85]],4)
  for (const [z,far,near,len,c] of [
    [-81,101,116,18,shadow], [-42,116,119,62,slate], [-10,119,119,2,shadow],
    [16,119,117,51,carbon], [50,117,104,20,shadow], [61,104,96,4,shadow],
    [64,86,79,3,black], [66,62,58,2,ink],
  ]) piece(new CylinderGeometry(near,far,len,32),c,x,y,z,Math.PI/2)
  for (const s of sides) {
    box(black,x+49*s,y+105,25,15,12,16,3,0,0,-s*.44)
    box(grey,x+49*s,y+109,25,7,7,10,1,0,0,-s*.44)
    box(black,x+110*s,y+5,25,15,14,16,3)
  }
  panel(grey,39,7,[[-90,40],[75,40],[73,-88],[54,-104],[-38,-104],[-91,-36]],2)
  for (let i=0; i<4; i++) box(shadow,44,-18,32*i-64,4,86,15,2,-.3)
  disc(black, x,y,65,38,7,20)
  disc(carbon,x,y,69,32,5,12)
}

export function aresBody(g) {
  const { piece, panel, box, disc } = g
  // Shallow front steps and a narrow circular highlight above the horizon.
  disc(carbon,0,1,-875,17,204,20)
  disc(shadow,0,1,-961,20,49,24)
  disc(ink,0,1,-985,13,3,20)
  disc(grey,0,1,-941,21,5,20)
  disc(black,0,1,-894,32,47,20)
  disc(steel,0,1,-912,32.5,3,20)
  panel(shadow,0,22,[[-909,16],[-910,39],[-906,72],[-892,72],[-875,18]],2)
  loop(piece,black,84,-899,14.5,9,11,24)
  disc(amber,0,79,-894,3,6)
  // The outer line continues past the four dark windows to the curved aft
  // section. Split the matte lower band to retain a fine recessed seam.
  curved(piece, slate, [[-884,31,-38,34,20],[-861,48,-55,44,18],[-575,49,-58,45,18],
    [-478,53,-61,47,17],[-371,58,-72,53,15],[-280,61,-82,60,16],[-91,76,-106,64,22],
    [8,78,-97,68,29],[60,75,-89,63,26],[116,69,-83,33,29]])
  shell(piece, shadow, [[-868,38,-59,-4,10],[-834,51,-82,-12,15],[-483,51,-87,-14,15],
    [-380,57,-83,-14,10],[-335,59,-83,-28,14]])
  shell(piece, grey, [[-865,27,18,36,9],[-842,40,17,47,14],[-576,40,16,46,15],
    [-464,47,19,57,14],[-300,53,28,63,15],[-194,58,30,64,17]])
  for (const s of sides) {
    for (let i=0; i<4; i++) recess(g,49*s,-817+51*i,20,32,25)
    panel(slate, 73*s, 7, [[-417,-25],[-374,4],[-102,14],[-70,8],[-32,-117],
      [-81,-150],[-291,-140],[-330,-87],[-392,-67]],2)
    panel(carbon,79*s,3,[[-353,-69],[-318,-35],[-127,-74],[-63,-83],[-77,-121],
      [-273,-124],[-304,-98],[-340,-84]],2.5)
    box(shadow,76*s,11,-226,3,2,263,0,-.032)
    box(black,51*s,29,-629,2,2,286)
    for (let i=0; i<4; i++) box(carbon,79*s,-31,-99+4*i,1.5,43,1.6,0,-.16)
    for (let i=0; i<16; i++) box(carbon,49*s,-57,-804+19*i,5,26,6,0,.09)
    pin(g,79*s,-37,-342,8)
    // Folded side projection and its small diagonal web under the front end.
    disc(black,s*83,-92,-609,15,279,16)
    disc(grey,s*83,-92,-719,18,28,16)
    disc(black,s*83,-92,-720,18.5,4,16)
    box(shadow,s*67,-75,-696,43,32,39,5)
    panel(black,s*83,29,[[-486,-75],[-462,-72],[-460,-109],[-471,-120],[-489,-113]],3)
  }
  face(g, black, -446, 10, [[-202,-151],[-198,-75],[-147,-77],[-122,-85],
    [-57,-81],[-57,-104],[-142,-126]], 1.8)
  face(g, shadow, -441, 47, [[-184,-111],[-40,-78],[-40,-97],[-150,-116]], 2)
  box(ink,-141,-96,-444,121,9,19,1,0,0,.09)
  // The curved dark handle visible just below the left panel seam.
  disc(black,-112,-2,-306,11,114,16,true)
  for (const [x,a,b,d] of [[-85,12,17,13],[-130,17,15,73],[-173,15,18,13]])
    piece(new CylinderGeometry(a,b,d,16),shadow,x,-2,-306,0,0,-Math.PI/2)
  disc(ink,-178,-2,-306,9,8,14,true)
  panel(shadow,0,84,[[-518,-71],[-407,-59],[-385,-88],[-452,-252],[-536,-241]],7)
  panel(carbon,-49,34,[[-474,-71],[-397,-61],[-364,-91],[-405,-193],[-470,-201]],8)
  panel(shadow,-56,19,[[-484,-68],[-419,-65],[-378,-85],[-326,-137],[-391,-152],
    [-451,-126]],4)
  panel(carbon,0,119,[[-241,-73],[-40,-71],[-6,-124],[-92,-136],[-200,-129]],8)
  // One long arc, with a thin dark seam across the near bevel.
  shell(piece, ink, [[114,68,-81,33,29],[118,69,-83,33,29],[122,67,-84,30,29]])
  curved(piece, slate, [[118,69,-83,33,29],[186,56,-73,26,21],[239,50,-78,24,19],
    [333,43,-72,19,16],[411,42,-74,17,16]])
  panel(shadow,0,74,[[213,-41],[354,-47],[414,-21],[440,-52],[447,-173],
    [424,-166],[390,-80],[294,-86],[209,-78]],4)
  panel(black,0,69,[[396,14],[435,3],[441,-43],[449,-155],[432,-153],[405,-64]],3)
  box(ink,0,-85,445,89,188,21,5,-.09)
  for (let i=0; i<6; i++) box(carbon,0,-151+19*i,461-1.7*i,76,8,7,1,-.09)
}

export function aresCrest(g) {
  const { piece, panel, box, disc } = g
  curved(piece, slate, [[-401,38,41,58,6],[-349,46,42,77,9],[-224,49,48,80,8],
    [-152,45,43,77,8],[-93,49,46,81,11],[-53,42,58,80,8]])
  emblem(g,96,-206,51,16)
  for (const s of sides) {
    panel(shadow,49*s,6,[[-274,80],[-243,88],[-150,88],[-144,79],[-163,70],[-248,69]],2)
    box(steel,s*49,82,-219,4,5,45,1)
    disc(black,s*57,98,-71,31,14,28,true)
    disc(grey,s*63,98,-71,28,8,24,true)
    box(ink,s*68,98,-71,2,4,45,.8,-.43)
  }
  curved(piece, shadow, [[-107,45,61,114,13],[-77,54,57,123,16],[-35,55,58,128,13],
    [-14,51,62,127,10]])
  for (const s of sides) {
    shell(piece, carbon,[[-77,10,73,120,9],[-34,23,63,134,9],[-17,17,63,133,9],
      [-12,11,70,130,9]],s*32)
    box(steel,s*42,131,-18,9,5,25,1)
  }
  face(g, shadow,-7,18,[[-51,68],[-51,121],[-48,134],[-9,134],[-6,125],[6,125],
    [9,134],[49,134],[51,120],[51,67],[39,61],[-39,61]],3.2)
  disc(ink,0,111,-6,11,6,20)
  disc(slate,0,111,-2,6,5,20)
  box(shadow,0,84,-5,108,24,21,8)
  box(ink,0,88,5,91,6,6,2)
  box(amber,0,88,8,73,2.8,2,1)
}

// Follow the arc of the three exposed gold circles with their own painted
// highlights. The dark bands sit behind the faces as the whole prop turns.
function goldArc({ piece, box, disc }) {
  for (const [x,y,z] of [[-148,-21,-122],[-181,-89,-125],[-190,-156,-127],[-163,-222,-130]]) {
    disc(0x915d28,x,y,z-81,24,150,24)
    disc(carbon,x,y,z-92,27,102,20)
    disc(ink,x,y,z-40,27,6,20)
    disc(gold,x,y,z-9,25,9,24)
    disc(0x915f18,x,y,z-3,24,6,24)
    disc(0xc59146,x,y,z,13,2,20)
    disc(0x9ba4aa,x,y,z+1,11,3,20)
    piece(new CylinderGeometry(19,24,20,20),brass,x,y,z-166,-Math.PI/2)
    box(black,x+33,y,z-87,49,69,104,6)
  }
}

export function odinBody(g) {
  const { piece, box, panel, disc } = g
  // The distinctly flat far edge leads into two slim rectangular openings.
  shell(piece, carbon, [[-1108,39,-41,8,7],[-1082,41,-43,11,8],[-995,36,-38,15,8],
    [-946,29,-29,13,7]])
  box(black,0,-5,-1099,85,17,17,2)
  for (const s of sides) {
    box(shadow,s*40,-16,-1060,3,28,57,1)
    box(grey,s*41,1,-1060,3,3,59)
  }
  disc(slate,0,1,-938,32,93,20)
  disc(black,0,1,-965,34,12,20)
  disc(steel,0,1,-957,35,3,20)
  panel(shadow,0,16,[[-953,21],[-949,83],[-945,102],[-934,104],[-924,45],[-885,26]],2)
  box(amber,0,98,-931,5,21,8,1)
  curved(piece, slate, [[-927,34,-59,29,15],[-902,51,-66,38,21],[-737,57,-80,36,16],
    [-648,63,-76,57,20],[-571,76,-78,68,22],[-395,81,-83,78,20],[-268,86,-87,88,19],
    [-133,93,-87,93,26],[-90,88,-73,86,23],[-72,78,-68,66,16]])
  shell(piece, carbon, [[-913,29,-76,-21,13],[-837,47,-86,-9,11],
    [-522,62,-95,-6,10],[-330,70,-88,3,12]])
  for (const s of sides) {
    for (let i=0;i<2;i++) recess(g,56*s,-861+57*i,21,39,28)
    panel(grey,70*s,14,[[-686,-3],[-653,34],[-539,61],[-191,66],[-152,29],
      [-171,-15],[-431,-23],[-640,-23]],5)
    panel(shadow,77*s,13,[[-583,31],[-507,37],[-256,34],[-219,19],[-540,15]],1)
    box(steel,85*s,19,-412,3,2.5,289)
    box(shadow,82*s,-13,-476,4,3,199)
    for (let i=0;i<6;i++) box(carbon,s*58,-58,-629+19*i,9,42,8,1,-.28)
    pin(g,s*83,-17,-353,9)
  }
  // Swept lateral silhouette, broad root, stepped inset over the glove.
  face(g, shadow, -381,103,[[-82,4],[-212,-3],[-283,-17],[-338,-55],[-349,-98],
    [-300,-101],[-266,-68],[-209,-58],[-92,-58]],6)
  face(g, slate, -381,83,[[-80,-1],[-167,-1],[-174,-54],[-83,-53]],3)
  face(g, carbon, -379,77,[[-175,-2],[-270,-15],[-317,-38],[-284,-60],[-178,-53]],2)
  disc(ink,-139,-22,-379,16,6,20)
  disc(0x9baabd,-139,-22,-374,15,4,20)
  disc(shadow,-139,-22,-372,5,3,6)
  box(carbon,-328,-156,-434,65,220,74,19,0,0,.03)
  box(shadow,-285,-53,-436,130,48,95,13,0,0,.32)
  box(ink,-331,-271,-434,64,29,72,12)
  box(shadow,-306,-203,-402,9,109,7,3)
  // An asymmetric dark ledge borders the brass and joins the rear hood.
  curved(piece, slate, [[-358,77,-92,-9,6],[-298,112,-142,-4,10],
    [-114,119,-124,0,12],[-77,102,-105,21,23],[-41,91,-82,40,18]])
  panel(carbon,-97,51,[[-290,-111],[-119,-98],[-104,-197],[-144,-228],[-296,-214]],6)
  box(shadow,-99,-54,-227,64,126,143,10)
  // A continuous return under the scallops closes the gaps during rolls.
  face(g, shadow,-162,119,[[-70,12],[-124,10],[-132,-12],[-167,-80],[-183,-167],
    [-159,-226],[-97,-200],[-51,-128]],6)
  panel(carbon,-108,43,[[-277,5],[-160,-4],[-128,-113],[-187,-225],[-282,-167]],5)
  goldArc(g)
  curved(piece, grey, [[-212,72,-51,68,18],[-153,94,-76,84,28],[-98,104,-76,95,32],
    [-69,103,-79,89,29],[-31,96,-77,70,24],[5,89,-79,60,24]])
  curved(piece, slate, [[-108,86,-95,42,11],[-47,102,-98,61,24],[14,98,-93,60,26],
    [107,89,-91,50,17],[162,75,-83,43,14]])
  shell(piece, ink, [[157,75,-84,43,14],[171,73,-84,41,13]])
  shell(piece, carbon, [[165,76,-84,43,14],[225,64,-87,35,14],[288,47,-79,24,12],
    [328,42,-75,17,10]])
  for (const s of sides) {
    panel(black,s*100,4,[[-21,32],[-8,38],[4,29],[2,16],[-14,4],[-19,9]],1.5)
    box(edge,s*104,19,-10,5,15,11,2,0,0,.2)
    panel(carbon,s*86,6,[[13,-56],[113,-45],[142,-60],[134,-77],[31,-81]],2)
    pin(g,s*89,-60,57,8)
    panel(shadow,s*52,6,[[195,-25],[222,2],[277,7],[288,-41],[278,-64],[218,-67]],3)
  }
  // Two contour bands leave an open window visible on the reverse pass.
  panel(slate,0,70,[[284,17],[362,21],[421,17],[454,-9],[464,-93],[431,-100],
    [420,-42],[397,-22],[332,-17],[289,-35]],4)
  panel(shadow,0,64,[[279,-55],[325,-69],[441,-84],[444,-119],[369,-118],
    [305,-96],[273,-80]],4)
  box(black,0,-69,461,81,128,21,4,-.12)
  for (let i=0;i<5;i++) box(carbon,0,-106+i*18,475-i*2,79,8,9,1,-.12)
}

export function odinCrest(g) {
  const { piece, box, panel, disc } = g
  shell(piece, shadow, [[-368,17,67,76,3],[-341,25,65,100,7],[-248,31,61,110,8],
    [-190,33,69,109,7],[-139,32,80,94,6]])
  for (const s of sides) panel(grey,s*28,7,[[-341,82],[-332,98],[-219,118],
    [-174,108],[-149,91],[-172,79],[-249,89]],1.7)
  emblem(g,119,-222,39,15)
  shell(piece, shadow, [[-85,39,79,94,4],[-73,53,72,96,6],[-50,52,69,85,4],
    [-32,46,63,77,3]])
  for (let i=0;i<3;i++) box(carbon,0,94-2.8*i,-69+6*i,96,6,5,1,.42)
  box(black,0,83,-45,94,10,20,2,.41)
  box(0xb8702d,0,86,-34,82,1.7,4,.8,.41)
  disc(black,88,83,-126,21,29,16,true)
  disc(steel,99,83,-126,19,11,16,true)
}
