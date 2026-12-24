import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World} from '../src/geography.ts'
import {FootTraffic} from '../src/footTraffic.ts'

// A person who materialises on an open street reads as late loading. While the
// player moves, newcomers may start far away, behind a building or out of view.
const world=new World(JSON.parse(readFileSync('data/city.json','utf8')))
function covered(a:{x:number;z:number},b:{x:number;z:number},d:number){
  for(let s=5;s<d;s++)if(world.wall(a.x+(b.x-a.x)*s/d,a.z+(b.z-a.z)*s/d,.5))return true
  return false
}
for(const [name,x,z,yaw] of [['Pravdy',101.476,-448.955,2.267],['Sobornyi',2448,1407,-.15]] as const){
  test('nobody appears in plain view near a moving player, '+name,()=>{
    const foot=new FootTraffic(world),p={x,z,yaw,drive:true}
    foot.reset(p)
    assert.ok(foot.people.length>10,'the street is populated on arrival')
    const known=new Set(foot.people)
    let arrived=0
    for(let i=0;i<400;i++){
      p.x+=Math.sin(yaw)*.7;p.z-=Math.cos(yaw)*.7
      foot.frame(p,.05)
      for(const w of foot.people){
        if(known.has(w))continue
        known.add(w);arrived++
        const dx=w.x-p.x,dz=w.z-p.z,d=Math.hypot(dx,dz)
        const inView=dx*Math.sin(yaw)-dz*Math.cos(yaw)>d*.52
        assert.ok(!inView||d>120||covered(p,w,d),`${w.seed} appeared ${d.toFixed()} m ahead`)
      }
    }
    assert.ok(arrived>5,'newcomers keep the street populated')
  })
}
