import {Shape} from './shape.ts'
import {chimneys,coolers,furnaces,furnacePoint,front,row,stoves,workHalls} from './plan.ts'
import type {Building,Point} from '../types.ts'

const rust=0x5a3d2e,dark=0x3a302a,soot=0x2c2724,duct=0x6b4a38,concrete=0x918c83
const roofTones=[0x7d5644,0x73503f,0x6f4b3b,0x7a5a4a,0x6a5347]
const wallTones=[0x6b4f40,0x7a5c49,0x5c463b,0x84705f]

type At=(u:number,v:number,y:number)=>[number,number,number]

function lattice(s:Shape,at:At,cu:number,cv:number,half:number,low:number,high:number,step:number,size:number,rgb:number){
  for(const i of [-1,1])for(const j of [-1,1])s.beam(at(cu+i*half,cv+j*half,low),at(cu+i*half,cv+j*half,high),size,size,rgb)
  const fine=s.fine
  s.fine=true
  for(let y=low;y<high-1;y+=step){
    const top=Math.min(high,y+step)
    for(const [a,b,c,d] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]]){
      s.beam(at(cu+a*half,cv+b*half,y),at(cu+c*half,cv+d*half,top),size*.45,size*.45,rgb)
      s.beam(at(cu+c*half,cv+d*half,y),at(cu+a*half,cv+b*half,top),size*.45,size*.45,rgb)
    }
  }
  s.fine=fine
}

// Lattice tower round the shaft, sloping skip bridge, hoist beam on the roof,
// uptakes with the downcomer, three domed stoves: the outline in photographs.
function furnace(s:Shape,centre:Point,ground:number){
  s.middle=centre
  const at:At=(u,v,y)=>{const [x,z]=furnacePoint(centre,u,v);return [x,ground+y,z]}
  const floor=(u:number,v:number,w:number,d:number,y:number,h=.7,rgb=dark)=>{
    const [x,,z]=at(u,v,0);s.box(x,z,row,w,d,ground+y,ground+y+h,rgb)
  }
  // Cast house below, open to the pouring yard.
  const [cx,,cz]=at(-4,-24,0)
  s.box(cx,cz,row,46,30,ground-1,ground+17,0x4c3a30,'wall',0x5b4236)
  s.box(cx,cz,row,38,8,ground+17,ground+21,dark)
  s.lathe(...centre,ground,[[7,0],[7,9],[6,14],[7.6,21],[7.2,27],[4.9,45],[3.4,49],[2.2,56]],14,rust)
  lattice(s,at,0,0,10.5,0,50,9,1.3,dark)
  for(const y of [13,22,31,40,49])floor(0,0,24,24,y)
  // Smaller tower over the throat.
  lattice(s,at,0,0,6.5,50,64,7,.9,soot)
  floor(0,0,16,16,63.5,.8,soot)
  // Floodlights on the landings, the white glare of the works at night.
  for(const y of [14,32,50,64.5])for(const [u,v] of [[-11,11],[11,11],[11,-11]]){
    const [x,,z]=at(u*(y>60?.7:1),v*(y>60?.7:1),0)
    s.box(x,z,row,1.3,1.3,ground+y+1.2,ground+y+2.1,0xb9b4a2,'lamp')
  }
  s.beam(at(-13,0,68),at(13,0,68),1.5,1.9,soot)
  for(const u of [-6,6])s.beam(at(u,0,64),at(u,0,68),.8,.8,soot)
  s.box(at(-9,0,0)[0],at(-9,0,0)[2],row,3,3,ground+68.6,ground+70.6,soot)
  // Four uptakes, then the downcomer to the dust catcher.
  for(const u of [-4.5,4.5])for(const v of [-4,4])s.pipe([at(u*.6,v*.6,50),at(u,v,54),at(u,v,60),at(u*1.2,0,65)],1,6,duct)
  s.pipe([at(-5.4,0,65),at(-9,-2,65),at(-20,-4,35)],1.7,8,duct)
  s.lathe(...furnacePoint(centre,-20,-4),ground,[[2,6],[6,12],[6,28],[1.8,36]],12,duct)
  for(const i of [-4,4])for(const j of [-4,4])s.beam(at(-20+i,-4+j,0),at(-20+i,-4+j,13),.8,.8,dark)
  // Skip bridge from the ore bunkers.
  const foot=at(0,64,1),head=at(0,3,61)
  s.beam(foot,head,4.6,.9,rust)
  s.beam(at(-2.1,64,4.6),at(-2.1,3,64.6),.5,.6,rust);s.beam(at(2.1,64,4.6),at(2.1,3,64.6),.5,.6,rust)
  s.fine=true
  for(let k=0;k<14;k++)for(const u of [-2.1,2.1]){
    const t=k/14,q=(k+1)/14
    s.beam(at(u,64-61*t,1+60*t),at(u,64-61*q,4.6+60*q),.3,.3,rust)
  }
  s.fine=false
  lattice(s,at,0,34,2.2,0,31,7,.8,dark)
  floor(0,68,14,12,0,12,rust)
  // Hot stoves with their mains and stack.
  for(const [u,v] of stoves){
    s.lathe(...furnacePoint(centre,u,v),ground,[[4.3,0],[4.3,34],[4.1,37.5],[2.9,40.8],[.8,42.4]],12,0x6a4c3d)
    s.pipe([at(u,v-4,8),at(u,v-9,8)],.9,6,duct)
  }
  s.pipe([at(6,1,15),at(14,1,11),at(20,1,8),at(46,1,8)],1.5,8,duct)
  floor(32,10,30,2.4,30,.6)
  s.lathe(...furnacePoint(centre,32,22),ground,[[2.3,0],[1.6,52]],10,soot,'stack')
}

function hall(s:Shape,b:Building,h:number,height:(x:number,z:number)=>number){
  let u=1,v=0,best=0,base=0,low=Infinity,mx=0,mz=0
  for(const [i,[x,z]] of b.p.entries()){
    const [p,q]=b.p[(i+1)%b.p.length],l=Math.hypot(p-x,q-z),y=height(x,z)
    if(l>best){best=l;u=(p-x)/l;v=(q-z)/l}
    base+=y/b.p.length;low=Math.min(low,y);mx+=x/b.p.length;mz+=z/b.p.length
  }
  s.middle=[mx,mz]
  const roof=roofTones[b.id%roofTones.length],top=base+h
  s.prism(b.p,low-1,top,wallTones[b.id%wallTones.length],'wall',roof)
  if(h<13)return
  // Monitor roofs along every bay, where the outline is wide enough for them.
  const flat=b.p.map(([x,z])=>[x*u+z*v,z*u-x*v] as const)
  const left=Math.min(...flat.map(p=>p[1])),right=Math.max(...flat.map(p=>p[1]))
  const bays=Math.max(1,Math.round((right-left)/36)),bay=(right-left)/bays
  if(bay<16)return
  for(let k=0;k<bays;k++){
    const t=left+bay*(k+.5),cuts:number[]=[]
    for(const [i,[p,q]] of flat.entries()){
      const [c,d]=flat[(i+1)%flat.length]
      if(q>t!==d>t)cuts.push(p+(c-p)*(t-q)/(d-q))
    }
    cuts.sort((a,b)=>a-b)
    for(let i=1;i<cuts.length;i+=2){
      const a=cuts[i-1]+7,c=cuts[i]-7,m=(a+c)/2
      if(c-a<18)continue
      s.box(m*u-t*v,m*v+t*u,[u,v],c-a,Math.min(11,bay*.34),top,top+3.4,dark,'wall',roof)
    }
  }
}

export function buildWorks(buildings:readonly Building[],height:(x:number,z:number)=>number){
  const s=new Shape()
  for(const b of buildings){
    const h=workHalls.get(b.id)
    if(h)hall(s,b,h,height)
  }
  for(const [,x,z,width,h] of coolers){
    s.middle=[x,z]
    const r=width/2,ground=height(x,z)
    // Open ring of columns below, narrow waist at three quarters.
    s.lathe(x,z,ground,[[r*.985,4.5],[r*.86,h*.25],[r*.7,h*.52],[r*.61,h*.76],[r*.62,h*.9],[r*.66,h]],24,concrete,'concrete',false)
    s.lathe(x,z,ground,[[r*.93,0],[r*.93,4.6]],16,soot,'steel',false)
  }
  for(const [x,z,h,foot,mouth] of chimneys){
    s.middle=[x,z]
    const g=height(x,z)
    s.lathe(x,z,g,[[foot,-1],[foot+(mouth-foot)*.55,h*.5],[mouth,h-3],[mouth*1.12,h-2.6],[mouth*1.1,h]],10,h>=85?0x7c5a4a:0x8b8076,'stack')
  }
  // Red obstruction lights on the tall stacks.
  for(const [x,z,h,,mouth] of chimneys)if(h>=70){
    s.middle=[x,z]
    for(const k of [-1,1])s.box(x+k*(mouth+.7),z,[1,0],1.1,1.1,height(x,z)+h-1.5,height(x,z)+h-.4,0x8e2018,'lamp')
  }
  for(const f of furnaces)furnace(s,f,height(...f))
  // The clean gas main runs behind the furnaces to the power station.
  const main:Point[]=[furnacePoint(furnaces[0],20,38),furnacePoint(furnaces[2],10,38),[3260,-1560],[3425,-1590]]
  s.middle=[3190,-1720]
  s.pipe(main.map(([x,z])=>[x,height(x,z)+13,z]),1.6,8,duct)
  for(let i=1;i<main.length;i++){
    const [a,b]=[main[i-1],main[i]],n=Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/28)
    for(let k=0;k<=n;k++){
      const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n,y=height(x,z)
      s.beam([x,y-1,z],[x,y+13,z],.9,.9,dark)
    }
  }
  // Ore bunkers under the feet of the skip bridges.
  const from=furnacePoint(furnaces[0],-40,68),to=furnacePoint(furnaces[3],40,68)
  s.middle=[(from[0]+to[0])/2,(from[1]+to[1])/2]
  s.box(...s.middle,row,Math.hypot(to[0]-from[0],to[1]-from[1]),11,height(...s.middle)-6,height(...s.middle)+11,rust,'wall',dark)
  // Dust filters of the sinter plant: the tall blue house and its green neighbour.
  for(const [x,z,w,d,h,rgb] of [[2674,-1382,26,18,38,0x2b5f9e],[2700,-1398,22,16,26,0x3f6f58]] as const){
    s.middle=[x,z]
    s.box(x,z,[.5,-.866],w,d,height(x,z)-1,height(x,z)+h,rgb,'steel',0x30455e)
  }
  return s.geometry()
}

/** Plumes: mouth of each, speed of rise, width and tone. */
export type Plume=readonly [x:number,y:number,z:number,width:number,rise:number,length:number,tone:'steam'|'smoke'|'haze']
export function plumes(height:(x:number,z:number)=>number):Plume[]{
  const list:Plume[]=[]
  for(const [,x,z,width,h] of coolers)list.push([x,height(x,z)+h-2,z,width*.52,34,210,'steam'])
  for(const [i,f] of furnaces.entries()){
    const [x,z]=furnacePoint(f,-4,-24)
    list.push([x,height(...f)+22,z,20,26,260,i%2?'haze':'smoke'])
  }
  for(const [i,[x,z,h]] of chimneys.entries())
    if(i<2||i===4||i===8||i===11||i===13||i===16)list.push([x,height(x,z)+h,z,6,30,300,i<2?'smoke':i%2?'steam':'haze'])
  // Quench steam along the open-hearth shop, as white dots on every satellite image.
  for(const [x,z] of [[3614,-2066],[3684,-2120],[3828,-2150],[4030,-2240]])list.push([x,height(x,z)+26,z,12,24,80,'steam'])
  return list
}
