import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {drawPlay} from '../src/detailPlay.ts'
import {detailBlocked,type PlayUnit,type MapDetail} from '../src/mapDetail.ts'
import type {Batch} from '../src/street.ts'

const data:{sites:MapDetail[],plans:Record<string,PlayUnit[]>}=JSON.parse(readFileSync('data/playgrounds.json','utf8'))
const site='soc/175'

test('one estimated plot at 175 carries the equipment visible from both sides of the courtyard',()=>{
  const plots=data.sites.filter(r=>r.p.some(([x,z])=>Math.hypot(x+321,z+690.5)<27))
  assert.deepEqual(plots.map(r=>r.id),[site])
  assert.ok(plots[0].estimated)
  const play=data.plans[site]
  assert.deepEqual(play.map(p=>p.kind).sort(),['bar','bench','rocket','sandpit','slide','swing','tyres','tyres','tyres'])
  const record={...plots[0],play}
  for(const p of play){
    assert.ok(!p.ref)
    assert.ok(detailBlocked(record,p.x,p.z,.32),p.kind)
  }
  // The original clearing probe is now inside the slide. A camera placed
  // there must be displaced, while the two public viewpoints stay free.
  assert.ok(detailBlocked(record,-322,-693,.32))
  const rocket=play.find(p=>p.kind==='rocket')!
  for(let i=0;i<32;i++){
    const angle=i*Math.PI/16
    assert.ok(!detailBlocked(record,rocket.x+1.24*Math.cos(angle),rocket.z+1.24*Math.sin(angle),.32))
  }
})

test('the open climbing frame and tyre border survive the first LOD switch only at 175',()=>{
  const found:string[]=[]
  for(const [id,play] of Object.entries(data.plans)){
    const special=play.filter(p=>p.kind==='rocket'||p.kind==='tyres')
    if(!special.length)continue
    found.push(id)
    for(const lod of [0,1,2]){
      let peak=0,tyres=0
      const batch={
        block(){},rod(){},shadow(){},
        stamp(g:{name:string},_m:unknown,_x:number,y:number){
          peak=Math.max(peak,y)
          if(g.name==='play-tyre')tyres++
        }
      } as unknown as Batch
      drawPlay(batch,{id,kind:'playground',p:[],play:special},()=>0,lod)
      assert.ok(lod===2?peak===0:peak>3.6)
      assert.ok(lod===2?tyres===0:tyres>=10)
    }
  }
  assert.deepEqual(found,[site])
})
