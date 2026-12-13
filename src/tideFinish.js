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
    // A dark bevel runs along the cutout. The pale outer facet
    // feathering into blue at the end has a stepped inner boundary.
    float shine=.06+.59*sqrt(c.g);
    vec3 shade=c*(.72+.28*N.y)+reflectance*shine*(.19+.51*edge);
    float phase=1.95*clock;
    float advance=smoothstep(.27,.85,u);
    float notch=abs(fract(7.2*u+.56)-.5);
    float seam=.42+.22*advance+.44*notch;
    float aa=clamp(fwidth(h),.01,.18);
    float glass=1.-smoothstep(seam-aa,seam+aa,h);
    float border=exp(-44.*abs(h-.89));
    float light=pow(.5+.5*cos(8.7*u-phase+1.3*h),3.);
    vec3 silver=mix(vec3(.18,.19,.31),vec3(.55,.59,.76),abs(dot(V,N)));
    vec3 water=mix(silver,vec3(.095,.65,1.32),advance);
    float fringe=1.-smoothstep(.01,.16+aa,h);
    vec3 crystal=water*(.38+.26*light+.15*study+.24*pulse)
       +vec3(.36,.49,.65)*fringe+reflectance*.11;
    float exposure=smoothstep(.10,.37,u);
    vec3 col=mix(shade,crystal,glass*exposure);
    float spark=pow(.5+.5*cos(7.7*u-2.4*phase),14.)*(.1+study*.12+.15*pulse);
    col+=vec3(.16,.44,.68)*(spark*glass+.31*border)*exposure;
    col=mix(col,vec3(.29,.86,1.34)+vec3(.23,.24,.21)*light,smoothstep(.44,.94,u));
    col+=vec3(.25,.31,.38)*smoothstep(.87,1.,u);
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
        float band=1.-smoothstep(78.,85.,abs(p.z));
        float warp=(p.x+p.y)*2.6+3.1*p.z;
        float weft=(p.x-p.y)*3.8-2.1*p.z;
        float cloth=.87+.15*sin(warp)*sin(weft)*(1.-smoothstep(.42,3.1,fwidth(warp)));
        float tint=.59+.22*N.y+.17*incidence;
        vec3 col=c*tint*mix(1.,cloth,band);
        float gloss=(.018+.38*sqrt(c.g)+.074*grazing)*(1.-.955*band);
        col+=reflection(R)*gloss;
        // Broad blue bounce from the translucent strip under the arch.
        float arch=smoothstep(145.,315.,-p.z);
        float bounce=max(0.,-N.y)*.5+.25;
        col+=vec3(.013,.05,.125)*arch*bounce*(.52+.21*study+.3*pulse);
        // Blue emission runs along the long outer ridge. Preserve an
        // unlit notch on the inside while the tip converges to white.
        float u=clamp((-p.z-119.)/310.,0.,1.);
        float lip=p.y/max(2.,66.*(1.-u));
        float cut=1.-smoothstep(.23,.49,lip-.068*abs(fract(6.*u)-.5));
        float ledge=smoothstep(.53,.87,lip);
        float energy=smoothstep(.19,.81,u);
        col*=1.-.48*cut*energy;
        col+=vec3(.057,.56,1.1)*energy*(.14+.89*ledge)*(.9+.25*pulse);
        col+=vec3(.42,.74,1.09)*smoothstep(355.,413.,-p.z);
        float rune=length((p.yz-vec2(-20.,-127.))/vec2(22.,22.));
        col+=vec3(.015,.14,.25)*exp(-rune*rune*1.8);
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
    [-3.4, -11.7],
    [3.4, -11.7],
    [7.1, -7.7],
    [7.1, 7.7],
    [3.4, 11.7],
    [-3.4, 11.7],
    [-7.1, 7.7],
    [-7.1, -7.7],
  ]
  const section = [
    [3.25, -1.5],
    [3.25, 1.5],
    [1.94, 3],
    [-1.66, 3],
    [-3.25, 1.45],
    [-3.25, -1.45],
    [-1.66, -3],
    [1.94, -3],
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
      const b = next[j],
        c = next[k],
        d = row[k]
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
        vec3 ref=reflection(R);
        vec3 steel=mix(ref,vec3(dot(ref,vec3(.21,.72,.07))),.71);
        vec3 metal=steel*.83+vec3(.012,.016,.022);
        float seam=1.-.21*smoothstep(8.,14.,abs(position.y));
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
    float head=smoothstep(.0,.19,st.y);
    float spine=exp(-abs(x-.89)*15.);
    float edge=1.-smoothstep(.008,.022+w,abs(x-.974));
    float mist=smoothstep(.46,.89,x)*(1.-smoothstep(.92,1.,x));
    // Narrow splinters of reflected light slip along the outer band.
    // Their distinct caps and varying radius break up the broad blue veil.
    float run=st.y*5.1-.31;
    float lineA=.95-.23*fract(run)+.016*sin(11.*run);
    float lineB=.86-.36*fract(run*.63+.45);
    float shardA=(1.-smoothstep(.004,.012+w,abs(x-lineA)))*
         smoothstep(.45,.98,cos(6.283*(run-.36)));
    float shardB=(1.-smoothstep(.002,.009+w,abs(x-lineB)))*
         smoothstep(.07,.94,cos(6.283*(run*.63+.02)));
    float streak=max(shardA,shardB)*min(1.,.048/w);
    float curl=exp(-abs(x-.79-.075*sin(11.*st.y))*32.);
    float trim=edge*min(1.,.06/w)*(.3+.52*head)*(.4+.6*pow(.5+.5*sin(39.*st.y),1.3));
    float fade=smoothstep(.0,.42,life)*min(1.2,1.15*pow(strength,.72));
    float alpha=(.19*mist+.65*spine+.32*trim+.39*curl+.88*streak)*fade;
    vec3 body=mix(vec3(.017,.042,.24),vec3(.014,.16,.8),mist);
    vec3 tint=mix(body,vec3(.065,.73,1.),min(1.,.69*trim+.47*spine+.33*curl));
    float coil=pow(.5+.5*cos(19.*st.y+.45),2.);
    tint=mix(tint,vec3(.13,.89,1.),coil*spine*.78);
    tint=mix(tint,vec3(.68,.96,1.),max(streak,.55*trim));
    gl_FragColor=vec4(tint,min(.97,alpha));
    #include <colorspace_fragment>
  }`
