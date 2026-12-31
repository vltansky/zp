import type {Point} from '../types.ts'

// A meeting travels inside its link: up to five stops in metres and an hour.
// Nothing is stored anywhere, and no words are taken from the address, so a
// link can't put its own text into the game.
export interface Meet{stops:Point[];at?:number}
export const most=5
const minute=60_000,day=24*60*minute
// Metres. Nearer than this two taps are the same stop.
export const apart=25

// Friends see each other only on one server, so the link names the sender's.
export function meetLink(base:string,{stops,at}:Meet,city?:number){
  const url=new URL(base)
  url.searchParams.set('meet',stops.map(([x,z])=>Math.round(x)+'.'+Math.round(z)).join('_'))
  if(at!==undefined)url.searchParams.set('at',Math.round(at/minute).toString(36))
  if(city)url.searchParams.set('city',String(city))
  return url.href
}
export function readMeet(search:string,[l,t,r,b]:readonly number[],now=Date.now()):Meet|undefined{
  const query=new URLSearchParams(search),text=query.get('meet')
  if(!text||!/^-?\d{1,6}\.-?\d{1,6}(_-?\d{1,6}\.-?\d{1,6}){0,4}$/.test(text))return
  const stops=text.split('_').map(s=>s.split('.').map(Number) as Point)
  if(stops.some(([x,z])=>x<l||x>r||z<t||z>b))return
  const code=query.get('at')??'',at=/^[\da-z]{5,6}$/.test(code)?parseInt(code,36)*minute:NaN
  // An hour far from today is a broken link, not a plan.
  return at>now-60*day&&at<now+60*day?{stops,at}:{stops}
}
// The next round quarter of an hour at least this many minutes away.
export const quarter=(now:number,minutes:number)=>Math.ceil((now+minutes*minute)/(15*minute))*15*minute
export function phase(at:number|undefined,now:number){
  if(at===undefined)return 'open'
  return now<at-minute?'ahead':now<at+30*minute?'now':'over'
}

// Leads from stop to stop. The game clears its goal on arrival; a goal cleared
// or changed anywhere else means that the player has other plans.
export function outing(near=60){
  let stops:Point[]=[],i=0,goal:Point|undefined
  return {
    get left(){return goal?stops.length-i:0},
    start(list:Point[],map:{goal:Point|undefined}){
      stops=list.map(p=>[...p] as Point);i=0;goal=map.goal=stops[0]
    },
    /** The number of the stop just reached, once. */
    step(map:{goal:Point|undefined},x:number,z:number){
      if(!goal||map.goal===goal)return
      const here=!map.goal&&Math.hypot(x-goal[0],z-goal[1])<near
      if(!here){goal=undefined;return}
      const done=++i
      goal=stops[i]
      if(goal)map.goal=goal
      return done
    }
  }
}
