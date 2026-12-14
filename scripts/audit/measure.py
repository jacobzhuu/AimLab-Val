"""From the repository root, run python3 scripts/audit/measure.py ../media/参考素材/Riot-References ../media/历史预览/IndoorRange-v12-Preview.mp4 ../media/历史预览/IndoorRange-v14-Preview.mp4
Needs NumPy, ffmpeg and ffprobe. The videos are local inputs and are not bundled.
Frame numbers start at 0. This measures colored accents, not the entire object.
"""
import csv
import json
import subprocess as sp
import sys
from fractions import Fraction
from pathlib import Path
import numpy as np

W,H=640,360
Y,X=np.ogrid[:H,:W]
zone=(Y>H*.02)&(Y<H*.99)&~((Y<H*.15)&((X<W*.26)|(X>W*.83)))
# The fixture leaves the pace, 12s and 20.95s switch points unchanged.
def object_at(name,t):
    if name in ('Gaia-Vandal','Prime-Classic','Kuronami-No-Yaiba'):
        return name[0]
    return 'K' if t<12 else 'G' if t<20.95 else 'P'

def accents(frame,code):
    r,g,b=frame.transpose(2,0,1)
    if code=='K':
        return zone & (b>=172) & (b-r>45) & (b-g>13) & (g>89)
    if code=='G':
        return zone & (r>140) & (r-g>62) & (r-b>52) & (b*4>=g*3) & (b-g<58)
    return zone & (b>95) & (b-r>22) & (b-g>34) & (X>W*.28)

def span(mask,offset=0):
    y,x=np.nonzero(mask)
    if len(x)<6:
        return [len(x)]+['']*6
    left,right=np.percentile(x+offset+.5,[3,97])
    top,bottom=np.percentile(y+.5,[3,97])
    return [len(x)]+[round(v,5) for v in ((x.mean()+offset+.5)/W,(y.mean()+.5)/H,left/W,right/W,top/H,bottom/H)]

def measure(path):
    metadata=json.loads(sp.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries',
        'stream=avg_frame_rate,nb_frames:frame=best_effort_timestamp_time','-of','json',str(path)]))
    stream=metadata['streams'][0]
    fps=Fraction(stream['avg_frame_rate'])
    times=[float(f['best_effort_timestamp_time']) for f in metadata['frames']]
    assert len(times)==int(stream['nb_frames'])
    assert all(t2>t1 for t1,t2 in zip(times,times[1:]))
    data_dir = Path(__file__).resolve().parent / 'data'
    data_dir.mkdir(exist_ok=True)
    out = data_dir / (path.stem + '.csv')
    cols=['pixels','cx','cy','x03','x97','y03','y97']
    with sp.Popen(['ffmpeg','-nostdin','-loglevel','error','-i',str(path),'-map','0:v:0','-vf',
                   f'scale={W}:{H}:flags=area','-fps_mode','passthrough','-pix_fmt','rgb24','-f','rawvideo','-'],stdout=sp.PIPE) as decoder, out.open('w',newline='') as f:
        writer=csv.writer(f)
        writer.writerow(['frame','pts','code','change','left_change','right_change','top_change']+[p+c for p in ('','L_','R_') for c in cols])
        last=None
        for i,t in enumerate(times):
            buf=decoder.stdout.read(W*H*3)
            assert len(buf)==W*H*3, (path,i)
            rgb=np.frombuffer(buf,'u1').reshape(H,W,3).astype('int16')
            code=object_at(path.stem,t)
            mask=accents(rgb,code)
            luma=(rgb[:,:,0]*27+rgb[:,:,1]*92+rgb[:,:,2]*9)>>7
            delta=abs(luma-(luma if last is None else last))
            last=luma
            v=[round(float(a.mean()),4) for a in (delta,delta[90:,:W//2],delta[90:,W//2:],delta[:90])]
            writer.writerow([i,t,code,*v,*span(mask),*span(mask[:,:W//2]),*span(mask[:,W//2:],W//2)])
        assert not decoder.stdout.read(1) and decoder.wait()==0
        print(out.name,len(times),fps,times[-1],flush=True)
if __name__=='__main__':
    for src in map(Path,sys.argv[1:]):
        if src.is_dir():
            for p in sorted(src.glob('*.mp4')):measure(p)
        else:measure(src)
