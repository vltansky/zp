import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {defaultWorkers,indexedCityJson,runWorkers} from './headlessDom.mjs'
import {createHeadlessWorld} from './headlessWorld.mjs'

if(!isMainThread){
  const {city:rawCity,ids}=workerData
  const {district,world}=await createHeadlessWorld(rawCity)
  const report=ids.map(id=>{
    const b=world.city.buildings.find(b=>b.id===id)
    const key=world.owners.get(b),{i,j}=world.cells.get(key)
    function inside(x,z){
      let found=false
      for(const [k,[a,c]] of b.p.entries()){
        const [u,v]=b.p[(k+1)%b.p.length]
        if((z>c)!==(z>v)&&x<a+(u-a)*(z-c)/(v-c))found=!found
      }
      return found
    }
    const surfaces=[]
    for(const lod of [0,1,2,0]){
      district.update(...b.p[0],0,1)
      district.queue=[{i,j,lod,architecture:lod,priority:0}]
      district.load(Infinity)
      const levels=new Map()
      district.pages.get(key).group.children[1].traverse(({geometry:g})=>{
        if(!g?.index)return
        const p=g.attributes.position,indices=g.index.array
        for(let t=0;t<indices.length;t+=3){
          const a=indices[t],c=indices[t+1],d=indices[t+2],y=p.getY(a)
          if(y!==p.getY(c)||y!==p.getY(d))continue
          const x=p.getX(a),z=p.getZ(a),u=p.getX(c)-x,v=p.getZ(c)-z,r=p.getX(d)-x,s=p.getZ(d)-z
          const area=Math.abs(u*s-r*v)/2
          if(area<1||!inside(x+(u+r)/3,z+(v+s)/3))continue
          levels.set(y,(levels.get(y)??0)+area)
        }
      })
      // Discard balcony slabs and narrow eaves, retaining the large caps.
      surfaces.push([...levels].filter(([,area])=>area>70).map(([y])=>y).sort((a,b)=>a-b))
    }
    return {id,surfaces,lost:false}
  })
  parentPort.postMessage(report)
}else{
  // Control set from the 25 m terrain grid. Count horizontal roof planes
  // in the live mesh independently of the planner and material naming.
  const grid=[60905862,60905882,60905888,60905894,107948439,110242836,115330956,
    117530597,120833312,162885704,164033357,164041933,164356383,164372329,
    164372335,164372343,164372352,164372355,167623489,199425731,213852812,
    300579341,312042891,312042937,450878355,1327359810,
    60905809,60905845,60905901,60905903,60905911,60905928,60908509,
    60908515,60908529,60908549,87175754,88675754,98726753,98977334,
    98977342,107799711,110760766,112577452,115330946,115330947,115330952,
    115330955,117092384,117092395,117092403,117092407,117092411,117092414,
    122620116,164041920,164041922,164372279,164372354,194525690,195056895,
    300579338,300579342,300805623,335994356,428167453,428987215,514250550,
    722316048,1157152335]
  // src/buildings.ts never steps these since ca370a5, which added them here:
  // ЗНТУ dormitory №3 has a surveyed profile (src/profiles.ts), and
  // Будинок взуття with Flagman owns shopfronts on the slope.
  const excluded=new Set([60905894,115330952])
  const ids=grid.filter(id=>!excluded.has(id))
  const out=process.argv[2]??'dist/terraces'
  const rawCity=await indexedCityJson()
  const shards=Math.min(6,defaultWorkers())
  const parts=await runWorkers(import.meta.url,Array.from({length:shards},(_,shard)=>({
    city:rawCity,
    ids:ids.filter((_,idx)=>idx%shards===shard),
  })))
  const report=parts.flat()
  const errors=[]
  await mkdir(out,{recursive:true})
  await writeFile(out+'/report.json',JSON.stringify(report))
  for(const {id,surfaces,lost} of report){
    assert.ok(!lost)
    assert.ok(surfaces[0].length>=2,String(id))
    for(const ys of surfaces)assert.deepEqual(ys,surfaces[0],String(id))
  }
  assert.deepEqual(errors,[])
  console.log(report.length,'blocks',report.reduce((n,r)=>n+r.surfaces[0].length,0),'roof levels')
}
