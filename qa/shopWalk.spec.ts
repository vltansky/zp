import assert from 'node:assert/strict'
import test from 'node:test'
import {seatBlocks} from '../src/benchPlan.ts'
import {entranceSeats} from '../src/entranceSeats.ts'
import {World,distance,nearest} from '../src/geography.ts'
import {shopDoor,shopfronts,walls} from '../src/storefronts.ts'
import {shopPaving,shopPlots,onShopPlot} from '../src/shopPaving.ts'
import type {Building,City,Point} from '../src/types.ts'
import {packedWorld} from './packedWorld.ts'

test('measured shop doors use the signed distance from the centre, including zero',()=>{
  for(const doorOffset of [-3,0,2.5]){
    const source={type:'shop',p:[0,0] as Point,fascia:{width:9,tone:0,doorOffset}}
    assert.equal(shopDoor({center:15,width:9,name:'',source}),15+doorOffset)
  }
})

const w=packedWorld.world
function atDoor(node:number){
  for(const b of w.city.buildings){
    const fronts=shopfronts.get(b)
    if(!fronts)continue
    for(const {a,end,length} of walls(b))for(const s of fronts.get(a)??[]){
      if(!('node' in s.source)||s.source.node!==node)continue
      const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length,dx=shopDoor(s)
      return (t:number):Point=>[a[0]+u*dx-v*t,a[1]+v*dx+u*t]
    }
  }
  throw new Error('Missing shop '+node)
}

function includes(b:Building,[x,z]:Point){
  return shopPaving(w,b).some(p=>{
    const u=Math.cos(p.angle),v=Math.sin(p.angle)
    const t=u*(x-p.x)+v*(z-p.z)-p.start,d=u*(z-p.z)-v*(x-p.x)
    return t>=0&&t<=p.width&&d>=0&&d<=p.depth
  })
}

test('link shop steps on Central Boulevard to the approach beyond the isolated apron',()=>{
  for(const [id,node,span] of [[115330952,8374415744,17.6],[115330952,10814755580,12],[117092414,6635909072,8.9]]){
    const b=w.city.buildings.find(b=>b.id===id)!,point=atDoor(node)
    for(let d=1;d<span;d+=.18)assert.ok(includes(b,point(d)),node+' break at '+d)
  }
})


test('photographed shops at Sobornyi 149 and 151 keep independent approaches',()=>{
  for(const [id,minimum] of [[60908477,5],[60908481,2]]){
    const b=w.city.buildings.find(b=>b.id===id)!
    const links=shopPaving(w,b).flatMap(p=>p.link?[p.link]:[])
    const surveyed=links.filter(l=>l.source>=2**48)
    assert.ok(surveyed.length>=minimum,String(id))
    assert.equal(new Set(surveyed.map(l=>l.source)).size,surveyed.length)
  }
})

test('each projected link is owned by all intersecting pages, including diagonal seams',()=>{
  const owners=new Set<number>()
  let seams=0
  for(const b of w.city.buildings){
    for(const p of shopPaving(w,b)){
      if(!p.link)continue
      const {from,to,source}=p.link
      assert.ok(!owners.has(source))
      owners.add(source)
      if(w.near(...from)!==w.near(...to))seams++
      const span=distance(from,to),n=Math.ceil(span/.26)
      // Bay rows of the Sobornyi rule (negative sources) cross lawns up to 36 m.
      assert.ok(span<=(source<0?36.37:16.87))
      for(let i=0;i<=n;i++){
        const x=from[0]+(to[0]-from[0])*i/n,z=from[1]+(to[1]-from[1])*i/n
        const c=w.near(x,z)
        assert.ok(shopPlots(w,c).includes(p),String(source))
        assert.ok(onShopPlot(shopPlots(w,c),x,z))
        assert.ok(!w.wall(x,z,.32)&&!w.wet(x,z))
      }
    }
  }
  assert.ok(owners.size>300&&seams>20)
})

test('follow a side approach across the tile boundary, never cross an intervening wall',()=>{
  function scene(blocked:boolean){
    const b:Building={id:123,type:'apartments',p:[[110,131],[110,139],[132,139],[132,131]]}
    const city:City={
      buildings:[b],roads:[{id:987,type:'footway',p:[[125,121],[134,121]],w:2}],
      terrain:{x:0,z:0,nx:3,nz:3,step:128,h:Array(9).fill(43)},
      places:[],areas:[],items:[{type:'shop',p:[120,131],node:481,name:'Shelf'}],bounds:[0,0,256,256]
    }
    if(blocked)city.buildings.push({id:126,p:[[107,123],[107,125],[137,125],[137,123]],type:'garage'})
    const world=new World(city)
    return shopPaving(world,world.city.buildings[0]).find(p=>p.link)?.link
  }
  const open=scene(false)
  assert.ok(open&&open.to[0]-open.from[0]>3)
  assert.equal(scene(true),undefined)
})

test('shop paths clear the full length of entrance benches without losing either blocked link',()=>{
  const expected=new Set([-8166146760,-11803591508])
  const blocked=new Set<number>()
  for(const b of w.city.buildings)for(const {link} of shopPaving(w,b)){
    if(!link)continue
    const {from,to,source}=link
    expected.delete(source)
    // Test the rendered three-seat footprint, including seats owned by a neighbouring page.
    const cells=new Set([w.near(...from),w.near(...to)])
    for(const x of [Math.min(from[0],to[0])-2,Math.max(from[0],to[0])+2])
      for(const z of [Math.min(from[1],to[1])-2,Math.max(from[1],to[1])+2])cells.add(w.near(x,z))
    for(const c of cells)for(const seat of entranceSeats(w,c)){
      for(const [x,z,r] of seatBlocks(seat.p,seat.angle,1.5)){
        if(distance([x,z],nearest(x,z,from,to))<r+.53)blocked.add(source)
      }
    }
  }
  assert.deepEqual(blocked,new Set())
  assert.deepEqual(expected,new Set())
})
