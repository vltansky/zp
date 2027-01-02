import test from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {garageApproach,garages,nearestGarage,parkedAt} from '../src/tuningGarages.ts'
import {navigation} from '../src/navigation.ts'
import {nearStem} from '../src/stemClearance.ts'

test('both garage pins reach open ground and GPS stays in driving mode through the yard',()=>{
  const {world}=packedWorld
  for(const garage of garages){
    const [x,z]=garage.p
    assert.equal(nearestGarage({x,z}),garage)
    assert.equal(parkedAt({x,z,speed:0,side:0,drive:true}),garage)
    const gps=navigation(world),way=gps.frame([36,-166],0,garage.p,0)!
    assert.ok(way)
    assert.ok(way.walk<1)
    const path=way.guide.path.slice(-3)
    assert.deepEqual(path.at(-1),garage.p)
    for(let j=1;j<path.length;j++){
      const [a,b]=path[j-1],[c,d]=path[j]
      for(let i=0;i<=100;i++){
        const u=a+(c-a)*i/100,v=b+(d-b)*i/100
        assert.ok(!world.wall(u,v,1.4)&&!world.wet(u,v)&&!nearStem(world,u,v,1.2),garage.id+' '+u+','+v)
      }
    }
    if(garage===garages[1])assert.equal(gps.frame(path[0],0,garage.p,3000)?.arrived,false)
    assert.ok(gps.frame(garage.p,0,garage.p,6000)?.arrived)
  }
})

test('each garage guides passing cars nearby and routed drivers farther out, without overriding other destinations',()=>{
  for(const g of garages){
    const [x,z]=g.p
    assert.equal(garageApproach({x:x+65,z}),g)
    assert.equal(garageApproach({x:x+150,z}),undefined)
    assert.equal(garageApproach({x:x+150,z},[x,z]),g)
    assert.equal(garageApproach({x:x+65,z},[0,0]),undefined)
    assert.equal(garageApproach({x:x+350,z},g.p),undefined)
  }
})
