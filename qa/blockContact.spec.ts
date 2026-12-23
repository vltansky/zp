import {test} from 'node:test'
import assert from 'node:assert/strict'
import {key,size} from '../src/geography.ts'
import type {Blocker} from '../src/streetBatch.ts'
import {blockAt} from '../src/blockContact.ts'
import {isReleased,released} from '../src/looseCars.ts'

type Pages=Map<number,{blocks:Blocker[]}>
// A fixed sequence, so a failing point can be found again.
let seed=11
const random=()=>(seed=(seed*16807)%2147483647)/2147483647

function scan(pages:Pages,x:number,z:number,r:number){
  const m=r+2.8
  for(let i=Math.floor((x-m)/size);i<=Math.floor((x+m)/size);i++)for(let j=Math.floor((z-m)/size);j<=Math.floor((z+m)/size);j++){
    const block=pages.get(key(i,j))?.blocks.find(([a,b,d,,car])=>(x-a)**2+(z-b)**2<(r+d)**2&&!(car&&isReleased(car[0],car[2])))
    if(block)return block
  }
}

test('crowded pages answer the same block as a scan of every one of them',()=>{
  // As dense as the busiest avenue page, poles of 5 cm up to trunks and
  // kiosks wider than a grid square, some of them over the page edge.
  const pages:Pages=new Map()
  for(let i=-1;i<=0;i++)for(let j=-1;j<=0;j++)pages.set(key(i,j),{blocks:Array.from({length:700},(_,n):Blocker=>
    [(i+random()*1.02-.01)*size,(j+random()*1.02-.01)*size,n%9?.05+random()*.9:1+random()*1.8])})
  const all=[...pages.values()].flatMap(p=>p.blocks)
  assert.ok(all.length>200,'blocks '+all.length)
  const near=Array.from({length:12000},(_,n)=>{
    const [x,z,d]=all[n%all.length],r=[0,.05,.32,.93,2.6][n%5],reach=d+r+.4
    return [x+(random()*2-1)*reach,z+(random()*2-1)*reach,r] as const
  })
  let hits=0
  for(const [x,z,r] of near){
    const slow=scan(pages,x,z,r)
    if(slow)hits++
    assert.equal(blockAt(pages,x,z,r),slow,`${x} ${z} ${r}`)
  }
  assert.ok(hits>2000&&hits<near.length-1000,'hits '+hits)
})

test('the grid follows a list that grows and a car pushed loose',()=>{
  const car=[5,0,0,0,0,.4] as unknown as NonNullable<Blocker[4]>
  const blocks:Blocker[]=[[5,0,.92,1,car]],pages:Pages=new Map([[key(0,0),{blocks}]])
  assert.equal(blockAt(pages,5,0,.5),blocks[0])
  assert.equal(blockAt(pages,40,40,.5),undefined)
  blocks.push([40,40,.3])
  assert.equal(blockAt(pages,40,40,.5),blocks[1])
  assert.equal(released.size,0)
})

test('a query over a street of blocks reads only the few beside it',()=>{
  let read=0
  const blocks=Array.from({length:900},(_,n)=>new Proxy([n%30*4+2,Math.floor(n/30)*4+2,.3] as Blocker,{get(t,k){if(k==='0')read++;return Reflect.get(t,k)}}))
  const pages:Pages=new Map([[key(0,0),{blocks}]])
  blockAt(pages,60,60,.5)
  read=0
  for(let n=0;n<100;n++)blockAt(pages,60,60,.5)
  assert.ok(read<=800,'read '+read)
})
