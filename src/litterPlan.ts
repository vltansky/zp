import {bazaarAisles} from './bazaars.ts'
import {device} from './deviceProfile.ts'
import {decodeCrowns} from './treeSurvey.ts'
import {curbTrade} from './curbPlan.ts'
import {isDrive,random,key,size,within,type Cell,type World} from './geography.ts'
import {terrainStep,terrainY} from './lawnField.ts'
import {frame,kioskSize} from './mapDetail.ts'

// Small rubbish on the pavement. The places it gathers are mapped: booths,
// stops, bins, benches, market aisles, gutters. Every piece is generated.
// Columns: x y z, turn, size, sprite, ground slope along x and z.
export const columns=8
// Sprites in src/litter.ts, by row of four.
const smoker=[0,0,3,2,15],eater=[6,7,10,8,1,2],street=[1,5,11,13,4,12],drinker=[9,8,15,0],yard=[1,14,8,10,13,7]
const sizes=[.2,.17,.1,.1,.24,.22,.11,.2,.24,.16,.15,.34,.4,.36,.34,.2]

const plans=new WeakMap<Cell,Float32Array>()
export const litterOf=(c:Cell)=>plans.get(c)

export function* planLitter(w:World,c:Cell){
  if(plans.has(c))return
  const out:number[]=[],rnd=random(key(c.i,c.j)^0x1177e5),x0=c.i*size,z0=c.j*size
  const pick=(list:number[])=>list[Math.floor(rnd()*list.length)]
  const streets=c.edges.filter(e=>isDrive(e.r)&&!e.r.bridge)
  // Corners of the drawn ground, read once for the many pieces around each.
  const side=size/terrainStep+1,corners=new Float64Array(side*side).fill(NaN)
  let ci=0,cj=0
  const corner=(k:number)=>{
    const i=ci+k%2,j=cj+Math.floor(k/2),n=i+j*side
    if(Number.isNaN(corners[n]))corners[n]=w.height(x0+i*terrainStep,z0+j*terrainStep)
    return corners[n]
  }
  function drop(x:number,z:number,sprite:number,gutter=false){
    const turn=rnd()*6.283,scale=sizes[sprite]*(.82+rnd()*.42)
    if(x<x0||x>=x0+size||z<z0||z>=z0+size)return
    // Traffic sweeps the carriageway clean apart from the gutter.
    if(!gutter)for(const e of streets)if(within(x,z,e.a,e.b,e.r.w/2+.15))return
    if(w.wall(x,z,.12)||w.wet(x,z))return
    // The drawn ground is a 4 m mesh. Sit on it where it rises above the survey.
    ci=Math.floor((x-x0)/terrainStep);cj=Math.floor((z-z0)/terrainStep)
    const mesh=terrainY(x-x0-ci*terrainStep,z-z0-cj*terrainStep,1,corner)
    // A sample straddling a deck edge hits two floors. Shearing a paper
    // scrap across that drop would stretch it several metres into the air.
    const dx=w.ground(x+.25,z)-w.ground(x-.25,z),dz=w.ground(x,z+.25)-w.ground(x,z-.25)
    if(Math.abs(dx)>.5||Math.abs(dz)>.5)return
    out.push(x,Math.max(w.ground(x,z),mesh)+.012,z,turn,scale,sprite,dx,dz)
  }
  // Gaussian-like scatter, denser towards the source.
  function around(x:number,z:number,n:number,reach:number,kinds:number[]){
    for(let i=0;i<n;i++){
      const a=rnd()*6.283,r=reach*rnd()**1.4
      drop(x+Math.cos(a)*r,z+Math.sin(a)*r,pick(kinds))
    }
  }
  let step=0
  for(const d of c.details){
    if(++step%8===0)yield
    const [x,z]=d.p[0]
    if(d.kind==='kiosk'){
      const at=frame(d),{width,depth}=kioskSize(d)
      for(let i=0;i<9;i++)drop(...at((rnd()-.5)*(width+2.4),depth/2+.35+rnd()**1.6*2.6),pick(i%2?smoker:eater))
    }else if(d.kind==='bus_stop'||d.kind==='shelter'){
      const at=frame(d)
      for(let i=0;i<11;i++)drop(...at((rnd()-.5)*7,-.9+rnd()*2.4),pick(i%3?smoker:street))
    }else if(d.kind==='waste_basket')around(x,z,5,1.1,eater)
    else if(d.kind==='waste_disposal')around(x,z,14,2.7,yard)
  }
  for(const item of c.items)if(item.type==='bench')around(...item.p,4,1.5,drinker)
  yield
  // The first dry leaves of August lie under the crowns. A handheld keeps its
  // short list for the rubbish that people drop.
  if(c.crowns&&!device.mobile){
    let tree=0
    for(const [x,z,h,d] of decodeCrowns(c.i,c.j,c.crowns)){
      if(++tree%12===0)yield
      if(h>5)around(x,z,7,d*.52,[11,12,12])
    }
  }
  yield
  for(const s of curbTrade(w,c).stalls)around(s.x,s.z,4,1.6,[11,13,1,14,10])
  for(const line of bazaarAisles(w,[x0+size/2,z0+size/2],size*.75))for(let i=1;i<line.length;i++){
    const [ax,az]=line[i-1],[bx,bz]=line[i],n=Math.hypot(bx-ax,bz-az)/3.4
    if(i%16===0)yield
    for(let k=0;k<n;k++){
      const t=rnd()
      drop(ax+(bx-ax)*t+(rnd()-.5)*2.6,az+(bz-az)*t+(rnd()-.5)*2.6,pick(rnd()<.5?yard:street))
    }
  }
  for(const e of c.edges){
    if(!isDrive(e.r)||e.r.bridge||e.r.w<5.4)continue
    yield
    const u=(e.b[0]-e.a[0])/e.len,v=(e.b[1]-e.a[1])/e.len
    for(const side of [-1,1])for(let s=rnd()*15;s<e.len;s+=(5+rnd()*17)*(device.mobile?1:.45)){
      const o=side*(e.r.w/2-.1-rnd()*.3)
      if(c.edges.some(q=>q!==e&&isDrive(q.r)&&within(e.a[0]+u*s-v*o,e.a[1]+v*s+u*o,q.a,q.b,q.r.w/2-.5)))continue
      drop(e.a[0]+u*s-v*o,e.a[1]+v*s+u*o,pick(rnd()<.6?[11,12,11,13]:street),true)
    }
  }
  // A leaf or a scrap here and there on open squares and lawns.
  if(!device.mobile)for(let i=0;i<280;i++){
    if(i%40===0)yield
    drop(x0+rnd()*size,z0+rnd()*size,pick(rnd()<.62?[11,12,12]:street))
  }
  // Leaves and scraps drift to the rims of footways and to the foot of walls.
  if(!device.mobile){
    for(const e of c.edges){
      if(isDrive(e.r)||e.r.bridge||!['footway','path','pedestrian'].includes(e.r.type))continue
      yield
      const u=(e.b[0]-e.a[0])/e.len,v=(e.b[1]-e.a[1])/e.len
      for(let s=rnd()*6;s<e.len;s+=2+rnd()*7){
        const o=(rnd()<.5?-1:1)*(e.r.w/2-.15+rnd()*.7)
        drop(e.a[0]+u*s-v*o,e.a[1]+v*s+u*o,pick(rnd()<.72?[11,12,12]:street))
      }
    }
    for(const b of c.buildings){
      yield
      for(let i=0;i<b.p.length;i++){
        const [ax,az]=b.p[i],[bx,bz]=b.p[(i+1)%b.p.length],len=Math.hypot(bx-ax,bz-az)
        for(let s=rnd()*7;s<len;s+=3+rnd()*8){
          const o=(rnd()<.5?-1:1)*(.3+rnd()*.5)
          drop(ax+((bx-ax)*s-(bz-az)*o)/len,az+((bz-az)*s+(bx-ax)*o)/len,pick(rnd()<.6?[11,12]:yard))
        }
      }
    }
  }
  plans.set(c,Float32Array.from(out))
}
