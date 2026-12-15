"""Prepare synchronized game cues from the single user-provided recording."""
from pathlib import Path
import csv
import json
import subprocess
import wave
import numpy as np
from scipy.signal import stft, istft
from scipy.ndimage import gaussian_filter

ROOT = Path(__file__).resolve().parents[2]
MEDIA = ROOT.parent / 'media'
ASSETS = ROOT / 'src/assets/first-person'
SOURCE = MEDIA / '参考素材' / '原皮演示视频.mov'
RATE = 48000
VISUAL = json.loads((ASSETS / 'takes.json').read_text())
# Separate isolated hits, bounded by the next event in the same demonstration.
FIRES = dict(classic=(54.338, 54.73), shorty=(68.723, 69.448),
             frenzy=(79.840, 80.207), ghost=(91.819, 92.162),
             sheriff=(105.305, 105.890), stinger=(120.099, 120.425))
# The second Shorty reload overlaps a loud tail. The opening montage has
# the same sound without that overlap. Delay matched by cross-correlation.
SHORTY = (1.350, 3.515, 0.0546041666667)


def spec(audio):
    return stft(audio.T, fs=RATE, nperseg=1024, noverlap=768)[2]


def clean(samples, noise, fire):
    # Estimate one soft mask for both channels. Do not pitch-shift, retime,
    # add synthetic layers or hard-gate the recorded tails.
    z = spec(samples)
    energy = gaussian_filter((abs(z)**2).mean(0), (1.0, 1.2))
    gain = np.maximum(.14, energy / (energy + 4.0 * noise + 1e-15))
    audio = istft(z * gain, fs=RATE, nperseg=1024, noverlap=768)[1].T[:len(samples)]
    attack = int(RATE * (.002 if fire else .005))
    release = int(RATE * (.06 if fire else .025))
    audio[:attack] *= np.linspace(0, 1, attack)[:, None]
    audio[-release:] *= np.linspace(1, 0, release)[:, None]
    audio *= min(0.88, .94 / np.max(abs(audio)))
    return np.rint(audio * 32767).astype('<i2')


def main():
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(SOURCE), '-map', '0:a:0',
                                   '-ar', str(RATE), '-ac', '2', '-f', 'f32le', '-'])
    track = np.frombuffer(raw, dtype='<f4').reshape(-1, 2)
    def section(a, b):
        return track[round(a * RATE):round(b * RATE)]
    # Quiet, voice-free intervals between demonstrations.
    ambient = np.concatenate([section(a, b) for a, b in
                              [(50.64, 51.05), (64.17, 64.49), (91.40, 91.73), (101.59, 101.86)]])
    noise = np.median((abs(spec(ambient))**2).mean(0), axis=1, keepdims=True)
    dest = ASSETS / 'audio'
    manifest = {}
    rows = [['款式','动作','状态','来源','起点秒','终点秒','延迟秒','采样率','声道','导出','处理说明']]
    ids = list(VISUAL)
    for idx, item in [(4,'bandit'), (12,'warden'), (16,'outlaw')]:
        ids.insert(idx, item)
    for name in ids:
        for phase in ['equip', 'unequip', 'reload', 'fire']:
            clip = VISUAL.get(name, {}).get(phase)
            note = '立体声共用环境噪声软掩膜，首尾淡化，保留原速'
            offset = 0
            if clip:
                start, end = clip['start'], clip['end']
                if name == 'shorty' and phase == 'reload':
                    start, end, offset = SHORTY
                    note += '。使用片头同款干净录音，按互相关对齐'
            elif phase == 'fire' and name in FIRES:
                start, end = FIRES[name]
                note += '。截取单发，截断相邻事件前的尾音'
            else:
                rows.append([name,phase,'缺失','','','','','','','','原片无独立可用音效，沿用现有逻辑'])
                continue
            manifest.setdefault(name, {})[phase] = dict(start=start, end=end, offset=offset)
            data = clean(section(start, end), noise, phase == 'fire')
            (dest / name).mkdir(parents=True, exist_ok=True)
            with wave.open(str(dest / name / (phase + '.wav')), 'wb') as file:
                file.setparams((2, 2, RATE, 0, 'NONE', 'NONE'))
                file.writeframes(data.tobytes())
            rows.append([name,phase,'已收录',SOURCE.name,start,end,offset,RATE,2,'PCM16 WAV',note])
    (dest / 'takes.json').write_text(json.dumps(manifest, indent=2)+'\n')
    audit_dir = MEDIA / '素材核验'
    audit_dir.mkdir(parents=True, exist_ok=True)
    with (audit_dir / '第一人称音效核验.csv').open('w', encoding='utf-8-sig', newline='') as file:
        csv.writer(file).writerows(rows)


if __name__ == '__main__':
    main()
