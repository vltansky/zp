import {buildingStyle} from '../src/buildingStyle.ts'
import {pageProps} from '../src/damageParts.ts'
import {applyFloorGuesses} from '../src/floorGuess.ts'
import {World,distance,inside,isDrive,key,nearest,size} from '../src/geography.ts'
import {street} from '../src/street.ts'
import type {City,Point} from '../src/types.ts'

export type Found={kind:string;x:number;z:number}
const named:Record<string,string>={bench:'bench',street_lamp:'lamp'}
const near=(a:Point,b:Point)=>distance(a,b)<1

/** What the game puts on the ground round a point, and what the data asks for but the game leaves out. */
export function drawnNear(city:City,[x,z]:Point,r:number){
  applyFloorGuesses(city.buildings)
  const w=new World(city),props:Found[]=[]
  for(let i=Math.floor((x-r)/size);i<=Math.floor((x+r)/size);i++)for(let j=Math.floor((z-r)/size);j<=Math.floor((z+r)/size);j++){
    const cell=w.cells.get(key(i,j))
    if(!cell)continue
    const build=street(w,cell,0,[],[])
    let step=build.next()
    while(!step.done)step=build.next()
    for(const p of pageProps.get(step.value)??[])if(distance([p.x,p.z],[x,z])<=r)props.push({kind:p.kind,x:p.x,z:p.z})
  }
  const missing=w.city.items.filter(o=>named[o.type]&&distance(o.p,[x,z])<=r&&!props.some(p=>p.kind===named[o.type]&&near([p.x,p.z],o.p)))
    .map(o=>({kind:named[o.type],x:o.p[0],z:o.p[1],why:why(w,o.p)}))
  const buildings=w.city.buildings.filter(b=>inside(x,z,b.p)||b.p.some((a,i)=>distance([x,z],nearest(x,z,a,b.p[(i+1)%b.p.length]))<=r))
    .map(b=>{const s=buildingStyle(b);return {id:b.id,type:b.type,number:b.number,name:b.name,levels:s.levels}})
  return {props,missing,buildings}
}
function why(w:World,p:Point){
  const road=w.near(...p).edges.find(e=>isDrive(e.r)&&distance(nearest(...p,e.a,e.b),p)<e.r.w/2+.8)
  if(road)return `it stands on a road or driveway (${road.r.id}) or at its edge`
  if(w.wall(...p,.5))return 'it stands in a wall'
  if(w.wet(...p))return 'it stands in water'
  return 'the game has a rule against it: read the code that draws this kind'
}
/** Props of `after` that `before` lacks, and the other way round. */
export function changes(before:Found[],after:Found[]){
  const lacks=(list:Found[],p:Found)=>!list.some(q=>q.kind===p.kind&&distance([p.x,p.z],[q.x,q.z])<.1)
  return {added:after.filter(p=>lacks(before,p)),gone:before.filter(p=>lacks(after,p))}
}
