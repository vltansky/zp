import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {nameKey,type AddressData} from '../src/addressSearch.ts'
import {nearest} from '../src/geography.ts'
import {walls} from '../src/storefronts.ts'
import {surveyCity} from './surveyCity.ts'

test('plate indices still select a wall facing the mapped address street after a map refresh',()=>{
  const plates:[number,string,number,number,string][]=JSON.parse(readFileSync('data/plates.json','utf8'))
  assert.equal(new Set(plates.map(([id])=>id)).size,plates.length,'duplicate house plate')
  const {streets,addresses}:AddressData=JSON.parse(readFileSync('data/addresses.json','utf8'))
  const buildings=Map.groupBy(surveyCity.buildings,b=>b.id)
  // Preserve road type across prefix/suffix spellings. Never infer an address
  // by looking for a nearby road at a corner.
  const key=(name:string)=>JSON.stringify(nameKey(name))
  const roads=Map.groupBy(surveyCity.roads.filter(r=>r.name&&
    !['footway','path','tram','rail','service','steps'].includes(r.type)),r=>key(r.name!))
  const refs=Map.groupBy(addresses.filter(r=>!r[5]&&/^[wr]/.test(r[4])),r=>Number(r[4].slice(1)))
  const stale:number[]=[]
  let checked=0
  for(const [id,number,i,j] of plates){
    const rows=buildings.get(id)
    assert.equal(rows?.length,1,String(id))
    const b=rows![0]
    assert.equal(b.number,number,String(id))
    const wall=walls(b).find(w=>w.a===b.p[i]&&w.end===b.p[j])
    if(!wall||wall.length<4.2){stale.push(id);continue}
    const addr=refs.get(id)
    if(addr?.length!==1||addr[0][1]!==number)continue
    const street=roads.get(key(streets[addr[0][0]][0]))
    if(!street)continue
    checked++
    const {a,end,length}=wall,x=(a[0]+end[0])/2,z=(a[1]+end[1])/2
    let dist=Infinity,cos=0
    for(const {p} of street)for(let k=1;k<p.length;k++){
      const [u,v]=nearest(x,z,p[k-1],p[k])
      const d=Math.hypot(u-x,v-z)
      if(d>=dist)continue
      dist=d
      cos=((end[0]-a[0])*(v-z)-(end[1]-a[1])*(u-x))/(d*length)
    }
    if(!(dist>1.5&&dist<86&&cos>=.76))stale.push(id)
  }
  assert.deepEqual(stale,[])
  assert.ok(checked>=2099,`only ${checked} plate streets checked`)
})
