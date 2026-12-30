import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Vector3,type Quaternion,type BufferGeometry} from 'three'
import type {Batch} from '../src/street.ts'
import {sobornyiAds2015} from '../src/sobornyiAds2015.ts'
import {boards2016,cases2016,cloths2016,flags2016,walls2016,sobornyiAds2016,behindBanner} from '../src/sobornyiAds2016.ts'
import {avenueAds,boardFaces} from '../src/avenueAds.ts'
import {greetingOn} from '../src/greetingPrints.ts'
import {septemberSign} from '../src/septemberSign.ts'
import {septemberStop,stationStop} from '../src/septemberStops.ts'

type Stamp={geo:BufferGeometry;y:number;z:number;h:number;normal:number}
function capture(draw:(batch:Batch)=>void){
  const stamps:Stamp[]=[]
  const ctx=new Proxy({},{get:()=>()=>({addColorStop(){}})})
  Object.assign(globalThis,{Path2D:class{},document:{createElement:()=>({getContext:()=>ctx})}})
  const batch={block(){},shadow(){},stamp(geo:BufferGeometry,_m:unknown,_x:number,y:number,z:number,_w:number,h:number,_depth:number,q:Quaternion){
    stamps.push({geo,y,z,h,normal:new Vector3(0,0,1).applyQuaternion(q).z})
  }} as unknown as Batch
  try{draw(batch)}finally{for(const key of ['document','Path2D'])Reflect.deleteProperty(globalThis,key)}
  return stamps
}

test('each photographed span hangs below both ties but clears the trolley line across all levels',()=>{
  let count=0
  for(const {ad} of [...sobornyiAds2015,...sobornyiAds2016]){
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
  assert.equal(count,23)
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
  const signs=[...sobornyiAds2015,...sobornyiAds2016].filter(({ad})=>ad.form==='median')
  assert.equal(signs.length,65)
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

test('flags of 2016 stay between the trolleybus roof and the contact line, with a print on both sides',async()=>{
  const {avenueAdvertising}=await import('../src/avenueAdvertising.ts')
  const flags=sobornyiAds2016.filter(({ad})=>ad.form==='arm')
  assert.equal(flags.length,17)
  for(const {ad} of flags)for(const lod of [0,1,2]){
    const prints=capture(batch=>avenueAdvertising(batch,[],ad,[0,0],0,()=>0,lod))
    assert.deepEqual(prints.map(q=>q.normal),[1,-1])
    for(const {y,h} of prints)assert.ok(y-h/2>4.2&&y+h/2<6.12)
  }
})

test('every print read in 2016 hangs somewhere on the avenue, away from other signs',()=>{
  const faces=avenueAds.flatMap(([ad])=>ad in boardFaces?boardFaces[ad as keyof typeof boardFaces]:['sep:'+ad])
  const used=new Set([...faces,...[...sobornyiAds2015,...sobornyiAds2016].flatMap(({ad})=>
    ad.form==='median'?['sep:'+ad.art,'sep:'+ad.reverse]:'art' in ad?['sep:'+ad.art]:[])])
  for(const id of [...cases2016,...boards2016,...cloths2016,...flags2016,...walls2016])assert.ok(used.has('sep:'+id),id)
  const standing=[...avenueAds.map(([,p])=>p),...[...sobornyiAds2015,...sobornyiAds2016].filter(({ad})=>ad.form!=='span'&&ad.form!=='arm'&&ad.form!=='wall').map(({p})=>p)]
  for(const {ad,p} of sobornyiAds2016)if(ad.form!=='span'&&ad.form!=='arm'&&ad.form!=='wall')
    for(const q of standing)if(q!==p)assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])>5,p+' overlaps '+q)
})

test('no stock window is drawn behind a wall banner',()=>{
  const flat=()=>0,walls=sobornyiAds2016.filter(s=>typeof s.ad!=='string'&&s.ad.form==='wall')
  assert.equal(walls.length,7)
  for(const {p,angle,ad} of walls)if(typeof ad!=='string'&&ad.form==='wall'){
    const at=(m:number,out=0):[number,number]=>[p[0]+m*Math.cos(angle)+out*Math.sin(angle),p[1]+m*Math.sin(angle)-out*Math.cos(angle)]
    assert.ok(behindBanner(...at(0,.16),1.4,ad.y-.8,1.6,flat))
    assert.ok(!behindBanner(...at(ad.w/2+1),1.4,ad.y-.8,1.6,flat),'window beside '+ad.art)
    assert.ok(!behindBanner(...at(0),1.4,20,1.6,flat),'window above '+ad.art)
    assert.ok(!behindBanner(...at(0,8),1.4,ad.y-.8,1.6,flat),'window on another wall')
  }
})

test('Independence Day posters stay in summer',()=>{
  assert.equal(greetingOn('independence',false),'independence')
  assert.equal(greetingOn('freeborn',false),undefined)
  assert.equal(greetingOn('independence',true),'christmas')
  assert.equal(greetingOn('freeborn',true),'newYear')
  assert.equal(greetingOn('flights',true),undefined)
})
