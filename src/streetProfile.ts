import {distance,inArea,isDrive,nearest,size,type World} from './geography.ts'
import {pavement,type Band} from './pavement.ts'
import type {Point} from './types.ts'

// Local metres. Along the straight stretch towards the south-east, then across from the administration to the fountain.
export function surveyAxes(a:Point,b:Point){
  const len=distance(a,b)
  if(!len)throw Error('Нульова довжина ділянки')
  const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
  const at=(s:number,t:number):Point=>[a[0]+s*u-t*v,a[1]+s*v+t*u]
  const project=([x,z]:Point):Point=>[(x-a[0])*u+(z-a[1])*v,(z-a[1])*u-(x-a[0])*v]
  return {at,project,len}
}

export function festivalPlan(w:World){
  const road=w.city.roads.find(r=>r.id===163094772)!
  const axes=surveyAxes(road.p[1],road.p[0])
  const {project,at}=axes
  const near=(p:Point)=>distance(p,at(75,0))<300
  const roads=w.city.roads.filter(r=>isDrive(r)&&r.p.some(near))
  const buildings=w.city.buildings.filter(b=>b.p.some(near))
  const areas=w.city.areas.filter(a=>['pedestrian','grass','flowerbed'].includes(a.type)&&a.p.some(near))
  const plazas=areas.filter(a=>a.type==='pedestrian')
  const beds=areas.filter(a=>a.type==='flowerbed')
  const fountain=w.city.items.find(i=>i.basin?.way===162948379)
  const bands=new Set<Band>()
  const [x,z]=at(75,0)
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    const plan=pavement(w,w.near(x+i*size,z+j*size))
    for(const band of [...plan.walks,...plan.margins])bands.add(band)
  }
  const walks=[...bands].filter(b=>near(b.a)||near(b.b))
  function section(s:number){
    const intersects=(a:Point,b:Point,width:number)=>{
      const [l]=project(a),[r]=project(b)
      return Math.min(l,r)-width/2<=s&&s<=Math.max(l,r)+width/2
    }
    const paths=walks.filter(b=>intersects(b.a,b.b,b.width))
    const streets=roads.flatMap(r=>r.p.slice(1).flatMap((b,i)=>{
      const a=r.p[i]
      return intersects(a,b,r.w)?[{a,b,r}]:[]
    }))
    // Where side roads join, keep the two surveyed carriageways continuous.
    const priority=(id:number)=>id===road.id?2:id===163094766?1:0
    streets.sort((a,b)=>priority(b.r.id)-priority(a.r.id))
    // Same round-ended strokes as the plan. Sample at 10 cm, keeping
    // uncovered ground unclassified, including any decorative paving.
    return sampleSection(t=>{
      const p=at(s,t)
      const covers=(a:Point,b:Point,width:number)=>distance(p,nearest(...p,a,b))<=width/2
      const road=streets.find(e=>covers(e.a,e.b,e.r.w))?.r
      if(road)return road.id
      if(paths.some(b=>covers(b.a,b.b,b.width)))return 'walk'
      if(beds.some(b=>inArea(...p,b)))return 'flowerbed'
      return plazas.some(a=>inArea(...p,a))?'plaza':'unknown'
    })
  }
  return {...axes,roads,buildings,areas,fountain,walks,section}
}

type Surface=number|'walk'|'plaza'|'flowerbed'|'unknown'
export function sampleSection(surface:(t:number)=>Surface){
  const runs:{from:number;to:number;kind:Surface}[]=[]
  for(let i=-400;i<520;i++){
    const kind=surface((i+.5)/10),last=runs.at(-1)
    if(last?.kind===kind)last.to=(i+1)/10
    else runs.push({from:i/10,to:(i+1)/10,kind})
  }
  return runs
}
