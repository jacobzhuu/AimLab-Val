import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { loadLocalModel, cloneLocalModel, disposeLocalModel } from '../src/imports.js'

// Author a triangle with a translated origin to catch normalization errors.
function triangle(changes = {}) {
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 8])
  const json = JSON.stringify({
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, translation: [2, 3, 4] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    buffers: [{ byteLength: 36 }],
    bufferViews: [{ buffer: 0, byteLength: 36 }],
    accessors: [
      { bufferView: 0, componentType: 5126, type: 'VEC3', count: 3, min: [0, 0, 0], max: [1, 1, 8] },
    ],
    ...changes,
  })
  const text = json.padEnd(Math.ceil(json.length / 4) * 4)
  const header = new Uint32Array([
    0x46546c67,
    2,
    28 + text.length + positions.byteLength,
    text.length,
    0x4e4f534a,
  ])
  return new File([header, text, new Uint32Array([36, 0x004e4942]), positions], 'tri.glb')
}

test('GLB map preserves coordinates; bot stands centered on floor; prop fits the view space', async () => {
  for (const [role, bottom, height] of [
    ['map', 3, 1],
    ['bot', 0, 2.35],
    ['prop', -88.75, 177.5],
    ['side', -33.125, 66.25],
    ['melee', -41.25, 82.5],
  ]) {
    const model = await loadLocalModel(triangle(), role)
    const box = new Box3().setFromObject(model, true)
    assert.ok(Math.abs(box.min.y - bottom) < 1e-5)
    assert.ok(Math.abs(box.max.y - bottom - height) < 1e-5)
    assert.ok(Math.abs(box.getCenter(new Vector3()).x - (role === 'map' ? 2.5 : 0)) < 1e-5)
    if (role === 'prop') assert.deepEqual([box.min.z, box.max.z], [-960, 460])
    disposeLocalModel(model)
  }
})

test('instances keep their shared geometry alive until the last one is removed', async () => {
  const bot = await loadLocalModel(triangle(), 'bot')
  const copy = cloneLocalModel(bot)
  let disposed = 0
  bot.traverse((node) => node.geometry?.addEventListener('dispose', () => disposed++))
  disposeLocalModel(bot)
  assert.equal(disposed, 0)
  disposeLocalModel(copy)
  disposeLocalModel(copy)
  assert.equal(disposed, 1)
})

test('rejects external references, compressed assets and malformed containers before parsing', async () => {
  for (const uri of [
    'https://example.invalid/a.jpg',
    '//example.invalid/x.bin',
    '../texture.jpg',
    'blob:other',
  ]) {
    await assert.rejects(loadLocalModel(triangle({ images: [{ uri }] }), 'map'), /外部链接/)
    await assert.rejects(loadLocalModel(triangle({ buffers: [{ uri, byteLength: 36 }] }), 'map'), /外部链接/)
  }
  await assert.rejects(
    loadLocalModel(triangle({ extensionsUsed: ['KHR_draco_mesh_compression'] }), 'map'),
    /压缩/,
  )
  await assert.rejects(loadLocalModel(new File(['bad'], 'invalid.glb'), 'map'), /GLB 2.0/)
})
