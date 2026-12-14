import * as T from 'three'

// Eight rectified surface patches from the supplied footage. The four-pixel
// gutter keeps the neighbouring patch out of the first few mip levels.
export function jettyPatch(material, tile, geometry = new T.PlaneGeometry()) {
  const uv = geometry.attributes.uv
  for (let j = 0; j < uv.count; j++) {
    uv.setXY(
      j,
      ((tile % 4) + 0.008 + 0.984 * uv.getX(j)) / 4,
      (1 - Math.floor(tile / 4) + 0.008 + 0.984 * uv.getY(j)) / 2,
    )
  }
  return new T.Mesh(geometry, material)
}
