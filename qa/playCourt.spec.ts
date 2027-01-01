import {playSites} from '../src/labourParkMemory.ts'
import {packedWorld} from './packedWorld.ts'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {distance,inArea,nearest} from '../src/geography.ts'
import {tunnelTrees,tunnelShrubs} from '../src/labourGrove.ts'
import {nearStem} from '../src/stemClearance.ts'
import {playApproach} from '../src/playSoil.ts'
import type {MapDetail} from '../src/mapDetail.ts'

const {world:w}=packedWorld
const plots=w.city.details!.filter(r=>r.kind==='playground')
function site(id:string){
  const r=plots.find(r=>r.id===id)
  assert.ok(r,id)
  return r
}

test('the city retains both Shevchenko play points, suppressing the node inside another plot',()=>{
  for(const id of [4314573690,4314573691,1296167632,4317791691]){
    const r=site('osm/n'+id)
    assert.ok(r.play?.length)
    assert.ok(r.estimated)
  }
  assert.ok(!plots.some(r=>r.id==='osm/n13241304486'))
  assert.equal(new Set(plots.map(p=>p.id)).size,plots.length)
})

test('Sudtsia has one play plot beyond the drive and an open approach',()=>{
  const plot=site('sudtsia/1')
  assert.ok(plot.estimated)
  assert.deepEqual(plot.play?.map(u=>u.kind),['swing','slide'])
  assert.equal(plots.filter(p=>p.p.some(([x,z])=>Math.hypot(x+6361,z-2222)<20)).length,1)
  const drive=w.city.roads.find(r=>r.id===1118638123)!
  assert.ok(plot.p.every(([x])=>x>Math.max(...drive.p.map(p=>p[0]))+drive.w/2))
  for(let x=-6379;x<=-6346;x++)assert.ok(!w.wall(x,2225,.4),String(x))
})

test('the Avramenka clearing has one playground, with a walk in from either side',()=>{
  const plot=site('osm/w1598200014')
  assert.ok(plot.estimated)
  assert.deepEqual(plot.play?.map(u=>u.kind),['swing','slide'])
  assert.equal(plots.filter(p=>p.p.some(([x,z])=>Math.hypot(x-9552,z-33)<20)).length,1)
  for(let z=22;z<=48;z++)assert.ok(!w.wall(9552,z,.4),String(z))
  for(let x=9541;x<=9566;x++)assert.ok(!w.wall(x,39,.4),String(x))
})

test('the drive to Avramenka 14 separates two reachable slides',()=>{
  const drive=w.city.roads.find(r=>r.id===132637283)!
  const [a,b]=drive.p.slice(2)
  const pair=[site('avramenka/14-west'),site('osm/w1597702144')]
  assert.equal(plots.filter(p=>p.p.some(([x,z])=>Math.hypot(x-9299,z+358)<40)).length,2)
  for(const [i,plot] of pair.entries()){
    assert.ok(plot.estimated)
    assert.deepEqual(plot.play?.map(p=>p.kind),['slide'])
    const {x,z}=plot.play![0]
    const side=(b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0])
    assert.equal(Math.sign(side),i?1:-1)
    assert.ok(!nearStem(w,x,z,4))
    assert.ok(w.wall(x,z,.32))
    for(const p of plot.p){
      const {d,edge}=w.street(...p)
      assert.ok(edge&&d>edge.r.w/2+1,plot.id)
    }
    const [u,v]=nearest(x,z,a,b),end=1-2/distance([x,z],[u,v])
    for(let t=0;t<end;t+=.01)
      assert.ok(!w.wall(u+(x-u)*t,v+(z-v)*t,.4),plot.id)
  }
})

test('mapped equipment replaces the generic tower and swing pair',()=>{
  const mag=site('osm/w1454964436'),el=site('osm/w1537747800')
  const count=(r:MapDetail,k:string)=>r.play?.filter(p=>p.kind===k).length
  assert.equal(count(mag,'swing'),2)
  assert.equal(count(mag,'sandpit'),1)
  assert.equal(count(el,'slide'),2)
  assert.equal(count(el,'roundabout'),1)
  assert.ok(el.play?.some(p=>p.ref==='n13747693709'&&Math.hypot(p.x-5984,p.z+1561)<1))
})

test('play structures belong to their ground, block solid centres and leave door paths open',()=>{
  let n=0
  for(const r of plots){
    assert.ok(r.play?.length,r.id)
    for(const p of r.play){
      n++
      assert.ok(inArea(p.x,p.z,{type:r.kind,p:r.p}),r.id)
      const offset=p.kind==='rope'?4.3:0
      assert.ok(w.wall(p.x+offset*Math.cos(p.angle),p.z+offset*Math.sin(p.angle),.32),r.id+' '+p.kind)
      for(const d of w.near(p.x,p.z).walks)if(d.to){
        const q=nearest(p.x,p.z,d.p,d.to)
        if(distance(q,[p.x,p.z])<5&&distance(d.p,q)>.8)assert.ok(!w.wall(...q,.32),r.id)
      }
    }
  }
  assert.ok(n>85)
})
test('all play views are accessible without camera displacement',()=>{
  const views=JSON.parse(readFileSync(new URL('playViews.json',import.meta.url),'utf8'))
  views.push(...JSON.parse(readFileSync(new URL('parkPlayViews.json',import.meta.url),'utf8')))
  views.push(...JSON.parse(readFileSync(new URL('municipalViews.json',import.meta.url),'utf8')))
  for(const {x,z,id} of views)assert.ok(!w.wall(x,z,.32),id)
})

test('municipal addresses resolve to one estimated plot per courtyard',()=>{
  const april=site('gov/w164372292')
  assert.ok(april.estimated)
  assert.ok(april.play?.some(p=>p.kind==='bridge'))
  assert.ok(april.p.every(([x,z])=>x>-324&&x<-306&&z>120&&z<139))
  for(const id of [1358879549,115330952,117092403,312042833]){
    const court=site('gov/w'+id)
    assert.ok(court.estimated&&court.play?.length)
    assert.ok(court.play.every(p=>!p.ref))
  }
  for(const id of [164372282,107799711,138150861,60908481])
    assert.ok(!plots.some(r=>r.id==='gov/w'+id))
})

test('a wider bridge fits the plot, keeps existing surveyed units and clears neighbouring gear',()=>{
  let count=0
  for(const r of plots)for(const p of r.play??[]){
    if(p.kind!=='bridge')continue
    count++
    assert.ok(r.play?.every(u=>!u.ref))
    for(const dx of [-3.8,3.8])for(const dz of [-.78,.78]){
      const c=Math.cos(p.angle),s=Math.sin(p.angle)
      assert.ok(inArea(p.x+dx*c-dz*s,p.z+dx*s+dz*c,{type:r.kind,p:r.p}),r.id)
    }
    assert.ok(r.play?.some(u=>u.kind==='swing'))
  }
  assert.ok(count>2)
})

test('worn paths end at a nearby lane and stay open on both sides of the bend',()=>{
  const paths=new Set<string>()
  for(const plot of plots){
    const path=playApproach(w,plot)
    if(!path)continue
    paths.add(plot.id)
    for(const [x,z] of path)assert.ok(!w.wall(x,z,.43)&&!w.wet(x,z),plot.id)
    const {edge,d}=w.street(...path.at(-1)!)
    assert.ok(edge&&Math.abs(d-edge.r.w/2)<.24,plot.id)
  }
  assert.ok(paths.has('gov/w164372292')&&paths.has('gov/w1358879549'))
  assert.ok(!paths.has('gov/w312042833'))
})

test('a wooded playground keeps surveyed perimeter trees outside equipment and paths',async()=>{
  const {playTrees}=await import('../src/playTrees.ts')
  const trees=[...w.cells.values()].flatMap(c=>playTrees(w,c))
  const park=site('osm/w1351252064')
  const inside=trees.filter(([x,z])=>inArea(x,z,{type:'pitch',p:park.p}))
  assert.ok(inside.length>=2)
  assert.equal(new Set(trees.map(([x,z])=>x+','+z)).size,trees.length)
  for(const [x,z] of trees){
    const c=w.near(x,z)
    assert.ok(!w.wall(x,z,3)&&!w.wet(x,z))
    assert.ok(c.edges.every(e=>distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+1.5))
    for(const plot of c.covers)for(const p of plot.play??[]){
      assert.ok(Math.hypot(p.x-x,p.z-z)>Math.hypot(p.length,p.width)/2+4)
    }
  }
})

test('the wooded Trehubenka court keeps trunks clear of play equipment and circulation',async()=>{
  const {trehubenkaCourtCanopy}=await import('../src/playTrees.ts')
  const {onPaving,pavement}=await import('../src/pavement.ts')
  const {nearStem}=await import('../src/stemClearance.ts')
  const court=site('osm/n1253682191')
  const trees=[...w.cells.values()].flatMap(c=>trehubenkaCourtCanopy(c))
  assert.equal(trees.length,3)
  assert.ok(court.estimated)
  for(const [x,z,h,diameter] of trees){
    const p:[number,number]=[x,z]
    const cell=w.near(x,z)
    const {walks,margins}=pavement(w,cell)
    assert.ok(h>=9&&diameter>=8)
    assert.ok(!w.wall(x,z,Math.max(2.5,h*.22))&&!w.wet(x,z))
    assert.ok(!inArea(x,z,{type:'playground',p:court.p}))
    assert.ok(!onPaving(walks,x,z)&&!onPaving(margins,x,z))
    assert.ok(!nearStem(w,x,z,6))
    assert.ok(cell.edges.every(e=>distance(p,nearest(x,z,e.a,e.b))>e.r.w/2+1.5))
    assert.ok(court.play!.every(e=>Math.hypot(e.x-x,e.z-z)>Math.hypot(e.length,e.width)/2+3))
  }
})

test('recalled play areas keep adjacent drives clear and add a solid rail beside the courtyard',()=>{
  assert.deepEqual(site('krut/3-swings').play?.map(p=>p.kind),['swing','slide','sandpit','roundabout','ladder'])
  const clearing=site('labour/clearing')
  assert.deepEqual(clearing.play?.map(p=>p.kind),['swing','slide','sandpit','bench','bench'])
  const [swing,slide,sand,seat]=clearing.play!
  // In the 1:52 view the front A-frame is nearer than the slide,
  // while the sandpit rim remains visible beyond the separate bench.
  assert.ok(swing.x<slide.x&&Math.cos(slide.angle)<-.8)
  assert.ok(swing.z>slide.z&&swing.length<3&&swing.angle>0)
  assert.ok(slide.z-sand.z>3&&slide.x-swing.x>3)
  assert.ok(Math.sin(seat.angle)>.94&&seat.z-sand.z>2)
  assert.ok(swing.x-swing.length/2>clearing.p[0][0])
  for(const [x,z] of [...tunnelTrees,...tunnelShrubs]){
    assert.ok(!w.wall(x,z,.45)&&!w.wet(x,z),String([x,z]))
    for(const e of w.near(x,z).edges)assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+.45)
    for(const p of clearing.play!)assert.ok(Math.hypot(x-p.x,z-p.z)>Math.hypot(p.length,p.width)/2+.45)
  }
  assert.ok(sand.z<slide.z&&seat.x>sand.x&&seat.z>sand.z)
  assert.deepEqual(clearing.play!.map(p=>p.ref),['red-frame','green-hood','striped-rim','loop-seat','loop-seat'])
  const other=clearing.play![4]
  assert.ok(other.x<sand.x-2&&other.z<slide.z&&Math.sin(other.angle)<-.94)
  assert.ok(clearing.p.every(([x,z])=>x>525&&x<550&&z>458&&z<470))
  assert.deepEqual(site('labour/rocket').play?.map(p=>p.kind),['rocket','slide'])
  const fence=w.city.details!.find(d=>d.id==='krut/173-wall')!
  assert.ok(w.wall(34.4,-363.7,.15))
  for(const r of [fence,site('krut/3-swings'),site('labour/clearing'),site('labour/rocket')]){
    assert.ok(r.estimated)
    for(const p of r.p)for(const e of w.near(...p).edges)
      assert.ok(distance(p,nearest(...p,e.a,e.b))>e.r.w/2+.35,r.id+' near '+e.r.id)
  }
})

test('the red climbing panel shares the pale north pad with workout frames and leaves the Il-18 approach open',()=>{
  const park=site('labour/klitschko')
  assert.ok(park.estimated)
  assert.deepEqual(park.play?.map(p=>p.kind),['monkey','ladder','horizontal'])
  for(const p of park.play!){
    assert.ok(inArea(p.x,p.z,{type:'playground',p:park.p}))
    assert.ok(w.wall(p.x,p.z,.25))
  }
  for(const p of park.p){
    assert.ok(w.city.areas.some(a=>a.type==='pitch'&&inArea(551,562,a)&&inArea(...p,a)))
    for(const e of w.near(...p).edges)
      assert.ok(distance(p,nearest(...p,e.a,e.b))>e.r.w/2+.5,'path '+e.r.id)
  }
  for(const [x,z] of [[470,793],[466.5,792],[473.6,792.2],[470,797]])assert.ok(!w.wall(x,z,.32))
  assert.ok(!w.wall(549,551,.25))
  assert.ok(w.wall(551,564,.25))
  assert.ok(!w.wall(551,570.75,.32))
})

test('back row bearings match the 301 degree street panorama and stay clear of trunks',()=>{
  const frame=site('labour/north-swings').play![0]
  assert.equal(frame.ref,'red-frame')
  const {pyramid,climber,shortTunnel}=playSites
  const row=[pyramid,climber,shortTunnel,[frame.x,frame.z]]
  for(const [i,[x,z]] of row.entries()){
    const heading=360+Math.atan2(x-602.4392,494.30628-z)*180/Math.PI
    assert.ok(Math.abs(heading-[301,304,305,311.6][i])<1.6,String(heading))
    for(const [a,b] of tunnelTrees)assert.ok(Math.hypot(a-x,b-z)>[1.5,1.4,1.8,2][i])
  }
  assert.ok(shortTunnel[1]<climber[1])
})
