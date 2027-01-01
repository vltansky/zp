// Scripted players for the mini-games. The specs prove with them that every
// level can be finished, and the browser check plays the same way through
// the real controls.
import type {World} from '../src/geography.ts'
import type {Player} from '../src/motion.ts'
import type {Point} from '../src/types.ts'
import type {Motorist} from '../src/traffic.ts'
import {calm,pace,weave,type Neighbour} from '../src/boldVans.ts'
import {barge,crane,heap,type Crane} from '../src/games/crane.ts'
import type {Input} from '../src/games/types.ts'
import {menu,type Food,type Kiosk} from '../src/games/kiosk.ts'
import {hitsCone,type Pose,type Yard} from '../src/games/valet.ts'

type Node=Pose&{dir:number;g:number;f:number;back?:Node}
export type Step=Pose&{dir:number}
const base=2.32,lock=.57*1.08,arc=.45
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))

// Hybrid A* with the car's own steering geometry and its own collision hull,
// widened by `margin` to the sides. An empty answer means the yard is unsolvable.
// The search leaves the bay and looks for the start: every arc can be driven
// both ways, and the narrow end prunes almost everything at once.
export function planPark(free:(x:number,z:number,yaw:number)=>boolean,yard:Yard,margin=.1,limit=400000):Step[]|undefined{
  const {start,bay,cones}=yard
  const clear=(p:Pose)=>{
    const c=Math.cos(p.yaw)*margin,s=Math.sin(p.yaw)*margin
    return !cones.some(q=>hitsCone({...p,x:p.x+c,z:p.z+s},q)||hitsCone({...p,x:p.x-c,z:p.z-s},q))&&
      free(p.x+c,p.z+s,p.yaw)&&free(p.x-c,p.z-s,p.yaw)
  }
  const id=(p:Pose&{dir:number})=>Math.round(p.x/.3)+','+Math.round(p.z/.3)+','+(Math.round(p.yaw/.12)%52+52)%52+','+p.dir
  // Distance to the start around walls and cars, flooded over half-metre
  // cells. A straight line would send the search into every dead end.
  const cell=(x:number,z:number)=>Math.round((x-start.x)*2)+','+Math.round((z-start.z)*2)
  const field=new Map([[cell(start.x,start.z),0]]),flood:[number,number][]=[[0,0]]
  for(let n=0;n<flood.length;n++){
    const [i,j]=flood[n],d=field.get(i+','+j)!
    for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=start.x+(i+a)/2,z=start.z+(j+b)/2,k=(i+a)+','+(j+b)
      if(field.has(k)||Math.hypot(x-bay.x,z-bay.z)>45)continue
      field.set(k,d+.5)
      if([0,.8,1.6,2.4].some(q=>free(x,z,q)))flood.push([i+a,j+b])
    }
  }
  const h=(p:Pose)=>(field.get(cell(p.x,p.z))??90)*1.6+Math.abs(wrap(p.yaw-start.yaw))*1.5
  const heap:Node[]=[],closed=new Set<string>()
  const push=(n:Node)=>{
    let i=heap.push(n)-1
    while(i){const q=(i-1)>>1;if(heap[q].f<=heap[i].f)break;[heap[q],heap[i]]=[heap[i],heap[q]];i=q}
  }
  const pop=()=>{
    const top=heap[0],last=heap.pop()!
    if(heap.length){
      heap[0]=last
      for(let i=0;;){
        const l=2*i+1;let m=i
        if(l<heap.length&&heap[l].f<heap[m].f)m=l
        if(l+1<heap.length&&heap[l+1].f<heap[m].f)m=l+1
        if(m===i)break
        ;[heap[m],heap[i]]=[heap[i],heap[m]];i=m
      }
    }
    return top
  }
  // The painted heading is the only one with `nose`, otherwise either will do.
  for(const yaw of bay.nose?[bay.yaw]:[bay.yaw,bay.yaw+Math.PI])for(const dir of [1,-1]){
    const goal={x:bay.x,z:bay.z,yaw,dir}
    if(clear(goal))push({...goal,g:0,f:h(goal)})
  }
  while(heap.length&&closed.size<limit){
    const n=pop(),k=id(n)
    if(closed.has(k))continue
    closed.add(k)
    if(Math.hypot(n.x-start.x,n.z-start.z)<.5&&Math.abs(wrap(n.yaw-start.yaw))<.12){
      // Walking the chain back is the drive in, so each arc flips its gear.
      const path:Step[]=[{...start,dir:-n.dir}]
      for(let p:Node=n;p.back;p=p.back)path.push({x:p.back.x,z:p.back.z,yaw:p.back.yaw,dir:-p.dir})
      return path
    }
    for(const dir of [1,-1])for(const steer of [-.95,-.5,0,.5,.95]){
      const yaw=n.yaw+dir*arc*Math.tan(steer*lock)/base,mid=(n.yaw+yaw)/2
      const p={x:n.x+Math.sin(mid)*arc*dir,z:n.z-Math.cos(mid)*arc*dir,yaw,dir}
      if(closed.has(id(p))||!clear(p))continue
      const g=n.g+arc*(dir>0?1:1.15)+(dir!==n.dir?2.5:0)+Math.abs(steer)*.05
      push({...p,g,f:g+h(p),back:n})
    }
  }
}
export function yardFree(w:World,p:Player){
  return (x:number,z:number,yaw:number)=>p.free(x,z,true,yaw)&&!w.wet(x,z)
}

// Follows the plan. The car turns about its own centre, so the same law
// steers it forwards and backwards.
export function parkPilot(plan:Step[]){
  let i=0
  return (p:Pose&{speed:number}):{f:number;s:number}=>{
    const dir=plan[Math.min(i+1,plan.length-1)].dir
    let end=i
    while(end+1<plan.length&&plan[end+1].dir===dir)end++
// The join between the plan and the start may hold a point behind the
    // car, so look a few points on and not only at the next one.
    const gapTo=(k:number)=>Math.hypot(plan[k].x-p.x,plan[k].z-p.z)
    for(let k=i+1;k<=Math.min(end,i+6);k++)if(gapTo(k)<gapTo(i)+.02)i=k
    const last=plan[end],heading=Math.sin(last.yaw)*(last.x-p.x)-Math.cos(last.yaw)*(last.z-p.z)
    // A leg may end on a bend, where its last heading says nothing about
    // the way still to go. Trust the projection only beside the last points.
    const rest=end-i>3?(end-i)*arc:heading*dir
    if(rest<.06){
      if(end>=plan.length-1)return {f:Math.abs(p.speed)>.05?-Math.sign(p.speed)*.3:0,s:0}
      i=end+1
      return {f:0,s:0}
    }
    // Steer the planned arc and pull back position and heading errors. Aiming
    // at a point ahead would cut corners by more than the plan's margin.
    const at=plan[i],next=plan[Math.min(i+1,end)],was=plan[Math.max(0,i-1)]
    const bend=(i<end?wrap(next.yaw-at.yaw):wrap(at.yaw-was.yaw))/(arc*dir)
    const side=(p.x-at.x)*Math.cos(at.yaw)+(p.z-at.z)*Math.sin(at.yaw),turn=wrap(p.yaw-at.yaw)
    const s=Math.max(-1,Math.min(1,Math.atan((bend-.6*side-1.6*dir*turn)*base)/lock))
    const want=dir*Math.min(1.7,Math.sqrt(1.6*rest)+.1),gap=want-p.speed
    // The brake pedal has one strength. Coast instead of stabbing at it.
    return {f:Math.abs(gap)<.1||gap*dir<0&&gap*dir>-.35?0:Math.max(-1,Math.min(1,gap*.9)),s}
  }
}

// A careful crane operator: goes high, waits for the swing, lowers, acts.
// It sees only what the player sees and has the same three axes.
// With `keys` it has only full deflection: hold, then let go in time to stop.
export function cranePilot(c:Crane,keys=false){
  let phase=0,calm=0,turn=0,phi0=c.phi,r0=c.radius
  const hold=(gap:number,rate:number,brake:number,near:number)=>
    Math.abs(gap)>near&&gap*rate<=0||Math.abs(gap)>rate**2/(2*brake)+near?Math.sign(gap):0
  const bays=[2,0,4,1,3]
  return (dt:number):Input=>{
    const bulk=c.bulk,full=bulk?c.bucket>0:!!c.held
    const slot=c.shift.slots[c.loads.filter(l=>l.state==='done').length]
    const target=full?bulk?{u:(bays[turn%5]-2)*4.6,v:barge.v}:slot:bulk?heap:c.loads.find(l=>l.state==='wait')
    if(!target||c.pouring)return {x:0,y:0,lift:0,act:false}
    const ru=target.u,rv=target.v-crane.v,phi=Math.atan2(ru,rv),radius=Math.hypot(ru,rv)
    const turnBy=phi-c.phi,reach=radius-c.radius
    const drift=Math.hypot(c.u-target.u,c.v-target.v),speed=Math.hypot(c.du,c.dv)
    const high=bulk?4.5:full?5.2:4.6
    const there=Math.abs(turnBy)<.02&&Math.abs(reach)<.12
    calm=there&&drift<(bulk?1.4:.5)&&speed<.5?calm+dt:0
    if(phase===0&&calm>.35)phase=1
    if(phase===1&&drift>(bulk?2.4:1))phase=0
    const goal=phase?-9:high,travel=c.hook>high-1.4||phase===1
    const input:Input={x:travel?-Math.max(-1,Math.min(1,turnBy*4)):0,y:travel?Math.max(-1,Math.min(1,reach*.9)):0,
      lift:Math.max(-.7,Math.min(1,(goal-c.hook)*1.2)),act:false}
    if(phase){
      const floor=c.support()+(c.held?2.59:0),gap=c.hook-floor
      input.lift=-Math.max(.12,Math.min(.7,gap*.5))
      if(bulk&&full?c.hook<2.6:gap<.12&&speed<.5){input.act=true;if(full)turn++;phase=0;calm=0}
    }
    if(keys){
      const vs=(c.phi-phi0)/dt,vr=(c.radius-r0)/dt
      input.x=travel?-hold(turnBy,vs,.12,.01):0;input.y=travel?hold(reach,vr,1.3,.06):0
      input.lift=phase?-1:goal-c.hook>.3?1:goal-c.hook<-.9?-1:0
    }
    phi0=c.phi;r0=c.radius
    return input
  }
}

// A steady kiosk hand: one tap every `pace` seconds. Cooks what the queue
// still lacks, oldest guest first, and never throws anything away.
export function kioskPilot(k:Kiosk,pace=.75){
  let wait=pace
  return (dt:number,tap:{cook(f:Food):void;serve(i:number):void}=k)=>{
    wait-=dt
    if(wait>0)return
    wait=pace
    const hot=k.burners.find(b=>b.food==='shawarma'&&b.state==='ready')
    if(hot&&k.tray.length<4)return tap.cook('shawarma')
    // A half-filled order frees tray room only when the tray is crowded.
    const guests=k.queue.map((g,i)=>({g,i})).filter(e=>e.g).sort((a,b)=>(b.g!.wait/b.g!.patience)-(a.g!.wait/a.g!.patience))
    for(const {g,i} of guests)if(g!.order.some((f,n)=>!g!.got[n]&&k.tray.includes(f)))return tap.serve(i)
    const stock=[...k.tray,...k.burners.map(b=>b.food)]
    for(const {g} of guests)for(const [n,f] of g!.order.entries()){
      if(g!.got[n])continue
      const at=stock.indexOf(f)
      if(at>=0){stock.splice(at,1);continue}
      if(k.burners.filter(b=>b.food===f).length<menu[f].slots)return tap.cook(f)
    }
  }
}

// A sober courier: keeps to the right, slows for each bend it can see and
// stops at the end of the line. `side` is the sideways grip it dares to use.
export function roadPilot(world:World,line:Point[],side=5.5,top=24){
  const pts:Point[]=[]
  for(let i=1;i<line.length;i++){
    const [a,b]=[line[i-1],line[i]],d=Math.hypot(b[0]-a[0],b[1]-a[1])
    if(d<.05)continue
    const u=(b[0]-a[0])/d,v=(b[1]-a[1])/d
    for(let t=0;t<d;t++){
      const x=a[0]+u*t,z=a[1]+v*t,e=world.street(x,z,false,true).edge
      // The mapped line is the crown of a two-way street. Drive beside it.
      const lane=e&&!e.r.oneway?Math.min(2.6,e.r.w*.2):0
      pts.push([x-v*lane,z+u*lane])
    }
  }
  // Round the corners twice over about five metres, as a driver would.
  for(let n=0;n<2;n++){
    const old=pts.map(p=>[...p] as Point)
    for(let i=1;i<pts.length-1;i++){
      let x=0,z=0,m=0
      const r=Math.min(3,i,pts.length-1-i)
      for(let k=-r;k<=r;k++){x+=old[i+k][0];z+=old[i+k][1];m++}
      pts[i]=[x/m,z/m]
    }
  }
  const paces=pts.map((p,i)=>{
    const a=pts[Math.max(0,i-4)],b=pts[Math.min(pts.length-1,i+4)]
    const turn=Math.abs(wrap(Math.atan2(b[0]-p[0],b[1]-p[1])-Math.atan2(p[0]-a[0],p[1]-a[1])))
    return i===pts.length-1?0:Math.min(top,Math.sqrt(side/Math.max(.001,turn/4)))
  })
  for(let i=paces.length-2;i>=0;i--)paces[i]=Math.min(paces[i],Math.sqrt(paces[i+1]**2+2*5))
  let at=0,stuck=0,back=0
  return (p:Pose&{speed:number},dt:number):{f:number;s:number}=>{
    let best=Infinity
    for(let i=at;i<Math.min(pts.length,at+40);i++){
      const d=Math.hypot(pts[i][0]-p.x,pts[i][1]-p.z)
      if(d<best){best=d;at=i}
    }
    if(back>0){back-=dt;return {f:-.7,s:0}}
    const last=at>=pts.length-5
    stuck=!last&&Math.abs(p.speed)<.4?stuck+dt:0
    if(stuck>1.5){stuck=0;back=1.4}
    const aim=pts[Math.min(pts.length-1,at+Math.round(3.5+Math.abs(p.speed)*.45))]
    const tx=aim[0]-p.x,tz=aim[1]-p.z,off=tx*Math.cos(p.yaw)+tz*Math.sin(p.yaw),d=Math.max(1,Math.hypot(tx,tz))
    const full=lock/(1+.009*p.speed**2),s=Math.max(-1,Math.min(1,Math.atan(2*off/d**2*base)/full))
    if(last)return {f:Math.abs(p.speed)>.3?-Math.sign(p.speed):0,s}
    const gap=Math.max(2,paces[at])-p.speed
    return {f:gap<-1.2?-1:gap<0?0:Math.min(1,gap*.6),s}
  }
}

// Drives a straight avenue through live traffic with the real car: takes the
// quickest free line, as the rival does, and brakes for whoever is on it.
export function avenuePilot(world:World,traffic:{cars:readonly Motorist[]},way:Point,top=27){
  const w=calm(),across=top/pace,[u,v]=way,yaw=Math.atan2(u,-v)
  let now=0,stuck=0,back=0
  const off=(x:number,z:number,[a,b]:Point)=>(z-b)*u-(x-a)*v
  return (p:Pose&{speed:number},dt:number):{f:number;s:number;nitro:boolean}=>{
    now+=dt
    const axis=world.street(p.x,p.z,false,true).q,own=off(p.x,p.z,axis),near:Neighbour[]=[]
    let gap=Infinity,lead=0
    for(const c of traffic.cars){
      const dx=c.x-p.x,dz=c.z-p.z,along=dx*u+dz*v,side=off(c.x,c.z,axis),long=c.service?5:2.2
      if(Math.abs(along)>75||Math.abs(side-own)>13||c.u*u+c.v*v<.5)continue
      near.push({along,side,speed:c.speed,long,wide:1})
      const room=along-long-2.2
      if(along>0&&Math.abs(side-own)<2.1&&room<gap){gap=room;lead=c.speed}
    }
    if(now>=w.next){
      weave(w,{own,speed:p.speed,long:2.2,wide:1,limit:across},near,[-3.35,0,3.35],false,now)
      w.keep=Math.min(w.keep,now+.7)
    }
    if(back>0){back-=dt;return {f:-.7,s:0,nitro:false}}
    stuck=Math.abs(p.speed)<.4?stuck+dt*(gap>1?1:.4):0
    if(stuck>2){stuck=0;back=1.2}
    const reach=7+p.speed*.75,turn=wrap(yaw+Math.atan2((w.way??own)-own,reach)-p.yaw)
    const s=Math.max(-1,Math.min(1,turn*(p.speed>10?2.2:3.5)))
    const want=Math.min(top,Math.sqrt(lead**2+2*6*Math.max(0,gap-2)))
    return {f:Math.max(-1,Math.min(1,(want-p.speed)*.6)),s,nitro:gap>45&&Math.abs(turn)<.05}
  }
}
