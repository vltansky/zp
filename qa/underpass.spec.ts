import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {frame} from '../src/mapDetail.ts'
import {passages} from '../src/platforms.ts'
import type {Point} from '../src/types.ts'

const read=(key:string)=>JSON.parse(readFileSync('data/'+key+'.json','utf8'))
const world=new World({...read('city'),details:read('details')})
const mouth=(i:number,sign:number)=>frame(passages[i])(sign*(passages[i].portal!.length/2+1),0)
const centre=(i:number)=>passages[i].p[0]
const between=(a:Point,b:Point):Point=>[(a[0]+b[0])/2,(a[1]+b[1])/2]
function walk(p:Player,[x,z]:Point){
  p.yaw=Math.atan2(x-p.x,p.z-z)
  p.speed=0
  for(let i=0;i<3500;i++){
    if(Math.hypot(p.x-x,p.z-z)<.045)return
    const y=p.y
    p.tick(.01,1,0,false,false,false)
    assert.ok(Math.abs(y-p.y)<.035,'vertical snap '+(p.y-y))
  }
  assert.fail('blocked at '+[p.x,p.z]+' heading to '+[x,z])
}

for(const [name,route] of [
  ['Ukraina west',[mouth(0,-1),centre(0),centre(1),mouth(1,-1)]],
  ['Ukraina east',[mouth(0,1),centre(0),centre(1),mouth(1,1)]],
  ['Stalevariv',[mouth(2,1),centre(2),centre(3),mouth(3,-1)]]
] as [string,Point[]][])for(const reverse of [false,true]){
  test(name+' continuous walking under traffic '+(reverse?'reverse':'forward'),()=>{
    const p=new Player(world)
    const [a,b,c,d]=reverse?[...route].reverse():route
    p.place({...world.city.places[0],p:a,target:b})
    walk(p,b)
    const mid=between(b,c)
    walk(p,mid)
    const surface=world.ground(...mid)
    assert.ok(surface-p.y>3)
    assert.ok(p.belowStreet)
    assert.equal(p.toggle(),false)
    p.obstacle=()=>true
    assert.ok(p.free(...mid))
    assert.ok(!p.free(mid[0]+6,mid[1]+6))
    p.obstacle=()=>false
    walk(p,c)
    walk(p,d)
    assert.equal(p.belowStreet,false)
    assert.ok(Math.abs(p.y-world.ground(p.x,p.z))<.03)
  })
}

test('walkers shorten their stride on the incline and recover on the level',()=>{
  const p=new Player(world)
  const a=mouth(2,1),b=centre(2)
  p.place({...world.city.places[0],p:a,target:b})
  walk(p,b)
  assert.ok(p.speed>.59&&p.speed<1.13,'stair speed '+p.speed)
  walk(p,between(centre(2),centre(3)))
  assert.ok(p.speed>1.6)
})
