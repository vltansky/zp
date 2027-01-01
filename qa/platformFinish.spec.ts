import {packedWorld} from './packedWorld.ts'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {size} from '../src/geography.ts'
import {frame} from '../src/mapDetail.ts'
import {platform} from '../src/platforms.ts'
import {earthShoulder} from '../src/stopPlan.ts'
import {landing,landingRows} from '../src/platformFinish.ts'

const {world}=packedWorld
const stops=[...world.cells.values()].flatMap(c=>c.details).filter(r=>r.kind==='bus_stop'||r.kind==='shelter')

test('platform material selection respects mapped asphalt, dirt shoulders and separate directions',()=>{
  assert.equal(stops.filter(s=>s.kind==='bus_stop').length,500)
  assert.equal(stops.filter(s=>s.kind==='shelter').length,32)
  // The 54th Shop has a separate shelter on the asphalt forecourt, not another bus stop.
  const charivna=stops.filter(s=>s.id==='charivna/54')
  assert.equal(charivna.length,1)
  assert.equal(charivna[0].kind,'shelter')
  const finish=landing(world,charivna[0])
  assert.ok(finish&&!finish.blocks&&!finish.border)
  assert.equal(stops.filter(s=>s.id==='stop/-30758731'&&s.kind==='bus_stop').length,1)
  for(const id of ['ferroalloys/-8.4','ferroalloys/8.4','glass/south','glass/north','zaporizhkoks/grey','zaporizhkoks/yellow']){
    assert.equal(stops.filter(s=>s.id===id&&s.kind==='shelter').length,1,id)
  }
  assert.equal(stops.filter(s=>s.id==='tram-platform/2098298410'&&s.kind==='shelter').length,1)
  for(const s of stops){
    const p=landing(world,s)
    if(earthShoulder(world,s)||s.surface==='asphalt'){
      assert.equal(p,undefined,s.id)
      continue
    }
    if(platform(s.id))assert.ok(p?.blocks,s.id)
    if(s.id==='stop/13432089245'){
      assert.ok(p?.border)
      assert.ok(Math.abs(p.front-2.28)<.01)
      assert.equal(landing(world,{...s,surface:'asphalt'}),undefined)
    }
    if(s.id==='stop/442086694')assert.equal(p?.border,false)
  }
})

test('one metric frame on both sides of a streamed boarding apron, including the rear corners',()=>{
  let seams=0
  for(const s of stops){
    const site=landing(world,s)
    if(!site)continue
    const point=frame(s)
    for(const u of [-site.halfWidth+.06,0,site.halfWidth-.06])for(const v of [.1-site.back,site.front-.1]){
      const [x,z]=point(u,v)
      const c=world.near(x,z)
      if(c!==world.near(...s.p[0]))seams++
      const rows=landingRows(world,c)
      const i=rows.findIndex((r,j)=>j%3===0&&r[0]===s.p[0][0]&&r[1]===s.p[0][1])
      assert.ok(i>=0,s.id+' missing in '+Math.floor(x/size)+','+Math.floor(z/size))
      const [a,b,cos,sin]=rows[i]
      assert.ok(Math.abs((x-a)*cos+(z-b)*sin-u)<.0001)
      assert.ok(Math.abs((z-b)*cos-(x-a)*sin-v)<.0001)
      assert.deepEqual(rows[i+1].slice(0,3),[site.halfWidth,site.back,site.front])
    }
  }
  assert.ok(seams>10)
})
