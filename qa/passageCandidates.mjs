// Geometry-only review list. A recess or an expansion joint is not evidence
// of public access. Require photographs before emitting a new portal.
import city from '../data/city.json' with {type:'json'}
import details from '../data/details.json' with {type:'json'}
import {alleyEnds} from '../src/alleyPlan.ts'
import {rows} from '../src/passageRows.ts'
import {poliakPassages} from '../src/poliakPassagePlan.ts'
import {World,inside,distance,nearest} from '../src/geography.ts'
import {courtArches,inCourtArch} from '../src/courtyardArchPlan.ts'
const world=new World(process.argv.includes('--review')?{...city,details}:city)
const edges=b=>b.p.map(([x,z],i)=>{
  const [a,c]=b.p.at(i-1),w=Math.hypot(a-x,c-z)
  return {x,z,i,w,u:(a-x)/w,v:(c-z)/w}
})
const lines=[],gaps=new Map()
for(const b of city.buildings){
  if(!b.number||b.levels<2||!['yes','apartments','residential','commercial','university'].includes(b.type))continue
  const parts=edges(b)
  for(const f of parts){
    const at=(t,d)=>[f.x+t*f.u+d*f.v,f.z+t*f.v-d*f.u]
    if(f.w>=24){
      const shoulders=[]
      for(const g of parts){
        if(g.w<4||g.w>10||g.u*f.u+g.v*f.v>-.96)continue
        const dx=g.x+g.u*g.w/2-f.x,dz=g.z+g.v*g.w/2-f.z
        const t=dx*f.u+dz*f.v,d=dx*f.v-dz*f.u
        if(d<4||d>23||t<2||t>f.w-2)continue
        if([.1,.5,.9].every(k=>inside(...at(t,d*k),b.p)))shoulders.push([t,d,g.i])
      }
      for(const [t,d,j] of shoulders)for(const [s,h,k] of shoulders){
        if(s-t<12||Math.abs(t+s-f.w)>f.w*.13||Math.abs(d-h)>3)continue
        lines.push(['pair',b.id,b.number,f.i,j,k,...at(t,0),...at(s,0)])
      }
    }
    // A narrow gap at the end of a long wing can have a connector
    // above it even if no road or building covers its centre.
    if(Math.max(f.w,parts[(f.i+1)%parts.length].w)<12)continue
    for(const other of world.near(f.x,f.z).walls){
      if(b.id===other.id||!other.number||other.levels<2)continue
      for(const [x,z] of other.p){
        const gap=Math.hypot(x-f.x,z-f.z)
        if(gap<2.8||gap>7.8)continue
        const u=(x+f.x)/2,v=(z+f.z)/2
        if(world.wall(u,v,.55))continue
        const key=[Math.min(b.id,other.id),Math.max(b.id,other.id),u,v].join()
        if(gaps.has(key))continue
        const line=['gap',b.id,b.number,other.id,other.number,f.i,u,v]
        gaps.set(key,line)
        lines.push(line)
      }
    }
  }
}

// Count interior vertices twice so an endpoint at a junction cannot
// masquerade as a path that stops just short of a wall.
const degree=new Map()
for(const {p} of city.roads)p.forEach((point,i)=>{
  const key=point.join()
  degree.set(key,(degree.get(key)??0)+(i===0||i===p.length-1?1:2))
})
for(const {p,type,id} of city.roads){
  if(!['footway','service','living_street','path'].includes(type)||p.length<2)continue
  for(const [end,start] of [[p[0],p[1]],[p.at(-1),p.at(-2)]]){
    if(degree.get(end.join())!==1)continue
    const [x,z]=end,dx=x-start[0],dz=z-start[1],len=Math.hypot(dx,dz)
    if(len<1)continue
    for(const b of world.near(x,z).walls){
      if(!b.number||b.levels<2||inside(x,z,b.p))continue
      for(const f of edges(b)){
        const dot=(dx*f.v-dz*f.u)/len
        if(Math.abs(dot)<.92)continue
        const d=((f.x-x)*f.v-(f.z-z)*f.u)/dot
        if(d<0||d>5)continue
        const a=x+d*dx/len,c=z+d*dz/len,t=(a-f.x)*f.u+(c-f.z)*f.v
        if(t>=1.5&&t<=f.w-1.5)lines.push(['stub',b.id,b.number,id,type,f.i,a,c])
      }
    }
  }
}

const buildings=new Map(city.buildings.map(b=>[b.id,b]))
const filter=process.argv.find(arg=>arg.startsWith('--building='))?.split('=')[1]
const views=[],capture=process.argv.includes('--views')
// A corner can be reported by both wings. Keep every source position,
// grouping only for review so two different routes are never collapsed.
const endKey=(a,b)=>[Math.min(a,b),Math.max(a,b)].join('/')
const live=new Map(world.city.buildings.map(b=>[b.id,b]))
const reviewed=new Map([
  [164367202,'153 twin drives, heritage passport pp. 13, 20, 23'],
  [164367169,'153 side passage from Stalevariv 12'],
  [60905833,'148 blank end'],[164165399,'150 balcony screens'],[1481463844,'150 low wing'],
  [113812710,'216 attic oculi'],[162939758,'159 arched glazing'],[680080215,'212 twin passages'],
  [92417267,'171 bridge'],[91461846,'173 bridge'],[162775557,'234 paired loggias'],
  [163553678,'Metalurhiv 16'],[312042813,'Metalurhiv 8-B']
])
function review(line){
  const [kind,id,number,ref,other,edge,x,z]=line
  const b=live.get(id),second=kind==='gap'?live.get(ref):undefined
  const targets=kind==='pair'?[[x,z],line.slice(8,10)]:[[x,z]]
  const gap=kind==='gap'
  const group=gap?endKey(id,ref):String(id)
  const entries=[b,second].filter(Boolean)
  const matches=entries.flatMap(owner=>{
    const bridge=poliakPassages.get(owner)
    const gates=rows.get(owner)??[courtArches.get(owner)].filter(Boolean)
    return targets.flatMap(([a,c])=>{
      const flags=[]
      if(gap&&bridge&&inside(a,c,[...bridge.front,...bridge.rear]))flags.push('covered gap')
      if(gates.some(g=>g.style==='lintel'&&inCourtArch(g,a,c,.32,world.height)||
        Math.min(Math.hypot(g.x-a,g.z-c),Math.hypot(g.x+g.length*g.v-a,g.z-g.length*g.u-c))<=g.half+.5))flags.push('portal')
      if(owner.entrances?.some(([u,v])=>Math.hypot(a-u,c-v)<2))flags.push('mapped door')
      if(world.doors.get(owner)?.some(({p})=>distance([a,c],p)<2))flags.push('door plan')
      if(gap&&[...alleyEnds.get(owner)?.values()??[]].some(end=>end.other.id===(owner===b?ref:id)))flags.push('parallel ends')
      const cell=world.near(a,c)
      if(cell.solids.some(r=>['wall','fence'].includes(r.kind)&&r.p.slice(1).some((p,i)=>distance([a,c],nearest(a,c,r.p[i],p))<2)))flags.push('barrier')
      if(cell.edges.some(e=>e.r.id!==ref&&distance([a,c],nearest(a,c,e.a,e.b))<2))flags.push('road')
      return flags
    })
  })
  if(!b||gap&&!second)matches.push('omitted footprint')
  const photos=entries.map(o=>reviewed.get(o.id)).filter(Boolean)
  return [kind,group,id,number,ref,other,edge,...targets.flat().map(x=>x.toFixed(2)),...(targets.length===1?['','']:[]),
    [...new Set(matches)].join(', ')||'inspect',photos.join(', ')||'unconfirmed'].join('\t')
}
const audit=process.argv.includes('--review')
if(audit)console.log('kind\tgroup\tbuilding\tnumber\tref\tdetail\tedge\tx\tz\tx2\tz2\tevidence\tphoto context')

// Keep the ordering stable for comparisons between extracts. Emit a view
// of each mouth separately so a wide pair still gets two close-ups.
for(const line of lines.sort((a,b)=>a[1]-b[1])){
  const [kind,id]=line,b=buildings.get(id)
  if(filter&&String(id)!==filter&&!(kind==='gap'&&String(line[3])===filter))continue
  if(audit){console.log(review(line));continue}
  if(!capture){
    console.log([...line.map(n=>typeof n==='number'?+n.toFixed(2):n),courtArches.has(b)?'indexed building':'check'].join('\t'))
    continue
  }
  const f=edges(b)[kind==='pair'?line[3]:line[5]]
  if(kind==='gap'){
    // The camera looks along the passage, normal to the line joining jambs.
    const norm=Math.hypot(line[6]-f.x,line[7]-f.z)
    f.u=(line[6]-f.x)/norm
    f.v=(line[7]-f.z)/norm
  }
  for(let i=6;i<line.length;i+=2){
    // A tapered gap sometimes needs an oblique view past a projecting wing.
    sight: for(const angle of [0,.35,-.35,.7,-.7]){
      const u=f.u*Math.cos(angle)-f.v*Math.sin(angle),v=f.v*Math.cos(angle)+f.u*Math.sin(angle)
      for(const d of [13,-13,8,-8,5,-5]){
        const x=line[i]+d*v,z=line[i+1]-d*u
        if(world.wall(x,z,.5)||[.25,.5,.75].some(k=>world.wall(x-k*d*v,z+k*d*u,.1)))continue
        views.push({id:kind+'-'+id+'-'+views.length,x,z,yaw:Math.atan2(-d*v,-d*u),pitch:.18,fov:68,hour:14})
        break sight
      }
    }
  }
}
if(capture&&!audit)console.log(JSON.stringify(views))
