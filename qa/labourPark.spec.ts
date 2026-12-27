import {surveyWorld} from './surveyWorld.ts'
import {parkContacts} from '../src/parkPaving.ts'
import {equipment,frameEmbed} from '../src/labourRecreationPlan.ts'
import {playTrees,playSites} from '../src/labourParkMemory.ts'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {nearest,distance,inArea} from '../src/geography.ts'
import {parkWalks,clearParkPlanting} from '../src/parkWalks.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {jumpingJets} from '../src/sprayPlan.ts'
import {artFrames,medians,medianX,jumpingCentre,grateWidth,grateDepth,roundGarden,upperCourt,labourParkSouth} from '../src/labourParkPlan.ts'
import type {Point} from '../src/types.ts'

const {city,world}=surveyWorld
const road=(id:number)=>world.city.roads.find(r=>r.id===id)!

test('Labour Glory retains the historical axis and the network of southern approaches',()=>{
  const axis=road(87175745)
  assert.equal(axis.surface,'asphalt')
  assert.equal(axis.w,5)
  for(const [id,width] of [[556890859,5.6],[556890861,4.6]]){
    const walk=road(id)
    assert.equal(walk.surface,'asphalt')
    assert.equal(walk.w,width)
    assert.deepEqual(walk.p,city.roads.find(r=>r.id===id)?.p)
  }
  const imported=city.roads.find(r=>r.id===axis.id)!
  assert.deepEqual(axis.p.filter(p=>p[1]<230||p[1]>310),imported.p.filter(p=>p[1]<230||p[1]>310))
  assert.deepEqual(road(556890864).p.at(-1),axis.p.find(p=>p[1]===243.55))
  for(const id of [556890860,556890862,556890868,556890869,556890870,556890871,1354158900,1354158878,1354162208]){
    const trail=road(id)
    assert.equal(trail.surface,'ground',String(id))
    assert.ok(trail.p.every(p=>!world.wall(...p,.18)),String(id))
  }
  for(const id of [36577578,36577585,796300426,1012112828]){
    assert.deepEqual(road(id),city.roads.find(r=>r.id===id))
  }
})

test('Labour Glory lights the main walk and keeps the cross-country tracks clear',()=>{
  const paths=world.city.roads.filter(r=>r.p.some(([x,z])=>x>=313&&x<=600&&z>=303&&z<=877))
  const park=city.areas.find(a=>a.type==='park'&&inArea(500,600,a))!
  const range=([x,z]:Point)=>labourParkSouth(x,z)&&x>399&&x<578&&z>325&&z<805&&inArea(x,z,park)
  const fixtures=[...world.cells.values()].filter(c=>c.i>=3&&c.i<=4&&c.j>=2&&c.j<=6)
    .flatMap(c=>parkWalks(world,c)).filter(({x,z})=>range([x,z]))
  const lamps=fixtures.filter(f=>f.kind==='lamp')
  assert.ok(lamps.length>=3)
  const axis=road(87175745)
  const court=world.city.areas.find(a=>a.p===upperCourt)!
  assert.ok(lamps.every(({x,z,row})=>row?
    inArea(x,z,court)&&Math.abs(Math.abs(x-medianX)-7.54)<.01:axis.p.slice(1)
    .some((b,i)=>distance([x,z],nearest(x,z,axis.p[i],b))<4)),JSON.stringify(lamps))
  for(const {x,z} of fixtures){
    assert.ok(paths.every(r=>r.p.slice(1).every((b,i)=>
      distance([x,z],nearest(x,z,r.p[i],b))>=r.w/2+.4)))
  }
})

test('the upper promenade connects the fountain to the former restaurant without blocking a path',()=>{
  const paving=world.city.areas.find(a=>a.p===upperCourt)!
  assert.equal(paving.surface,'paving_stones')
  assert.ok(!inArea(...roundGarden,paving))
  assert.ok(inArea(...jumpingCentre,paving))
  for(const z of [178,190,201,215]){
    for(let x=491;x<=503;x++)assert.ok(inArea(x,z,paving))
  }
  const blocked=buildLandmarkObstacles(world.city)
  // Children can run straight through the jets from any side.
  for(const jet of jumpingJets())for(let i=-20;i<=20;i++){
    const x=jumpingCentre[0]+jet.x*i/10,z=jumpingCentre[1]+jet.z*i/10
    assert.ok(!blocked(x,z,.32)&&!world.wall(x,z,.32))
  }
  for(const r of world.city.roads)for(let i=1;i<r.p.length;i++){
    const p=nearest(...jumpingCentre,r.p[i-1],r.p[i])
    assert.ok(distance(jumpingCentre,p)>Math.hypot(grateWidth,grateDepth)/2+r.w/2+.35,String(r.id))
  }
  for(const [x,z] of [[498,201],[491,151],[509,110],[496,181]])assert.ok(!blocked(x,z,.32))
  const fixtures=parkWalks(world,world.near(...jumpingCentre))
  for(const kind of ['seat','lamp'])assert.ok(fixtures.some(f=>f.kind===kind&&f.row))
  assert.deepEqual([grateWidth,grateDepth],[6,4])
  assert.equal(jumpingJets().length,12)
  assert.equal(new Set(jumpingJets().map(j=>j.x)).size,4)
  assert.equal(new Set(jumpingJets().map(j=>j.z)).size,3)
  for(const jet of jumpingJets()){
    assert.ok(jet.surge&&jet.surge<1)
    assert.ok(Math.abs(jet.x)+jet.spread<grateWidth/2)
    assert.ok(Math.abs(jet.z)+jet.spread<grateDepth/2)
  }
})

test('the 2012 art promenade leaves both lanes and each cross path walkable',()=>{
  const blocked=buildLandmarkObstacles(world.city)
  const paving=world.city.areas.find(a=>a.p===upperCourt)!
  assert.equal(artFrames.length,5)
  for(const [x,z] of artFrames){
    assert.ok(blocked(x,z,.28))
    assert.ok(parkWalks(world,world.near(x,z)).every(f=>Math.hypot(f.x-x,f.z-z)>2.6))
    assert.ok(!blocked(x-1,z,.28)&&!blocked(x+1,z,.28))
  }
  assert.equal(medians.length,4)
  for(const [a,b] of medians)assert.ok(blocked(medianX,(a+b)/2,.28))
  for(let z=222;z<345;z++)for(const x of [494,503]){
    assert.ok(inArea(x,z,paving)&&!blocked(x,z,.32)&&!world.wall(x,z,.32),String([x,z]))
  }
  for(const z of [228,258,289,319,346])for(let x=494;x<504;x++)assert.ok(!blocked(x,z,.32))
  const axis=road(87175745)
  for(let i=1;i<axis.p.length;i++){
    const a=axis.p[i-1],b=axis.p[i]
    const steps=Math.ceil(distance(a,b))
    for(let n=0;n<=steps;n++){
      const t=n/steps
      const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t
      assert.ok(!blocked(x,z,.32)&&!world.wall(x,z,.32),String([x,z]))
    }
  }
})

test('the 2016 street panorama and the southward tractor view share a clear crossing',()=>{
  const blocked=buildLandmarkObstacles(world.city)
  const {tracks,tower,swings,roundabout,ship,pipe,tunnel}=playSites
  assert.ok(roundabout[1]<tunnel[1]&&tunnel[0]<ship[0]&&ship[1]<pipe[1]&&pipe[1]<493)
  assert.ok(tracks[1]>494&&tracks[1]<498&&tower[1]>tracks[1]&&swings[1]>tracks[1])
  assert.ok(swings[0]<tower[0]&&tower[0]>tracks[0]-3)
  for(const p of Object.values(playSites)){
    const [x,z]=p
    assert.ok(blocked(p===swings?x+.79:x,z,.25),String([x,z]))
    for(const e of world.near(x,z).edges)assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+1.6,String([x,z]))
  }
  for(let z=452;z<=520;z+=.25)assert.equal(blocked(559,z,.34),false,String(z))
  for(const [x,z] of [[540,463],[535,459],[551,505],[553,494.8]])assert.ok(!blocked(x,z,.32))
  // #175: nothing of the group remains by the Il-18, and no basketball posts.
  for(const [x,z] of [[473,796],[474,790],[478.21,791],[468,792],[476,788],[553,570]]){
    assert.equal(blocked(x,z,.25),false,String([x,z]))
  }
})

test('playground shade stays on the perimeter without closing the photo sightlines',()=>{
  const cell=world.at(4,3)
  assert.ok(cell)
  const ground=cell.areas.find(a=>a.type==='playground'&&inArea(540,463,a))
  assert.ok(ground)
  const fixtures=parkWalks(world,cell)
  for(const [x,z] of playTrees){
    assert.equal(fixtures.filter(f=>f.kind==='tree'&&f.shade&&f.x===x&&f.z===z).length,1)
    assert.ok(!inArea(x,z,ground)&&!world.wall(x,z,.4))
    for(const target of Object.values(playSites)){
      assert.ok(distance([x,z],nearest(x,z,[553,494.8],target))>1)
    }
  }
})

test('the former fair, playground and miniature driving course stay clear',()=>{
  const blocked=buildLandmarkObstacles(world.city)
  const sites:Point[]=[[514,182],[514,184.3],[520,181],[514,204],[519,206],
    [484,207],[484,213],[480,207],[478,207],
    [467,205],[465,207.5],[473,206],[469,211],[469,199],[473,210],
    [519,290],[524,286],[524,294],[518,284],[541,293],[551,303],[536,302],[547,305],[551,301]]
  for(const [x,z] of sites){
    assert.equal(blocked(x,z,.32),false,String([x,z]))
    assert.ok(!world.city.areas.some(a=>a.type==='playground'&&inArea(x,z,a)),String([x,z]))
  }
  for(const [x,z] of [[507,404],[517,417]]){
    assert.ok(blocked(x,z,.32),String([x,z]))
  }
})

test('park recreation stays off mapped paths and has a solid core in every activity area',()=>{
  const blocked=buildLandmarkObstacles(world.city)
  for(const [kind,x,z,width,depth] of equipment){
    const cell=world.near(x,z),r=Math.min(width,depth)/2
    assert.ok(blocked(x,z,.16),kind)
    assert.ok(!world.wall(x,z,r),kind)
    const n=Math.ceil(Math.max(width,depth)*4)
    for(let i=0;i<=n;i++){
      const u=x+(i/n-.5)*(width-2*r),v=z+(i/n-.5)*(depth-2*r)
      for(const e of cell.edges){
        assert.ok(distance([u,v],nearest(u,v,e.a,e.b))>r+e.r.w/2+.32,kind+' at '+e.r.id)
      }
    }
  }
  for(const [x,z] of [[536,295],[539,298],[543,302],[549,306],[549,559],[552,591],[557,557]]){
    assert.equal(blocked(x,z,.32),false,String([x,z]))
  }
})

test('every iron picture and both old seating bays cast a contact mask on their own terrain page',()=>{
  const impressions:Point[]=[]
  const g={
    save(){},restore(){},scale(){},fillRect(){},
    createRadialGradient(){return {addColorStop(){}}},
    translate(x:number,z:number){impressions.push([x,z])},
  } as unknown as CanvasRenderingContext2D
  const sites:Point[]=[...artFrames,...equipment.map(([,x,z]):Point=>[x,z])]
  for(const [x,z] of sites){
    impressions.length=0
    parkContacts(g,world.near(x,z))
    assert.ok(impressions.some(([u,v])=>x===u&&z===v),String([x,z]))
  }
  impressions.length=0
  parkContacts(g,world.near(0,0))
  assert.equal(impressions.length,0)
})

test('the former spring ride and the approach south of the fortress stay clear',()=>{
  const blocked=buildLandmarkObstacles(world.city)
  assert.ok(!world.city.areas.some(a=>a.type==='playground'&&inArea(558,362,a)))
  for(const [x,z] of [[553,366],[558,358],[558,360.4],[558,362],[558,363.6],[474.7,211.35],[473,209]]){
    assert.ok(!blocked(x,z,.32)&&!world.wall(x,z,.32),String([x,z]))
  }
})

test('one sports complex uses the two surveyed pitches, away from the flower beds (#221)',()=>{
  const pitches=world.city.areas.filter(a=>a.type==='pitch')
  const north=pitches.find(a=>inArea(551,562,a))!,south=pitches.find(a=>inArea(552,590,a))!
  assert.ok(north&&south&&north!==south)
  const kinds=new Set<string>()
  for(const [kind,x,z,w,d] of equipment){
    if(['bench','bin','light'].includes(kind))continue
    kinds.add(kind)
    const pad=['vault','tyres','frame','table'].includes(kind)?south:north
    for(const dx of [-w/2,w/2])for(const dz of [-d/2,d/2])
      assert.ok(inArea(x+dx,z+dz,pad),kind+' outside court')
    assert.ok(clearParkPlanting(x,z))
  }
  for(const kind of ['vault','tyres','frame','table','ladder','wallBars','bars'])assert.ok(kinds.has(kind),kind)
  assert.ok(!world.city.areas.some(a=>a.type==='playground'&&inArea(551,562,a)))
  const blocked=buildLandmarkObstacles(world.city)
  for(let x=529;x<580;x+=.5)assert.equal(blocked(x,575,.36),false)
})

test('the DK walk loses height after the existing landing, down to the circle and fountain',()=>{
  const h=world.height
  const loss=h(412,146)-h(442,168)
  assert.ok(loss>2.6&&loss<3.4,String(loss))
  assert.ok(h(487,174)>53.2&&h(487,174)<53.9)
  for(let i=0;i<45;i++){
    const z=146+i*.66
    assert.ok(h(412+i,z)>h(413+i,z+.66))
  }
})

test('the low strip continues from the court to the dry fountain without the old uphill lip',()=>{
  const h=world.height
  for(const z of [640,660,680,696,710,725]){
    const floor=Math.min(...Array.from({length:91},(_,i)=>h(460+i,z)))
    assert.ok(floor>47.9&&floor<48.7,String([z,floor]))
  }
  assert.ok(h(500,725)-h(500,640)<.45)
  assert.ok(h(590,565)-h(565,565)>2.55)
  assert.ok(h(590,696)-h(565,696)>2.55)
})

test('the valley follows both height surveys without a lip on either slope',()=>{
  // Ranges cover the estimated low strip between the FABDEM and Skadi sections.
  for(const [x,z,lo,hi] of [[550,450,51.2,51.8],[550,496,50.45,51.05],[520,565,48.7,49.3],[550,565,49.25,49.8],[510,640,48,48.6]]){
    const y=world.height(x,z)
    assert.ok(y>=lo&&y<=hi,[x,z,y].join(','))
  }
  for(const [x,z,y] of [[440,565,54.972],[590,565,53.188],[462,725,49.6076],[470,815,49.884]])
    assert.ok(Math.abs(world.height(x,z)-y)<.01)
  for(let z=365;z<=805;z+=2)for(let x=375;x<=595;x+=2){
    const h=world.height(x,z)
    assert.ok(Math.hypot(h-world.height(x+1,z),h-world.height(x,z+1))<.15,[x,z].join(','))
  }
})

test('downhill legs of the wall bars and painted frames reach below the pad',()=>{
  for(const [kind,x,z] of equipment){
    if(kind!=='wallBars'&&kind!=='frame')continue
    const base=world.ground(x,z)
    for(const dx of [-1,1])for(const dz of [-1,1]){
      const floor=world.height(x+dx*(kind==='wallBars'?1.7:1.62),z+dz*(kind==='wallBars'?0:.6))
      assert.ok(base-frameEmbed<floor-.02,[kind,x,z].join(','))
    }
  }
})

test('the pair of wall bars stands between the two long overhead ladders',()=>{
  const bay=equipment.find(([kind])=>kind==='wallBars')!
  assert.ok(bay[4]>=1.1&&bay[2]>564)
  const ends=equipment.filter(([kind])=>kind==='ladder')
  assert.equal(ends.length,2)
  assert.ok(ends.every(([,,z,w,d])=>z>564&&d>w))
  assert.ok(ends[0][1]<bay[1]&&ends[1][1]>bay[1])
})

test('the swing feet and rotated workout ladders meet the sloping ground',()=>{
  const feet:Point[]=[playSites.swings,...equipment.filter(([kind])=>kind==='ladder').map(([,x,z]):Point=>[x,z])]
  for(const p of feet){
    const [x,z]=p,swing=p===playSites.swings
    for(const i of [-1,1])for(const j of [-1,1]){
      const u=x+i*(swing?1.69:.6),v=z+j*(swing?.88:1.62)
      assert.ok(world.ground(x,z)-(swing?.17:frameEmbed)<world.height(u,v)-.01,String([u,v]))
      for(const e of world.near(u,v).edges)assert.ok(distance([u,v],nearest(u,v,e.a,e.b))>e.r.w/2+.35)
    }
  }
})

test('the adjacent panoramas bracket the red swings, and both rides share the tunnel view',()=>{
  const {swings,tracks,roundabout,carousel,tunnel,booth}=playSites
  assert.ok(swings[1]-tracks[1]>=5&&swings[1]-tracks[1]<10)
  assert.ok(roundabout[0]<carousel[0]&&carousel[0]<tunnel[0])
  for(const [x,z] of [roundabout,carousel]){
    assert.ok(z<tunnel[1]&&tunnel[1]-z<9)
    assert.ok(!world.wall(x,z,1.45))
  }
  // The two sightlines meet at the yellow fascia behind the blue rail.
  for(const [x,z,angle] of [[602.44,494.31,321],[601.73,538.89,340]]){
    const bearing=360+Math.atan2(booth[0]-x,z-booth[1])*180/Math.PI
    assert.ok(Math.abs(angle-bearing)<3,String(bearing))
  }
  const blocked=buildLandmarkObstacles(world.city)
  assert.ok(blocked(booth[0]-4.5,booth[1],.32))
  assert.ok(!blocked(booth[0]-2.6,booth[1],.32))
})

test('2016 crossing lines up with both street cameras and leaves a continuous walk',()=>{
  const {tracks,swings,pipe,singleSwing}=playSites
  // Approximate bearings read from the 30° panorama crops at 273° and 306°.
  for(const [point,x,z,bearing] of [
    [tracks,602.44,494.31,269.5],[swings,602.44,494.31,260],
    [swings,601.69,538.89,306],[pipe,602.44,494.31,280],[singleSwing,602.44,494.31,284],
  ] as const){
    const actual=360+Math.atan2(point[0]-x,z-point[1])*180/Math.PI
    assert.ok(Math.abs(actual-bearing)<1.0,String([bearing,actual]))
  }
  const east=road(1158144125),west=road(1158144126)
  assert.deepEqual(east.p[1],west.p[0])
  assert.ok(east.w>=3.2&&west.w>=3.2)
  const blocked=buildLandmarkObstacles(world.city)
  for(const [a,b] of [[east.p[1],east.p[2]],west.p]){
    for(let i=0;i<=80;i++){
      const x=a[0]+(b[0]-a[0])*i/80,z=a[1]+(b[1]-a[1])*i/80
      assert.ok(!blocked(x,z,.5),String([x,z]))
    }
  }
})

test('the blue hull appears on the 301 degree turn, beyond the cannon view',()=>{
  const [x,z]=playSites.ship
  const bearing=360+Math.atan2(x-602.4392,494.30628-z)*180/Math.PI
  assert.ok(Math.abs(bearing-300)<1.5,String(bearing))
  assert.ok(distance(playSites.ship,playSites.pipe)>16)
})

test('the north tyre is visible on the two 2016 street bearings',()=>{
  const row=equipment.find(([kind])=>kind==='tyres')!
  for(const [x,z,bearing] of [[601.69,538.89,226],[600.79,590.37,285.4]]){
    const actual=360+Math.atan2(row[1]-x,z-(row[2]-3.2))*180/Math.PI
    assert.ok(Math.abs(actual-bearing)<1.3,String([actual,bearing]))
  }
})

test('the near end of the tractor walk stays right of the camera axis at 273 degrees',()=>{
  const [,bend,end]=road(1158144125).p
  const trail=road(1354158880).p.at(-1)!
  assert.ok(distance(trail,nearest(...trail,bend,end))<.15)
  const z=end[1]+(bend[1]-end[1])*(580-end[0])/(bend[0]-end[0])
  const angle=360+Math.atan2(580-602.44,494.31-z)*180/Math.PI
  assert.ok(angle>273&&angle<277,String(angle))
})
