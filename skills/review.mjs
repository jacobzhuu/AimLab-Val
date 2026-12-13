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
      [283, '开始上升'],
      [290, '双手交叉'],
      [313, '最高点'],
      [342, '滑翔'],
      [369, '松开空格'],
      [400, '落地'],
    ],
  ],
  [
    468,
    [2],
    '在训练场按一次 E 即可冲刺。第一次向左，第二次向右，中间没有等待充能。风迹与场景模糊随位移结束。',
    [[462,'左冲'], [468,'左移途中'], [476,'位移结束'], [488,'回稳'], [543,'右冲'], [549,'右移途中'], [557,'位移结束'], [569,'回稳']],
  ],
  [
    651,
    [1, 2],
    '两次都从控制台前起步，按键相隔 50 毫秒。先按 E 时会先碰到台沿，随后按下的 Q 可以让剩余位移越过控制台。对换顺序后可比较落点。',
    [[630,'先按 E'], [633,'补按 Q'], [651,'越过台面'], [708,'落地'], [735,'先按 Q'], [738,'补按 E'], [754,'越过台面'], [810,'落地']],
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
      [1008, '双臂交叉'],
      [1028, '切回装备'],
    ],
  ],
  [
    1164,
    [],
    '按住前进起跳，在半秒内转过 180°。移动方向随视角改变，在落地前已经折返。松开所有方向键时会保留空中惯性。',
    [[1139,'起步'], [1150,'起跳'], [1165,'转过 90°'], [1180,'转过 180°'], [1191,'落地']],
  ],
  [
    1425,
    [],
    '同一个 1.56 米高箱，两次的起点、起跳速度和方向相同。比较两次最高点，视点同高，第二次收腿使脚底提高 0.58 米。',
    [[1300,'普通跳'], [1320,'最高点'], [1341,'落回地面'], [1405,'再次起跳'], [1414,'空中按蹲'], [1425,'抬腿最高点'], [1434,'落在箱顶'], [1462,'站起']],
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
    join(media, '动作预览.mp4'),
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
    join(media, '动作回放.html'),
    doc
      .replace('__DATA__', JSON.stringify({ cuts, refs }))
      .replace('__VIDEO__', readFileSync(mp4).toString('base64')),
  )
} finally {
  rmSync(dir, { recursive: true })
}
