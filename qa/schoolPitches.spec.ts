import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,inArea} from '../src/geography.ts'
import {drawPlay} from '../src/detailPlay.ts'
import type {Batch} from '../src/street.ts'
import type {City} from '../src/types.ts'

test('school pitches keep both goals and both boards solid while the court stays open',()=>{
  const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
  const details=JSON.parse(readFileSync('data/details.json','utf8'))
  const world=new World({...city,details})
  const pitches=world.city.details!.filter(r=>r.kind==='pitch')
  const primary=pitches.filter(r=>r.id.startsWith('alef-primary/'))
  assert.deepEqual(primary.map(r=>r.sport),['soccer'])
  const shelters=world.city.details!.filter(r=>r.id.startsWith('alef-primary/shade'))
  assert.equal(shelters.length,6)
  for(const shelter of shelters)for(const point of shelter.p){
    assert.ok(!inArea(...point,{type:'pitch',p:primary[0].p}))
    assert.ok(world.wall(...point,.25))
  }
  const sites=[primary]
  for(const id of ['w164362735','w164367164']){
    const site=city.campuses!.find(c=>c.id===id)!
    const courts=pitches.filter(r=>r.p.every(p=>inArea(...p,{type:site.type,p:site.p})))
    assert.deepEqual(courts.map(r=>r.sport).sort(),['basketball','soccer'],id)
    sites.push(courts)
  }
  for(const courts of sites){
    for(const court of courts){
      const x=court.p.reduce((s,p)=>s+p[0],0)/4,z=court.p.reduce((s,p)=>s+p[1],0)/4
      assert.ok(!world.wall(x,z,.5))
      assert.ok(world.near(x,z).details.includes(court))
      for(const [a,b] of court.p)assert.ok(world.near(a,b).covers.includes(court))
      for(const lod of [0,1,2]){
        const rods:Parameters<Batch['rod']>[]=[]
        let paint=0
        const batch={rod(...args:Parameters<Batch['rod']>){rods.push(args)},block(){},stamp(){paint++},shadow(){}}
        drawPlay(batch as Batch,court,world.height,lod)
        const posts=rods.filter(([x,y,z,a,h,b])=>Math.hypot(x-a,z-b)<.01&&h-y>1)
        assert.equal(posts.length,court.sport==='soccer'?4:2)
        if(court.sport==='soccer')for(const i of [0,2]){
          assert.ok(!world.wall((posts[i][0]+posts[i+1][0])/2,(posts[i][2]+posts[i+1][2])/2,.35))
        }
        for(const [a,,b] of posts){
          assert.ok(world.wall(a,b,.28),court.id+' post')
          assert.ok(!world.wall(a+(x-a)*.2,b+(z-b)*.2,.35),court.id+' approach')
        }
        if(lod<2)assert.ok(paint>50)
      }
    }
  }
})
