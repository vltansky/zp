import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,distance,nearest} from '../src/geography.ts'
import {polyakBorder} from '../src/polyakBorder.ts'

const world=new World(JSON.parse(readFileSync('data/city.json','utf8')))
const page=world.near(90,-332)

test('the planted verge by 3-А belongs to its own page and leaves the route and wall apron clear',()=>{
  const patches=polyakBorder(world,page)
  assert.deepEqual(polyakBorder(world,page),patches)
  assert.deepEqual(polyakBorder(world,world.near(132,-332)),[])
  for(const {p} of patches){
    assert.equal(world.near(...p),page)
    assert.ok(!world.wall(...p,p[0]<70?.4:1.04))
    assert.ok(page.walks.every(d=>!d.to||distance(p,nearest(...p,d.p,d.to))>1.55))
    assert.ok(page.edges.every(e=>distance(p,nearest(...p,e.a,e.b))>e.r.w/2+.9))
  }
  const lawn=patches.filter(({p})=>p[0]>90)
  assert.ok(lawn.some(t=>t.kind==='shrub')&&lawn.some(t=>t.kind==='grass'))
  for(const {p} of lawn)assert.ok(distance(p,nearest(...p,[90.1,-332.24],[110,-359.7]))>3.2)
})

test('flower patches stay behind the existing wooden return, off the door walk',()=>{
  const [a,b]=page.solids.find(d=>d.id==='return/118587614/1')!.p
  const bed=polyakBorder(world,page).filter(({p})=>p[0]<70)
  assert.ok(bed.length>2)
  for(const {p} of bed){
    const q=nearest(...p,a,b)
    assert.ok(p[0]<q[0]&&p[1]<q[1]&&distance(p,q)>.42&&distance(p,q)<1.45)
  }
})

test('the rear tower door has a worn connection to the arch with a clear walking width',async()=>{
  const {avenueTower}=await import('../src/aprilPlan.ts')
  const {onPaving}=await import('../src/pavement.ts')
  const {polyakLinks}=await import('../src/paths.ts')
  const {foot}=avenueTower(world.city.buildings.find(b=>b.id===92417267)!)!
  const x=(foot[0][0]+foot[3][0])/2,z=(foot[0][1]+foot[3][1])/2
  const path=[[x-.68,z+.83],[158.5,-358.13],[156.75,-359.16],[154,-361],[151.8,-362.73],[150.2,-363.3]]
  for(let i=1;i<path.length;i++){
    const [a,b]=path[i-1],[c,d]=path[i]
    for(let k=0;k<=10;k++){
      const u=a+(c-a)*k/10,v=b+(d-b)*k/10
      assert.ok(onPaving(polyakLinks,u,v))
      assert.ok(!world.wall(u,v,.38))
    }
  }
})

test('the plaza covers the wedge between the 173 frontage and 171А arch across the page seam',async()=>{
  const {pavedAtPoliak}=await import('../src/aprilPlan.ts')
  for(let x=150;x<=166;x+=.25){
    const z=-369.2-(x-150)*.954
    assert.ok(pavedAtPoliak(x,z),String([x,z]))
  }
  assert.ok(!pavedAtPoliak(149,-361))
})
