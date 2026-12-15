// Idle portraits in the common hand camera. The first three coordinates are
// in rig units, then pitch/yaw/roll in milliradians. The last four give the
// other wrist's contact point and how tightly its elbow is tucked in.
// Keep the contacts in model space, independent of screen size and handedness.
const portraits = {
  classic:  [332, -185, -730,  32,  63, -12,  -86, -198,   86, 0.17],
  shorty:   [320, -193, -560,  64, 117, -25, -102, -142, -200, 0.45],
  frenzy:   [357, -175, -679,  53,  55, -21, -105, -208,   58, 0.19],
  ghost:    [330, -197, -751,  69,  62, -19,  -88, -199,   88, 0.25],
  bandit:   [346, -192, -806,  43,  63,  -8,  -86, -197,   80, 0.29],
  sheriff:  [337, -181, -783,  60,  85, -18,  -76, -216,   80, 0.33],
  stinger:  [324, -201, -509, 124,  89, -19,  -99, -176, -306, 0.65],
  spectre:  [334, -211, -546, 120, 102,  -8,  -97, -172, -303, 0.65],
  bucky:    [312, -194, -468, 128, 120,   9, -114, -123, -431, 0.13],
  judge:    [348, -224, -541,  93,  52, -19, -126, -150, -433, 0.19],
  bulldog:  [333, -208, -473,  92, 143, -29,  -82, -181, -383, 0.58],
  guardian: [324, -203, -521, 101,  88,  12,  -80, -168, -431, 0.50],
  phantom:  [346, -213, -497, 111,  78,  -9,  -88, -172, -353, 0.60],
  vandal:   [350, -214, -501,  99,  76,   4,  -92, -160, -379, 0.68],
  warden:   [316, -225, -526, 103, 106, -22,  -93, -173, -391, 0.48],
  marshal:  [319, -222, -539, 104,  63, -12,  -95, -169, -434, 0.52],
  outlaw:   [333, -226, -535, 107,  78, -24, -101, -176, -388, 0.41],
  operator: [341, -221, -544, 112,  47,  -8,  -98, -151, -423, 0.85],
  ares:     [317, -194, -497, 110, 151, -33, -114, -222, -372, 0.08],
  odin:     [309, -207, -488,  11,  92, -12, -412, -174, -362, 0.01],
}

export function portrait(id) {
  const [x, y, z, pitch, yaw, roll, handX, handY, handZ, tuck] = portraits[id]
  return {
    x: x / 1000, y: y / 1000, z: z / 1000,
    pitch: pitch / 1000, yaw: yaw / 1000, roll: roll / 1000,
    handX, handY, handZ, tuck,
  }
}
