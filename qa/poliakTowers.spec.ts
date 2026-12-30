import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {Building,City,Point} from '../src/types.ts'
import {World} from '../src/geography.ts'
import {shopfronts,shopDoor,walls} from '../src/storefronts.ts'
import {Player} from '../src/motion.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {avenueTower} from '../src/aprilPlan.ts'
import {surveyWorld} from './surveyWorld.ts'
import {importSource} from './mount.mjs'

// The street numbers belong to wings, whereas the detached northern tower
// has no address. Search the raw extract before World resolves its outlines.
const city:City=surveyWorld.city
const candidates=city.buildings.filter(b=>/^(171|173|214)([- ]?[aAАа])?$/.test(String(b.number))||
  (b.levels??0)>=7&&b.p.some(([x,z])=>Math.hypot(x-153,z+407)<79))
const members=candidates.filter(b=>b.p.some(([x,z])=>Math.hypot(x-153,z+407)<125))
const world=surveyWorld.world
const ensemble=members.map(b=>world.city.buildings.find(w=>w.id===b.id)!)
const height=(x:number,z:number)=>world.height(x,z)
const {buildBuildings,railing}=await importSource("export {buildBuildings} from './src/buildings.ts'; export {railing} from './src/poliakStone.ts'")

test('middle-distance rails retain both ends and total picket coverage',()=>{
  for(const span of [1.8,2.1,2.75,3.4]){
    const profile=(lod:number)=>{
      const posts:{x:number;width:number}[]=[]
      railing({
        panel(x:number,_y:number,width:number,height:number){
          if(height===1)posts.push({x,width})
        },
        poly(){}
      },span/2,0,span,0,1,lod)
      assert.equal(posts[0].x,0)
      assert.equal(posts.at(-1)!.x,span)
      return {count:posts.length,coverage:posts.reduce((sum,p)=>sum+p.width,0)}
    }
    const fine=profile(0),middle=profile(1)
    assert.ok(middle.count<fine.count)
    assert.ok(Math.abs(middle.coverage-fine.coverage)<1e-8)
  }
})

test('the avenue pair includes the unnumbered tower and a bay of 171, excluding same-number buildings elsewhere',()=>{
  assert.deepEqual(candidates.filter(b=>!members.includes(b)).map(b=>b.id).sort(),
    [52500963,52500969,60905949,60905958,92417269,163420712,300747994,387426964,964783674,1057316242,1323197985,1331760801,1388873510].sort())
  assert.deepEqual(ensemble.map(b=>b.id).sort(),[87150230,91461846,92417267,312042971].sort())
  assert.deepEqual(city.buildings.filter(avenueTower).map(b=>b.id).sort(),[92417267,312042971].sort())
  for(const b of ensemble){
    const [x,z]=avenueTower(b)?.center??b.p[0]
    assert.ok(world.wall(x,z,.21),String(b.id))
  }
})

function geometry(b:Building,lod:number){
  const g=buildBuildings([b],height,lod,world.doors)
  const vertices=new Map<string,Float32Array[]>()
  g.traverse((m:{isMesh:boolean;geometry:{attributes:{position:{array:Float32Array}}};material:{name:string}})=>{
    if(!m.isMesh)return
    const key=m.material.name,p=m.geometry.attributes.position.array
    if(!vertices.has(key))vertices.set(key,[])
    vertices.get(key)!.push(p)
    assert.ok(p.every(Number.isFinite))
  })
  return (key:string,[x,z]:Point,[a,c]:Point,y:number)=>{
    const length=Math.hypot(a-x,c-z),u=(a-x)/length,v=(c-z)/length
    const result:number[][]=[]
    for(const p of vertices.get(key)??[])for(let i=0;i<p.length;i+=3){
      result.push([(p[i]-x)*u+(p[i+2]-z)*v,p[i+1]-y,(p[i+2]-z)*u-(p[i]-x)*v])
    }
    return result
  }
}

for(const building of ensemble)for(const lod of [0,1,2]){
  const t=avenueTower(building)
  if(t)test('tower '+t.number+' keeps the spire, recessed lantern glazing and gallery clearance at LOD '+lod,()=>{
    const mesh=geometry(building,lod),y=height(...t.center),[a,b]=t.foot
    const plain=mesh('plain',b,a,y),glass=mesh('glass',b,a,y)
    const south=t.number==='171А'
    assert.ok(plain.some(([,h])=>h>46&&h<48),'finial')
    // The fixed 2012 camera fits both tips. The cornices were 10–15
    // pixels too high, almost the height of one of the top windows.
    const rim=plain.filter(([,h,d])=>h>26&&h<29&&Math.abs(d-.64)<.003)
    assert.ok(rim.some(([,h])=>Math.abs(h-(south?27.63:28.11))<.23),'roof line below the lantern')
    assert.ok(glass.filter(([,h])=>h>31&&h<36.8).length>=32,'eight lantern windows')
    const windows=glass.filter(([x,h,d])=>h>1&&h<18.95&&x>0&&x<16&&d>.045&&d<1.4)
    assert.ok(windows.length>28)
    assert.ok(windows.every(([x])=>south?x<14.57:x>5.79),'no openings inside the connector')
    const balcony=glass.filter(([,h,d])=>h>11&&h<14.6&&d>.85&&d<1.3)
    assert.equal(balcony.length>0,south,'only the southern front has the enclosed fourth-floor balcony')
    assert.equal(glass.filter(([,h,d])=>h>25&&h<28.5&&d>.85&&d<1.3).length,0,'open top balcony')
  })
  else test('wing '+building.number+' wraps the corner balcony beyond both walls at LOD '+lod,()=>{
    const mesh=geometry(building,lod),p=building.p,north=building.number==='214'
    const y=p.reduce((sum,q)=>sum+height(...q),0)/p.length
    const [a,b,c]=north?[p[1],p[0],p[5]]:[p[2],p[1],p[0]]
    const left=mesh('glass',a,b,y),right=mesh('glass',b,c,y)
    const corner=left.filter(([,h,d],i)=>h>11.3&&h<15.2&&d>.18&&right[i][2]>.18)
    assert.ok(corner.length>=4,'glazing on the diagonal')
    const roof=mesh('plain',b,c,y)
    assert.ok(roof.some(([x,h,d])=>Math.abs(x)<2&&h>20.7&&d>-.3),'corner crest')
    if(north){
      // Bay numbering runs from the shared corner out, so columns on the
      // shorter wall must bisect each glazed pair even on that reversed axis.
      const w=Math.hypot(a[0]-b[0],a[1]-b[1]),wall=mesh('plain',a,b,y)
      for(const i of [4,9]){
        const x=w*(1-i/13)
        assert.ok(wall.some(([u,h,d])=>Math.abs(u-x)<.47&&h>10.7&&h<13.8&&Math.abs(d-(lod===2?.552:.744))<.006),
          'the return has a column centred on the two loggias, joint '+i)
      }
    }
    if(!north){
      const axis:Point=[b[0]-.968,b[1]+.25]
      const stone=mesh('plain',b,axis,y+19.36)
      const sign=mesh('sign',b,axis,y+19.36)
      // From below the inscription sits on the same base as the volutes.
      // A short floating face leaves a visible strip of sky under the year.
      for(const s of [-1,1])assert.ok(stone.some(([x,h,d],i)=>s*x>1.19&&s*x<1.83&&d>.7&&h<.25&&
        stone.slice(i-i%4,i-i%4+4).some(([,top])=>top>.56)), 'closed base of the 1951 crest')
      if(lod<2)assert.ok(sign.filter(([x,h,d])=>Math.abs(x)<.75&&h>.15&&h<1&&d>.86).length>=16)
    }
  })
}

test('the two mapped shops on 214 face the square once and both can be approached outside the gallery',()=>{
  const player=new Player(world)
  player.obstacle=buildLandmarkObstacles(world.city)
  const wing=ensemble.find(b=>b.id===87150230)!
  const {a,end,length}=walls(wing).find(w=>w.a===wing.p[0])!
  const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
  const fronts=shopfronts.get(wing)!
  const expected=world.city.items.filter(i=>i.type==='shop'&&[1072820579,4320217706].includes(i.node!))
  assert.equal(expected.length,2)
  for(const source of expected){
    const chosen=[...fronts.values()].flat().filter(s=>s.source===source)
    assert.equal(chosen.length,1)
    const shop=chosen[0]
    assert.ok(fronts.get(a)?.includes(shop),source.name)
    const door=shopDoor(shop)
    assert.ok(source.node===1072820579?door>length-23&&door<length-11:door<5)
    for(let d=.53;d<2.95;d+=.09){
      assert.ok(player.free(a[0]+u*door-v*d,a[1]+v*door+u*d,false),source.name+' '+d)
    }
    assert.ok(world.wall(a[0]+u*door,a[1]+v*door,.16))
  }
})

test('the 2015 shop beneath 171А has a left entrance, followed by two raised displays',()=>{
  const tower=ensemble.find(b=>b.id===92417267)!,t=avenueTower(tower)!,[end,a]=t.foot
  const w=Math.hypot(a[0]-end[0],a[1]-end[1]),u=(end[0]-a[0])/w,v=(end[1]-a[1])/w
  const player=new Player(world)
  player.obstacle=buildLandmarkObstacles(world.city)
  const local=(x:number,d:number):Point=>[a[0]+x*u-d*v,a[1]+x*v+d*u]
  for(const lod of [0,1,2]){
    const glass=geometry(tower,lod)('glass',a,end,0)
    for(const [i,x] of [4.6,8.4,12].entries()){
      const bottom=Math.min(...glass.filter(([p,,d])=>Math.abs(x-p)<1.67&&d>.1&&d<.17).map(([,h])=>h))
      const gap=bottom-height(...local(x,0))
      assert.ok(i?gap>.32&&gap<.85:gap>-.02&&gap<.13,'opening '+i+' sill '+gap)
    }
  }
  for(let d=.53;d<=3;d+=.09)assert.ok(player.free(...local(4.6,d),false))
})

test('the two shop doors beyond the 173 arch have separate approaches and raised thresholds',()=>{
  const wing=ensemble.find(b=>b.id===91461846)!,[,,a]=wing.p,end=wing.p[1]
  const w=Math.hypot(a[0]-end[0],a[1]-end[1]),u=(end[0]-a[0])/w,v=(end[1]-a[1])/w
  const player=new Player(world)
  player.obstacle=buildLandmarkObstacles(world.city)
  const point=(x:number,d:number):Point=>[a[0]+x*u-d*v,a[1]+x*v+d*u]
  for(const lod of [0,1,2]){
    const mesh=geometry(wing,lod)
    for(const x of [1.5,3.5].map(i=>i*w/24)){
      const panes=mesh('glass',a,end,height(...point(x,0))).filter(([u,h,d])=>Math.abs(u-x)<1.221&&d>.101&&d<.207&&h<.47)
      assert.ok(panes.length>=2,'glazed door at '+x)
      for(let d=.53;d<=3;d+=.09)assert.ok(player.free(...point(x,d),false))
    }
  }
})

test('both square wings retain apartment interiors and separate non-room glass',()=>{
  for(const b of ensemble.filter(b=>!avenueTower(b)))for(const lod of [0,1,2]){
    const g=buildBuildings([b],height,lod,world.doors)
    let rooms=0,other=0
    g.traverse((m:{geometry?:{attributes:{aperture?:{array:Uint8Array}}}})=>{
      const data=m.geometry?.attributes.aperture?.array
      if(!data)return
      for(let i=0;i<data.length;i+=12){
        if(data[i]>1&&data[i+1]>0)rooms++
        else other++
      }
    })
    assert.ok(lod===2?rooms===0:rooms>12,b.id+' lod '+lod+' rooms '+rooms)
    assert.ok(other>0)
  }
})

test('Sobornyi 173 and 212 retain paired balcony side panes matching their front at every LOD',()=>{
  // Isolate the buildings here. The browser survey checks entire streamed pages,
  // where another building could compensate for a missing pair.
  for(const [id,dark,lit] of [[91461846,44,4],[680080215,40,16]])for(const lod of [0,1,2]){
    const b=world.city.buildings.find(b=>b.id===id)!
    const group=buildBuildings([b],height,lod,world.doors)
    const counts=new Map<number,number>()
    group.traverse((mesh:import('three').Mesh)=>{
      const {aperture:a,uv}=mesh.geometry?.attributes??{}
      if(!a)return
      const cell=(i:number)=>Math.floor(uv.getX(i)*4)+4*(3-Math.floor(uv.getY(i)*4))
      for(let i=0;i<a.count;i+=4){
        // The hand-built front is a sash. Generic returns with a coded
        // span belong to the apartment survey on the same building.
        if(i<4||a.getY(i-4)||a.getX(i)||a.getY(i)!==1||a.getZ(i)!==1)continue
        assert.ok(i+4<a.count)
        const front=cell(i-4)
        for(const j of [i,i+4]){
          assert.deepEqual([a.getX(j),a.getY(j),a.getZ(j)],[0,1,1])
          assert.equal(cell(j),front)
        }
        counts.set(front,(counts.get(front)??0)+2)
        i+=4
      }
    })
    assert.deepEqual(counts,new Map([[7,dark],[2,lit]]),id+' lod '+lod)
  }
})
