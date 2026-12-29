import assert from 'node:assert/strict'
import test from 'node:test'
import {distSegSq,inArea,isDrive,isRail,type Edge} from '../src/geography.ts'
import {onPaving,pavement} from '../src/pavement.ts'
import {looseRoad} from '../src/roadFinish.ts'
import {shoulderGrip} from '../src/shoulderGrip.ts'
import {shoulderSpans} from '../src/shoulderSpans.ts'
import {playerFleet,tracks} from '../src/vehiclePose.ts'
import {surveyWorld} from './surveyWorld.ts'

const w=surveyWorld.world
const roads=new Map<number,Set<Edge>>()
for(const cell of w.cells.values())for(const e of cell.edges){
  if(!shoulderSpans.has(e.r.id)&&e.r.sidewalk!=='no')continue
  if(!roads.has(e.r.id))roads.set(e.r.id,new Set())
  roads.get(e.r.id)!.add(e)
}

// The survey measures along the exported way, including preceding segments.
// Moving the line or reversing its point order must not silently swap banks.
function frame(e:Edge,at:number,side:number,extra:number){
  const u=(e.b[0]-e.a[0])/e.len,v=(e.b[1]-e.a[1])/e.len
  const distance=side*(e.r.w*.5+extra)
  const x=e.a[0]+u*(at-e.start)-v*distance,z=e.a[1]+v*(at-e.start)+u*distance
  return {x,z,u,v,yaw:Math.atan2(u,-v)}
}

// The 2016 vegetation grid only suggests candidates. Each accepted strip
// also passed the LOD0 planting mask every 50 cm at .65, .95, 1.25, 1.55
// and 1.85 m outside asphalt, excluding crossings, stops, water and walls.
test('each surveyed verge still belongs to its mapped asphalt edge and works in both directions',()=>{
  for(const [id,spans] of shoulderSpans){
    const edges=[...roads.get(id)!]
    for(const [bank,from,to] of spans){
      const label=id+' '+bank+' '+from+'–'+to
      const e=edges.find(e=>e.start<=from&&e.start+e.len>=to)
      assert.ok(e&&e.r.surface==='asphalt'&&!e.r.sidewalk&&!e.r.bridge&&to-from>=15,label)
      const {x,z,yaw}=frame(e,(from+to)/2,bank,.2)
      const {edge,d}=w.street(x,z,false,true)
      assert.equal(edge?.r.id,id,label)
      for(const model of playerFleet.keys())for(const dir of [1,-1]){
        const grip=shoulderGrip(w,edge,d,x,z,yaw+(dir<0?Math.PI:0),model,20,true)
        assert.ok(grip&&grip.split*dir*bank<0,label+' model '+model)
      }
    }
  }
})

test('no split grip across a firm path, pavement band or lot on the original roads',()=>{
  let active=0,blocked=0
  const [front,rear,half]=tracks[playerFleet[2]]
  for(const edges of roads.values())for(const e of edges){
    if(e.r.sidewalk!=='no'||!isDrive(e.r)||e.r.bridge||looseRoad(e.r))continue
    for(const side of [-1,1])for(let s=.5;s<e.len;s++){
      const {x,z,yaw,u,v}=frame(e,e.start+s,side,0)
      const {edge,d}=w.street(x,z,false,true)
      if(edge!==e)continue
      const grip=shoulderGrip(w,e,d,x,z,yaw,2,20,true)
      if(grip?.split)active++
      for(const axle of [front,-rear]){
        const i=x+u*axle-v*half*side,j=z+v*axle+u*half*side
        const c=w.near(i,j),p=pavement(w,c)
        if(onPaving(p.margins,i,j)||onPaving(p.walks,i,j)||c.pavedLots?.some(a=>inArea(i,j,a))||
          c.edges.some(o=>!isDrive(o.r)&&!isRail(o.r)&&!o.r.bridge&&!looseRoad(o.r)&&distSegSq(i,j,o.a,o.b)<o.r.w**2/4)){
          blocked++
          assert.equal(grip,undefined,e.r.id+' at '+(e.start+s))
        }
      }
    }
  }
  assert.ok(active>0&&blocked>0)
})
