import { Vector3, Quaternion, MathUtils } from 'three'

const pose = () => ({ position: new Vector3(), rotation: new Quaternion(), scale: new Vector3(), flex: 0 })

// Keep the elbow direction in camera space. Interpolating the two independent
// local rotations can otherwise send the sleeve across the frame mid-turn.
function elbow(group, sleeve, out) {
  return out.copy(group.quaternion).multiply(sleeve.parent.quaternion)
}

// Blend only an interrupted display or hand-off. Never filter the camera,
// ordinary movement or a full gesture. Resolve joints once, outside render.
export function createPoseReturn(prop) {
  const group = prop.group
  const nodes = [group]
  for (const name of ['lead wrist', 'support wrist']) {
    group.getObjectByName(name).traverse(node => {
      if (node.isGroup || node.morphTargetInfluences) nodes.push(node)
    })
  }
  const tracks = [...nodes, null, null].map(node => ({
    node, last: pose(), from: pose(), sleeve: node?.name === 'sleeve' ? new Quaternion() : null,
  }))
  const cell = tracks.at(-1), trim = tracks.at(-2)
  const inverse = new Quaternion()
  let previous, start = -Infinity, duration = 0
  return function settle(state, time, seek = false) {
    const shell = prop.activeShell()
    const interrupted = previous && (previous.phase === 'inspect' || previous.phase === 'reload') &&
      (state.phase !== previous.phase || state.progress < previous.progress) &&
      previous.progress > .025 && previous.progress < .975
    if (seek || !shell || !state.visible || !previous?.visible || state.id !== previous.id ||
        state.phase === 'other' || state.phase === 'equip' || state.phase === 'unequip' || shell.cell !== cell.node) {
      duration = 0
    } else if (interrupted) {
      for (const track of tracks) {
        const buffer = track.from
        track.from = track.last
        track.last = buffer
      }
      start = time
      duration = state.phase === 'shot' || state.phase === 'ads' ? .085 : .135
    }
    previous = state
    if (!shell) return
    cell.node = shell.cell
    trim.node = shell.sequence?.trim
    if (duration && time - start < duration) {
      const f = 1 - MathUtils.smoothstep(time - start, 0, duration)
      for (const { node, sleeve } of tracks) {
        if (sleeve) elbow(group, node, sleeve).multiply(node.quaternion)
      }
      for (const { node, from, sleeve } of tracks) {
        if (!node) continue
        node.position.lerp(from.position, f)
        node.scale.lerp(from.scale, f)
        if (sleeve) {
          node.quaternion.copy(elbow(group, node, inverse).invert()).multiply(sleeve.slerp(from.rotation, f))
        } else node.quaternion.slerp(from.rotation, f)
        const morph = node.morphTargetInfluences
        if (morph) morph[0] = MathUtils.lerp(morph[0], from.flex, f)
      }
    } else duration = 0
    if (state.phase === 'inspect' || state.phase === 'reload') {
      // At the next interruption, start at what the player actually saw.
      for (const { node, last, sleeve } of tracks) {
        if (!node) continue
        last.position.copy(node.position)
        last.scale.copy(node.scale)
        if (sleeve) elbow(group, node, last.rotation).multiply(node.quaternion)
        else last.rotation.copy(node.quaternion)
        if (node.morphTargetInfluences) last.flex = node.morphTargetInfluences[0]
      }
    }
  }
}
