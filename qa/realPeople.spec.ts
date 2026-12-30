import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

function open(path:string){
  const b=readFileSync(path),n=b.readUInt32LE(12)
  return {scene:JSON.parse(b.subarray(20,20+n).toString()),bin:b.subarray(28+n)}
}
const sam=open('assets/sam-pedestrian.glb').scene
const joint=(name:string)=>sam.skins[0].joints.findIndex((j:number)=>sam.nodes[j].name===name)
const view=(scene:any,i:number)=>{
  const a=scene.accessors[i],v=scene.bufferViews[a.bufferView]
  return {count:a.count as number,at:v.byteOffset as number}
}

test('the head turn in the crowd shader names the neck and head of the shared skeleton',()=>{
  const shader=readFileSync('src/realPeople.ts','utf8')
  assert.ok(shader.includes(`skinIndex-${joint('head')}.`))
  assert.ok(shader.includes(`skinIndex-${joint('neck_01')}.`))
})

const shape=(name:string)=>{
  const {scene,bin}=open(`assets/${name}.glb`)
  return {scene,bin,extras:scene.materials.map((m:any)=>m.extras) as {sex:string;tags:string[];shirt:number[];hair:number[]}[]}
}

for(const file of ['people','people-winter'])test(`${file}: scans stand on the ground, share the bind pose and carry a light distance mesh`,()=>{
  const {scene,bin}=shape(file)
  assert.ok(scene.meshes.length>=6&&scene.meshes.length<=9)
  for(const {name,primitives} of scene.meshes){
    const [near,far]=primitives,{POSITION,JOINTS_0,WEIGHTS_0}=near.attributes
    assert.deepEqual(far.attributes,near.attributes,name)
    assert.ok(view(scene,near.indices).count/3<9500,name)
    assert.ok(view(scene,far.indices).count/3<2300,name)
    const {min,max}=scene.accessors[POSITION]
    // Metres in Sam's bind pose: soles at his, crown near his, hats above it.
    assert.ok(Math.abs(min[1]/8000)<.05&&max[1]/8000>1.7&&max[1]/8000<1.92,name+' '+min[1]/8000+' '+max[1]/8000)
    const joints=view(scene,JOINTS_0),weights=view(scene,WEIGHTS_0)
    const hands=[0,0]
    for(let i=0;i<weights.count;i++){
      let sum=0
      for(let k=0;k<4;k++){
        sum+=bin[weights.at+i*4+k]
        assert.ok(bin[joints.at+i*4+k]<sam.skins[0].joints.length)
      }
      assert.equal(sum,255,name)
      ;['hand_l','hand_r'].forEach((h,k)=>{if(bin[joints.at+i*4]===joint(h))hands[k]++})
    }
    assert.ok(Math.min(...hands)>10,name+' keeps the hands')
  }
})

test('either season has ordinary and rare people of both kinds to draw from',()=>{
  for(const file of ['people','people-winter']){
    const {extras}=shape(file)
    for(const sex of ['female','male'])assert.ok(extras.filter(e=>e.sex===sex&&!e.tags.includes('rare')).length>=2,file+' '+sex)
    // A dye multiplies by the brightness of the cloth, so a black one would divide by nothing.
    for(const {tags,shirt,hair} of extras){
      if(tags.includes('shirt'))assert.ok(Math.max(...shirt)>.01,file)
      if(tags.includes('hair'))assert.ok(Math.max(...hair)>.01,file)
    }
  }
})

test('the licence travels with the game',()=>{
  assert.match(readFileSync('assets/people-CREDITS.txt','utf8'),/HSRD-100[^]*Digital Reality Lab[^]*creativecommons\.org\/licenses\/by\/4\.0/)
  for(const file of ['build.mjs','vite.config.mjs'])assert.ok(readFileSync(file,'utf8').includes('assets/people-CREDITS.txt'),file)
})
