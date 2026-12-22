import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Vector3,type Quaternion,type BufferGeometry} from 'three'
import type {Batch} from '../src/street.ts'
import {sobornyiAds2015} from '../src/sobornyiAds2015.ts'
import {septemberSign} from '../src/septemberSign.ts'
import {septemberStop,stationStop} from '../src/septemberStops.ts'

type Stamp={geo:BufferGeometry;y:number;z:number;h:number;normal:number}
function capture(draw:(batch:Batch)=>void){
  const stamps:Stamp[]=[]
  const ctx=new Proxy({},{get:()=>()=>({addColorStop(){}})})
  Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>ctx})}})
  const batch={block(){},shadow(){},stamp(geo:BufferGeometry,_m:unknown,_x:number,y:number,z:number,_w:number,h:number,_depth:number,q:Quaternion){
    stamps.push({geo,y,z,h,normal:new Vector3(0,0,1).applyQuaternion(q).z})
  }} as unknown as Batch
  try{draw(batch)}finally{Reflect.deleteProperty(globalThis,'document')}
  return stamps
}

test('each photographed span hangs below both ties but clears the trolley line across all levels',()=>{
  let count=0
  for(const {ad} of sobornyiAds2015){
    if(ad.form!=='span')continue
    count++
    for(const lod of [0,1,2]){
      const prints=capture(batch=>septemberSign(batch,[],ad,[0,0],0,()=>0,lod))
      assert.equal(prints.length,1)
      const [{geo,y,h}]=prints
      const pos=geo.attributes.position
      const edge:number[]=[],middle:number[]=[]
      for(let i=0;i<pos.count;i++){
        const x=Math.abs(pos.getX(i)),height=y+pos.getY(i)*h
        assert.ok(height>6.12+.5)
        if(x===.5)edge.push(height)
        if(x===0)middle.push(height)
      }
      assert.equal(edge.length,4)
      assert.equal(middle.length,2)
      assert.ok(Math.min(...middle)+.09<Math.min(...edge))
      assert.ok(Math.max(...middle)+.09<Math.max(...edge))
    }
  }
  assert.equal(count,19)
})

test('Avtovokzal tea cloth clears the curved roof and ends above the boarding path',()=>{
  const prints=capture(batch=>septemberStop(batch,{kind:'bus_stop',id:stationStop,p:[[0,0]],angle:0},()=>0))
  assert.equal(prints.length,2)
  const {geo,y,z,h}=prints.find(s=>s.geo.attributes.position.count>4)!
  const pos=geo.attributes.position
  let lowest=Infinity,highest=0
  for(let i=0;i<pos.count;i++){
    const height=y+h*pos.getY(i),front=z+pos.getZ(i)-.08
    if(front<.955)assert.ok(height>2.32+.3*(1-(front/.955)**2))
    lowest=Math.min(height,lowest)
    highest=Math.max(height,highest)
  }
  assert.ok(lowest>2.04&&lowest<2.3&&highest>2.615)
})

test('transport photos supply exactly one notice on each documented shelter, facing the photographed side',async()=>{
  const {transportStop}=await import('../src/transportStops.ts')
  for(const [id,side] of [['stop/5028826021',-1],['stop/1012848663',1],['stop/1012848375',0],['stop/1738581416',0]] as const){
    const prints=capture(batch=>transportStop(batch,{kind:'bus_stop',id,p:[[0,0]],angle:0},()=>0))
    assert.equal(prints.length,Math.abs(side))
    if(side){
      assert.ok((prints[0].z+.59)*side>0)
      assert.ok(prints[0].y+prints[0].h/2<2.28)
    }
  }
})

test('both roadside frames sit above the trolley suspension at every detail level',async()=>{
  const {avenueAdvertising}=await import('../src/avenueAdvertising.ts')
  const frames=sobornyiAds2015.filter(({ad})=>ad.form==='bracket')
  assert.equal(frames.length,2)
  for(const {ad} of frames)for(const lod of [0,1,2]){
    const prints=capture(batch=>avenueAdvertising(batch,[],ad,[0,0],0,()=>0,lod))
    assert.equal(prints.length,1)
    assert.ok(prints[0].y-prints[0].h/2>6.12+1.53)
  }
})

test('photographed stop placards stay on the four selected platforms',async()=>{
  const {stopPlacards}=await import('../src/transportStops.ts')
  for(const [id,top] of [
    ['8254788187',3.45],['9406282399',2.005],['4281115356',1.975],['4282998690',4.4],['1012848663',0],
  ] as const){
    const prints=capture(batch=>stopPlacards(batch,{id:'stop/'+id,kind:'bus_stop',p:[[0,0]],angle:0},()=>0))
    assert.equal(prints.length,top?1:0,id)
    if(top)assert.ok(Math.abs(prints[0].y+prints[0].h/2-top)<.001,id)
  }
})

test('median prints face both approaches and clear the housing at all distances',()=>{
  const signs=sobornyiAds2015.filter(({ad})=>ad.form==='median')
  assert.equal(signs.length,44)
  for(const {ad} of signs)for(const lod of [0,1,2]){
    const prints=capture(batch=>septemberSign(batch,[],ad,[0,0],0,()=>0,lod))
    assert.equal(prints.length,2)
    const [front,back]=prints
    assert.ok(front.z>.095&&back.z===-front.z)
    assert.equal(front.normal,1)
    assert.equal(back.normal,-1)
    assert.equal(front.h,back.h)
    assert.equal(front.y,back.y)
  }
})
