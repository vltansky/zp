import type {Cell,World} from './geography.ts'
import type {Batch} from './street.ts'
import type {Elevation,Point} from './types.ts'

interface Terrace {
  origin:Point
  along:Point
  out:Point
  length:number
  width:number
  rise:number
  steps:number
  stone:number
}

const flightFrom=.72,flightTo=5.44,landingEnd=6.9,deckFrom=2.26,stairWidth=2.02
const pearl=0xe0ded3,slab=0xaaa39a

function terrace(origin:Point,end:Point,side:number,width:number,rise:number,steps:number,stone:number):Terrace{
  const length=Math.hypot(end[0]-origin[0],end[1]-origin[1])
  const u=(end[0]-origin[0])/length,v=(end[1]-origin[1])/length
  return {origin,along:[u,v],out:[-v*side,u*side],length:length-.58,width,rise,steps,stone}
}

// The end walls of OSM 680080215 and 49046997 locate the two landings.
// Photos resolve the stairs and rails; tread depth, rise and widths are fitted.
const terraces=[
  terrace([373.63,-264.11],[382.15,-274.66],1,2.39,2.21,13,0x777671),
  terrace([391.2,-251.36],[398.59,-260.97],-1,2.49,2.46,14,0x957f70),
]

const point=(s:Terrace,a:number,d:number):Point=>[
  s.origin[0]+s.along[0]*a+s.out[0]*d,s.origin[1]+s.along[1]*a+s.out[1]*d]
const locate=(s:Terrace,x:number,z:number)=>{
  const dx=x-s.origin[0],dz=z-s.origin[1]
  return {a:dx*s.along[0]+dz*s.along[1],d:dx*s.out[0]+dz*s.out[1]}
}
const siteBand=(x:number,z:number)=>x>371&&x<402&&z> -278&&z< -248
const edge=(s:Terrace)=>s.width+stairWidth
const foot=(s:Terrace,height:Elevation)=>height(...point(s,flightFrom,s.width+stairWidth/2))
const flight=(s:Terrace,a:number)=>s.rise*Math.max(0,Math.min(1,(a-flightFrom)/(flightTo-flightFrom)))

export function metalYardGround(x:number,z:number,base:number,height:Elevation){
  if(!siteBand(x,z))return base
  for(const s of terraces){
    const {a,d}=locate(s,x,z)
    if(d<0||d>edge(s))continue
    if(d<s.width&&a>=deckFrom&&a<=s.length)return Math.max(base,foot(s,height)+s.rise)
    if(d>=s.width&&a>=flightFrom&&a<=landingEnd)return Math.max(base,foot(s,height)+flight(s,a))
  }
  return base
}

type Rail=readonly [a:number,d:number,end:number,far:number,sloping?:boolean]
function railRuns(s:Terrace):Rail[]{
  return [
    [deckFrom,0,deckFrom,s.width],[deckFrom,s.width,flightTo,s.width],
    [flightFrom,edge(s),flightTo,edge(s),true],
    [flightTo,edge(s),landingEnd,edge(s)],
    [landingEnd,edge(s),landingEnd,s.width],
    [landingEnd,s.width,s.length,s.width],[s.length,s.width,s.length,0],
  ]
}

export function metalYardBlocked(x:number,z:number,radius:number){
  if(!siteBand(x,z))return false
  for(const s of terraces){
    const {a,d}=locate(s,x,z)
    if(d< -radius||d>edge(s)+radius||a<flightFrom-radius||a>s.length+radius)continue
    // The deck supports feet. Vehicle hulls stay outside both raised bodies.
    if(radius>=.9&&(d<s.width+radius&&a>=deckFrom-radius||
      d>s.width-radius&&a<=landingEnd+radius))return true
    for(const [u,v,q,w] of railRuns(s)){
      const du=q-u,dv=w-v,t=Math.max(0,Math.min(1,((a-u)*du+(d-v)*dv)/(du*du+dv*dv)))
      if(Math.hypot(a-u-t*du,d-v-t*dv)<radius+.135)return true
    }
  }
  return false
}

export function metalYardTerraces(w:World,c:Cell,batch:Batch,lod:number){
  for(const s of terraces){
    // Own the built stair and all of its balusters as a single streamed unit.
    // The solid and walk surface use absolute coordinates on either side of a seam.
    if(w.near(...s.origin)!==c)continue
    const bottom=foot(s,w.height),top=bottom+s.rise,yaw=-Math.atan2(s.along[1],s.along[0])
    const block=(a:number,d:number,y:number,depth:number,h:number,width:number,color:number)=>{
      const [x,z]=point(s,a,d)
      batch.block(x,y,z,depth,h,width,color,yaw)
    }
    const solid=(a:number,b:number,d:number,width:number,y:number,color:number)=>{
      const lower=Math.min(bottom,w.height(...point(s,a,d)),w.height(...point(s,b,d)))-.36
      block((a+b)/2,d,(y+lower)/2,b-a,y-lower,width,color)
    }
    solid(deckFrom,s.length,s.width/2,s.width,top,s.stone)
    block((deckFrom+s.length)/2,s.width/2,top-.09,s.length-deckFrom+.13,.18,s.width+.11,slab)
    solid(flightTo,landingEnd,s.width+stairWidth/2,stairWidth,top,s.stone)
    const tread=(flightTo-flightFrom)/s.steps
    for(let i=0;i<s.steps;i++){
      const start=flightFrom+i*tread,a=start+tread/2,y=bottom+s.rise*(i+1)/s.steps
      solid(start,start+tread,s.width+stairWidth/2,stairWidth,y,s.stone)
      block(a,s.width+stairWidth/2,y-.032,tread-.013,.064,stairWidth+.06,slab)
    }
    // The nearly horizontal stone courses wrap the retaining wall. The
    // west stair uses cooler stone than the rusticated wall at number 208.
    if(lod<2){
      const joint=s.stone===0x777671?0x595958:0x735f52
      for(let row=0;row<4;row++){
        const y=top-.32-row*.51
        block(deckFrom-.016,s.width/2,y,.031,.019,s.width-.07,joint)
        block((landingEnd+s.length)/2,s.width+.014,y,s.length-landingEnd,.019,.029,joint)
        if(lod===0){
          for(let a=landingEnd+.42+row%2*.44;a<s.length-.12;a+=.88)
            block(a,s.width+.015,y+.255,.022,.49,.03,joint)
          for(let d=.37+row%2*.44;d<s.width-.12;d+=.88)
            block(deckFrom-.017,d,y+.255,.033,.49,.022,joint)
        }
      }
    }
    const junctions=new Set<string>()
    for(const [a,d,b,e,sloping] of railRuns(s)){
      const span=Math.hypot(b-a,e-d),n=Math.ceil(span/(lod===2?.71:.27))
      const sample=(t:number):[number,number,number]=>{
        const s0=a+(b-a)*t,v=d+(e-d)*t,[x,z]=point(s,s0,v)
        return [x,sloping?bottom+flight(s,s0):top,z]
      }
      const beams=(offset:number,height:number,color:number)=>{
        const [x,y,z]=sample(0),[x2,y2,z2]=sample(1)
        batch.rod(x,y+offset,z,x2,y2+offset,z2,height,color,.18)
      }
      beams(.80,.13,pearl)
      beams(.09,.12,pearl)
      for(let i=0;i<=n;i++){
        const t=i/n,u=a+(b-a)*t,v=d+(e-d)*t,[,y]=sample(t)
        const pier=i===0||i===n
        if(pier){
          const junction=`${u.toFixed(3)}/${v.toFixed(3)}`
          if(junctions.has(junction))continue
          junctions.add(junction)
        }
        block(u,v,y+.405,pier?.24:.096,.81,pier?.24:.093,pearl)
        if(!pier&&lod===0)block(u,v,y+.33,.145,.21,.137,pearl)
      }
    }
  }
}
