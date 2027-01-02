import {distance} from '../geography.ts'
import {clock,near,wait} from '../games/delivery.ts'
import {seat} from '../games/drive.ts'
import {guideLine} from '../games/guideLine.ts'
import {beacon} from '../games/marks.ts'
import {route} from '../games/route.ts'
import type {Game,Run,Stage} from '../games/types.ts'
import {tr} from '../i18n.ts'
import type {Errand} from './tasks.ts'

// An errand has no clock to beat and no cargo to spoil: whoever arrives has done it.
// On foot is fine too.
export class Round{
  leg=0
  elapsed=0
  held=0
  readonly errand:Errand
  constructor(errand:Errand){this.errand=errand}
  get stop(){return this.errand.stops[this.leg]}
  frame(dt:number,x:number,z:number,speed:number):'there'|'done'|undefined{
    if(!this.stop)return
    this.elapsed+=dt
    if(distance([x,z],this.stop.p)>near||Math.abs(speed)>.8){this.held=0;return}
    this.held+=dt
    if(this.held<wait)return
    this.held=0;this.leg++
    return this.stop?'there':'done'
  }
}
function create(stage:Stage,errand:Errand):Run{
  const {player:p,world}=stage,round=new Round(errand),{start,stops}=errand
  const ahead=route(world,start,stops[0].p)?.[1]??stops[0].p
  seat(stage,{x:start[0],z:start[1],yaw:Math.atan2(ahead[0]-start[0],start[1]-ahead[1])},false)
  const mark=beacon(stage.scene,world,near,stage.calm),line=guideLine(stage)
  const next=()=>{mark.at(round.stop.p);line.plan(round.stop.p)}
  let warned=false
  next()
  return {
    captures:false,
    frame(dt){
      const {stop}=round,speed=p.drive?p.speed:0,event=round.frame(dt,p.x,p.z,speed)
      if(event)stage.toast(stop.say)
      if(event==='done'){line.stop();return {met:[true,true,true],rows:[[tr('Час'),clock(round.elapsed)]]}}
      if(event){next();warned=false}
      line.frame(dt)
      if(!warned&&distance([p.x,p.z],round.stop.p)<near&&Math.abs(speed)>.8){warned=true;stage.toast(tr('Зупиніться в колі'))}
      mark.frame(dt,round.held/wait)
    },
    hud:()=>({line:round.stop?(round.leg+1)+tr(' з ')+stops.length+' · '+round.stop.name:tr('Готово!'),meters:[]}),
    probe:()=>round,
    dispose(){mark.dispose()}
  }
}
export const errandGame=(errand:Errand):Game=>({
  goals:()=>[tr('Об’їхати всі адреси'),'',''],create:stage=>create(stage,errand),
  help:touch=>touch?tr('Джойстик веде авто. Їдьте за лінією й зупиніться в колі. Поспішати не треба.'):tr('W A S D ведуть авто, пробіл гальмує. Їдьте за лінією й зупиніться в колі. Поспішати не треба.')})
