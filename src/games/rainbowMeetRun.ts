import {playerStore} from '../playerSave.ts'
import {locale,tr} from '../i18n.ts'
import {winter} from '../season.ts'
import {telemetry} from '../telemetry.ts'
import {handsFree,lift} from '../handheld.ts'
import type {Person} from '../footTraffic.ts'
import {type Motorist} from '../traffic.ts'
import {castSeed,customer,walkTo} from './customers.ts'
import {seat} from './drive.ts'
import {Meet,middle,onlookers,other,parked,recordKey,startPose} from './rainbowMeet.ts'
import {time} from './race.ts'
import type {Game,Mission,Run,Stage} from './types.ts'

export const meet:Mission={id:'rainbow-meet',kind:'race',level:0,title:tr('Ніч на Райдузі'),place:tr('Каскад «Райдуга»'),who:'',intro:[],win:'',lose:'',pay:0}
const best=()=>{
  try{return Math.max(0,Number(playerStore.getItem(recordKey))||0)}catch{return 0}
}
const laps=(n:number)=>n.toLocaleString(locale,{minimumFractionDigits:1,maximumFractionDigits:1})

// A staged car has no lane: the street never drives it, this file does.
const nowhere=undefined as unknown as Motorist['lane']
const car=(x:number,z:number,yaw:number,shape:number,paint:number,seed:number):Motorist=>({
  lane:nowhere,exit:nowhere,at:0,seed,x,z,u:Math.sin(yaw),v:-Math.cos(yaw),speed:0,cruise:0,paint,shape,metres:0,braking:false})

// A shoved car slides to rest here, because street traffic stands still
// during the run and nobody else integrates the push.
function coast(c:Motorist,dt:number,wet:boolean){
  const k=c.knock
  if(!k)return
  c.braking=true
  const s=Math.hypot(k.vx,k.vz),f=s?Math.max(0,s-dt*(wet?4.6:6.4))/s:0
  k.vx*=f;k.vz*=f;k.spin*=Math.exp(-dt*(wet?1.85:2.6))
  if(s<.05&&Math.abs(k.spin)<.05){c.knock=undefined;c.braking=false;return}
  const cos=Math.cos(k.spin*dt),sin=Math.sin(k.spin*dt),{u,v}=c
  c.u=u*cos-v*sin;c.v=v*cos+u*sin
  c.x+=k.vx*dt;c.z+=k.vz*dt
}

// The other driver: circles for a while, catches breath, goes again. Lifts
// off when the player comes close, and stops for good after a crash.
function rival(){
  const [cx,cz]=other.centre
  let turn=2,pace=0,clock=0,crashed=false
  const c=car(cx,cz,0,0,.7,4177)
  const pose=()=>{
    const lean=other.angle*pace/other.pace,aim=turn+Math.PI/2+lean
    c.x=cx+Math.cos(turn)*other.radius;c.z=cz+Math.sin(turn)*other.radius
    c.u=Math.cos(aim);c.v=Math.sin(aim)
    return lean
  }
  pose()
  return {
    car:c,
    frame(dt:number,x:number,z:number,wet:boolean){
      const k=c.knock
      if(crashed||k&&k.rest){
        crashed=true
        if(k){k.vx+=c.u*c.speed;k.vz+=c.v*c.speed}
        c.speed=0;coast(c,dt,wet);return
      }
      clock+=dt
      const near=Math.hypot(x-c.x,z-c.z)<10||Math.hypot(x-cx,z-cz)<other.radius+3
      const goal=near||clock%34>22?0:other.pace
      pace+=Math.max(-7*dt,Math.min(3.2*dt,goal-pace))
      c.braking=goal<pace-.1
      if(pace<.05){pace=0;c.speed=0;c.knock=undefined;return}
      turn+=pace/other.radius*dt
      const lean=pose(),side=-pace*Math.sin(lean)
      c.speed=pace*Math.cos(lean);c.metres+=c.speed*dt
      // Sideways motion is what leaves the arcs: tyre marks follow `knock`.
      // A push from the player sets `rest`, which this one never does.
      c.knock={vx:-c.v*side,vz:c.u*side,spin:pace/other.radius,rest:0,rollHit:undefined}
    }
  }
}

function crowd(stage:Stage){
  const people=onlookers.map((o,i)=>{
    let seed=castSeed(5200+i*131,{woman:i%3===1,age:'young',cap:!winter&&i%4===0})
    for(let n=1;i%3!==2&&!handsFree(seed)&&n<40;n++)seed=castSeed(5200+i*131+n*977,{woman:i%3===1,age:'young'})
    const actor=customer(stage.world,seed,o.x,o.z,Math.PI-o.yaw)
    if(winter)actor.garb=i%3
    return {actor,...o,films:i%3!==2&&handsFree(seed)}
  })
  stage.cast.push(...people.map(p=>p.actor))
  return {
    // True while the player's car nearly runs somebody over.
    frame(dt:number,watching:boolean){
      const p=stage.player,du=Math.sin(p.yaw),dv=-Math.cos(p.yaw)
      let hit=false
      for(const w of people){
        const {actor}=w,dx=actor.x-p.x,dz=actor.z-p.z,d=Math.hypot(dx,dz)
        const out=Math.hypot(w.x-middle[0],w.z-middle[1]),ox=(w.x-middle[0])/out,oz=(w.z-middle[1])/out
        const back=d<7?Math.min(2.4,7-d):0
        walkTo(actor,stage.world,w.x+ox*back,w.z+oz*back,d<30?Math.atan2(-dx,-dz):Math.PI-w.yaw,dt,watching?0:.8)
        const along=dx*du+dz*dv,across=dx*-dv+dz*du
        // The crowd has no body of its own in the physics, so it jumps clear.
        if(Math.abs(along)<2.5&&Math.abs(across)<1.25){
          const push=(1.25-Math.abs(across))*Math.sign(across||1)
          actor.x+=-dv*push;actor.z+=du*push
          hit=true
        }
        actor.doing=w.films&&watching?actor.seed%2?'photo':'phone':undefined
        lift(actor,dt)
      }
      return hit&&Math.hypot(p.speed,p.side)>2
    },
    dispose(){for(const {actor} of people){const i=stage.cast.indexOf(actor as Person);if(i>=0)stage.cast.splice(i,1)}}
  }
}

function create(stage:Stage):Run{
  const {player:p,traffic,world}=stage
  const restore=stage.closedRoads()
  stage.weather(22,'Clear')
  seat(stage,startPose,true)
  document.body.classList.add('trial','meet')
  const people=crowd(stage)
  let g=new Meet(),cars:Motorist[]=[],driver=rival(),cheer:{car:Motorist;left:number}[]=[],record=best(),improved=false
  let pressing=false
  const mine=new Set<Motorist>()
  // Street traffic empties its list when it stops, a frame after the start.
  const place=()=>{
    if(!traffic.cars.includes(cars[0]))traffic.cars=[...traffic.cars.filter(c=>!mine.has(c)),...cars]
  }
  const clear=()=>{traffic.cars=traffic.cars.filter(c=>!mine.has(c));mine.clear()}
  // How far each run got and what it touched: `zp_mission` has no room for it.
  const report=(end:string)=>{
    if(g.started)telemetry?.used('raduga',`${end}-${g.best>=1?'lap':g.longest?'slide':'none'}-${g.hits?'hit':'clean'}`)
  }
  function restart(){
    if(!g.over)report('quit')
    g=new Meet();record=best()
    lineUp()
  }
  // Every car back where the evening began, the player's too.
  function lineUp(){
    clear()
    driver=rival();cheer=[]
    cars=[...parked.map(c=>car(c.x,c.z,c.yaw,c.shape,c.paint,c.seed)),driver.car]
    for(const c of cars)mine.add(c)
    place()
    Object.assign(p,startPose)
    p.board(p.model)
    p.y=world.ground(p.x,p.z,undefined,true)
    p.impact=undefined;p.impactDelay=0
  }
  // Drivers round the ring flash their lights, and some lean on the horn.
  const applaud=(count:number)=>{
    const ready=cars.filter(c=>c!==driver.car&&!c.knock&&!cheer.some(o=>o.car===c))
    for(const c of ready.sort((a,b)=>(a.seed*g.elapsed)%7-(b.seed*g.elapsed)%7).slice(0,count)){c.startled=true;cheer.push({car:c,left:1.1})}
  }
  restart()
  return {
    captures:false,restart,
    card:result=>({eyebrow:tr('Каскад «Райдуга»'),title:!result?tr('Ніч на Райдузі'):improved?tr('Новий рекорд!'):g.over==='left'||g.over==='out'?tr('Ви поїхали'):tr('Усі роз’їжджаються'),goals:rules()}),
    frame(dt){
      place()
      const wet=winter
      driver.frame(dt,p.x,p.z,wet)
      for(const c of cars)if(c!==driver.car)coast(c,dt,wet)
      cheer=cheer.filter(o=>{o.left-=dt;if(o.left<=0)o.car.startled=false;return o.left>0})
      const event=g.frame(dt,p,people.frame(dt,g.sliding||driver.car.speed>3))
      if(event==='lap')applaud(Math.min(3,Math.floor(g.laps)))
      else if(event==='turned')applaud(3)
      else if(event==='stuck'||event==='astray'||event==='out'){
        telemetry?.used('raduga','back-'+event)
        lineUp();stage.seated()
        stage.toast(event==='stuck'?tr('Авто знову на старті'):stage.touch?tr('Ви знову на старті. Завершити можна кнопкою ★'):tr('Ви знову на старті. Завершити — J'))
      }
      else if(event==='full'){applaud(7);stage.toast(tr('Уся Райдуга дивиться на вас'))}
      const coach=g.best<1&&g.cue==='brake'
      if(coach!==pressing)document.body.classList.toggle('tapBrake',pressing=coach)
      if(!g.over)return
      report(g.over)
      improved=g.best>record&&g.best>=.1
      if(improved)try{playerStore.setItem(recordKey,String(g.best))}catch{/* Storage unavailable. */}
      return {met:g.met,rows:[
        [tr('Найдовша серія'),laps(g.best)+tr(' кола')],
        [tr('Рекорд'),laps(Math.max(record,g.best))+tr(' кола')],
        [tr('Час'),time(g.elapsed)]]}
    },
    hud(){
      const line=!g.started?tr('Газ для старту'):g.cue==='back'?tr('Поверніться на площу'):
        g.best<1?g.cue==='brake'?stage.touch?tr('Торкніться «Гальмо»!'):tr('Натисніть пробіл!'):tr('Газ і кермо вбік до краю'):
        g.streak?laps(g.laps)+tr(' кола поспіль'):tr('Крутіться боком')
      return {line,meters:[
        {label:tr('Глядачі'),value:g.mood,low:g.mood<.2},
        {label:tr('Серія'),text:laps(g.best)},
        {label:tr('Рекорд'),text:record?laps(record):'–'}]}
    },
    probe:()=>g,
    dispose(){
      if(!g.over)report('quit')
      people.dispose();clear()
      restore()
      document.body.classList.remove('trial','meet','tapBrake')
    }
  }
}
const rules=():[string,string,string]=>[tr('3 кола боком поспіль'),tr('Захопити всіх глядачів'),tr('Нікого не зачепити')]
export const game:Game={create,goals:rules,
  help:touch=>touch?tr('Тримайте газ, кермо вбік до краю. Щойно авто розженеться, коротко торкніться «Гальмо», і так щоразу. Після першого кола міняйте напрямок.'):tr('Тримайте газ і кермо вбік. Щойно авто розженеться, коротко натисніть пробіл, і так щоразу. Після першого кола міняйте напрямок.')}
