import { DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshPhongMaterial, RepeatWrapping, TextureLoader, MirroredRepeatWrapping } from 'three'

// One tile for the whole set. Long, faint streaks stay in the object's frame
// while a broad, low-contrast sky band moves with the eye during inspection.
function brushedCoating() {
  const n = 256, pixels = new Uint8Array(n * n * 4)
  let seed = 1491
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  for (let y = 0; y < n; y++) {
    const line = random() * 8 - 4
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4
      const a = 2 * Math.PI * x / n, b = 2 * Math.PI * y / n
      const mottling = 3 * Math.sin(4 * a + Math.sin(5 * b)) + 4 * Math.sin(2 * b - a) + 2 * Math.cos(5 * a + 27 * b)
      const v = 214 + line + mottling + 37 * (random() - 0.5)
      pixels.fill(v, i, i + 3)
      pixels[i + 3] = 255
    }
  }
  for (let k = 0; k < 115; k++) {
    const x = Math.floor(n * random()), y = Math.floor(n * random())
    const length = 3 + Math.floor(random() ** 3 * 48)
    const d = (random() - 0.5) * 0.44
    const value = random() > 0.6 ? 248 : 181
    for (let j = 0; j < length; j++) {
      const i = (((y + Math.round(j * d) + n) % n) * n + (x + j) % n) * 4
      pixels.fill(value, i, i + 3)
    }
  }
  const map = new DataTexture(pixels, n, n)
  map.name = 'Graphite / satin'
  map.wrapS = map.wrapT = RepeatWrapping
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  map.anisotropy = 4
  map.generateMipmaps = map.needsUpdate = true
  return map
}

// Keep the high-resolution painted grain in local coordinates. This is a
// single neutral material tile, not a view-dependent picture of the prop.
function satin(manager) {
  const url = new URL('../art/finish/slate.webp', import.meta.url)
  const map = new TextureLoader(manager).load(url.href)
  map.name = 'Graphite / brushed slate'
  map.wrapS = map.wrapT = MirroredRepeatWrapping
  map.anisotropy = 4
  return map
}

export function graphiteFinish(manager) {
  const painted = typeof Image !== 'undefined' && typeof document !== 'undefined' && typeof document.createElementNS === 'function'

  const mat = new MeshPhongMaterial({
    vertexColors: true, map: painted ? satin(manager) : brushedCoating(), specular: 0x403f45, shininess: 43,
  })
  mat.name = 'Graphite / graphite and nickel'
  mat.userData.graphite = true
  // A soft reflection lobe on the upper planes and a thinner bright line on
  // grazing bevels. One opaque pass for the whole model, including its glass.
  mat.onBeforeCompile = shader => {
    if (painted) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        // Re-centre the neutral tile and preserve the authored albedo.
        float grain = texture2D(map, vMapUv).g - 0.72565;
        diffuseColor.rgb *= clamp(0.856 + 3.4 * grain, 0.66, 1.12);
      `)
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <envmap_fragment>', `
      #include <envmap_fragment>
      vec3 eyeDir = normalize(vViewPosition);
      vec3 reflected = reflect(-eyeDir, normal);
      float grazing = 1.0 - clamp(dot(eyeDir, normal), 0.0, 1.0);
      float skylight = smoothstep(0.07, 0.78, reflected.y - 0.22 * reflected.x);
      float stripe = 1.0 - smoothstep(0.0, 0.18, abs(reflected.y + reflected.x * 0.37 - 0.61));
      float finish = smoothstep(0.004, 0.067, diffuseColor.g);
      float intensity = (0.009 + 0.074 * grazing * grazing) * (0.17 + 0.83 * finish);
      float plane = smoothstep(-0.25, 0.97, normal.y);
      float window = 1.0 - smoothstep(0.0, 0.55, abs(reflected.x + 0.32 * reflected.z + 0.5));
      outgoingLight += vec3(1.0, 0.91, 0.85) * finish * (0.018 + plane * (0.028 + 0.121 * window));
      float roof = 1.0 - smoothstep(.0, .39, abs(reflected.x + reflected.z * .56 + .39));
      float satinBand = 1.0 - smoothstep(.0, .084, abs(reflected.y - .38 * reflected.z + .045));
      outgoingLight += vec3(.70, .81, 1.) * intensity * (skylight + stripe * .75 + roof * 1.05);
      outgoingLight += vec3(.86, .92, 1.) * finish * satinBand * .022;
      outgoingLight *= mix(vec3(1.025, .976, .945), vec3(.93, .965, 1.065), skylight);
    `)
  }
  return mat
}
