import {readFileSync} from 'node:fs'
import {World,distance,isDrive} from '../src/geography.ts'
import {closeRoads} from '../src/paths.ts'
import {looseRoad} from '../src/roadFinish.ts'
import {curbSides,pavement,stripAt} from '../src/pavement.ts'

const city=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url)))
const w=new World(city)
// Each cell contains its neighbours' geometry for filtering and paint bleed.
// Count each shared segment once, including roads split by region clipping.
const cells=[...w.cells.values()]
const edges=new Set(cells.flatMap(c=>c.edges))
const lengths=new Map(),matched=new Set()
const add=(key,value)=>lengths.set(key,(lengths.get(key)??0)+value)
for(const e of edges){
  const {a,b,r,len}=e
  if(r.footway)add(r.footway,len)
  if(r.bridge||closeRoads.has(r.id))continue
  const drive=isDrive(r)&&r.w>4&&r.type!=='service'&&!looseRoad(r)
  if(!drive&&r.footway!=='sidewalk')continue
  const n=Math.ceil(len/(drive?4:2.45))
  for(let i=0;i<n;i++){
    const t=(i+.5)/n
    const p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
    if(drive){
      for(const active of curbSides(e,p,w.near(...p).edges))if(!active)add('suppressedMargin',len/n)
    }else{
      const s=stripAt(w,e,p)
      if(s.avenue)add('avenue',len/n)
      if(s.frontage>s.width/2){
        add('shopConnection',len/n)
        matched.add(r.id)
      }
    }
  }
}
const plans=cells.map(c=>pavement(w,c))
const walks=new Set(plans.flatMap(p=>p.walks))
const margins=new Set(plans.flatMap(p=>p.margins))
console.log(JSON.stringify({
  metres:Object.fromEntries([...lengths].map(([k,m])=>[k,Math.round(m)])),
  storefrontWays:matched.size,walkSegments:walks.size,marginSegments:margins.size,
  widthTagged:city.roads.filter(r=>r.widthTagged).length,
  explicitSides:city.roads.filter(r=>r.sidewalk).length,
  degenerate:[...walks,...margins].filter(b=>!(b.width>0&&distance(b.a,b.b)>0)).length
},null,2))
