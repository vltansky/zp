import {tr} from '../i18n.ts'
import {distance} from '../geography.ts'
import {Chase,close,goals,pursuits} from './chase.ts'
import {chaseMarks} from './chaseScene.ts'
import {seat} from './drive.ts'
import {route} from './route.ts'
import type {Motorist} from '../traffic.ts'
import type {Point} from '../types.ts'
import type {Game,Run,Stage} from './types.ts'

// Slots in the traffic model and colour lists of movingCars.ts: a dark red
// Lada 2109 and a white Octavia.
const runaway={shape:.3,paint:.53},patrol={shape:.95,paint:.01}
const seed=7
function create(stage:Stage,level:number):Run{
  const round=pursuits[level],{player:p,world,traffic}=stage,chase=new Chase(round),[u,v]=round.way,[x0,z0]=round.start
  stage.weather(round.hour,round.weather)
  stage.moving(true)
  seat(stage,{x:x0,z:z0,yaw:Math.atan2(u,-v)},false)
  let thief:Motorist|undefined,police:Motorist|undefined,marks:ReturnType<typeof chaseMarks>|undefined
  let waited=0,ticks=0,near=false,sliding=false,vx=0,vz=0,x=p.x,z=p.z
  const enter=()=>{
    const at=(d:number):[number,number]=>[p.x+Math.sin(p.yaw)*d,p.z-Math.cos(p.yaw)*d]
    const go=(d:number,look:typeof runaway,pace:number)=>traffic.dash(...at(d),Math.sin(p.yaw),-Math.cos(p.yaw),pace,look.shape,look.paint,seed,round.streets)
    thief=go(48,runaway,round.pace)
    if(!thief)return
    thief.speed=12
    police=go(24,patrol,round.pace)
    if(police){police.speed=12;police.dash!.siren=true}
    marks=chaseMarks(stage.scene,world,stage.calm)
  }
  return {
    captures:false,
    frame(dt){
      if(!thief){
        // The streets fill on the first frame after the jump.
        waited+=dt
        if(traffic.cars.length)enter()
        if(!thief&&waited>4){
          stage.toast(tr('Погоня зараз не може початися. У спільному місті спробуйте наодинці'))
          return chase.result()
        }
        return
      }
      if(!traffic.cars.includes(thief))return chase.result()
      const placed=Math.hypot(p.x-x,p.z-z)>Math.hypot(vx,vz)*dt+1.5
      x=p.x;z=p.z
      const ux=p.drive?p.speed*Math.sin(p.yaw)+p.side*Math.cos(p.yaw):0,uz=p.drive?p.side*Math.sin(p.yaw)-p.speed*Math.cos(p.yaw):0
      vx=ux;vz=uz
      const gap=distance([x,z],[thief.x,thief.z]),slides=!!thief.knock
      // A bump of the runaway is the player's own doing and costs no star.
      if(slides&&!sliding&&gap<8){
        chase.ram()
        if(!chase.stopped)stage.toast(tr('Є! Він втрачає швидкість'))
      }
      sliding=slides
      if(!placed&&p.drive&&!(slides&&gap<8))chase.car.ride(vx,vz,ux,uz,dt)
      const stopped=chase.stopped,event=chase.frame(dt,gap,p.drive?p.speed:0,slides?Infinity:thief.speed,(p.x-thief.x)*thief.u+(p.z-thief.z)*thief.v>1)
      if(chase.stopped&&!stopped){
        stage.toast(tr('Йому нікуди їхати! Станьте поруч'))
        if(police?.dash)police.dash.siren=false
      }
      thief.dash!.pace=chase.pace(gap)
      if(police?.dash)police.dash.pace=chase.patrol(distance([police.x,police.z],[thief.x,thief.z]))
      if(event)return chase.result()
      if(!chase.stopped&&near!==gap<close){
        near=!near
        if(chase.elapsed>3)stage.toast(near?tr('Бачимо його! Тримайтеся поруч'):tr('Відстаєте, наздоганяйте'))
      }
      ticks+=dt
      if(ticks>.25){
        ticks=0
        const to:Point=[thief.x,thief.z]
        stage.guide([x,z],gap>70?route(world,[x,z],to)??[[x,z],to]:[[x,z],to])
      }
      marks!.frame(dt,thief,police)
    },
    hud:()=>({left:Math.max(0,chase.left),
      line:chase.stopped?tr('Зупиніться поруч із дев’яткою'):!p.drive?tr('Поверніться в авто'):near?tr('Тримайтеся поруч або заблокуйте йому шлях'):tr('Наздоженіть вишневу дев’ятку'),
      meters:[{label:tr('Патруль перекриває дорогу'),value:chase.stopped?1:chase.closed}]}),
    probe:()=>({chase,thief,police}),
    dispose(){
      marks?.dispose()
      // They drive on as ordinary cars and leave with the rest.
      for(const c of [thief,police])if(c)c.dash=undefined
      stage.moving(false)
    }
  }
}
export const game:Game={goals:l=>goals(pursuits[l]),create,
  help:touch=>(touch?tr('Джойстик веде авто.'):tr('W A S D ведуть авто, пробіл гальмує ручником.'))+tr(' Тримайтеся ближче ніж за ')+close+tr(' метрів від утікача. Щоб упоратися швидше, підштовхніть його або станьте впоперек дороги.')}
