import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {patches,summits,branchSite} from '../src/woodland.ts'

test('decode negative pages, retain foreground flag and tallest skyline per 16 m',()=>{
  const encoded=btoa(String.fromCharCode(0,4*6,33,128+4*11,255,3+4*7))
  assert.deepEqual([...patches(-1,0,encoded)],[[-126,2,6,false],[-122,6,11,true],[-2,126,7,false]])
  assert.deepEqual([...summits(-1,0,encoded)],[-122,6,11,1,-2,126,7,0])
  const sparse=btoa(String.fromCharCode(0,4*6,4,4*11,8,4*5))
  assert.deepEqual([...summits(-1,0,sparse,32)],[-110,2,11,0,-94,2,5,0])
  assert.throws(()=>[...patches(0,0,btoa('a'))],/Incomplete/)
})

test('a high crown needs a nearby stem and cannot dangle over the open water viewpoint',()=>{
  const site=branchSite(450,2178,13,[[456.25,2170.75,17,10]])
  assert.ok(site&&Math.hypot(site[0]-450,site[1]-2174)>4.5)
  assert.equal(branchSite(450,2178,13,[]),null)
  assert.equal(branchSite(450,2178,13,[[457,2178,5,4]]),null)
  assert.deepEqual(branchSite(2,6,4,[]),[2,6])
})

test('surveyed woodland stays sparse, with unique foreground samples and bounded distant clusters',()=>{
  const data=JSON.parse(readFileSync(new URL('../data/woodland.json',import.meta.url),'utf8'))
  const cells=new Set<string>()
  let close=0,far=0
  for(const [i,j,page] of data){
    assert.ok(!cells.has(i+','+j))
    cells.add(i+','+j)
    const local=new Set<number>()
    for(const [x,z,h,near] of patches(i,j,page)){
      assert.ok(h>=3&&h<=29)
      assert.ok(Math.floor(x/128)===i&&Math.floor(z/128)===j)
      if(!near)continue
      const key=16*Math.floor((z-j*128)/8)+Math.floor((x-i*128)/8)
      assert.ok(!local.has(key))
      local.add(key)
      close++
    }
    const n=summits(i,j,page).length/4
    assert.ok(n<=64&&n>0)
    far+=n
  }
  assert.ok(close>100000&&far>70000)
})
