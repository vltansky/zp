import assert from 'node:assert/strict'
import {test} from 'node:test'
import {advance,clearFootway,cornerDistance,footPaths,sample,type Step} from '../src/footPaths.ts'
import {FootTraffic} from '../src/footTraffic.ts'
import {distance,nearest} from '../src/geography.ts'
import {sidewalkBands} from '../src/pavement.ts'
import {packedWorld} from './packedWorld.ts'

const {world}=packedWorld

test('pedestrians traverse continuous verge bends in both directions within the painted strips',()=>{
  const edges=new Set([...world.cells.values()].flatMap(c=>c.edges))
  let joined=0,ends=0
  for(const e of edges){
    // Deterministic sample of whole roads, including the Damba approaches.
    if(e.len<9||e.r.id%53!==0&&e.r.id!==362227739&&e.r.id!==36902449)continue
    const next=world.near(...e.b).edges.find(o=>o.r===e.r&&o.a===e.b&&o.start>e.start)
    if(!next||next.len<9)continue
    for(const band of sidewalkBands(world,e)){
      const paths=footPaths(world,e.b,3).filter(f=>f.source==='verge')
      const from=paths.find(f=>f.b===band.b)
      if(!from)continue
      const start={edge:from,sign:1,at:from.len-3}
      const run=advance(world,start,3.1)
      if(!run){ends++;continue}
      // Passing must finish the lateral step before the edge normal changes.
      const left=cornerDistance(start)
      assert.equal(advance(world,start,left-.001)?.edge,from)
      assert.notEqual(advance(world,start,left+.001)?.edge,from)
      const following=sidewalkBands(world,next).find(b=>distance(b.a,band.b)<band.width)
      assert.ok(following)
      const to=paths.find(f=>f.a===following.a)
      assert.ok(to)
      let step:Step=start
      for(let i=0;i<90&&step.edge!==to;i++){
        const q=sample(step),onward=advance(world,step,.1)!
        assert.ok(onward)
        const p=sample(onward)
        assert.ok(distance(p,q)<=.100001&&clearFootway(world,...p))
        assert.ok(Math.abs(world.ground(...p)-world.ground(...q))<.18)
        assert.ok([band,following].some(b=>distance(p,nearest(...p,b.a,b.b))+.35<=b.width/2))
        const back=advance(world,{...onward,sign:-1},.1)!
        assert.ok(distance(sample(back),q)<.000001)
        step=onward
      }
      assert.equal(step.edge,to)
      assert.equal(step.sign,1)
      joined++
    }
  }
  assert.ok(joined>250&&ends>100,JSON.stringify({joined,ends}))
})

test('walkers from the dam continue along Sobornyi and Shkilna without reversing at the first bend',()=>{
  const [x,z]=world.city.places.find(p=>p.id==='damba')!.p
  const observer={x,z,yaw:0,drive:false}
  const crowd=new FootTraffic(world)
  crowd.reset(observer)
  for(const [u,v] of [[3303.43,2083.80],[3284.74,2115.72]]){
    const walker=crowd.people.find(p=>p.sign===-1&&p.edge.source==='verge'&&distance(p.edge.a,[u,v])<.02)
    assert.ok(walker)
    const {edge,at}=walker
    for(let i=0;i<350&&walker.metres<at+3;i++){
      const {x,z}=walker
      crowd.frame(observer,.04)
      assert.ok(Math.hypot(walker.x-x,walker.z-z)<.075)
      assert.equal(walker.sign,-1)
    }
    assert.ok(walker.metres>=at+3&&walker.edge!==edge)
    crowd.reset(observer)
  }
})
