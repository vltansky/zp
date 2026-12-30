import {retroId} from '../../retroPlan.ts'
import type {Point} from '../../types.ts'
import type {Barrier,Disc,IslandPlan} from '../plan.ts'

/** Mapped as buildings, but they are yards: nothing to hover over or draw from the air. */
export const openYard=(id:number)=>id===theatreId||id===retroId
export const theatreId=431675663,tavernId=431675257,hangarId=431675045,millId=431675167

// Site frame on the OSM outline of the theatre: u runs south-east along its
// long south-west side, n runs north-east from that side into the yard.
const origin:Point=[1737.07,5583.72]
const end:Point=[1825.68,5657.43]
const length=Math.hypot(end[0]-origin[0],end[1]-origin[1])
const du=(end[0]-origin[0])/length,dv=(end[1]-origin[1])/length
export const at=(u:number,n:number):Point=>[origin[0]+u*du+n*dv,origin[1]+u*dv-n*du]
export const local=(x:number,z:number):Point=>[(x-origin[0])*du+(z-origin[1])*dv,(x-origin[0])*dv-(z-origin[1])*du]
/** Yaw of a Site frame whose +x is u and whose +z is -n. */
export const axis=-Math.atan2(dv,du)

type Span=readonly [Point,Point]
const between=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
/** Side of a fence with one opening, both in metres from `a`. */
const gap=(a:Point,b:Point,from:number,to:number):Span[]=>{
  const l=Math.hypot(b[0]-a[0],b[1]-a[1])
  return [[a,between(a,b,from/l)],[between(a,b,to/l),b]]
}

// Corners of the OSM outline. The strip with round ends reads as the drill
// ground, the rectangle north-east of it as the yard.
const west:Point=[1768.98,5574.09],north:Point=[1800.3,5537.96],east:Point=[1865.83,5591.4],south:Point=[1834.72,5628.11]
const lobe:Point[]=[south,[1840.9,5633.6],[1845.5,5638.93],[1848.45,5646.78],[1848.35,5651.97],[1842.73,5658.19],
  [1838.93,5659.56],[1832.54,5660.03],end,origin,[1734.26,5580.15],[1733.1,5576.52],[1734.21,5571.26],[1737.96,5565.89],
  [1743.13,5562.86],[1750.28,5562.7],[1756.21,5564.38],west]

/** Main gate toward the car park, between two mapped rows of parked cars. */
export const gate={n:50,half:1.75}
export const wicket={n:66,half:1.5}
const [,southN]=local(...south),[,westN]=local(...west)
export const palisade:Span[]=[
  ...gap(south,east,gate.n-southN-gate.half,gate.n-southN+gate.half),
  [east,north],
  ...gap(west,north,wicket.n-westN-wicket.half,wicket.n-westN+wicket.half)
]
// Low rails around the arena. Side three opens to the car park for horses.
const horses=2
export const rails:Span[]=[
  ...lobe.slice(1).flatMap((b,i):Span[]=>i===horses?gap(lobe[i],b,2.1,6.3):[[lobe[i],b]]),
  [west,at(41.6,28)],[at(45.6,28),at(63,28)],[at(66.4,28),south]
]

/** Sand of the riding track: a strip with round ends just inside the rails. */
export const track={from:-8,to:128.4,n:14,half:12.9}

export const stands={rows:4,rise:.42,tread:.8,front:30.6,width:15,at:[33,54.2]}
/** Thatched craft huts along the back palisade, doors to the yard. */
export const huts=[
  {u:36,n:70.6,w:7.6,d:5.4,forge:true},{u:50,n:70.8,w:7,d:5,forge:false},
  {u:63,n:70.6,w:7.4,d:5.2,forge:false},{u:77,n:70.8,w:8.6,d:5.2,forge:false}
]
export const stable={u:24.4,n:47,w:6,l:25,boxes:7}
export const stalls=[72,78,84].map(u=>({u,n:60.5}))
export const tower={u:98.4,n:69.6,half:1.55,deck:7}
export const carts=[{u:57,n:58,yaw:.5},{u:33,n:62.6,yaw:2.2}]
export const hitching=[{u:46,n:49,l:6},{u:46,n:55,l:6}]
export const show={gift:{u:58,n:9.5},jumps:[26,86],stakes:[40,45,50,66,71,76].map(u=>({u,n:19})),butts:[[118,9],[121,14],[118,19]]}
/** The otaman and the guard inside the main gate, off the way in. */
export const troupeStands:readonly Point[]=[[98.6,53.6],[100.6,45.4]]
export const tavern={u:82.1,n:40.4,w:32.4,d:13.87}

const hangarCorner:Point=[1824.23,5554.71],hangarEnd:Point=[1860.31,5580.25]
const hangarLength=Math.hypot(hangarEnd[0]-hangarCorner[0],hangarEnd[1]-hangarCorner[1])
const hx=(hangarEnd[0]-hangarCorner[0])/hangarLength,hz=(hangarEnd[1]-hangarCorner[1])/hangarLength
/** The hangar in its own frame: s along it from the north-west door, t across toward the north-east. */
export const hangar={length:hangarLength,width:19.78,eave:5.4,ridge:7.9,door:2.6,lintel:4.6,yaw:-Math.atan2(hz,hx)}
export const inHangar=(s:number,t:number):Point=>[hangarCorner[0]+s*hx+(t+hangar.width/2)*hz,hangarCorner[1]+s*hz-(t+hangar.width/2)*hx]
export const hangarLocal=(x:number,z:number):Point=>{
  const dx=x-hangarCorner[0],dz=z-hangarCorner[1]
  return [dx*hx+dz*hz,dx*hz-dz*hx-hangar.width/2]
}
// OSM node 7052019451 puts the Chaika in the far south-west half. Its stated
// length is about 18 m and the brigantine is about 20 m in the press.
const [chaikaAt]=hangarLocal(1857.49,5571.05)
export const hulls=[
  {name:'Чайка',s:Math.min(chaikaAt,hangar.length-11.6),t:-5,length:18,beam:3.6,height:2.8,gaps:true},
  {name:'Бригантина',s:22,t:4.7,length:20,beam:5,height:3.4,gaps:false}
]

export const mill={p:[1909.83,5663.88] as Point,w:3.55,d:4.43,yaw:Math.atan2(1907-1910.53,5663.97-5666.62),
  floor:1.35,eave:6.6,ridge:8.6,hub:6.15,sail:5}
/** World position at x to the side and z out of the sail front of the mill. */
export const atMill=(x:number,z:number):Point=>[
  mill.p[0]+x*Math.cos(mill.yaw)+z*Math.sin(mill.yaw),mill.p[1]-x*Math.sin(mill.yaw)+z*Math.cos(mill.yaw)]

// A filled rectangle as capsules, never wider than the box itself.
function box(line:Barrier,place:(a:number,b:number)=>Point,u:number,n:number,w:number,d:number){
  const r=Math.min(w,d)/2,lanes=[-1,1]
  if(w>=d)for(const s of lanes)line(place(u-w/2+r/2,n+s*r/2),place(u+w/2-r/2,n+s*r/2),r/2)
  else for(const s of lanes)line(place(u+s*r/2,n-d/2+r/2),place(u+s*r/2,n+d/2-r/2),r/2)
}

function barriers(line:Barrier){
  for(const [a,b] of palisade)line(a,b,.2)
  for(const [a,b] of rails)line(a,b,.1,1.2)
  for(const side of [-1,1])line(at(104,gate.n+side*(gate.half+.3)),at(104,gate.n+side*(gate.half+.3)),.3)
  for(const u of stands.at)box(line,at,u,stands.front+stands.rows*stands.tread/2,stands.width,stands.rows*stands.tread)
  for(const h of huts)box(line,at,h.u,h.n,h.w,h.d)
  box(line,at,stable.u,stable.n,stable.w,stable.l)
  for(const s of stalls)box(line,at,s.u,s.n,3.2,.9)
  for(const c of carts)line(at(c.u,c.n),at(c.u,c.n),1.1)
  for(const h of hitching)line(at(h.u-h.l/2,h.n),at(h.u+h.l/2,h.n),.12,1.2)
  for(const a of [-1,1])for(const b of [-1,1]){
    const p=at(tower.u+a*tower.half,tower.n+b*tower.half)
    line(p,p,.22)
  }
  for(const [u,n] of troupeStands)line(at(u,n),at(u,n),.3)
  const gift=at(show.gift.u,show.gift.n)
  line(gift,gift,.16)
  for(const u of show.jumps)line(at(u,11),at(u,15),.2)
  for(const s of show.stakes)line(at(s.u,s.n),at(s.u,s.n),.08)
  for(const [u,n] of show.butts)line(at(u,n-.6),at(u,n+.6),.3)
  const {length:l,width:w,door}=hangar
  line(inHangar(0,-w/2),inHangar(l,-w/2),.14)
  line(inHangar(0,w/2),inHangar(l,w/2),.14)
  line(inHangar(l,-w/2),inHangar(l,w/2),.14)
  for(const s of [-1,1])line(inHangar(0,s*w/2),inHangar(0,s*(door+.1)),.14)
  for(const h of hulls)line(inHangar(h.s-h.length/2+1,h.t),inHangar(h.s+h.length/2-1,h.t),h.beam/2)
  line(atMill(0,-mill.d/2-.5),atMill(0,-mill.d/2-2.1),.55)
}

const discs=(list:readonly (readonly [number,number,number])[]):Disc[]=>list.map(([u,n,r])=>[...at(u,n),r])
const arena=discs([-1,12,25,38,51,64,77,90,103,116,122].map(u=>[u,14,15]))
const yard=discs([[33,42,18],[33,62,18],[56,42,18],[56,62,18],[80,44,18],[80,63,18],[95,42,15],[95,64,15]])
export const arenaRing:Point[]=[...lobe]
export const yardRing:Point[]=[west,north,east,south]
const trace=(g:CanvasRenderingContext2D,ring:Point[])=>{
  g.beginPath()
  for(const [x,z] of ring)g.lineTo(x,z)
  g.closePath()
}

export const plan:IslandPlan={
  barriers,
  clear:[...arena,...yard,[...inHangar(11,0),16],[...inHangar(33,0),16],[...mill.p,9]],
  paved:[...arena,...yard],
  // Black is bare soil. Red adds a little trodden grass along the fences.
  paint(g){
    trace(g,yardRing);g.fillStyle='#00161c';g.fill()
    trace(g,arenaRing);g.fill()
    g.lineJoin='round';g.strokeStyle='#2a0000';g.lineWidth=1.6
    trace(g,yardRing);g.stroke()
    trace(g,arenaRing);g.stroke()
  }
}
