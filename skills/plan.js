// Reproducible, camera-relative practice inputs at 60 Hz.
export const sections = [
  [0, 'C', '瞬云', '按住引导，松开后自由下落'],
  [240, 'Q', '凌空', '升空后按住空格滑翔'],
  [432, 'E', '逐风', '向左冲刺，再向右返回'],
  [606, 'E + Q', '双向连招', '先按 E 再按 Q，随后交换顺序'],
  [822, 'X', '飓刃', '唤出五枚，单发后齐发'],
  [1110, 'W', '旋转跳', '起跳后转身，空中折返'],
  [1260, 'Ctrl', '蹲跳上箱', '同一起点，比较普通跳和空中收腿'],
]
export const total = 1482
export const events = [
  [24, 'cloud'],
  [280, 'lift'],
  [462, 'wind', -1, 0],
  [543, 'wind', 1, 0],
  [630, 'wind', 0, 1],
  [633, 'lift'],
  [735, 'lift'],
  [738, 'wind', 0, 1],
  [843, 'storm'],
  [931, 'blade'],
  [958, 'blade'],
  [1002, 'blade', 0, 0, true],
  [1150, 'jump'],
  [1300, 'jump'],
  [1405, 'jump'],
]
