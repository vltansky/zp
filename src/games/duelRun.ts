import {tr} from '../i18n.ts'
import * as T from 'three'
import {Passes} from '../drivingSkills.ts'
import {greenWave} from '../signalPlan.ts'
import type {Motorist} from '../traffic.ts'
import type {Point} from '../types.ts'
import {seat} from './drive.ts'
import {Duel,avenue,close,courses,drift,goals} from './duel.ts'
import {discard} from './kit.ts'
import {arch} from './raceRun.ts'
import type {Game,Run,Stage} from './types.ts'

// Slot in the traffic model and colour list of movingCars.ts: a rust-orange
// VAZ-2107, a shade few others on the avenue have.
const look={shape:.135,paint:.904},seed=7
// The rival lines up in the lane to the left of the player's.
const lane=-3.35

function create(stage:Stage,level:number):Run{
  const course=courses[level],duel=new Duel(course),{player:p,world,traffic}=stage,[u,v]=duel.way,[x0,z0]=course.start
  const yaw=Math.atan2(u,-v)
  stage.weather(course.hour,course.weather)
  stage.moving(true)
  greenWave.value=1
  seat(stage,{x:x0,z:z0,yaw},true)
  p.tank.limited=true;p.tank.level=.4
  const grid={x:p.x,z:p.z,yaw}
  const group=new T.Group(),gate=arch(true)
  const [fx,fz]=course.finish
  gate.position.set(fx,world.ground(fx,fz,undefined,true),fz);gate.rotation.y=-yaw
  const arrow=new T.Mesh(new T.ConeGeometry(.3,.58,4).rotateX(Math.PI),new T.MeshBasicMaterial({color:0xff7a2e}))
  arrow.visible=false
  group.add(gate,arrow);group.name='Street duel'
  stage.scene.add(group)
  const signal=document.createElement('strong')
  signal.id='raceSignal'
  stage.root.append(signal)
  document.body.classList.add('racing')
  let rival:Motorist|undefined,waited=0,ticks=1,t=0,notice='',until=0,ahead:boolean|undefined
  let passes=new Passes(),contacts=p.contacts,pose=p.poseVersion,drifts=p.driftExits,vx=0,vz=0,x=p.x,z=p.z
  const say=(text:string,seconds=1.3)=>{notice=text;until=duel.elapsed+seconds}
  const gain=(share:number,name:string)=>{
    const got=Math.min(share,1-p.tank.level)
    p.tank.level+=got
    say(got>.005?name+' · +'+Math.round(got*100)+tr(' % нітро'):name+'!')
  }
  const enter=()=>{
    // Nobody in the way of the first few metres.
    traffic.cars=traffic.cars.filter(c=>{
      const along=(c.x-p.x)*u+(c.z-p.z)*v
      return along<-22||along>45||Math.abs((c.x-p.x)*v-(c.z-p.z)*u)>7
    })
    rival=traffic.dash(p.x,p.z,u,v,0,look.shape,look.paint,seed,[avenue],true)
    if(!rival)return
    const l=rival.lane
    rival.x=p.x-v*lane;rival.z=p.z+u*lane
    rival.at=(rival.x-l.a[0])*l.u+(rival.z-l.a[1])*l.v
    rival.drift=lane
    arrow.visible=true
  }
  return {
    captures:false,
    frame(dt){
      if(!rival){
        waited+=dt
        // The streets fill on the first frame after the jump.
        if(traffic.cars.length)enter()
        if(!rival&&waited>4){
          stage.toast(tr('Перегони зараз не можуть початися. У спільному місті спробуйте наодинці'))
          return duel.result()
        }
        return
      }
      if(!traffic.cars.includes(rival))return duel.result()
      if(duel.elapsed<0&&p.drive){
        Object.assign(p,grid)
        p.speed=p.steer=p.side=0
      }
      const placed=Math.hypot(p.x-x,p.z-z)>Math.hypot(vx,vz)*dt+1.5
      x=p.x;z=p.z
      const ux=p.drive?p.speed*Math.sin(p.yaw)+p.side*Math.cos(p.yaw):0,uz=p.drive?p.side*Math.sin(p.yaw)-p.speed*Math.cos(p.yaw):0
      if(!placed&&p.drive&&duel.elapsed>0)duel.car.ride(vx,vz,ux,uz,dt)
      vx=ux;vz=uz
      const event=duel.frame(dt,[x,z],[rival.x,rival.z])
      if(event)return duel.result()
      rival.dash!.pace=duel.pace()
      if(!p.drive||p.contacts!==contacts||p.touching||p.impactDelay>0||pose!==p.poseVersion)passes=new Passes()
      else{
        if(drifts!==p.driftExits)gain(drift,tr('Дрифт'))
        const n=passes.check(p,traffic,dt)
        if(n){duel.passes+=n;gain(close*n,tr('Впритул'))}
      }
      contacts=p.contacts;pose=p.poseVersion;drifts=p.driftExits
      // Changing places is news only once it is clear of the bumpers.
      const {lead}=duel
      if(Math.abs(lead)>6&&ahead!==lead>0){
        if(ahead!==undefined)say(lead>0?tr('Ви попереду!'):tr('Рома попереду!'))
        ahead=lead>0
      }
      if(duel.beaten!==undefined)say(tr('Рома вже на фініші'))
      const text=duel.elapsed<0?String(Math.ceil(-duel.elapsed)):duel.elapsed<.85?tr('РУШ!'):duel.elapsed<until?notice:''
      if(signal.textContent!==text)signal.textContent=text
      t+=dt
      arrow.position.set(rival.x,world.ground(rival.x,rival.z,undefined,true)+2.5+(stage.calm?0:.15*Math.sin(t*4)),rival.z)
      ticks+=dt
      if(ticks>.25){ticks=0;stage.guide([x,z],[[x,z],course.finish] as Point[])}
    },
    hud(){
      const lead=Math.round(duel.lead),rest=Math.max(0,Math.round(duel.length-Math.max(0,duel.own)))
      return {left:Math.max(0,duel.left),
        line:!p.drive?tr('Поверніться в авто'):tr('Фініш')+' · '+rest+tr(' м'),
        meters:[{label:Math.abs(lead)<3?tr('Рома поруч'):lead>0?tr('Рома позаду'):tr('Рома попереду'),text:Math.abs(lead)+tr(' м'),low:lead<-60},
          {label:tr('Дистанція'),text:Math.round(Math.max(0,Math.min(1,duel.own/duel.length))*100)+' %',value:duel.own/duel.length}]}
    },
    probe:()=>({duel,rival}),
    dispose(){
      discard(group);signal.remove();document.body.classList.remove('racing')
      greenWave.value=0
      // He drives on as an ordinary car and leaves with the rest.
      if(rival){rival.dash=undefined;rival.startled=false}
      stage.guide([p.x,p.z]);stage.moving(false)
      p.tank.limited=false;p.tank.level=1;p.tank.reset()
    }
  }
}
export const game:Game={goals:l=>goals(courses[l]),create,
  help:touch=>(touch?tr('Джойстик і кнопка нітро.'):tr('WASD або стрілки · Shift для нітро · пробіл для ручника.'))+tr(' На проспекті звичайний потік, а світлофори для вас зелені. Проїзд упритул повз авто додає 20 % нітро, дрифт 15 %.')}
