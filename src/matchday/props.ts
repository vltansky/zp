import * as T from 'three'
import {arenaLevel,arenaPoint,arenaTilt,rise,standPoint,stands,tread,walkway} from '../arenaPlan.ts'
import {wind} from '../breeze.ts'
import {flagCloth,flagGeometry} from '../flagCloth.ts'
import {device} from '../deviceProfile.ts'
import {bannerMap,ink,puffMap} from './paint.ts'
import {black,red,yellow,random} from './stadium.ts'

// What the north end holds up: flags on poles, long cloths over the heads and
// a few flares with coloured smoke. No lights: the glow is drawn.

const north=stands.find(s=>s.name==='north')!
/** World point and floor height on the north stand, `a` along it, row `j`. */
export function northAt(a:number,j:number,ahead=.18):[x:number,y:number,z:number]{
  const [x,z]=arenaPoint(...standPoint(north,a,walkway+j*tread+ahead))
  return [x,arenaLevel+north.base+(j+1)*rise,z]
}
// Figures and cloths face the pitch, +z of their frame.
const facing=arenaTilt+north.turn+Math.PI

export function crowdFlags(count:number){
  const group=new T.Group()
  group.name='Matchday flags'
  const designs=[[red,yellow,black],[yellow,black],[red,black],[black,yellow,black],[red,yellow]]
  const pole=new T.CylinderGeometry(.016,.02,3.4,5).translate(0,1.7,0)
  const wood=new T.MeshStandardMaterial({color:0x3b3630,roughness:.7})
  const r=random(41),rigs:{o:T.Object3D;phase:number;rate:number;amp:number}[]=[]
  for(let i=0;i<count;i++){
    const a=-30+60*(i+.5)/count+(r()-.5)*3,j=2+Math.floor(r()*13)
    const [x,y,z]=northAt(a,j)
    const rig=new T.Group()
    rig.position.set(x,y+1.35,z)
    rig.rotation.set(0,facing+Math.PI/2+(r()-.5)*.6,0,'YXZ')
    const stick=new T.Mesh(pole,wood)
    const w=1.8+r()*.8,h=w*.66
    const cloth=new T.Mesh(flagGeometry(w,h,designs[i%designs.length],12,i),flagCloth)
    cloth.position.y=3.35
    cloth.castShadow=false
    rig.add(stick,cloth)
    group.add(rig)
    rigs.push({o:rig,phase:r()*6.3,rate:2.2+r()*.9,amp:.32+r()*.2})
  }
  return {group,frame(t:number){
    // Poles sweep from side to side; the cloth waves by itself.
    for(const {o,phase,rate,amp} of rigs){o.rotation.z=amp*Math.sin(t*rate+phase);o.rotation.x=.12*Math.sin(t*rate*.5+phase)}
  }}
}

// Cloths held up on raised arms, readable from both sides.
type Cloth={text:string;ground:string;ink:string;edge:string;a:number;row:number;w:number;h:number}
const cloths:Cloth[]=[
  {text:'МЕТАЛУРГ НАЗАВЖДИ',ground:ink.black,ink:ink.yellow,edge:ink.red,a:-2,row:1,w:13,h:1.5},
  {text:'ФКМЗ',ground:ink.red,ink:ink.yellow,edge:ink.black,a:-19,row:8,w:6,h:1.6},
  {text:'ЗАПОРІЖЖЯ',ground:ink.yellow,ink:ink.black,edge:ink.red,a:18,row:10,w:9,h:1.4},
]
export function banners(time:{value:number}){
  const group=new T.Group()
  group.name='Matchday banners'
  for(const c of cloths){
    const n=28,position:number[]=[],uv:number[]=[],index:number[]=[]
    for(const side of [1,-1])for(let i=0;i<=n;i++){
      const s=i/n,x=(s-.5)*c.w
      position.push(x,0,side*.005,x,c.h,side*.005)
      // The back shows the same words the right way round.
      const u=side>0?s:1-s
      uv.push(u,0,u,1)
    }
    for(const [k,side] of [1,-1].entries())for(let i=0;i<n;i++){
      const b=k*(n+1)*2+i*2
      if(side>0)index.push(b,b+2,b+1,b+1,b+2,b+3)
      else index.push(b,b+1,b+2,b+1,b+3,b+2)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(position,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(index)
    g.computeVertexNormals()
    g.computeBoundingSphere();g.boundingSphere!.radius+=.5
    const m=new T.MeshStandardMaterial({map:bannerMap(c.text,c.ground,c.ink,c.edge),roughness:.9})
    m.customProgramCacheKey=()=>'matchday-banner'
    m.onBeforeCompile=s=>{
      s.uniforms.fanTime=time
      s.vertexShader='uniform float fanTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        // Many hands: the cloth ripples and bobs along its length.
        float wave=sin(fanTime*1.9+position.x*.55)*.5+sin(fanTime*3.1-position.x*1.3)*.25;
        transformed.z+=.16*wave*(.4+uv.y)+.35*uv.y;
        transformed.y+=.08*sin(fanTime*2.4+position.x*.4);
      `)
    }
    const mesh=new T.Mesh(g,m)
    const [x,y,z]=northAt(c.a,c.row)
    mesh.position.set(x,y+2.05,z)
    mesh.rotation.set(0,facing,0)
    mesh.castShadow=false
    mesh.receiveShadow=true
    group.add(mesh)
  }
  return group
}

// Flares: a glowing head held up and a plume of coloured smoke that drifts
// downwind. Every puff is a card turned to the eye; one draw call for all.
const flares=[{a:-6,row:1,colour:[1,.2,.08]},{a:9,row:2,colour:[1,.72,.12]},{a:-22,row:4,colour:[1,.16,.1]}] as const
export function smoke(time:{value:number},calm:boolean){
  const group=new T.Group()
  group.name='Matchday flares'
  const puffs=device.mobile?22:48,at:number[]=[],seed:number[]=[],r=random(77)
  const heads=flares.map(f=>northAt(f.a,f.row)).map(([x,y,z])=>[x,y+1.95,z] as const)
  for(const [i,f] of flares.entries())for(let k=0;k<puffs;k++){
    at.push(...heads[i],i)
    seed.push(k/puffs,r(),r(),f.colour[1])
  }
  const quad=()=>{
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3))
    g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2))
    g.setIndex([0,1,2,0,2,3])
    return g
  }
  const box=new T.Box3()
  for(const h of heads)box.expandByPoint(new T.Vector3(...h))
  box.expandByScalar(14)
  const g=quad()
  g.setAttribute('puffAt',new T.InstancedBufferAttribute(new Float32Array(at),4))
  g.setAttribute('puffSeed',new T.InstancedBufferAttribute(new Float32Array(seed),4))
  g.instanceCount=at.length/4
  g.boundingSphere=box.getBoundingSphere(new T.Sphere())
  const pace=calm?.05:.11
  const billboard=`
    vec3 eyeRight=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
    vec3 eyeUp=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  `
  const m=new T.MeshBasicMaterial({map:puffMap(),transparent:true,depthWrite:false,vertexColors:false})
  m.customProgramCacheKey=()=>'matchday-smoke'
  m.onBeforeCompile=s=>{
    s.uniforms.fanTime=time
    s.vertexShader=`
      uniform float fanTime;
      attribute vec4 puffAt,puffSeed;
      varying vec4 puffTint;
    `+s.vertexShader.replace('#include <begin_vertex>',`
      ${billboard}
      float life=fract(fanTime*${pace}+puffSeed.x);
      vec3 drift=vec3(${wind[0]},0.,${wind[1]});
      vec3 side=normalize(cross(drift,vec3(0.,1.,0.)));
      float size=.45+3.6*sqrt(life)+puffSeed.z;
      vec3 centre=puffAt.xyz+vec3(0.,.2+life*5.5,0.)+drift*(life*life*9.)+side*(puffSeed.y-.5)*life*3.;
      vec3 transformed=centre+(eyeRight*position.x+eyeUp*position.y)*size;
      vec3 flare=puffSeed.w>.5?vec3(.95,.72,.22):vec3(.86,.2,.14);
      // Thick and coloured by the flare, thinning to a pale haze downwind.
      puffTint=vec4(mix(flare,vec3(.8,.72,.7),smoothstep(.1,.7,life)),smoothstep(0.,.05,life)*pow(1.-life,2.5)*.5);
    `)
    s.fragmentShader='varying vec4 puffTint;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor*=puffTint;')
  }
  const plume=new T.Mesh(g,m)
  plume.name='Matchday smoke'
  plume.renderOrder=2
  // The burning heads: bright enough to bloom, a soft halo round each.
  const glow=quad()
  const glowAt:number[]=[]
  for(const [i,h] of heads.entries())for(const size of [.32,2.6])glowAt.push(...h,size+i*10)
  glow.setAttribute('puffAt',new T.InstancedBufferAttribute(new Float32Array(glowAt),4))
  glow.instanceCount=glowAt.length/4
  glow.boundingSphere=box.getBoundingSphere(new T.Sphere())
  const spark=new T.MeshBasicMaterial({map:puffMap(),transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  spark.customProgramCacheKey=()=>'matchday-flare'
  spark.onBeforeCompile=s=>{
    s.uniforms.fanTime=time
    s.vertexShader=`
      uniform float fanTime;
      attribute vec4 puffAt;
      varying vec4 puffTint;
    `+s.vertexShader.replace('#include <begin_vertex>',`
      ${billboard}
      float which=floor(puffAt.w/10.),size=mod(puffAt.w,10.);
      float flicker=.85+.15*sin(fanTime*23.+which*5.)*sin(fanTime*17.3+which);
      vec3 transformed=puffAt.xyz+(eyeRight*position.x+eyeUp*position.y)*size*flicker;
      vec3 hot=which==1.?vec3(1.,.75,.25):vec3(1.,.28,.12);
      puffTint=size<1.?vec4(hot*6.,1.):vec4(hot*.55,.55);
    `)
    s.fragmentShader='varying vec4 puffTint;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor*=puffTint;')
  }
  const heat=new T.Mesh(glow,spark)
  heat.name='Matchday flare heads'
  heat.renderOrder=3
  group.add(plume,heat)
  return group
}
