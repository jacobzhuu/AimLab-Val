import * as T from 'three'
import grove from './art/grove-view.webp?inline'
import prism from './art/prism-view.webp?inline'

// Contours in the supplied neutral views, leaving out the environment, hands,
// accessories and openings. Only these surface samples reach the GPU.
const views = [
  {
    url: grove,
    box: [700, 350, 500, 325],
    path: `M715 419 L719 410 726 407 731 413 731 385 734 381 735 365 741 379 744 381 748 366 755 382
    Q764 380 782 391 L795 397 809 390 815 390 827 401 Q857 384 891 409 L903 432
    Q930 439 953 454 Q1018 461 1057 512 L1069 541 1093 560 1127 576 1200 618 1200 675
    1068 675 Q1002 620 908 645 L866 675 829 675 843 604 Q797 563 784 512 L762 480 750 454 751 445 736 430 Z`,
  },
  {
    url: prism,
    box: [1196, 626, 270, 288],
    path: `M1218 648 L1253 639 1254 635 1260 634 1263 646 1329 680 1348 688 1368 686
      1374 693 1391 693 1397 686 1420 699 1427 739 1456 814 1438 851 1421 856 1423 901
      1388 887 1355 868 1320 844 1293 828 1271 822 1256 807 1214 749 1216 740 1205 725
      1206 705 1217 699 1220 690 1216 674 1221 654 Z`,
  },
]

async function loadPaint({ url, box: [x, y, w, h], path }, texture) {
  const image = new Image()
  image.src = url
  // First render can precede decoding. WebGL allocates immutable storage at the first upload.
  const canvas = texture.image
  canvas.width = w
  canvas.height = h
  await image.decode()
  const ctx = canvas.getContext('2d')
  ctx.translate(-x, -y)
  ctx.clip(new Path2D(path))
  ctx.drawImage(image, 0, 0)
  texture.needsUpdate = true
  return new T.Vector4(
    x / image.naturalWidth,
    y / image.naturalHeight,
    w / image.naturalWidth,
    h / image.naturalHeight,
  )
}

function bindPaint(material, uniforms, slot) {
  material.customProgramCacheKey = () => 'surface-print-' + slot
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader =
      'uniform mat4 printMatrix; varying vec4 vArtwork;\n' +
      shader.vertexShader.replace(
        /void\s+main\s*\(\s*\)\s*\{/,
        (line) => line + '\n vArtwork=printMatrix*vec4(position,1.0);\n',
      )
    // The samples are already in display space. Retain some live highlights
    // and fade into the underlying materials before reaching the frame edge.
    shader.fragmentShader =
      `uniform sampler2D printMap;
    uniform float printMix;
    uniform vec4 printBox;
    varying vec4 vArtwork;
    ` +
      shader.fragmentShader.replace(
        '#include <colorspace_fragment>',
        `
      #include <colorspace_fragment>
      if(printMix>0.001 && vArtwork.w>0.0){
        vec2 p=vec2(0.5)+vec2(0.5,-0.5)*vArtwork.xy/vArtwork.w;
        vec2 coord=(p-printBox.xy)/printBox.zw;
        if(all(greaterThan(coord,vec2(0.0))) && all(lessThan(coord,vec2(1.0)))){
          vec4 ink=texture2D(printMap,coord);
          float border=1.0-smoothstep(0.927,1.0,max(coord.x,coord.y));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,ink.rgb,printMix*border*ink.a);
        }
      }`,
      )
  }
}

// Bind once in object coordinates. The UVs stay attached as the prop tilts,
// moves or mirrors. Moving inserts, hands and imported assets are independent.
export function createSurfacePrint(prop) {
  const lens = new T.PerspectiveCamera(60, 16 / 9, 0.005, 10)
  const parts = views.map((view, i) => {
    const slot = i + 1
    prop.update(0, 1.25, { slot })
    prop.group.updateMatrixWorld(true)
    const root = prop.equipped()[i]
    const neutral = prop.group.quaternion.clone()
    const map = new T.CanvasTexture(document.createElement('canvas'))
    map.flipY = false
    const uniforms = {
      printMap: { value: map },
      printMatrix: { value: lens.projectionMatrix.clone().multiply(root.matrixWorld) },
      printMix: { value: 0 },
      printBox: { value: new T.Vector4() },
    }
    const painted = new Map()
    for (const mesh of root.children) {
      if (!mesh.isMesh) continue
      const source = mesh.material
      if (!painted.has(source)) {
        // Keep the animated crystal's live shader uniforms.
        const mat = source.isShaderMaterial ? source : source.clone()
        bindPaint(mat, uniforms, slot)
        painted.set(source, mat)
      }
      mesh.material = painted.get(source)
    }
    let strength = 0
    const ready = loadPaint(view, map)
      .then((box) => {
        uniforms.printBox.value = box
        strength = 0.95
      })
      .catch(() => {
        /* Keep the procedural finish when WebP is unavailable. */
      })
    return {
      ready,
      update(m) {
        const rotation = prop.group.quaternion.angleTo(neutral)
        const blend = 1 - T.MathUtils.smoothstep(rotation, 0.035, 0.235)
        uniforms.printMix.value =
          (m.slot ?? 1) === slot && root.visible ? strength * blend * (1 - (m.ads || 0)) : 0
      },
    }
  })
  prop.update(0, 0, { slot: 1 })
  return {
    ready: Promise.all(parts.map((p) => p.ready)),
    update(m) {
      for (const p of parts) p.update(m)
    },
  }
}
