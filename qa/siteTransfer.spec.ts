import test from 'node:test'
import assert from 'node:assert/strict'
import {snapshot,restore} from '../src/siteTransfer.ts'
function local(data:Record<string,string>){
  const map=new Map(Object.entries(data))
  return {map,getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v)},removeItem:(k:string)=>{map.delete(k)},key:(i:number)=>[...map.keys()][i]??null,get length(){return map.size}}
}
test('guest saves in both directions retain purchases, best results and local choices',()=>{
  const a=local({'zp-album':'["a"]','zp-home':'old','zp-taxi-best':'100','zp-purse':'{"spent":50,"things":["a"]}','zp-member:X:zp-nick':'private','zp-wix-last-player':'X','zp-stats-source':'device','zp-admin':'secret'})
  const b=local({'zp-album':'["b"]','zp-home':'here','zp-taxi-best':'25','zp-purse':'{"spent":60,"things":["b"]}'})
  const packet=snapshot(a,null)
  assert.doesNotMatch(packet,/private|secret|device|last-player/)
  restore(b,null,packet)
  const once=[...b.map]
  restore(b,null,packet)
  assert.deepEqual([...b.map],once)
  assert.equal(b.getItem('zp-home'),'here')
  assert.equal(b.getItem('zp-taxi-best'),'100')
  assert.deepEqual(JSON.parse(b.getItem('zp-purse')!).things,['b','a'])
  restore(a,null,snapshot(b,null))
  assert.deepEqual(JSON.parse(a.getItem('zp-album')!),['a','b'])
  assert.equal(a.getItem('zp-home'),'old')
})
test('only the verified member crosses. Never write another scope or overwrite pending edits',()=>{
  const a=local({'zp-member:X:zp-home':'src','zp-member:Y:zp-home':'other','zp-home':'guest','zp-member:X:zp-pending-save':'zp-home','zp-member:X:zp-taxi-best':'19'})
  const b=local({'zp-member:X:zp-home':'dest','zp-member:X:zp-pending-save':'zp-home'})
  const data=snapshot(a,'X')
  assert.doesNotMatch(data,/other|guest/)
  assert.throws(()=>restore(b,'Y',data))
  restore(b,'X',data)
  assert.equal(b.getItem('zp-member:X:zp-home'),'dest')
  assert.equal(b.getItem('zp-member:X:zp-taxi-best'),'19')
  assert.equal(b.getItem('zp-home'),null)
})
test('quota failure rolls back, malformed values never erase local data',()=>{
  const b=local({'zp-taxi-best':'20','zp-games':'future-format'})
  const write=b.setItem
  b.setItem=(k,v)=>{if(k==='zp-title')throw Error('full');write(k,v)}
  const data=snapshot(local({'zp-taxi-best':'99','zp-title':'test'}),null)
  assert.throws(()=>restore(b,null,data))
  assert.equal(b.getItem('zp-taxi-best'),'20')
  assert.throws(()=>restore(b,null,snapshot(local({'zp-games':'{"v":1,"best":{}}'}),null)))
  assert.equal(b.getItem('zp-games'),'future-format')
})
test('a merge keeps a pre-transfer snapshot without overwriting it on retry',()=>{
  const b=local({'zp-taxi-best':'12'})
  restore(b,null,snapshot(local({'zp-taxi-best':'25'}),null))
  restore(b,null,snapshot(local({'zp-taxi-best':'36'}),null))
  assert.equal(b.getItem('zp-taxi-best'),'36')
  assert.equal(JSON.parse(b.getItem('zp-before-transfer')!)['zp-taxi-best'],'12')
})
