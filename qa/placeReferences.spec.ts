import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import sharp from 'sharp'
import {footprint,tile} from './placeReferences.mjs'
import {validateRoofNotes,workRows} from './placeStreet.mjs'

test('raw edge IDs follow the aligned aerial image, including reversed winding',()=>{
  const p=[[0,0],[80,0],[80,12],[0,12]]
  for(const [points,upper] of [[p,true],[[...p].reverse(),false],[p.map(([x,y])=>[-y,x]),true]] as const){
    const {tiles,sides,x,y}=footprint({id:1,p:points})
    assert.ok(tiles.some(t=>t.i===Math.floor(y/256)&&t.j===Math.floor(x/256)))
    assert.ok(sides[0].v*sides[2].v<0)
    assert.equal(sides[0].v<0,upper)
    assert.ok(Math.abs(sides[0].u)<2)
  }
})

test('missing observations and nonexistent roof edges cannot reach a worker',()=>{
  const note={way:6,sides:[{edge:0}],observation:''}
  assert.throws(()=>validateRoofNotes([6],[note]),/Review roof/)
  note.observation='Too much shadow to count'
  validateRoofNotes([6],[note])
  assert.throws(()=>validateRoofNotes([6],[{...note,segments:[{edge:2,count:1}]}]),/segment/)
  assert.equal(workRows([{way:6,views:[]}],[note])[0].facts[0].edit,note.observation)
})

test('offline cache validates decoded dimensions and repairs corrupt entries online',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'zp-tile-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const path=join(dir,'tile')
  const png=(width:number)=>sharp({create:{width,height:256,channels:3,background:'grey'}}).png().toBuffer()
  await writeFile(path,await png(255))
  await assert.rejects(tile(path,'url',null),/invalid/)
  await writeFile(path,'bad')
  const result=await tile(path,'url',()=>png(256))
  assert.deepEqual(await tile(path,'url',null),result)
})
