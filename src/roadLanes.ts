import type {City,Point,Road} from './types.ts'

// Streets whose tags disagree with the 2016 panoramas. Lengths in metres,
// read against the 2.4 m camera height: docs/places/road-lanes.md.
const main=/^(trunk|primary|secondary|tertiary)$/
const hrebelna=new Set([29012440,198421045,521359560,521359562,521359564,534994017,833443649,1276443044,1276443045])
// Continuous undivided carriageway at Bazarna between the two medians.
// Keep the mapped cross-section of 542262042 through both approaches.
const bazarna=[29498195,504984636,1082859189,542262041]
const measured=new Map<number,Partial<Road>>([
  ...bazarna.map(id=>[id,{w:13.4,lanes:4}] as const),
  // The uphill carriageway carries two lanes as far as вулиця Перемоги.
  [36771912,{w:6.7,lanes:2}],
  // Four lanes with a double line, the same section as Аванкамерний міст.
  ...[...hrebelna].map(id=>[id,{w:13.4,lanes:4}] as const),
])

// Between площа Запорізька and the bridge in the park the two mapped axes run
// 11 to 19.5 m apart, so the grass between them came out up to 9.5 m wide. The
// 2016 panoramas and the satellite show one even strip along the whole run and
// carriageways about 12.4 m wide (#388, #389).
const strip=2.6,wide=12.4
const northbound=new Set([25482515,970897781,916267611,163080377])
const southbound=new Set([970897779,213848575,162975656,57016218])

function onto([x,z]:Point,roads:Road[]):Point|undefined{
  let best=30,hit:Point|undefined
  for(const {p} of roads)for(let i=1;i<p.length;i++){
    const [ax,az]=p[i-1],dx=p[i][0]-ax,dz=p[i][1]-az
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)))
    const q:Point=[ax+t*dx,az+t*dz],d=Math.hypot(q[0]-x,q[1]-z)
    if(d<best){best=d;hit=q}
  }
  return hit
}

/** Moves both axes to the same distance from the middle of the grass. Side
 * streets, crossings and driveways that end on a moved node follow it. */
function evenMedian(roads:Road[]):Map<string,Point>{
  const sides=[northbound,southbound].map(ids=>roads.filter(r=>ids.has(r.id)))
  const moved=new Map<string,Point>()
  sides.forEach((own,i)=>{
    for(const r of own)for(const p of r.p){
      const q=onto(p,sides[1-i])
      if(!q)continue
      const d=Math.hypot(p[0]-q[0],p[1]-q[1]),k=.5+(strip+wide)/2/d
      moved.set(String(p),[+(q[0]+(p[0]-q[0])*k).toFixed(2),+(q[1]+(p[1]-q[1])*k).toFixed(2)])
    }
  })
  return moved
}

// Crossings and lights mapped on the axis keep their place along it.
function withAxis<T extends {p:Point}>(item:T,roads:Road[],moved:Map<string,Point>):T{
  for(const {p} of roads)for(let i=1;i<p.length;i++){
    const [ax,az]=p[i-1],dx=p[i][0]-ax,dz=p[i][1]-az,len=dx*dx+dz*dz
    const t=((item.p[0]-ax)*dx+(item.p[1]-az)*dz)/len
    if(t<0||t>1||Math.abs((item.p[0]-ax)*dz-(item.p[1]-az)*dx)/Math.sqrt(len)>.6)continue
    const a=moved.get(String(p[i-1]))??p[i-1],b=moved.get(String(p[i]))??p[i]
    return {...item,p:[0,1].map(k=>+(item.p[k]+(1-t)*(a[k]-p[i-1][k])+t*(b[k]-p[i][k])).toFixed(2)) as Point}
  }
  return item
}

/** A two-way road without a lane count carries as many lanes each way.
 * Dividing its width alone gave three on every eleven metre avenue. */
function evenLanes(r:Road){
  if(r.oneway||r.lanes||!main.test(r.type))return r.lanes
  return Math.round(r.w/3.4)===3?4:undefined
}

export function withLanes(city:City):City{
  const moved=evenMedian(city.roads)
  const axes=city.roads.filter(r=>northbound.has(r.id)||southbound.has(r.id))
  return {...city,items:city.items.map(o=>o.type==='crossing'?withAxis(o,axes,moved):o),
    ...city.signals&&{signals:city.signals.map(s=>withAxis(s,axes,moved))},
    roads:city.roads.map(r=>{
    if(r.p.some(p=>moved.has(String(p))))r={...r,p:r.p.map(p=>moved.get(String(p))??p)}
    const fixed=northbound.has(r.id)||southbound.has(r.id)?{w:wide,lanes:3}:measured.get(r.id)
    if(fixed)r={...r,...fixed}
    const lanes=evenLanes(r)
    return lanes===r.lanes?r:{...r,lanes}
  })}
}
