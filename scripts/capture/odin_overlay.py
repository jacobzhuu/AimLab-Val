"""Remove the top-left title intersecting the image in two frames of the supplied MOV.
No changes to pose or timing. The occluded pixels are an estimate from adjacent
exposures and cannot be verified against a clean version of these two frames.
"""
from pathlib import Path

import cv2 as cv
import numpy as np


def _mix(a, b, weight):
    return np.clip(a + (b.astype(float) - a) * weight[..., None], 0, 255).round().astype('uint8')


def _ramp(v, low, high):
    return np.clip((v - low) / (high - low), 0, 1)


def _affine(start, end):
    # Local correspondences measured on the enlarged frames, in game pixels.
    return np.linalg.lstsq(np.c_[start, np.ones(len(start))], end, rcond=None)[0].T


def _luma(bgr):
    return cv.cvtColor(bgr, cv.COLOR_BGR2GRAY).astype(float)


def repair_odin(ref, first, second):
    """Inputs are BGR game crops (3024 × 1701), ordered by PTS 28082, 28112, 28122."""
    h, w = 200, 350
    y, x = np.mgrid[:h, :w]
    # Use 1855 for the tiny region covered by the lettering in both 1856 and 1857.
    p = _affine(
        [(290,595), (308,585), (284,630), (352,615), (322,650)],
        [(237,130), (264,123), (219,166), (307,161), (246,188)],
    )
    q = _affine(
        [(103,165), (153,194), (185,264), (72,312), (247,132), (266,122), (310,165), (390,251), (336,298)],
        [(119,71), (173,106), (206,184), (86,234), (278,42), (298,37), (338,79), (421,181), (370,233)],
    )
    # Discard the title over open sky. Sample the two clean strips beside it.
    left = np.tile(ref[:h, :16].mean(1, keepdims=True), (1, w, 1))
    right = np.tile(ref[:h, 346:362].mean(1, keepdims=True), (1, w, 1))
    sky = _mix(left, right, x / w)
    title = ((_luma(ref[:h, :w]) >= 248) & (x < 325) & (y < 170)).astype('float32')

    def feather(size, kernel, sigma):
        return cv.GaussianBlur(cv.dilate(title, np.ones((size, size), 'uint8')), (kernel, kernel), sigma)

    # The previous exposure has stronger reflections. Keep enclosed highlights
    # in the foreground while estimating open sky from the top of each column.
    prev = cv.warpAffine(ref, p, (w, h))
    light = _ramp(_luma(prev), 170, 228)
    light = np.minimum(light, np.minimum.accumulate((light * 2).clip(0, 1), axis=0))
    patch = _mix((prev * .59).clip(0, 76).astype('uint8'), sky, light)
    # Transfer the visible tip back from 1857, then propagate the clean edge forward.
    flags = cv.INTER_LINEAR | cv.WARP_INVERSE_MAP
    nx, ny = (m[0] * x + m[1] * y + m[2] for m in q)
    exposed = cv.warpAffine(1 - feather(7, 7, 1.2), q, (w, h), flags=flags)
    later = cv.warpAffine(second, q, (w, h), flags=flags)
    patch = _mix(patch, _mix(later, sky, _ramp(_luma(later), 110, 180)),
                 exposed * _ramp(nx, 240, 265) * _ramp(ny, 8, 20))
    a = first.copy()
    a[:h, :w] = _mix(a[:h, :w], _mix(sky, patch, _ramp(x, 185, 222)), feather(15, 13, 3))
    warped = cv.warpAffine(a, q, (w, h))
    b = second.copy()
    b[:h, :w] = _mix(b[:h, :w], _mix(warped * .83, sky, _ramp(_luma(warped), 130, 224)),
                      feather(23, 21, 5))
    return a, b


if __name__ == '__main__':
    import sys
    import av

    outputs = Path(sys.argv[2])
    outputs.mkdir(parents=True, exist_ok=True)
    source = []
    with av.open(sys.argv[1]) as movie:
        stream = movie.streams.video[0]
        assert stream.time_base * 600 == 1
        movie.seek(28082, stream=stream)
        for frame in movie.decode(stream):
            if frame.pts in (28082, 28112, 28122):
                source.append(frame.to_ndarray(format='bgr24', src_colorspace='ITU709')[164:1865])
            if frame.pts >= 28122:
                break
    for index, patch in enumerate(repair_odin(*source), 1856):
        assert cv.imwrite(str(outputs / f'{index}.png'), patch)
