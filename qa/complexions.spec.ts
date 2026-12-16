import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {features} from '../src/portrait.ts'

test('one stable face per passenger, with adult and older variants at street and portrait distance',()=>{
  const group=new Set<number>()
  for(let seed=1;seed<1400;seed++){
    const f=features(Math.imul(seed,0x73d1259)>>>0)
    assert.ok(Number.isInteger(f.tile)&&f.tile>=0&&f.tile<8,'missing portrait tile')
    assert.equal(f.tile%4===3,f.age>.7)
    if(f.stubble)assert.ok(f.tile>=4)
    group.add(f.tile)
  }
  assert.equal(group.size,8)
  const home=[3336819573,1189699111,1451573415].map(seed=>features(seed).tile)
  assert.equal(new Set(home).size,3)
})

test('face atlas contains eight square hm08 cheek crops',()=>{
  const data=readFileSync('assets/complexions.webp')
  assert.equal(data.toString('ascii',12,16),'VP8 ')
  assert.equal(data.readUInt16LE(26)&16383,2048)
  assert.equal(data.readUInt16LE(28)&16383,1024)
  assert.ok(data.length<240000)
})
