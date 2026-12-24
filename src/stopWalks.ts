import {distance,isDrive,isRail,nearest,type Cell,type World} from './geography.ts'
import {boardingPoint,waitingPlaces} from './platformAccess.ts'
import {apron,pad,platform} from './platforms.ts'
import {earthShoulder} from './stopPlan.ts'
import {footPaths,publicPath} from './footPaths.ts'
import {looseRoad} from './roadFinish.ts'
import {frame,type MapDetail} from './mapDetail.ts'
import type {Band} from './pavement.ts'

// Use the same permanent obstacles as passenger movement. Transient
// pedestrians, traffic and camera position must never move the pavement.
export function clearFootway(w:World,x:number,z:number,spare=0){
  if(w.wall(x,z,.35+spare)||w.wet(x,z))return false
  for(const e of w.near(x,z).edges){
    if(!isDrive(e.r)&&!isRail(e.r)||e.r.bridge)continue
    const [a,b]=nearest(x,z,e.a,e.b)
    if((x-a)**2+(z-b)**2<(e.r.w*.5+.58+spare)**2)return false
  }
  return true
}

// Use the same static boarding routes for painted paths and overhead supports.
// A short connection can fit entirely inside the apron and have no extra paint.
const cachedSlots=new WeakMap<MapDetail,ReturnType<typeof waitingPlaces>>()
function staticSlots(w:World,s:MapDetail){
  let slots=cachedSlots.get(s)
  if(!slots){
    slots=waitingPlaces(w,boardingPoint(w,s),footPaths(w,s.p[0],18),[],(x,z)=>clearFootway(w,x,z))
    cachedSlots.set(s,slots)
  }
  return slots
}

export function obstructsStopExit(w:World,x:number,z:number){
  for(const s of w.near(x,z).covers){
    if(s.kind!=='bus_stop'||distance(s.p[0],[x,z])>20)continue
    for(const {step} of staticSlots(w,s)){
      for(let e=step.edge;e.access;e=e.access.edge){
        if(distance([x,z],nearest(x,z,e.a,e.b))<.13+.32+.10)return true
      }
    }
  }
  return false
}

// Registered shelters lack passenger slots. Join the back corners
// to a parallel path, keeping the centre clear of the bench and posts.
function shelterLinks(w:World,s:MapDetail){
  const angle=s.angle??0,dx=Math.cos(angle),dz=Math.sin(angle)
  const {width,depth}=apron(s),at=frame(s)
  const out:Band[]=[]
  for(const sign of [-1,1]){
    const a=at(sign*width/2,-depth/2)
    let span=Infinity,link:Band|undefined
    for(const e of w.near(...a).edges){
      if(!publicPath(e.r)||looseRoad(e.r)||e.len<4)continue
      if(Math.abs((e.b[0]-e.a[0])*dx+(e.b[1]-e.a[1])*dz)<.93*e.len)continue
      const b=nearest(...a,e.a,e.b),u=b[0]-a[0],v=b[1]-a[1]
      const gap=u*dz-v*dx-pad.back-e.r.w/2
      if(gap<.2||gap>3||Math.abs(u*dx+v*dz)>.9||distance(a,b)>=span)continue
      const n=Math.ceil(distance(a,b)/.25)
      let clear=true
      for(let i=0;i<=n&&clear;i++)for(const d of [-.68,0,.68]){
        if(!clearFootway(w,a[0]+u*i/n+dx*d,a[1]+v*i/n+dz*d)){clear=false;break}
      }
      if(!clear)continue
      span=distance(a,b)
      link={a,b,width:1.65,ink:e.r.surface==='asphalt'?'#00c02a':'#0022bf',
        finish:e.r.surface==='paving_stones'?'#ff0000':'#000000'}
    }
    if(link)out.push(link)
  }
  return out
}

const byStop=new WeakMap<MapDetail,Band[]>()
const byPage=new WeakMap<Cell,Band[]>()
function links(w:World,s:MapDetail){
  const out:Band[]=[]
  if(s.kind!=='bus_stop'||platform(s.id)||earthShoulder(w,s))return out
  const origin=s.p[0],stop=boardingPoint(w,s)
  const slots=staticSlots(w,s)
  const {width,depth}=apron(s),c=Math.cos(stop.angle),d=Math.sin(stop.angle)
  for(const {step} of slots){
    let e=step.edge
    if(!e.access)continue
    const outside=([x,z]:[number,number])=>{
      const u=Math.abs((x-origin[0])*c+(z-origin[1])*d)
      const v=(z-origin[1])*c-(x-origin[0])*d
      if(v>0&&v<=stop.kerb&&stop.kerb<8&&u<width*.48)return false
      return u>width/2+.55||v< -depth/2-.5||v>depth/2+1.7
    }
    let gap=outside(e.a)
    while(e.access){
      gap ||= outside(e.b)
      e=e.access.edge
    }
    if(!gap||looseRoad(e.r))continue
    const avenue=e.r.footway==='sidewalk'&&w.street(...origin,false,true).edge?.r.name==='Соборний проспект'
    const blocks=avenue||e.r.surface==='paving_stones'
    const ink=e.r.surface==='asphalt'?'#00c02a':'#0022bf'
    const finish=blocks?'#ff0000':'#000000'
    const band=avenue?3.4:s.stop?.shelter?2.18:1.58
    const start=step.edge.a
    // Wide setbacks put the waiting position beyond the old apron.
    // Carry paving back to its front edge instead of leaving an island.
    if(outside(start)){
      const along=(start[0]-origin[0])*c+(start[1]-origin[1])*d
      const a:[number,number]=[origin[0]+along*c-d,origin[1]+along*d+c]
      const span=distance(a,start),n=Math.ceil(span/.18)
      let clear=true
      for(let i=0;i<=n;i++)if(!clearFootway(w,a[0]+(start[0]-a[0])*i/n,a[1]+(start[1]-a[1])*i/n)){
        clear=false;break
      }
      if(clear&&span>.1)out.push({a,b:[...start],width:band,ink,finish})
    }
    for(let edge=step.edge;edge.access;edge=edge.access.edge){
      const {a,b}=edge
      if(distance(a,b)>.01)out.push({a:[...a],b:[...b],width:band,ink,finish})
    }
  }
  // Side-by-side waiting slots share one landing. Unite parallel
  // ribbons only if they run closely alongside one another.
  for(let i=0;i<out.length;i++)for(let j=out.length-1;j>i;j--){
    const p=out[i],q=out[j],a=distance(p.a,q.a),b=distance(p.b,q.b)
    if(p.ink!==q.ink||Math.abs(a-b)>.36||a>p.width+1.28||Math.abs(distance(p.a,p.b)-distance(q.a,q.b))>.5)continue
    if(distance(p.a,q.b)<a||distance(q.a,p.b)<b)continue
    for(const k of [0,1] as const){
      p.a[k]=(p.a[k]+q.a[k])/2
      p.b[k]=(p.b[k]+q.b[k])/2
    }
    p.width+=Math.max(a,b)
    out.splice(j,1)
  }
  return out
}

// Stops are shared between neighbouring pages. Keep a single immutable
// route through the verge at every LOD, including the worker renderer.
export function stopWalks(w:World,c:Cell){
  let bands=byPage.get(c)
  if(!bands){
    bands=[]
    for(const s of c.covers){
      if(s.kind!=='bus_stop'&&s.kind!=='shelter')continue
      if(!byStop.has(s))byStop.set(s,s.kind==='shelter'?shelterLinks(w,s):links(w,s))
      bands.push(...byStop.get(s)!)
    }
    byPage.set(c,bands)
  }
  return bands
}
