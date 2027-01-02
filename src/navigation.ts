import {garagePath} from './tuningGarages.ts'
import {decimal,tr} from './i18n.ts'
import {distance,nearest,type World} from './geography.ts'
import {route} from './games/route.ts'
import type {Point} from './types.ts'

// Free-roam driving directions. The road search lives in games/route.ts.
// This follows the car along the line, names the next turn and decides
// when a new search is worth its price.
export type Turn='ahead'|'left'|'right'|'back'
export interface Way{
  guide:{next:Point;metres:number;path:Point[];road:true}
  turn:Turn
  // Metres to the turn, absent when the line runs straight to the end.
  ahead?:number
  arrived:boolean
  // Metres left on foot from the kerb where the road ends.
  walk:number
}
export const gps={
  // Straying is measured from the closest the car has been to the line,
  // so a start deep in a yard is not a detour.
  stray:25,drift:15,
  every:2000,retry:30,
  arrive:12,walk:120
}
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const heading=(a:Point,b:Point)=>Math.atan2(b[0]-a[0],a[1]-b[1])

// The point a given distance down a line.
export function along(path:readonly Point[],left:number):Point{
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],d=distance(a,b)
    if(d>=left&&d)return [a[0]+(b[0]-a[0])*left/d,a[1]+(b[1]-a[1])*left/d]
    left-=d
  }
  return path.at(-1)!
}

export const metres=(m:number)=>{
  const near=m<100?Math.round(m):Math.round(m/10)*10
  return near<1000?near+tr(' м'):decimal((m/1000).toFixed(1))+tr(' км')
}

// Compare the street on both sides of a corner, not its two edges. A kerb
// drawn with many short edges is one turn and a gentle curve is none.
const reach=20,corner=.66,merge=25
function corners(road:Point[],at:number[]){
  const found:{s:number;angle:number}[]=[],end=at[road.length-1],back=road.slice().reverse()
  for(let i=1;i<road.length-1;i++){
    if(at[i]<1||end-at[i]<1)continue
    const angle=wrap(heading(road[i],along(road,at[i]+reach))-heading(along(back,end-at[i]+reach),road[i]))
    if(Math.abs(angle)<corner)continue
    const last=found.at(-1)
    if(last&&at[i]-last.s<merge&&last.angle*angle>0){
      if(Math.abs(angle)>Math.abs(last.angle)){last.s=at[i];last.angle=angle}
    }else found.push({s:at[i],angle})
  }
  return found
}

function plot(from:Point,goal:Point,path:Point[]){
  const at=[0]
  for(let i=1;i<path.length;i++)at.push(at[i-1]+distance(path[i-1],path[i]))
  // The search ends with a hop from the carriageway to the mark itself.
  const hop=path.length>2&&path.at(-1)===goal
  const road=hop?path.slice(0,-1):path,kerb=road.at(-1)!,walk=distance(kerb,goal)
  return {path,at,kerb,walk,road:at[road.length-1],turns:corners(road,at),
    // A mark across the yard from a parked car is not reached before the car moves.
    drop:walk<=gps.stray||walk<=gps.walk&&distance(from,kerb)>2*gps.arrive}
}

export function navigation(world:World,find:typeof route=route){
  let goal:Point|undefined,line:ReturnType<typeof plot>|undefined
  let asked:Point=[0,0],last=0,done=0,closest=Infinity
  function search(pos:Point,now:number){
    const path=garagePath(pos,goal!,find(world,pos,goal!))
    line=path&&plot(pos,goal!,path)
    asked=pos;last=now;done=0;closest=Infinity
  }
  // Look near the last known spot only. The line may cross itself on an
  // interchange or come back along the other carriageway.
  function project(pos:Point){
    const {path,at}=line!
    let off=Infinity,index=1,q=path[0]
    for(let i=1;i<path.length;i++){
      if(at[i]<done-60||at[i-1]>done+150)continue
      const p=nearest(...pos,path[i-1],path[i]),d=distance(pos,p)
      if(d<off){off=d;index=i;q=p}
    }
    return {off,index,q}
  }
  return {
    reset(){goal=line=undefined},
    frame(pos:Point,yaw:number,target:Point,now:number):Way|undefined{
      if(goal!==target){goal=target;search(pos,now)}
      let spot=line&&project(pos)
      if(now-last>=gps.every&&(spot?spot.off>Math.max(gps.stray,closest+gps.drift):distance(pos,asked)>gps.retry)){
        search(pos,now)
        spot=line&&project(pos)
      }
      if(!line||!spot)return
      const {path,at,kerb,walk,road,turns,drop}=line,{off,index,q}=spot
      closest=Math.min(closest,off)
      done=at[index-1]+distance(path[index-1],q)
      const rest=[q,...path.slice(index)],next=turns.find(t=>t.s>done-3)
      const wrong=done<road-gps.arrive&&Math.abs(wrap(heading(q,along(rest,10))-yaw))>2.1
      return {
        guide:{next:along(rest,28),metres:at.at(-1)!-done,path:rest,road:true},
        turn:wrong?'back':!next?'ahead':Math.abs(next.angle)>2.6?'back':next.angle>0?'right':'left',
        ahead:wrong||!next?undefined:Math.max(0,next.s-done),
        arrived:distance(pos,goal)<gps.arrive||drop&&distance(pos,kerb)<gps.arrive,
        walk
      }
    }
  }
}
