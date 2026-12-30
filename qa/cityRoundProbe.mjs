export function probeCell([x,z],{district,world}=sim){
  const {i,j}=world.near(x,z),key=i*65536+j
  const row=[]
  for(const d of [360,244,95,244,360]){
    const previous=district.pages.get(key)
    district.update((i+.5)*128,(j+.5)*128+d,0,1)
    if(previous&&district.pages.get(key)!==previous)throw Error('Page retired before replacement at '+[x,z,d])
    // Keep the real selection, including facade promotion and hysteresis.
    // Only this cell enters the report. Draining the entire skyline at every
    // threshold builds thousands of unrelated tiles before Chrome can yield.
    district.queue=district.queue.filter(r=>r.i===i&&r.j===j)
    district.load(Infinity)
    const cell=district.pages.get(key)
    row.push([cell?.lod,cell?.architecture,cell?.blocks.length])
  }
  return {x,z,row}
}
