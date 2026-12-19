import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {distance,nearest,World} from '../src/geography.ts'
import {metalurhiv22Apron,metalurhiv22FarTrees} from '../src/gagarinYardsSector10Plan.ts'
import {metalYards10swTrees,metalYards10swTreesAt} from '../src/metalYards10swTrees.ts'
import {onPaving,pavement} from '../src/pavement.ts'
import {nearStem} from '../src/stemClearance.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
const world=new World(city)

test('archive canopy gaps have one owner and keep the block approaches clear',()=>{
  for(const [index,tree] of metalYards10swTrees.entries()){
    const {p,height}=tree
    const c=world.near(...p)
    const label=p.join(',')
    assert.ok(metalYards10swTreesAt(c).includes(tree),label)
    assert.ok(!nearStem(world,...p,3.4),label)
    assert.ok(!metalurhiv22Apron(...p),label)
    assert.ok(metalurhiv22FarTrees({i:-5,j:-7}).every(other=>distance(p,other.p)>3.4),label)
    assert.ok(metalYards10swTrees.slice(0,index).every(other=>distance(p,other.p)>4.5),label)
    assert.ok(!world.wall(...p,height*.014+.93),label)
    const {walks,margins}=pavement(world,c)
    assert.ok(!onPaving(walks,...p)&&!onPaving(margins,...p),label)
    for(const edge of c.edges){
      const margin=edge.r.w/2+height*.014+.93
      assert.ok(distance(p,nearest(...p,edge.a,edge.b))>margin,label)
    }
    for(const walk of c.walks){
      if(walk.to)assert.ok(distance(p,nearest(...p,walk.p,walk.to))>1.2,label)
    }
  }
})
