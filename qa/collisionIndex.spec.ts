import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {City} from '../src/types.ts'
import {World} from '../src/geography.ts'
import {approachGrid,barrierBoxes,gridRadius} from '../src/collisionIndex.ts'
import {detailBlocked} from '../src/mapDetail.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
// A fixed sequence, so a failing point can be found again.
let seed=7
const random=()=>(seed=(seed*16807)%2147483647)/2147483647
const radii=[0,.05,.32,.93,1.4,2.6,gridRadius]

test('the entrance grid answers exactly like the whole list',()=>{
  const near=approachGrid(world.approaches)
  assert.ok(world.approaches.length>80)
  let hits=0,raised=0,seen=0,queries=0
  const check=(x:number,z:number,r:number)=>{
    const held=near(x,z,r)
    const slow=world.approaches.some(a=>a.blocked(x,z,r))
    assert.equal(held.some(a=>a.blocked(x,z,r)),slow,`blocked ${x} ${z} ${r}`)
    let y=-999,quick=-999
    for(const a of world.approaches)y=a.ground(x,z,y)
    for(const a of held)quick=a.ground(x,z,quick)
    assert.equal(quick,y,`ground ${x} ${z}`)
    if(slow)hits++
    if(y>-999)raised++
    seen+=held.length;queries++
  }
  for(const a of world.approaches){
    for(let n=0;n<300;n++){
      const reach=a.reach+8
      check(a.x+(random()*2-1)*reach,a.z+(random()*2-1)*reach,radii[n%radii.length])
    }
    // Every rail and column edge, just inside and outside of each radius.
    for(const [u,v,w,h] of a.solids)for(const r of radii)for(const side of [-1,1])for(const slip of [-.01,.01]){
      const p=u+side*(w*.5+r+slip),q=v+side*(h*.5+r+slip)
      check(a.x+p*a.u-v*a.v,a.z+p*a.v+v*a.u,r)
      check(a.x+u*a.u-q*a.v,a.z+u*a.v+q*a.u,r)
    }
  }
  assert.ok(hits>1000,String(hits))
  assert.ok(raised>1000,String(raised))
  assert.ok(seen/queries<world.approaches.length/5,`${seen/queries} entrances per query`)
})

test('a radius over the grid limit reads the whole list',()=>{
  const near=approachGrid(world.approaches)
  assert.equal(near(0,0,gridRadius+.01),world.approaches)
})

test('fence bounds never hide a fence, wall or other fixture',()=>{
  let hits=0,skipped=0
  for(const cell of world.cells.values()){
    const boxes=barrierBoxes(cell.solids)
    cell.solids.forEach((item,n)=>{
      const [ax,az]=item.p[0],[bx,bz]=item.p[1]??item.p[0]
      for(let i=0;i<12;i++){
        const t=random()*1.2-.1,r=radii[i%radii.length]
        const x=ax+(bx-ax)*t+(random()*2-1)*(r+.6),z=az+(bz-az)*t+(random()*2-1)*(r+.6)
        const k=n*4
        const out=x<boxes[k]-r||z<boxes[k+1]-r||x>boxes[k+2]+r||z>boxes[k+3]+r
        const hit=detailBlocked(item,x,z,r)
        if(hit)hits++
        if(out){skipped++;assert.ok(!hit,`${item.id} ${x} ${z} ${r}`)}
      }
    })
  }
  assert.ok(hits>1000,String(hits))
  assert.ok(skipped>1000,String(skipped))
})
