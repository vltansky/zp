import type {Person} from './footTraffic.ts'

export type Driver={x:number;z:number;y?:number;yaw:number;drive:boolean;speed?:number;side?:number;belowStreet?:boolean}
export type Notice={start:number;end:number;side:number;face?:boolean}

function busy(w:Person){
  return w.ride||w.reaction||w.pivot||w.edge.crossing||(w.edge.access&&!w.waiting)
}

// Keep turning to the same side as a car passes directly behind the head.
// The horn cues a glance only. Foot placement belongs to passing.ts.
export function notice(w:Person,p:Driver,now:number,horn=false){
  if(!p.drive||p.belowStreet||busy(w))return
  if(w.notice&&now<w.notice.end+1.6)return
  if(p.y!==undefined&&Math.abs(w.y-p.y)>1.85)return
  const dx=w.x-p.x,dz=w.z-p.z
  if(dx*dx+dz*dz>(horn?16*16:9*9))return
  if(!horn){
    const speed=p.speed??0,side=p.side??0,v=Math.hypot(speed,side)
    if(v<4)return
    const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
    const vx=(speed*s+side*c)/v,vz=(side*s-speed*c)/v
    const ahead=dx*vx+dz*vz
    if(ahead<=0||ahead>2+.45*v||Math.abs(dx*vz-dz*vx)>2.7)return
  }
  const start=now+.08+(w.seed%11)*.012
  w.notice={start,end:start+.58+((w.seed>>>4)%9)*.045,
    side:Math.sign(dz*Math.sin(w.heading)-dx*Math.cos(w.heading))||1}
}

// Some people look up at whoever walks towards them, once per meeting.
const greets=(w:Person)=>w.seed%5<2
function meet(w:Person,p:Driver,now:number){
  const dx=p.x-w.x,dz=p.z-w.z,d=dx*dx+dz*dz
  if(d>4.5*4.5||d<.3||p.belowStreet||p.y!==undefined&&Math.abs(p.y-w.y)>1.85)return
  if((dx*Math.sin(w.heading)+dz*Math.cos(w.heading))**2<d*.18||dx*Math.sin(w.heading)+dz*Math.cos(w.heading)<0)return
  w.notice={start:now+.1,end:now+1+(w.seed>>>4)%7*.12,side:1,face:true}
}

export function trafficLook(w:Person,p:Driver,now:number){
  if(busy(w)){
    w.notice=undefined
    return
  }
  if(!w.notice){if(p.drive)notice(w,p,now);else if(greets(w))meet(w,p,now)}
  const n=w.notice
  if(!n)return
  if(now>n.end+(n.face?9:1.6))w.notice=undefined
  if(!p.drive&&!n.face||now<n.start||now>n.end)return
  const delta=Math.atan2(p.x-w.x,p.z-w.z)-w.heading
  const angle=Math.atan2(Math.sin(delta),Math.cos(delta))
  if(Math.abs(angle)<2.6)n.side=Math.sign(angle)||n.side
  return n.side*Math.min(w.waiting ? .52 : .78,Math.abs(angle))
}

// +U in the shelter frame points upstream. Stagger short checks of the
// approach so a queue does not turn in unison or turn away from a door.
export function checkApproach(w:Pick<Person,'waiting'|'seed'>){
  const t=w.waiting!%(6.8+((w.seed>>>8)%13)*.23)
  if(t>1.4&&t<2.3+(w.seed%5)*.12)return .28+((w.seed>>>5)%8)*.025
  return 0
}
