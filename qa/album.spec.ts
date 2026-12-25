import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,size} from '../src/geography.ts'
import {album,found,framed,keep} from '../src/album.ts'
import {yardGames} from '../src/yardGames.ts'
import type {Point} from '../src/types.ts'

const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const shot=([x,z]:Point,[a,b]:Point,turn=0)=>framed(world,{x,y:world.ground(x,z)+1.7,z,yaw:Math.atan2(a-x,-(b-z))+turn,fov:55})?.id

test('every find can be framed on foot from many sides, and not by looking away',()=>{
  const yards=[...world.cells.values()].filter(c=>Math.hypot(c.i*size,c.j*size)<900).flatMap(c=>yardGames(world,c)).filter(g=>g.kind!=='bars')
  assert.ok(yards.length>8)
  const table=yards[0].p
  for(const f of album){
    const at=f.at[f.at.length>>1]??table
    let good=0,free=0
    for(let r=Math.min(f.far-2,f.size+4);r<f.far;r+=Math.max(3,f.far/8))for(let k=0;k<24;k++){
      const p:Point=[at[0]+Math.sin(k*Math.PI/12)*r,at[1]+Math.cos(k*Math.PI/12)*r]
      if(world.wall(...p,.4)||world.wet(...p))continue
      free++
      if(shot(p,at)===f.id)good++
      if(f.at.length===1)assert.notEqual(shot(p,at,Math.PI),f.id,f.id+' counts behind the camera')
    }
    console.log(f.id,good+' of '+free)
    assert.ok(good>=6,f.id+' is hidden: '+good+' of '+free)
  }
})
test('a kept find is not offered again and survives a spoiled record',()=>{
  const clock=album[0]
  assert.equal(framed(world,{x:474.3,y:60,z:-90,yaw:0,fov:55},id=>id===clock.id)?.id===clock.id,false)
  const kept=new Map<string,string>()
  globalThis.localStorage={getItem:(k:string)=>kept.get(k)??null,setItem:(k:string,v:string)=>void kept.set(k,v)} as Storage
  assert.deepEqual(found(),[]);assert.equal(keep('dam'),1);assert.equal(keep('dam'),1);assert.equal(keep('clock'),2)
  assert.deepEqual(found(),['clock','dam'])
  kept.set('zp-album','{');assert.equal(keep('yard'),3,'a spoiled record keeps this visit')
})
