"""Matte the locked camera in 原皮演示视频.mov. All coordinates are game pixels."""
import cv2 as cv
import numpy as np
from highlights import recover_odin
from sheriff_highlights import recover_sheriff

W, H = 3024, 1701
cv.setNumThreads(1)


def remove_caption(i, image, plate):
    # Player captions start below the active picture. Only the top of the
    # semi-transparent black box enters the last 27 rows of the game.
    if 1455 <= i < 1580:
        if 1511 <= i <= 1565:
            # Invert the darkening on overlapping material, avoiding chroma
            # bleed at the two vertical edges of this 4:2:0 recording.
            roi = image[1674:, 641:761]
            roi[:] = np.clip((roi.astype(np.float32) - 5.3) * 4.35, 0, 255)
            roi[:, :2] = roi[:, 2:3]
            roi[:, -2:] = roi[:, -3:-2]
            roi[0] = roi[1]
        else:
            image[1666:, 630:772] = plate[1666:, 630:772]
    if 2250 <= i < 2350 or 3832 <= i < 3960:
        image[1662:, 602:960] = plate[1662:, 602:960]


def key(i, image, plate, patched=False):
    if patched:
        # The empty plate also contains a white title. Reconstruct only
        # its unobstructed sky from the clean columns either side.
        plate = plate.copy()
        x = np.linspace(0, 1, 650)[None, :, None]
        plate[:210, :650] = (plate[:210, :16].mean(1, keepdims=True) * (1-x)
                              + plate[:210, 650:670].mean(1, keepdims=True) * x)
    remove_caption(i, image, plate)
    b, g, r = cv.split(cv.absdiff(image, plate))
    delta = cv.max(b, cv.max(g, r))
    # The distant islands move a few pixels. Filter blue-on-blue
    # differences without removing dark metal, reflections or skin.
    sky = cv.subtract(cv.extractChannel(image, 0), cv.extractChannel(image, 2))
    mask = cv.bitwise_and(cv.compare(delta, 38, cv.CMP_GT),
                          cv.bitwise_or(cv.compare(sky, 42, cv.CMP_LT), cv.compare(delta, 83, cv.CMP_GT)))
    if not patched:
        mask[:222, :700] = 0
    mask = cv.morphologyEx(mask, cv.MORPH_CLOSE, None, iterations=2)
    recover_odin(i, image, plate, mask)
    recover_sheriff(i, image, plate, mask)
    # White highlights on the polished surfaces share the cloud luminance.
    # Recover neutral, non-sky detail between edges of the same silhouette.
    if 1968 <= i <= 2338 or 1513 <= i <= 1564:
        area = np.s_[290:1465, 1330:3024] if i >= 1968 else np.s_[450:1580, :2200]
        window = mask[area]
        sample = image[area]
        white = (sample[:, :, 2] >= 249) & (delta[area] > 9)
        if 1513 <= i <= 1517:
            white[:, :1320] = False
        span = cv.morphologyEx(window, cv.MORPH_CLOSE, np.ones((1, 155), np.uint8))
        window[white & (span > 0)] = 255
        window[:] = cv.morphologyEx(window, cv.MORPH_CLOSE, None, iterations=3)
    # Reject small, disconnected compression blocks and stray particles.
    contours, _ = cv.findContours(mask, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE)
    for c in contours:
        x, y, w, h = cv.boundingRect(c)
        area = cv.contourArea(c)
        if (area < 220 or (area < 1800 and y + h < H and x + w < W) or
                (i >= 2200 and area < 10500 and y + h < H and x + w < W)):
            cv.drawContours(mask, [c], 0, 0, cv.FILLED)
    x, y, w, h = cv.boundingRect(mask)
    if not w:
        raise ValueError(f'no foreground at {i}')
    l, top, right, bottom = max(x - 8, 0), max(y - 8, 0), min(W, x+w+8), min(H, y+h+8)
    roi = np.s_[top:bottom, l:right]
    mask = mask[roi].copy()
    src = image[roi].copy()
    # Recover specular detail surrounded by solid foreground. Genuine
    # background openings still match the plate in all three channels.
    gaps, _ = cv.findContours(255 - mask, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE)
    for c in gaps:
        x, y, w, h = cv.boundingRect(c)
        if x*y == 0 or x+w == mask.shape[1] or y+h == mask.shape[0]:
            continue
        # Evaluate only the interior of each connected opening. The
        # surrounding bounding box can also include unrelated sky pixels.
        box = np.s_[y:y+h, x:x+w]
        pixels = cv.erode(255 - mask[box], None, iterations=4, borderType=cv.BORDER_CONSTANT, borderValue=0)
        diffs = delta[roi][box][pixels > 0]
        # Limit this override to the reflective areas, away from the
        # silhouetted fingers that also enclose small gaps of sky.
        px, py = l + x + w/2, top + y + h/2
        # During this turn a small opening above the fingers is the same
        # size as the highlights. Its interior still matches the sky plate.
        classic_glint = (2255 <= i <= 2315 and px > 1720 and py < 1100 and
                         (2380 < px < 2550 or not diffs.size or np.median(diffs) > 8))
        on_glint = (classic_glint or
                    (1513 <= i <= 1517 and 1320 < px < 2000 and 630 < py < 1220) or
                    (1520 <= i <= 1560 and px < 980 and py > 910) or
                    (894 <= i < 1008 and px > 2180 and py < 1230))
        if (cv.contourArea(c) < 100 or delta[roi][box].min() > 15 or
                (on_glint and cv.contourArea(c) < 4400) or
                (diffs.size and np.median(diffs) > 11 and np.mean(diffs < 8) < .24)):
            cv.drawContours(mask, [c], 0, 255, cv.FILLED)
    # Estimate local foreground a few pixels inside the contour and solve
    # C = alpha F + (1-alpha) B only in the trimap's unknown band.
    band = cv.morphologyEx(mask, cv.MORPH_GRADIENT, None, iterations=5)
    ys, xs = cv.findNonZero(band).reshape(-1, 2).T[::-1]
    blurred = cv.GaussianBlur(mask, (13, 13), 2.6)
    offsets = []
    for axis in (0, 1):
        slope = cv.Sobel(blurred, cv.CV_16S, axis, 1-axis)
        offsets.append(slope[ys, xs].astype(np.float32))
    dy, dx = offsets
    step = 6.0 / np.maximum(8, np.hypot(dx, dy))
    fy = np.clip(np.rint(ys + dy * step).astype(int), 0, mask.shape[0]-1)
    fx = np.clip(np.rint(xs + dx * step).astype(int), 0, mask.shape[1]-1)
    f = src[fy, fx].astype(np.float32)
    b = plate[roi][ys, xs].astype(np.float32)
    c = src[ys, xs].astype(np.float32)
    v = f - b
    dot = lambda x, y: np.einsum('ij,ij->i', x, y)
    alpha = dot(c-b, v) / np.maximum(dot(v, v), 1)
    # A contrasting edge inside the object is not a transparency edge.
    alpha = np.where((mask[ys, xs] > 0) & ((dot(v, v) < 1000) |
                     (np.max(np.abs(c-b-alpha[:, None]*v), axis=1) > 29)), 1, alpha)
    alpha = np.where(mask[fy, fx] == 0, mask[ys, xs]/255., alpha)
    alpha = np.clip((alpha - .085) / .84, 0, 1)
    alpha = np.where((mask[ys, xs] == 0) & (delta[roi][ys, xs] < 17), 0, alpha)
    mask[ys, xs] = np.rint(alpha*255).astype(np.uint8)
    a = alpha[:, None]
    clean = (c - (1-a)*b) / np.maximum(a, .01)
    clean = clean * a + f * (1-a)
    src[ys, xs] = np.clip(np.rint(clean), 0, 255).astype(np.uint8)
    rgba = cv.cvtColor(src, cv.COLOR_BGR2BGRA)
    rgba[:, :, 3] = mask
    return [l, top, right-l, bottom-top], rgba
