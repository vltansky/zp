import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {Raycaster,Vector3} from 'three'
import {world,player,buildBuildings} from './passageGeometry.mjs'

// Enumerate from the survey, not the list of bridges. A pair can have
// several open corners. A roof above one does not confirm its neighbours.
const tsv=execFileSync(process.execPath,['qa/passageCandidates.mjs','--review'],{encoding:'utf8'})
const candidates=tsv.trim().split('\n').map(row=>row.split('\t')).filter(([kind])=>kind==='gap')
const pairs=Map.groupBy(candidates,row=>row[1])
const live=new Map(world.city.buildings.map(b=>[b.id,b]))
const ray=new Raycaster(),up=new Vector3(0,1,0)
const results=[]
for(const [key,group] of pairs){
  const pair=key.split('/').map(id=>live.get(Number(id))).filter(Boolean)
  const buildings=buildBuildings(pair,world.height,2,world.doors)
  buildings.updateMatrixWorld(true)
  for(const row of group){
    const x=Number(row[7]),z=Number(row[8])
    ray.set(new Vector3(x,world.height(x,z)+1.6,z),up)
    const roof=ray.intersectObject(buildings,true)[0]
    const clearance=roof?+(roof.distance+1.6).toFixed(2):null
    results.push({key,x,z,owners:pair.length,free:player.free(x,z),covered:row[11].includes('covered gap'),clearance})
  }
}
const review=results.filter(r=>r.owners!==2||!r.free||r.covered!==(r.clearance!==null))
console.log(JSON.stringify({pairs:pairs.size,points:results.length,review,results},null,2))
assert.ok(results.length)
assert.deepEqual(review,[],'Inspect candidate coordinates before adding or removing a covered gap')
