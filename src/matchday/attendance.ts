// Match attendance: one zp_match summary per player per hourly match, sent when the
// match ends, the next one starts or the page goes away. Nothing is sent per goal.
import {arenaCentre,arenaTilt} from '../arenaPlan.ts'
import {telemetry} from '../telemetry.ts'
import type {Goal} from './match.ts'
import {matchdayForced,matchWindow} from './schedule.ts'

type Came='notice'|'marker'|'none'
let came:Came='none',cameHour=-1
/** The player asked the map for the way to the arena: from the event notice, or from the map list. */
export function matchWay(from:'notice'|'marker'){
  came=from
  cameHour=matchWindow(Date.now(),false).hourKey
}

const cos=Math.cos(arenaTilt),sin=Math.sin(arenaTilt)
// The level apron under the pitch, the stands and the plaza around them (arenaGrade).
function onGrounds(x:number,z:number){
  const a=x-arenaCentre[0],b=z-arenaCentre[1],u=a*cos-b*sin,v=a*sin+b*cos
  return u>-84&&u<70&&v>-88&&v<87
}

type Visit={hour:number,kickoff:number,seconds:number,goals:number,stand:boolean,flag:boolean,whistle:boolean,
  seen:boolean,forced:boolean,came:Came}

export function attendance(){
  let visit:Visit|undefined,goal:Goal|undefined,observed=false
  function send(){
    if(!visit)return
    const v=visit
    visit=undefined
    if(v.seconds<5)return
    telemetry?.match({kickoff:Math.round(v.kickoff/1000),seconds:Math.round(v.seconds),goals:v.goals,
      came:v.came,stand:v.stand?'yes':'no',flag:v.flag?'yes':'no',whistle:v.whistle?'yes':'no',forced:v.forced?'yes':'no'})
  }
  addEventListener('pagehide',send)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)send()})
  return {
    /** Once a frame while the match scene runs. */
    frame(dt:number,p:{x:number,z:number},stand:boolean,flag:boolean,goalNow:Goal|undefined,known:boolean){
      const now=Date.now(),w=matchWindow(now,false)
      // A new goal object appears once the ball has crossed the line. The first observed
      // state is only the starting point: a player arriving later did not see earlier goals.
      if(known){
        if(goalNow&&goalNow!==goal&&observed&&visit&&w.state==='live'&&w.hourKey===visit.hour&&onGrounds(p.x,p.z)&&!document.hidden)visit.goals++
        goal=goalNow
        observed=true
      }
      if(visit&&(w.state!=='live'||w.hourKey!==visit.hour)){
        // The match ran to its end while the player was still on the grounds.
        if(w.state!=='live'&&w.hourKey===visit.hour+1&&visit.seen&&onGrounds(p.x,p.z))visit.whistle=true
        send()
      }
      if(w.state!=='live'||document.hidden||!onGrounds(p.x,p.z))return
      visit??={hour:w.hourKey,kickoff:w.kickoffAt,seconds:0,goals:0,stand:false,flag:false,whistle:false,
        seen:false,forced:matchdayForced,came:came!=='none'&&(cameHour===w.hourKey||cameHour===w.hourKey-1)?came:'none'}
      if(dt>0&&dt<2)visit.seconds+=dt
      visit.seen=true
      if(stand)visit.stand=true
      if(stand&&flag)visit.flag=true
    }
  }
}
