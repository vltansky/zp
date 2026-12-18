import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest,isRail} from '../src/geography.ts'
import {detailBlocked,frame} from '../src/mapDetail.ts'
import {underCanopy} from '../src/platforms.ts'

const city=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
const world=new World(city)

test('Park Peremohy has its own tram shelter with a clear approach and rail clearance',()=>{
  const stop=world.near(2926.63,2120.23).details.find(d=>d.id==='tram-platform/628637947')
  assert.ok(stop)
  assert.equal(stop.kind,'shelter')
  assert.equal(stop.estimated,true)
  assert.equal(city.items.find((p:{node:number})=>p.node===4788872121)?.type,'bus_stop')
  const at=frame(stop)
  for(const u of [-2.21,2.21])for(const v of [-.95,.95]){
    const p=at(u,v)
    assert.ok(underCanopy(stop,...p))
    assert.ok(world.near(...p).edges.every(e=>!isRail(e.r)||distance(nearest(...p,e.a,e.b),p)>e.r.w/2))
  }
  for(const u of [-1.93,1.93])assert.ok(world.wall(...at(u,-.59),.1))
  const [x,z]=at(0,1.12)
  for(let n=0;n<=10;n++){
    const u=2923.45+(x-2923.45)*n/10,v=2116.18+(z-2116.18)*n/10
    assert.ok(!detailBlocked(stop,u,v,.32)&&!world.wall(u,v,.32))
  }
})
