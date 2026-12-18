// A road camera can miss a garden entirely. For each distant stop, find
// an accessible nearby path, then let layers.mjs render the saved poses.
import {edgeDistance,needsWalk} from './surveyEdge.ts'
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {World,nearest,distance,inArea} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {parkWalks} from '../src/parkWalks.ts'
import {streetFittings} from '../src/streetFittings.ts'
import assert from 'node:assert/strict'

const [file,drive,output,previous]=process.argv.slice(2)
assert.ok(output,'Pass a standalone build, drive.json and a destination for poses')
const payload=readFileSync(file,'utf8').match(/id="data">([^<]+)</)?.[1]
assert.ok(payload)
const w=new World(JSON.parse(gunzipSync(Buffer.from(payload,'base64'))))
const blocked=buildLandmarkObstacles(w.city)
const paths=new Set(['footway','pedestrian','path'])
const views=[],missing=[],exteriors=[]
// The player can be moved away from a streamed obstacle on entry. Reject
// that exact pose for a new baseline, never adjust a comparison in place.
const rejected=new Map()
if(previous){
  const poses=JSON.parse(readFileSync(previous+'/poses.json'))
  const {report}=JSON.parse(readFileSync(previous+'/results.json'))
  for(const result of report){
    const pose=poses.find(v=>v.id===result.id)
    assert.ok(pose&&!result.lost,result.id)
    if(!result.free||Math.hypot(result.x-pose.x,result.z-pose.z)>.001){
      rejected.set(pose.id,[pose.x,pose.z])
    }
  }
}
const survey=JSON.parse(readFileSync(drive))
for(const stop of survey.report){
  const {id,x,z,insideBuilding}=stop
  if(!needsWalk(stop,survey.bounds))continue
  assert.match(id,/^[a-z0-9-]+$/i)
  const target=[x,z],memorial=id.startsWith('mem-')
  // A footprint alone cannot distinguish a roof exhibit from an indoor one.
  // Aim at the roofline from outside and keep this evidence distinct.
  const building=memorial&&insideBuilding?w.near(x,z).walls.find(b=>inArea(x,z,b)):undefined
  if(insideBuilding)assert.ok(building,id)
  let elevation=0
  if(building){
    exteriors.push(id)
    const {levels,rise}=buildingStyle(building)
    elevation=levels*rise
  }
  function seesFacade(p){
    const d=distance(p,target)
    if(d<Math.max(12,elevation)||d>50)return false
    for(let step=1;step<d;step++){
      const u=p[0]+(x-p[0])*step/d,v=p[1]+(z-p[1])*step/d
      if(inArea(u,v,building))return step>=8
      if(w.wall(u,v,0))return false
    }
    return false
  }
  const candidates=[]
  for(const {a,b,r,len} of w.near(x,z).edges){
    if(!paths.has(r.type)||r.footway==='crossing'||len<5)continue
    const centre=nearest(x,z,a,b)
    if(distance(target,centre)>45)continue
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
    for(const sign of [-1,1]){
      const d=Math.min(len-1,Math.max(1,distance(a,centre)+sign*12))
      const p=[a[0]+d*dx,a[1]+d*dz]
      if(w.wall(...p,.55)||w.wet(...p)||blocked(...p,.55,w.ground(...p)))continue
      if(rejected.has(id)&&distance(p,rejected.get(id))<2)continue
      const cell=w.near(...p)
      if([...parkWalks(w,cell),...streetFittings(w,cell)].some(f=>Math.hypot(p[0]-f.x,p[1]-f.z)<1.6))continue
      const end=[p[0]-sign*dx*9,p[1]-sign*dz*9]
      // An OSM anchor can be the first vertex of a long strip, well off
      // the footway. Look across the verge when the line of sight is open.
      const clear=building?seesFacade(p):distance(p,target)>5&&[.2,.4,.6,.8].every(f=>
        !w.wall(p[0]+(x-p[0])*f,p[1]+(z-p[1])*f,.15))
      if(memorial&&(!clear||(!building&&distance(p,target)>24)))continue
      if(!memorial&&survey.bounds&&edgeDistance(target,survey.bounds)<35){
        if(edgeDistance(p,survey.bounds)<2)continue
        const inward=edgeDistance(end,survey.bounds)>edgeDistance(p,survey.bounds)
        const sight=inward?end:[2*p[0]-end[0],2*p[1]-end[1]]
        if(edgeDistance(sight,survey.bounds)>edgeDistance(p,survey.bounds)){
          candidates.push({p,end:sight,score:distance(p,target)})
          continue
        }
      }
      candidates.push({p,end:clear?target:end,score:distance(target,end)+Math.abs(d-sign*12-distance(a,centre))})
    }
  }
  // A wall plaque or an isolated memorial can have no mapped path at
  // all. Keep the original path-only contract for public garden routes.
  if(memorial&&!candidates.length){
    for(const radius of building?[20,26,32,40,48]:[10,14,8,18])for(let i=0;i<16;i++){
      const angle=i*Math.PI/8,dx=radius*Math.sin(angle),dz=radius*Math.cos(angle)
      const p=[x+dx,z+dz]
      if(w.wall(...p,.65)||w.wet(...p)||blocked(...p,.65,w.ground(...p)))continue
      if(rejected.has(id)&&distance(p,rejected.get(id))<2)continue
      const street=w.street(...p,false,true)
      if(street.edge&&street.d<street.edge.r.w/2+1)continue
      if(building?!seesFacade(p):[.22,.38,.54,.7,.86].some(t=>w.wall(x+dx*t,z+dz*t,.1)))continue
      const cell=w.near(...p)
      if([...parkWalks(w,cell),...streetFittings(w,cell)].some(f=>Math.hypot(p[0]-f.x,p[1]-f.z)<1.6))continue
      const walk=w.street(...p)
      candidates.push({p,end:target,score:Math.min(12,walk.d)+Math.abs(radius-12)})
    }
  }
  // Stable input order breaks ties. Reuse the resulting JSON unchanged
  // for both captures, even if path furniture changes between builds.
  const best=candidates.sort((a,b)=>a.score-b.score)[0]
  if(!best){missing.push(id);continue}
  const {p,end}=best
  views.push({id,x:p[0],z:p[1],yaw:Math.atan2(end[0]-p[0],p[1]-end[1]),pitch:memorial?Math.atan2(w.height(x,z)+elevation-w.height(...p),distance(p,target)):-.04,hour:14,fov:building?66:memorial?54:68})
}
writeFileSync(output,JSON.stringify(views,null,2))
console.log({views:views.length,missing,exteriors,rejected:[...rejected.keys()]})
assert.deepEqual(missing,[])
