import type {World} from './geography.ts'
import type {Point,Road} from './types.ts'
import type {XYZ} from './bridgePlan.ts'
import type {Beam} from './spanSilhouette.ts'

type Seg={a:Point;u:number;v:number;start:number;len:number;end:number}
export class Spine{
  segments:Seg[]=[]
  length=0
  road:Road
  ends:Point
  constructor(road:Road,ends:Point){
    this.road=road;this.ends=ends
    for(let i=1;i<road.p.length;i++){
      const a=road.p[i-1],b=road.p[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
      if(len<.01)continue
      this.segments.push({a,u:dx/len,v:dz/len,len,start:this.length,end:this.length+len})
      this.length+=len
    }
  }
  top(s:number){return this.ends[0]+(this.ends[1]-this.ends[0])*Math.max(0,Math.min(1,s/this.length))+.15}
  segAt(s:number){
    const i=this.segments.findIndex(e=>s<=e.end)
    return i<0?this.segments.length-1:i
  }
  yaw(s:number){
    const e=this.segments[this.segAt(s)]
    return -Math.atan2(e.v,e.u)
  }
  pos(s:number,t:number,h=0):XYZ{
    const cs=Math.max(0,Math.min(this.length,s))
    const i=this.segAt(cs),e=this.segments[i],d=cs-e.start
    const shift=(o?:Seg)=>o?Math.max(-.45,Math.min(.45,(e.v*o.u-e.u*o.v)/(1+e.u*o.u+e.v*o.v))):0
    const a=shift(this.segments[i-1]),b=shift(this.segments[i+1])
    const along=d+t*(a+(b-a)*d/e.len)
    return [e.a[0]+along*e.u-t*e.v,this.top(cs)+h,e.a[1]+along*e.v+t*e.u]
  }
  distTo(x:number,z:number){
    let best=Infinity,bestS=0,bestT=0
    for(const e of this.segments){
      const dx=x-e.a[0],dz=z-e.a[1],a=dx*e.u+dz*e.v,b=dz*e.u-dx*e.v
      const d=b*b+Math.max(-a,0,a-e.len)**2
      if(d<best){best=d;bestS=e.start+Math.max(0,Math.min(e.len,a));bestT=b}
    }
    return {d:Math.sqrt(best),s:bestS,t:bestT}
  }
}


export function modernPlans(w:World){
  const plans:{spine:Spine;cable:boolean}[]=[]
  for(const id of [890160610,102420750,102420751]){
    const road=w.city.roads.find(r=>r.id===id&&r.bridge)
    const ends=road&&w.bridges.get(road)
    if(road&&ends)plans.push({spine:new Spine(road,ends),cable:id===890160610})
  }
  return plans
}

export function* pierStations(sp:Spine,cable:boolean){
  if(cable){
    for(const s of [10,65,120,495,555,612,sp.length-8])yield {s,heavy:s===495||s===10}
  }else{
    const count=Math.max(4,Math.round(sp.length/89))
    for(let i=0;i<=count;i++){
      const s=i===0?8:i===count?sp.length-8:i*sp.length/count
      yield {s,heavy:i>=3&&i<=count-3}
    }
  }
}

const pylonS=225
export function pylonProfile(sp:Spine){
  const waterBase=14.5-sp.top(pylonS),pylonTop=136
  const footT=sp.road.w*.5+1.75+2.8,summitT=5.4
  const legT=(h:number)=>{
    if(h<=0)return footT+(h/waterBase)*.9
    const u=Math.max(0,Math.min(1,h/pylonTop))
    // Graceful inward lean above deck, converging toward an A/H-portal crown
    return footT-(footT-summitT)*(u*u*(3-2*u)*.82+u*.18)
  }
  return {pylonS,waterBase,pylonTop,footT,legT}
}

export function* stayStations(){
  for(let i=0;i<16;i++){
    const f=i/15
    yield {anchorH:76+f*52,eastS:pylonS+36+f*218,westS:pylonS-30-f*172}
  }
}

export function modernSilhouette(sp:Spine,cable:boolean,height:(x:number,z:number)=>number){
  const parts:Beam[]=[]
  const depth=cable?3.3:3.7
  const add=(p:XYZ,q:XYZ,h:number,width:number,color:number)=>parts.push({p,q,h,width,color})
  for(const {start,end} of sp.segments){
    add(sp.pos(start,0,-depth/2),sp.pos(end,0,-depth/2),depth,sp.road.w+3.5,0x889199)
  }
  for(const {s,heavy} of pierStations(sp,cable)){
    const [x,y,z]=sp.pos(s,0)
    const bottom=height(x,z)-y-2.2
    if(bottom>=-depth-1.2)continue
    add(sp.pos(s,0,bottom),sp.pos(s,0,-depth),heavy?3.6:2.8,sp.road.w*.88,0xb1aea5)
  }
  if(cable){
    const {waterBase,pylonTop,legT}=pylonProfile(sp)
    const levels=[waterBase,0,52,112,pylonTop]
    for(const sign of [-1,1]){
      const leg=(h:number)=>sp.pos(pylonS,sign*legT(h),h)
      for(let i=1;i<levels.length;i++){
        const h=levels[i-1],top=levels[i]
        add(leg(h),leg(top),h<52?4.4:3.3,5.3,0xddd9d0)
      }
    }
    for(const h of [52,112,132])add(sp.pos(pylonS,-legT(h),h),sp.pos(pylonS,legT(h),h),3.6,3.4,0xc4bfb5)
    // One fan represents the paired planes at sub-pixel separation.
    for(const {anchorH,eastS,westS} of stayStations()){
      for(const s of [eastS,westS])add(sp.pos(s,0),sp.pos(pylonS,0,anchorH),.7,.7,0xadb6bd)
    }
  }
  return parts
}
