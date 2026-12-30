import {distance,inArea,isDrive,nearest,size,type World} from './geography.ts'
import {walkerView} from './walkerView.ts'
import {pavement,type Band} from './pavement.ts'
import type {Place,Point,Road} from './types.ts'

// Local metres along one straight segment. Positive transverse is to the right.
export function surveyAxes(a:Point,b:Point){
  const len=distance(a,b)
  if(!len)throw Error('Нульова довжина ділянки')
  const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
  const at=(s:number,t:number):Point=>[a[0]+s*u-t*v,a[1]+s*v+t*u]
  const project=([x,z]:Point):Point=>[(x-a[0])*u+(z-a[1])*v,(z-a[1])*u-(x-a[0])*v]
  return {at,project,len}
}

// Use a named road when one is close to the arrival. Keep an unnamed
// access lane if the alternative would put the arrival outside the plan.
function baseline(w:World,place:Place,addressStreet?:string){
  if(place.id==='festival'){
    const road=w.city.roads.find(r=>r.id===163094772)!
    return {road,axes:surveyAxes(road.p[1],road.p[0])}
  }
  type Span={road:Road;a:Point;b:Point;gap:number}
  let closest:Span|undefined,named:Span|undefined,frontage:Span|undefined
  for(const road of w.city.roads){
    if(!isDrive(road)||road.bridge||road.id<=0)continue
    for(let i=1;i<road.p.length;i++){
      const a=road.p[i-1],b=road.p[i]
      if(distance(a,b)<25)continue
      const gap=distance(place.p,nearest(...place.p,a,b))
      // An address on a corner may be closer to the side street. Prefer
      // the named frontage while the address can still fit the 400 m plan.
      if(addressStreet&&road.name===addressStreet&&gap<=165&&(!frontage||gap<frontage.gap))frontage={road,a,b,gap}
      if(!closest||gap<closest.gap)closest={road,a,b,gap}
      if(road.name&&gap<=115&&(!named||gap<named.gap))named={road,a,b,gap}
    }
  }
  const edge=frontage??named??closest
  if(!edge)throw Error('Не знайдено ділянки дороги')
  const {road,a,b}=edge
  const axis=surveyAxes(a,b)
  if(axis.len<=150)return {road,axes:axis}
  const start=Math.max(0,Math.min(axis.len-150,axis.project(place.p)[0]-75))
  return {road,axes:surveyAxes(axis.at(start,0),axis.at(start+150,0))}
}

export function streetPlan(w:World,place:Place,addressStreet?:string){
  const view=walkerView(place)
  const arrival:Place=view?{...place,p:[view.x,view.z],target:[view.x+Math.sin(view.yaw),view.z-Math.cos(view.yaw)]}:place
  const {road,axes}=baseline(w,arrival,addressStreet)
  const {project,at}=axes
  const middle=axes.len/2
  const centre=at(middle,0)
  const near=(p:Point)=>distance(p,centre)<300
  // A straight road can cross the entire viewport with both ends outside.
  const visible=(p:Point[])=>p.some(near)||p.some((b,i)=>i>0&&near(nearest(...centre,p[i-1],b)))
  const polygon=(p:Point[])=>visible(p)||p.length>2&&near(nearest(...centre,p[p.length-1],p[0]))
  const roads=w.city.roads.filter(r=>isDrive(r)&&!r.bridge&&visible(r.p))
  const buildings=w.city.buildings.filter(b=>polygon(b.p))
  const areas=w.city.areas.filter(a=>['pedestrian','grass','flowerbed'].includes(a.type)&&(polygon(a.p)||inArea(...centre,a)))
  const plazas=areas.filter(a=>a.type==='pedestrian')
  const beds=areas.filter(a=>a.type==='flowerbed')
  const fountain=place.id==='festival'?w.city.items.find(i=>i.basin?.way===162948379):undefined
  const bands=new Set<Band>()
  const [x,z]=centre
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    const plan=pavement(w,w.near(x+i*size,z+j*size))
    for(const band of [...plan.walks,...plan.margins])bands.add(band)
  }
  const walks=[...bands].filter(b=>visible([b.a,b.b]))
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
    // Where side roads join, keep the selected segment continuous.
    const priority=(id:number)=>id===road.id?2:place.id==='festival'&&id===163094766?1:0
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
  return {...axes,arrival,road,middle,roads,buildings,areas,fountain,walks,section}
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
