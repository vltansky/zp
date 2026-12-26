import {untilSpring} from './snowCover.ts'
import * as T from 'three'
import {device} from './deviceProfile.ts'
import {time} from './surface.ts'
import {nightPower} from './lampGlow.ts'
import {graniteGrain} from './graniteGrain.ts'
import {splashes,type Jet} from './sprayPlan.ts'

// Every fountain shares these materials. Per-site differences come from
// instance colour, scale and position, so the city compiles one program
// for granite, one for falling sheets and one for splash rings.

const grain=new T.DataTexture(graniteGrain(),256,256,T.RGBAFormat)
grain.wrapS=grain.wrapT=T.RepeatWrapping
grain.magFilter=T.LinearFilter
grain.minFilter=T.LinearMipmapLinearFilter
grain.generateMipmaps=true
grain.anisotropy=Math.min(4,device.anisotropy)
grain.needsUpdate=true

// Box and drum UVs stretch with each instance. Sample the grain in world
// space (rest pose for the turning sphere) so a 15 m rim keeps 1 cm crystals.
const graniteShader=(shader:T.WebGLProgramParametersWithUniforms,spin:{value:number})=>{
  shader.uniforms.graniteClock=time
  shader.uniforms.graniteSpin=spin
  shader.vertexShader=`uniform float graniteClock,graniteSpin;
    varying vec3 graniteP,graniteN;
    mat3 graniteTurn(){
      // Tilted axis: a sphere on a water cushion wobbles rather than spins flat.
      vec3 k=normalize(vec3(.28,.96,.05));
      float a=graniteClock*graniteSpin,c=cos(a),s=sin(a),o=1.-c;
      return mat3(c+k.x*k.x*o,k.x*k.y*o+k.z*s,k.x*k.z*o-k.y*s,
        k.x*k.y*o-k.z*s,c+k.y*k.y*o,k.y*k.z*o+k.x*s,
        k.x*k.z*o+k.y*s,k.y*k.z*o-k.x*s,c+k.z*k.z*o);
    }
  `+shader.vertexShader.replace('#include <beginnormal_vertex>',`
    #include <beginnormal_vertex>
    mat3 turn=graniteSpin==0.?mat3(1.):graniteTurn();
    vec3 restNormal=objectNormal;
    objectNormal=turn*objectNormal;
  `).replace('#include <begin_vertex>',`
    #include <begin_vertex>
    mat4 graniteFrame=modelMatrix;
    #ifdef USE_INSTANCING
      graniteFrame=modelMatrix*instanceMatrix;
    #endif
    graniteP=(graniteFrame*vec4(transformed,1.)).xyz;
    graniteN=mat3(graniteFrame)*restNormal;
    transformed=turn*transformed;
  `)
  shader.fragmentShader='varying vec3 graniteP,graniteN;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    vec3 graniteW=pow(abs(normalize(graniteN)),vec3(4.));
    graniteW/=graniteW.x+graniteW.y+graniteW.z;
    vec3 gp=graniteP/.9;
    float grain=texture2D(map,gp.zy).r*graniteW.x+texture2D(map,gp.xz).r*graniteW.y+texture2D(map,gp.xy).r*graniteW.z;
    diffuseColor.rgb*=grain/.7;
  `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    // Mica and feldspar dull the polish; glassy quartz catches the light.
    roughnessFactor=clamp(roughnessFactor*(1.6-.9*grain),.04,1.);
  `)
}
function granite(roughness:number,spin=0){
  const m=new T.MeshStandardMaterial({map:grain,roughness,metalness:0})
  const turn={value:spin}
  m.onBeforeCompile=shader=>graniteShader(shader,turn)
  m.customProgramCacheKey=()=>'fountain-granite'
  return m
}
export const polishedGranite=granite(.34)
export const roughGranite=granite(.88)
// About one turn every fifteen seconds, as on visitors' videos.
export const rollingGranite=granite(.15,.42)

const noise=`
  float foamHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float foamNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(foamHash(i),foamHash(i+vec2(1,0)),f.x),mix(foamHash(i+vec2(0,1)),foamHash(i+1.),f.x),f.y);
  }`
const frame=`
  uniform float time;
  varying vec2 sheetUv,rawUv;
  varying vec3 sheetNormal,sheetView;
  varying float seed,sheetAlpha;
  void main(){
    rawUv=uv;
    // Instance colour sets the thickness: white curtains, grey films.
    sheetAlpha=1.;
    #ifdef USE_INSTANCING_COLOR
      sheetAlpha=instanceColor.r;
    #endif
    mat4 frame=modelMatrix;
    #ifdef USE_INSTANCING
      frame=modelMatrix*instanceMatrix;
    #endif
    vec4 world=frame*vec4(position,1.);
    seed=fract(sin(dot(frame[3].xz,vec2(12.9898,78.233)))*43758.5453);
    // Metres across and along the fall, whatever the instance scale.
    sheetUv=vec2(uv.x*length(frame[0].xyz)*3.,uv.y*length(frame[1].xyz));
    sheetNormal=mat3(frame)*normal;
    sheetView=cameraPosition-world.xyz;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`

// Falling water: overflow curtains, weirs and the film on stone spheres.
// Streaks scroll down the geometry's v axis at about 1.9 m/s.
export const sheet=new T.ShaderMaterial({
  uniforms:{time,nightPower},
  transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:frame,
  fragmentShader:`
    uniform float time,nightPower;
    varying vec2 sheetUv;
    varying vec3 sheetNormal,sheetView;
    varying float seed,sheetAlpha;
    ${noise}
    void main(){
      vec2 p=vec2(sheetUv.x*9.,sheetUv.y*2.2+time*1.9+seed*7.);
      float streak=.6*foamNoise(p)+.4*foamNoise(p*vec2(2.3,1.7)+3.1);
      float sparkle=pow(foamNoise(vec2(sheetUv.x*31.,sheetUv.y*7.+time*3.4)),6.);
      float fresnel=pow(1.-abs(dot(normalize(sheetNormal),normalize(sheetView))),3.);
      vec3 tone=mix(vec3(.36,.55,.6),vec3(.9,.96,1.),clamp(.85*streak+sparkle+.5*fresnel,0.,1.));
      // Underwater floods light the falling water from below at night.
      tone=mix(tone,.3*tone+vec3(.07,.24,.38)*(.5+streak),nightPower);
      gl_FragColor=vec4(tone,sheetAlpha*clamp(.2+.5*streak+sparkle+.35*fresnel,0.,.86));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
})

// Splash rings where a jet meets the water: a churning white core and
// three ripples expanding over about 1.8 s, phase-shifted per impact.
const foam=new T.ShaderMaterial({
  uniforms:{time,nightPower},
  transparent:true,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
  vertexShader:frame,
  fragmentShader:`
    uniform float time,nightPower;
    varying vec2 rawUv;
    varying float seed;
    ${noise}
    void main(){
      vec2 q=rawUv*2.-1.;
      float r=length(q);
      float pixel=fwidth(r);
      if(r>1.)discard;
      float turbulence=foamNoise(q*5.+vec2(seed*17.,time*1.6));
      float radius=r+.16*(turbulence-.5);
      float rings=0.;
      for(int k=0;k<3;k++){
        float age=fract(time*.55+float(k)/3.+seed);
        // Broaden subpixel crests while preserving their coverage.
        float width=.045+.035*age;
        float filterWidth=max(width,pixel);
        float crest=1.-smoothstep(0.,filterWidth,abs(radius-.18-.82*age));
        rings+=crest*width/filterWidth*(1.-age)*smoothstep(0.,.1,age);
      }
      float core=(1.-smoothstep(.09,.51,radius))*(.31+.69*turbulence);
      float fizz=step(.78,foamNoise(q*14.+vec2(2.,-1.7)*time))*(1.-r);
      vec3 tone=mix(vec3(.93,.97,1.),vec3(.3,.62,.85),.75*nightPower);
      gl_FragColor=vec4(tone,min(.9,.46*rings+.92*core+.62*fizz)*(1.-smoothstep(.86,1.,r)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
})
for(const m of [sheet,foam])untilSpring(m).userData.noShadow=true

const disc=new T.PlaneGeometry().rotateX(-Math.PI/2)
// Open drums for overflow curtains. The bell widens 1.75× towards its foot.
export const curtain=new T.CylinderGeometry(.5,.5,1,48,1,true)
export const bell=new T.CylinderGeometry(.285,.5,1,40,1,true)
export const film=new T.SphereGeometry(.5,32,20)

// One instanced draw of rings per fountain, in the spray's local frame.
export function splashRings(jets:Jet[]){
  const points=splashes(jets)
  const mesh=new T.InstancedMesh(disc,foam,points.length)
  const m=new T.Matrix4()
  points.forEach(({x,y,z,r},i)=>mesh.setMatrixAt(i,m.makeScale(2*r,1,2*r).setPosition(x,y+.012,z)))
  mesh.computeBoundingSphere()
  return mesh
}
