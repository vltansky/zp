import {arenaCentre,arenaCampus,arenaLevel,arenaTilt,stands,standWorld} from '../arenaPlan.ts'
import {tr} from '../i18n.ts'
import type {Point} from '../types.ts'
import {countdown} from '../discover/happening.ts'
import {matchdayForced,matchFinalSeconds,matchWindow} from './schedule.ts'

export type MatchSpot='stand'|'pitch'
const north=stands.find(s=>s.name==='north')!
const cos=Math.cos(arenaTilt),sin=Math.sin(arenaTilt)
/** The middle aisle of the north stand, where spectators hold the flag. */
export const matchStand:Point=standWorld(north,0,4.7)

export function arenaLocal(x:number,z:number):Point{
  const a=x-arenaCentre[0],b=z-arenaCentre[1]
  return [a*cos-b*sin,a*sin+b*cos]
}
export function atArena(x:number,z:number){
  if(Math.abs(x-arenaCentre[0])>110||Math.abs(z-arenaCentre[1])>110)return false
  const [u,v]=arenaLocal(x,z)
  return u>-84&&u<70&&v>-88&&v<87
}
export function onNorthStand(p:{x:number;z:number;y:number;drive:boolean;trip?:unknown;seat?:unknown}){
  const [u,v]=arenaLocal(p.x,p.z),d=-v-north.front
  return !!(!p.drive&&!p.trip&&!p.seat&&Math.abs(north.shift-u)<north.half+.5&&d>-1.6&&d<north.back&&p.y>arenaLevel+1)
}
export const hasArena=(city:{campuses?:{id:string}[]})=>!!city.campuses?.some(c=>c.id===arenaCampus)

export function matchStatus(now=Date.now(),forced=matchdayForced,forcedSeconds?:number){
  const w=matchWindow(now,forced)
  if(w.state==='live'){
    const seconds=forced?(forcedSeconds??0):w.seconds
    if(seconds>=matchFinalSeconds)return tr('Фінальний свисток')
    return tr('До кінця ')+countdown((matchFinalSeconds-seconds)*1000)
  }
  return tr('Початок за ')+countdown(w.kickoffAt-now)
}

/** The point and the way to face when arriving on foot. */
export function matchDestination(spot:MatchSpot,ball?:{x:number;z:number}):{p:Point;face:Point}{
  if(spot==='stand')return {p:matchStand,face:arenaCentre}
  const b:Point=ball?[ball.x,ball.z]:arenaCentre
  const p:Point=[b[0]-sin*1.25,b[1]-cos*1.25]
  return {p,face:b}
}
