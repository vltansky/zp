import {test} from 'node:test'
import assert from 'node:assert/strict'
import {distance} from '../src/geography.ts'
import {surveyWorld} from './surveyWorld.ts'
const {world}=surveyWorld
const avenue=world.city.roads.filter(r=>r.name==='Соборний проспект'&&r.type==='primary'&&!r.oneway)

test('the full undivided Sobornyi segment by Bazarna has two continuous lanes each way',()=>{
  const chain=[29498195,504984636,1082859189,542262042,542262041]
  assert.deepEqual(avenue.map(r=>r.id).sort((a,b)=>a-b),chain.slice().sort((a,b)=>a-b))
  for(const [i,id] of chain.entries()){
    const r=avenue.find(r=>r.id===id)!
    if(i)assert.deepEqual(r.p[0],avenue.find(a=>a.id===chain[i-1])!.p.at(-1))
    assert.deepEqual([r.lanes,r.w],[4,13.4])
    for(let j=1;j<r.p.length;j++){
      const a=r.p[j-1],b=r.p[j],len=distance(a,b)
      const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
      for(let t=0;t<len;t+=.25)for(const side of [-3,-1,1,3]){
        const x=a[0]+u*t-v*side*r.w/8,z=a[1]+v*t+u*side*r.w/8
        assert.ok(!world.wall(x,z,1.24),id+' lane '+side+' at '+[x,z])
      }
    }
  }
})
