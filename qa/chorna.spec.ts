import {Player} from '../src/motion.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'

const {world:w}=packedWorld

test('Chorna buttresses run from the bench to the steep rim with dry space above and below',()=>{
  const walls=[...w.cells.values()].flatMap(c=>c.rocks??[]).filter(s=>s.chorna!==undefined)
  assert.ok(walls.length>30)
  assert.equal(new Set(walls.map(s=>s.x+','+s.z)).size,walls.length)
  for(const wall of walls){
    const {x,z,angle,r,y,height}=wall
    const nx=Math.sin(angle),nz=Math.cos(angle)
    const {edge,d}=w.street(x,z)
    assert.ok(!edge||d>edge.r.w/2+r+1)
    assert.ok(w.near(x,z).boulders?.includes(wall))
    assert.ok(!w.wet(x-r*nx,z-r*nz))
    assert.ok(w.height(x-r*nx,z-r*nz)<17)
    assert.ok(y+height>w.height(x,z)+1)
    assert.ok(y+height<=w.height(x+6*nx,z+6*nz)+.1)
  }
  for(let x=-3790;x<=-3590;x+=10){
    assert.ok(walls.some(s=>Math.abs(x-s.x)<9),'missing face near '+x)
  }
})

test('the Chorna rim trail remains walkable in both directions over the high wall',()=>{
  const path=w.city.roads.find(r=>r.id===332096034)!
  const span=path.p.filter(([x])=>x<=-3696&&x>=-3773)
  assert.ok(span.length>=3)
  for(const route of [span,[...span].reverse()]){
    const p=new Player(w)
    ;[p.x,p.z]=route[0]
    p.y=w.ground(p.x,p.z)
    for(const [x,z] of route.slice(1)){
      p.yaw=Math.atan2(x-p.x,p.z-z)
      for(let i=0;i<1900&&Math.hypot(p.x-x,p.z-z)>.07;i++){
        p.tick(.02,1,0,false,false,false)
        assert.ok(p.free(p.x,p.z,false)&&!w.wet(p.x,p.z))
      }
      assert.ok(Math.hypot(p.x-x,p.z-z)<.09)
    }
  }
})

test('the low strand at Chorna stays outside the new wall collisions',()=>{
  let samples=0
  for(const line of w.city.rockShelves??[]){
    const [a,b]=line[0],[u,v]=line.at(-1)!
    if(a> -3566||u< -3827||b< -1220||v> -1057)continue
    const length=Math.hypot(a-u,v-b)
    for(const [x,z] of line){
      const px=x+(v-b)/length,pz=z+(a-u)/length
      for(const s of w.near(px,pz).boulders??[]){
        if(s.chorna!==undefined)assert.ok(Math.hypot(px-s.x,pz-s.z)>s.r*.76+.32)
      }
      samples++
    }
  }
  assert.ok(samples>250)
})
