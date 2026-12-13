import * as T from 'three'
import { limits, second, formatTime, goals } from './training.js'

export function createPanels(scene, y, z) {
  function display(x, y, z, w, h, pitch, width, height) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 8
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, toneMapped: false }))
    mesh.position.set(x, y, z)
    mesh.rotation.x = pitch
    scene.add(mesh)
    return { map, mesh, g: canvas.getContext('2d'), width, height }
  }
  const board = display(0, y, z, 5.06, 1.28, 0, 1280, 324)
  const desk = display(0.046, 0.588, 8.028, 1.88, 0.736, -0.218, 1024, 400)
  const cyan = '#b2fffa',
    light = '#deffff'
  function base({ g, width: w, height: h }, border) {
    const gradient = g.createLinearGradient(0, 0, 0, h)
    gradient.addColorStop(0, '#404f65')
    gradient.addColorStop(0.48, '#66718b')
    gradient.addColorStop(1, '#3a5266')
    g.fillStyle = gradient
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#132b414f'
    for (let i = 0; i < h; i += 6) g.fillRect(0, i, w, 2)
    g.strokeStyle = border ? '#80fff3' : '#9edcea8c'
    g.lineWidth = border ? 8 : 3
    g.strokeRect(4, 4, w - 8, h - 8)
    g.textBaseline = 'middle'
    g.textAlign = 'center'
  }
  function label(g, s, x, y, size, color = light, face = 'Rajdhani') {
    g.fillStyle = color
    g.shadowBlur = 9
    g.shadowColor = '#9af8ff60'
    g.font =
      (size > 75 ? '400 ' : '500 ') +
      size +
      'px "' +
      (size > 75 || size <= 45 ? 'Rajdhani Light' : face) +
      '","PingFang SC","Microsoft Yahei", sans-serif'
    g.fillText(s, x, y)
    g.shadowBlur = 0
  }
  let lastBoard = '',
    lastDesk = ''
  function refresh(s, settings, phase, hover) {
    const timer = limits[s.mode],
      remaining = s.mode === 'reflex' ? 30 - s.round + Number(!s.delay) : 0
    const right = timer
      ? formatTime(second(s))
      : String(goals[s.mode] && phase !== 'lobby' ? goals[s.mode] - s.kills : remaining).padStart(2, '0')
    const key = [s.kills, right, s.mode].join()
    if (key !== lastBoard) {
      lastBoard = key
      const g = board.g
      base(board, false)
      label(g, 'SCORE', 240, 77, 45)
      label(g, timer ? 'TIME' : 'REMAINING', 1034, 77, 45)
      label(g, String(s.kills).padStart(2, '0'), 240, 212, 209, cyan)
      label(g, right, 1034, 212, timer ? 155 : 209, cyan)
      board.map.needsUpdate = true
    }
    const active = phase === 'playing'
    const key2 = [active, hover, settings.sensitivity, s.mode].join()
    if (key2 !== lastDesk) {
      lastDesk = key2
      const g = desk.g
      base(desk, true)
      g.fillStyle = '#bfdfe999'
      g.fillRect(60, 82, 904, 2)
      g.fillRect(60, 305, 904, 2)
      label(g, 'S K I L L S    T E S T', 512, 49, 40, cyan)
      for (let i = 0; i < 2; i++) {
        const a = i ? 'mode' : 'start'
        if (hover === a) {
          g.fillStyle = '#a6fafa4d'
          g.fillRect(34, 89 + i * 106, 956, 103)
        }
        const x = 382,
          y = 143 + i * 104
        g.strokeStyle = light
        g.lineWidth = 4
        g.strokeRect(x - 24, y - 24, 48, 48)
        if (i === 0) {
          g.fillStyle = cyan
          g.fillRect(x - 13, y - 13, 26, 26)
        }
        label(g, i ? '切换模式   MODE' : active ? '重新开始   RESET' : '开始训练   START', 682, y, 55)
      }
      g.fillStyle = '#123e558a'
      g.fillRect(20, 317, 984, 65)
      label(g, '−', 502, 355, 64)
      label(g, '灵敏度   ' + settings.sensitivity.toFixed(2), 690, 354, 43, cyan)
      label(g, '+', 939, 355, 64)
      desk.map.needsUpdate = true
    }
  }
  const ray = new T.Raycaster()
  function interact(camera, point) {
    camera.updateMatrixWorld()
    desk.mesh.updateMatrixWorld()
    ray.setFromCamera(point, camera)
    const uv = ray.intersectObject(desk.mesh)[0]?.uv
    if (!uv || uv.y > 0.81) return ''
    if (uv.y < 0.24) return uv.x < 0.56 ? 'slower' : uv.x > 0.836 ? 'faster' : 'settings'
    return uv.y > 0.5 ? 'start' : 'mode'
  }
  return { refresh, interact }
}
