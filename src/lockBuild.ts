import * as T from 'three'
import {stampBeam,stampBox,type HesMaterials} from './dniproHesDetails.ts'
import type {World} from './geography.ts'
import {Batch} from './street.ts'
import {archHalf,archStation,archTop,chamberHalf,control,gantries,gateHall,lockPoint,lowerRoad,newLock,oldHeads,oldLock,
  guideWalls,oldTowers,portal,quayHalf,upperGate,type GuideWall,type LockAxis} from './lockPlan.ts'

const pale=0xe9e4d8,limestone=0xd3c6a8,wall=0xa3a29c,coping=0xbfbdb6,rust=0x7a4334,gate=0x7d4a38,yellow=0xd9a62b
const seasoned=0x8d8b84,scrub=0x6d7247,window=0x3a4852
const cyl=new T.CylinderGeometry(.5,.5,1,10)

class LockFrame {
  readonly lock:Pick<LockAxis,'from'|'u'|'v'|'quays'>
  readonly batch:Batch
  readonly yaw:number
  constructor(lock:Pick<LockAxis,'from'|'u'|'v'|'quays'>,batch:Batch){this.lock=lock;this.batch=batch;this.yaw=-Math.atan2(lock.v,lock.u)}
  /** A block between two heights, `long` metres along the lock and `wide` across it. */
  block(m:T.Material,s:number,t:number,bottom:number,top:number,long:number,wide:number,color:number,geo?:T.BufferGeometry){
    const [x,z]=lockPoint(this.lock,s,t)
    stampBox(this.batch,m,x,(bottom+top)/2,z,long,top-bottom,wide,this.yaw,color,geo)
  }
  beam(m:T.Material,a:[number,number,number],b:[number,number,number],size:number,color:number){
    const [x,z]=lockPoint(this.lock,a[0],a[1]),[u,v]=lockPoint(this.lock,b[0],b[1])
    stampBeam(this.batch,m,[x,a[2],z],[u,b[2],v],size,size,color)
  }
}

function quays(f:LockFrame,mats:HesMaterials,tint:number){
  const {lock}=f,width=quayHalf-chamberHalf
  for(const [start,end,top] of lock.quays)for(const side of [-1,1]){
    const s=(start+end)/2,long=end-start
    f.block(mats.concrete,s,side*(chamberHalf+width/2),13,top+.1,long,width,tint)
    // A kerb along the drop.
    f.block(mats.concrete,s,side*(chamberHalf+.28),top+.1,top+.42,long,.5,coping)
  }
}

function railings(f:LockFrame,mats:HesMaterials,color:number,breaks:readonly (readonly [number,number])[]){
  for(const [start,end,top] of f.lock.quays)for(const side of [-1,1]){
    const t=side*(chamberHalf+.28)
    for(let s=start+.4;s<end-.5;s+=3){
      const to=Math.min(end-.4,s+3)
      if(breaks.some(([a,b])=>to>a&&s<b))continue
      f.block(mats.iron,s,t,top+.4,top+1.42,.06,.06,color)
      for(const h of [.9,1.4])f.block(mats.iron,(s+to)/2,t,top+h-.025,top+h+.025,to-s,.05,color)
    }
    // Rail across the step to the lower terrace.
    for(const h of [.6,1.15])f.block(mats.iron,end-.2,side*(chamberHalf+quayHalf)/2,top+h-.025,top+h+.025,.05,quayHalf-chamberHalf-.6,color)
    for(let t=chamberHalf+.6;t<quayHalf;t+=2.85)f.block(mats.iron,end-.2,side*t,top,top+1.17,.06,.06,color)
  }
}

// Two leaves meet at a shallow point that faces the higher water.
function mitre(f:LockFrame,m:T.Material,s:number,bottom:number,top:number,color:number,ribs:number,open=0){
  for(const side of [-1,1]){
    const hinge:[number,number]=[s,side*chamberHalf],meet:[number,number]=open?[s+7,side*(chamberHalf-1)]:[s-3,side*.06]
    const leaf=(low:number,high:number,thick:number,tint:number,shift=0)=>{
      const [x,z]=lockPoint(f.lock,(hinge[0]+meet[0])/2+shift,(hinge[1]+meet[1])/2)
      const long=Math.hypot(meet[0]-hinge[0],meet[1]-hinge[1])
      const turn=Math.atan2(meet[1]-hinge[1],meet[0]-hinge[0])
      stampBox(f.batch,m,x,(low+high)/2,z,long,high-low,thick,f.yaw-turn,tint)
    }
    leaf(bottom,top,.5,color)
    for(let i=0;i<=ribs;i++){
      const y=bottom+(top-bottom)*i/ribs
      leaf(y-.13,y+.13,1.05,color,.12)
    }
  }
}

function lens(half:number,long:number,scale:number){
  // Two flat arcs with blunt ends, like the plan on the satellite image.
  const ring:[number,number][]=[]
  for(const side of [1,-1])for(let i=0;i<=20;i++){
    const a=side*(i/10-1),b=side*half*Math.max(.16,(1-a*a)**.7)
    ring.push([b*scale,a*long*scale])
  }
  return ring
}

function lensSlab(f:LockFrame,mat:T.Material,scale:number,bottom:number,top:number,color:number){
  const shape=new T.Shape(lens(control.halfS,control.halfT,scale).map(([a,b])=>new T.Vector2(a,-b)))
  const geo=new T.ExtrudeGeometry(shape,{depth:top-bottom,bevelEnabled:false})
  geo.rotateX(-Math.PI/2)
  const [x,z]=lockPoint(f.lock,control.s,control.t)
  stampBox(f.batch,mat,x,bottom,z,1,1,1,f.yaw,color,geo)
}

function controlTower(f:LockFrame,mats:HesMaterials,base:number){
  const floor=base+4.6,head=floor+15.5
  lensSlab(f,mats.glass,.86,base,floor,0x1c252b)
  lensSlab(f,mats.concrete,1.03,floor,floor+1.5,limestone)
  lensSlab(f,mats.glass,.95,floor+1.5,head-3.2,window)
  lensSlab(f,mats.concrete,1.03,head-3.2,head,limestone)
  const ring=lens(control.halfS,control.halfT,1)
  const at=(k:number,out:number):[number,number]=>{
    const [a,b]=ring[k%ring.length],len=Math.hypot(a/control.halfS,b/control.halfT)||1
    return [control.s+a+a/control.halfS/len*out,control.t+b+b/control.halfT/len*out]
  }
  for(let k=0;k<ring.length;k++){
    const i=k%21,[s,t]=at(k,0),next=at(k+1,0)
    if(i===20)continue
    const [x,z]=lockPoint(f.lock,(s+next[0])/2,(t+next[1])/2)
    const long=Math.hypot(next[0]-s,next[1]-t),turn=f.yaw-Math.atan2(next[1]-t,next[0]-s)
    // Blank stone at both ends and in the middle, tall windows between.
    const blank=i<2||i>17||i>7&&i<12
    if(blank)stampBox(f.batch,mats.concrete,x,(floor+head)/2,z,long+.25,head-floor-.4,.8,turn,limestone)
    else{
      for(const h of [5.1,8.7])stampBox(f.batch,mats.darkSteel,x,floor+h,z,long,1,.35,turn,0x30383d)
      for(const p of [[s,t],[(s+next[0])/2,(t+next[1])/2]]){
        const [a,b]=lockPoint(f.lock,p[0],p[1])
        stampBox(f.batch,mats.concrete,a,floor+6.9,b,.34,10.9,.95,turn,limestone)
      }
    }
    const [u,v]=lockPoint(f.lock,(s+next[0])/2,(t+next[1])/2)
    stampBox(f.batch,mats.iron,u,head+1.1,v,long+.1,.08,.08,turn,0x5b5148)
    if(k%2===0)f.block(mats.iron,s,t,head,head+1.1,.08,.08,0x5b5148)
  }
  // Roof mast with its open equipment cage.
  const {s,t}=control
  f.block(mats.iron,s,t,head,head+6,.5,.5,0x6b4a3a)
  f.block(mats.darkSteel,s,t,head+6,head+6.25,4,4,0x4b3a30)
  f.block(mats.darkSteel,s,t,head+9,head+9.2,4,4,0x4b3a30)
  for(const a of [-1.9,0,1.9])for(const b of [-1.9,1.9]){
    f.block(mats.iron,s+a,t+b,head+6,head+9.2,.12,.12,0x5b4336)
    f.block(mats.iron,s+b,t+a,head+6,head+9.2,.12,.12,0x5b4336)
  }
  f.block(mats.iron,s,t,head+6,head+14,.14,.14,0x77706a)
}

function modernLock(f:LockFrame,mats:HesMaterials,headwater:number){
  const top=newLock.quays[0][2]+.1,low=newLock.floors[0][2]
  quays(f,mats,wall)
  // Pour joints and guide slots down the chamber face.
  for(let s=30;s<300;s+=15)for(const side of [-1,1]){
    f.block(mats.concrete,s,side*(chamberHalf-.03),low,top,1.1,.3,0x858075)
    f.block(mats.darkSteel,s,side*(chamberHalf-.12),low,top,.4,.3,0x33302c)
  }
  // Upper head: a high concrete sill, leaking steel leaves on top of it.
  f.block(mats.concrete,(upperGate+10)/2+.5,0,low-1,headwater-6.4,upperGate-9,chamberHalf*2,0x837c70)
  mitre(f,mats.crane,upperGate-1,headwater-6.6,headwater+1.5,gate,8)
  f.block(mats.concrete,upperGate-4,0,headwater-7,headwater-.12,7.4,chamberHalf*2,0x54605a)
  for(const side of [-1,1])f.block(mats.galv,upperGate-1.8,side*chamberHalf/2,headwater+1.5,headwater+1.6,1.1,chamberHalf,0x777a78)
  for(const [s,t,a,b] of gantries){
    const deck=[top+3.4,top+6.8,top+10]
    for(const p of [-a+.2,a-.2])for(const q of [-b+.2,b-.2]){
      f.block(mats.crane,s+p,t+q,top,top+10.6,.42,.42,yellow)
    }
    for(const y of deck){
      f.block(mats.crane,s,t,y-.16,y+.16,a*2+1,b*2+1,yellow)
      for(const q of [-b-.45,b+.45])f.block(mats.crane,s,t+q,y+1,y+1.1,a*2+1,.08,yellow)
    }
    for(const q of [-b+.2,b-.2])for(let i=0;i<3;i++){
      f.beam(mats.crane,[s-a+.2,t+q,top+i*3.4],[s+a-.2,t+q,top+3.4+i*3.4],.18,yellow)
    }
    f.block(mats.crane,s,t,top+10,top+12.2,a*1.5,b*1.5,yellow)
  }
  const [hs,ht,ha,hb]=gateHall
  f.block(mats.concrete,hs,ht,top-1,top+4.8,ha*2,hb*2,0xbab2a1)
  f.block(mats.concrete,hs,ht,top+4.8,top+5.2,ha*2+.7,hb*2+.7,0x77736b)
  for(let t=ht-hb+2;t<ht+hb-1;t+=3)f.block(mats.glass,hs,t,top+1.3,top+3.4,ha*2+.1,1.7,window)
  // Lower head: a deep beam between two abutments. The gate hides behind it.
  const middle=(portal.start+portal.end)/2,long=portal.end-portal.start
  f.block(mats.concrete,middle,0,portal.soffit,top,long,chamberHalf*2+.6,0xb0a797)
  for(const s of [portal.start-.1,portal.end+.1])for(let t=-8;t<=8;t+=2)
    f.block(mats.concrete,s,t,portal.soffit+.6,top-1.8,.5,.55,0xc4bba9)
  for(const s of [portal.start+.2,portal.end-.2])f.block(mats.concrete,s,0,top,top+1,.35,chamberHalf*2,coping)
  f.block(mats.crane,portal.start+1.4,0,portal.soffit-3,portal.soffit+.2,.8,chamberHalf*2-.4,gate)
  controlTower(f,mats,top)
}

function gateTower(f:LockFrame,mats:HesMaterials,s:number,t:number,base:number){
  const half=4,frame=(y:number,h:number,out:number,color=pale)=>f.block(mats.concrete,s,t,y,y+h,(half+out)*2,(half+out)*2,color)
  frame(base-1,1.9,.4,0xb5afa2)
  frame(base+.9,7.2,0)
  frame(base+8.1,.5,.55)
  // Upper storey: an open gallery of square columns around a dark core.
  f.block(mats.glass,s,t,base+8.6,base+11.4,6.2,6.2,window)
  for(let i=0;i<=5;i++)for(const side of [-1,1]){
    const p=-half+.35+i*(half*2-.7)/5
    f.block(mats.concrete,s+p,t+side*(half-.35),base+8.6,base+11.4,.62,.62,pale)
    f.block(mats.concrete,s+side*(half-.35),t+p,base+8.6,base+11.4,.62,.62,pale)
  }
  frame(base+11.4,.8,.45)
  frame(base+12.2,.35,.8,0xd2ccbe)
  for(const side of [-1,1]){
    // One tall window with a panelled surround on each face.
    f.block(mats.glass,s+side*(half+.03),t,base+3.1,base+6.9,.12,1.7,window)
    f.block(mats.glass,s,t+side*(half+.03),base+3.1,base+6.9,1.7,.12,window)
    for(const q of [-1.15,1.15]){
      f.block(mats.concrete,s+side*(half+.1),t+q,base+2.6,base+7.3,.3,.4,pale)
      f.block(mats.concrete,s+q,t+side*(half+.1),base+2.6,base+7.3,.4,.3,pale)
    }
    for(const q of [-2.9,2.9]){
      f.block(mats.glass,s+side*(half+.03),t+q,base+1.8,base+3,.1,.8,window)
      f.block(mats.glass,s+q,t+side*(half+.03),base+1.8,base+3,.8,.1,window)
    }
  }
  // Lantern.
  for(const a of [-1.35,1.35])for(const b of [-1.35,0,1.35]){
    f.block(mats.concrete,s+a,t+b,base+12.5,base+15.1,.45,.45,pale)
    f.block(mats.concrete,s+b,t+a,base+12.5,base+15.1,.45,.45,pale)
  }
  f.block(mats.concrete,s,t,base+15.1,base+15.6,4,4,pale)
  for(const a of [-1.5,1.5])for(const b of [-1.5,1.5])f.block(mats.iron,s+a,t+b,base+15.6,base+17.2,.09,.09,0x8b8a84)
}

function archBridge(f:LockFrame,mats:HesMaterials){
  // The spandrel leaves a flat arch, 18 m wide with a six metre rise.
  const spring=archTop-8.2,rise=6.4
  const shape=new T.Shape([new T.Vector2(-chamberHalf,archTop-.1),new T.Vector2(-chamberHalf,spring)])
  for(let i=1;i<=18;i++){
    const t=-chamberHalf+i
    shape.lineTo(t,spring+rise*Math.sqrt(Math.max(0,1-(t/chamberHalf)**2)))
  }
  shape.lineTo(chamberHalf,archTop-.1)
  const geo=new T.ExtrudeGeometry(shape,{depth:archHalf*2,bevelEnabled:false})
  const [x,z]=lockPoint(oldLock,archStation+archHalf,0)
  // The shape's own axis runs across the lock.
  stampBox(f.batch,mats.concrete,x,0,z,1,1,1,f.yaw-Math.PI/2,0xb9b2a3,geo)
  f.block(mats.concrete,archStation,0,archTop-.15,archTop,archHalf*2,quayHalf*2,0x9a958b)
  for(const side of [-1,1]){
    const s=archStation+side*(archHalf-.2)
    f.block(mats.concrete,s,0,archTop,archTop+.35,.4,chamberHalf*2,coping)
    f.block(mats.concrete,s,0,archTop+1,archTop+1.16,.34,chamberHalf*2,pale)
    for(let t=-chamberHalf+.5;t<chamberHalf;t+=1)f.block(mats.concrete,s,t,archTop+.3,archTop+1.05,.2,.2,pale)
  }
}

function historicLock(f:LockFrame,mats:HesMaterials,headwater:number){
  quays(f,mats,seasoned)
  // Grass has closed over the backfill. Only a strip by the drop stays bare.
  for(const [start,end,top] of oldLock.quays)for(const side of [-1,1]){
    const from=chamberHalf+3.4
    f.block(mats.concrete,(start+end)/2,side*(from+quayHalf)/2,top,top+.16,end-start-1,quayHalf-from-.4,scrub)
  }
  const floors=oldLock.floors,quay=(s:number)=>oldLock.quays.find(([a,b])=>s>=a&&s<b)![2]
  floors.forEach(([start,end,level],i)=>{
    const next=floors[i+1]
    if(!next)return
    // Dry since the 1990s: soil and scrub on the concrete floor.
    f.block(mats.concrete,(start+end)/2-3,0,level-.6,level+.25,end-start+6,chamberHalf*2,scrub)
    // The floor falls to the next chamber in a stepped sill.
    f.block(mats.concrete,end-1,0,next[2]-1,level+.4,13,chamberHalf*2,seasoned)
    for(let k=1;k<5;k++)f.block(mats.concrete,end+5.5+k*1.6,0,next[2]-1,level-k*(level-next[2])/5,1.6,chamberHalf*2,0x7b776c)
    // Cross beams of the filling gallery show through the growth.
    for(let s=start+16;s<end-12;s+=6)f.block(mats.concrete,s,0,level,level+.55,1.1,chamberHalf*2-2,0x8f897c)
  })
  f.block(mats.concrete,32.5,0,floors[0][2]-1,headwater-5,9,chamberHalf*2,seasoned)
  f.block(mats.concrete,31,0,headwater-6,headwater-.12,5.5,chamberHalf*2,0x54605a)
  mitre(f,mats.crane,oldHeads[0]+4.5,headwater-5.2,headwater+1.4,rust,6)
  for(const s of [oldHeads[1],oldHeads[2]]){
    const level=floors.find(([a,b])=>s-1>=a&&s-1<b)![2]
    mitre(f,mats.crane,s+3,level,Math.min(quay(s)-1.2,level+9),rust,7,1)
  }
  // Bare steel portals of the old gate hoists.
  for(const s of oldHeads.slice(0,3)){
    const top=quay(s)+.1
    for(const side of [-1,1]){
      for(const a of [-1.6,1.6])f.block(mats.crane,s+a,side*(chamberHalf+2.2),top,top+4.2,.3,.3,rust)
      f.block(mats.crane,s,side*(chamberHalf+2.2),top+4,top+4.35,3.8,.5,rust)
      f.beam(mats.crane,[s-1.6,side*(chamberHalf+2.2),top],[s+1.6,side*(chamberHalf+2.2),top+4],.18,rust)
    }
  }
  archBridge(f,mats)
  for(const [s,t] of oldTowers)gateTower(f,mats,s,t,quay(s)+.1)
}

// Straight pours of concrete, dark and mossy at the waterline.
function guide(f:LockFrame,fine:LockFrame,wall:GuideWall,mats:HesMaterials){
  const {side,width,quays}=wall,mole=width<9
  for(const [start,end,top] of quays){
    const s=(start+end)/2,long=end-start
    f.block(mats.concrete,s,side*width/2,12.5,top+.1,long,width,seasoned)
    f.block(mats.concrete,s,-side*.04,12.5,15.3,long-.02,.2,0x4b5145)
    f.block(mats.concrete,s,side*.28,top+.1,top+.42,long,.5,coping)
    if(mole)f.block(mats.concrete,s,side*(width-.28),top+.1,top+.42,long,.5,coping)
    // Joints between the pours, and iron ladders down to the water.
    const n=Math.max(1,Math.round(long/12))
    for(let i=1;i<n;i++)f.block(mats.concrete,start+long*i/n,-side*.02,13,top,.16,.16,0x605d56)
    for(let q=start+24;q<end-8;q+=72){
      for(const d of [-.24,.24])fine.block(mats.iron,q+d,-side*.16,13.6,top+.9,.06,.06,rust)
      for(let y=14;y<top;y+=.36)fine.block(mats.iron,q,-side*.16,y,y+.04,.48,.05,rust)
    }
    // Mooring bollards behind the kerb.
    for(let q=start+9;q<end-3;q+=24)fine.block(mats.darkSteel,q,side*1.5,top+.1,top+.62,.46,.46,0x3b3d3b,cyl)
    for(const t of mole?[.28,width-.28]:[.28])for(let q=start+.2;q<end-.3;q+=3){
      const to=Math.min(end-.2,q+3)
      fine.block(mats.iron,q,side*t,top+.4,top+1.42,.06,.06,0x9aa09c)
      for(const h of [.9,1.4])fine.block(mats.iron,(q+to)/2,side*t,top+h-.025,top+h+.025,to-q,.05,0x9aa09c)
    }
    for(const h of [.6,1.15])fine.block(mats.iron,end-.2,side*width/2,top+h-.025,top+h+.025,.05,width-.6,0x9aa09c)
  }
}

/** Both shipping locks at the left bank. Notes: docs/places/dniprohes-locks.md. */
export function buildLocks(w:World,mats:HesMaterials){
  const headwater=w.city.river?.levels[1]??48.5
  const mass=new Batch(),fine=new Batch()
  modernLock(new LockFrame(newLock,mass),mats,headwater)
  historicLock(new LockFrame(oldLock,mass),mats,headwater)
  railings(new LockFrame(newLock,fine),mats,0xc9c5b9,[[portal.start-.5,portal.end+.5],[lowerRoad.s-3.8,lowerRoad.s+3.8]])
  railings(new LockFrame(oldLock,fine),mats,0x9aa09c,[[archStation-archHalf-.5,archStation+archHalf+.5]])
  for(const g of guideWalls)guide(new LockFrame(g,mass),new LockFrame(g,fine),g,mats)
  return {mass:mass.finish(true),fine:fine.finish(false)}
}
