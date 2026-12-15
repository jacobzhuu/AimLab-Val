import { BufferGeometry, CylinderGeometry, Float32BufferAttribute } from 'three'
import { curved, loop, shell } from './shell.js'

// Profiles in the existing hand space. The two compact portraits share
// the small triangular enamel crest but have different upper silhouettes.
const sides = [-1, 1]
const black = 0x11151c, joint = 0x1c202a, shadow = 0x262b34, body = 0x363c47
const graphite = 0x404652, satin = 0x4c5460, steel = 0x60687a, silver = 0x939daf
const ochre = 0xcd7830, gold = 0xffaa42

function fastener({ disc, box }, s, x, y, z, r) {
  disc(joint, s*x, y, z, r, 4, 14, true)
  disc(steel, s*(x+2), y, z, r*.72, 2, 12, true)
  box(shadow, s*(x+3.1), y, z, .8, 1.6, r, 0, .36)
}

function plate({ piece, panel, box, disc }, z, y) {
  // Broad dark vee with a bevel beneath it and a sloping polished edge.
  shell(piece, joint, [[z-128,23,y-39,y-28,4], [z-116,38,y-40,y-14,5],
    [z-15,38,y-32,y-10,5], [z-1,36,y-25,y-13,4]])
  shell(piece, graphite, [[z-121,28,y-24,y-18,3], [z-107,39,y-20,y-14,3],
    [z-25,39,y-14,y,4], [z,37,y-17,y-10,3]])
  box(black,0,y-19,z,64,8,2,1)
  box(satin,0,y-7,z-65,4,1.5,79,0,-.181)
  for (const s of sides) {
    panel(shadow,38*s,6,[[z-118,y-16],[z-111,y-14],[z-19,y-11],[z-11,y-23],
      [z-20,y-30],[z-104,y-30]],2)
    panel(steel,42*s,4,[[z-105,y-13],[z-23,y-12],[z-19,y-16],
      [z-28,y-26],[z-100,y-26]],1.3)
    box(satin,45*s,y-20,z-64,4,10,45,1.5)
    disc(silver,46*s,y-20,z-95,3,3,8,true)
    disc(joint,46*s,y-20,z-35,3,3,8,true)
  }
  // A raised line follows the inclined top plane even on the reverse turn.
  const xyz = [], normal = []
  const outer = [[0,22],[-11,3],[11,3]], inner = [[0,16],[-6,6],[6,6]]
  for (let i=0; i<3; i++) {
    const j = (i+1)%3
    for (const [x,d] of [outer[i],outer[j],inner[j],outer[i],inner[j],inner[i]]) {
      xyz.push(x,y-9.1+d*.4,z-d)
      normal.push(0,.928477,.371391)
    }
  }
  const mark = new BufferGeometry()
  mark.setAttribute('position',new Float32BufferAttribute(xyz,3))
  mark.setAttribute('normal',new Float32BufferAttribute(normal,3))
  piece(mark,gold)
}

function arch({ piece, panel, box }, z, h, wide) {
  const x = wide ? 32 : 25
  const width = wide ? 22 : 16
  curved(piece, body, [[z-52,x, h-44,h-33,5], [z-41,x+10,h-49,h-26,6],
    [z+14,x+11,h-53,h-29,6], [z+31,x+10,h-47,h-29,6], [z+39,x+7,h-39,h-31,4]])
  box(black,0,h-27,z-2,40,6,39,2,.08)
  curved(piece, shadow, [[z+8,x+1,h-37,h-29,4], [z+20,x+8,h-34,h-24,4],
    [z+31,x+7,h-36,h-26,5], [z+38,x+3,h-38,h-32,3]])
  for (const s of sides) {
    panel(body,x*s,width,[[z-46,h-40],[z-40,h-20],[z-25,h-4],[z-13,h-2],
      [z+3,h-7],[z+14,h-15],[z+24,h-24],[z+30,h-31],[z+24,h-39],[z-39,h-43]],3)
    panel(joint,(x-width/2)*s,4,[[z-38,h-30],[z-27,h-6],[z-12,h-2],
      [z+7,h-10],[z+15,h-27]],1)
  }
  loop(piece, black, h-15, z-7, 12, 6, 15)
}

function lower({ piece, panel, disc, box }, compact) {
  shell(piece,shadow,[[-276,35,-66,-16,9],[-245,40,-73,-13,9],
    [-156,42,-76,-18,9],[-15,41,-85,-27,7],[51,33,-87,-43,8]])
  panel(body,0,74,[[-266,-43],[-145,-41],[-155,-115],[-171,-136],[-252,-127]],5)
  for (const s of sides) {
    panel(graphite,39*s,6,[[-246,-56],[-153,-55],[-161,-116],[-171,-131],[-247,-124]],2)
    for (let i=0; i<3; i++) {
      const dz = i*12
      panel(shadow,43*s,2,[[-230+dz,-83],[-226+dz,-80],[-210+dz,-111],[-218+dz,-111]])
    }
    panel(body,43*s,6,[[-140,-29],[-53,-23],[18,-31],[55,-64],[47,-94],
      [-17,-94],[-42,-77],[-128,-75]],2.5)
    fastener({box,disc},s,46,-54,-109,5)
    const z = compact ? -35 : -57
    disc(joint,s*48,-63,z,15,7,20,true)
    panel(satin,s*53,10,[[z-11,-60],[z-1,-49],[z+12,-59],[z+21,-83],
      [z+15,-90],[z+6,-89],[z-9,-71]],2)
    box(shadow,s*54,-91,z+18,18,14,12,2,.44)
    if (!compact) box(ochre,s*59,-55,z-4,2,13,3,0,.36)
  }
}

export function stingerBody(g) {
  const { piece, panel, box, disc } = g
  disc(joint,0,-4,-635,19,60,20)
  disc(graphite,0,-4,-655,20,11,20)
  curved(piece,graphite,[[-632,21,-28,12,14],[-606,34,-42,25,20],
    [-558,40,-45,29,19],[-446,42,-49,34,16],[-361,47,-49,42,17],
    [-186,48,-48,46,19],[-114,54,-74,54,26],[-70,56,-75,55,32]])
  shell(piece,shadow,[[-605,40,-58,-7,12],[-573,43,-80,-5,12],
    [-269,43,-83,-9,8],[-242,43,-63,-18,7]])
  lower(g,true)
  for (const s of sides) {
    panel(body,42*s,10,[[-571,-14],[-385,-14],[-351,-9],[-90,-8],[-69,-18],
      [-72,-50],[-512,-48],[-570,-43]],2)
    panel(joint,48*s,2,[[-560,-42],[-259,-45],[-87,-45],[-74,-49],[-535,-47]])
    panel(steel,48*s,2,[[-546,-15],[-379,-15],[-359,-10],[-92,-10],[-102,-13],[-538,-17]])
    for (let i=0; i<6; i++) box(joint,43*s,-60,-556+i*24,3,27,7,0,-.27)
    panel(black,43*s,3,[[-549,13],[-444,15],[-433,6],[-443,-6],[-550,-8]],2)
    panel(body,45*s,2,[[-542,9],[-446,10],[-440,5],[-447,-2],[-542,-4]],1)
    panel(shadow,46*s,6,[[-258,-28],[-234,-38],[-236,-87],[-249,-106],
      [-260,-102],[-262,-53]],1.5)
    panel(steel,47*s,4,[[-74,-54],[-74,6],[-67,15],[-65,-54]],1.5)
  }
  // Short asymmetric tab in the far silhouette.
  box(joint,-75,-2,-508,78,16,22,3)
  box(shadow,-95,-2,-506,39,20,26,4)
  box(graphite,-111,-2,-506,8,19,25,2)
  // Rounded end cap tapers into one long uninterrupted reflected band.
  shell(piece,shadow,[[-73,55,-75,55,32],[-68,56,-75,56,35]])
  curved(piece,graphite,[[-69,56,-86,55,35],[-61,57,-93,55,42],
    [-38,57,-98,54,49],[-11,56,-100,49,50],[7,53,-99,38,48],
    [23,48,-87,30,45],[41,43,-71,26,40],[53,41,-63,25,39]])
  for (const s of sides) {
    panel(body,53*s,4,[[-193,-7],[-89,-5],[-72,-12],[-72,-48],
      [-83,-53],[-177,-48]],2)
    panel(joint,56*s,2,[[-75,-2],[-70,2],[-69,-51],[-74,-57]],1.1)
    panel(steel,57*s,1.5,[[-74,-4],[-73,-2],[-72,-49],[-74,-52]])
    panel(shadow,51*s,6,[[-144,-54],[-76,-51],[-57,-67],[-57,-91],
      [-69,-95],[-100,-79],[-136,-73]],2)
  }
  // Two slim curved stripes lie flush against the rear arc.
  for (const [z,y,c] of [[-49,55.6,steel],[-42,55,0x995626]]) {
    for (let i=-3;i<=3;i++) box(c,i*6,y-.205*i*i,z,6.15,2.1,c===steel?4.5:2.1,0,.05,0,-.074*i)
  }
  disc(body,0,-15,53,39.8,6,32)
  disc(shadow,0,-15,179,39.5,247,40)
  panel(shadow,0,43,[[3,-46],[45,-45],[96,-62],[297,-125],[362,-139],
    [361,-165],[292,-153],[69,-79],[15,-74]],5)
  panel(body,0,63,[[274,15],[323,22],[389,18],[406,-17],[398,-162],[335,-164],
    [313,-142],[342,-125],[343,-54],[311,-36],[270,-30]],5)
  box(joint,0,-76,405,75,184,22,5)
  for (let i=0;i<8;i++) box(shadow,0,-138+i*18,417,61,7,5)
  for (const s of sides) {
    fastener(g,s,33,-13,369,9)
    fastener(g,s,33,-143,368,9)
  }
}

export function stingerCrest(g) {
  const { piece, panel, box, disc } = g
  shell(piece,shadow,[[-588,20,14,28,5],[-567,31,16,33,5],[-521,34,17,32,5],[-505,22,18,26,4]])
  for (const s of sides) panel(body,20*s,13,[[-567,25],[-564,45],[-552,48],
    [-541,47],[-529,28]],2)
  box(joint,0,36,-556,7,17,8,1)
  disc(gold,0,45,-551,2.6,5,8)
  shell(piece,shadow,[[-365,32,26,41,7],[-322,46,28,49,6],
    [-151,46,30,51,7],[-108,41,39,56,6]])
  disc(steel,0,49,-185,13,120,20)
  plate(g,-231,84)
  arch(g,-129,96,true)
}

export function spectreBody(g) {
  const { piece, panel, box, disc } = g
  // Flattened far end and darker collar, kept continuous on both sides.
  curved(piece,graphite,[[-811,28,-30,25,14],[-793,38,-44,35,17],
    [-591,39,-43,36,16],[-576,36,-39,34,15]])
  shell(piece,joint,[[-579,36,-40,30,22],[-566,35,-41,30,22],[-561,31,-33,26,20]])
  disc(graphite,0,-2,-554,22,49,20)
  curved(piece,graphite,[[-553,31,-27,32,16],[-540,39,-34,48,14],
    [-445,41,-41,47,12],[-338,42,-41,48,13],[-275,48,-44,46,18],
    [-192,53,-51,51,20],[-126,58,-55,44,23],[-86,62,-58,25,22],
    [42,69,-55,17,22],[73,71,-55,14,21]])
  shell(piece,shadow,[[-569,28,-81,-21,12],[-546,43,-92,-13,23],
    [-521,44,-81,-11,17],[-285,45,-78,-13,8],[-254,42,-93,-15,8],
    [-239,40,-127,-12,5]])
  lower(g,false)
  for (const s of sides) {
    panel(body,43*s,5,[[-537,-16],[-356,-12],[-278,-18],[-231,-23],
      [-250,-74],[-274,-70],[-308,-55],[-533,-59]],2)
    panel(joint,46*s,3,[[-523,-57],[-312,-54],[-279,-68],[-252,-67],
      [-250,-73],[-285,-72],[-316,-59],[-522,-61]])
    for (let i=0;i<5;i++) box(joint,42*s,-70,-504+33*i,4,24,6,0,-.16)
    for (const z of [-482,-399]) {
      panel(satin,41*s,4,[[z-29,33],[z+28,33],[z+32,29],[z+32,8],
        [z+26,3],[z-28,3],[z-32,8],[z-32,28]],1.9)
      box(black,s*44,18,z,4,27,58,1.9)
      box(joint,s*46,6,z,2,3,53)
    }
    panel(shadow,50*s,6,[[-314,-12],[-272,3],[-161,2],[-110,-8],
      [51,-17],[59,-48],[-200,-45],[-258,-36],[-288,-41]],2)
    panel(graphite,54*s,4,[[-265,-4],[-118,-7],[-72,-23],[-102,-31],
      [-224,-29],[-248,-22]],1.4)
    box(joint,48*s,-35,-347,4,29,41,1)
    box(steel,50*s,-31,-353,5,19,19,1)
    fastener(g,s,46,-35,-495,6)
    fastener(g,s,46,-34,-404,6)
    fastener(g,s,59,-26,-66,6)
  }
  // Recessed end panel and the two reflected parallel lines.
  shell(piece,black,[[72,68,-52,12,18],[80,65,-52,10,18]])
  for (const s of sides) {
    disc(joint,s*37,-11,79,20,11,24)
    disc(0x7a8698,s*37,-11,188,16,222,30)
    disc(shadow,s*37,-11,287,18,26,22)
  }
  box(ochre,0,-18,81,32,3,4)
  panel(body,0,86,[[262,0],[293,7],[352,29],[402,18],[418,-8],
    [406,-173],[359,-169],[325,-63],[291,-46],[258,-34]],6)
  for (const s of sides) {
    panel(shadow,45*s,4,[[298,-21],[355,15],[390,10],[379,-139],
      [364,-128],[335,-56]],2)
    fastener(g,s,49,-19,364,9)
  }
  box(joint,0,-80,416,93,193,27,5,.065)
  for (let i=0;i<8;i++) box(shadow,0,-148+i*19,425+i*1.24,78,7,9)
}

export function spectreCrest(g) {
  const { piece, panel, box, disc } = g
  // The ring is open geometry. It stays hollow as the portrait turns.
  shell(piece,body,[[-547,15,37,52,4],[-527,19,36,60,6],[-492,12,33,51,5]])
  loop(piece,graphite,71,-534,17,12.5,12,24)
  box(joint,0,62,-533,4,16,7,1)
  disc(steel,0,70,-529,2,4,8)
  shell(piece,body,[[-395,22,40,48,5],[-362,30,43,61,6],
    [-273,35,42,66,7],[-199,39,38,63,9],[-77,39,28,67,8],[-29,34,42,72,8]])
  disc(steel,0,67,-198,18,148,20)
  plate(g,-253,105)
  // Curved saddle over a gap, with a thin dark seam along the underside.
  shell(piece,joint,[[-195,35,47,66,8],[-141,41,44,73,10],
    [-66,42,46,69,9],[-26,38,51,65,6],[-11,26,50,61,4]])
  curved(piece,graphite,[[-173,31,56,74,6],[-124,40,61,82,9],
    [-81,39,54,80,8],[-50,38,57,78,8],[-25,36,57,71,9],[-15,34,53,68,7],
    [-10,30,53,65,6],[-8,17,53,63,4]])
  arch(g,-116,115,false)
  // Split swept wings with four short silver ridges at the outer edges.
  curved(piece,joint,[[-54,42,12,42,9],[-22,48,15,44,9],[6,46,14,31,5]])
  box(graphite,0,41,-15,73,8,34,2,.14)
  box(black,0,29,7,28,10,4,1)
  box(satin,0,38,1,69,2,5)
  for (const s of sides) {
    const rotation = .45*s
    box(shadow,75*s,26,-34,90,23,42,6,.08,rotation,.04*s)
    box(steel,75*s,34,-34,88,11,41,4,.08,rotation,.04*s)
    box(0xb3bccc,76*s,33,-14,78,3,4,1,.08,rotation,.04*s)
    panel(satin,114*s,5,[[-62,22],[-58,38],[-47,36],[-42,25],[-50,21]],1.4)
    for (let i=0;i<4;i++) {
      box(joint,s*(84+i*7),28,-14-i*3.4,3.6,19,10,0,.08,rotation)
    }
  }
  piece(new CylinderGeometry(18,18,3,24),shadow,0,17,46,.09)
  piece(new CylinderGeometry(13,14,3,24),joint,0,18,46,.09)
  for (let i=-1;i<=1;i++) box(body,0,20.1-i*.45,46+5*i,18,1.5,2,0,.09,.3)
}
