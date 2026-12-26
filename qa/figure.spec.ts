import {test} from 'node:test'
import assert from 'node:assert/strict'
import {figure,figurePoint} from '../src/figure.ts'
import {features,garb} from '../src/portrait.ts'

const seeds=Array.from({length:8000},(_,i)=>Math.imul(i+1,0x9e3779b1)>>>0)
const share=(test:(seed:number)=>boolean)=>seeds.filter(test).length/seeds.length

test('a street holds builds, clothes and bags of many kinds, and each person keeps theirs',()=>{
  assert.ok(share(s=>features(s).tile<4)>.42&&share(s=>features(s).tile<4)<.62,'men and women')
  assert.ok(share(s=>figure(s).skirt>0)>.12&&share(s=>figure(s).skirt>0)<.35)
  assert.ok(share(s=>figure(s).dress)>.05)
  assert.ok(share(s=>figure(s).fit>1.4)>.08&&share(s=>figure(s).fit>1.4)<.3)
  assert.ok(share(s=>figure(s).bag>0)>.15&&share(s=>figure(s).bag>0)<.45)
  for(let print=0;print<5;print++)assert.ok(share(s=>figure(s).print===print)>.02,'print '+print)
  for(const s of seeds.slice(0,300))assert.deepEqual(figure(s),figure(s))
})

test('packed figure values survive the shader decoding',()=>{
  for(const s of seeds){
    const f=figure(s)
    assert.ok(f.skirt===0||f.skirt>.3&&f.skirt<.65,'hem outside the leg rings')
    assert.ok(!f.skirt||features(s).tile<4&&garb(s)>=3)
    assert.ok(f.left>0&&f.left<=1&&f.right>0&&f.right<=1)
    assert.ok(f.frame>.5&&f.frame<1.1&&f.tone>=0&&f.tone<1)
    assert.ok(!f.bag||(s>>>6)%6!==0,'rucksack and bag')
  }
})

test('hats and bags move with the body they belong to',()=>{
  const at=(x:number,y:number,limb:boolean)=>{
    const e=Array.from({length:16},()=>0)
    e[12]=x;e[13]=y
    figurePoint(e,.7,.4,limb)
    return e.slice(12,15)
  }
  assert.deepEqual(at(.3,.8,false),[.3,.8,0])
  assert.ok(Math.abs(at(-.3,.8,true)[0]+.135+.165*.7)<1e-9)
  // The head keeps its shape: everything above the collar shifts alike.
  assert.equal(at(0,1.5,false)[2],at(0,1.75,false)[2])
  assert.ok(at(0,1.6,false)[2]>.05)
})
