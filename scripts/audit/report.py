"""Read the two local preview videos from the historical preview directory."""
from pathlib import Path
import subprocess as sp
import tempfile, csv, base64, json
from statistics import median
here=Path(__file__).resolve().parent
repo=here.parents[1]
root=repo.parent / 'media' / '历史预览'
refs=['Gaia-Vandal','Prime-Classic','Kuronami-No-Yaiba']
versions=['IndoorRange-v12-Preview','IndoorRange-v14-Preview']
# [title, reference first, last, rendered first, last, representative frame, note].
clips=[
 [
  ['侧面检视',675,742,1060,1119,1098,'对照前端留白和左手托住的位置。V14 拉近了第一面，木壳与红晶横贯下半屏。'],
  ['翻面检视',766,820,1150,1201,1170,'第二面抬高，左手绕托点转动。两版的袖口与木壳交界都可以在这一段检查。'],
  ['切出',0,65,720,785,743,'观察上升段的倾角、左手接近时的位置和最后的落稳。'],
  ['持握',69,84,780,790,784,'白木与红晶之间增加明暗分界。对照靠近镜头的木壳分叉。'],
  ['装填动画',256,418,860,1010,915,'对照手与红晶在画面中的相对位置。两段演示的道具外形与挂饰路径不同。'],
 ],
 [
  ['侧面检视',127,148,1521,1558,1535,'第一面向右移，四指依次展开，露出下方的紫晶。参考中亮紫区域比新版更靠下。'],
  ['翻面检视',161,191,1589,1640,1610,'观察翻腕和食指。V14 保留珠白外壳、暗紫色侧面及金色包边。'],
  ['持握',99,109,1304,1311,1307,'比较手背和顶面的位置。参考短片缺少完整的切出动作。'],
  ['装填动画',39,97,1373,1478,1430,'比较棱镜抬起与回落时的遮挡。该段按阶段对齐，两片帧率不同。'],
 ],
 [
  ['旋转检视',852,1091,480,719,519,'看右手上方的链条和低位横持的左手。两段旋转频率不同，相同进度下尖端的角度会不同。'],
  ['交叉切出',0,47,6,51,23,'两腕向左右分开，左右旋转高度不同。对照指尖和蓝色弧光的位置。'],
  ['持握',49,70,53,59,57,'右侧收得更直，左侧略微压低。短暂静止段还保留了链条回摆。'],
  ['两次斜扫',248,370,60,181,70,'观察两次弧光间隔和左手收回。拖尾在转弯处加密，减少折线。'],
  ['连续三段',400,555,193,347,265,'最后一段横向掠过。亮背景下的弧光与演示中的视觉强度有差异。'],
  ['单侧上扫',581,697,355,469,374,'右手高位停顿后落回。该段根据画面识别，演示中没有按键记录。'],
 ],
]
data = {}
for name in refs + versions:
    with (here / 'data' / (name + '.csv')).open(newline='', encoding='utf-8') as stream:
        data[name] = list(csv.DictReader(stream))
assert [len(data[k]) for k in refs+versions]==[912,223,1254,1710,1710]
windows=[
 [(770,808),(1154,1193),'cy','红色区域中心高度','由上到下'],
 [(129,146),(1522,1556),'cx','紫色区域水平中心','由左到右'],
 [(890,1105),(516,710),'L_cy','左半屏蓝色区域中心高度','由上到下'],
]
summary=[]
for group,(orig,new,col,title,direction) in enumerate(windows):
 values=[]
 for j,name in enumerate([refs[group],*versions]):
  lo,hi=orig if j==0 else new
  samples=[float(row[col]) for row in data[name][lo:hi+1] if row[col]]
  assert len(samples)==hi-lo+1
  values.append(round(100*median(samples),1))
 summary.append([title,direction,orig,new,values])
print(summary)
motion={k:[round(float(row['change']),2) for row in rows] for k,rows in data.items()}
backup={}
for v in versions:
    # Include silent miniatures of the project's two own renders only.
    # No reference video, audio or frame grabs go into the report.
    with tempfile.TemporaryDirectory() as td:
        target=Path(td)/'preview.mp4'
        sp.run(['ffmpeg','-v','error','-y','-i',str(root/(v+'.mp4')),'-an','-vf',
          'scale=704:396:flags=lanczos:in_range=auto:out_range=tv:out_color_matrix=bt709,format=yuv420p',
          '-c:v','libx264','-preset','fast','-g','30','-crf','24','-colorspace','bt709','-color_range','tv',
          '-color_trc','bt709','-color_primaries','bt709','-movflags','+faststart',str(target)],check=True)
        backup[v]=base64.b64encode(target.read_bytes()).decode()
frames=sorted(c[5] for group in clips for c in group)
thumbs={}
with tempfile.TemporaryDirectory() as temp:
 for v in versions:
  flt='select='+'+'.join(f'eq(n\\,{i})' for i in frames)+',scale=720:405:flags=lanczos'
  sp.run(['ffmpeg','-v','error','-y','-i',str(root/(v+'.mp4')),'-vf',flt,'-fps_mode','passthrough','-q:v','3',temp+'/%03d.jpg'],check=True)
  thumbs[v]={f:'data:image/jpeg;base64,'+base64.b64encode(Path(temp,f'{i+1:03}.jpg').read_bytes()).decode() for i,f in enumerate(frames)}
titles=json.loads(sp.check_output(['node','--input-type=module','-e',
    "import {devices} from './src/gameplay/training.js'; console.log(JSON.stringify(devices.map(d=>d.name)))"],cwd=repo))
doc=(here/'review-template.html').read_text()
out=root/'IndoorRange-v14-Review.html'
out.write_text(doc.replace('__RANGE_DATA__', json.dumps(dict(titles=titles,clips=clips,refs=refs,versions=versions,summary=summary,motion=motion,thumbs=thumbs,backup=backup), ensure_ascii=False,separators=(',',':'))))
print(out,out.stat().st_size)
