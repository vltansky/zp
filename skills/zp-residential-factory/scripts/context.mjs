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

// Re-run the selected replacement objects as seen by the render cells. In
// particular the WeakMap of door plans need not contain the replacement key.
export function restoredCalls(world,selected,render){
  const originals=new Map(world.city.buildings.filter(b=>selected.has(b.id)).map(b=>[b.id,b]))
  const result=[]
  for(const cell of world.cells.values())for(const b of cell.buildings){
    const original=originals.get(b.id)
    if(!original||b===original)continue
    const {mesh,rec}=render(b)
    mesh.traverse(m=>m.geometry?.dispose())
    const {id,p,n,plan,sides,bal,finish,balcony_sites}=rec
    if(sides.flat().some(v=>!Number.isFinite(v)))throw Error('Invalid restored entry for '+id)
    result.push({id,p,clipped:original.p,n,plan,sides,entries:sides.length,bal,finish,
      enclosed:balcony_sites.filter(site=>site.at(-1)).length,balcony_sites})
  }
  return result
}
