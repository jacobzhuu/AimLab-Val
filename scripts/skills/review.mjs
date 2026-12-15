import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sections, total, directions, flank } from './plan.js'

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
    444,
    [2],
    '第一次按 E 后准备 1 秒，接下来的 7.5 秒内可再按 E 冲刺。先看超时后风迹消失，再看左右两次冲刺。',
    [[450,'准备'], [510,'就绪'], [780,'剩余 3 秒'], [960,'超时'], [1000,'重新准备'], [1080,'左冲'], [1086,'左移途中'], [1094,'位移结束'], [1098,'重新准备'], [1106,'回稳'], [1161,'右冲'], [1167,'右移途中'], [1175,'位移结束'], [1187,'回稳']],
  ],
  [
    1229,
    [1, 2],
    '两次都从控制台前起步，逐风就绪后，两键相隔 50 毫秒。先按 E 时会先碰到台沿，随后按下的 Q 可以让剩余位移越过控制台。对换顺序后可比较落点。',
    [[1230,'准备'], [1308,'先按 E'], [1311,'补按 Q'], [1329,'越过台面'], [1386,'落地'], [1395,'准备'], [1473,'先按 Q'], [1476,'补按 E'], [1492,'越过台面'], [1548,'落地']],
  ],
  [
    1580,
    [3],
    '比较单发与齐发。第二次单发击破后恢复五枚，随后一次全部释放，动作结束才开始切回原装备。',
    [
      [1581, '唤出'],
      [1594, '右手托起'],
      [1613, '左手横扫'],
      [1635, '双臂交叠'],
      [1653, '就绪'],
      [1669, '单发'],
      [1696, '击破'],
      [1715, '回补完成'],
      [1740, '齐发'],
      [1746, '双臂交叉'],
      [1766, '切回装备'],
    ],
  ],
  [
    1902,
    [],
    '按住前进起跳，在半秒内转过 180°。移动方向随视角改变，在落地前已经折返。松开所有方向键时会保留空中惯性。',
    [[1877,'起步'], [1888,'起跳'], [1903,'转过 90°'], [1918,'转过 180°'], [1929,'落地']],
  ],
  [
    2163,
    [],
    '同一个 1.56 米高箱，两次的起点、起跳速度和方向相同。比较两次最高点，视点同高，第二次收腿使脚底提高 0.58 米。',
    [[2038,'普通跳'], [2058,'最高点'], [2079,'落回地面'], [2143,'再次起跳'], [2152,'空中按蹲'], [2163,'抬腿最高点'], [2172,'落在箱顶'], [2200,'站起']],
  ],
  [
    directions[0].dash - 6,
    [2],
    '按顺时针顺序展示八个方向。点击方向查看位移中段，左右键逐帧看手腕和指尖。官方短片展示前冲和侧移，其余角度由项目手势连续过渡。',
    directions.map(({ dash, label }) => [dash + 6, label]),
  ],
  [
    flank + 6,
    [],
    '命中控制台的开始区域后，100 靶计时开始。沿右侧通道绕过护栏，转头观察场内目标。回放使用固定输入，画面左上角为回放说明。',
    [[flank + 36, '命中开始'], [flank + 80, '向右'], [flank + 240, '前进'], [flank + 300, '越过前线'], [flank + 420, '看向靶区']],
  ],
].map(([focus, ref, desc, stops], i) => ({
  focus,
  ref,
  desc,
  stops,
  section: sections[i],
  end: (sections[i + 1]?.[0] ?? total) - 1,
}))
const media = fileURLToPath(new URL('../../../media/技能回放/', import.meta.url))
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
