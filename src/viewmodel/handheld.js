// Idle portraits in the common hand camera. The first three coordinates are
// in rig units, then pitch/yaw/roll in milliradians. The last four give the
// other wrist's contact point and how tightly its elbow is tucked in.
// Keep the contacts in model space, independent of screen size and handedness.
const portraits = {
  classic:  [332, -185, -730,  32,  63, -12,  -86, -198,   86, 0.17],
  shorty:   [320, -193, -560,  64, 117, -25, -102, -142, -200, 0.45],
  frenzy:   [357, -175, -679,  53,  55, -21,  -93, -193,   57, 0.22],
  ghost:    [330, -197, -751,  69,  62, -19,  -88, -199,   88, 0.25],
  bandit:   [346, -192, -806,  43,  63,  -8,  -86, -197,   80, 0.29],
  sheriff:  [337, -181, -783,  60,  85, -18,  -92, -191,   78, 0.28],
  stinger:  [324, -201, -509, 124,  89, -19,  -93, -157, -314, 0.55],
  spectre:  [334, -211, -546, 120, 102,  -8, -101, -155, -345, 0.53],
  bucky:    [312, -194, -468, 128, 120,   9, -100, -147, -431, 0.22],
  judge:    [348, -224, -541,  93,  52, -19, -119, -176, -410, 0.48],
  bulldog:  [333, -208, -473,  92, 143, -29, -100, -151, -371, 0.24],
  guardian: [324, -203, -521, 101,  88,  12,  -97, -142, -445, 0.15],
  phantom:  [346, -213, -497, 111,  78,  -9, -100, -155, -373, 0.33],
  vandal:   [350, -214, -501,  99,  76,   4, -104, -151, -379, 0.42],
  warden:   [316, -225, -526, 103, 106, -22, -100, -151, -402, 0.37],
  marshal:  [319, -222, -539, 104,  63, -12,  -95, -144, -434, 0.52],
  outlaw:   [333, -226, -535, 107,  78, -24, -100, -147, -405, 0.23],
  operator: [341, -221, -544, 112,  47,  -8, -103, -147, -453, 0.50],
  ares:     [317, -211, -497, 122, 106, -33, -117, -180, -432, 0.08],
  odin:     [311, -215, -488, 101,  92, -12, -262, -130, -513, 0.01],
}

export function portrait(id) {
  const [x, y, z, pitch, yaw, roll, handX, handY, handZ, tuck] = portraits[id]
  return {
    x: x / 1000, y: y / 1000, z: z / 1000,
    pitch: pitch / 1000, yaw: yaw / 1000, roll: roll / 1000,
    handX, handY, handZ, tuck,
  }
}
