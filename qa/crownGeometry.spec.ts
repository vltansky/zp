import {test} from 'node:test'
import assert from 'node:assert/strict'
import {flaredTrunk} from '../src/rootFlare.ts'
import {canopyCards,crownSprays,forkedStem} from '../src/crownGeometry.ts'
import {Species} from '../src/treeSurvey.ts'

test('the street canopy meets the real trunk and the measured top without a second painted stem',()=>{
  // UV limits of the exposed lower stem and transparent top in the five
  // Streets GL maps and the seven local species from data/crowns/bands.json.
  const cuts=[.036,.215,.092,.05,.099,.236,.184,.129,.039,.18,.172,.15],tips=[.7,.995,.855,.79,.94,.955,.971,.807,.748,.967,.953,.963]
  assert.equal(canopyCards.length,cuts.length)
  assert.equal(canopyCards.length,Object.keys(Species).length)
  for(const [i,g] of canopyCards.entries()){
    const pos=g.getAttribute('position'),uv=g.getAttribute('uv')
    const vs=Array.from({length:uv.count},(_,j)=>uv.getY(j))
    const heights=Array.from({length:pos.count},(_,j)=>pos.getY(j)+.48)
    assert.ok(Math.min(...vs)>=cuts[i]&&Math.max(...vs)>=tips[i]&&Math.max(...vs)<tips[i]+.025)
    assert.ok(Math.min(...heights)>.09&&Math.min(...heights)<.32)
    assert.ok(Math.abs(Math.max(...heights)-1)<.0001)
    assert.equal(g.name,'survey-crown')
    assert.ok(g.index!.count<=24)
  }
})

test('the coverage hull clips transparent corners without changing horizontal texture scale',()=>{
  for(const g of canopyCards){
    const p=g.getAttribute('position'),uv=g.getAttribute('uv')
    let area=0
    for(let i=0;i<p.count;i+=2){
      for(const k of [i,i+1])assert.ok(Math.abs(uv.getX(k)-.5-p.getX(k))<1e-6)
      if(i)area+=(p.getX(i+1)-p.getX(i)+p.getX(i-1)-p.getX(i-2))*.5*(p.getY(i-2)-p.getY(i))
    }
    // The pyramidal poplar is a narrow column.
    assert.ok(area>(g===canopyCards[9]?.1:.3)&&area<.8)
  }
})

test('the bole forks remain tapered after the nonuniform trunk scale',()=>{
  const pos=forkedStem.getAttribute('position')
  // Each fork has a scaffold and two finer tips. Measure each ring
  // after undoing the standard trunk aspect ratio used by the street batch.
  const start=flaredTrunk.getAttribute('position').count
  assert.equal(pos.count-start,5*3*12)
  for(let i=start;i<pos.count;i+=12){
    const ring=(start:number)=>Array.from({length:6},(_,j)=>pos.getY(start+j)*.35/.03)
    const range=(a:number[])=>Math.max(...a)-Math.min(...a)
    const base=range(ring(i+6)),tip=range(ring(i))
    const scaffold=(i-start)%36===0
    assert.ok(base<.5&&tip<base*(scaffold?.68:.4))
  }
})

test('only the lower rim of each survey crown fades into the separate trunk',()=>{
  for(const g of canopyCards){
    const p=g.getAttribute('position'),mask=g.getAttribute('crownFoot')
    assert.ok(mask&&mask.count===p.count)
    const low=Math.min(...Array.from({length:p.count},(_,i)=>p.getY(i)))
    for(let i=0;i<p.count;i++){
      const h=p.getY(i)-low
      if(h<.001)assert.equal(mask.getX(i),1)
      if(h>.09)assert.ok(mask.getX(i)<0)
      assert.ok(Math.abs((1-mask.getX(i))*.064-h)<.00001)
    }
  }
})

test('the baked crown bands are the outlines in data/crowns/bands.json',async()=>{
  const {readFile}=await import('node:fs/promises')
  const bands=JSON.parse(await readFile(new URL('../data/crowns/bands.json',import.meta.url),'utf8'))
  for(const [k,id] of ['chestnut','acacia','maple','elm','poplar','birch','mulberry'].entries()){
    const g=canopyCards[5+k],uv=g.getAttribute('uv'),rows=bands[id]
    assert.equal(uv.count,rows.length*2)
    // PlaneGeometry rows run top to bottom.
    for(const [r,[v,left,right]] of rows.entries()){
      const i=(rows.length-1-r)*2
      assert.ok(Math.abs(uv.getY(i)-v)<1e-6&&Math.abs(uv.getX(i)-(.5-left))<1e-6&&Math.abs(uv.getX(i+1)-(.5+right))<1e-6,id)
    }
  }
})

test('foreground shoots fill every quadrant within the surveyed crown',()=>{
  const p=crownSprays.getAttribute('position'),uv=crownSprays.getAttribute('uv')
  const quadrants=new Set<number>()
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),h=p.getY(i)+.48
    const radius=Math.hypot(x,z)
    assert.ok(h>.15&&h<=1&&radius<.51)
    if(!uv.getY(i))assert.ok(radius<.25)
    if(radius>.35)quadrants.add((x>0?1:0)+(z>0?2:0))
  }
  assert.equal(quadrants.size,4)
  assert.ok(crownSprays.index!.count<=3*144)
})
