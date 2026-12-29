import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {patches,summits,branchSite} from '../src/woodland.ts'
import {surveyCity} from './surveyCity.ts'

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

test('survey peaks in public gardens and pedestrian boulevards retain nearby crown detail',async()=>{
  const {gardenPeak}=await import('../src/gardenPeaks.ts')
  const city=surveyCity
  const pages=JSON.parse(readFileSync('data/woodland.json','utf8'))
  const points=pages.flatMap(([i,j,p]:[number,number,string])=>[...patches(i,j,p)].filter(t=>!t[3]))
  const parks=city.areas.filter((a:{type:string})=>a.type==='park')
  const walks=city.roads.filter((r:{name:string})=>/бельфор/i.test(r.name)).map((r:{p:[number,number][]})=>({a:r.p[0],b:r.p[1],r}))
  for(const [x,z,r] of [[3718,2145,22],[-4040,-2630,58],[5124,3948,60],[5255,2874,57],[5623,4587,36]]){
    assert.ok(points.some(([a,b])=>Math.hypot(a-x,b-z)<r&&gardenPeak(a,b,parks,walks)),String(x))
  }
  assert.ok(!gardenPeak(0,0,parks,walks))
})

test('A high garden sample can use a pruned avenue trunk without planting a new tree',()=>{
  const point=branchSite(-4018,-2634,12,[],[[-4020,-2634,11,8]])
  assert.ok(point&&point[0]>-4020&&point[0]<-4018)
  assert.equal(branchSite(-4018,-2634,12,[],[[-4020,-2634,6,8]]),null)
  assert.deepEqual(branchSite(3,0,9,[[1,0,11,8]],[[5,0,11,8]]),branchSite(3,0,9,[[1,0,11,8]]))
})

test('tall courtyard foliage needs a live stem and a clear attachment on both sides of a paving edge',async()=>{
  const {yardBranch}=await import('../src/gardenPeaks.ts')
  const stem:[number,number,number,number]=[1202.25,1028.75,12,8]
  const plaza={type:'square',p:[[1202,1027],[1205,1027],[1205,1031],[1202,1031]]} as import('../src/types.ts').Area
  assert.ok(yardBranch(1210,1030,11,[],[stem],[]))
  assert.ok(yardBranch(1210,1030,11,[],[],[stem]))
  assert.equal(yardBranch(1210,1030,11,[],[],[]),null)
  assert.equal(yardBranch(1210,1030,5,[],[stem],[]),null)
  assert.equal(yardBranch(1210,1030,11,[plaza],[stem],[]),null)
  assert.equal(yardBranch(1204,1030,11,[plaza],[[1211,1030,12,8]],[]),null)
})

test('only secondary peaks fade away before the 32 m woodland switch across the whole survey',async()=>{
  const {layeredSummits}=await import('../src/woodland.ts')
  const pages:[number,number,string][]=JSON.parse(readFileSync('data/woodland.json','utf8'))
  let secondary=0
  for(const [i,j,page] of pages){
    // Every sample is an integral metre offset between 2 and 126 in a 128 m tile.
    assert.ok(i>=-256&&i<256&&j>=-256&&j<256,'woodland page exceeds signed 16-bit coordinates')
    const fine=summits(i,j,page),coarse=summits(i,j,page,32)
    const packed=layeredSummits(i,j,page,coarse)
    assert.equal(packed.byteLength,8*packed.length/4,'eight bytes per summit')
    assert.equal(packed.length,fine.length)
    let kept=0
    for(let k=0;k<packed.length;k+=4){
      assert.ok(packed[k]===fine[k]&&packed[k+1]===fine[k+1]&&packed[k+2]===fine[k+2])
      assert.equal(packed[k+3]%2,fine[k+3])
      if(packed[k+3]>=2){secondary++;continue}
      kept++
      assert.ok(coarse.some((x,n)=>n%4===0&&x===packed[k]&&coarse[n+1]===packed[k+1]&&coarse[n+2]===packed[k+2]))
    }
    assert.equal(kept,coarse.length/4)
  }
  assert.ok(secondary>0)
})
