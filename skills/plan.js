// Reproducible, camera-relative practice inputs at 60 Hz.
export const sections = [
  [0, 'C', '瞬云', '按住引导，松开后自由下落'],
  [240, 'Q', '凌空', '升空后按住空格滑翔'],
  [432, 'E', '逐风', '先等倒计时结束，再演示左右冲刺'],
  [1224, 'E + Q', '双向连招', '逐风就绪后，分别演示两种顺序'],
  [1560, 'X', '飓刃', '唤出五枚，单发后齐发'],
  [1848, 'W', '旋转跳', '起跳后转身，空中折返'],
  [1998, 'Ctrl', '蹲跳上箱', '同一起点，比较普通跳和空中收腿'],
]
export const total = 2220
export const events = [
  [24, 'cloud'],
  [280, 'lift'],
  [450, 'tailwind'],
  [1000, 'tailwind'],
  [1080, 'wind', -1, 0],
  [1098, 'tailwind'],
  [1161, 'wind', 1, 0],
  [1230, 'tailwind'],
  [1308, 'wind', 0, 1],
  [1311, 'lift'],
  [1395, 'tailwind'],
  [1473, 'lift'],
  [1476, 'wind', 0, 1],
  [1581, 'storm'],
  [1669, 'blade'],
  [1696, 'blade'],
  [1740, 'blade', 0, 0, true],
  [1888, 'jump'],
  [2038, 'jump'],
  [2143, 'jump'],
]
