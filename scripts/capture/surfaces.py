"""Separate original resting shells from the captured player's hands.

Run from the project checkout with numpy and opencv-python. Coordinates refer
to the complete unscaled transparent reference PNGs. Contours follow contact
with the old glove, including exposed fingers in openings.
"""
import json
from pathlib import Path

import cv2 as cv
import numpy as np

APP = Path(__file__).resolve().parents[2]
PNG = APP.parent / 'media/原皮手持'
OUT = APP / 'src/assets/held'
W, H = 3024, 1701

# Screen-space effect origins, then the contact silhouette from left to right
# or top to bottom. Additional polygons remove isolated areas of the old hand.
CUTS = {
    'classic': ((1916,1095),(2116,1144),[(1940,1280),(2006,1307),(2031,1317),(2053,1325),(2082,1342),(2100,1354),(2129,1392),(2150,1387),(2209,1403),(2235,1409),(2245,1373),(2278,1338),(2380,1338)]),
    'shorty': ((1776,1086),None,[(1750,1180),(1842,1180),(1875,1216),(1893,1238),(1909,1284),(1964,1340),(1994,1460),(2134,1640),(2188,1701)]),
    'frenzy': ((1911,1050),(2100,1083),[(1950,1335),(2030,1345),(2056,1365),(2076,1390),(2090,1440),(2148,1460),(2163,1451),(2175,1435),(2212,1414),(2236,1410),(2308,1440),(2360,1447),(2375,1447),(2395,1370),(2420,1351),(2500,1351)],[(2110,1346),(2169,1325),(2171,1408),(2110,1390)]),
    'ghost': ((1826,1013),(2150,1144),[(1990,1270),(2045,1318),(2066,1312),(2083,1314),(2128,1333),(2155,1342),(2177,1363),(2210,1389),(2238,1390),(2295,1409),(2352,1395),(2376,1360),(2470,1350)]),
    'sheriff': ((1862,1009),None,[(1980,1360),(2068,1395),(2120,1378),(2142,1390),(2167,1386),(2186,1394),(2250,1441),(2297,1465),(2320,1454),(2347,1462),(2348,1355),(2420,1344)]),
    'stinger': ((1811,1024),(2142,1131),[(1750,1090),(1795,1101),(1817,1112),(1845,1141),(1843,1195),(1890,1274),(1907,1342),(1925,1470),(1926,1535),(1950,1640),(1951,1710)],[(2017,1642),(2040,1635),(2067,1667),(2100,1675),(2120,1710),(2010,1710)]),
    'spectre': ((1742,994),(2070,1117),[(1695,1060),(1831,1080),(1871,1110),(1870,1170),(1946,1263),(1955,1574),(1990,1710)],[(2000,1701),(2010,1670),(2101,1666),(2119,1701)]),
    'bucky': ((1685,974),(2166,1108),[(1660,1052),(1711,1064),(1750,1079),(1803,1151),(1828,1288),(1841,1315),(1956,1422),(1921,1600),(1880,1701)],[(2108,1701),(2142,1640),(2189,1701)]),
    'judge': ((1795,1048),(2179,1095),[(1725,1060),(1819,1081),(1857,1110),(1852,1153),(1916,1262),(1944,1364),(1885,1400),(1928,1461),(1858,1525),(1791,1647),(1781,1701)],[(1839,1701),(1846,1670),(1894,1642),(1931,1647),(1904,1575),(1912,1538),(1940,1509),(1990,1510),(2037,1563),(1972,1620),(1915,1701)]),
    'bulldog': ((1814,1070),(2181,1136),[(1700,1205),(1835,1205),(1828,1263),(1842,1301),(1895,1433),(1977,1541),(1984,1701)]),
    'guardian': ((1745,966),(2091,1103),[(1674,1024),(1784,1037),(1804,1083),(1855,1141),(1880,1321),(1922,1430),(1920,1513),(1958,1643),(1952,1701)]),
    'phantom': ((1768,1058),(2128,1122),[(1700,1069),(1849,1077),(1900,1112),(1894,1176),(1923,1258),(1977,1356),(1990,1616),(2012,1701)]),
    'vandal': ((1794,1056),(2150,1161),[(1720,1098),(1842,1111),(1875,1119),(1877,1165),(1898,1224),(1955,1309),(1989,1440),(2039,1557),(2036,1701)]),
    'marshal': ((1764,989),(2220,1200),[(1799,1118),(1864,1129),(1920,1170),(1930,1240),(2095,1422),(2172,1608),(2211,1701)]),
    'operator': ((1686,942),(2196,1146),[(1718,1072),(1791,1086),(1846,1104),(1848,1168),(1894,1215),(1925,1363),(1965,1452),(1969,1555),(2009,1701)]),
    'ares': ((1631,976),(2116,1123),[(1450,1250),(1722,1270),(1780,1324),(1766,1365),(1792,1427),(1668,1424),(1584,1455),(1486,1494),(1424,1564),(1395,1615),(1364,1701)]),
    'odin': ((1660,1057),(2122,1188),[(1120,1106),(1490,1115),(1515,1228),(1443,1325),(1499,1318),(1589,1294),(1625,1340),(1626,1442),(1565,1488),(1510,1513),(1460,1563),(1413,1591),(1372,1566),(1292,1598),(1285,1701)]),
}


def surface(name, contour, *holes):
    frame = cv.imread(str(PNG / f'{name}.png'), cv.IMREAD_UNCHANGED)
    assert frame.shape == (H, W, 4)
    x0, y0 = contour[0]
    x1, y1 = contour[-1]
    remove = [(0, y0), *contour, (W, y1), (W, H), (0, H)] if y1 < 1700 else [
        (0, y0), *contour, (x1, H), (0, H)]
    mask = np.full((H, W), 255, np.uint8)
    for polygon in [remove, *holes]:
        cv.fillPoly(mask, [np.int32(polygon)], 0, lineType=cv.LINE_AA)
    frame[:, :, 3] = cv.min(frame[:, :, 3], cv.GaussianBlur(mask, (9, 9), 1.4))
    if name == 'odin':
        # Remove tiny, disconnected fragments of the old cuff. The lower
        # handle is a separate component and must remain behind the palm.
        _, labels, stats, _ = cv.connectedComponentsWithStats((frame[:, :, 3] > 0).astype('uint8'))
        frame[stats[labels, cv.CC_STAT_AREA] < 1400, 3] = 0
    x, y, w, h = cv.boundingRect(frame[:, :, 3])
    cropped = frame[y:y+h, x:x+w].copy()
    # Recover medium-frequency detail in the upscaled footage. Normalize each
    # blur by the silhouette so transparent pixels cannot create a white rim.
    rgb = cropped[:, :, :3].astype(np.float32)
    luma = cv.cvtColor(rgb, cv.COLOR_BGR2GRAY)
    alpha = cropped[:, :, 3].astype(np.float32) / 255

    def detail(sigma):
        blur = lambda a: cv.GaussianBlur(a, (0, 0), sigma)
        return luma - blur(luma * alpha) / np.maximum(blur(alpha), 1.e-5)

    boost = detail(1.8) * 1.5 + detail(4.9) * .5
    rgb += (22 * np.tanh(boost / 22) * alpha)[:, :, None]
    cropped[:, :, :3] = np.rint(np.clip(rgb, 0, 255)).astype(np.uint8)
    assert cv.imwrite(str(OUT / f'{name}.webp'), cropped, [cv.IMWRITE_WEBP_QUALITY, 98])
    return [x, y, w, h]


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    poses = {name: dict(rect=surface(name, *contours), flash=flash, spark=spark)
             for name, (flash, spark, *contours) in CUTS.items()}
    (OUT / 'poses.json').write_text(json.dumps(poses, indent=2) + '\n')
