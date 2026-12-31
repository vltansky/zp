import assert from 'node:assert/strict'
import {test} from 'node:test'
import {isDrive,type Edge} from '../src/geography.ts'
import {terrainStep,terrainY} from '../src/lawnField.ts'
import {Player} from '../src/motion.ts'
import {bankPaths,metalurhivCut,onMetalurhivBed} from '../src/places/terrain/metalurhivCut.ts'
import {segCross} from '../src/railOverpasses.ts'
import {roadClear,roadSlab} from '../src/roadOverpasses.ts'
import type {Point} from '../src/types.ts'
import {vergeCrowns} from '../src/vergeCrowns.ts'
import {packedWorld} from './packedWorld.ts'

const w=packedWorld.world

test('every mapped carriageway over the Metalurhiv railway has headroom, including the shared node',()=>{
  const decks=new Set<number>(),tracks=new Set<number>()
  for(const cell of w.cells.values()){
    for(const e of cell.edges){
      if(!e.r.bridge||!isDrive(e.r)||e.r.name!=='проспект Металургів')continue
      for(const t of cell.edges){
        if(t.r.type!=='rail'||t.r.bridge)continue
        const hit=segCross(e.a,e.b,t.a,t.b)
        if(!hit)continue
        const {x,z}=hit,rail=w.height(x,z)
        assert.ok(w.deck(e,hit.t)-roadSlab-rail-.145>=roadClear)
        assert.ok(w.ground(x,z)-rail>6)
        assert.equal(w.ground(x,z,rail),rail)
        decks.add(e.r.id);tracks.add(t.r.id)
      }
    }
  }
  assert.deepEqual(decks,new Set([965219124,965219126,965219128]))
  assert.deepEqual(tracks,new Set([36901556,965219127]))
})

test('the terrain triangles support both rails through the cut and preserve the street approaches',()=>{
  const rails=new Set<Edge>(),grade=metalurhivCut(w.city.roads,()=>77)
  for(const c of w.cells.values())for(const e of c.edges){
    if(e.r.id===36901556||e.r.id===965219127)rails.add(e)
    if(e.r.bridge||!isDrive(e.r)||Math.hypot(e.a[0]-79,e.a[1]+1525)>260)continue
    for(let i=0;i<=e.len;i++){
      const x=e.a[0]+i*(e.b[0]-e.a[0])/e.len,z=e.a[1]+i*(e.b[1]-e.a[1])/e.len
      assert.equal(grade(x,z),77,e.r.id+' enters the cutting')
    }
  }
  let samples=0
  for(const e of rails){
    const u=(e.b[0]-e.a[0])/e.len,v=(e.b[1]-e.a[1])/e.len
    for(let s=0;s<e.len;s+=.5){
      const a=e.a[0]+s*u,b=e.a[1]+s*v
      if(Math.hypot(a-79,b+1525)>200)continue
      for(const side of [-.76,.76]){
        const x=a+v*side,z=b-u*side
        const i=Math.floor(x/terrainStep)*terrainStep,j=Math.floor(z/terrainStep)*terrainStep
        const mesh=terrainY(x-i,z-j,1,k=>w.height(i+k%2*terrainStep,j+(k>>1)*terrainStep))
        // bridgeDeck stamps each straight six-metre bar between its ends.
        const n=Math.ceil(e.len/6),at=s/e.len*n,k=Math.floor(at),f=at-k
        const bar=w.railHeight(e,k/n)*(1-f)+w.railHeight(e,(k+1)/n)*f
        assert.ok(Math.abs(mesh-bar)<.05,'rail bed '+[x,z])
        samples++
      }
    }
  }
  assert.ok(samples>1500)
})

function traverse(a:Point,b:Point,drive:boolean,lower=false){
  const [x,z]=a,dx=b[0]-x,dz=b[1]-z,len=Math.hypot(dx,dz)
  const p=new Player(w)
  Object.assign(p,{drive,x,z,y:w.ground(x,z),yaw:Math.atan2(dx,-dz),speed:drive?6:0})
  const travelled=()=>((p.x-x)*dx+(p.z-z)*dz)/len
  for(let i=0;i<500&&travelled()<len-1;i++){
    const prev=p.y
    p.tick(1/30,drive&&p.speed>6?0:1,0,!drive,false,false)
    assert.ok(Math.abs(p.y-prev)<.12)
    assert.ok(Math.abs(p.y-(lower?w.height(p.x,p.z):w.ground(p.x,p.z,undefined,drive)))<.05)
  }
  assert.ok(travelled()>=len-1,'stopped at '+[p.x,p.z])
}

test('walk and drive both ways over and below the Metalurhiv decks without changing levels',()=>{
  for(const [a,b,below] of [
    [[94.52,-1565.14],[61.78,-1519.04],false],
    [[69.49,-1513.27],[99.93,-1551.73],false],
    [[61,-1552.5],[94,-1505.6],true]
  ] as [Point,Point,boolean][])for(const drive of [false,true]){
    traverse(a,b,drive,below)
    traverse(b,a,drive,below)
  }
})

test('both footpaths stay on the outer pavements and leave no tile stamp or trunk on the rail bed',()=>{
  for(const id of [1436222638,1444721766]){
    const walk=w.city.roads.find(r=>r.id===id)!
    const [first,last]=bankPaths(walk)!
    const a=first.at(-1)!,b=last[0]
    traverse(a,b,false);traverse(b,a,false)
    for(const p of [first,last])for(const [x,z] of p)assert.ok(!onMetalurhivBed(w,x,z))
  }
  for(const row of vergeCrowns.values())for(const [x,z] of row)assert.ok(!onMetalurhivBed(w,x,z))
  for(const [x,z] of [[80.25,-1519.25],[83.25,-1513.75],[86.75,-1518.75]])assert.ok(onMetalurhivBed(w,x,z))
})
