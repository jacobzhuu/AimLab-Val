import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sections, total } from './plan.js'

const base = 'https://cmsassets.rgpub.io/sanity/files/dsfx7636/game_data/'
const refs = [
  ['瞬云', '3353597819f0c032d56ff947d9762368b4ee6c6b', 312, 30],
  ['凌空', '4cbc968f05713579aae9464c5a16dc3f6863f943', 73, 30],
  ['逐风', 'ec6b3cf1f8ac09d597b0193de1d7bb81335b40e4', 563, 60],
  ['飓刃', '667770571300e065b332617e5c8f2e009ed88928', 245, 30],
].map(([title, id, frames, fps]) => ({ title, url: base + id + '.mp4?accountingTag=VAL', frames, fps }))
const cuts = [
  [
    33,
    [0],
    '观察手腕和雾球。按住时手保持前伸，松开后轨迹转为下落。烟幕从接触场景开始计时。',
    [
      [24, '起手'],
      [33, '离手'],
      [52, '引导'],
      [62, '松开'],
      [72, '接触场景'],
      [108, '展开'],
      [177, '消散预告'],
      [222, '消散结束'],
    ],
  ],
  [
    290,
    [1],
    '起势后加速，临近最高点减速。按住空格只在下落阶段缓降。松开时继续下落。',
    [
      [280, '起势'],
      [286, '开始上升'],
      [290, '双手交叉'],
      [316, '最高点'],
      [342, '滑翔'],
      [369, '松开空格'],
      [396, '落地'],
    ],
  ],
  [
    549,
    [2],
    '就绪时两侧有轻微风带。向左冲刺时，场景边缘的模糊和横向风线随位移结束，握持姿态稍后恢复。',
    [
      [453, '准备'],
      [513, '就绪'],
      [543, '再次按下'],
      [549, '向左移动'],
      [558, '位移结束'],
      [579, '恢复'],
    ],
  ],
  [
    723,
    [1, 2],
    '项目内的组合动作。先准备逐风，再按 Q 升空，越过障碍前再次按 E。这里使用固定场景和输入时序，没有对应的单段官方原片。',
    [
      [621, '准备'],
      [681, '就绪'],
      [692, '升空'],
      [716, '前冲'],
      [723, '空中交叠'],
      [731, '位移结束'],
      [771, '落地'],
    ],
  ],
  [
    915,
    [3],
    '比较单发与齐发。第二次单发击破后恢复五枚，随后一次全部释放，动作结束才开始切回原装备。',
    [
      [843, '唤出'],
      [875, '交叉'],
      [915, '就绪'],
      [931, '单发'],
      [958, '击破'],
      [977, '回补完成'],
      [1002, '齐发'],
      [1029, '切回装备'],
    ],
  ],
].map(([focus, ref, desc, stops], i) => ({
  focus,
  ref,
  desc,
  stops,
  section: sections[i],
  end: (sections[i + 1]?.[0] ?? total) - 1,
}))
const media = fileURLToPath(new URL('../../media/', import.meta.url))
const dir = mkdtempSync(join(tmpdir(), 'skill-review-'))
try {
  const mp4 = join(dir, 'small.mp4')
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-i',
    join(media, 'IndoorRange-v15-Preview.mp4'),
    '-vf',
    'scale=960:540:flags=lanczos',
    '-c:v',
    'libx264',
    '-crf',
    '21',
    '-g',
    '15',
    '-preset',
    'fast',
    '-c:a',
    'copy',
    '-movflags',
    '+faststart',
    mp4,
  ])
  const doc = readFileSync(new URL('./review.html', import.meta.url), 'utf8')
  writeFileSync(
    join(media, 'IndoorRange-v15-Review.html'),
    doc
      .replace('__DATA__', JSON.stringify({ cuts, refs }))
      .replace('__VIDEO__', readFileSync(mp4).toString('base64')),
  )
} finally {
  rmSync(dir, { recursive: true })
}
