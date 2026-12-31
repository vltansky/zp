import assert from 'node:assert/strict'
import {test} from 'node:test'
import {inside} from '../src/geography.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {importSource} from './mount.mjs'
import {surveyWorld} from './surveyWorld.ts'
import {packedWorld} from './packedWorld.ts'

const id=1354006765
test('Nautilus keeps the two-storey footprint, the curved corner and the gap towards Zaitseva 3',()=>{
  const raw=surveyWorld.city.buildings.find(b=>b.id===id)!
  const cafe=surveyWorld.city.items.find(i=>i.node===429484891)!
  assert.ok(inside(...cafe.p,raw.p))
  for(const {world} of [surveyWorld,packedWorld]){
    const shell=world.city.buildings.find(b=>b.id===id)!
    assert.deepEqual(shell.p,raw.p)
    const roof=roofTop(world,shell)
    assert.equal(roof.style.levels,2)
    assert.equal(roofDeck(shell,roof),undefined)
    assert.ok(world.wall(...cafe.p,.3))
    for(let z=702;z<716;z+=.5)assert.ok(!world.wall(1616,z,.35),String(z))
    for(let x=1616;x<=1624;x+=.5)assert.ok(!world.wall(x,719,.35),String(x))
  }
})

test('the glazed western bay and pyramid stay in the flight envelope at every detail level',async()=>{
  const {sample}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {clockwise} from './src/storefronts.ts'
    export function sample(building,top,lod){
      const b=batches()
      const ok=buildingHooks.get(building.id).facade({b,building,ring:clockwise(building.p),
        bottom:-1,y:0,top,elevation:()=>0,lod})
      const points=b.plain.positions,glass=b.glass.positions
      const apex=Math.max(...points.filter((_,i)=>i%3===1))
      const west=glass.filter((x,i)=>i%3===0&&x<1618)
      return {ok,apex,west:west.length,signs:b.sign.positions.length}
    }`)
  const b=surveyWorld.city.buildings.find(b=>b.id===id)!
  const roof=roofTop({height:()=>0},b)
  for(const lod of [0,1,2]){
    const {ok,apex,west,signs}=sample(b,roof.eaves,lod)
    assert.ok(ok&&apex>roof.eaves+3&&apex<=roof.top)
    assert.ok(west>=8)
    assert.equal(signs,0)
  }
})
