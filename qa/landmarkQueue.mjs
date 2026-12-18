// Expand the public walks to addressable landmarks from the city review.
// Never substitute an arbitrary point for an unresolved building or linear route.
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {routeSamples} from './walkGaps.ts'
import {alongBoulevard} from '../src/boulevard.ts'
import {buildingStyle} from '../src/buildingStyle.ts'

const [game,dir]=process.argv.slice(2)
assert.ok(dir,'Pass the standalone game and a publicSpaces output directory')
const data=readFileSync(game,'utf8').match(/id="data">([^<]+)</)?.[1]
assert.ok(data)
const city=JSON.parse(gunzipSync(Buffer.from(data,'base64')))
const buildings=new Map(city.buildings.map(b=>[b.id,b]))
const streets=new Map(city.roads.map(r=>[r.id,r]))
const jumps=new Map(city.places.map(p=>[p.id,p]))
// Additional OSM objects from the same survey. The stadium, park and
// district centres are search origins only. No spawns or footprints change.
const centres=new Map([
  ['06',['bulvar',jumps.get('bulvar').target]],['07',['basins',alongBoulevard(0,80)]],
  ['09',['way-248037388',[4458,4858]]],['10',['rainbow',jumps.get('rainbow').target]],
  ['11',['node-8708705711',[-720,-1157]]],['12',['balka',jumps.get('balka').target]],
  ['14',['metalurh',jumps.get('metalurh').p]],['15',['way-95359781',[-1017,-1069]]]
])
const route=JSON.parse(readFileSync(join(dir,'queue.json')))
const ids=new Set(route.map(p=>p.id))
// Keep the original OSM id for driving. Supplemental origins only widen
// the walk survey along the exact way, without inventing a square centre.
const publicWays=route.filter(a=>a.id.startsWith('way-'))
const rows=readFileSync('docs/city-review.md','utf8').split('\n').filter(row=>/^\| \d+ \|/.test(row))
const unlocated=[],located=[]
assert.ok(rows.length>0)
for(const row of rows){
  const [,n,label,source]=row.split('|').map(s=>s.trim())
  const name=label.replace(/\[([^\]]+)\]\([^)]*\)/g,'$1')
  const fixed=centres.get(n)
  const matches=[]
  if(fixed){
    const [id,[x,z]]=fixed
    matches.push({id,x,z,kind:'area'})
  }else for(const match of source.matchAll(/\b\d{6,}\b/g)){
    const id=Number(match[0]),b=buildings.get(id),road=streets.get(id)
    if(b){
      // Vertices can average to a point inside a wall. publicGaps selects
      // a walkable section around the origin and never spawns at the centre.
      const center=i=>Math.round(b.p.reduce((a,p)=>a+p[i],0)/b.p.length)
      const {levels,profile}=buildingStyle(b)
      matches.push({id:'way-'+id,x:center(0),z:center(1),kind:'building',
        levels,estimated:!profile&&!b.levels&&!b.height})
    }else if(road){
      // Stay on the mapped segment even if the centre of a curved road is in water.
      const [x,z]=road.p[Math.floor(road.p.length/2)]
      matches.push({id:'way-'+id,x,z,kind:'road'})
    }
  }
  if(!matches.length)unlocated.push({n,name})
  for(const anchor of matches){
    anchor.name=name
    located.push({n,...anchor})
    if(ids.has(anchor.id))continue
    ids.add(anchor.id)
    route.push(anchor)
  }
}
for(const origin of publicWays){
  const road=streets.get(Number(origin.id.slice(4)))
  if(!road)continue
  for(const [i,[x,z]] of routeSamples(road.p).entries()){
    if(route.some(a=>Math.hypot(a.x-x,a.z-z)<1))continue
    const id=origin.id+'-sample-'+i
    ids.add(id)
    route.push({id,name:origin.name,x,z,kind:'road'})
  }
}
assert.equal(ids.size,route.length)
const save=(file,value)=>writeFileSync(join(dir,file+'.json'),JSON.stringify(value,null,2))
save('landmarkWalks',route)
save('landmarkAudit',{located,unlocated})
console.log({rows:rows.length,unlocated:unlocated.length,anchors:route.length})
