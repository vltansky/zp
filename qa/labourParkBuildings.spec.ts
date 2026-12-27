import {club} from '../src/rossiyaPlan.ts'
import {Player} from '../src/motion.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import type {Building,City,Point} from '../src/types.ts'
// @ts-expect-error untyped QA helper
import {importSource} from './mount.mjs'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const {places,batches,cap,drawRossiya,rossiyaId,drawOlgaChapel,olgaChapelId}=await importSource(`
  export * as places from './src/places/index.ts'
  export {batches} from './src/masonry.ts'
  export {cap} from './src/roofline.ts'
  export {drawRossiya,rossiyaId} from './src/rossiya.ts'
  export {drawOlgaChapel,olgaChapelId} from './src/olgaChapel.ts'`)
const find=(id:number)=>world.city.buildings.find(b=>b.id===id)!
const centre=(p:Point[]):Point=>[p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length]
const hooked=new Set((Object.values(places) as any[]).flatMap(p=>[...(p.buildings??[])].filter(([,h])=>h.replace).map(([id])=>id)))

test('the restored restaurant shell and the chapel have their own renderers',()=>{
  // src/labourParkMemory.ts restores the shell the import drops. Without the
  // hook it would fall back to a generic hall.
  assert.ok(hooked.has(rossiyaId)&&hooked.has(olgaChapelId))
  assert.equal(find(rossiyaId).name,undefined)
  assert.equal(find(olgaChapelId).type,'church')
})

test('the restaurant tiers sit inside the outline whatever vertex it starts from',()=>{
  const shell=find(rossiyaId) as Building
  const tops=(p:Point[])=>{
    const b=batches()
    assert.equal(drawRossiya({...shell,p},b,()=>0,2,cap),true)
    return Object.values(b).reduce((n:number,x:any)=>n+(x?.positions?.length??0),0)
  }
  const base=tops(shell.p)
  for(const p of [shell.p.slice().reverse(),[...shell.p.slice(3),...shell.p.slice(0,3)]])assert.equal(tops(p),base)
  const xs=shell.p.map(q=>q[0]),zs=shell.p.map(q=>q[1])
  const b=batches()
  drawRossiya(shell,b,()=>0,2,cap)
  const pos=(Object.values(b) as any[]).flatMap(x=>x?.positions?[...x.positions]:[])
  for(let i=0;i<pos.length;i+=3){
    assert.ok(pos[i]>Math.min(...xs)-2&&pos[i]<Math.max(...xs)+2,`x ${pos[i]}`)
    // Only the low basin and stair extend beyond the north wall.
    const [x,y,z]=pos.slice(i,i+3)
    const apron=x>437&&x<457&&y<1
    const stairs=x>461&&x<481&&y<5.6
    const margin=apron?16:stairs?4:2
    assert.ok(z>Math.min(...zs)-margin&&z<Math.max(...zs)+2,`z ${z}`)
  }
})

test('the restaurant and the chapel block the player and leave the park walks open',()=>{
  for(const id of [rossiyaId,olgaChapelId])assert.ok(world.wall(...centre(find(id).p),.3),String(id))
  // East lawn and the path north of the chapel.
  assert.ok(!world.wall(487,268,.3))
  assert.ok(!world.wall(627,80,.3))
})

test('both renderers draw at every level of detail and shed detail with distance',()=>{
  const grade=()=>0
  for(const id of [rossiyaId,olgaChapelId]){
    const draw=id===rossiyaId?drawRossiya:drawOlgaChapel
    const counts=([0,1,2] as const).map(lod=>{
      const b=batches()
      assert.equal(draw(find(id) as Building,b,grade,lod,cap),true)
      if(id===rossiyaId){
        const vertices=b.plain.positions
        const contains=(x:number,z:number,y:number)=>{
          for(let j=0;j<vertices.length;j+=3){
            if(Math.hypot(vertices[j]-x,vertices[j+2]-z)<.5&&Math.abs(vertices[j+1]-y)<.1)return true
          }
          return false
        }
        assert.ok(contains(438.5,233.7,.6),'uphill rim survives LOD '+lod)
        assert.ok(contains(464.4,246.4,4.4),'landing survives LOD '+lod)
      }
      return Object.values(b).reduce((n:number,x:any)=>n+(x?.positions?.length??0),0)/3
    })
    assert.ok(counts[2]>0&&counts[0]>=counts[1]&&counts[1]>counts[2],`${id} ${counts}`)
  }
})

test('only the abandoned restaurant has the dry forecourt basin and a climbable terrace stair',()=>{
  const {ruins}=JSON.parse(readFileSync('data/ruins.json','utf8'))
  assert.deepEqual(ruins.filter((r:Building)=>r.abandoned&&r.type==='commercial').map((r:Building)=>r.id),[rossiyaId])
  assert.ok(world.wall(449,237,.3))
  assert.ok(!world.wall(449,244,.3)&&!world.wall(449,222,.3))
  let y=world.ground(480,248)
  for(let x=479.9;x>=465;x-=.1){
    assert.ok(!world.wall(x,248,.3))
    const next=world.ground(x,248)
    assert.ok(Math.abs(next-y)<.2,JSON.stringify({x,y,next}))
    y=next
  }
  assert.ok(y>59.9)
  assert.ok(world.wall(465,246.4,.3))
})

test('the club memory can only be entered upstairs and leaves the ruins intact',()=>{
  const p=new Player(world)
  p.x=479;p.z=248;p.y=world.ground(p.x,p.z)
  assert.equal(p.visitClub(),false)
  p.x=464;p.y=world.ground(p.x,p.z)
  const landing=p.y
  assert.ok(p.visitClub()&&p.inClub)
  assert.ok(world.wall(p.x,p.z,.32)&&p.free(p.x,p.z))
  assert.equal(p.toggle(),false)
  for(const side of [-1,1]){
    for(let i=-4;i<=4;i++){
      const z=club.z+i*1.25
      assert.ok(!p.free(club.x+side*7.3,z),'desk along the wall')
      assert.ok(!p.free(club.x+side*6.5,z),'chair facing the desk')
    }
    for(let z=-6;z<=6;z+=.1){
      assert.ok(p.free(club.x+side*4,club.z+z),'continuous aisle beside each row')
      assert.ok(p.free(club.x,club.z+z),'centre aisle')
    }
  }
  for(const side of [-1,1]){
    for(const z of [-1.3,1.8,4.9]){
      assert.ok(!p.free(club.x+side*1.75,club.z+z),'square column')
      assert.ok(!p.free(club.x+side*2.12,club.z+z),'shoulder clearance')
    }
  }
  for(let z=-6;z<=6;z+=.1){
    assert.ok(!p.free(club.x+8.35,club.z+z),'sill')
  }
  for(let i=0;i<120;i++)p.tick(.04,1,0,true,false,false)
  assert.ok(p.z>275&&p.z<275.8&&p.y===landing)
  assert.ok(p.visitClub()&&!p.inClub)
  assert.deepEqual([p.x,p.y,p.z],[464,landing,248])
  assert.ok(p.free(p.x,p.z))
  assert.ok(p.visitClub())
  p.place(city.places[0])
  assert.ok(!p.inClub&&!p.clubAction)
})

test('the Peremohy café has a low roof and a sign toward the street, separate from the ruins',()=>{
  const id=1354162209,building=find(id)
  assert.ok(hooked.has(id))
  const draw=places.labourPark.buildings.find(([key]:[number])=>key===id)[1].replace
  assert.ok(world.wall(...centre(building.p),.3))
  const counts=[0,1,2].map(lod=>{
    const b=batches()
    assert.ok(draw({building,b,elevation:()=>0,lod,cap}))
    const sign:number[]=b.sign.positions
    if(lod<2){
      assert.ok(sign.length>0)
      for(let i=0;i<sign.length;i+=3){
        assert.ok(sign[i+2]>765&&sign[i+1]>3&&sign[i+1]<6)
      }
    }
    const ys=b.plain.positions.filter((_:number,i:number)=>i%3===1)
    assert.ok(Math.max(...ys)>5&&Math.max(...ys)<8)
    return b.plain.positions.length
  })
  assert.ok(counts[0]>counts[1]&&counts[1]>counts[2])
})
