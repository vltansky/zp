import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

function open(path:string){
  const b=readFileSync(path),n=b.readUInt32LE(12)
  return {scene:JSON.parse(b.subarray(20,20+n).toString()),bin:b.subarray(28+n)}
}
const {scene,bin}=open('assets/people.glb'),sam=open('assets/sam-pedestrian.glb').scene
const joint=(name:string)=>sam.skins[0].joints.findIndex((j:number)=>sam.nodes[j].name===name)
const view=(i:number)=>{
  const a=scene.accessors[i],v=scene.bufferViews[a.bufferView]
  return {count:a.count as number,at:v.byteOffset as number}
}

test('the head turn in the crowd shader names the neck and head of the shared skeleton',()=>{
  const shader=readFileSync('src/realPeople.ts','utf8')
  assert.ok(shader.includes(`skinIndex-${joint('head')}.`))
  assert.ok(shader.includes(`skinIndex-${joint('neck_01')}.`))
})

test('twelve people stand on the ground, share the bind pose and carry a light distance mesh',()=>{
  assert.equal(scene.meshes.length,12)
  assert.deepEqual(scene.nodes.map((n:any)=>n.name.startsWith('female')),Array.from({length:12},(_,i)=>i<6))
  for(const {name,primitives} of scene.meshes){
    const [near,far]=primitives,{POSITION,JOINTS_0,WEIGHTS_0}=near.attributes
    assert.deepEqual(far.attributes,near.attributes,name)
    assert.ok(view(near.indices).count/3<9500,name)
    assert.ok(view(far.indices).count/3<2300,name)
    const {min,max}=scene.accessors[POSITION]
    // Metres in Sam's bind pose: soles at his, crown near his.
    assert.ok(Math.abs(min[1]/8000)<.045&&max[1]/8000>1.7&&max[1]/8000<1.85,name)
    const joints=view(JOINTS_0),weights=view(WEIGHTS_0)
    let hand=0
    for(let i=0;i<weights.count;i++){
      let sum=0
      for(let k=0;k<4;k++){
        sum+=bin[weights.at+i*4+k]
        assert.ok(bin[joints.at+i*4+k]<sam.skins[0].joints.length)
      }
      assert.equal(sum,255,name)
      if(bin[joints.at+i*4]===joint('hand_l'))hand++
    }
    assert.ok(hand>10,name+' keeps the hands')
  }
})

test('the licence travels with the game',()=>{
  assert.match(readFileSync('assets/people-CREDITS.txt','utf8'),/Copyright \(c\) 2020 Microsoft/)
  for(const file of ['build.mjs','vite.config.mjs'])assert.ok(readFileSync(file,'utf8').includes('assets/people-CREDITS.txt'),file)
})
