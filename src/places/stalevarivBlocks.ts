import {clubBuildings} from '../gameClubs.ts'
import {Face} from '../masonry.ts'
import {streetBlocks as blocks} from '../stalevarivBlocks.ts'
import {visibleFronts} from '../storefronts.ts'
import type {BuildingHooks,Place} from './place.ts'

// Keep the generic shell, side walls and courtyard entries. Only the
// surveyed street edge receives a sill band, parapet and drainage.
export const blockFacade:NonNullable<BuildingHooks['facade']>=({building,b,ring,top,y,lod,elevation})=>{
  const plan=blocks.get(building.id)
  if(!plan)return false
  const a=building.p[plan.edge],i=ring.indexOf(a)
  if(i<0)return false
  const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length
  const {base,rim,brick}=plan
  f.box(w/2,top-.24,w+.12,.16,.37,.38,rim)
  f.box(w/2,top-.09,w+.18,.09,.46,.47,0x534b42)
  if(!brick){
    f.box(w/2,top-.54,w,.093,.14,.16,rim)
    for(const end of [.28,w-.28])f.box(end,y+.41,.56,top-y-.94,.09,.12,rim)
  }
  if(lod===2)return false
  const row=visibleFronts(building)?.get(a)??[]
  const clear=(at:number)=>!row.some(s=>Math.abs(at-s.center)<s.width/2+.55)
  const ground=(at:number)=>elevation(f.x+at*f.u,f.z+at*f.v)
  for(const x of [.61,w-.61]){
    if(!clear(x))continue
    const start=ground(x)+.31
    f.box(x,start,.115,top-start-.18,.23,.155,0x706d64)
    f.box(x,start,.16,.22,.35,.37,0x544e49)
    if(lod===0){
      f.panel(x-.026,start+.22,.018,top-start-.42,.242,0xb7b2a6)
      for(let h=start+.32;h<top-.44;h+=2.3)f.box(x,h,.166,.047,.253,.22,0x504b43)
    }
  }
  if(!brick)f.box(w/2,y+3.18,w,.12,.12,.15,rim)
  if(lod===0){
    for(let x=2.4;x<w-1.6;x+=6.6){
      if(!clear(x))continue
      const h=ground(x)
      f.panel(x,h+.12,.72,.27,.09,base)
      f.panel(x,h+.16,.64,.187,.102,0x352e29)
      for(let k=-2;k<=2;k++)f.panel(x+.108*k,h+.153,.022,.204,.119,0x74695d)
    }
  }
  return false
}
// Club buildings compose both facades under their single registry entry.
const hosts=[...blocks.keys()].filter(id=>!clubBuildings.includes(id))
export const place:Place={name:'stalevariv-blocks',buildings:hosts.map(id=>[id,{facade:blockFacade}] as const)}
