import * as T from 'three'
import {nearStem} from './stemClearance.ts'
import {round,dome} from './detailPlay.ts'
import {bazaarAtlas,type Wall} from './bazaarAtlas.ts'
import {bazaars,type Bazaar,type Sign,type Trade} from './bazaarGrounds.ts'
import {hash,mapBlocker,planSteps,type BazaarPlan,type Gate,type Stall} from './bazaarPlan.ts'
import {size,type Cell,type World} from './geography.ts'
import type {Batch,Blocker} from './street.ts'
import type {Point} from './types.ts'

const up=new T.Vector3(0,1,0)
const pitch=.15
// Canopies keep their slope at any width: depth and pitch are baked in.
const canopies=new Map<number,T.BoxGeometry>()
const canopy=(depth:number)=>{
  if(!canopies.has(depth))canopies.set(depth,new T.BoxGeometry(1,.045,depth).rotateX(pitch))
  return canopies.get(depth)!
}
// Striped awnings in the blue, red, green and yellow seen on the 2014–2017
// market photographs, and plain tarpaulins over the older rows.
const stripes:[number,number][]=[[0x1f58b5,0xf2f2ee],[0xc8261e,0xf2f2ee],[0x2f8a3f,0xf2f2ee],[0xe8b81f,0xc8261e],[0x1f58b5,0xe8b81f],[0xd8541c,0xf2f2ee]]
const tarps=[0x2459a6,0x3c7a44,0xb59a6a,0x4b6f8f,0x6d7f3a,0x9a3a2e]
const bodies=[0xd9d6cc,0x9aa7ad,0x6f8fa8,0xc9b98f,0x7d8a6a,0xe6e2d6]
const roofs=[0x5a4436,0x4e9a5b,0x8a8d90,0x5a4436,0x2f5f9e]
const wood=0xa07a4a,steel=0x7c8286,paint=0x2f5f9e
const produce=[0xc8321e,0xb52a22,0x8fb031,0xf08a1c,0xa88a5a,0x9fc06a,0x3f7a2c,0xc79a4f,0x6b1f3a,0xf2d43a,0xd9472b]

const plans=new WeakMap<World,Map<Bazaar,BazaarPlan>>()
function* plan(w:World,b:Bazaar):Generator<void,BazaarPlan>{
  if(!plans.has(w))plans.set(w,new Map())
  const cache=plans.get(w)!
  const known=cache.get(b)
  if(known)return known
  const map=mapBlocker(w.city,b.ground)
  // Mapped kiosks, fences and walls already stand on some grounds.
  const details=(w.city.details??[]).filter(d=>d.p.some(([x,z])=>Math.abs(x-b.ground[0][0])<700&&Math.abs(z-b.ground[0][1])<700))
  const near=(x:number,z:number,r:number)=>details.some(d=>d.p.some(([u,v])=>Math.hypot(u-x,v-z)<r+2.4))
  yield
  // Use the survey across page boundaries before any page renders.
  // At Krytyi the first offset in crownSites puts the trunk 1.4 m east
  // of its measured crown peak to clear the hall approach.
  const shifted=b.id==='kryty'&&nearStem(w,1305.75,116.25,.01)
  const stems=(x:number,z:number,r:number)=>nearStem(w,x,z,r)||
    shifted&&Math.hypot(x-1307.15,z-116.25)<r
  const result=yield* planSteps(b,(x,z,r)=>map(x,z,r)||near(x,z,r)||w.wall(x,z,r),stems)
  cache.set(b,result)
  return result
}
// Aisles of the planned markets within reach, for the pedestrian paths.
// A market joins once a cell on it has been built.
export function bazaarAisles(w:World,[x,z]:Point,radius:number){
  return bazaars.filter((_,i)=>{
    const [l,t,r,d]=extent[i]
    return x>l-radius&&x<r+radius&&z>t-radius&&z<d+radius
  }).flatMap(b=>plans.get(w)?.get(b)?.aisles??[])
}
const extent=bazaars.map(b=>[Math.min(...b.ground.map(p=>p[0])),Math.min(...b.ground.map(p=>p[1])),Math.max(...b.ground.map(p=>p[0])),Math.max(...b.ground.map(p=>p[1]))])

// Local frame of a stall: u along the row, v towards the aisle, y up from
// the ground at the centre.
function frame(batch:Batch,w:World,x0:number,z0:number,angle:number){
  const c=Math.cos(angle),s=Math.sin(angle),y0=w.height(x0,z0),yaw=new T.Quaternion().setFromAxisAngle(up,-angle)
  const at=(u:number,v:number)=>[x0+u*c-v*s,z0+u*s+v*c] as const
  const box=(u:number,y:number,v:number,a:number,h:number,d:number,color:number,geo?:T.BufferGeometry)=>{
    const [x,z]=at(u,v);batch.block(x,y0+y,z,a,h,d,color,-angle,geo)
  }
  const rod=(u:number,y:number,v:number,u2:number,y2:number,v2:number,d:number,color:number)=>{
    const [x,z]=at(u,v),[x2,z2]=at(u2,v2);batch.rod(x,y0+y,z,x2,y0+y2,z2,d,color)
  }
  const plane=(geo:T.BufferGeometry,u:number,y:number,v:number,a:number,h:number,back=false)=>{
    const [x,z]=at(u,v),q=back?yaw.clone().multiply(new T.Quaternion().setFromAxisAngle(up,Math.PI)):yaw
    batch.stamp(geo,bazaarAtlas().material,x,y0+y,z,a,h,1,q,0xffffff)
  }
  return {box,rod,plane,at,y0}
}

export function* drawBazaars(w:World,c:Cell,batch:Batch,blocks:Blocker[],lod:number){
  const x0=c.i*size,z0=c.j*size,mine=(x:number,z:number)=>x>=x0&&x<x0+size&&z>=z0&&z<z0+size
  for(const [i,b] of bazaars.entries()){
    const [l,t,r,d]=extent[i]
    if(r<x0||l>x0+size||d<z0||t>z0+size)continue
    const p=yield* plan(w,b)
    for(const s of p.stalls)if(mine(s.x,s.z)){
      const light=s.style!=='lockup'&&s.style!=='shed',start=blocks.length
      if(light)batch.beginProp?.('stall',s.x,w.height(s.x,s.z),s.z)
      stall(batch,w,b,s,lod,blocks)
      if(light)batch.endProp?.(blocks,start)
    }
    if(p.gate&&mine(p.gate.x,p.gate.z))gate(batch,w,p.gate,lod,blocks)
  }
}

function stall(batch:Batch,w:World,b:Bazaar,s:Stall,lod:number,blocks:Blocker[]){
  const f=frame(batch,w,s.x,s.z,s.angle),{width:a,depth:d,seed}=s,h=(k:number)=>hash(seed+k*7349)
  const half=d/2
  for(const side of [-1,1])blocks.push([...f.at(side*a*.27,0),Math.max(d*.42,a*.22)] as Blocker)
  const [cx,cz]=f.at(0,0)
  batch.shadow(cx,f.y0,cz,a+.3,d+.3,-s.angle)
  if(s.style==='lockup')return lockup(f,b,s,lod,h)
  if(s.style==='umbrella')return umbrella(f,s,lod,h)
  if(s.style==='shed')return shed(f,s,lod,h)
  // Steel trestle counter towards the aisle, crates behind it.
  const top=s.style==='rack'?.75:.86
  f.box(0,top/2,half-.45,a-.1,top,.82,s.trade==='meat'||s.trade==='fish'||s.trade==='dairy'?0xe9e7e0:h(1)<.5?0x8a9094:wood)
  if(lod<2)f.box(0,top+.012,half-.45,a,.024,.9,s.trade==='meat'?0xd9dcd8:h(2)<.5?0xe8e2cf:0x5d7f9e)
  const back=2.48,front=2.12
  if(lod<2)for(const u of [-a/2+.05,a/2-.05]){
    f.box(u,front/2,half-.05,.05,front,.05,steel)
    f.box(u,back/2,-half+.05,.05,back,.05,steel)
  }
  // Canopy: tarpaulin or striped awning on a sloping frame.
  const y=(back+front)/2+.04,geo=canopy(d+.5),striped=h(3)<.62
  const [ground,band]=stripes[Math.floor(h(4)*stripes.length)]
  const cloth=striped?ground:tarps[Math.floor(h(5)*tarps.length)]
  f.box(0,y,0,a+.3,1,1,cloth,geo)
  if(striped&&lod<2){
    const n=Math.max(3,Math.round(a/.5))
    for(let k=1;k<n;k+=2)f.box(-a/2-.15+(k+.5)*(a+.3)/n,y+.012,0,(a+.3)/n,1,1,band,geo)
  }
  if(lod<2){
    f.box(0,front-.12,half+.24,a+.3,.24,.02,striped?band:cloth)
    if(s.sign)f.plane(bazaarAtlas().sign.get(s.sign)!,0,front+.16,half+.26,Math.min(a,2.5),.31)
  }
  if(s.style==='rack'){
    // A flattened carton on the customer side of the rail. Follow local
    // grade rather than the stall centre, with no extra walking blocker.
    if(!lod&&b.fittingPads&&h(18)<.55){
      const v=half+.65,y=w.height(...f.at(0,v))-f.y0
      f.box(0,y+.009,v,.84,.018,.76,0xb79060)
      f.box(0,y+.02,v,.055,.006,.76,0xd1b181)
    }
    return rack(f,s,lod,h)
  }
  if(lod)return
  goods(f,s.trade,a,half-.45,top+.024,h)
  // Spare stock stacked behind the counter.
  for(let k=0;k<2+Math.floor(h(6)*3);k++)f.box(-a/2+.4+k*.55,.18+(k%2)*.36,-half+.4,.5,.34,.38,k%3?wood:0x3f7a3a)
}

function goods(f:ReturnType<typeof frame>,trade:Trade,a:number,v:number,y:number,h:(k:number)=>number){
  const n=Math.max(2,Math.floor((a-.2)/.56))
  const u=(k:number)=>-a/2+.1+(k+.5)*(a-.2)/n
  switch(trade){
    case 'produce':case 'fruit':
      for(let k=0;k<n;k++){
        const tone=produce[Math.floor(h(10+k)*produce.length)]
        f.box(u(k),y+.1,v,.5,.2,.38,h(20+k)<.6?wood:0x3f7a3a)
        f.box(u(k),y+.21,v,.44,.06,.32,tone)
        if(k%2)f.box(u(k),y+.25,v,.2,.14,.2,tone,dome)
      }
      f.box(a/2-.35,y+.05,v+.25,.28,.1,.2,0xf0efe8)
      if(trade==='fruit')for(let k=0;k<4;k++)f.box(-.6+k*.36,.15,v+.75,.34,.3,.3,0x2f5a2a,dome)
      return
    case 'flowers':
      for(let k=0;k<n;k++){
        f.box(u(k),y+.14,v,.24,.28,.24,k%2?0x3a5f8a:0x6d6d6d,round)
        for(let j=0;j<3;j++)f.box(u(k)+(j-1)*.07,y+.42+.05*j,v+(j-1)*.04,.13,.13,.13,[0xd0142c,0xf6f2ea,0xf7c51e,0xe86aa4,0xff7b2e][Math.floor(h(30+k*3+j)*5)],dome)
      }
      return
    case 'meat':case 'fish':case 'dairy':
      for(let k=0;k<n;k++){
        const tone=trade==='meat'?(k%2?0xb8434a:0xd27b78):trade==='fish'?(k%2?0xa9b2b8:0x8c7a5a):(k%2?0xf3efe4:0xe9c24a)
        f.box(u(k),y+.06,v,.42,.1,.34,tone,trade==='dairy'&&k%2===0?round:undefined)
      }
      f.box(a/2-.3,y+.09,v+.28,.26,.16,.2,0xf2f2f0)
      if(trade==='meat')for(let k=0;k<3;k++)f.box(-a/3+k*a/3,1.55,v-.1,.16,.36,.12,0xb04048)
      return
    case 'clothes':case 'secondhand':
      f.plane(bazaarAtlas().wall.get('garments')!,0,1.4,v-.78,a-.2,1.3)
      for(let k=0;k<n;k++)for(let j=0;j<3;j++)f.box(u(k),y+.04+j*.07,v,.42,.06,.32,[0x1f2f5a,0x7a1f2a,0x2b2b2b,0xc9c1ae,0x3f6aa6][Math.floor(h(40+k*3+j)*5)])
      return
    case 'shoes':
      f.plane(bazaarAtlas().wall.get('shoes')!,0,1.35,v-.78,a-.2,1.3)
      for(let k=0;k<n*2;k++)f.box(-a/2+.2+k*(a-.4)/(n*2),y+.05,v+(k%2)*.12,.12,.1,.26,[0x2a1d16,0x141414,0x7a5534,0xe9e6dc][Math.floor(h(50+k)*4)])
      return
    case 'household':
      for(let k=0;k<n;k++)f.box(u(k),y+.13,v,.32,.26,.32,[0x2f8ac8,0xe3442b,0x3aa35a,0xf2c230,0xd9d6cc][Math.floor(h(60+k)*5)],k%2?round:undefined)
      f.box(0,.14,v+.7,.6,.16,.6,0x2f8ac8,round)
      return
    case 'pets':
      for(let k=0;k<n;k++){
        const x=u(k)
        f.box(x,y+.2,v,.46,.4,.36,0xc8ccc8)
        f.box(x,y+.2,v,.4,.34,.3,k%2?0xe7d9b0:0x6f8f3f)
      }
      for(let k=0;k<3;k++)f.box(-.7+k*.7,.3,v+.72,.5,.6,.32,0xd9c79a)
      return
    case 'parts':
      for(let k=0;k<3;k++)for(let j=0;j<3;j++)f.box(-a/2+.4+k*.7,.11+j*.21,v+.75,.6,.2,.6,0x1f1f1f,round)
      for(let k=0;k<n;k++)f.box(u(k),y+.1,v,.36,.2,.3,[0x6a6f73,0x9a3a2e,0x2f5f9e,0xb0a27a][Math.floor(h(70+k)*4)])
  }
}

// Steel lock-up shops: a box, a low-pitched sheet roof, the shutter rolled
// up over the opening by day and a tarpaulin out over the goods.
function lockup(f:ReturnType<typeof frame>,b:Bazaar,s:Stall,lod:number,h:(k:number)=>number){
  const {width:a,depth:d}=s,half=d/2,tall=2.55
  const white=b.id==='kryty'
  const body=white?0xeeeeea:bodies[Math.floor(h(1)*bodies.length)],roof=white?0x1f4fa8:roofs[Math.floor(h(2)*roofs.length)]
  f.box(0,tall/2,-.15,a-.06,tall,d-.3,body)
  f.box(0,tall+.08,-.12,a+.1,.14,d,roof,canopy(d))
  if(lod===2)return
  const closed=h(3)<.22
  if(closed){
    f.plane(bazaarAtlas().wall.get('shutter')!,0,1.12,half-.29,a-.3,2.1)
  }else{
    f.box(0,1.12,half-.32,a-.3,2.1,.04,0x26231f)
    f.box(0,2.3,half-.22,a-.24,.24,.22,0xb5b8b4)
    const wall:Wall|undefined=s.trade==='clothes'||s.trade==='secondhand'?'garments':s.trade==='shoes'?'shoes':undefined
    if(wall)f.plane(bazaarAtlas().wall.get(wall)!,0,1.2,half-.29,a-.4,1.8)
  }
  if(s.sign)f.plane(bazaarAtlas().sign.get(s.sign)!,0,tall-.05,half-.28,a-.2,.36)
  if(closed||lod)return
  f.box(0,2.05,half+.55,a,.035,1.2,tarps[Math.floor(h(4)*tarps.length)],canopy(1.2))
  f.box(0,.4,half+.35,a-.4,.8,.6,0x8a9094)
  goods(f,s.trade,a-.4,half+.35,.8,h)
}

// Tiled masonry counters under a long corrugated shed roof on steel posts,
// brown sheet or yellow translucent panels by row (UNIAN photos, 2020).
const sheets=[0x6e4c35,0xd9b64a,0x8f9396]
function shed(f:ReturnType<typeof frame>,s:Stall,lod:number,h:(k:number)=>number){
  const {width:a,depth:d}=s,half=d/2,c=Math.cos(s.angle),n=Math.sin(s.angle)
  const row=Math.round(Math.abs(s.z*c-s.x*n)/8.6)
  f.box(0,.47,half-.55,a+.15,.94,1,0xe4e2da)
  f.box(0,3.15,0,a+.16,1,1,sheets[Math.floor(hash(row*977+13)*sheets.length)],canopy(d+1.4))
  if(lod===2)return
  f.box(0,.96,half-.5,a+.15,.05,1.1,0xcfccc3)
  f.box(-a/2-.075,1.5,half+.45,.08,2.9,.08,steel)
  f.box(-a/2-.075,1.7,-half+.1,.08,3.3,.08,steel)
  if(lod)return
  goods(f,s.trade,a,half-.55,.985,h)
  for(let k=0;k<1+Math.floor(h(6)*3);k++)f.box(-a/2+.4+k*.55,.18,-half+.45,.5,.34,.38,k%2?wood:0x3f7a3a)
}

// Patio umbrellas over a folding table, often red or blue drinks liveries
// without the brand name.
function umbrella(f:ReturnType<typeof frame>,s:Stall,lod:number,h:(k:number)=>number){
  const tone=[0xc8261e,0x1f58b5,0x2f8a3f,0xe8b81f][Math.floor(h(1)*4)]
  f.box(0,1.15,0,.05,2.3,.05,0xd9d9d4,round)
  f.box(0,2.28,0,2.3,.38,2.3,tone,dome)
  if(lod===2)return
  f.box(0,.72,.25,1.3,.05,.75,0xe6e2d6)
  f.box(0,.36,.25,1.2,.72,.65,0x8a9094)
  if(!lod)goods(f,s.trade,1.3,.25,.745,h)
}

// Hanging rails on a pipe frame under a tarpaulin.
function rack(f:ReturnType<typeof frame>,s:Stall,lod:number,h:(k:number)=>number){
  const {width:a,depth:d}=s
  f.rod(-a/2+.1,1.75,0,a/2-.1,1.75,0,.04,steel)
  if(lod)return
  const n=Math.floor(a/.26)
  for(let k=0;k<n;k++){
    const tone=[0x1f2f5a,0x7a1f2a,0x2b2b2b,0xc9c1ae,0x3f6aa6,0xd95b8b,0x5b3a29,0x8a8f3c][Math.floor(h(80+k)*8)]
    f.box(-a/2+.25+k*(a-.5)/(n-1||1),1.22+h(90+k)*.1,0,.05,.95-h(100+k)*.3,.5,tone)
  }
  f.box(0,.3,d/2-.3,a-.3,.6,.5,0x4b6f8f)
}

function gate(batch:Batch,w:World,g:Gate,lod:number,blocks:Blocker[]){
  const f=frame(batch,w,g.x,g.z,g.angle),half=g.width/2
  for(const side of [-1,1]){
    f.box(side*half,2.45,0,.22,4.9,.22,paint,round)
    blocks.push([...f.at(side*half,0),.2] as Blocker)
  }
  f.box(0,4.72,0,g.width+.5,.16,.2,paint)
  f.box(0,4.06,0,g.width-.1,.1,.12,paint)
  const sign:Sign=g.sign
  f.plane(bazaarAtlas().sign.get(sign)!,0,4.4,.11,g.width-.4,.54)
  f.plane(bazaarAtlas().sign.get(sign)!,0,4.4,-.11,g.width-.4,.54,true)
  if(lod===2)return
  f.box(0,4.4,0,g.width-.3,.6,.2,0xf2f2ee)
}
