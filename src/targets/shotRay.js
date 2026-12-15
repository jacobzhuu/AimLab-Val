import { Vector3 } from 'three'
import { splitDistance } from '../gameplay/damage.js'

const splitPoint = new Vector3()

// The alternate scatter starts partway through the scene. Give both ranges
// the same origin so the distance bands also start at the point of separation.
export function setShotRay(ray, ndc, camera, dx, dy, split) {
  if (split) {
    ray.setFromCamera(ndc.set(split.dx, split.dy), camera)
    ray.ray.at(splitDistance, splitPoint)
  }
  ray.setFromCamera(ndc.set(dx, dy), camera)
  if (split) ray.ray.origin.copy(splitPoint)
}
