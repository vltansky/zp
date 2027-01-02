import assert from 'node:assert/strict'
import {test} from 'node:test'
import {buildingStyle} from '../src/buildingStyle.ts'
import {isDrive} from '../src/geography.ts'
import {inside} from '../src/planar.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {schools} from '../src/schoolSites.ts'
import {importSource} from './mount.mjs'
import {surveyWorld} from './surveyWorld.ts'
import {targets} from './shopTargets.mjs'

const {world}=surveyWorld
const building=(id:number)=>world.city.buildings.find(b=>b.id===id)!

test('Kosmichna stays open past 98, the merge and the shopping centre',()=>{
  for(const id of [163063849,163063850,163063853,516078575,30909483,839905243,1115165787]){
    const road=world.city.roads.find(r=>r.id===id)!
    const drive=id!==1115165787
    assert.equal(isDrive(road),drive)
    for(const [i,[x,z]] of road.p.slice(1).entries()){
      const [u,v]=road.p[i],n=Math.ceil(Math.hypot(x-u,z-v)/2)
      for(let j=0;j<=n;j++)assert.ok(!world.wall(u+(x-u)*j/n,v+(z-v)*j/n,drive?.95:.38),[id,i,j].join())
    }
  }
  for(const id of [195056869,300505633])assert.equal(world.city.areas.filter(a=>a.id===-id&&a.use==='forecourt').length,1)
  assert.equal(schools.get(195056875),80)
  assert.equal(schools.get(195056876),7)
  assert.equal(buildingStyle(building(195056699)).levels,14)
})

test('119 faces the southwest apron at every LOD, with no shop lettering or ground obstruction',async()=>{
  const shop=targets.find(t=>t.node===5549746193)
  assert.equal(shop?.id,300505633)
  assert.equal(shop?.surveyed,true)
  const {probe}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {clockwise} from './src/storefronts.ts'
    export function probe(building,lod,top){
      const b=batches(),ring=clockwise(building.p)
      const ok=buildingHooks.get(building.id).facade({b,building,ring,bottom:-1,top,y:0,lod,elevation:()=>0})
      const xyz=b.plain.positions
      return {ok,xyz,sign:b.sign.positions.length,n:xyz.length,peak:Math.max(...xyz.filter((_,i)=>i%3===1))}
    }`)
  const mall=building(300505633),s=buildingStyle(mall),top=s.levels*s.rise+.66
  const count=[]
  for(const lod of [0,1,2]){
    const m=probe(mall,lod,top)
    assert.ok(m.ok&&m.peak>top+.95)
    assert.equal(m.sign,0)
    count.push(m.n)
    for(const id of [195056869,195056695,195056699,195056858,195056859,195056866,195056867,195056868,195056870,195056698]){
      const r=probe(building(id),lod,40)
      assert.ok(!r.ok&&r.peak>40,String(id))
      if(id===195056869||id===195056695){
        const [,a,b]=building(id).p,dx=a[0]-b[0],dz=a[1]-b[1]
        const depths:number[]=[]
        for(let i=0;i<r.xyz.length;i+=3)if(r.xyz[i+1]>40){
          depths.push(((r.xyz[i+2]-b[1])*dx-(r.xyz[i]-b[0])*dz)/Math.hypot(dx,dz))
        }
        assert.ok(Math.max(...depths)<.4&&Math.min(...depths)<-14,`roof above ${id}, not the street`)
      }
    }
  }
  assert.ok(count[0]>count[1]&&count[1]>count[2])
  const [[x,z],...rest]=mall.p,[u,v]=rest.at(-1)!,w=Math.hypot(u-x,v-z)
  for(let d=1;d<19;d+=.5){
    const t=.45-6/w
    assert.ok(!world.wall(x+(u-x)*t-(v-z)*d/w,z+(v-z)*t+(u-x)*d/w,.4))
  }
})

test('Kosmichna 98 booth leaves the walk open and the pharmacy steps meet the street',()=>{
  const [,a,b]=building(195056869).p,dx=a[0]-b[0],dz=a[1]-b[1],w=Math.hypot(dx,dz)
  const point=(u:number,d:number):[number,number]=>[b[0]+(dx*u-dz*d)/w,b[1]+(dz*u+dx*d)/w]
  assert.ok(world.wall(...point(23.2,10),.35))
  for(let u=1;u<48;u+=.2)assert.ok(!world.wall(...point(u,4),.35))
  for(const u of [5.47,16.08])for(let d=.55;d<4;d+=.15)assert.ok(!world.wall(...point(u,d),.35))
  const rise=world.ground(...point(16.08,.55))-world.ground(...point(16.08,2.7))
  assert.ok(rise>.55&&rise<.7)
})

test('former cinema and school 80 keep their stepped roofs, street faces and pedestrian routes',async()=>{
  const {draw}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {clockwise} from './src/storefronts.ts'
    import {cap} from './src/roofline.ts'
    import {doorways} from './src/doorways.ts'
    export function draw(building,lod,top){
      const b=batches(),ring=clockwise(building.p),doors=[]
      doorways.set(b,doors)
      const ok=buildingHooks.get(building.id).shell({b,building,ring,bottom:-1,top,y:0,lod,cap,elevation:()=>0})
      const xyz=b.plain.positions
      return {ok,n:xyz.length,sign:b.sign.positions.length,doors,
        peak:Math.max(...xyz.filter((_,i)=>i%3===1)),finite:xyz.every(Number.isFinite)}
    }`)
  for(const id of [309261931,195056875]){
    const block=building(id),s=buildingStyle(block),top=s.levels*s.rise+.66
    const views=[0,1,2].map(lod=>draw(block,lod,top))
    assert.ok(views[0].n>views[2].n)
    for(const v of views){
      assert.ok(v.ok&&v.finite)
      assert.ok(v.peak>top+1,id+' '+v.peak)
      assert.equal(v.peak,views[0].peak)
      if(id===309261931)assert.equal(v.doors.length,0)
      else{
        const [x,z]=world.doors.get(block)![0].p
        assert.equal(v.doors.length,1)
        const d=v.doors[0]
        assert.ok(Math.hypot(x-d.x,z-d.z)<.21)
        assert.ok(d.nx<0&&d.nz<0)
      }
    }
  }
})

test('Kosmichna 96 has one shop door and the ten brick towers keep their ground floors',async()=>{
  const {render}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {doorways} from './src/doorways.ts'
    export function render(building,lod){
      const b=batches(),h=buildingHooks.get(building.id),doors=[]
      doorways.set(b,doors)
      const ok=h.facade({b,building,bottom:-1,top:building.levels===14?43.36:12.66,y:0,lod,tint:0xdad5c7,elevation:()=>0})
      const xyz=b.plain.positions
      return {ok,n:xyz.length,doors,sign:b.sign.positions.length,stacks:building.p.flatMap((_,i)=>h.upperBay?.(i,0)?[i]:[]),
        low:Math.min(...xyz.filter((_,i)=>i%3===1))}
    }`)
  const supermarket=building(195056680)
  const near=render(supermarket,0)
  assert.equal(near.doors.length,1)
  const [d]=near.doors
  assert.ok(d.nx>0&&d.nz<0&&d.name==='АТБ')
  for(let s=.5;s<=5;s+=.25)assert.ok(!world.wall(d.x+s*d.nx,d.z+s*d.nz,.4))
  assert.ok(near.sign>0&&render(supermarket,2).sign===0)
  const edges=new Map([[102808891,[0,9,11,13]],[200241834,[8,16,19]],
    [200241861,[2,12,14,16]],[195056812,[2,15,17,19]]])
  for(const id of [195056856,195056853,195056748,195056705,195056692,195056808,195056812,102808891,200241834,200241861]){
    const b=building(id),views=[0,1,2].map(lod=>render(b,lod))
    assert.equal(b.levels,14)
    assert.equal(buildingStyle(b).block,'brick')
    if(edges.has(id))for(const view of views)assert.deepEqual(view.stacks,edges.get(id),String(id))
    assert.ok(views.every(v=>v.stacks.length>0&&v.low>2.9&&!v.ok&&v.sign===0),String(id))
    assert.ok(views[0].n>views[1].n&&views[1].n>views[2].n)
  }
  for(const id of [309261931,195056875,195056876,195056680])
    assert.equal(world.city.areas.filter(a=>a.id===-id&&a.use==='forecourt').length,1)
})

test('Kosmos roof rows retain their counts, side and clearance across LODs',async()=>{
  const {draw}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    export function draw(building,lod,top){
      const b=batches()
      const replaced=buildingHooks.get(building.id).facade({building,b,top,lod})
      return {replaced,xyz:b.plain.positions}
    }`)
  const rows:[number,...[number,number][]][]=[
    [47895647,[3,4]],[47895648,[3,4]],[47895653,[3,5]],[47895654,[3,4]],
    [109442849,[1,4]],[109442854,[1,4]],[109442856,[1,4]],[109442862,[1,4]],
    [109442874,[1,4]],[118442056,[2,3]],
    [118441767,[1,3]],[118441768,[1,3]],[118441769,[1,3]],[118705986,[1,2]],
    [195056719,[1,4]],[195056737,[3,2]],[195056767,[2,3]],[195056781,[2,2]],
    [195056848,[2,3]],[195056862,[2,5]],
    [109442848,[1,4]],[109442877,[1,4]],[118441771,[2,3]],
    [118441775,[2,3]],[118442057,[0,2]],[118710347,[3,4]],
    [118710351,[1,6]],[118710354,[6,1],[4,2]],[118710356,[1,2]],
    [184470571,[0,1],[2,1]],[184470573,[0,1],[2,1],[4,1]],[195056746,[4,1],[3,4]],
    [195056749,[0,1],[2,1]],[195056764,[1,4]],[195056772,[0,1],[2,1]],
    [195056791,[0,1],[2,1]],[195056793,[0,1],[2,1]],[195056825,[1,2],[3,4]],
    [195056920,[3,4],[0,1]],[300550670,[3,1],[5,1]],
  ]
  for(const [id,...segments] of rows){
    const block=building(id),roof=roofTop(world,block),p=block.p
    assert.equal(roofDeck(block,roof),undefined,String(id))
    const centres=segments.flatMap(([edge,count])=>{
      const [x,z]=p[edge],[u,v]=p[(edge+1)%p.length],dx=u-x,dz=v-z,len=Math.hypot(dx,dz)
      for(let t=.35;t<.65;t+=.02)
        assert.ok(!world.wall(x+t*dx+dz*2/len,z+t*dz-dx*2/len,.35),String(id))
      return Array.from({length:count},(_,j)=>{
        const t=(j+.5)/count
        return [x+t*dx-dz*3.4/len,z+t*dz+dx*3.4/len]
      })
    })
    for(const lod of [0,1,2]){
      const {replaced,xyz}=draw(block,lod,roof.eaves)
      assert.equal(replaced,false)
      const corners=centres.map(()=>new Set<string>())
      for(let i=0;i<xyz.length;i+=3){
        const X=xyz[i],Y=xyz[i+1],Z=xyz[i+2]
        assert.ok(inside(X,Z,p)&&Y>=roof.eaves-.06&&Y<=roof.top,String(id))
        const j=centres.findIndex(([x,z])=>Math.hypot(X-x,Z-z)<3.7)
        assert.ok(j>=0,String(id))
        if(Y>roof.eaves+(lod<2?2:1.8))corners[j].add(X+','+Z)
      }
      for(const c of corners)assert.equal(c.size,4,String(id))
    }
  }
})
