import assert from 'node:assert/strict'
import test from 'node:test'
import {doorAhead} from '../src/doorways.ts'
import {openAt} from '../src/shopHours.ts'
import {importSource} from './mount.mjs'
import {packedWorld} from './packedWorld.ts'

test('the round ATB has a single all-day entrance and a glazed tram frontage',async()=>{
  const {world}=packedWorld
  const shop=world.city.buildings.find(b=>b.id===523524844)!
  assert.equal(shop.p.length,19)
  assert.equal(shop.number,'52-А')
  const {sample}=await importSource(`
    import {doorways} from './src/doorways.ts'
    import {buildingHooks} from './src/places/registry.ts'
    import {batches,Face} from './src/masonry.ts'
    import {clockwise} from './src/storefronts.ts'
    export function sample(building,elevation,lod){
      const b=batches(),doors=[],p=building.p
      doorways.set(b,doors)
      const ok=buildingHooks.get(building.id).facade({b,building,ring:clockwise(p),
        bottom:73,top:79.8,elevation,lod})
      const side=new Face(p[8],p[7],b)
      const count=buf=>buf.positions.filter((x,i,ps)=>{
        if(i%3)return false
        const dx=x-side.x,dz=ps[i+2]-side.z,u=dx*side.u+dz*side.v
        return u>0&&u<side.length*.52&&Math.abs(dz*side.u-dx*side.v)<.4
      }).length
      return {ok,doors,glass:count(b.glass),hours:count(b.sign),sign:b.sign.positions.length/3}
    }`)
  for(const lod of [0,1,2]){
    const {ok,doors,glass,hours,sign}=sample(shop,world.height,lod)
    assert.ok(ok&&glass>=7*4)
    assert.equal(sign-hours,4)
    if(lod<2)assert.ok(hours>0)
    assert.equal(doors.length,lod?0:1)
    if(lod)continue
    const [d]=doors,[x,z]=shop.entrances![0]
    assert.equal(d.kind,'shop')
    assert.equal(d.name,'АТБ')
    assert.ok(openAt(d.row,2))
    assert.ok(Math.hypot(d.x-x,d.z-z)<.35&&d.nx>.4&&d.nz>.8)
    for(let s=.4;s<=5;s+=.25)assert.ok(!world.wall(d.x+s*d.nx,d.z+s*d.nz,.32))
    assert.ok(world.wall(d.x-d.nx,d.z-d.nz,.32))
    assert.equal(doorAhead([doors],{x:d.x+d.nx,z:d.z+d.nz,y:d.y,yaw:Math.atan2(-d.nx,d.nz)}),d)
  }
})
