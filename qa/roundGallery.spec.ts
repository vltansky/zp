import {Player} from '../src/motion.ts'
import {galleryDoor} from '../src/roundGallery.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {surveyWorld} from './surveyWorld.ts'
import type {Point} from '../src/types.ts'

const {city,world}=surveyWorld
const id=1180255541

// Independent of the shell registry. A sustained gentle turn distinguishes
// curved residential wings from a sequence of right-angle courtyard corners.
function sweep(p:Point[]){
  let run=0,max=0
  for(let i=0;i<p.length;i++){
    const [x,z]=p[i],[a,b]=p[(i+1)%p.length],[c,d]=p[(i+2)%p.length]
    const angle=Math.atan2((a-x)*(d-b)-(b-z)*(c-a),(a-x)*(c-a)+(b-z)*(d-b))
    run=Math.abs(angle)>.015&&Math.abs(angle)<.42?(Math.sign(angle)===Math.sign(run)?run+angle:angle):0
    max=Math.max(max,Math.abs(run))
  }
  return max
}
test('review residential arcs over a quarter turn before opening any ground floor',()=>{
  const homes=city.buildings.filter(b=>b.type==='apartments'||b.type==='residential')
  assert.deepEqual(homes.filter(b=>sweep(b.p)>Math.PI/2).map(b=>b.id).sort((a,b)=>a-b),[163557383,id])
})

test('walk the entire gallery behind the piers without crossing the back wall',()=>{
  const p=world.city.buildings.find(b=>b.id===id)!.p
  const player=new Player(world)
  let count=0
  for(let i=1;i<37;i++){
    const [x,z]=p[i],[a,b]=p[i+1],w=Math.hypot(a-x,b-z)
    const at=(s:number,d:number):Point=>[x+((a-x)*s-(b-z)*d)/w,z+((b-z)*s+(a-x)*d)/w]
    for(let s=.55;s<w-.5;s+=.2){
      assert.ok(player.free(...at(s,1.6)),'blocked '+i+' at '+s)
      assert.ok(world.wall(...at(s,3.2),.32))
    }
    const door=galleryDoor(p,p[i])
    if(door!==undefined){
      count++
      for(const [d,rise] of [[1.6,.07],[1.89,.16],[2.28,.16]] as const){
        const q=at(door,d)
        assert.ok(Math.abs(world.ground(...q)-world.height(...q)-rise)<.005,'floor '+i+' at '+d)
      }
      for(let d=-.45;d<2.31;d+=.1)assert.ok(player.free(...at(door,d)))
      assert.ok(!player.free(...at(door,2.42)))
    }
    assert.ok(world.wall(...at(w/2,.45),.32))
    for(let d=-.5;d<2.31;d+=.1)assert.ok(!world.wall(...at(w/4,d),.32),'bay '+i+' at '+d)
  }
  assert.equal(count,14)
})
