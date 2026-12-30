import {playerStore} from '../playerSave.ts'
import {tr} from '../i18n.ts'
import {MeshBasicMaterial} from 'three'
import {distance} from '../geography.ts'
import type {Point} from '../types.ts'
import type {Person} from '../footTraffic.ts'
import {along} from '../navigation.ts'
import {walkGuide} from '../polyakWalk.ts'
import {Passes} from '../drivingSkills.ts'
import {castSeed,customer} from './customers.ts'
import {seat} from './drive.ts'
import {beacon} from './marks.ts'
import {Kit,discard} from './kit.ts'
import {tip} from '../crashRoll.ts'
import {launchHeight} from './launch.ts'
import {length,route} from './route.ts'
import {start} from './taxi.ts'
import {Turbo,rides,dwell,radius} from './turbo.ts'
import type {Game,Run,Stage,Result} from './types.ts'

const key='zp-turbo-taxi-best'
export function best(){
  try{return Math.max(0,Number(playerStore.getItem(key))||0)}catch{return 0}
}
const cash=(n:number)=>n+tr(' грн')
function results(t:Turbo):Result{
  const record=best()
  const rows:Result['rows']=[[tr('Ранг'),t.rank],[tr('Поїздки'),String(t.trips)],[tr('Тарифи'),cash(t.fares)],[t.longest?tr('Трюки · макс. ×')+t.longest:tr('Трюки'),cash(t.bonuses)],[tr('Усього'),cash(t.total)]]
  try{
    if(t.total>record)playerStore.setItem(key,String(t.total))
    rows.push([t.total>record?tr('Новий рекорд'):tr('Рекорд'),cash(Math.max(record,t.total))])
  }catch{/* Storage unavailable. */}
  return {met:[t.trips>0,t.longest>1,t.total>record],rows}
}

function create(stage:Stage):Run{
  const {player:p,world,cast,scene}=stage
  const t=new Turbo(rides.map(r=>length(route(world,r.from,r.to)??[r.from,r.to])))
  seat(stage,{x:start[0],z:start[1],yaw:Math.atan2(.779,-.627)},false)
  stage.moving(true)
  document.body.classList.add('taxi','turbo')
  const mark=beacon(scene,world,radius,stage.calm)
  const pointer=new Kit(),strip=new Kit()
  for(const side of [-1,1]){
    pointer.rod([0,0,-.78],[side*.61,0,.04],.12,0xffffff)
    for(const z of [-2,0,2])strip.rod([0,0,z-1],[side*4,0,z+.4],.14,0xffffff)
  }
  pointer.rod([0,0,-.72],[0,0,.84],.12,0xffffff)
  const paint=new MeshBasicMaterial({color:0xffcd39}),arrow=pointer.mesh(paint)
  const pad=strip.mesh(new MeshBasicMaterial({color:0x31ffde}))
  scene.add(arrow,pad)
  let guest:Person|undefined,path:Point[]=[],since=0,ticks=0,aim=t.target
  let passes=new Passes(),contacts=p.contacts,pose=p.poseVersion,exits=p.driftExits,air=0
  let reaction='',notice=0
  const say=(text:string)=>{reaction=text;notice=1.6}
  const clear=()=>{
    if(guest&&cast.includes(guest))cast.splice(cast.indexOf(guest),1)
    guest=undefined
  }
  const plan=()=>{
    const pos:Point=[p.x,p.z]
    path=route(world,pos,t.target)??[pos,t.target]
    since=0
  }
  const next=()=>{
    clear()
    plan()
    mark.at(t.target)
    ticks=.2
    pad.visible=t.riding
    if(t.riding){
      const mid=length(path)*.46,[x,z]=along(path,mid),b=along(path,mid+6)
      pad.position.set(x,world.ground(x,z)+.14,z)
      pad.rotation.y=-Math.atan2(b[0]-x,z-b[1])
    }else{
      const {woman,waiting:[x,z],from}=t.ride
      guest=customer(world,castSeed(1103+t.trips*71,{woman}),x,z,Math.atan2(from[0]-x,z-from[1]))
      cast.push(guest)
    }
  }
  next()
  const trick=(name:string,amount:number)=>{
    const gain=t.trick(amount)
    say((t.combo>1?tr('Ого! '):'')+name+' ×'+t.combo+' · +'+cash(gain))
  }
  return {
    captures:false,
    frame(dt){
      t.tick(dt)
      if(!t.left)return results(t)
      notice-=dt
      const pos:Point=[p.x,p.z],d=distance(pos,t.target)
      const crash=p.contacts!==contacts||p.touching||p.impactDelay>0
      if(!p.drive||crash||pose!==p.poseVersion){
        if(t.riding&&p.contacts!==contacts)say(t.ride.name+tr(' · Гей, обережніше!'))
        if(t.combo||air||p.contacts!==contacts||pose!==p.poseVersion)passes=new Passes()
        air=0;t.breakChain()
      }else if(t.riding){
        if(exits!==p.driftExits)trick(tr('Дрифт'),8)
        const count=passes.check(p,stage.traffic,dt)
        for(let i=0;i<count;i++)trick(tr('Впритул'),10)
        if(pad.visible&&p.speed>=12&&Math.hypot(p.x-pad.position.x,p.z-pad.position.z)<5){
          pad.visible=false;air=.86
        }
        if(air){
          air=Math.max(0,air-dt)
          if(!air){
            if(Math.abs(p.side)>9)tip(p,-p.side,12)
            trick(tr('Стрибок'),12)
          }
        }
      }
      launchHeight.set(p,4.905*air*(.86-air))
      contacts=p.contacts;pose=p.poseVersion;exits=p.driftExits
      const fare=t.fare,event=t.stop(dt,d,Math.hypot(p.speed,p.side),p.drive)
      if(event){
        if(event==='pickup')say(t.ride.name+' · '+t.ride.request)
        else say('+'+cash(fare)+' · +'+t.extra+tr(' с'))
        passes=new Passes()
        next()
      }
      ticks+=dt;since+=dt
      if(ticks>=.2){
        ticks=0
        let guide=walkGuide(pos,path)
        if(since>2&&distance(pos,guide.path[0])>28){plan();guide=walkGuide(pos,path)}
        aim=along(guide.path,32)
        stage.guide(pos,path)
      }
      arrow.visible=p.drive&&distance(pos,t.target)>radius
      arrow.position.set(p.x+Math.sin(p.yaw)*4,p.y+2.56,p.z-Math.cos(p.yaw)*4)
      // Tilt the compass plane towards the chase camera before turning the needle.
      arrow.rotation.set(.9,-p.yaw,0,'YXZ')
      arrow.rotateY(p.yaw-Math.atan2(aim[0]-p.x,p.z-aim[1]))
      paint.color.setHex(t.riding?0x31ffde:0xffcd39)
      mark.frame(dt,t.held/dwell)
    },
    hud(){
      const near=distance([p.x,p.z],t.target)<=radius
      const line=!p.drive?tr('Поверніться в авто'):near?tr('Пригальмуйте в колі'):notice>0?reaction:t.riding?t.ride.destination:tr('Заберіть пасажира · ')+t.ride.name
      return {line,left:t.left,meters:[{label:tr('Каса'),text:cash(t.total)},{label:tr('Тариф'),text:cash(t.fare)},
        {label:tr('Серія'),text:'×'+Math.max(1,t.combo),value:t.window/5}]}
    },
    probe:()=>t,
    dispose(){
      clear();mark.dispose();discard(arrow);discard(pad);launchHeight.delete(p)
      stage.moving(false)
      document.body.classList.remove('taxi','turbo')
    }
  }
}
export const game:Game={create,
  goals:()=>[tr('Відвозьте пасажирів і отримуйте додатковий час'),tr('Поєднуйте дрифт, близькі обгони та стрибки за 5 с · до ×5'),tr('Заробіть якнайбільше до кінця відліку')],
  help:()=>tr('Коло · до 10 км/год. Бірюзові стрілки · від 44 км/год.')}
