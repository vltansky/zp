import {publishCampus,institutions} from '../src/institutionPlan.ts'
import {courtArches} from '../src/courtyardArchPlan.ts'
import {rows} from '../src/passageRows.ts'
import {prospectBays} from '../src/prospectBays.ts'
import {alleyEnds} from '../src/alleyPlan.ts'
import type {World} from '../src/geography.ts'
import type {City} from '../src/types.ts'
import {fingerprint} from './fingerprint.mjs'

// What this process has built for several specs, by fixture name.
const audited=!!process.env.ZP_TEST_AUDIT
const worlds=new Map<string,World>(),clocks=new Map<World,number>()
type Marks=Record<string,string>
const marks=new Map<string,()=>Marks>(),before=new Map<string,Marks>()
function watch(name:string,mark:()=>Marks){
  if(!audited)return
  marks.set(name,mark)
  before.set(name,mark())
}
const each=(parts:object):Marks=>Object.fromEntries(Object.entries(parts).map(([k,v])=>[k,fingerprint(v)]))
export function prepare(name:string,world:World){
  worlds.set(name,world)
  if(world.signals)clocks.set(world,world.signals.time)
  watch(name,()=>{
    // Asking about an empty page creates it, and World remembers which water is
    // a river once asked. Neither says anything about the map.
    const cells=[...world.cells.values()].filter(c=>Object.values(c).some(v=>typeof v==='string'||typeof v==='object'&&(v as {length?:number}).length!==0))
    const facts=world.city.buildings.map(b=>[institutions,courtArches,rows,prospectBays,alleyEnds].map(m=>(m as WeakMap<object,unknown>).get(b)))
    return each({...world,cells,facts,signals:{...world.signals,time:0},rivers:0,damSquares:0})
  })
  return world
}
export function prepareCity(name:string,city:City){
  watch(name,()=>each(city))
  return Object.freeze(city)
}
// Names of the shared inputs that differ from what they were when built.
// Always empty without ZP_TEST_AUDIT, which pnpm test --audit sets.
export function changedInputs(){
  const changed:string[]=[]
  for(const [name,mark] of marks){
    const now=mark(),was=before.get(name)!
    for(const key of new Set([...Object.keys(was),...Object.keys(now)]))if(now[key]!==was[key])changed.push(name+' '+key)
    before.set(name,now)
  }
  return changed
}

// Two things do move. onCampusPaving answers for the last World built, and
// traffic winds the clock of the traffic lights. Give a spec the paving of the
// world it reads, or none, and every clock as it was after building.
export function selectWorld(name:string){
  for(const [world,time] of clocks)world.signals!.time=time
  publishCampus(worlds.get(name)?.campus??{fences:[],walks:[],courts:[]})
}
