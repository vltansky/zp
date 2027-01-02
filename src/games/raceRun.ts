import {tr} from '../i18n.ts'
import * as T from 'three'
import {Race,courses,time} from './race.ts'
import {seat} from './drive.ts'
import {discard,Kit} from './kit.ts'
import type {Game,Run,Stage} from './types.ts'

// One merged mesh per event. Only place the first lap of a repeated
// route. Count down the last three posts before each sharp turn.
export function reflectors(world:Stage['world'],gates:Race['gates']){
  const kit=new Kit()
  for(const g of gates){
    const count=Math.round(g.len/8)
    for(let i=1;i<=count;i++){
      const back=g.len*(i-.5)/count
      const bands=Math.abs(g.turn)>.5&&i<=3?i:0
      for(const side of [-6,6]){
        const x=g.x-g.u*back-g.v*side,z=g.z-g.v*back+g.u*side
        const y=world.ground(x,z,undefined,true)
        kit.box([x,y+.44,z],[.14,.88,.14],0x173447)
        for(let j=0;j<(bands||1);j++){
          kit.box([x,y+.81-j*.19,z],[.17,.12,.17],bands?0xffb731:0x39ffdb)
        }
      }
    }
  }
  return kit.mesh(new T.MeshBasicMaterial({vertexColors:true}))
}

export function arch(finish:boolean){
  const kit=new Kit(),accent=finish?0xffc54e:0x39ffdb,ink=0x102639
  for(const side of [-1,1]){
    kit.box([side*7,2.6,0],[.29,5.2,.32],ink)
    kit.box([side*6.82,2.6,0],[.12,5.2,.34],accent)
    for(let i=0;i<3;i++)for(const sign of [-1,1]){
      kit.box([side*6.35,1.4+i*1.1+sign*.18,0],[.75,.14,.2],accent,[0,0,side*sign*.55])
    }
  }
  kit.box([0,5.2,0],[14.3,.72,.3],ink)
  for(let i=0;i<40;i++){
    kit.box([(i-19.5)*.35,5.2+(i%2?-.175:.175),0],[.35,.35,.32],accent)
  }
  return kit.mesh(new T.MeshBasicMaterial({vertexColors:true}))
}

// Non-contact silhouettes. All body parts and the marker share one draw.
export function ghost(paint:number){
  const kit=new Kit(),dark=0x102132
  kit.box([0,.59,0],[1.78,.65,4.15],paint)
    .box([0,1.02,.18],[1.58,.58,2.1],dark)
    .box([0,1.34,.18],[1.6,.09,1.99],paint)
    .box([0,.43,2.08],[1.76,.21,.1],dark)
    .box([0,1.12,1.92],[1.88,.08,.32],dark)
  for(const side of [-1,1]){
    kit.box([side*.61,.78,2.09],[.49,.14,.05],0xff2545)
    kit.box([side*.55,1,1.93],[.08,.22,.11],dark)
    kit.box([side*.2,2.43,0],[.56,.14,.14],paint,[0,0,side*.6])
    for(const z of [-1.32,1.32])kit.rod([side*.72,.34,z],[side*.94,.34,z],.34,dark,16)
  }
  return kit.mesh(new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.63,depthWrite:false}))
}

export function raceRun(stage:Stage,race:Race):Run{
  const {course,gate:first}=race,{player:p,world}=stage
  const restore=stage.closedRoads()
  stage.weather(course.hour,course.weather)
  const ready=seat(stage,{x:first.a,z:first.b,yaw:first.yaw},true)
  const grid={x:p.x,z:p.z,yaw:first.yaw}
  p.tank.limited=true;p.tank.level=1
  const group=new T.Group(),normal=arch(false),finish=arch(true)
  const cars=[0xff5478,0xffbc34,0x739aff].map(ghost)
  group.add(normal,finish,reflectors(world,race.gates.slice(0,race.perLap)),...cars)
  stage.scene.add(group)
  const signal=document.createElement('strong')
  signal.id='raceSignal'
  stage.root.append(signal)
  document.body.classList.add('racing')
  let since=1,notice='',until=0,drifts=p.driftExits
  function target(){
    const g=race.gate
    if(!g)return
    finish.visible=race.passed===race.gates.length-1
    normal.visible=!finish.visible
    const mesh=finish.visible?finish:normal
    mesh.position.set(g.x,world.ground(g.x,g.z,undefined,true),g.z)
    mesh.rotation.y=-g.yaw
    since=1
  }
  target()
  return {
    captures:false,
    frame(dt){
      if(!ready||!p.drive)return race.result()
      if(race.elapsed<0){
        Object.assign(p,grid)
        p.speed=p.steer=p.side=0
        p.tank.reset();p.tank.level=1
      }
      const previous=race.passed
      race.frame(dt,p.x,p.z)
      if(!race.gate||race.elapsed>=race.limit)return race.result()
      if(p.driftExits!==drifts){
        drifts=p.driftExits
        const gain=Math.min(.15,1-p.tank.level)
        p.tank.level+=gain
        notice=gain>.005?tr('Дрифт · +')+Math.round(gain*100)+tr(' % нітро'):tr('Дрифт!')
        until=race.elapsed+1.2
      }
      if(previous!==race.passed){
        target()
        p.tank.level=Math.min(1,p.tank.level+.22)
        if(race.passed%race.perLap===0){
          notice=tr('Коло ')+race.lapTimes.length+' · '+time(race.lapTimes.at(-1)!)
          until=race.elapsed+2
        }
      }
      const message=race.elapsed<0?String(Math.ceil(-race.elapsed)):race.elapsed<.85?tr('РУШ!'):race.elapsed<until?notice:''
      if(signal.textContent!==message)signal.textContent=message
      cars.forEach((car,i)=>{
        const d=race.rivals[i],g=race.gates.find(k=>k.distance>d)
        car.visible=!!g&&Math.abs(d-race.progress)<220
        if(!g||!car.visible)return
        const lane=(i-1)*2.25,remaining=g.distance-d
        // Rotate the lateral offset with the car so it stays continuous at turns.
        const yaw=g.yaw+g.turn*Math.max(0,1-remaining/8)
        const x=g.x-g.u*remaining+Math.cos(yaw)*lane,z=g.z-g.v*remaining+Math.sin(yaw)*lane
        car.position.set(x,world.ground(x,z,undefined,true),z)
        car.rotation.y=-yaw
      })
      since+=dt
      if(since>.2){
        since=0
        stage.guide([p.x,p.z],[[p.x,p.z],[race.gate.x,race.gate.z]])
      }
    },
    hud(){
      const g=race.gate??race.gates.at(-1)!,dx=g.x-p.x,dz=g.z-p.z
      const dist=Math.round(Math.hypot(dx,dz)),lap=Math.min(course.laps,1+Math.floor(race.passed/race.perLap))
      const wrong=dist>12&&dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw)<0
      const arrow=wrong?tr('↶ Поверніться'):Math.abs(g.turn)>.5?(g.turn>0?tr('↱ Праворуч'):tr('↰ Ліворуч')):race.passed===race.gates.length-1?tr('Фініш'):'↑'
      return {line:arrow+' · '+dist+tr(' м'),left:race.limit-Math.max(0,race.elapsed),
        meters:[{label:tr('Місце'),text:race.place+'/4'},{label:course.laps>1?tr('Коло ')+lap:tr('Ворота'),text:race.passed+'/'+race.gates.length,value:race.progress/race.total},
          {label:tr('Час'),text:time(Math.max(0,race.elapsed))}]}
    },
    probe:()=>race,
    dispose(){
      discard(group);signal.remove();document.body.classList.remove('racing')
      stage.guide([p.x,p.z]);restore()
      p.tank.limited=false;p.tank.level=1;p.tank.reset()
    }
  }
}

export const game:Game={create:(stage,level)=>raceRun(stage,new Race(level)),
  goals:l=>[l===courses.length-1?tr('Виграти фінал'):tr('Фінішувати в першій трійці'),l===courses.length-1?tr('Перемогти за ')+time(courses[l].gold+20):tr('Посісти перше місце'),tr('Час до ')+time(courses[l].gold)],
  help:touch=>(touch?tr('Джойстик і кнопка нітро.'):tr('WASD або стрілки · Shift для нітро · пробіл для ручника.'))+tr(' Проїжджайте ворота по черзі. Ворота дають 22 % нітро. У повороті ')+(touch?tr('торкніться «Гальмо» й вирівняйте джойстик'):tr('торкніться ручника, тримайте газ і вирівняйте авто'))+tr('. За дрифт ще 15 %.')}
