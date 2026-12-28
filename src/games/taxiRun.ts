import {distance} from '../geography.ts'
import type {Person} from '../footTraffic.ts'
import type {Game,Hud,Result,Run,Stage} from './types.ts'
import {castSeed,customer} from './customers.ts'
import {seat} from './drive.ts'
import {beacon} from './marks.ts'
import {length,route} from './route.ts'
import {calls,dwell,radius,start,TaxiShift} from './taxi.ts'

const key='zp-taxi-best'
export function best(){
  try{return Math.max(0,Number(localStorage.getItem(key))||0)}catch{return 0}
}
const cash=(n:number)=>n+' грн'
function receipt(shift:TaxiShift):Result{
  const record=best()
  const rows:Result['rows']=[['За поїздки',cash(shift.fares)],['Чайові',cash(shift.tips)],['Усього',cash(shift.total)]]
  try{
    if(shift.total>record)localStorage.setItem(key,String(shift.total))
    rows.push([shift.total>record?'Новий рекорд':'Найкраща зміна',cash(Math.max(record,shift.total))])
  }catch{/* Private browsing may disable storage. */}
  return {met:[true,shift.tips>0,shift.total>record],rows}
}

function create(stage:Stage):Run{
  const {player:p,world,cast}=stage
  const shift=new TaxiShift(calls.map(({from,to})=>length(route(world,from,to)??[from,to])))
  seat(stage,{x:start[0],z:start[1],yaw:Math.atan2(.779,-.627)},false)
  const mark=beacon(stage.scene,world,radius,stage.calm)
  let guest:Person|undefined,vx=0,vz=0,ticks=0,since=0
  let path:ReturnType<typeof route>
  const clear=()=>{
    if(guest&&cast.includes(guest))cast.splice(cast.indexOf(guest),1)
    guest=undefined
  }
  const plan=()=>{path=route(world,[p.x,p.z],shift.target);since=0}
  const next=()=>{
    clear()
    if(!shift.riding){
      const {woman,waiting:[x,z],from}=shift.call
      guest=customer(world,castSeed(731+shift.index*311,{woman}),x,z,Math.atan2(from[0]-x,z-from[1]))
      cast.push(guest)
    }
    mark.at(shift.target)
    plan()
    ticks=.2
  }
  next()
  document.body.classList.add('taxi')
  return {
    captures:false,
    frame(dt){
      const ux=p.speed*Math.sin(p.yaw)+p.side*Math.cos(p.yaw),uz=p.side*Math.sin(p.yaw)-p.speed*Math.cos(p.yaw)
      if(shift.riding&&p.drive&&shift.passenger.ride(vx,vz,ux,uz,dt)>4)stage.toast(shift.call.name+' · Обережніше, будь ласка!')
      vx=ux;vz=uz
      const before=shift.total
      const event=shift.stop(dt,distance([p.x,p.z],shift.target),Math.hypot(p.speed,p.side),p.drive)
      if(shift.done)return receipt(shift)
      if(event){
        stage.toast(event==='pickup'?shift.call.name+' · '+shift.call.request:'Поїздку завершено · +'+cash(shift.total-before))
        next()
      }
      ticks+=dt;since+=dt
      if(ticks>=.2){
        ticks=0
        if(since>=4)plan()
        stage.guide([p.x,p.z],path??[[p.x,p.z],shift.target])
      }
      mark.frame(dt,shift.held/dwell)
    },
    hud():Hud{
      if(shift.done)return {line:'Зміну завершено',meters:[]}
      const {name,pickup,destination}=shift.call
      const action=shift.riding?destination:pickup
      const near=distance([p.x,p.z],shift.target)<=radius
      const line=!p.drive?'Поверніться в авто':near?(shift.held?'Зачекайте…':'Зупиніться в колі'):(shift.riding?'Висадка':'Посадка')+' · '+action
      const meters:Hud['meters']=[{label:name,text:cash(shift.fare)},{label:'Зміна',text:cash(shift.total)}]
      if(shift.riding)meters.push({label:'Чайові',text:'+'+cash(shift.tip),value:shift.passenger.condition,low:shift.passenger.condition<.5})
      return {line:(shift.index+1)+'/'+calls.length+' · '+line,meters}
    },
    probe:()=>shift,
    dispose(){clear();mark.dispose();document.body.classList.remove('taxi')}
  }
}
export const game:Game={create,
  goals:()=>['Виконайте три замовлення','Гальмуйте плавно й уникайте зіткнень, щоб отримати чайові','Побийте рекорд заробітку за зміну'],
  help:()=>'Зупиніться в колі на секунду для посадки й висадки.'}
