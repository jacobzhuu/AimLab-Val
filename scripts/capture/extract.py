"""Reproduce the reviewed clips from the supplied MOV (PyAV, numpy, OpenCV)."""
import argparse
import hashlib
import json
from concurrent.futures import ThreadPoolExecutor
from collections import deque
from pathlib import Path
import av
from matte import W, H, cv, np, key

APP = Path(__file__).resolve().parents[2]
MEDIA = APP.parent / 'media'
SOURCE = MEDIA / '参考素材' / '原皮演示视频.mov'
DIGEST = '5f55d1e95a210ffd7484acd8dce34d721e4b3bd4a51a1e0909fa1376cf69e287'
ASSETS = APP / 'src/assets/first-person'
STILLS = MEDIA / '原皮手持'
# Decoded frame indices, end exclusive. Never infer positions from mean FPS.
# The long montage cuts directly from each return pose to the next item.
CUTS = {
    'classic':  [(2009, 2021), (1968, 2009), (2254, 2339)],
    'shorty':   [(2581, 2590), (2530, 2581), (2785, 2885)],
    'frenzy':   [(3073, 3081), (3027, 3073), (3319, 3391)],
    'ghost':    [(3571, 3577), (3530, 3571), (3801, 3878)],
    'sheriff':  [(4122, 4129), (4071, 4122), (4355, 4468)],
    'stinger':  [(4698, 4708), (4653, 4698), (4976, 5076)],
    'spectre':  [(574, 575), None, (475, 575)],
    'bucky':    [(716, 717), None, (575, 717)],
    'judge':    [(790, 791), None, (717, 791)],
    'bulldog':  [(893, 894), None, (791, 894)],
    'guardian': [(1007, 1008), None, (894, 1008)],
    'phantom':  [(1119, 1120), None, (1008, 1120)],
    'vandal':   [(1231, 1232), None, (1120, 1232)],
    'marshal':  [(1413, 1414), None, (1232, 1414)],
    'operator': [(1584, 1585), None, (1414, 1585)],
    'ares':     [(1747, 1748), None, (1585, 1748)],
    'odin':     [(1967, 1968), None, (1748, 1968)],
}


def read_pixels(frame):
    return frame.to_ndarray(format='bgr24', src_colorspace='ITU709')[164:164 + H]


def decode(file):
    stream = file.streams.video[0]
    assert (stream.codec_context.width, stream.codec_context.height) == (W, 1964)
    assert str(stream.time_base) == '1/600'
    stream.codec_context.thread_type = 'AUTO'
    return file.decode(stream)


def schedule():
    result = {}
    for name, entries in CUTS.items():
        for phase, span in zip(('idle', 'equip', 'reload'), entries):
            if not span:
                continue
            (ASSETS / name / phase).mkdir(parents=True, exist_ok=True)
            for n, i in enumerate(range(*span)):
                result.setdefault(i, []).append((name, phase, n))
    return result


def process(i, image, plate, targets, patches):
    patched = i in (1856, 1857)
    if patched:
        image = cv.imread(str(patches / f'{i}.png'))
        if image is None:
            raise ValueError('The two title-overlap frames require a registered patch')
    rect, rgba = key(i, image, plate, patched)
    for name, phase, n in targets:
        if phase == 'idle' and n == 0:
            x, y, w, h = rect
            still = np.zeros((H, W, 4), np.uint8)
            still[y:y+h, x:x+w] = rgba
            assert cv.imwrite(str(STILLS / f'{name}.png'), still, [cv.IMWRITE_PNG_COMPRESSION, 5])
        path = ASSETS / name / phase / f'{n:04d}.webp'
        assert cv.imwrite(str(path), rgba, [cv.IMWRITE_WEBP_QUALITY, 94 if phase == 'idle' else 90])
    return i, rect


def note(name, phase):
    if phase == 'idle':
        return '切入后短暂停留，非完整周期' if CUTS[name][1] else '剪辑切点前的归位定格，无独立待机循环'
    if phase == 'equip':
        return '从录屏首个可见动作帧至稳定手持'
    return {
        'judge': '切入时左手已开始移动，片头略有截断',
        'operator': '字幕半透明底条局部反解，覆盖区细节有损',
        'odin': '左上角标题遮挡两帧，以相邻原片可见区域配准修复',
    }.get(name, '按原片时间戳播放至归位')


def export(pts, boxes):
    manifest = {}
    for name, entries in CUTS.items():
        manifest[name] = {}
        for phase, span in zip(('idle', 'equip', 'reload'), entries):
            if not span:
                continue
            a, b = span
            manifest[name][phase] = dict(
                source=SOURCE.name, width=W, height=H, fps=3172200 / 77987,
                start=pts[a] / 600, end=pts[b] / 600, ext='webp', firstFrame=a,
                times=[(pts[i] - pts[a]) / 600 for i in range(a, b)],
                rects=[boxes[i] for i in range(a, b)], note=note(name, phase))
    (ASSETS / 'takes.json').write_text(json.dumps(manifest, ensure_ascii=False, separators=(',', ':'))+'\n')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--patches', type=Path, required=True)
    parser.add_argument('--jobs', type=int, default=6)
    args = parser.parse_args()
    with SOURCE.open('rb') as file:
        if hashlib.file_digest(file, 'sha256').hexdigest() != DIGEST:
            raise ValueError('Unexpected master. Review frame boundaries before extraction.')
    STILLS.mkdir(parents=True, exist_ok=True)
    tasks = schedule()
    # Empty view just before Frenzy enters from below the picture.
    with av.open(str(SOURCE)) as file:
        file.seek(45042, stream=file.streams.video[0])
        plate = next(read_pixels(f) for f in decode(file) if f.pts == 45042)
    pending = deque()
    pts, boxes = [], {}
    def collect():
        frame, rect = pending.popleft().result()
        boxes[frame] = rect
        if frame % 100 == 0:
            print(frame, len(boxes), flush=True)
    with av.open(str(SOURCE)) as file, ThreadPoolExecutor(args.jobs) as pool:
        for i, frame in enumerate(decode(file)):
            pts.append(frame.pts)
            if i not in tasks:
                continue
            pending.append(pool.submit(process, i, read_pixels(frame), plate, tasks[i], args.patches))
            if len(pending) >= 2 * args.jobs:
                collect()
        while pending:
            collect()
    assert len(pts) == 5268 and pts[3026] == 45042
    export(pts, boxes)
    print(len(boxes), 'unique frames')


if __name__ == '__main__':
    main()
