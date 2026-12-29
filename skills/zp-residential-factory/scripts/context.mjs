// Read render owners, not the duplicated wall, cover and caster indexes.
export function renderContext(world,scenery){
  const originals=new Set(world.city.buildings)
  const exterior=new Set(scenery.buildings)
  const replacements=new Map(scenery.outlines)
  const buildings=[],details=[]
  const owners=new Set()
  for(const cell of world.cells.values()){
    for(const b of cell.buildings){
      if(owners.has(b))throw Error('Repeated render owner for '+b.id)
      owners.add(b)
      const layer=originals.has(b)?'city':exterior.has(b)?'exterior':
        replacements.get(b.id)===b.p?'restored':null
      if(!layer)throw Error('Unknown render building '+b.id)
      buildings.push({id:b.id,p:b.p,layer,type:b.type,number:b.number,levels:b.levels,name:b.name})
    }
    for(const {id,kind,p} of cell.details)details.push({id,kind,p})
  }
  if(buildings.length!==originals.size+exterior.size||[...exterior].some(b=>!owners.has(b)))
    throw Error('Incomplete render inventory')
  return {bounds:scenery.bounds,buildings,details}
}
