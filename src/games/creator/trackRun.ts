import {keyCap} from '../../cardKeys.ts'
import {tr} from '../../i18n.ts'
import {telemetry} from '../../telemetry.ts'
import {Race,time,type Course} from '../race.ts'
import {raceRun} from '../raceRun.ts'
import type {Stage} from '../types.ts'

export function driveTrack(stage:Stage,course:Course,community:boolean,done:(message:string,trace?:number[][])=>void){
  const race=new Race(course),run=raceRun(stage,race),p=stage.player
  const bar=document.createElement('div'),info=document.createElement('span'),quit=document.createElement('button')
  bar.id='goldRace'
  quit.innerHTML=tr('Вийти із заїзду')+keyCap('Backspace',stage.touch)
  bar.append(info,quit);stage.root.append(bar)
  stage.seated()
  const id=community?'race-community':'race-test',trace:number[][]=[]
  let sample=0,refresh=0,ended=false
  telemetry?.mission(id,'start',performance.now())
  function stop(finished:boolean,quit=false){
    if(ended)return
    ended=true
    telemetry?.mission(id,finished?'done':quit?'quit':'failed',performance.now())
    // The creator runs outside the mission desk, so it owns the weather and input cleanup.
    window.removeEventListener('keydown',key,true)
    bar.remove();run.dispose();stage.restoreWeather()
    done(finished?tr('Місце')+' '+race.place+'/4 · '+time(race.elapsed):quit?'':tr('Не фінішували'),finished?trace:undefined)
  }
  function key(e:KeyboardEvent){
    if(e.key==='Backspace'){e.preventDefault();e.stopPropagation();stop(false,true)}
  }
  window.addEventListener('keydown',key,true)
  quit.onclick=()=>stop(false,true)
  const input={x:0,y:0,lift:0,act:false}
  return {frame(dt:number){
    if(ended)return
    const before=race.passed
    const result=run.frame(dt,input)
    sample+=dt
    if(sample>=.28||before!==race.passed){
      trace.push([Math.max(1,Math.round(sample*1000)),Math.round(p.x*10)/10,Math.round(p.z*10)/10])
      sample=0
    }
    if(result)return stop(result.seconds!==undefined)
    refresh-=dt
    if(refresh<=0||before!==race.passed){
      const hud=run.hud()
      info.textContent=hud.line+' · '+race.place+'/4 · '+tr('Ворота')+' '+race.passed+'/'+race.gates.length+' · '+Math.ceil(hud.left!)+tr(' с')
      refresh=.15
    }
  }}
}
