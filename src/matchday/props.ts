import * as T from 'three'
import {arenaLevel,arenaPoint,arenaTilt,rise,standPoint,stands,tread,walkway} from '../arenaPlan.ts'
import {wind} from '../breeze.ts'
import {flagCloth,flagGeometry} from '../flagCloth.ts'
import {device} from '../deviceProfile.ts'
import {bannerMap,ink,puffMap} from './paint.ts'
import {black,blue,orange,random,white} from './stadium.ts'

// What the two ends hold up: flags on poles, cloths tied along the parapets
// and flares with coloured smoke, orange and amber for Shakhtar in the north,
// blue and white for Tavriya in the south. No lights: the glow is drawn.

type End='north'|'south'
const standOf=(end:End)=>stands.find(s=>s.name===end)!
/** World point and floor height on an end stand, `a` along it, row `j`. */
function standAt(end:End,a:number,j:number,ahead=.18):[x:number,y:number,z:number]{
  const s=standOf(end),[x,z]=arenaPoint(...standPoint(s,a,walkway+j*tread+ahead))
  return [x,arenaLevel+s.base+(j+1)*rise,z]
}
// Figures and cloths face the pitch, +z of their frame.
const facing=(end:End)=>arenaTilt+standOf(end).turn+Math.PI

export function crowdFlags(count:number){
  const group=new T.Group()
  group.name='Matchday flags'
  const designs={north:[[orange,black],[black,orange,black],[orange,black,orange],[black,orange]],south:[[blue,white],[white,blue,white],[blue,white,blue]]}
  const pole=new T.CylinderGeometry(.016,.02,3.4,5).translate(0,1.7,0)
  const wood=new T.MeshStandardMaterial({color:0x3b3630,roughness:.7})
  const r=random(41),rigs:{o:T.Object3D;phase:number;rate:number;amp:number;end:End}[]=[]
  const north=Math.ceil(count*.7)
  for(let i=0;i<count;i++){
    const end:End=i<north?'north':'south',n=end==='north'?north:count-north,k=end==='north'?i:i-north
    const a=-30+60*(k+.5)/n+(r()-.5)*3,j=2+Math.floor(r()*13)
    const [x,y,z]=standAt(end,a,j)
    const rig=new T.Group()
    rig.position.set(x,y+1.35,z)
    rig.rotation.set(0,facing(end)+Math.PI/2+(r()-.5)*.6,0,'YXZ')
    const stick=new T.Mesh(pole,wood)
    const w=1.8+r()*.8,h=w*.66,list=designs[end]
    const cloth=new T.Mesh(flagGeometry(w,h,list[k%list.length],12,i),flagCloth)
    cloth.position.y=3.35
    cloth.castShadow=false
    rig.add(stick,cloth)
    group.add(rig)
    rigs.push({o:rig,phase:r()*6.3,rate:2.2+r()*.9,amp:.32+r()*.2,end})
  }
  return {group,frame(t:number,north=0,south=0){
    // Poles sweep from side to side, wider when the end has something to sing about.
    for(const {o,phase,rate,amp,end} of rigs){
      const m=1+.55*Math.max(-.6,end==='north'?north:south)
      o.rotation.z=amp*m*Math.sin(t*rate+phase);o.rotation.x=.12*Math.sin(t*rate*.5+phase)
    }
  }}
}

// Cloths tied along the front parapets, below the first row's eyes, so they
// never stand between the stand and the pitch. The two in the north cover
// the painted Metalurh cloths of an ordinary match day.
type Cloth={text:string;ground:string;ink:string;edge:string;end:End;a:number;w:number;h:number}
const cloths:Cloth[]=[
  {text:'ШАХТАР ДОНЕЦЬК',ground:ink.black,ink:ink.orange,edge:ink.orange,end:'north',a:0,w:18,h:2.3},
  {text:'ГІРНИКИ',ground:ink.orange,ink:ink.black,edge:ink.black,end:'north',a:-16.4,w:14.6,h:1.85},
  {text:'ВПЕРЕД, ШАХТАР!',ground:ink.orange,ink:ink.black,edge:ink.black,end:'north',a:16.4,w:14.6,h:1.85},
  {text:'ТАВРІЯ СІМФЕРОПОЛЬ',ground:ink.white,ink:ink.blue,edge:ink.blue,end:'south',a:-12,w:16,h:1.7},
  {text:'ТАВРІЯ',ground:ink.blue,ink:ink.white,edge:ink.white,end:'south',a:12,w:10,h:1.7},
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
        // Tied along the top: the lower hem stirs a little in the air.
        float wave=sin(fanTime*1.3+position.x*.5)*.5+sin(fanTime*2.1-position.x*1.1)*.25;
        transformed.z+=.035*wave*(1.-uv.y);
      `)
    }
    const mesh=new T.Mesh(g,m)
    const s=standOf(c.end),[x,z]=arenaPoint(...standPoint(s,c.a,-.17)),top=Math.min(3.15,s.base-.1)
    mesh.position.set(x,arenaLevel+top-c.h,z)
    mesh.rotation.set(0,facing(c.end),0)
    mesh.castShadow=false
    mesh.receiveShadow=true
    group.add(mesh)
  }
  return group
}

// Flares: a glowing head held up and a plume of coloured smoke that drifts
// downwind. Every puff is a card turned to the eye; one draw call for all.
// `light` is the share of an end's burning power at which a flare catches:
// one smoulders in each end through the match, all of them after a goal.
// Colours: 0 orange, 1 amber, 2 blue, 3 white.
const flares:{end:End;a:number;row:number;colour:number;light:number}[]=[
  {end:'north',a:-6,row:1,colour:0,light:.05},{end:'north',a:9,row:2,colour:1,light:.4},{end:'north',a:-22,row:4,colour:0,light:.55},
  {end:'north',a:22,row:3,colour:1,light:.68},{end:'north',a:1,row:6,colour:0,light:.8},
  {end:'south',a:-8,row:2,colour:2,light:.1},{end:'south',a:7,row:1,colour:3,light:.5},{end:'south',a:20,row:3,colour:2,light:.72},
]
const flareColours=`vec3 flareColour(float c){return c<.5?vec3(1.,.36,.06):c<1.5?vec3(1.,.64,.14):c<2.5?vec3(.18,.4,1.):vec3(1.);}`
/** `power` per end, 0 to 1: x the north, y the south. */
export function smoke(time:{value:number},calm:boolean,power:{value:T.Vector2}){
  const group=new T.Group()
  group.name='Matchday flares'
  const puffs=device.mobile?16:34,at:number[]=[],seed:number[]=[],r=random(77)
  const heads=flares.map(f=>standAt(f.end,f.a,f.row)).map(([x,y,z])=>[x,y+1.95,z] as const)
  for(const [i,f] of flares.entries())for(let k=0;k<puffs;k++){
    at.push(...heads[i],(f.end==='south'?10:0)+f.light)
    seed.push(k/puffs,r(),r(),f.colour)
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
  // How strongly a flare burns: its end's power past the flare's own threshold.
  const burning=`
    uniform vec2 fanFlare;
    float flareBurn(float end,float light){
      float power=end>.5?fanFlare.y:fanFlare.x;
      return smoothstep(light,light+.12,power)*(.55+.45*power);
    }
    ${flareColours}
  `
  const m=new T.MeshBasicMaterial({map:puffMap(),transparent:true,depthWrite:false,vertexColors:false})
  m.customProgramCacheKey=()=>'matchday-smoke'
  m.onBeforeCompile=s=>{
    s.uniforms.fanTime=time
    s.uniforms.fanFlare=power
    s.vertexShader=`
      uniform float fanTime;
      attribute vec4 puffAt,puffSeed;
      varying vec4 puffTint;
      ${burning}
    `+s.vertexShader.replace('#include <begin_vertex>',`
      ${billboard}
      float end=floor(puffAt.w/10.),burn=flareBurn(end,fract(puffAt.w));
      float life=fract(fanTime*${pace}*(.8+.5*burn)+puffSeed.x);
      vec3 drift=vec3(${wind[0]},0.,${wind[1]});
      vec3 side=normalize(cross(drift,vec3(0.,1.,0.)));
      // Small dense puffs that grow only a little: a column, not a cloud.
      float size=(.2+1.55*sqrt(life)+.4*puffSeed.z)*(.75+.35*burn);
      vec3 centre=puffAt.xyz+vec3(0.,.12+life*4.4,0.)+drift*(life*life*6.5)+side*(puffSeed.y-.5)*life*2.2;
      vec3 transformed=burn<.01?puffAt.xyz:centre+(eyeRight*position.x+eyeUp*position.y)*size;
      vec3 flare=flareColour(puffSeed.w);
      // Saturated by the flare near the head, a tinted haze as it thins.
      vec3 haze=mix(flare,vec3(.86,.84,.82),.45);
      puffTint=vec4(mix(flare,haze,smoothstep(.2,.85,life)),smoothstep(0.,.04,life)*pow(1.-life,1.9)*.62*burn);
    `)
    s.fragmentShader='varying vec4 puffTint;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor*=puffTint;')
  }
  const plume=new T.Mesh(g,m)
  plume.name='Matchday smoke'
  plume.renderOrder=2
  // The burning heads: bright enough to bloom, a soft halo round each.
  const glow=quad()
  const glowAt:number[]=[],glowSeed:number[]=[]
  for(const [i,h] of heads.entries())for(const size of [.26,1.7]){
    glowAt.push(...h,size)
    glowSeed.push(flares[i].light,flares[i].end==='south'?1:0,flares[i].colour,i)
  }
  glow.setAttribute('puffAt',new T.InstancedBufferAttribute(new Float32Array(glowAt),4))
  glow.setAttribute('puffSeed',new T.InstancedBufferAttribute(new Float32Array(glowSeed),4))
  glow.instanceCount=glowAt.length/4
  glow.boundingSphere=box.getBoundingSphere(new T.Sphere())
  const spark=new T.MeshBasicMaterial({map:puffMap(),transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  spark.customProgramCacheKey=()=>'matchday-flare'
  spark.onBeforeCompile=s=>{
    s.uniforms.fanTime=time
    s.uniforms.fanFlare=power
    s.vertexShader=`
      uniform float fanTime;
      attribute vec4 puffAt,puffSeed;
      varying vec4 puffTint;
      ${burning}
    `+s.vertexShader.replace('#include <begin_vertex>',`
      ${billboard}
      float which=puffSeed.w,size=puffAt.w,burn=flareBurn(puffSeed.y,puffSeed.x);
      float flicker=.85+.15*sin(fanTime*23.+which*5.)*sin(fanTime*17.3+which);
      vec3 transformed=burn<.01?puffAt.xyz:puffAt.xyz+(eyeRight*position.x+eyeUp*position.y)*size*flicker*(.7+.3*burn);
      vec3 hot=mix(flareColour(puffSeed.z),vec3(1.,.9,.7),.25);
      puffTint=size<1.?vec4(hot*6.*burn,1.):vec4(hot*.5*burn,.5);
    `)
    s.fragmentShader='varying vec4 puffTint;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor*=puffTint;')
  }
  const heat=new T.Mesh(glow,spark)
  heat.name='Matchday flare heads'
  heat.renderOrder=3
  group.add(plume,heat)
  return group
}
