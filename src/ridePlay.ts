import {tr} from './i18n.ts'
import type {Controls} from './control.ts'
import type {PeerCraft} from './craft.ts'
import {aboard,follow,kindOf,nearestLift,places,type Rider,type RideKind,type Seat} from './sharedRide.ts'
import {catchUp,coast,returnRange} from './heldPeers.ts'
import {predict,track,type Motion} from './sampleMotion.ts'
import {boardAs} from './streetRide.ts'
import {telemetry} from './telemetry.ts'

// The player's side of riding together: the offer to get in, the seat, the
// way out and taking over from a driver who has gone. The rules are in
// sharedRide.ts, the vehicles move through Player.carry and craft.carry.
const where:Record<RideKind,string>={car:tr('авто'),boat:tr('човен'),heli:tr('гелікоптер')}
const el=(id:string)=>document.getElementById(id)!

export function ridePlay(ui:Controls,bodies:ReadonlyMap<string,Rider>,self:()=>string,
  before:(a:string,b:string)=>boolean,pace:(name:string)=>number,vip:(name:string)=>boolean=()=>false){
  const p=ui.player
  let seat:Seat|undefined,from:Rider|undefined,speed=0,own={model:p.model,borrowed:p.borrowed},carrier=-1
  let company=new Map<string,number>(),count=0
  // Rolling to a stop while the connection is gone, the speed it began with,
  // and closing the distance to a driver who is back.
  let rolling:ReturnType<typeof coast>|undefined,pushed=0,catching=false
  const motion:Motion={at:0,gap:0,vx:0,vy:0,vz:0,spin:0}
  const still=()=>{motion.sampleAt=undefined;motion.gap=motion.vx=motion.vy=motion.vz=motion.spin=0}
  function offer(){
    if(seat||!self()||p.drive||p.trip||p.seat||p.passage||p.inClub||p.belowStreet||p.craft?.active||Math.abs(p.vertical)>.1||
      document.body.classList.contains('gaming'))return
    const lift=nearestLift(bodies,p,pace)
    return lift&&(lift.kind==='car'?!p.swim:p.craft?.berth(lift.kind,bodies.get(lift.name)!.hull!.index))?lift:undefined
  }
  const wheel=()=>{(el('model') as HTMLSelectElement).selectedIndex=p.model}
  function done(){
    seat=from=rolling=undefined
    catching=false
    p.coat=undefined
    p.ride=undefined
  }
  // The seat is gone and nobody has placed the player yet.
  function end(){
    if(!seat)return
    if(seat.kind==='car'){p.drive=false;Object.assign(p,own);wheel()}
    else p.craft?.drop()
    done()
  }
  const along=()=>motion.vx*Math.sin(p.yaw)-motion.vz*Math.cos(p.yaw)
  function smoothed(dt:number,now:number,limit:number){
    if(rolling){
      const {pace,...to}=rolling(now)
      speed=pushed*pace
      return to
    }
    const to=predict(motion,from!,now),gap=Math.hypot(to.x-p.x,to.y-p.y,to.z-p.z)
    let k=gap>limit?1:1-Math.exp(-dt*16)
    if(gap<1||gap>limit)catching=false
    if(catching)k=catchUp(k,gap,Math.hypot(motion.vx,motion.vz),dt)
    const turn=Math.atan2(Math.sin(to.yaw-p.yaw),Math.cos(to.yaw-p.yaw))
    // Between samples the driver may have stopped without another word.
    const live=now-motion.at<600?along():0
    speed+=(live-speed)*(1-Math.exp(-dt*7))
    if(Math.abs(speed)<.05&&!live)speed=0
    return {x:p.x+(to.x-p.x)*k,y:p.y+(to.y-p.y)*k,z:p.z+(to.z-p.z)*k,yaw:p.yaw+turn*k}
  }
  function step(dt:number){
    if(!seat||!from||dt<=0)return
    const now=performance.now()
    if(seat.kind==='car')p.carry(dt,smoothed(dt,now,catching?returnRange:24),speed)
    else if(from.hull){
      const {landed,pitch,roll,power}=from.hull
      p.craft?.carry(p,dt,{...smoothed(dt,now,80),speed,turn:motion.spin,landed,pitch,roll,power},motion.vy)
    }
  }
  function board(){
    const lift=offer()
    if(!lift)return false
    const pose=bodies.get(lift.name)!
    if(!lift.place){ui.toast(tr('Усі місця зайняті'));return true}
    if(lift.kind==='car'){own={model:p.model,borrowed:p.borrowed?.selected?p.borrowed:undefined};boardAs(p,carrier=pose.model);p.x=pose.x;p.y=pose.y;p.z=pose.z;p.yaw=pose.yaw}
    else{
      const {kind}=lift,{index}=pose.hull!,{x,y,z,yaw}=pose
      const to:PeerCraft={...pose.hull!,kind,x,y,z,yaw,speed:0,turn:0,places:[],vip:vip(lift.name)}
      if(!p.craft?.join({kind,index},to,p))return false
    }
    if(lift.kind==='car')p.coat=pose.coat??0
    seat={name:lift.name,kind:lift.kind,place:lift.place,self:self()}
    from=pose;speed=0;still();motion.at=performance.now()
    p.ride={step,end}
    telemetry?.used('ride','with-'+lift.kind)
    ui.release();ui.mode()
    ui.toast(tr('Ви пасажир · за кермом ')+lift.name+(ui.touch?'':lift.kind==='car'?tr('. Вийти — F'):tr('. Вийти — E')),3600)
    return true
  }
  // Leaves the seat. `anyway` is for a wish that does not need the ground.
  function leave(anyway=false){
    if(!seat)return false
    if(seat.kind==='car'){
      done()
      p.toggle()
      p.drive=false;Object.assign(p,own);wheel()
      p.speed=p.side=0
    }else if(anyway)end()
    else{
      const refused=p.craft?.leave(p)
      if(refused){
        const wings=ui.touch?'':tr(' Або злетіть лелекою: L')
        ui.toast((refused==='air'?tr('Зачекайте, поки гелікоптер сяде.'):refused==='speed'?tr('Зачекайте, поки човен зупиниться.'):tr('Зачекайте на причал або вільний берег.'))+wings,3600)
        return true
      }
      done()
    }
    ui.release();ui.mode()
    if(!anyway)ui.toast(tr('Ви вийшли'))
    return true
  }
  function take(why:string){
    if(!seat)return
    const {kind,mates}=seat,{coat}=p
    done()
    // The car stays the one they sat in, colour and all.
    p.coat=coat
    // They were here already: no greeting may cover the news below.
    company=new Map(mates?.map(m=>[m.name,m.place]))
    count=-300
    if(kind!=='car')p.craft?.take()
    else{p.speed=speed;wheel()}
    ui.release();ui.mode()
    ui.toast(why+tr(' Тепер керуєте ви')+(kind==='car'?'':': '+where[kind]),5000)
  }
  // Greets and misses the passengers of a driver.
  function greet(){
    const now=new Map<string,number>()
    if(!seat&&(p.drive||p.craft?.active))for(const {name,place} of aboard(bodies,self()))now.set(name,place)
    for(const name of now.keys())if(!company.has(name))ui.toast(tr('З вами їде ')+name,3200)
    for(const name of company.keys())if(!now.has(name)&&p.drive)ui.toast(name+tr(' вже не з вами'),2400)
    company=now
  }
  return {
    get active(){return !!seat},
    get driver(){return seat?.name},
    get seat(){return seat},
    get prompt(){
      const lift=offer()
      return lift&&{kind:lift.kind,label:(lift.place?tr('Сісти до: '):tr('Місць немає: '))+lift.name}
    },
    get offered(){return offer()?.kind},
    board,leave,
    // Everyone sitting in this player's vehicle, the player included.
    get places(){
      const list=seat?aboard(bodies,seat.name).filter(o=>o.name!==self()).map(o=>o.place):[...company.values()]
      if(seat)list.push(seat.place)
      return list
    },
    receive(name:string,pose:Rider){
      if(name!==seat?.name||kindOf(pose)!==seat.kind)return
      const now=performance.now()
      if(rolling){
        rolling=undefined;catching=true
        still();motion.at=now
      }else if(from&&!pose.jump)track(motion,from,pose,now)
      else{still();motion.at=now}
      from=pose
      if(seat.kind==='car')p.coat=pose.coat??0
      if(pose.model>=0&&pose.model!==carrier){boardAs(p,carrier=pose.model);wheel()}
    },
    // The connection dropped and may be back in a moment. The vehicle eases to a
    // stop meanwhile, and the seat is kept until `lost`.
    hold(now:number,blocked?:(x:number,z:number,r:number)=>boolean){
      if(!seat||!from||rolling)return
      pushed=along()
      rolling=coast(p,motion,now,seat.kind==='car'&&blocked?(x,z)=>blocked(x,z,.4):undefined)
      still()
    },
    // The connection is closing: nobody will move this vehicle any more.
    lost(){take(tr('Зв’язок зник.'));company=new Map();count=0},
    frame(dt:number,now:number){
      if(seat){
        const name=seat.name,next=follow(seat,bodies,before,now)
        if(next==='take')take(tr('Водій залишив вас.'))
        else if(next==='move'){ui.toast(tr('Місце вже зайняте'));leave();if(seat)seat.place=places[seat.kind]+1}
        else if(seat.name!==name){still();const pose=bodies.get(seat.name);if(pose&&kindOf(pose)===seat.kind)from=pose}
        // The city stops behind a menu or a photo, the driver does not.
        else if(ui.paused||ui.photo.active)step(dt)
      }
      if(++count>=10){count=0;greet()}
    }
  }
}
