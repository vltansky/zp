import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Matrix4,type BufferGeometry} from 'three'
import type {Batch,Blocker} from '../src/street.ts'
import type {City} from '../src/types.ts'
import {nearest,distance} from '../src/geography.ts'
import {fishCourt} from '../src/sobornyiYard.ts'
import {drawFishBasin} from '../src/sobornyiFish.ts'
import {surveyCity} from './surveyCity.ts'

test('the photographed dry basin is separate from all mapped fountains, roads and play equipment',()=>{
  const city:City=surveyCity
  const {x,z,apron}=fishCourt
  for(const it of city.items)if(it.type==='fountain')assert.ok(distance(it.p,[x,z])>apron+10)
  for(const road of city.roads)for(let i=1;i<road.p.length;i++){
    const p=nearest(x,z,road.p[i-1],road.p[i])
    assert.ok(distance(p,[x,z])>apron+road.w/2,String(road.id))
  }
  const {plans}=JSON.parse(readFileSync('data/playgrounds.json','utf8'))
  for(const item of plans['soc/175'])assert.ok(Math.hypot(item.x-x,item.z-z)>apron+3)
})

test('one streamed bowl with a solid rim and a fluted crown remains at every LOD',()=>{
  const {x,z,radius}=fishCourt
  let cost=Infinity
  for(const lod of [0,1,2]){
    const blocks:Blocker[]=[],meshes:BufferGeometry[]=[]
    const stamp:Batch['stamp']=(g,_m,u,y,v)=>{
      assert.deepEqual([u,y,v],[x,40,z])
      meshes.push(g)
      return new Matrix4()
    }
    for(let i=-4;i<=-2;i++)for(let j=-7;j<=-5;j++){
      drawFishBasin({height:()=>40},{i,j},{stamp},blocks,lod)
    }
    assert.deepEqual(blocks,[[x,z,radius]])
    assert.equal(meshes.length,1)
    const [g]=meshes
    g.computeBoundingBox()
    assert.ok(g.boundingBox!.max.y>3.2)
    const p=g.getAttribute('position'),c=g.getAttribute('color')
    assert.equal(p.count,c.count)
    const blue=new Set<number>()
    for(let i=0;i<p.count;i++){
      const dx=p.getX(i),dz=p.getZ(i),r=Math.hypot(dx,dz)
      assert.ok(r<=radius+.015)
      if(r>2&&c.getZ(i)>c.getX(i)*2&&p.getY(i)>.6){
        blue.add((Math.round(Math.atan2(dz,dx)*4/Math.PI)+8)%8)
      }
    }
    if(lod<2)assert.equal(blue.size,4)
    const triangles=g.index!.count/3
    assert.ok(triangles<cost&&triangles<[15000,4800,1100][lod])
    cost=triangles
  }
})
