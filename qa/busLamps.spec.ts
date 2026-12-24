import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,type BufferGeometry,type Mesh} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {lampSet} from '../src/busLamps.ts'
import type {BodyName} from '../src/busBody.ts'

const bytes=readFileSync('assets/minibuses.glb')
const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
const bounds=(g:BufferGeometry)=>{g.computeBoundingBox();return g.boundingBox!}

for(const name of ['Bogdan','Sprinter','Ruta'] as BodyName[])test(name+' lenses and night glow sit on the lamps of the donor body',()=>{
  const body=new Box3().setFromObject(scene.getObjectByName(name)!)
  const set=lampSet((scene.getObjectByName(name+'_trim') as Mesh).geometry as BufferGeometry,name)
  for(const [end,g] of [['head',set.head],['tail',set.tail]] as const){
    const b=bounds(g)
    assert.ok(b.max.z>.6&&b.min.z<-.6,end+' glow on both sides')
    assert.ok(Math.abs(b.max.z+b.min.z)<.03,end+' glow mirrored')
    assert.ok(b.min.y>.3&&b.max.y<1.5,end+' glow at lamp height')
    if(end==='head')assert.ok(b.min.x>2.2&&b.max.x<body.max.x+.06)
    else assert.ok(b.max.x<-2.3&&b.min.x>body.min.x-.06)
  }
  const lens=bounds(set.lenses)
  assert.ok(lens.max.x<body.max.x+.06&&lens.min.x>body.min.x-.06,'lenses stay on the body')
})
