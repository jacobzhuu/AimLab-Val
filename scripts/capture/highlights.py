import cv2 as cv
import numpy as np


def recover_odin(i, image, plate, mask):
    """Preserve clipped white reflections between the two opaque borders."""
    if not (1797 <= i <= 1805 or 1849 <= i <= 1855):
        return
    # Exclude the changing gap between the moving hand and the lower edge.
    left = {1853: 203, 1854: 105, 1855: 78}.get(i, 0)
    roi = np.s_[555:1430, left:1050]
    m = mask[roi]
    b, _, r = cv.split(image[roi])
    bright = (r > 168) & (cv.subtract(b, r) < 17)
    # Require a continuous 3px strip on each side in the original silhouette.
    solid = cv.erode(m, None)
    above = np.maximum.accumulate(solid, axis=0)
    below = np.maximum.accumulate(solid[::-1], axis=0)[::-1]
    if i >= 1853:
        y, x = np.ogrid[555:1430, left:1050]
        bright &= y < {1853: 922, 1854: 873, 1855: 831}[i] + .73 * x
    m[bright & (above > 0) & (below > 0)] = 255
    m[:] = cv.morphologyEx(m, cv.MORPH_CLOSE, cv.getStructuringElement(cv.MORPH_ELLIPSE, (15, 15)))
