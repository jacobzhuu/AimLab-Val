// Frames at 60 Hz. Each cut starts a separate, fully charged practice run.
export const sections = [
  [0, 'C', '瞬云', '按住引导，松开后自由下落'],
  [240, 'Q', '凌空', '升空后按住空格滑翔'],
  [432, 'E', '逐风', '准备完成后向左侧冲刺'],
  [606, 'E + Q', '凌空接逐风', '空中向前冲刺，越过控制台'],
  [822, 'X', '飓刃', '唤出五枚，单发后齐发'],
]
export const total = 1110
export const events = [
  [24, 'cloud'],
  [280, 'lift'],
  [453, 'gust'],
  [543, 'wind', -1, 0],
  [621, 'gust'],
  [692, 'lift'],
  [716, 'wind', 0, 1],
  [843, 'storm'],
  [931, 'blade'],
  [958, 'blade'],
  [1002, 'blade', 0, 0, true],
]
