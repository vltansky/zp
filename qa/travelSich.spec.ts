import assert from 'node:assert/strict'
import test from 'node:test'
import {Player} from '../src/motion.ts'
import {bay,house,stair} from '../src/places/entrances/travelSich.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {importSource} from './mount.mjs'

test('TRAVEL SICH faces Lobanovskoho and keeps the other stair walks clear',async()=>{
  const {sample}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {doorways} from './src/doorways.ts'
    import {batches} from './src/masonry.ts'
    export function sample(building,elevation,lod){
      const b=batches(),doors=[]
      doorways.set(b,doors)
      const complete=buildingHooks.get(building.id)?.facade?.({building,b,elevation,lod})
      return {complete,doors,glass:b.glass.positions.length,sign:b.sign.positions.length}
    }`)
  for(const {world} of [packedWorld,surveyWorld]){
    const b=world.city.buildings.find(b=>b.id===house)!
    const entry=world.approaches.find(a=>a.buildingId===house)!
    const {x,z,u,v}=entry
    assert.ok(u<-.6&&v>.75)
    const point=(side:number,d:number):[number,number]=>[x+side*u-v*d,z+side*v+u*d]
    const walks=world.walkPlans.get(b)!
    assert.ok(walks.length>0)
    for(const walk of walks)assert.ok(Math.hypot(x-walk.p[0],z-walk.p[1])>bay.width/2)
    for(const lod of [0,1,2]){
      const view=sample(b,world.height,lod)
      assert.equal(view.complete,false,'retain apartment shell')
      assert.ok(view.glass>0&&view.sign>0)
      assert.equal(view.doors.length,lod?0:1)
      for(const d of view.doors){
        assert.deepEqual([d.kind,d.name],['shop','TRAVEL SICH'])
        assert.ok(Math.abs(d.nx+v)<.001&&Math.abs(d.nz-u)<.001)
        assert.ok(Math.abs(d.y-entry.floor)<.001)
        const [a,c]=point(0,bay.depth+.2)
        assert.ok(Math.hypot(d.x-a,d.z-c)<.001)
      }
    }
    for(const side of [-1,1]){
      assert.ok(world.wall(...point(side*(bay.width/2-.05),1),.22))
      assert.ok(world.wall(...point(side*stair.width/2,stair.landing),.22))
      assert.ok(world.wall(...point(side*4,4.5),.22))
    }
    assert.ok(world.wall(...point(0,stair.landing),.9),'vehicles stop before the stair')
    for(let d=bay.depth+.4;d<9;d+=.2)assert.ok(!world.wall(...point(0,d),.28))
    const player=new Player(world)
    player.place({...world.city.places[0],p:point(0,8),target:[x,z]})
    for(let i=0;i<220;i++)player.tick(1/60,1,0,false,false,false)
    const [a,c]=point(0,bay.depth)
    assert.ok(Math.hypot(player.x-a,player.z-c)<.65)
    assert.ok(Math.abs(player.y-entry.floor)<.04)
    for(let i=0;i<180;i++)player.tick(1/60,-1,0,false,false,false)
    assert.ok(Math.hypot(player.x-x,player.z-z)>6)
    assert.ok(Math.abs(player.y-world.ground(player.x,player.z))<.04)
  }
})
