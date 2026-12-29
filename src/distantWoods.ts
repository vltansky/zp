import * as T from 'three'
import type {Survey} from './treeSurvey.ts'
import {leaves} from './foliage.ts'
import {layeredSummits,summits} from './woodland.ts'
import {directionalHaze,project,sampling} from './horizonShader.ts'
import {riverWater} from './riverWater.ts'
import {winter} from './season.ts'

const vertex=sampling+project+`
attribute vec4 summit;
uniform float edge;
varying vec2 leaf;
varying float fade,shade;
void main(){
  vec2 root=summit.xy;
  vec2 ray=cameraPosition.xz-root;
  float d=length(ray);
  vec2 right=vec2(ray.y,-ray.x)/max(d,1.);
  vec2 coord=survey(root);
  vec2 border=min(coord,1.-coord)*region.zw;
  fade=strength*smoothstep(edge,edge+84.,d)*smoothstep(0.,185.,min(border.x,border.y))*(1.-smoothstep(3460.,4390.,d));
  vec3 seed=fract(vec3(root.xyx)*vec3(.1031,.1030,.0973));
  seed+=dot(seed,seed.yzx+33.33);
  float v=fract((seed.x+seed.y)*seed.z);
  float h=summit.z;
  float base=texture2D(field,coord).r*127.5;
  // Finish thinning before the page switches, including the 91 m
  // half-diagonal and 36 m of movement between visibility updates.
  if(summit.w>=2.)fade*=1.-smoothstep(4.5*edge,5.5*edge-130.,d);
  float w=clamp(h*1.31,7.,19.)*(.73+.56*v)*mix(.86,1.13,mod(summit.w,2.));
  w*=1.+.32*smoothstep(4.9*edge,6.2*edge,d);
  ${winter?`
  // Vary the aspect and lean at the surveyed root, stable across page swaps.
  w*=.66+.42*fract(seed.x*seed.z);
  float lean=(fract(seed.x*seed.y)-.5)*.37*uv.y;
  vec2 p=root+(position.x+lean)*right*w;`:'vec2 p=root+position.x*right*w;'}
  location=vec3(p.x,base+mix(-1.7,h*(.85+.15*v),uv.y),p.y);
  leaf=vec2(v<.5?uv.x:1.-uv.x,.115+.735*uv.y);
  // Keep light independent of crown size. Both LODs share the same
  // surveyed root, so switching between them cannot change its tint.
  shade=.62+.72*fract((seed.y+seed.z)*seed.x);
  gl_Position=projectBank(location,d-3.);
}`

const fragment=sampling+directionalHaze+riverWater+`
uniform sampler2D canopy;
varying vec2 leaf;
varying float fade,shade;
void main(){
  vec4 c=texture2D(canopy,leaf);
  float a=fade*smoothstep(.075,.185,c.a);
  if(a<.01)discard;
  float d=length(cameraPosition.xz-location.xz);
  vec3 green=mix(vec3(.018,.034,.016),vec3(.14,.185,.071),clamp(c.g*1.7,0.,1.));
  ${winter?`
    // Filter a porous edge instead of turning the coarsest mip solid white.
    a=fade*smoothstep(.045,.295,c.a);
    if(a<.025)discard;
    float rim=smoothstep(.16,.43,c.g);
    green=mix(vec3(.031,.028,.032),vec3(.21,.23,.26),rim);
    green*=.64+.46*smoothstep(.08,.78,leaf.x);`:''}
  float upper=smoothstep(.23,.84,leaf.y);
  green*=shade*mix(vec3(.40,.48,.56),vec3(1.47,1.36,1.06),upper);
  gl_FragColor=vec4(aerialVeil(green,horizonHaze(haze,location,d),daylight,rain,d),a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function distantWoods(data:Survey['woodland'],shared:Record<string,T.IUniform>){
  const tiles=(data??[]).map(([i,j,page])=>({i,j,page,range:0,peaks:null as Int16Array|null,coarse:null as Int16Array|null}))
  // Reserve at most one slot per sample. Only visible page ranges are
  // uploaded, and only after enough movement to approach a guard band.
  const capacity=tiles.reduce((sum,t)=>sum+Math.min(64,Math.floor(t.page.length*3/8)),0)
  // Leave normalization off so WebGL delivers the surveyed metres and LOD bits unchanged.
  const positions=new T.InstancedBufferAttribute(new Int16Array(capacity*4),4)
  positions.setUsage(T.DynamicDrawUsage)
  const plane=new T.PlaneGeometry()
  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('position',plane.getAttribute('position'))
  geometry.setAttribute('uv',plane.getAttribute('uv'))
  geometry.setIndex(plane.index)
  geometry.setAttribute('summit',positions)
  geometry.instanceCount=0
  const shader=new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,transparent:true,
    uniforms:{...shared,canopy:{value:leaves[2].map}}
  })
  const mesh=new T.Mesh(geometry,shader)
  mesh.name='distant-woodland'
  mesh.frustumCulled=false
  mesh.renderOrder=-198
  let px=Infinity,pz=Infinity,angle=0,fov=0,limit=0
  function frame(x:number,z:number,bearing:number,arc:number,edge:number){
    if(Math.hypot(px-x,pz-z)<36&&Math.abs(angle-bearing)<.1&&Math.abs(fov-arc)<.05&&limit===edge)return
    px=x;pz=z;angle=bearing;fov=arc;limit=edge
    const dx=Math.sin(bearing),dz=-Math.cos(bearing)
    const visible:typeof tiles=[]
    for(const t of tiles){
      const u=128*t.i+64-x,v=128*t.j+64-z,d=Math.sqrt(u*u+v*v)
      if(d<edge-130||d>4520)continue
      // Half diagonal plus the movement guard covers a whole page even on
      // turns. Overdraw at the angular boundary is clipped by the camera.
      if(u*dx+v*dz<d*Math.cos(Math.min(Math.PI,arc+.16+Math.asin(Math.min(1,130/d)))))continue
      t.range=d
      visible.push(t)
    }
    // Draw through transparent leaf edges towards the eye. At long range
    // retain only the highest of four neighbouring clusters per 32 m cell.
    visible.sort((a,b)=>b.range-a.range)
    let k=0
    for(const t of visible){
      const coarse=t.coarse??=summits(t.i,t.j,t.page,32)
      const a=t.range>edge*5.5?coarse:t.peaks??=layeredSummits(t.i,t.j,t.page,coarse)
      positions.array.set(a,k)
      k+=a.length
    }
    geometry.instanceCount=k/4
    positions.clearUpdateRanges()
    if(k)positions.addUpdateRange(0,k)
    positions.needsUpdate=true
  }
  return {mesh,frame}
}
