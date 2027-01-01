import assert from 'node:assert/strict'
import {test} from 'node:test'
import {frame,shelterPostOffsets} from '../src/mapDetail.ts'
import {Player} from '../src/motion.ts'
import {inArea,inside} from '../src/planar.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {at,pavilions,withSerhiienkaMarket} from '../src/places/scenery/serhiienkaMarket.ts'
import {visibleFronts} from '../src/storefronts.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {importSource} from './mount.mjs'

// 2015 OSM way 383624267. The parking gate in the 2016 panorama is on
// the other side of a separate parking polygon, outside this boundary.
const boundary=[at(0,0),at(99.7,0),at(99.7,62),at(0,62)]
for(const [source,{world}] of [['packed',packedWorld],['survey',surveyWorld]] as const){
  const {city}=world
  test(source+' Serhiienka has four short rows, a hall and a two-storey end',()=>{
    assert.equal(withSerhiienkaMarket(city),city)
    const buildings=city.buildings.filter(b=>pavilions.some(p=>p.id===b.id))
    assert.equal(buildings.length,6)
    const yard=city.areas.find(a=>a.id===-383624267)!
    assert.ok(yard&&!inArea(-5059,2603,yard))
    for(const [i,b] of buildings.entries()){
      assert.ok(b.p.every(p=>inside(...p,boundary)))
      assert.equal(b.levels,i===5?2:1)
      assert.equal(visibleFronts(b)?.size??0,0)
      const [[x,z],[u,v],[a,c]]=b.p
      assert.ok(world.wall((x+a)/2,(z+c)/2,.32))
      const area=Math.hypot(u-x,v-z)*Math.hypot(a-u,c-v)*b.levels!
      assert.ok(Math.abs(area-[146.7,147.1,147.1,147.6,479.6,324.7][i])<1)
      const roof=roofTop(world,b)
      assert.equal(roofDeck(b,roof),undefined)
      assert.ok(roof.top>=roof.eaves+(i>=4?1.24:.49))
    }
  })
  test(source+' street vestibules are solid and the three landings are reachable',()=>{
    for(const v of [3.5,20,34.5]){
      assert.ok(world.wall(...at(97,v),.3))
      const step=at(97.9,v)
      assert.ok(world.ground(...step)>world.height(...step)+.09)
      for(let u=97.9;u<103;u+=.2)assert.ok(!world.wall(...at(u,v),.32))
    }
    const [a,b]=city.roads.find(r=>r.id===397935099)!.p
    for(const [[x,z],[u,v]] of [[a,b],[b,a]]){
      const car=new Player(world)
      car.board(0)
      car.x=x;car.z=z;car.yaw=Math.atan2(u-x,z-v);car.y=world.ground(x,z)
      for(let t=0;t<300&&Math.hypot(car.x-u,car.z-v)>.5;t++)car.tick(1/60,1,0,false,false,false)
      assert.ok(Math.hypot(car.x-u,car.z-v)<=.5)
    }
  })
  test(source+' west shelters have colliding posts and respect the cross path and service spur',()=>{
    const covers=[...world.cells.values()].flatMap(c=>c.details).filter(d=>d.id.startsWith('serhiienka/roof/'))
    assert.equal(covers.length,5)
    for(const cover of covers){
      const [x,z]=shelterPostOffsets(cover.shelterRoof!),point=frame(cover)
      for(const u of [x,-x])for(const v of [z,-z])assert.ok(world.wall(...point(u,v),.1))
      assert.ok(!world.wall(...point(0,0),.32))
    }
    for(let u=-1;u<=80;u+=.25)assert.ok(!world.wall(...at(u,34),.32))
    for(let v=0;v<60;v+=.25){
      for(const u of [4.5,13,47.5,78])assert.ok(!world.wall(...at(u,v),.32))
    }
    for(const id of [397935099,397935137]){
      const r=city.roads.find(r=>r.id===id)!,player=new Player(world)
      for(let i=1;i<r.p.length;i++){
        const [x,z]=r.p[i-1],[u,v]=r.p[i],yaw=Math.atan2(u-x,z-v)
        for(let j=0;j<=200;j++)for(const dir of [yaw,yaw+Math.PI])
          assert.ok(player.free(x+(u-x)*j/200,z+(v-z)*j/200,id===397935099,dir),id+' / '+j)
      }
    }
  })
}

test('the pitched roofs and permanent glazing persist without signs at all distances',async()=>{
  const {sample}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {clockwise} from './src/storefronts.ts'
    export function sample(building,lod){
      const b=batches(),top=building.height
      const ok=buildingHooks.get(building.id).shell({building,b,lod,top,bottom:-1,ring:clockwise(building.p),elevation:()=>0})
      const y=b.plain.positions.filter((_,i)=>i%3===1)
      return {ok,peak:Math.max(...y)-top,glass:b.glass.positions.length,sign:b.sign.positions.length}
    }`)
  for(const lod of [0,1,2])for(const [i,b] of pavilions.entries()){
    const {ok,peak,glass,sign}=sample(b,lod)
    assert.ok(ok&&glass>0)
    assert.ok(Math.abs(peak-(i>=4?1.24:.49))<.001)
    assert.equal(sign,0)
  }
})
