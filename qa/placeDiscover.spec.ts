import assert from 'node:assert/strict'
import {test} from 'node:test'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {lonLat} from './cityFacts.mjs'
import {discover} from './placeDiscover.mjs'

const square=(x:number)=>[[x,0],[x+10,0],[x+10,10],[x,10]]
const building={id:1115078007,p:square(0)}
function shape(id:number,x:number){
  return {id,type:'way',tags:{'building:part':'yes','roof:shape':'flat',height:'9'},geometry:[...square(x),[x,0]].map(point=>{
    const [lon,lat]=lonLat(point)
    return {lon,lat}
  })}
}
test('candidate search keeps aliases, rejects distant photos and shared-wall neighbours and replays offline',async t=>{
  const cache=mkdtempSync(join(tmpdir(),'discover-'))
  t.after(()=>rmSync(cache,{recursive:true,force:true}))
  const request=async(url:string)=>{
    if(url.includes('overpass'))return Response.json({elements:[shape(building.id,0),shape(2,1),shape(3,10)]})
    const pages=[0,500].map((x,i)=>{
      const [lon,lat]=lonLat([x,0])
      return {pageid:i+1,title:'Example',coordinates:[{lat,lon}],imageinfo:[{mime:'image/jpeg'}]}
    })
    return Response.json({query:{pages}})
  }
  const [r]=await discover([building],{cache,request})
  assert.ok(r.names.includes('Дошкільний навчальний заклад №28'))
  assert.ok(new URL(r.search.find(s=>s.via==='name').url).searchParams.get('gsrsearch')?.includes('Дошкільний'))
  assert.equal(r.shell.tags.height,'9')
  assert.deepEqual(r.parts.map(p=>p.id),[2])
  assert.equal(r.parts[0].tags['roof:shape'],'flat')
  assert.deepEqual(r.photos.filter(p=>p.via!=='archive').map(p=>p.source),['https://commons.wikimedia.org/?curid=1'])
  const [again]=await discover([building],{cache,offline:true})
  assert.deepEqual(again.parts,r.parts)
  assert.ok(again.search.every(s=>s.status==='cached'))
})
test('cold offline and failed requests do not establish absence',async()=>{
  let calls=0
  const request=async()=>{calls++;return Response.json({error:{code:'busy'}})}
  const [cold]=await discover([building],{offline:true,request})
  assert.equal(calls,0)
  assert.ok(cold.search.every(s=>s.status==='offline'))
  const [failed]=await discover([building],{request})
  assert.ok(failed.search.every(s=>s.status==='busy'))
  assert.equal(failed.shell,undefined)
  assert.deepEqual(failed.parts,[])
})
test('Commons busy responses retry once and preserve the first failure',async()=>{
  const calls=new Map<string,number>()
  const request=async(url:string)=>{
    if(url.includes('overpass'))return Response.json({elements:[]})
    calls.set(url,(calls.get(url)??0)+1)
    return Response.json(calls.get(url)===2&&url.includes('geosearch')
      ?{batchcomplete:true}:{error:{code:'cirrussearch-too-busy-error'}})
  }
  const [row]=await discover([building],{request})
  assert.deepEqual([...calls.values()],[2,2])
  assert.deepEqual(row.search.map(s=>s.status),['ok','cirrussearch-too-busy-error','ok'])
  assert.equal(row.search[0].retryAfter,'cirrussearch-too-busy-error')
})
