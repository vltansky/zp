import {test} from 'node:test'
import assert from 'node:assert/strict'
import {crownOffsets} from '../src/crownPlacement.ts'
import {boulevardCanopy} from '../src/boulevardCanopy.ts'
import {World,distance,nearest} from '../src/geography.ts'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {onPaving,pavement} from '../src/pavement.ts'

test('sample the interior of the measured crown without crossing page seams',()=>{
  const options=[...crownOffsets(-.25,128.25,9)]
  assert.ok(options.length>0)
  assert.deepEqual([...crownOffsets(-.25,128.25,9)],options)
  for(const [x,z] of options){
    assert.ok(x<0&&z>=128)
    assert.ok(Math.hypot(x+.25,z-128.25)<=4.5)
  }
})

test('the two blocks either side of Parkovyi have a clipped street row clear of the crossings',()=>{
  const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64'))))
  const road=w.city.roads.find(r=>r.id===970897779)!
  for(const i of [3,2]){
    const a=road.p[i],b=road.p[i-1]
    const row=[...w.cells.values()].flatMap(c=>boulevardCanopy(w,c)).filter(({x,z})=>{
      const q=nearest(x,z,a,b)
      return distance([x,z],q)<11.9&&x>q[0]&&z<q[1]&&distance(q,a)>6&&distance(q,b)>6
    })
    assert.ok(row.length>=4,String(i)+' '+row.length)
    for(const {x,z} of row){
      const c=w.near(x,z),{walks,margins}=pavement(w,c)
      assert.ok(!onPaving(walks,x,z)&&!onPaving(margins,x,z))
      assert.ok(!w.wall(x,z,2)&&!w.wet(x,z))
      assert.ok(c.edges.every(e=>distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+1))
    }
  }
})

test('tall verge crowns can fit beside walls without shrinking short trees or crossing entrances',async()=>{
  const {columnWidth}=await import('../src/crownPlacement.ts')
  const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64'))))
  const x=-652.65,z=-2.25
  assert.ok(w.wall(x,z,15*.22))
  const width=columnWidth(w,x,z,15)
  assert.ok(width>=2.85&&width<3.6)
  assert.equal(w.wall(x,z,width/2+.18),false)
  assert.equal(columnWidth(w,x,z,7),0)
  assert.equal(columnWidth(w,-1052.775,-1369.545,15),0)
})

test('clipped crowns can reach the grass between the service road and the college walk',async()=>{
  const {crownSites}=await import('../src/crownPlacement.ts')
  const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64'))))
  for(const [x,z,d] of [[1007.25,120.25,10],[999.25,129.75,9],[5137.25,2839.25,8]]){
    const c=w.near(x,z)
    const points=[...crownSites(w,c,x,z,d,[])]
    assert.ok(points.length,String([x,z]))
    for(const p of points){
      assert.equal(w.near(...p),c)
      assert.ok(distance([x,z],p)<=d*.46)
      for(const e of c.edges)assert.ok(distance(p,nearest(...p,e.a,e.b))>=e.r.w/2+.86)
      assert.ok(!onPaving(pavement(w,c).walks,...p))
    }
    assert.equal([...crownSites(w,c,x,z,d,points)].length,0)
  }
})
