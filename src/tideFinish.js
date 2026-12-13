// A cool, narrow window reflection and a dark floor. The ice, bindings and
// linked ornaments all reflect this same view-space light as they rotate.
import * as T from 'three'

const room = `
  vec3 reflection(vec3 ray){
    float pane=dot(ray,vec3(-.31,.9,.307));
    float sky=smoothstep(.04,.45,pane);
    float key=smoothstep(.71,.77,pane)*(1.-smoothstep(.9,.94,pane));
    float trim=1.-smoothstep(.012,.04,abs(.9*ray.x-.4*ray.y+.29));
    return mix(vec3(.062,.072,.123),vec3(.52,.61,.72),sky)
      + vec3(.93,.96,1.)*key + vec3(.39,.52,.65)*trim;
  }`

export const iceFragment = `
  varying vec3 n,v,c;
  varying vec2 st;
  uniform float clock,pulse,study;
  ${room}
  void main(){
    vec3 N=normalize(n), V=normalize(v), R=reflect(-V,N);
    float edge=pow(1.-clamp(dot(V,N),0.,1.),3.);
    float u=st.x, h=st.y;
    vec3 reflectance=reflection(R);
    float shine=.12+.85*sqrt(c.g);
    vec3 shade=c*(.54+.37*N.y+.36*u)+reflectance*shine*(.27+.52*edge);

    // The translucent plane broadens toward the end. A long rolling
    // caustic sits below the surface. Keep the top ridge in shadow.
    float phase=1.9*clock;
    float advance=smoothstep(.29,.96,u);
    float wave=sin(19.*u-phase)*.038+sin(31.*u-.43*phase)*.024;
    float seam=.4+.1*advance+wave+.03*R.x;
    float aa=clamp(fwidth(h),.009,.18);
    float glass=1.-smoothstep(seam-aa,seam+aa,h);
    float border=exp(-24.*abs(h-seam));
    float pool=pow(.5+.5*cos(u*8.8-phase+2.5*h),3.);
    float glint=exp(-abs(u-.64-.19*sin(.92*phase)-.35*h)*31.);
    vec3 sea=mix(vec3(.064,.13,.31),vec3(.07,.77,1.1),advance);
    float fringe=1.-smoothstep(.01,.19+aa,h);
    vec3 crystal=sea*(.47+.35*pool+.17*study+.28*pulse)
       +vec3(.33,.59,.74)*(fringe+.42*border+.52*glint)
       +reflectance*.22;
    float exposure=smoothstep(.14,.43,u);
    vec3 col=mix(shade,crystal,glass*exposure);
    float spark=pow(.5+.5*cos(7.7*u-2.4*phase),14.)*(.15+study*.34+.46*pulse);
    col+=vec3(.24,.57,.78)*(spark*(.12+.87*glass)+.35*border)*exposure;
    float rim=exp(-40.*(1.-h));
    col+=vec3(.36,.64,.87)*rim*(.38+.39*pool)*exposure;
    col=mix(col,vec3(.42,.92,1.28)+vec3(.32,.34,.32)*pool,smoothstep(.74,1.,u));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`

export function tideMetal(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    vertexColors: true,
    vertexShader: `
      varying vec3 n,v,c,p;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;
        v=-eye.xyz;
        c=color;
        p=position;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying vec3 n,v,c,p;
      uniform float clock,pulse,study;
      ${room}
      void main(){
        vec3 N=normalize(n),V=normalize(v),R=reflect(-V,N);
        float incidence=clamp(dot(N,V),0.,1.);
        float grazing=(1.-incidence)*(1.-incidence);
        // Matte weave below the raised selvedge. Attenuate subpixel threads
        // during distant poses to prevent sparkle on the moving silhouette.
        float band=1.-smoothstep(65.,72.,abs(p.z));
        float warp=(p.x+p.y)*2.6+3.1*p.z;
        float weft=(p.x-p.y)*3.8-2.1*p.z;
        float cloth=.87+.15*sin(warp)*sin(weft)*(1.-smoothstep(.42,3.1,fwidth(warp)));
        float tint=.59+.22*N.y+.17*incidence;
        vec3 col=c*tint*mix(1.,cloth,band);
        float gloss=(.046+.62*sqrt(c.g)+.1*grazing)*(1.-.81*band);
        col+=reflection(R)*gloss;
        // Broad blue bounce from the translucent strip under the arch.
        float arch=smoothstep(145.,315.,-p.z);
        float bounce=max(0.,-N.y)*.5+.25;
        col+=vec3(.016,.18,.36)*arch*bounce*(.67+.21*study+.3*pulse);
        col+=vec3(.12,.46,.7)*smoothstep(324.,416.,-p.z);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })
}

// A planar octagonal path swept by a chamfered rectangular section. Separate
// normals at folds retain the white line on the bevel as a link rotates.
export function linkGeometry() {
  const points = []
  const shape = [
    [-3.4, -11.7], [3.4, -11.7], [7.1, -7.7], [7.1, 7.7],
    [3.4, 11.7], [-3.4, 11.7], [-7.1, 7.7], [-7.1, -7.7],
  ]
  const section = [
    [3.25, -1.5], [3.25, 1.5], [1.94, 3], [-1.66, 3],
    [-3.25, 1.45], [-3.25, -1.45], [-1.66, -3], [1.94, -3],
  ]
  const path = shape.map(([x, y], i) => {
    const [a, b] = shape[(i + shape.length - 1) % shape.length]
    const [c, d] = shape[(i + 1) % shape.length]
    const prior = new T.Vector2(y - b, a - x).normalize()
    const outward = new T.Vector2(d - y, x - c).normalize()
    const corner = prior.add(outward).normalize()
    corner.multiplyScalar(1 / corner.dot(outward))
    return section.map(([r, z]) => [x + r * corner.x, y + r * corner.y, z])
  })
  path.forEach((row, i) => {
    const next = path[(i + 1) % path.length]
    row.forEach((a, j) => {
      const k = (j + 1) % row.length
      const b = next[j], c = next[k], d = row[k]
      points.push(...a, ...b, ...c, ...a, ...c, ...d)
    })
  })
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  mesh.computeVertexNormals()
  return mesh
}

export function linkMetal() {
  return new T.ShaderMaterial({
    vertexShader: `
      varying vec3 light;
      ${room}
      void main(){
        vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
        // Links can shrink at the palm. Their orthogonal columns carry
        // independent scales, so normals need their inverse transpose.
        mat3 basis=mat3(instanceMatrix);
        vec3 lens=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
        vec3 N=normalize(normalMatrix*basis*(normal/max(lens,vec3(1.e-10))));
        vec3 R=reflect(normalize(p.xyz),N);
        vec3 metal=reflection(R)*.77+vec3(.027,.033,.044);
        float seam=1.-.56*smoothstep(8.,14.,abs(position.y));
        light=metal*instanceColor*seam;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 light;
      void main(){
        gl_FragColor=vec4(light,1.);
        #include <colorspace_fragment>
      }`,
  })
}

// Blended rather than added. A translucent body stays blue in bright halls,
// and the leading line remains visible on darker walls. Fade by sample age.
export const wakeFragment = `
  varying vec2 st;
  uniform float strength;
  void main(){
    float life=clamp(1.-st.y,0.,1.);
    float x=clamp(st.x,0.,1.);
    float w=clamp(fwidth(x),.002,.14);
    float crest=(1.-smoothstep(.004,.023+w,abs(x-.977)))*min(1.,.068/w);
    float veil=smoothstep(.28,.85,x);
    float streak=exp(-abs(x-.65-.042*sin(6.*st.y))*29.);
    float spine=exp(-abs(x-.92)*14.);
    float fade=life*(.72+.28*life)*min(1.32,1.25*pow(strength,.72));
    float alpha=(.36*veil+1.04*crest+.28*spine+.21*streak)*fade;
    vec3 body=mix(vec3(.046,.086,.49),vec3(.085,.32,.93),veil);
    vec3 tint=mix(body,vec3(.28,.94,1.),min(1.,crest+.46*spine+.29*streak));
    gl_FragColor=vec4(tint,min(.94,alpha));
    #include <colorspace_fragment>
  }`
