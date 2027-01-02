import {Sectors} from '../sectors.ts'
import {decimal,tr} from '../i18n.ts'
import * as T from 'three'
import {defaultModel} from '../handling.ts'
import {impacts} from '../impact.ts'
import {telemetry} from '../telemetry.ts'
import {seat} from './drive.ts'
import {discard} from './kit.ts'
import {arch,ghost,reflectors} from './raceRun.ts'
import {time as raceTime} from './race.ts'
import {Lap,Records,bump,grid,length,loop,sampleAt} from './timeTrial.ts'
import type {Game,Mission,Run,Stage} from './types.ts'

const records=new Records()
export const trial:Mission={id:'myru-trial',kind:'race',level:0,title:tr('Коло на час'),place:tr('Квартал Миру'),who:'',intro:[],win:'',lose:'',pay:0}
const time=(seconds:number)=>decimal(raceTime(seconds))
const difference=(n:number)=>(n<-.005?'−':'+')+decimal(Math.abs(n).toFixed(2))+tr(' с')

const reasons={car:tr('Зміна авто або позиції'),jump:tr('Стрибок позиції'),limit:tr('Ліміт часу')}
const driven=(lap:Lap)=>Math.round(lap.distance)+tr(' з ')+Math.round(length)+tr(' м')
// Above this speed the car no longer slows down for the corner in time.
const late=(speed:number,metres:number)=>speed*speed>10**2+2*8*metres

function create(stage:Stage):Run{
  const {player:p,world}=stage,previous=p.model
  const restore=stage.closedRoads()
  stage.weather(14,'Clear')
  p.model=defaultModel
  seat(stage,grid,true)
  const group=new T.Group(),gate=arch(false),finish=arch(true),car=ghost(0x50f1ff)
  group.add(gate,finish,car,reflectors(world,loop))
  stage.scene.add(group)
  document.body.classList.add('racing','trial')
  let lap:Lap,sectors:Sectors,hits=impacts(),version=0,since=1,near=false
  function target(){
    const g=lap.gate
    if(!g)return
    finish.visible=lap.passed===loop.length-1
    gate.visible=!finish.visible
    const marker=finish.visible?finish:gate
    marker.position.set(g.x,world.ground(g.x,g.z,undefined,true),g.z)
    marker.rotation.y=-g.yaw-g.turn/2
    since=1
  }
  // Once a page for each way an attempt can end: how, the gates passed, bumps or none.
  const ended=(how:string)=>{if(lap.elapsed)telemetry?.used('myru',how+'-'+lap.passed+'-'+(lap.hits?'hit':'clean'))}
  function rejoin(){
    const pose=lap.rejoin(({x,z,yaw})=>p.free(x,z,true,yaw))
    Object.assign(p,pose)
    p.board(defaultModel)
    p.y=world.ground(p.x,p.z,undefined,true)
    version=p.poseVersion
    lap.resume(pose)
    since=1
    telemetry?.used('myru','rejoin')
    stage.toast(tr('Повернули на трасу'))
  }
  function restart(){
    // Show what the abandoned attempt was worth.
    if(lap?.gate&&!lap.invalid&&lap.elapsed){
      ended('restart')
      if(lap.distance>50)stage.toast(tr('Проїхано ')+driven(lap))
    }
    lap=new Lap();hits=impacts();near=false
    sectors=new Sectors(trial.id)
    Object.assign(p,grid)
    p.board(defaultModel)
    p.y=world.ground(p.x,p.z,undefined,true)
    p.impact=undefined;p.impactDelay=0
    hits(p.impact)
    version=p.poseVersion
    p.tank.limited=true;p.tank.level=1
    car.visible=false
    target()
  }
  restart()
  return {
    captures:false,restart,
    card:result=>({eyebrow:tr('Квартал Миру · 790 м'),title:!result?tr('Коло на час'):result.met[1]?tr('Новий рекорд!'):near?tr('Майже рекорд!'):result.met[0]?tr('Фініш'):tr('Коло не зараховано')}),
    frame(dt){
      if(!p.drive||p.model!==defaultModel||p.poseVersion!==version)lap.invalid='car'
      if(hits(p.impact)&&!lap.invalid&&lap.hit())stage.toast(tr('Удар · +')+bump+tr(' с'))
      if(!lap.invalid&&(lap.elapsed||p.speed>0)){
        const before=lap.passed
        lap.step(dt,p,records.best)
        if(lap.passed!==before){
          target()
          if(!lap.invalid&&lap.splits.length>sectors.count)stage.toast(sectors.split(lap.splits[sectors.count]))
        }
        if(lap.gate&&!lap.invalid&&lap.stranded)rejoin()
      }else if(!lap.invalid&&p.speed<0)restart()
      if(lap.invalid||!lap.gate){
        const prior=records.best?.at(-1)?.t
        const improved=!lap.invalid&&records.save(lap.samples)
        const clean=lap.elapsed-lap.penalty
        near=!lap.invalid&&!improved&&!!prior&&(lap.elapsed-prior<=2||clean<prior)
        ended(lap.invalid||'done')
        const rows:[string,string][]=[[tr('Час кола'),time(lap.elapsed)]]
        if(lap.hits)rows.push([tr('Удари · ')+lap.hits,'+'+lap.penalty+tr(' с')])
        if(lap.invalid)rows.push([tr('Спроба не зарахована'),reasons[lap.invalid]],[tr('Проїхано'),driven(lap)])
        else if(prior){
          rows.push([tr('Різниця'),difference(lap.elapsed-prior)])
          if(!improved&&clean<prior)rows.push([tr('Без ударів був би рекорд'),time(clean)])
        }
        if(records.best)rows.push([records.saved?tr('Рекорд'):tr('Рекорд цієї сесії'),time(records.best.at(-1)!.t)])
        const times=lap.invalid?undefined:sectors.finish(lap.elapsed)
        return {met:[!lap.invalid,improved,false],rows,sectors:times?sectors.result(times):undefined}
      }
      const best=records.best
      if(best&&lap.elapsed>0&&lap.elapsed<best.at(-1)!.t){
        const q=sampleAt(best,'t',lap.elapsed)
        const gap=Math.hypot(p.x-q.x,p.z-q.z)
        car.visible=gap>1.5&&gap<200
        if(car.visible){
          car.material.opacity=Math.min(.55,(gap-1.5)*.12)
          car.position.set(q.x,world.ground(q.x,q.z,undefined,true),q.z)
          car.rotation.y=-q.yaw
        }
      }else car.visible=false
      since+=dt
      if(since>=.18){
        const g=lap.gate
        stage.guide([p.x,p.z],[[p.x,p.z],[g.x,g.z]])
        since=0
      }
    },
    hud(){
      const g=lap.gate??loop.at(-1)!,distance=Math.round(Math.hypot(g.x-p.x,g.z-p.z))
      const direction=lap.passed===loop.length-1?tr('Фініш'):Math.abs(g.turn)<.5?'↑':g.turn>0?tr('↱ Праворуч'):tr('↰ Ліворуч')
      const best=records.best?.at(-1)?.t
      const brake=Math.abs(g.turn)>=.5&&late(p.speed,distance)?tr('Гальмуйте')+' · ':''
      return {line:!lap.elapsed?tr('Газ для старту'):lap.astray?tr('Поверніться на трасу'):brake+direction+' · '+distance+tr(' м'),meters:[
        {label:tr('Час'),text:time(lap.elapsed)},
        {label:tr('Різниця'),text:lap.delta===undefined?'–':difference(lap.delta),low:(lap.delta??0)>.005},
        {label:tr('Рекорд'),text:best?time(best):'–'}]}
    },
    probe:()=>lap,
    dispose(){
      if(lap.gate&&!lap.invalid)ended('quit')
      discard(group);stage.guide([p.x,p.z]);restore()
      document.body.classList.remove('trial','racing')
      p.tank.limited=false;p.tank.level=1;p.tank.reset()
      p.model=previous
    }
  }
}
export const game:Game={create,goals:()=>[tr('Одне коло · 790 м'),tr('Пройдіть усі ворота'),tr('Випередьте тінь свого рекорду')],
  help:touch=>(touch?tr('↻ для перезапуску.'):tr('Backspace для перезапуску.'))+tr(' Удар додає 2 с, але коло триває.')+tr(' Таврія · суха дорога · один бак нітро.')}
