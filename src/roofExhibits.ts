import {buildingStyle} from './buildingStyle.ts'
import {inArea,type World} from './geography.ts'

// A marker inside a footprint is not necessarily an indoor exhibit.
// Match both the surveyed name and its host before removing it from review.
export function roofExhibits(w:World){
  return w.city.items.flatMap(item=>{
    if(item.type!=='monument'||item.name!=='Мі-2')return []
    const [x,z]=item.p
    const roof=w.near(x,z).walls.find(b=>b.id===469058665&&inArea(x,z,b))
    if(!roof)return []
    // Use the same mean vertex grade as buildBuildings, independent of
    // which detail page currently owns the building. No ground collider.
    const {rise,levels,small}=buildingStyle(roof)
    const grade=roof.p.reduce((sum,p)=>sum+w.height(...p),0)/roof.p.length
    return [{x,z,y:grade+rise*levels+(small?.14:.66),roof}]
  })
}
