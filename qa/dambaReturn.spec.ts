import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {across,along,axis,midline,outside,roadLevel} from '../src/damba.ts'
import {distance,nearest,World} from '../src/geography.ts'
import {descent,descentFrom} from '../src/itinerary.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {Player} from '../src/motion.ts'
import {walkGuide} from '../src/polyakWalk.ts'
import {lanesFor} from '../src/trafficLanes.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const guide=(p:Point,y=world.ground(...p))=>walkGuide(p,descentFrom(p,y))

test('all three uphill lanes point up the Damba and every downhill lane keeps its original guide',()=>{
  for(let s=4;s<=779;s++)for(const lane of [.5,1.5,2.5]){
    const mid=midline(s)
    const up=axis(s,mid+(outside(s,-1)+1.55-mid)*lane/3)
    const down=axis(s,mid+(outside(s,1)-1.55-mid)*lane/3)
    const {path,next,metres}=guide(up)
    for(const q of [path[0],next])assert.ok(across(...q)<midline(along(...q)),String([s,lane,q]))
    assert.ok(along(...next)<s&&metres>s+754,String([s,lane,metres]))
    assert.deepEqual(guide(down),walkGuide(down,descent))
  }
})

test('the return follows connected one-way approaches and crosses only at the Haharina link',()=>{
  const lanes=lanesFor(city.roads)
  const ids=[163288101,362227737,57035328,57035322,23549515,23549514,362234211,163288098,
    808727819,362234210,23549668,23549669,57035332,57035336]
  const legs=ids.flatMap(id=>{
    const segments=lanes.filter(l=>l.road.id===id&&l.sign===1)
    assert.ok(segments.length,String(id))
    return segments
  })
  for(const [i,leg] of legs.entries())if(i)assert.ok(legs[i-1].next.includes(leg),String(leg.road.id))
  const {path}=guide(legs[0].a)
  const link=city.roads.find(r=>r.id===163288098)!
  const passes=path.filter((q,i)=>i&&across(...path[i-1])<0&&across(...q)>=0)
  assert.equal(passes.length,1)
  const q=passes[0]
  assert.ok(distance(q,nearest(...q,link.p[0],link.p[1]))<1)
  assert.ok(path.every(q=>along(...q)>-38),'stay short of the pedestrian crossing')
  assert.deepEqual(path.at(-1),descent.at(-1))
})

test('the complete return clears the median and side rails at car length and never skips a turn',()=>{
  const p=new Player(world),obstacle=buildLandmarkObstacles(city)
  p.drive=true
  p.obstacle=(x,z,r)=>obstacle(x,z,r,p.y)
  const {path,metres:initial}=guide(axis(909,-42))
  assert.ok(initial>1700)
  p.y=world.ground(...path[0])
  let last=Infinity
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[u,v]=path[i],n=Math.ceil(Math.hypot(u-x,v-z)*2)
    p.yaw=Math.atan2(u-x,z-v)
    for(let j=0;j<n;j++){
      const q:Point=[x+(u-x)*j/n,z+(v-z)*j/n]
      p.y=world.ground(...q,p.y)
      assert.ok(p.free(...q),String(q))
      assert.ok(Math.abs(p.y-roadLevel(along(...q)))<1)
      const {metres}=guide(q,p.y)
      assert.ok(metres<last,String([q,metres,last]))
      last=metres
    }
  }
})

test('the lower road, stream and positions beyond the rail do not join the uphill guide',()=>{
  for(const s of [261,599]){
    const p=axis(s,midline(s)-5)
    assert.deepEqual(guide(p,world.height(...p)),walkGuide(p,descent))
  }
  for(const p of [axis(70,outside(70,-1)-1),axis(825,9),axis(-55,-7)])
    assert.deepEqual(guide(p),walkGuide(p,descent))
})
