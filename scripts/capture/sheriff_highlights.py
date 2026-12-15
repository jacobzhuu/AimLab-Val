"""Retain the specular highlights in the supplied Sheriff's reload frames."""
import cv2 as cv
import numpy as np


def recover_sheriff(i, image, plate, mask):
    if not 4355 <= i < 4468:
        return
    roi = np.s_[460:1460, 1490:2500]
    p, b, m = image[roi], plate[roi], mask[roi]
    # Near-white metal in these frames is warmer than the sky and the thin
    # blue highlights retain a higher local contrast than the cloud motion.
    blue, green, red = cv.split(cv.absdiff(p, b))
    delta = cv.max(blue, cv.max(green, red))
    hot = ((p[:, :, 2] >= 249) & (delta >= 11)) | ((delta > 23) & (p[:, :, 0] < 245))
    # Don't grow the outer matte into background clouds, even in bright sky.
    bar = np.ones((1, 185), 'uint8')
    inside = cv.morphologyEx(m, cv.MORPH_CLOSE, bar)
    m[hot & (inside > 0)] = 255
    m[:] = cv.morphologyEx(m, cv.MORPH_CLOSE, None, iterations=3)
    # Only fill enclosed reflections. Leave cut-outs showing the sky clear.
    contours, _ = cv.findContours(255 - m, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE)
    for c in contours:
        x, y, w, h = cv.boundingRect(c)
        if x*y == 0 or x+w == m.shape[1] or y+h == m.shape[0]:
            continue
        values = delta[y:y+h, x:x+w]
        if cv.contourArea(c) < 800 or np.median(values[m[y:y+h, x:x+w] == 0]) > 10:
            cv.drawContours(m, [c], 0, 255, cv.FILLED)
