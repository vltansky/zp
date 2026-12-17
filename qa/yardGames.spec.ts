import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import {entranceSeats} from '../src/entranceSeats.ts'
import {yardGames} from '../src/yardGames.ts'

test('courtyard equipment has a clear walk to the door path and never displaces seats',()=>{
  const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
  const cells=[...w.cells.values()],seats=cells.flatMap(c=>entranceSeats(w,c))
  const counts=new Map<string,number>(),seen=new Set<string>()
  for(const c of cells)for(const site of yardGames(w,c)){
    const {p,trail,kind}=site
    assert.ok(!seen.has(p.join()))
    seen.add(p.join())
    counts.set(kind,(counts.get(kind)??0)+1)
    assert.ok(seats.every(o=>distance(o.p,p)>2.9))
    assert.ok(c.walks.some(d=>d.to&&distance(nearest(...trail[0],d.p,d.to),trail[0])<.01))
    assert.ok(distance(trail.at(-1)!,p)<.001)
    for(const q of trail){
      assert.equal(w.near(...q),c)
      assert.ok(!w.wall(...q,.4)&&!w.wet(...q))
      assert.ok(!c.edges.some(e=>distance(q,nearest(...q,e.a,e.b))<e.r.w/2+.4))
    }
  }
  console.log('courts',Object.fromEntries(counts),'seats',seats.length)
  for(const kind of ['domino','rug','bars'])assert.ok((counts.get(kind)??0)>30)
})
