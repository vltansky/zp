import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PointLight,Vector3} from 'three'
import {localLamp,updateLamps} from '../src/lampGlow.ts'

test('a passing car never switches a full light between tied poles or shelters',()=>{
  const lights=Array.from({length:4},()=>new PointLight())
  for(const low of [false,true]){
    const sources=[-32,-9,0,9,32].map(x=>low?localLamp(x,3,0):new Vector3(x,9,0))
    let last=new Map<number,number>()
    for(let i=-800;i<=800;i++){
      updateLamps(lights,sources,new Vector3(i*.05,1,0),1)
      const now=new Map(lights.map(l=>[l.position.x,l.intensity]))
      if(i===0)assert.equal(now.get(0),low?12:88)
      if(last.size)for(const {x} of sources)assert.ok(Math.abs((now.get(x)??0)-(last.get(x)??0))<1.5)
      last=now
    }
    updateLamps(lights,sources,new Vector3(),0)
    assert.ok(lights.every(l=>l.intensity===0))
    updateLamps(lights,[],new Vector3(),1)
    assert.ok(lights.every(l=>l.intensity===0))
  }
})
