import {test} from 'node:test'
import assert from 'node:assert/strict'
import {flaredTrunk} from '../src/rootFlare.ts'
import {canopyCards,crownSprays,crownWood,columnSprays,crownStem,backedCards} from '../src/crownGeometry.ts'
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

test('the tapered stem and branches fit the foreground triangle budget',()=>{
  const pos=crownWood.getAttribute('position')
  for(let i=0;i<pos.count;i+=8){
    const edge=(k:number)=>Math.hypot(pos.getX(k)-pos.getX(k+1),pos.getY(k)-pos.getY(k+1),pos.getZ(k)-pos.getZ(k+1))
    assert.ok(edge(i)<edge(i+4))
  }
  for(const sprays of [crownSprays,columnSprays]){
    const parts=[crownStem,crownWood,sprays,...backedCards.slice(0,2)]
    assert.ok(parts.reduce((n,g)=>n+g.index!.count/3,0)<=402)
  }
  assert.equal(crownStem.index!.count,flaredTrunk.index!.count)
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
  assert.ok(crownSprays.index!.count<=3*180)
})

test('every species with branch detail hides the whole-tree silhouette underfoot',()=>{
  for(const id of Object.values(Species)){
    for(const [card,expected] of [[canopyCards[id],0],[backedCards[id],1]] as const){
      const flag=card.getAttribute('backed')
      assert.equal(flag.count,card.getAttribute('position').count)
      for(let i=0;i<flag.count;i++)assert.equal(flag.getX(i),expected)
    }
  }
  crownWood.computeBoundingBox()
  assert.ok(crownWood.boundingBox!.min.y+.48<.27)
  assert.ok(crownWood.boundingBox!.max.y+.48>.8)
  assert.ok(crownWood.index!.count/3<=150)
})

test('both wide and columnar crowns attach their leaf fans to the branch joints',()=>{
  const wood=crownWood.getAttribute('position')
  // Each triangular ring repeats its first vertex at the seam. Average
  // the other three to recover the joint independently of limb direction.
  for(const sprays of [crownSprays,columnSprays]){
    const leaf=sprays.getAttribute('position')
    for(let j=0;j<12;j++)for(const axis of ['getX','getY','getZ'] as const){
      const ring=8+j*16
      const joint=(wood[axis](ring)+wood[axis](ring+1)+wood[axis](ring+2))/3
      const tip=wood[axis](ring+8)
      for(let k=0;k<3;k++){
        const outer=j*30+k*6+4,inner=j*30+18+k*4+2
        assert.ok(Math.abs(leaf[axis](outer)-tip)<1e-6)
        assert.ok(Math.abs((leaf[axis](inner)+leaf[axis](inner+1))/2-joint)<1e-6)
      }
    }
  }
})

test('crown light reaches the same height on every species and both detail levels',()=>{
  for(const cards of [canopyCards,backedCards])for(const g of cards){
    const p=g.getAttribute('position'),rise=g.getAttribute('crownRise')
    const heights=Array.from({length:p.count},(_,i)=>p.getY(i))
    const foot=Math.min(...heights),tip=Math.max(...heights)
    assert.equal(rise.count,p.count)
    for(const [i,y] of heights.entries()){
      assert.ok(Math.abs(rise.getX(i)-(y-foot)/(tip-foot))<1e-6)
    }
  }
})
