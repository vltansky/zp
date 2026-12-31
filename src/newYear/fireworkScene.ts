import * as T from 'three'
import {skyGlow} from './skyGlow.ts'
import type {Gala} from './showPlan.ts'
import {random} from '../geography.ts'

const gold=0xffa03f,white=0xffefd4,blue=0x659bff,red=0xff3d27,green=0x71ffa2
type Shape='chrysanthemum'|'peony'|'willow'|'palm'|'year'
type Cue=[time:number,x:number,y:number,z:number,colour:number,shape:Shape,scale:number]
const cues:Cue[]=[
  [.96,-4,45,1,gold,'chrysanthemum',1.05],
  [2.46,-27,38,-7,red,'peony',.84],[2.83,23,43,2,blue,'peony',.92],
  [4.38,7,55,-4,white,'palm',1.16],[4.88,-18,37,3,green,'peony',.7],
  [6.14,24,54,2,gold,'willow',1.22],[6.74,-23,48,-6,gold,'willow',1.08],
  [8.91,0,51,-5,blue,'peony',1.12],[9.20,-10,40,3,white,'chrysanthemum',.73],
  [10.78,-24,45,2,red,'peony',1.02],[11.15,25,44,0,green,'peony',1],
  [11.77,-36,55,-7,white,'palm',.94],[12.24,0,59,-10,gold,'willow',1.32],
  [12.59,35,45,-5,blue,'chrysanthemum',1.04]
]

// Each act has its own score. Leave the final seconds for falling sparks.
const acts:Cue[][]=[
  [cues[0],cues[1],cues[2],cues[3],cues[4],cues[5],cues[6],cues[7],cues[8],[10.5,5,61,2,gold,'willow',1.38]],
  Array.from({length:12},(_,i):Cue=>[1+i*.91,32*Math.sin(i*.93),38+i*2,-6,i%2?blue:white,i%3?'peony':'palm',.84+i*.03]),
  Array.from({length:8},(_,i):Cue=>[1+Math.floor(i/2)*3+i%2*.3,(i%2?1:-1)*(34-i*3),47+i*2,3,gold,'willow',1.08+i*.05]),
  Array.from({length:16},(_,i):Cue=>[1+Math.floor(i/4)*2.85+i%4*.43,(i%4-1.5)*19,42+Math.sin(i)*10,-3,[red,white,green,blue][i%4],i%2?'palm':'chrysanthemum',.98]),
  [...cues.slice(0,7),...Array.from({length:10},(_,i):Cue=>[8+i*.27,((i*3)%10-4.5)*7,44+i*2,1,i%2?white:blue,'peony',1.05]),
    [10.9,-24,54,-5,gold,'willow',1.3],[10.9,24,54,-5,gold,'willow',1.3],[10.9,0,68,0,gold,'willow',1.54]]
]

// Lower, staggered neighbourhood shells under the main skyline.
for(const [i,act] of acts.entries()){
  for(let j=0;j<4;j++)act.push([1.85+j*3.3+i*.12,(j%2?1:-1)*(11+i*3),21+(j*7+i)%10,12,[gold,red,green,white][j],'peony',.43])
  act.sort((a,b)=>a[0]-b[0])
}

// The midnight show opens with the year, plays the rehearsal's acts between
// larger ones and ends on the year again. Volleys stay half a second apart:
// more shells at once, but no faster flicker and no denser thunder.
const sky=0x3f86ff,sun=0xffd21f
const volleys=(n:number,from:number,step:number,shells:(i:number)=>[x:number,y:number,colour:number,shape:Shape,scale:number][])=>
  Array.from({length:n},(_,i)=>shells(i).map(([x,y,...rest],j):Cue=>[from+i*step+j*.05,x,y,j%2?-6:2,...rest])).flat()
const opening:Cue[]=[
  [1.7,0,37,0,white,'year',1],
  ...volleys(3,5.8,1.7,i=>[[-25+i*4,48+i*4,gold,'chrysanthemum',1.45],[25-i*4,48+i*4,gold,'chrysanthemum',1.45]])
]
const flag=volleys(8,1.3,1.25,i=>[[-26+i*7.4,57,sky,'peony',1.35],[26-i*7.4,36,sun,'peony',1.25]])
const giants=volleys(5,1.4,2.3,i=>[[[-17,19,-6,8,0][i],52+i*2,[gold,red,blue,green,gold][i],i%4?'chrysanthemum':'willow',2.1+i*.08]])
const fans=volleys(9,1.3,1.1,i=>[[-31,40+i%3*7,i%2?red:white,'palm',1.2],[0,56-i%3*6,i%2?white:green,'palm',1.2],[31,40+i%3*7,i%2?red:white,'palm',1.2]])
const rise=volleys(11,1.2,.9,i=>[[-20-i%3*6,38+i*1.7,[red,sky,green][i%3],'peony',1.15+i*.03],[20+i%3*6,38+i*1.7,[sun,white,sky][i%3],'peony',1.15+i*.03]])
const finale:Cue[]=[
  ...volleys(9,1.2,.75,i=>[[-30+i%3*7,42+i*2,[red,sky,sun][i%3],'chrysanthemum',1.4],[30-i%3*7,42+i*2,[sun,green,white][i%3],'chrysanthemum',1.4]]),
  ...volleys(1,8.6,1,()=>[[-29,56,gold,'willow',1.9],[29,56,gold,'willow',1.9],[0,68,gold,'willow',2.2]]),
  [9.3,0,35,6,white,'year',1]
]
const midnight=[opening,...acts.slice(0,3),flag,acts[3],giants,fans,acts[4],rise,volleys(6,1.3,1.7,i=>[[-24+i*3,54,gold,'willow',1.6],[24-i*3,54,gold,'willow',1.6]]),finale]
export const actLength=15
export const scores:Record<Gala['kind'],Cue[][]>={rehearsal:acts,midnight}

// The four digits of 2027 as strokes in a unit box, traced by evenly set embers.
const zero=Array.from({length:17},(_,i)=>[.5+.5*Math.sin(i*Math.PI/8),.5+.5*Math.cos(i*Math.PI/8)])
const two=[[0,.76],[.12,.93],[.34,1],[.66,1],[.88,.93],[1,.76],[.97,.58],[.8,.42],[0,0],[1,0]]
const digits=[two,zero,two,[[0,1],[1,1],[.32,0]]]
function yearPoints(){
  const wide=6.6,high=14,gap=2.7,points:[number,number][]=[]
  for(const [n,path] of digits.entries()){
    const left=n*(wide+gap)-(4*wide+3*gap)/2
    let carry=0
    for(let i=1;i<path.length;i++){
      const [ax,ay]=path[i-1],[bx,by]=path[i],l=Math.hypot((bx-ax)*wide,(by-ay)*high)
      for(;carry<l;carry+=.6){
        const t=carry/l
        points.push([left+(ax+(bx-ax)*t)*wide,(ay+(by-ay)*t-.5)*high])
      }
      carry-=l
    }
  }
  return points
}

// Linear drag applies to gravity and wind too. D is integrated velocity
// decay, so the trajectory approaches terminal speed instead of free fall.
const curve=`
vec3 arc(vec3 origin,vec3 v,float t,float drag,float gravity){
  float d=(1.-exp(-drag*t))/drag;
  return origin+v*d+vec3(1.,-2.*gravity,.54)*((t-d)/drag);
}`

// An entire continuous ribbon per ember. The vertex shader samples its flight
// at successive ages, so the arc bends and thins without dotted copies.
function trails(cues:Cue[]){
  const geometry=new T.InstancedBufferGeometry(),strip:number[]=[],index:number[]=[]
  const sections=6
  for(let i=0;i<=sections;i++){
    const t=i===0?0:i===1?.032:(i-1)/(sections-1)
    strip.push(-1,t,0,1,t,0)
    if(i<sections){const a=i*2;index.push(a,a+1,a+2,a+1,a+3,a+2)}
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(strip,3))
  geometry.setIndex(index)
  const origins:number[]=[],velocities:number[]=[],inks:number[]=[],times:number[]=[],burns:number[]=[]
  for(const [i,[at,x,y,z,colour,shape,scale]] of cues.entries()){
    const rnd=random(307+i),ink=new T.Color(colour),cream=new T.Color(white)
    const add=(ox:number,oy:number,oz:number,vx:number,vy:number,vz:number,c:T.Color,start:number,life:number,
      width:number,tail:number,drag:number,gravity:number,core:number,seed:number)=>{
      origins.push(ox,oy,oz);velocities.push(vx,vy,vz);inks.push(c.r,c.g,c.b)
      times.push(start,life,width,tail);burns.push(drag,gravity,core,seed)
    }
    const launch=(i%3-1)*23+x*.22,climb=Math.min(at,1.24),k=.42,travel=(1-Math.exp(-k*climb))/k
    const fall=(climb-travel)/k,vx=(x-launch-fall)/travel,vy=(y-1+5.4*fall)/travel,vz=-.54*fall/travel
    add(launch,1,z,vx,vy,vz,new T.Color(0xffa95e),
      at-climb,climb,1.42,.49,k,2.7,1.95,rnd())
    for(let j=0;j<21;j++){
      const t=rnd()*climb,reach=(1-Math.exp(-k*t))/k
      const drift=(t-reach)/k
      add(launch+vx*reach+drift,1+vy*reach-5.4*drift,z+vz*reach+.54*drift,
        (rnd()-.5)*4,2+rnd()*9,(rnd()-.5)*4,cream,at-climb+t,.26+rnd()*.5,.25+rnd()*.3,.12,2.1,6,.56,rnd())
    }
    if(shape==='year'){
      // Strong drag halts each ember on its stroke, weak gravity lets the sign hang.
      // The sectors look inward, so left and right swap.
      const drag=3.4
      for(const [px,py] of yearPoints())for(const k of [0,1])
        add(x,y,z,(-px*scale+(rnd()-.5)*.22)*drag,(py*scale+(rnd()-.5)*.22)*drag,(rnd()-.5)*2,ink.clone().lerp(new T.Color(gold),.45+k*.5),at,5.2+rnd()*.4,.8+k*.5,.1,drag,.45,1.7-k*.8,rnd())
      continue
    }
    const palm=shape==='palm',willow=shape==='willow',peony=shape==='peony'
    const count=Math.round((palm?74:willow?178:peony?143:168)*(scale>1.55?1.35:1))
    for(let j=0;j<count;j++){
      const h=1-2*((j+rnd()*.88)/count),r=Math.sqrt(Math.max(0,1-h*h))
      let angle=j*2.399963+rnd()*.36
      if(palm)angle=Math.floor(angle*1.55)/1.55+(rnd()-.5)*.18
      const reach=scale*(palm?29:willow?22:28)*(.48+.34*rnd()+.32*rnd())
      const tick=at+rnd()*.10
      const life=(willow?3.02:palm?1.78:1.13)+rnd()*(willow?1.12:.84)
      const tint=ink.clone().lerp(cream,rnd()**3*.53)
      const tail=(willow?.93:palm?.52:peony?.16:.37)*(.60+rnd()*.56)
      const velocity=[Math.cos(angle)*r*reach,(palm?h*.57+.28:h)*reach,Math.sin(angle)*r*reach]
      const drag=(willow?.87:1.32)+rnd()*.37,gravity=willow?3.7:4.9
      add(x,y,z,velocity[0],velocity[1],velocity[2],tint,tick,life,.24+rnd()*.48,tail,drag,gravity,.64+rnd()*.81,rnd())
      // A few hot fragments break away independently along the cooling arc.
      if(rnd()<.4){
        const t=.17+rnd()*.49,d=(1-Math.exp(-drag*t))/drag
        const drift=(t-d)/drag,carry=1-drag*d
        add(x+velocity[0]*d+drift,y+velocity[1]*d-2*gravity*drift,z+velocity[2]*d+.54*drift,
          velocity[0]*carry+d+(rnd()-.5)*8,velocity[1]*carry-2*gravity*d,velocity[2]*carry+.54*d+(rnd()-.5)*8,
          cream,tick+t,.34+rnd()*.64,.28+rnd()*.3,.12,2.6,5.4,.50+rnd()*.61,rnd())
      }
    }
  }
  for(const [name,data,size] of [['origin',origins,3],['velocity',velocities,3],['ink',inks,3],['timing',times,4],['burn',burns,4]] as const)
    geometry.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(data),size))
  geometry.instanceCount=origins.length/3
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,35,0),108)
  return geometry
}

function smoke(cues:Cue[]){
  const geometry=new T.BufferGeometry(),positions:number[]=[],velocities:number[]=[],times:number[]=[],tints:number[]=[]
  for(const [i,[at,x,y,z,colour]] of cues.entries()){
    const rnd=random(880+i),tint=new T.Color(colour)
    for(let j=0;j<25;j++){
      const angle=rnd()*Math.PI*2,r=2+rnd()*14
      positions.push(x+(rnd()-.5)*2,y+(rnd()-.5)*2,z+(rnd()-.5)*2)
      velocities.push(Math.cos(angle)*r,(rnd()-.38)*r,Math.sin(angle)*r)
      times.push(at+rnd()*.22,2.8+rnd()*2.8,8+rnd()*17,rnd())
      tints.push(tint.r,tint.g,tint.b)
    }
    // Very short hot gas at the point where the shell opens.
    positions.push(x,y,z);velocities.push(0,0,0);times.push(at,.22,18,-1);tints.push(tint.r,tint.g,tint.b)
  }
  for(const [name,data,size] of [['position',positions,3],['velocity',velocities,3],['timing',times,4],['ink',tints,3]] as const)
    geometry.setAttribute(name,new T.Float32BufferAttribute(data,size))
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,35,0),108)
  return geometry
}

/** One bang for a volley: a bigger show, not a louder one. */
const volleyBangs=(times:number[])=>times.reduce<number[]>((kept,at)=>{
  if(!kept.length||at-kept[kept.length-1]>=.8)kept.push(at)
  return kept
},[])

export function fireworkScene(){
  const sky=new T.Group()
  sky.name='Festival fireworks'
  sky.visible=false
  const build=(score:Cue[])=>{
    const built={score,streaks:trails(score),clouds:smoke(score),colours:score.map(c=>new T.Color(c[4]))}
    // The giants reach past the sphere of the everyday show.
    if(score.some(c=>c[6]>1.55))for(const g of [built.streaks,built.clouds])g.boundingSphere!.set(new T.Vector3(0,48,0),135)
    return built
  }
  const manual=build(cues),{streaks,clouds}=manual
  let current=manual
  const programmes=new Map<Cue[],typeof manual>()
  const programmeOf=(score:Cue[])=>{
    let built=programmes.get(score)
    if(!built)programmes.set(score,built=build(score))
    return built
  }
  /** Builds one missing act per call, so the countdown never stutters. */
  const preload=(kind:Gala['kind'])=>{
    const missing=scores[kind].find(score=>!programmes.has(score))
    if(missing)programmeOf(missing)
    return !missing
  }
  const thunder=(score:Cue[][])=>score.flatMap((act,i)=>act.map(c=>i*actLength+c[0]+.48))
  let facing=0,turned:Cue[]|undefined
  const layers:{smokeLayer:T.Points;embers:T.Mesh}[]=[]
  const source={value:new T.Vector3()},radiance={value:new T.Color()}
  const clock={value:0},viewSize={value:new T.Vector2()},night={value:1},soft={value:1}
  const viewport=new T.Vector4()
  let age=0
  const pulse={colour:new T.Color(),strength:0}
  const streakMaterial=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{clock,viewSize,night},
    vertexShader:`
      attribute vec3 origin,velocity,ink;
      attribute vec4 timing,burn;
      uniform float clock,night;
      uniform vec2 viewSize;
      varying vec3 colour;
      varying vec2 band;
      varying float emission,glint;
      ${curve}
      void main(){
        float age=clock-timing.x;
        colour=ink;band=position.xy;emission=0.;glint=0.;
        if(age<0. || age>=timing.y){gl_Position=vec4(2.,2.,2.,1.);return;}
        float t=max(0.,age-position.y*timing.w);
        vec3 tip=arc(origin,velocity,t,burn.x,burn.y);
        vec3 old=arc(origin,velocity,t-.014,burn.x,burn.y);
        vec4 eye=modelViewMatrix*vec4(tip,1.);
        vec4 clip=projectionMatrix*eye;
        vec4 prev=projectionMatrix*modelViewMatrix*vec4(old,1.);
        if(clip.w<=0.||prev.w<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec2 along=(clip.xy/clip.w-prev.xy/prev.w)*viewSize;
        // An ember of the year stands still: give its spark a short tail of its own.
        float still=step(3.,burn.x)*smoothstep(.2,.7,t);
        along=mix(along,vec2(0.,1.),still);
        vec2 across=vec2(-along.y,along.x)/max(.01,length(along));
        float width=max(1.15,timing.z*viewSize.y*3.0/clip.w);
        width*=mix(1.,.16,pow(position.y,.72))*mix(.18,1.,smoothstep(0.,.032,position.y));
        clip.xy+=across*position.x*width*clip.w*2./viewSize;
        clip.y-=still*(position.y-.3)*timing.z*8.;
        gl_Position=clip;
        float warm=clamp(t/timing.y,0.,1.);
        float shimmer=.83+.17*sin(t*(30.+16.*burn.w)+burn.w*138.);
        emission=burn.z*shimmer*(1.-smoothstep(.27,1.,age/timing.y))*(1.-pow(position.y,.68))*(.82+.25*night);
        float breakup=.55+.45*sin(78.*t+burn.w*84.+sin(31.*t+burn.w)*5.);
        emission*=mix(1.,breakup,smoothstep(.06,.58,position.y)*smoothstep(.1,.75,warm+.32));
        glint=pow(max(0.,sin(t*(41.+burn.w*23.)+burn.w*117.)),9.)*smoothstep(.21,.9,warm);
        colour=mix(ink,vec3(1.,.26,.065),clamp(.56*warm*warm+.58*position.y,0.,1.));
      }`,
    fragmentShader:`
      varying vec3 colour;
      varying vec2 band;
      varying float emission,glint;
      void main(){
        float r=abs(band.x);
        float width=(exp(-8.*r*r)+.095*exp(-1.75*r*r))*(1.-smoothstep(.67,1.,r));
        float white=exp(-22.*r*r)*(1.-smoothstep(.0,.58,band.y));
        gl_FragColor=vec4(mix(colour,vec3(1.,.86,.63),white*.44)*(2.4+2.6*glint*white),emission*width);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const smokeMaterial=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock,viewSize,night,soft,source,radiance},
    vertexShader:`
      attribute vec3 velocity,ink;
      attribute vec4 timing;
      uniform float clock,night,soft;
      uniform vec3 source,radiance;
      uniform vec2 viewSize;
      varying vec4 haze;
      varying vec2 grain;
      ${curve}
      void main(){
        float t=clock-timing.x;
        haze=vec4(0.);grain=vec2(timing.w,t);
        if(t<0. || t>=timing.y){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
        bool flash=timing.w<0.;
        vec3 at=flash?position:arc(position,velocity,t,2.2,-.38)+vec3(t*2.3,0.,t*.7);
        vec4 eye=modelViewMatrix*vec4(at,1.);
        gl_Position=projectionMatrix*eye;
        float size=timing.z*(flash?(1.+t*3.):(.38+t*.37));
        gl_PointSize=clamp(size*viewSize.y*abs(projectionMatrix[1][1])*.42/max(1.,-eye.z),1.,110.);
        float rise=smoothstep(0.,.26,t),fade=1.-smoothstep(.21,1.,t/timing.y);
        vec3 dusk=mix(vec3(.31,.35,.43),vec3(.065,.077,.105),night);
        dusk+=radiance*exp(-distance(at,source)*.047);
        haze=flash?vec4(mix(ink,vec3(1.),.81)*2.4,soft*exp(-18.*t)*.74):
          vec4(mix(dusk,ink*.54,exp(-3.*t)*.58),rise*fade*(.105+.066*timing.w));
      }`,
    fragmentShader:`
      varying vec4 haze;
      varying vec2 grain;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float r=dot(uv,uv);
        if(r>=1.)discard;
        float curl=1.;
        if(grain.x>=0.){
          vec2 p=uv*9.+grain.x*21.+grain.y*.71;
          curl=.60+.40*sin(p.x+cos(p.y*1.29))*sin(p.y+sin(p.x*.73));
        }
        gl_FragColor=vec4(haze.rgb,haze.a*curl*exp(-3.2*r)*(1.-r));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  for(const [i,offset] of [0,.25,.38,.13,.33,.19].entries()){
    const angle=i*Math.PI/3,sector=new T.Group()
    sector.position.set(Math.sin(angle)*560,-47,Math.cos(angle)*560)
    sector.rotation.y=angle
    sector.scale.set(i%2?9.1:8.5,6.9,7.6)
    const smokeLayer=new T.Points(clouds,smokeMaterial),embers=new T.Mesh(streaks,streakMaterial)
    const setClock=(renderer:T.WebGLRenderer,material:T.ShaderMaterial)=>{
      renderer.getCurrentViewport(viewport)
      viewSize.value.set(Math.max(1,viewport.z),Math.max(1,viewport.w))
      clock.value=age-offset*(1.+.58*Math.sin(age*.47))
      material.uniformsNeedUpdate=true
    }
    smokeLayer.renderOrder=4;embers.renderOrder=5
    smokeLayer.onBeforeRender=renderer=>setClock(renderer,smokeMaterial)
    embers.onBeforeRender=renderer=>setClock(renderer,streakMaterial)
    layers.push({smokeLayer,embers})
    sector.add(smokeLayer,embers);sky.add(sector)
  }
  return {sky,preload,galaBursts:{rehearsal:thunder(acts),midnight:volleyBangs(thunder(midnight))},bursts:cues.map(([time])=>time+.48),frame(seconds:number,eye:T.Vector3,daylight=.5,calm=false,gala?:Gala['kind'],flashScale=1,view=0){
    const score=gala&&scores[gala],part=score?Math.min(score.length-1,Math.max(0,Math.floor(seconds/actLength))):0
    age=seconds-part*actLength
    const programme=score?programmeOf(score[part]):manual
    if(current!==programme){
      current=programme
      for(const {embers,smokeLayer} of layers){
        embers.geometry=current.streaks
        smokeLayer.geometry=current.clouds
      }
    }
    // The year is written for the way each player looks when its act begins.
    if(turned!==programme.score){
      turned=programme.score
      facing=turned.some(c=>c[5]==='year')?view:part*.41
    }
    sky.rotation.y=facing
    sky.position.copy(eye)
    night.value=1-daylight
    soft.value=calm?.23:1
    pulse.strength=0
    const light=skyGlow.shellLight.value
    light.w=0
    radiance.value.setRGB(0,0,0)
    for(const [i,[at,x,y,z,,shape,scale]] of current.score.entries()){
      const t=age-at
      if(t<0||t>3.8)continue
      const colour=current.colours[i]
      const power=Math.min(1,t/.14)*Math.exp(-t*(shape==='willow'?.77:1.45))*soft.value*(1-daylight*.8)
      if(power>light.w){
        light.set(colour.r,colour.g,colour.b,power)
        const h=y*6.9-47,depth=560+z*7.6
        skyGlow.shellArc.value.set(sky.rotation.y+Math.atan2(x*8.8,depth),h/Math.hypot(x*8.8,depth,h),.2*scale*(1-Math.exp(-1.55*t)),0)
      }
      if(t>.9)continue
      const rise=Math.min(1,t/(calm?.32:.075))
      const glow=rise*Math.exp(-t*(calm?3.6:6.4))*(1-daylight*.9)*soft.value
      if(glow>pulse.strength){
        pulse.strength=glow
        pulse.colour.copy(colour)
        source.value.set(x,y,z)
        radiance.value.copy(colour).multiplyScalar(glow*4)
      }
    }
    light.w*=flashScale
    pulse.strength*=flashScale
    return pulse
  }}
}
