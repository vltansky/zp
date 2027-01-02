import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parentPort,workerData} from 'node:worker_threads'
import {indexedCityJson,runWorkers} from './headlessDom.mjs'
import {createHeadlessScene} from './headlessScene.mjs'
import {inside,distSegSq} from '../src/planar.ts'

// Look for large roof faces projecting into the street, including reversed
// facade normals. Ignore small trim, ordinary eaves and lower shop awnings.
export function checkRoof({id,p},group,top,lod){
  group.updateMatrixWorld(true)
  group.traverse(mesh=>{
    if(!mesh.isMesh||mesh.isInstancedMesh)return
    const {index,attributes:{position:q}}=mesh.geometry
    const point=k=>mesh.position.clone().fromBufferAttribute(q,index?index.getX(k):k).applyMatrix4(mesh.matrixWorld)
    for(let i=0;i<(index?.count??q.count);i+=3){
      const a=point(i),b=point(i+1),c=point(i+2)
      if(Math.min(a.y,b.y,c.y)<top-.1)continue
      const area=Math.abs((b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x))/2
      if(area<4)continue
      const x=(a.x+b.x+c.x)/3,z=(a.z+b.z+c.z)/3
      if(inside(x,z,p))continue
      const d=Math.sqrt(Math.min(...p.map((v,j)=>distSegSq(x,z,v,p.at(j-1)))))
      assert(d<=1,`way ${id} LOD ${lod} roof triangle centre ${x.toFixed(2)},${z.toFixed(2)} is ${d.toFixed(2)} m outside footprint. Check facade normal and roof depth`)
    }
  })
}

export function checkShops(report){
  assert(report.pages,'No storefront pages loaded')
  for(const key of ['missing','wrongMarks','overlaps','blocked']){
    for(const {id,lod,name,node} of report[key])throw Error(`way ${id} LOD ${lod} storefront ${name} (${node??'survey'}): ${key}. Check shopCoverage and shopTargets`)
  }
}

async function inspect(ways,poses){
  const {sampleClearance,validateViews}=await import('./placeCapture.mjs')
  if(poses.length)validateViews(poses)
  const city=await indexedCityJson()
  const {world,district,player}=await createHeadlessScene(city)
  const {buildBuildings}=await import('../src/buildings.ts')
  const {buildingStyle}=await import('../src/buildingStyle.ts')
  const {rows}=await import('../src/passageRows.ts')
  const {courtArches}=await import('../src/courtyardArchPlan.ts')
  const batch=[]
  for(const id of ways){
    const b=world.city.buildings.find(b=>b.id===id)
    assert(b,'Unknown way '+id)
    const {rise,levels,small}=buildingStyle(b)
    const y=b.p.reduce((sum,p)=>sum+world.height(...p),0)/b.p.length
    for(const lod of [0,1,2]){
      const group=buildBuildings([b],world.height,lod,world.doors)
      checkRoof(b,group,y+rise*levels+(small?.14:.66),lod)
      group.traverse(m=>m.geometry?.dispose())
    }
    for(const arch of rows.get(b)??[courtArches.get(b)]){
      if(!arch||arch.style==='university')continue // gated in archPassage
      const {x,z,u,v,length,walkOnly}=arch
      const line=[-.5,length+.5].map(d=>[x+d*v,z-d*u])
      batch.push({idx:batch.length,id,line,walkOnly})
    }
  }
  for(const {id,x,z,yaw,clearance} of poses){
    player.y=world.ground(x,z)
    district.update(x,z,yaw,0)
    district.queue=[]
    // Load the camera and the route's contact halo, including cell seams.
    const points=[[x,z],...clearance?[clearance.from,clearance.to]:[]]
    const bounds=k=>{
      const values=points.map(p=>p[k])
      return [Math.floor((Math.min(...values)-6)/128),Math.floor((Math.max(...values)+6)/128)]
    }
    const [l,r]=bounds(0),[a,b]=bounds(1)
    for(let i=l;i<=r;i++)for(let j=a;j<=b;j++)district.queue.push({i,j,lod:0,architecture:0,priority:0})
    district.load(Infinity)
    assert(player.free(x,z,false),`${id} camera blocked at ${x},${z}`)
    if(clearance){
      const {first}=sampleClearance(clearance,player)
      assert(!first,`${id} ${clearance.mode} approach blocked at ${first}`)
    }
  }
  if(batch.length){
    const [checks]=await runWorkers(new URL('./archPassage.mjs',import.meta.url),[{city,batch}])
    for(const {idx,rows} of checks)for(const {id,lod,walls,blocked,crossings} of rows){
      assert(walls&&!blocked&&!crossings,`way ${id} LOD ${lod} passage ${batch[idx].line}: ${blocked} blocked samples, ${crossings} mesh crossings`)
    }
  }
  const {shopTargetList}=await import('./shopTargetList.mjs')
  const {coverage}=await import('./shopCoverage.mjs')
  const {targets:shops}=shopTargetList(world.city.buildings.filter(b=>ways.includes(b.id)))
  if(shops.length)checkShops(coverage({world,district},shops))
  return {ways,shops:shops.length,brands:shops.filter(t=>t.mark).length,passages:batch.length,
    poses:poses.length,routes:poses.filter(p=>p.clearance).length}
}

// Isolate headless DOM stubs from Playwright and the long-lived place CLI.
export async function early(ways,poses=[]){
  assert(Array.isArray(ways)&&Array.isArray(poses)&&(ways.length||poses.length),'Expected building IDs or camera poses')
  const ids=ways.map(n=>typeof n==='string'&&/^-?\d+$/.test(n)?Number(n):n)
  assert(ids.every(n=>Number.isSafeInteger(n)&&n!==0),'Expected nonzero integer building IDs')
  const [result]=await runWorkers(import.meta.url,[{placeEarly:true,ways:ids,poses}])
  return result
}
if(workerData?.placeEarly)parentPort.postMessage(await inspect(workerData.ways,workerData.poses))
else if(import.meta.main){
  const read=p=>JSON.parse(readFileSync(p,'utf8'))
  const [ids,poses]=process.argv.slice(2)
  assert(ids,'Usage: node qa/placeEarly.mjs ids.json [poses.json]')
  console.log(await early(read(ids),poses?read(poses):[]))
}
