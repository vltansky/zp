import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {importSource} from './mount.mjs'
import type {City} from '../src/types.ts'

test('Arsenal faces Zaitseva at No. 149 with a second logo around the corner at every LOD',async()=>{
  const {place,batches,Face,sobornyiCorner}=await importSource(`
    export {place} from './src/places/sobornyi149.ts'
    export {sobornyiCorner} from './src/sobornyiCorners.ts'
    export {batches,Face} from './src/masonry.ts'`)
  const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
  const building=city.buildings.find(b=>b.id===60908477)!
  const [[id,{facade}]]=place.buildings
  assert.equal(id,building.id)
  for(const lod of [0,1,2]){
    const b=batches(),expected=batches()
    assert.equal(facade({building,b,lod,top:25}),false)
    const f=new Face(building.p[5],building.p[4],expected)
    const bravo=new Face(building.p[1],building.p[0],batches())
    assert.equal(sobornyiCorner(id,0,bravo,25,3.55,lod),bravo.length)
    assert.equal(sobornyiCorner(id,4,f,25,3.55,lod),0)
    f.text('АРСЕНАЛ СТРАХУВАННЯ А А',0,0,1,0)
    assert.deepEqual(b.sign.uvs,expected.sign.uvs)
    // The corner seen from the avenue is by Zaitseva, opposite the mall.
    assert.ok(f.v<0 && f.u>0)
    const pos=b.sign.positions
    for(let i=0;i<pos.length;i+=3){
      assert.ok(Math.hypot(pos[i]-1517,pos[i+2]-735)<10)
      const x=pos[i]-f.x,z=pos[i+2]-f.z
      const along=x*f.u+z*f.v,depth=x*f.v-z*f.u
      assert.ok(pos[i+1]>25 && pos[i+1]<28.25)
      assert.ok(along>0 && along<f.length)
      if(i<pos.length-12)assert.ok(depth>0 && depth<.24)
      else assert.ok(along>f.length-.7 && depth>.24 && depth<3.14)
    }
  }
})
