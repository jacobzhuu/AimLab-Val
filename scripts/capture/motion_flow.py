"""Build the optional subframe motion mesh from already keyed WebP frames.

Vectors are fit only inside a single shot. The 3024 x 1701 output still
samples the original full-resolution texture, never the analysis images.
"""
import argparse
import base64
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import cv2 as cv
import numpy as np

ROOT = Path(__file__).resolve().parents[2] / 'src/assets'
SOURCE = ROOT / 'first-person'
TARGET = ROOT / 'motion-flow/vectors.json'
W, H = 3024, 1701
D = 4.5
SIZE = int(W / D), int(H / D)
NX, NY = 28, 18
XY = np.stack(np.meshgrid(np.arange(SIZE[0]), np.arange(SIZE[1])), -1).astype('f')
cv.setNumThreads(1)


def measure(src, rect):
    x, y, w, h = rect
    image = cv.imread(str(src), cv.IMREAD_UNCHANGED)
    if image is None or image.shape != (h, w, 4):
        raise ValueError(src)
    # Analyze in full game coordinates, including every crop offset.
    small = cv.warpAffine(image, np.array([[1 / D, 0, x / D], [0, 1 / D, y / D]]), SIZE)
    small[:, :, :3][small[:, :, 3] < 64] = 215
    return np.stack((cv.cvtColor(small, cv.COLOR_BGRA2GRAY), small[:, :, 3]), axis=-1)


def optical(frames):
    images = []
    for frame in frames:
        mono = frame[:, :, 0].copy()
        base = cv.GaussianBlur(mono, (9, 9), 1.65)
        images.append(cv.addWeighted(mono, 1.9, base, -0.9, 0))
    dis = cv.DISOpticalFlow.create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
    return dis.calc(*images, None), dis.calc(*images[::-1], None)


def limit(field, step):
    # Enforce smooth motion across disocclusions. Bound the change in
    # displacement across each horizontal/vertical edge, not the motion of
    # the object as a whole. This keeps adjacent triangles from folding.
    for _ in range(12):
        dx, dy = np.diff(field, axis=1), np.diff(field, axis=0)
        if max(np.max(np.abs(dx)) / step[0], np.max(np.abs(dy)) / step[1]) < .43:
            break
        dx = .23 * (dx - np.clip(dx, -.31 * step[0], .31 * step[0]))
        dy = .23 * (dy - np.clip(dy, -.31 * step[1], .31 * step[1]))
        field[:, :-1] += dx
        field[:, 1:] -= dx
        field[:-1] += dy
        field[1:] -= dy
    # Clip the remaining outliers locally, between the two nearest
    # slope-limited envelopes. A fast hand should not slow the whole grid.
    for dim, axis in enumerate((1, 0)):
        distance = np.arange(field.shape[axis], dtype='f') * (.32 * step[dim])
        ramp = distance.reshape((1, -1, 1) if axis else (-1, 1, 1))

        def envelope(v):
            left = np.minimum.accumulate(v - ramp, axis=axis) + ramp
            right = np.minimum.accumulate(np.flip(v + ramp, axis), axis=axis)
            return np.minimum(left, np.flip(right, axis) - ramp)

        field = .5 * (envelope(field) - envelope(-field))
    return field


def fit(frames, rect, flows):
    x, y, w, h = rect
    forward, backward = flows
    dest = XY + forward
    first = frames[0, :, :, 0].copy()
    second = frames[1, :, :, 0].copy()
    error = cv.remap(backward, dest, None, cv.INTER_LINEAR) + forward
    photo = cv.absdiff(first, cv.remap(second, dest, None, cv.INTER_LINEAR)).astype('f')
    # Occluded or low-confidence points should acquire the motion of
    # nearby surfaces rather than drag unrelated edges along with them.
    confidence = 1 / (1 + np.sum(error * error, -1) / 6 + (photo / 26) ** 2)
    confidence *= frames[0, :, :, 1] * (1 / 255)
    grid = np.stack(np.meshgrid(np.linspace(x, x+w, NX+1), np.linspace(y, y+h, NY+1)), -1).astype('f')
    pitch = w / NX, h / NY
    samples = np.dstack((forward * confidence[:, :, None], confidence))
    reduced = cv.resize(samples, None, fx=.25, fy=.25, interpolation=cv.INTER_AREA)
    smooth = cv.GaussianBlur(reduced, (0, 0), max(.7, .66 * pitch[0] / (4 * D)),
                             sigmaY=max(.7, .66 * pitch[1] / (4 * D)))
    values = cv.remap(smooth, grid / (D * 4) - .375, None, cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
    field = D * values[:, :, :2] / np.maximum(values[:, :, 2:3], .012)
    field = limit(field, pitch)
    # Clip the normal component of inward motion at display edges,
    # leaving the tangential component free to slide along the edge.
    for axis, edge, origin, span in [(0, W, x, w), (1, H, y, h)]:
        if origin == 0:
            np.minimum(field[:, :, axis], .32 * grid[:, :, axis], out=field[:, :, axis])
        if origin + span == edge:
            np.maximum(field[:, :, axis], -.32 * (edge - grid[:, :, axis]), out=field[:, :, axis])
    # Include quantization error in the gradient constraint. An L-infinity
    # norm < 1 guarantees an orientation-preserving linear warp per triangle.
    unit = max(.0625, np.max(np.abs(field)) / 126)
    if unit > .06 * min(pitch):
        field *= .06 * min(pitch) / unit
        unit = .06 * min(pitch)
    vectors = np.rint(field / unit).astype('i1')
    return vectors, float(unit)


def residual(frames, rect, field):
    # Test the packed vectors against the next source image. Reject a
    # motion estimate that makes correspondence worse than a hard cut.
    x, y, w, h = rect
    l, t = round(x / D), round(y / D)
    window = np.s_[t:round((y+h) / D):2, l:round((x+w) / D):2]
    xy = XY[window]
    grid = (xy * D - np.array([x, y], 'f')) * np.array([NX / w, NY / h], 'f')
    warped = xy + cv.remap(field, grid, None, cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE) / D
    source = frames[0, :, :, 0][window]
    target = frames[1, :, :, 0].copy()
    mask = cv.dilate(frames[0, :, :, 1], None, iterations=3)[window]
    def loss(image):
        return cv.mean(cv.absdiff(source, image), mask=mask)[0]
    return loss(target[window]), loss(cv.remap(target, warped, None, cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE))


def sequence(name, phase, clip, pool):
    rects = clip['rects']
    def load(j):
        return measure(SOURCE / name / phase / f'{j:04d}.webp', rects[j])
    data = np.stack(list(pool.map(load, range(len(rects)))))
    indices = [0]
    for j in range(1, len(rects)):
        i = indices[-1]
        delta = cv.absdiff(data[i, :, :, 0], data[j, :, :, 0])
        if (max(abs(a - b) for a, b in zip(rects[i], rects[j])) > 3 or
                delta.sum() > np.count_nonzero(data[i, :, :, 1]) * .95):
            indices.append(j)

    def field(pair):
        i, j = pair
        frames = data[[i, j]]
        estimates = optical(frames)
        raw, unit = fit(frames, rects[i], estimates)
        if not raw.any():
            return None
        before, after = residual(frames, rects[i], raw * np.float32(unit))
        if after >= before * .985:
            return None
        return (i, j, round(unit, 6), base64.b64encode(raw.tobytes()).decode()), before, after

    results = [f for f in pool.map(field, zip(indices, indices[1:])) if f]
    baseline = sum(r[1] for r in results)
    relative = sum(r[2] for r in results) / max(1, baseline)
    print(name, phase, len(results), '/', len(indices) - 1, 'residual', round(relative, 3), flush=True)
    return [r[0] for r in results]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--jobs', type=int, default=3)
    args = parser.parse_args()
    clips = json.loads((SOURCE / 'takes.json').read_text())
    output = {'x': NX, 'y': NY, 'tracks': {}}
    with ThreadPoolExecutor(args.jobs) as pool:
        for name, phases in clips.items():
            for phase, clip in phases.items():
                if phase not in ('equip', 'reload'):
                    continue
                output['tracks'][clip['firstFrame']] = sequence(name, phase, clip, pool)
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    tmp = TARGET.with_suffix('.tmp')
    tmp.write_text(json.dumps(output, separators=(',', ':')) + '\n')
    tmp.replace(TARGET)


if __name__ == '__main__':
    main()
