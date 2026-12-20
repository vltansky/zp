import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'

// Player recollection, no verified tenant. Use the first paired window
// between the loggias on the long street wall (quarter.ts).
const facade:NonNullable<BuildingHooks['facade']>=({building,b,y,elevation,lod})=>{
  if(building.p.length!==6)return false
  const f=new Face(building.p[1],building.p[0],b)
  if(f.length<46||f.length>49||f.u>-.5||f.v<.7)return false
  const x=f.length-2.29-(f.length-4.58)/6
  const foot=elevation(f.x+x*f.u-.24*f.v,f.z+x*f.v+.24*f.u)
  const head=Math.max(foot+2.43,y+2.44)
  const green=0x245451,ivory=0xeee3c9
  // The surround encloses both projecting sills. Keep the door flush
  // with the pavement and the canopy below the balcony slab.
  f.box(x,foot-.32,4.24,head-foot+.33,.206,.24,green)
  f.box(x,foot,4.03,head-foot,.222,.035,ivory)
  f.pane(x-1.31,foot+.07,1.17,head-foot-.18,.235,3,0x84989a)
  f.pane(x+.65,foot+.43,2.51,head-foot-.54,.235,4,0x82989c)
  f.box(x+.65,foot,2.59,.42,.253,.04,green)
  f.box(x,head,4.39,.76,.73,.77,green)
  f.text('МАГАЗИН',x,head+.102,.55,.743,ivory,true)
  if(lod!==2){
    f.box(x+.65,foot+.42,.066,head-foot-.47,.26,.038,ivory)
    f.box(x-.85,foot+.85,.044,.57,.32,.09,ivory)
    f.box(x,head-.05,4.46,.064,.75,.79,ivory)
    f.box(x,head+.75,4.46,.055,.75,.79,ivory)
  }
  return false
}
export const place:Place={name:'heroiv-krut-11',buildings:[[164433977,{facade}]]}
